import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { familiasActivas } from "../catalogo/portadas-medios.js";

delete process.env.TURSO_DATABASE_URL;
delete process.env.TURSO_AUTH_TOKEN;
delete process.env.VERCEL;
process.env.ROSINELDA_DB = ":memory:";
process.env.ROSINELDA_ADMIN_PASSWORD = randomBytes(24).toString("hex");
process.env.ROSINELDA_CASHIER_PASSWORD = randomBytes(24).toString("hex");
const { close, batch, useDb, cloud } = await import("../lib/db.mjs");
assert.equal(cloud, false);
const { fichaDelLocal, perfilDelLocal, atencionDelLocal } = await import("../scripts/contacto.mjs");
const { catalog } = await import("../lib/shop.mjs");
const { seed } = await import("../scripts/seed.mjs");

test("La migración del perfil se puede repetir y conserva la ficha y la historia existentes", async (t) => {
  t.after(close);
  // Simula una instalación anterior en la que solo existe store_contact.
  await batch(fichaDelLocal.slice(0, -perfilDelLocal.length));
  await useDb((db) => db.run("UPDATE store_contact SET address=?,city=?,email=? WHERE id=1",
    "Calle 6 y Avenida 4", "Ciudad de prueba, Provincia · País", "local@example.com"), true);
  const ficha = () => useDb((db) => db.get("SELECT * FROM store_contact WHERE id=1"));
  const anterior = await ficha();
  await batch(perfilDelLocal);
  assert.deepEqual(await ficha(), anterior);
  await useDb((db) => db.run("UPDATE store_profile SET foundedYear=?,story=?,sourceLabel=? WHERE id=1",
    1995, "Nuestra historia de prueba.", "Guía municipal"), true);
  await batch(perfilDelLocal);
  assert.deepEqual(await ficha(), anterior);
  await batch(await atencionDelLocal());
  await seed();
  assert.deepEqual(await ficha(), { ...anterior, phone: "+593992579079", phoneLabel: "099 257 9079" });
  const { contact } = await useDb((db) => catalog(db));
  assert.equal(contact.foundedYear, 1995);
  assert.equal(contact.story, "Nuestra historia de prueba.");
  assert.equal(contact.sourceLabel, "Guía municipal");
  assert.equal(contact.city, anterior.city);
  assert.equal(contact.locality, "Ciudad de prueba");
  assert.equal(contact.address, anterior.address);
  assert.equal(contact.email, anterior.email);
});

test("El horario se obtiene de la base y la migración conserva los cambios del local", async (t) => {
  t.after(close);
  await seed();
  await batch([
    { sql: "UPDATE store_contact SET phone=NULL,phoneLabel=NULL,email=' ' WHERE id=1", args: [] },
    {
      sql: "UPDATE store_profile SET hours=?,hoursSource=NULL,hoursDemo=1 WHERE id=1",
      args: ["Viernes de 14:00 a 18:00"],
    },
  ]);
  await batch(await atencionDelLocal());
  await batch(await atencionDelLocal());
  const { contact } = await useDb((db) => catalog(db));
  assert.equal(contact.hours, "Viernes de 14:00 a 18:00");
  assert.equal(contact.hoursSource, null);
  assert.equal(contact.hoursDemo, true);
  assert.equal(contact.phone, "+593992579079");
  assert.equal(contact.email, "artisanrosinelda@gmail.com");
});

test("Las familias de portada siguen las categorías activas incluso después de cambiarlas", () => {
  const banana = { id: "banana-split", category: "Postres fríos" };
  const paleta = { id: "paletas", category: "Paletas de la casa", image: "paleta-actual.webp" };
  const alternativa = { id: "ensalada", category: banana.category };
  assert.deepEqual(familiasActivas([banana, paleta, alternativa]).map((f) => f.category), [banana.category]);
  assert.deepEqual(familiasActivas([paleta]), [
    { category: paleta.category, productId: paleta.id, image: paleta.image },
  ]);
  assert.deepEqual(familiasActivas([]), []);
});
