import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import test from "node:test";

for (const name of ["TURSO_AUTH_TOKEN", "TURSO_DATABASE_URL", "VERCEL"]) delete process.env[name];
process.env.ROSINELDA_DB = ":memory:";
process.env.ROSINELDA_RETIROS = "demo";
process.env.ROSINELDA_ADMIN_PASSWORD = randomBytes(24).toString("hex");
process.env.ROSINELDA_CASHIER_PASSWORD = randomBytes(24).toString("hex");

const { close, useDb } = await import("../lib/db.mjs");
const { seed } = await import("../scripts/seed.mjs");
const { default: handler } = await import("../api/tienda.js");
const { invoiceQR } = await import("../lib/loyalty.mjs");

test("Sellos compartidos por caja y retiro, con comprobantes QR de prueba", async (t) => {
  await seed();
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    server.close();
    await close();
  });
  async function api(op, body = null, cookie = "", expected = 200) {
    const r = await fetch("http://127.0.0.1:" + server.address().port + "/api/tienda?op=" + op, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json();
    assert.equal(r.status, expected, op + " · " + (data.error || r.status));
    return op === "login" ? r.headers.get("set-cookie")?.split(";")[0] : data;
  }
  const admin = await api("login", { username: "admin", password: process.env.ROSINELDA_ADMIN_PASSWORD });
  const caja = await api("login", { username: "caja", password: process.env.ROSINELDA_CASHIER_PASSWORD });
  const club = "ABCD2345EFGH6789";
  const saldo = () => api("loyalty", { club });
  const stock = async () =>
    (await useDb((db) => db.get("SELECT stock FROM supplies WHERE id='helado'"))).stock;
  const venta = (changes = {}) => ({
    id: randomUUID(),
    club,
    items: [{ id: "sabor", qty: 1, price: 120 }],
    method: "Efectivo",
    cash: 120,
    discount: 0,
    total: 120,
    ...changes,
  });
  const compra = () => ({
    ticket: randomBytes(32).toString("hex"),
    club,
    redeem: true,
    minutes: 15,
    total: 120,
    lines: [{ creation: { base: "vaso", sabores: ["Fresa"], salsa: false }, qty: 1, price: 120 }],
    card: "prueba-ok",
  });
  const anular = (number) => api("void", { number, reason: "Prueba" }, admin);
  const stockInicial = await stock();

  await t.test(
    "no admite tarjetas arbitrarias, canjes anticipados ni sellos de pagos rechazados",
    async () => {
      await api("loyalty", { club: "123" }, "", 400);
      await api("checkout", venta({ club: true }), caja, 400);
      await api("preorder", compra(), "", 409);
      await api("checkout", venta({ redeem: true }), caja, 409);
      await api("checkout", venta({ cash: 0 }), caja);
      assert.deepEqual(await saldo(), { points: 0, goal: 10, canRedeem: false });
      assert.equal(await stock(), stockInicial);
    },
  );

  const aprobadas = [];
  await t.test("diez ventas permiten una bola extra sin doble sello ante reintentos", async () => {
    for (let i = 0; i < 10; i++) {
      const body = venta();
      const result = await api("checkout", body, caja);
      aprobadas.push(result.number);
      assert.deepEqual(await api("checkout", body, caja), result);
    }
    assert.deepEqual(await saldo(), { points: 10, goal: 10, canRedeem: true });
    const events = await useDb((db) => db.all("SELECT * FROM loyalty_events"));
    assert.equal(events.length, 10);
    assert.equal(JSON.stringify(events).includes(club), false);
  });

  await t.test("si falta helado se conservan los diez sellos y se oculta el canje", async () => {
    const previo = await stock();
    const ajustar = (valor) => useDb((db) => db.run("UPDATE supplies SET stock=? WHERE id='helado'", valor), true);
    await ajustar(0);
    try {
      assert.deepEqual(await saldo(), { points: 10, goal: 10, canRedeem: false });
      await api("preorder", compra(), "", 409);
    } finally {
      await ajustar(previo);
    }
    assert.equal((await saldo()).canRedeem, true);
  });

  await t.test(
    "el retiro canjea una bola, preserva precio e IVA y descuenta la receta una vez",
    async () => {
      const body = compra();
      await api("preorder", { ...compra(), card: "prueba-no" });
      assert.equal((await saldo()).points, 10);
      const [a, b] = await Promise.all([api("preorder", body), api("preorder", body)]);
      assert.deepEqual(a, b);
      assert.equal(a.lines.at(-1).price, 0);
      assert.equal(a.total, 120);
      assert.equal((await saldo()).points, 1);
      assert.equal(await stock(), stockInicial - 12);
      await api("preorder", { ...body, redeem: false }, "", 409);
      await api("preorder", compra(), "", 409);
      const inv = await api("invoice&number=" + a.number, null, caja);
      assert.deepEqual(
        [inv.subtotal, inv.discount, inv.total, inv.tax, inv.lines[0].qty],
        [240, 120, 120, 16, 2],
      );
      assert.equal(inv.redeemed, 1);
      assert.deepEqual(a.invoice.lines.at(-1), { ...a.lines.at(-1), price: inv.discount });
      assert.equal(a.invoice.lines.reduce((sum, l) => sum + l.price * l.qty, 0), inv.subtotal);
      assert.equal(a.invoice.subtotal - a.invoice.discount, a.invoice.total);
      assert.match(inv.qr, /^data:image\/svg\+xml;base64,/);
      assert.equal(
        inv.qr,
        invoiceQR({ ...inv, customer: "Distinto", reference: "Prueba", customerDocument: "Otro" }),
      );
      await anular(a.number);
      assert.equal(await stock(), stockInicial - 10);
      assert.equal((await saldo()).points, 10);
    },
  );

  await t.test("canje en caja, anulaciones y compensación de sellos consumidos", async () => {
    const { number } = await api("checkout", venta({ redeem: true }), caja);
    assert.equal((await saldo()).points, 1);
    for (const n of aprobadas.slice(0, 2)) await anular(n);
    assert.equal((await saldo()).points, -1);
    await api("checkout", venta({ redeem: true }), caja, 409);
    await anular(number);
    assert.equal((await saldo()).points, 8);
    assert.equal(await stock(), stockInicial - 8);
  });

  await t.test("la décima compra ya permite el regalo y solo consume sellos al aprobar el pago", async () => {
    const otra = "QRST2345UVWX6789";
    const consultar = () => api("loyalty", { club: otra });
    for (let i = 0; i < 8; i++) await api("checkout", venta({ club: otra }), caja);
    await api("checkout", venta({ club: otra, redeem: true }), caja, 409);
    await api("checkout", venta({ club: otra }), caja);
    const nueve = { points: 9, goal: 10, canRedeem: true };
    assert.deepEqual(await consultar(), nueve);
    const antes = await stock();
    const rechazo = await api("checkout", venta({ club: otra, cash: 0, redeem: true }), caja);
    assert.equal(rechazo.status, "rejected");
    assert.deepEqual(await consultar(), nueve);
    assert.equal(await stock(), antes);
    const pedido = { ...compra(), club: otra };
    const aprobado = await api("preorder", pedido);
    assert.equal(aprobado.status, "preparing");
    assert.equal(aprobado.total, 120);
    assert.equal(aprobado.lines.at(-1).price, 0);
    assert.equal((await consultar()).points, 0);
    assert.equal(await stock(), antes - 2);
    await api("checkout", venta({ club: otra, redeem: true }), caja, 409);
    await anular(aprobado.number);
    assert.deepEqual(await consultar(), nueve);
    assert.equal(await stock(), antes);
  });
});
