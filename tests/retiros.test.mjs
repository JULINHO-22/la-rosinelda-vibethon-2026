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
      await api("availability", { lines: [cono] }, "", 404);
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

  await t.test("la consulta de cantidades usa la carta y solo admite líneas públicas y creaciones válidas", async () => {
    await api("availability", null, "", 405);
    for (const invalid of [
      { lines: [] },
      { lines: Array(61).fill(vaso) },
      { lines: [banana], ticket: "sin datos privados" },
      { lines: [cono], redeem: 1 },
      { lines: [{ ...cono, creation: { ...cono.creation, sabores: ["Otro"] } }] },
      ...[0, -1, 1.5, 100, "10"].map((qty) => ({ lines: [{ ...vaso, qty }] })),
    ]) await api("availability", invalid, "", 400);
    for (const line of [{ ...banana, price: 475 }, { id: "sabor", qty: 1, price: 120 }])
      await api("availability", { lines: [line] }, "", 409);
    const valid = await api("availability", { lines: [banana, vaso, cono] });
    assert.deepEqual(valid, { ok: true, message: "", suggested: [2, 1, 1], limits: [58, 48, 10] });
    const { availability } = await import("../lib/pickups.mjs");
    let calls = 0;
    const batchResult = await useDb((db) => availability({
      async batch(queries, mode) {
        calls++;
        assert.equal(mode, "deferred");
        const results = [];
        for (const { sql } of queries) {
          assert.match(sql, /^SELECT /);
          results.push({ rows: await db.all(sql) });
        }
        return results;
      },
    }, { lines: [banana, vaso, cono] }));
    assert.equal(calls, 1);
    assert.deepEqual(batchResult, valid);
    assert.deepEqual(await stock(), before);
    assert.deepEqual((await panel()).attempts, []);
  });

  await t.test("corrige listas antiguas con 53 conos y 48 vasitos sin cambiar la receta ni cobrar", async () => {
    const triple = {
      creation: { base: "vaso", sabores: ["Chocolate", "Fresa", "Rompasa"], salsa: true },
      price: 400,
      qty: 48,
    };
    const lines = [{ ...cono, qty: 53 }, triple];
    const result = await api("availability", { lines });
    assert.equal(result.ok, false);
    assert.deepEqual(result.limits, [0, 0]);
    assert.deepEqual(result.suggested, [10, 26]);
    assert.match(result.message, /Cono de 3 bolas.*10 unidades.*Vasito de 3 bolas.*26 unidades/);
    assert.doesNotMatch(result.message, /Bola de helado|suficiente cono/i);
    const adjusted = lines.map((item, i) => ({ ...item, qty: result.suggested[i] }));
    assert.equal((await api("availability", { lines: adjusted })).ok, true);
    const conflict = await api("preorder", order({ lines, total: 41990 }), "", 409);
    assert.equal(conflict.error, result.message);
    const twenty = [{ ...cono, qty: 20 }];
    const one = await api("availability", { lines: twenty });
    assert.deepEqual(one.limits, [10]);
    assert.match(one.message, /10 unidades/);
    assert.equal((await api("preorder", order({ lines: twenty, total: 8600 }), "", 409)).error, one.message);
    assert.deepEqual(await stock(), before);
    assert.deepEqual((await panel()).attempts, []);
  });

  await t.test("si se agotan los conos, cambiar la cantidad de bolas no es la solución", async () => {
    await useDb((db) => db.run("UPDATE supplies SET stock=0 WHERE id='cono'"), true);
    try {
      const item = { ...cono, price: 150, creation: { base: "cono", sabores: ["Fresa"], salsa: false } };
      for (const line of [cono, item]) {
        const result = await api("availability", { lines: [line] });
        assert.deepEqual(result.limits, [0]);
        assert.match(result.message, /agotaron los conos.*vasito/);
        assert.equal(result.ok, false);
      }
      assert.equal((await api("availability", { lines: [vaso] })).ok, true);
    } finally {
      await useDb((db) => db.run("UPDATE supplies SET stock=? WHERE id='cono'", before.cono), true);
    }
  });

  await t.test("cada máximo descuenta las otras recetas y el regalo antes de confirmar", async () => {
    const payaso = { id: "payaso", price: 375, qty: 2 };
    const lines = [payaso, { ...cono, qty: 8 }];
    const together = await api("availability", { lines });
    assert.equal(together.ok, true);
    assert.deepEqual(together.limits, [2, 8]);
    const busy = await api("availability", { lines: [{ ...payaso, qty: 10 }, cono] });
    assert.deepEqual(busy.limits, [9, 0]);
    assert.deepEqual(busy.suggested, [10, 0]);
    assert.match(busy.message, /otros productos/);
    const triple = {
      creation: { base: "vaso", sabores: ["Chocolate", "Fresa", "Fresa"], salsa: false },
      price: 360,
      qty: 33,
    };
    const full = await api("availability", { lines: [triple] });
    assert.deepEqual(full.limits, [33]);
    assert.equal(full.ok, true);
    const gift = await api("availability", { lines: [triple], redeem: true });
    assert.equal(gift.ok, false);
    assert.deepEqual(gift.limits, [32]);
    assert.deepEqual(gift.suggested, [32]);
    assert.match(gift.message, /Vasito de 3 bolas.*32 unidades/);
    assert.deepEqual(await stock(), before);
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
    const { invoice: personal, ...resumen } = a;
    assert.ok(personal, "El pago aprobado debe devolver una factura lista para guardar sin conexión");
    assert.deepEqual(await status(), resumen);
    const conFactura = () => api("pickupStatus", { ticket: body.ticket, includeInvoice: true });
    assert.deepEqual(await conFactura(), a);
    await api("pickupStatus", { ticket: order().ticket, includeInvoice: true }, "", 404);
    await api("pickupStatus", { ticket: body.ticket, includeInvoice: true, number: 99 }, "", 400);
    await api("pickupStatus", { ticket: body.ticket, includeInvoice: "true" }, "", 400);
    await api("invoice&number=" + number, null, "", 401);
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
    for (const key of ["code", "ticket", "ticketHash", "invoice"]) assert.ok(!(key in snapshot.pickups[0]));
    const invoice = await api("invoice&number=" + number, null, caja);
    assert.equal(invoice.total, body.total);
    assert.equal(invoice.username, "web");
    assert.equal(invoice.tax, 187);
    assert.equal(invoice.method, "Tarjeta");
    assert.equal(invoice.lines.find((l) => l.product === banana.id).price, 380);
    const visibles = [
      "number", "created", "issuerRuc", "customer", "customerDocument", "subtotal", "discount",
      "taxIncluded", "base", "rate", "tax", "total", "method", "voided", "qr",
    ];
    assert.deepEqual(personal, {
      ...Object.fromEntries(visibles.map((key) => [key, invoice[key]])),
      lines,
    });
    assert.equal(personal.lines.reduce((suma, l) => suma + l.price * l.qty, 0), personal.subtotal);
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
    assert.deepEqual((await conFactura()).invoice, personal);
    assert.ok(!("code" in (await api("preorder", body))));
    assert.deepEqual(await stock(), after);
  });

  await t.test("la anulación de administración restituye insumos y bloquea la entrega", async () => {
    const baseline = await stock();
    const body = order();
    const { number, code, invoice } = await api("preorder", body);
    await api("pickupState", { number, status: "ready" }, caja);
    const cancellation = { number, reason: "Prueba de anulación" };
    await api("void", cancellation, caja, 403);
    await api("void", cancellation, admin);
    const receipt = await api("pickupStatus", { ticket: body.ticket, includeInvoice: true });
    assert.equal(receipt.status, "voided");
    assert.ok(!("code" in receipt));
    const cancelada = await api("invoice&number=" + number, null, caja);
    assert.ok(receipt.invoice.voided);
    assert.notEqual(receipt.invoice.qr, invoice.qr);
    assert.deepEqual(receipt.invoice, { ...invoice, voided: cancelada.voided, qr: cancelada.qr });
    assert.equal((await pickups()).find((p) => p.number === number).status, "voided");
    await api("pickupState", { number, status: "collected", code }, caja, 409);
    assert.deepEqual(await stock(), baseline);
  });

  await t.test("no acepta un pedido que excede las porciones disponibles", async () => {
    const body = order();
    assert.equal((await api("availability", { lines: body.lines })).ok, true);
    await useDb((db) => db.run("UPDATE supplies SET stock=0 WHERE id='cono'"), true);
    const baseline = await stock();
    const previous = await pickups();
    const conflict = await api("preorder", body, "", 409);
    const current = await api("availability", { lines: body.lines });
    assert.equal(current.ok, false);
    assert.equal(current.limits.at(-1), 0);
    assert.match(conflict.error, /Se agotaron los conos.*vasito/);
    assert.equal(conflict.error, current.message);
    assert.doesNotMatch(conflict.error, /desmarca/i);
    assert.deepEqual(await stock(), baseline);
    assert.deepEqual(await pickups(), previous);
  });
});
