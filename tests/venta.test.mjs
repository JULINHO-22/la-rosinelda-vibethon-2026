import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
delete process.env.TURSO_AUTH_TOKEN;
delete process.env.TURSO_DATABASE_URL;
delete process.env.VERCEL;
process.env.ROSINELDA_DB = ":memory:";
const { useDb, close } = await import("../lib/db.mjs");
const { seed } = await import("../scripts/seed.mjs");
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
    assert.equal(bill.tax, 131);
    assert.equal(bill.total, 1006);
    assert.equal(bill.lines[0].qty, 2);
    assert.equal((await panel()).payments[0].amount, 1006);
    await api("checkout", { ...b, total: 0 }, caja, 409);
  });
  await t.test("anulación única y stock restaurado", async () => {
    await api("void", { number: 1, reason: "Prueba" }, admin);
    await api("void", { number: 1, reason: "Otra vez" }, admin, 409);
    assert.equal(await stock(), initial);
    assert.deepEqual((await panel()).payments, []);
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
});
