import { after, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";

delete process.env.TURSO_AUTH_TOKEN;
delete process.env.TURSO_DATABASE_URL;
delete process.env.VERCEL;
process.env.ROSINELDA_DB = ":memory:";
process.env.ROSINELDA_RETIROS = "demo";
process.env.ROSINELDA_ADMIN_PASSWORD = randomBytes(24).toString("hex");
process.env.ROSINELDA_CASHIER_PASSWORD = randomBytes(24).toString("hex");
const { close, useDb } = await import("../lib/db.mjs");
const { seed } = await import("../scripts/seed.mjs");
const { catalog, manage, checkout, invoice } = await import("../lib/shop.mjs");
const { availability, preorder } = await import("../lib/pickups.mjs");
const admin = { username: "admin", role: "admin" };
const cashier = { username: "caja", role: "caja" };
const carta = () => useDb((db) => catalog(db));
const opcion = () => carta().then((data) => data.flavors.find((f) => f.id === "naranja"));
const editar = (fields) => useDb((db) => manage(db, "flavor", {
  title: "Chocolate", color: "naranja", active: true, id: "naranja", ...fields,
}, admin), true);
const receipt = (number) => useDb((db) => invoice(db, number));
const stock = () => useDb(async (db) => (await db.get("SELECT stock FROM supplies WHERE id='helado'")).stock);
const order = (price) => ({
  lines: [{ creation: { base: "cono", sabores: ["Chocolate", "Chocolate"], salsa: false }, qty: 2, price }],
  card: "prueba-ok", ticket: randomBytes(32).toString("hex"), minutes: 30, total: 2 * price,
});
beforeEach(async () => {
  await close();
  await seed();
});
after(close);

test("Galería y precio de un sabor se validan y se puede restaurar la ficha base", async () => {
  const base = await opcion();
  assert.equal(base.adjustment, 0);
  for (const patch of [{ image: "foto-inexistente.webp" }, { price: 119 }, { price: 120.5 }, { category: " " }]) {
    await assert.rejects(editar(patch), { status: 400 });
    assert.deepEqual(await opcion(), base);
  }
  await assert.rejects(editar({ price: 155, basePrice: 119 }), { status: 409 });
  await editar({ price: 155, category: "Especial", image: "paletas.webp" });
  await editar({ color: "rosa" });
  const actual = await opcion();
  assert.equal(actual.price, 155);
  assert.equal(actual.category, "Especial");
  assert.equal(actual.image, "paletas.webp");
  await editar({ price: null, category: null, image: null });
  assert.deepEqual(await opcion(), base);
});

test("El extra se suma por bola, conserva su importe histórico y al anular se devuelven solo los insumos consumidos", async () => {
  const antes = await stock();
  await editar({ price: 155 });
  const viejo = order(270);
  await assert.rejects(useDb((db) => availability(db, { lines: viejo.lines })), { status: 409 });
  await assert.rejects(useDb((db) => preorder(db, viejo), true), { status: 409 });
  assert.equal(await stock(), antes);
  const compra = order(340);
  const { number } = await useDb((db) => preorder(db, compra), true);
  const factura = await receipt(number);
  assert.equal(factura.total, 680);
  assert.equal(factura.tax, 89);
  assert.equal(factura.lines.reduce((suma, l) => suma + l.qty * l.price, 0), factura.subtotal);
  assert.deepEqual(factura.choices, [{ title: "Chocolate", qty: 4, adjustment: 35 }]);
  assert.equal(await stock(), antes - 4);
  await editar({ title: "Prueba especial", price: 199 });
  assert.equal((await useDb((db) => preorder(db, compra), true)).number, number);
  assert.deepEqual((await receipt(number)).lines, factura.lines);
  assert.deepEqual((await receipt(number)).choices, factura.choices);
  await useDb((db) => manage(db, "void", { number, reason: "Prueba en memoria" }, admin), true);
  assert.equal(await stock(), antes);
});

test("Caja comprueba el precio del sabor en la base incluso con un importe anterior", async () => {
  const intento = {
    id: randomUUID(), items: [{ id: "cono", price: 150, qty: 1 }], flavors: [{ id: "naranja", qty: 1 }],
    discount: 0, total: 150, method: "Efectivo", cash: 200,
  };
  await editar({ price: 135 });
  await assert.rejects(useDb((db) => checkout(db, intento, cashier), true), { status: 409 });
  const venta = await useDb((db) => checkout(db, { ...intento, total: 165 }, cashier), true);
  assert.equal((await receipt(venta.number)).total, 165);
});

test("Una receta antigua incompatible se bloquea tanto antes como durante el pago", async () => {
  await useDb((db) => db.run("DELETE FROM recipes WHERE product='cono' AND supply='helado'"), true);
  const compra = order(270);
  await assert.rejects(useDb((db) => availability(db, { lines: compra.lines })), /bola de helado/);
  await assert.rejects(useDb((db) => preorder(db, compra), true), /bola de helado/);
  assert.equal((await useDb((db) => db.get("SELECT COUNT(*) n FROM sales"))).n, 0);
});
