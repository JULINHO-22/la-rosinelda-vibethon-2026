import assert from "node:assert/strict";
import test from "node:test";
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
process.env.ROSINELDA_RETIROS = "demo";
const { close, useDb } = await import("../lib/db.mjs");
const { seed } = await import("../scripts/seed.mjs");
const { catalog, manage, checkout } = await import("../lib/shop.mjs");
const { preorder } = await import("../lib/pickups.mjs");
const admin = { role: "admin", username: "admin" };
const cashier = { role: "caja", username: "caja" };
const live = () => useDb((db) => catalog(db));
const manageFlavor = (body, user = admin) => useDb((db) => manage(db, "flavor", body, user), true);
const purchase = (flavors, extra = {}) =>
  useDb(
    (db) =>
      checkout(
        db,
        {
          id: randomUUID(),
          method: "Tarjeta",
          card: "prueba-ok",
          discount: 0,
          total: 450,
          items: [{ id: "copa-rosinelda", price: 450, qty: 1 }],
          flavors,
          ...extra,
        },
        cashier,
      ),
    true,
  );
const sold = () => useDb((db) => db.all("SELECT flavor,qty FROM sale_flavors ORDER BY flavor"));

test("Los sabores de Turso se administran y se registran en caja y en pedidos", async (t) => {
  t.after(close);
  await seed();
  const initial = (await live()).flavors;
  assert.deepEqual(
    initial.map((f) => f.title),
    ["Chocolate", "Chicle", "Fresa", "Rompasa", "Vainilla"],
  );
  const flavor = { title: "Sabor de prueba", active: true, color: "crema" };
  await t.test("edición restringida, altas válidas y semilla idempotente", async () => {
    await assert.rejects(manageFlavor(flavor, cashier), { status: 403 });
    await assert.rejects(manageFlavor({ ...flavor, color: "inválido" }), { status: 400 });
    await assert.rejects(manageFlavor({ ...flavor, title: "<img>" }), { status: 400 });
    await assert.rejects(manageFlavor({ ...flavor, title: "chócolate" }), { status: 409 });
    const revision = () => useDb((db) => db.get("SELECT revision FROM catalog_revision WHERE id=1"));
    const before = await revision();
    await manageFlavor(flavor);
    assert.equal((await revision()).revision, before.revision + 1);
    const added = (await live()).flavors.at(-1);
    assert.equal(added.title, flavor.title);
    await manageFlavor({ ...added, title: "Cambio de prueba", active: false });
    await seed();
    assert.deepEqual((await live()).flavors, initial);
    const internal = await useDb((db) => catalog(db, true));
    assert.equal(internal.flavors.at(-1).title, "Cambio de prueba");
    assert.equal(internal.flavors.at(-1).active, 0);
    await assert.rejects(purchase([{ id: added.id, qty: 1 }]), { status: 409 });
  });
  await t.test("rechaza cantidades imposibles y evita duplicar los sabores por reintento", async () => {
    const selected = [
      { id: "azul", qty: 2 },
      { id: "rosa", qty: 1 },
    ];
    await assert.rejects(purchase([{ id: "azul", qty: 4 }]), { status: 400 });
    await assert.rejects(purchase([{ id: "azul", qty: 1.5 }]), { status: 400 });
    await assert.rejects(purchase([selected[1], selected[1]]), { status: 409 });
    await purchase(selected, { card: "prueba-no" });
    assert.deepEqual(await sold(), []);
    const id = randomUUID();
    await purchase(selected, { id });
    await purchase(selected, { id });
    assert.deepEqual(await sold(), [
      { flavor: "azul", qty: 2 },
      { flavor: "rosa", qty: 1 },
    ]);
  });
  await t.test("la web multiplica por cantidad y rechaza recetas con sabores inactivos", async () => {
    const buy = () =>
      useDb(
        (db) =>
          preorder(db, {
            ticket: "9".repeat(64),
            minutes: 15,
            card: "prueba-ok",
            total: 480,
            lines: [
              {
                creation: { base: "vaso", sabores: ["Chocolate", "Chocolate"], salsa: false },
                qty: 2,
                price: 240,
              },
            ],
          }),
        true,
      );
    await manageFlavor({ ...initial[0], active: false });
    await assert.rejects(buy(), { status: 400 });
    await manageFlavor({ ...initial[0], active: true });
    await buy();
    await buy();
    assert.deepEqual(
      (await sold()).find((s) => s.flavor === "naranja"),
      { flavor: "naranja", qty: 4 },
    );
  });
});
