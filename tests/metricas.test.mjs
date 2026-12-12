import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

for (const key of [
  "VERCEL",
  "TURSO_DATABASE_URL",
  "TURSO_AUTH_TOKEN",
  "ROSINELDA_ADMIN_PASSWORD",
  "ROSINELDA_CASHIER_PASSWORD",
])
  delete process.env[key];
process.env.ROSINELDA_DB = ":memory:";
const { useDb, close, today } = await import("../lib/db.mjs");
const { seed } = await import("../scripts/seed.mjs");
const { panel, checkout, catalog, manage } = await import("../lib/shop.mjs");
const admin = { username: "admin", role: "admin" };
const caja = { username: "caja", role: "caja" };

test("ventas reales de la demo, helado del día y sugerencias de inventario", async (t) => {
  t.after(close);
  await seed();
  const resumen = () => useDb((db) => panel(db, caja));
  const carta = () => useDb((db) => catalog(db));
  const cambiar = (op, args) => useDb((db) => manage(db, op, args, admin), true);
  const cobro = (args) => useDb((db) => checkout(db, args, caja), true);
  const pedido = {
    id: randomUUID(),
    items: [{ id: "copa-rosinelda", qty: 1, price: 450 }],
    method: "Tarjeta",
    card: "prueba-ok",
    discount: 0,
    total: 450,
    flavors: [
      { id: "rosa", qty: 1 },
      { id: "azul", qty: 2 },
    ],
  };
  await t.test("ningún resultado ficticio, ni tras un intento rechazado", async () => {
    assert.equal((await cobro({ ...pedido, id: randomUUID(), card: "prueba-no" })).status, "rejected");
    assert.equal((await carta()).dailyPick, null);
    const inicial = await resumen();
    assert.deepEqual(inicial.hourly, []);
    assert.deepEqual(inicial.byFlavor, []);
    assert.deepEqual(
      inicial.restock.find((s) => s.id === "cono"),
      { id: "cono", weekly: 0, target: 20, qty: 10 },
    );
  });
  const venta = await cobro(pedido);
  const dia = today();
  const hora = new Date(dia + "T22:15:00-05:00").toISOString();
  await useDb((db) => db.run("UPDATE sales SET created=?", hora), true);
  await t.test(
    "una venta a las 22 h de Ibarra con dos sabores cuenta una sola vez aunque se reenvíe",
    async () => {
      await cobro(pedido);
      const privado = await resumen();
      assert.deepEqual(privado.hourly, [{ hour: 22, amount: 450, qty: 1 }]);
      assert.deepEqual(privado.byFlavor, [
        { id: "azul", qty: 2 },
        { id: "rosa", qty: 1 },
      ]);
      const publico = await carta();
      assert.deepEqual(publico.dailyPick, { kind: "flavor", id: "azul", days: 1 });
      for (const key of ["hourly", "byFlavor", "restock", "sales"]) assert(!(key in publico));
    },
  );
  await t.test("un sabor inactivo deja de recomendarse y conserva el historial privado", async () => {
    await useDb((db) => db.run("UPDATE flavors SET active=0 WHERE id='azul'"), true);
    assert.equal((await carta()).dailyPick.id, "rosa");
    assert.equal((await resumen()).byFlavor[0].id, "azul");
    await useDb((db) => db.run("UPDATE flavors SET active=0"), true);
    assert.deepEqual((await carta()).dailyPick, { kind: "product", id: "copa-rosinelda", days: 1 });
    await useDb((db) => db.run("UPDATE flavors SET active=1"), true);
  });
  await t.test("si hoy no se vendió, el cálculo usa siete días incluyendo hoy", async () => {
    const desde = (n) => new Date(Date.parse(dia) - n * 86400000).toISOString().slice(0, 10);
    await useDb((db) => db.run("UPDATE sales SET day=?", desde(6)), true);
    assert.equal((await carta()).dailyPick.days, 7);
    assert.deepEqual((await resumen()).hourly, []);
    await useDb((db) => db.run("UPDATE sales SET day=?", desde(7)), true);
    assert.equal((await carta()).dailyPick, null);
    await useDb((db) => db.run("UPDATE sales SET day=?", dia), true);
  });
  await t.test(
    "la sugerencia usa los consumos netos, no registra un ingreso y desaparece al reponer",
    async () => {
      await useDb((db) => db.run("UPDATE supplies SET minimum=10,stock=6 WHERE id='fruta'"), true);
      const sugerencia = (await resumen()).restock.find((r) => r.id === "fruta");
      assert.deepEqual(sugerencia, { id: "fruta", weekly: 120, target: 45, qty: 39 });
      assert.equal((await resumen()).supplies.find((s) => s.id === "fruta").stock, 6);
      await cambiar("stock", { id: "fruta", minimum: 10, qty: sugerencia.qty });
      assert(!(await resumen()).restock.some((s) => s.id === "fruta"));
    },
  );
  await t.test("una anulación desaparece del destacado, de ambas series y del consumo", async () => {
    await cambiar("void", { number: venta.number, reason: "Comprobación" });
    await cambiar("stock", { id: "fruta", minimum: 170, qty: 0 });
    const despues = await resumen();
    assert.deepEqual(despues.byFlavor, []);
    assert.deepEqual(despues.hourly, []);
    assert.equal(despues.restock.find((s) => s.id === "fruta").weekly, 0);
    assert.equal((await carta()).dailyPick, null);
  });
});
