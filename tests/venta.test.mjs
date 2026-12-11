import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
delete process.env.TURSO_AUTH_TOKEN;
delete process.env.TURSO_DATABASE_URL;
delete process.env.VERCEL;
delete process.env.ROSINELDA_ADMIN_PASSWORD;
delete process.env.ROSINELDA_CASHIER_PASSWORD;
process.env.ROSINELDA_DB = ":memory:";
const { useDb, close } = await import("../lib/db.mjs");
const { seed } = await import("../scripts/seed.mjs");
const { clavesDeEquipo, rotarAccesos } = await import("../scripts/accesos.mjs");
const { default: handler } = await import("../api/tienda.js");
test("Turso y API de tienda", async (t) => {
  await seed();
  await seed();
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(async () => {
    server.close();
    await close();
  });
  async function api(op, body, cookie = "", code = 200) {
    const r = await fetch("http://127.0.0.1:" + server.address().port + "/api/tienda?op=" + op, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", cookie },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await r.json();
    assert.equal(r.status, code, JSON.stringify(data).slice(0, 150));
    return op === "login" ? r.headers.get("set-cookie")?.split(";")[0] : data;
  }
  const admin = await api("login", { username: "admin", password: "DemoAdmin26!" });
  const caja = await api("login", { username: "caja", password: "DemoCaja26!" });
  const panel = () => api("panel", null, caja);
  const stock = async () => (await panel()).supplies.find((s) => s.id === "helado").stock;
  const initial = await stock();
  const sale = (body = {}) => ({
    id: randomUUID(),
    items: [{ id: "copa-rosinelda", qty: 2, price: 450 }],
    method: "Tarjeta",
    card: "prueba-ok",
    total: 1006,
    discount: 25,
    ...body,
  });
  await t.test("solo administrador edita precios, inventario e IVA", async () => {
    await api("panel", null, "", 401);
    for (const op of ["product", "stock", "vat", "promo", "void"]) await api(op, {}, caja, 403);
    assert.equal((await api("catalog")).products.length, 21);
    assert.equal((await panel()).products.length, 24);
  });
  await t.test("el contacto público procede de Turso y la carga inicial conserva sus cambios", async () => {
    const contact = (await api("catalog")).contact;
    assert.equal(contact.phone, "+59362640108");
    assert.match(contact.embedUrl, /cid=15929683537056153605/);
    await useDb(
      (db) => db.run("UPDATE store_contact SET phoneLabel=? WHERE id=1", "Teléfono de prueba"),
      true,
    );
    await seed();
    assert.equal((await api("catalog")).contact.phoneLabel, "Teléfono de prueba");
  });
  await t.test("rechazo persistido y sin venta", async () => {
    const b = sale({ card: "prueba-no" });
    assert.equal((await api("checkout", b, caja)).status, "rejected");
    await api("checkout", b, caja);
    assert.equal((await panel()).attempts.length, 1);
    assert.equal((await panel()).invoices.length, 0);
    assert.equal(await stock(), initial);
  });
  await t.test("rollback forzado después de descontar stock", async () => {
    const { checkout } = await import("../lib/shop.mjs");
    await assert.rejects(
      useDb(async (db) => {
        await checkout(db, sale(), { username: "caja" });
        throw Error("corte");
      }, true),
      /corte/,
    );
    assert.equal(await stock(), initial);
    assert.equal((await panel()).invoices.length, 0);
    assert.equal((await panel()).attempts.length, 1);
  });
  await t.test("doble envío, descuento, IVA y comprobante", async () => {
    const b = sale();
    const [a, c] = await Promise.all([api("checkout", b, caja), api("checkout", b, caja)]);
    assert.equal(a.number, 1);
    assert.deepEqual(a, c);
    assert.equal(await stock(), initial - 6);
    const bill = await api("invoice&number=1", null, caja);
    assert.equal(bill.customer, "Consumidor final");
    assert.equal(bill.subtotal, 900);
    assert.equal(bill.discount, 25);
    assert.equal(bill.tax, 131);
    assert.equal(bill.total, 1006);
    assert.equal(bill.lines[0].qty, 2);
    assert.deepEqual(Object.fromEntries(bill.consumption.map((s) => [s.supply, s.quantity])), {
      helado: 6,
      fruta: 240,
      fresa: 50,
    });
    assert.equal((await panel()).payments[0].amount, 1006);
    await api("checkout", { ...b, total: 0 }, caja, 409);
  });
  await t.test("anulación única y stock restaurado", async () => {
    const original = (await panel()).products.find((p) => p.id === "copa-rosinelda");
    const recipe = (await panel()).recipes
      .filter((r) => r.product === original.id)
      .map((r) => ({ id: r.supply, qty: r.qty }));
    await api("product", { ...original, recipe: [{ id: "hielo", qty: 10 }] }, admin);
    const consumedBeforeVoid = (await panel()).supplies;
    await api("void", { number: 1, reason: "Prueba" }, admin);
    await api("void", { number: 1, reason: "Otra vez" }, admin, 409);
    assert.equal(await stock(), initial);
    assert.deepEqual((await panel()).payments, []);
    const bill = await api("invoice&number=1", null, caja);
    const restored = (await panel()).supplies;
    for (const used of bill.consumption) {
      const before = consumedBeforeVoid.find((s) => s.id === used.supply).stock;
      assert.equal(restored.find((s) => s.id === used.supply).stock - before, used.quantity);
    }
    assert.equal(bill.reason, "Prueba");
    await api("product", { ...original, recipe }, admin);
  });
  await t.test("última porción, pago en efectivo, reingreso y transferencia", async () => {
    await useDb((db) => db.run("UPDATE supplies SET stock=6 WHERE id='helado'"), true);
    const pay = () =>
      fetch("http://127.0.0.1:" + server.address().port + "/api/tienda?op=checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie: caja },
        body: JSON.stringify(sale({ method: "Efectivo", cash: 1100 })),
      });
    const results = await Promise.all([pay(), pay()]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await stock(), 0);
    await api("stock", { id: "helado", qty: 12, minimum: 5 }, admin);
    const r = await api("checkout", sale({ method: "Transferencia", reference: "DEMO-999" }), caja);
    assert.equal(r.number, 3);
    const cash = await api("invoice&number=2", null, caja);
    assert.equal(cash.cash - cash.total, 94);
    assert.equal((await api("invoice&number=3", null, caja)).reference, "DEMO-999");
    assert.equal(await stock(), 6);
    assert.equal((await panel()).top[0].qty, 4);
  });
  await t.test("cambios se reflejan en la carta y el precio anterior se rechaza", async () => {
    const p = (await panel()).products[0];
    const upd = { ...p, recipe: [{ id: "helado", qty: 2 }], price: 500 };
    await api("product", upd, admin);
    assert.equal((await api("catalog")).products[0].price, 500);
    await api("checkout", sale(), caja, 409);
    await api("product", { ...upd, active: false }, admin);
    assert.equal((await api("catalog")).products.length, 20);
    await api(
      "promo",
      { id: 1, title: "Especial", product: "copa-amor", description: "Prueba", active: true },
      admin,
    );
    assert.equal((await api("catalog")).promos[0].title, "Especial");
    await api("vat", { vat: 12 }, admin);
    assert.equal((await panel()).vat, 12);
  });
  await t.test(
    "el ranking conserva el producto renombrado y el comprobante conserva el nombre de venta",
    async () => {
      const p = (await panel()).products.find((p) => p.id === "copa-rosinelda");
      await api(
        "product",
        { ...p, title: "Copa de temporada", active: true, recipe: [{ id: "fruta", qty: 1 }] },
        admin,
      );
      const result = await api(
        "checkout",
        sale({
          items: [{ id: p.id, price: 500, qty: 1 }],
          discount: 0,
          total: 560,
        }),
        caja,
      );
      const top = (await panel()).top;
      assert.equal(top.length, 1);
      assert.equal(top[0].qty, 5);
      assert.equal(top[0].title, "Copa de temporada");
      assert.equal((await api("invoice&number=2", null, caja)).lines[0].title, "Copa Rosinelda");
      assert.equal(
        (await api("invoice&number=" + result.number, null, caja)).lines[0].title,
        "Copa de temporada",
      );
    },
  );
  await t.test("consulta un comprobante y movimientos anteriores a los últimos cien", async () => {
    const p = (await panel()).products.find((p) => p.id === "copa-rosinelda");
    const body = () => sale({ items: [{ id: p.id, price: p.price, qty: 1 }], discount: 0, total: 560 });
    for (let n = 0; n < 101; n++) await api("checkout", body(), caja);
    const first = await panel();
    assert.equal(first.invoices.length, 100);
    assert.ok(first.invoices.every((i) => i.number > 1));
    assert.equal((await api("invoice&number=1", null, caja)).total, 1006);
    assert.equal(first.moves.length, 100);
    assert.equal(first.hasEarlierMoves, true);
    await api("checkout", body(), caja);
    const next = await api("movements&before=" + first.moves.at(-1).id, null, caja);
    assert.equal(next.hasEarlierMoves, false);
    assert.ok(next.moves.length > 0 && next.moves[0].id < first.moves.at(-1).id);
    const observed = [...first.moves, ...next.moves].map((m) => m.id);
    const snapshot = await useDb((db) =>
      db.all("SELECT id FROM movements WHERE id<=? ORDER BY id DESC", first.moves[0].id),
    );
    assert.deepEqual(
      observed,
      snapshot.map((m) => m.id),
    );
    await api("movements&before=invalid", null, caja, 400);
    await api("movements&before=1", null, "", 401);
  });
  await t.test(
    "el acceso de producción es privado y la rotación conserva ventas y revoca las sesiones anteriores",
    async () => {
      assert.throws(() => clavesDeEquipo({}));
      assert.throws(() => clavesDeEquipo({ ROSINELDA_ADMIN_PASSWORD: randomUUID() }));
      const secret = { ROSINELDA_ADMIN_PASSWORD: randomUUID(), ROSINELDA_CASHIER_PASSWORD: randomUUID() };
      assert.throws(() =>
        clavesDeEquipo({ ...secret, ROSINELDA_CASHIER_PASSWORD: secret.ROSINELDA_ADMIN_PASSWORD }),
      );
      assert.equal(await rotarAccesos(secret), 2);
      for (const sid of [admin, caja]) {
        assert.equal((await api("session", null, sid)).loggedIn, false);
        await api("invoice&number=1", null, sid, 401);
        await api("checkout", {}, sid, 401);
      }
      for (const [usuario, clave] of Object.entries(clavesDeEquipo({}, true)))
        await api("login", { username: usuario, password: clave }, "", 401);
      const nuevaCaja = await api("login", {
        username: "caja",
        password: secret.ROSINELDA_CASHIER_PASSWORD,
      });
      const nuevaAdmin = await api("login", {
        username: "admin",
        password: secret.ROSINELDA_ADMIN_PASSWORD,
      });
      assert.equal((await api("panel", null, nuevaCaja)).user.role, "caja");
      assert.equal((await api("panel", null, nuevaAdmin)).user.role, "admin");
      await api("vat", { vat: 15 }, nuevaCaja, 403);
      assert.equal((await api("invoice&number=1", null, nuevaCaja)).total, 1006);
      assert.equal(await rotarAccesos(secret), 0);
      assert.equal((await api("session", null, nuevaCaja)).loggedIn, true);
    },
  );
});
