import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import test from "node:test";

delete process.env.TURSO_AUTH_TOKEN;
delete process.env.TURSO_DATABASE_URL;
delete process.env.VERCEL;
process.env.ROSINELDA_DB = ":memory:";
process.env.ROSINELDA_RETIROS = "demo";
process.env.ROSINELDA_ADMIN_PASSWORD = randomBytes(24).toString("hex");
process.env.ROSINELDA_CASHIER_PASSWORD = randomBytes(24).toString("hex");
const { close, useDb } = await import("../lib/db.mjs");
const { seed } = await import("../scripts/seed.mjs");
const { default: handler } = await import("../api/tienda.js");

const banana = { id: "banana-split", price: 380, qty: 2 };
const vaso = {
  creation: { base: "vaso", sabores: ["Fresa", "Vainilla"], salsa: false },
  price: 240,
  qty: 1,
};
const cono = {
  creation: { base: "cono", sabores: ["Chocolate", "Chicle", "Rompasa"], salsa: true },
  price: 430,
  qty: 1,
};
const order = (values = {}) => ({
  ticket: randomBytes(32).toString("hex"),
  lines: [banana, vaso, cono],
  minutes: 30,
  total: 1430,
  card: "prueba-ok",
  ...values,
});

test("Pedidos para retirar con pago simulado", async (t) => {
  await seed({ ofertaDemo: true });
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
  const panel = () => api("panel", null, caja);
  const pickups = () => api("pickups", null, caja);
  const stock = async () => Object.fromEntries((await panel()).supplies.map((s) => [s.id, s.stock]));
  const before = await stock();

  await t.test("el anticipo requiere activar la demostración y la lista es privada", async () => {
    const body = order();
    delete process.env.ROSINELDA_RETIROS;
    try {
      await api("preorder", body, "", 404);
      await api("pickupStatus", { ticket: body.ticket }, "", 404);
    } finally {
      process.env.ROSINELDA_RETIROS = "demo";
    }
    const forbidden = await api("login", { username: "web", password: "sin-acceso" }, "", 401);
    assert.equal(forbidden, undefined);
    await api("pickups", null, "", 401);
    await api("pickupState", { number: 1, status: "ready" }, "", 401);
    await api("pickupStatus", { ticket: "1" }, "", 400);
    await api("pickupStatus", { ticket: body.ticket }, "", 404);
  });

  await t.test("rechaza importes, sabores, insumos privados y campos ajenos al formulario", async () => {
    for (const values of [
      { discount: 1 },
      { customer: "Prueba" },
      { minutes: 1 },
      { card: "otra" },
      { lines: [] },
      { lines: [{ ...banana, qty: 1.1 }] },
      { lines: [{ ...vaso, creation: { ...vaso.creation, sabores: ["Otros"] } }] },
      { lines: [{ ...cono, creation: { ...cono.creation, base: "otra" } }] },
    ])
      await api("preorder", order(values), "", 400);
    for (const values of [
      { total: 1 },
      { lines: [{ id: "sabor", price: 120, qty: 1 }], total: 120 },
      { lines: [{ ...banana, price: 1 }], total: 2 },
      { lines: [{ ...cono, price: 390 }], total: 390 },
    ])
      await api("preorder", order(values), "", 409);
    assert.deepEqual((await panel()).attempts, []);
    assert.deepEqual(await stock(), before);
  });

  await t.test("una interrupción al guardar el retiro revierte la venta completa", async () => {
    const { preorder } = await import("../lib/pickups.mjs");
    const body = order();
    await assert.rejects(
      useDb(async (db) => {
        await preorder(db, body);
        throw Error("Abortar prueba");
      }, true),
      /Abortar prueba/,
    );
    const { attempts, invoices, pickups } = await panel();
    assert.deepEqual(attempts, []);
    assert.deepEqual(invoices, []);
    assert.deepEqual(pickups, []);
    assert.deepEqual(await stock(), before);
  });

  await t.test("un rechazo repetido conserva un intento sin venta, reserva ni cargo de stock", async () => {
    const body = order({ card: "prueba-no" });
    for (let i = 0; i < 2; i++) assert.deepEqual(await api("preorder", body), { status: "rejected" });
    const { attempts, invoices, pickups } = await panel();
    assert.equal(attempts.length, 1);
    assert.equal(attempts[0].status, "rejected");
    assert.deepEqual(invoices, []);
    assert.deepEqual(pickups, []);
    assert.deepEqual(await stock(), before);
    await api("pickupStatus", { ticket: body.ticket }, "", 404);
  });

  await t.test("doble envío, importe promocional, desglose de recetas y entrega con código", async () => {
    const body = order();
    const [a, b] = await Promise.all([api("preorder", body), api("preorder", body)]);
    assert.deepEqual(a, b);
    const { number, code, pickupAt, created, lines } = a;
    const status = () => api("pickupStatus", { ticket: body.ticket });
    assert.equal(a.status, "preparing");
    assert.match(code, /^\d{6}$/);
    assert.ok(Math.abs(Date.parse(pickupAt) - Date.parse(created) - 1800000) < 5000);
    assert.deepEqual(await status(), a);
    assert.deepEqual(
      lines.map((l) => l.price),
      [380, 240, 430],
    );
    assert.match(lines[1].description, /Fresa.*Vainilla/);
    assert.match(lines[2].description, /Chocolate.*Chicle.*Rompasa.*salsa/);
    await api("preorder", { ...body, minutes: 60 }, "", 409);
    const snapshot = await panel();
    assert.equal(snapshot.invoices.length, 1);
    assert.equal(snapshot.attempts.length, 2);
    assert.equal(snapshot.pickups.length, 1);
    assert.deepEqual(snapshot.pickups, await pickups());
    for (const key of ["code", "ticket", "ticketHash"]) assert.ok(!(key in snapshot.pickups[0]));
    const invoice = await api("invoice&number=" + number, null, caja);
    assert.equal(invoice.total, body.total);
    assert.equal(invoice.username, "web");
    assert.equal(invoice.tax, 187);
    assert.equal(invoice.method, "Tarjeta");
    assert.equal(invoice.lines.find((l) => l.product === banana.id).price, 380);
    const after = await stock();
    for (const [id, used] of Object.entries({ helado: 11, fruta: 200, fresa: 80, cono: 1, salsa: 20 }))
      assert.equal(before[id] - after[id], used);
    const deliver = { number, status: "collected", code };
    await api("pickupState", deliver, caja, 409);
    await api("pickupState", { number, status: "ready" }, admin);
    assert.equal((await status()).status, "ready");
    const wrong = code === "000000" ? "999999" : "000000";
    await api("pickupState", { ...deliver, code: wrong }, caja, 400);
    assert.equal((await status()).status, "ready");
    await api("pickupState", deliver, caja);
    await api("pickupState", deliver, caja, 409);
    assert.equal((await status()).status, "collected");
    assert.ok(!("code" in (await api("preorder", body))));
    assert.deepEqual(await stock(), after);
  });

  await t.test("la anulación de administración restituye insumos y bloquea la entrega", async () => {
    const baseline = await stock();
    const body = order();
    const { number, code } = await api("preorder", body);
    await api("pickupState", { number, status: "ready" }, caja);
    const cancellation = { number, reason: "Prueba de anulación" };
    await api("void", cancellation, caja, 403);
    await api("void", cancellation, admin);
    const receipt = await api("pickupStatus", { ticket: body.ticket });
    assert.equal(receipt.status, "voided");
    assert.ok(!("code" in receipt));
    assert.equal((await pickups()).find((p) => p.number === number).status, "voided");
    await api("pickupState", { number, status: "collected", code }, caja, 409);
    assert.deepEqual(await stock(), baseline);
  });

  await t.test("no acepta un pedido que excede las porciones disponibles", async () => {
    await useDb((db) => db.run("UPDATE supplies SET stock=0 WHERE id='cono'"), true);
    const baseline = await stock();
    const previous = await pickups();
    await api("preorder", order(), "", 409);
    assert.deepEqual(await stock(), baseline);
    assert.deepEqual(await pickups(), previous);
  });
});
