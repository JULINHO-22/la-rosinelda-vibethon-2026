import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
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
const { catalog } = await import("../lib/shop.mjs");
test("Turso y API de tienda", async (t) => {
  await seed();
  await seed();
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(async () => {
    server.close();
    await close();
  });
  await t.test("la carta permite una sola consulta remota y filtra medios privados", async () => {
    await useDb(async (db) => {
      const expected = await catalog(db);
      const publicUrl = "https://ejemplo.public.blob.vercel-storage.com/helado.webp";
      const observed = await catalog({
        async batch(queries, mode) {
          assert.equal(mode, "deferred");
          const results = [];
          for (const { sql } of queries) {
            const rows = await db.all(sql);
            if (sql.includes("FROM media")) {
              rows.push(
                { filename: "helado.webp", url: publicUrl },
                { filename: "privado.webp", url: publicUrl + "?firma=prueba" },
                { filename: "otro.webp", url: "https://example.org/otro.webp" },
                { filename: "malformado.webp", url: "sin URL" },
              );
            }
            results.push({ rows });
          }
          return results;
        },
      });
      assert.deepEqual(observed, { ...expected, media: { "helado.webp": publicUrl } });
    });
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
  const updates = (revision) => api("revision&from=" + revision, null, caja);
  const stock = async () => (await panel()).supplies.find((s) => s.id === "helado").stock;
  const initial = await stock();
  const sale = (body = {}) => ({
    id: randomUUID(),
    items: [{ id: "copa-rosinelda", qty: 2, price: 450 }],
    method: "Tarjeta",
    card: "prueba-ok",
    total: 875,
    discount: 25,
    ...body,
  });
  await t.test("solo administrador edita precios, inventario e IVA", async () => {
    await api("panel", null, "", 401);
    for (const op of ["product", "productState", "stock", "vat", "promo", "void"]) await api(op, {}, caja, 403);
    assert.equal((await api("catalog")).products.length, 21);
    assert.equal((await panel()).products.length, 24);
  });
  await t.test("la galería exige administrador, descarta archivos inválidos y limita cargas distintas", async () => {
    const foto = { bytes: await readFile("catalogo/assets/affogato.webp", "base64") };
    await api("upload", foto, "", 401);
    await api("upload", foto, caja, 403);
    await api("upload", { bytes: Buffer.from("<svg/>").toString("base64") }, admin, 400);
    const { filename } = await api("upload", foto, admin);
    assert.match(filename, /^subida-[a-f0-9]{64}\.webp$/);
    await useDb(async (db) => {
      for (let n = 1; n < 24; n++)
        await db.run("INSERT INTO media VALUES(?,?)", "subida-prueba-" + n, "local");
    }, true);
    assert.deepEqual(await api("upload", foto, admin), { filename });
    await api("upload", { bytes: await readFile("catalogo/assets/crepes.webp", "base64") }, admin, 409);
    await useDb((db) => db.run("DELETE FROM media WHERE filename LIKE 'subida-%'"), true);
  });
  await t.test(
    "solo una sesión de equipo consulta cambios y una escritura fallida no avanza la revisión",
    async () => {
      await api("revision&from=-1", null, "", 401);
      const { revision, vat } = await panel();
      assert.ok(Number.isSafeInteger(revision));
      assert.deepEqual(await updates(revision), { revision });
      const { manage } = await import("../lib/shop.mjs");
      await assert.rejects(
        useDb(async (db) => {
          await manage(db, "vat", { vat: 10 }, { role: "admin" });
          throw Error("revertir");
        }, true),
        /revertir/,
      );
      assert.deepEqual(await updates(revision), { revision });
      assert.equal((await panel()).vat, vat);
      const sid = await api("login", { username: "caja", password: "DemoCaja26!" });
      await api("logout", {}, sid);
      await api("revision", null, sid, 401);
    },
  );
  await t.test("el contacto público procede de Turso y la carga inicial conserva sus cambios", async () => {
    const contact = (await api("catalog")).contact;
    assert.equal(contact.phone, "+593992579079");
    assert.equal(contact.phoneLabel, "099 257 9079");
    assert.equal(contact.email, "artisanrosinelda@gmail.com");
    assert.equal(contact.hours, "Lunes a domingo de 09:30 a 19:30");
    assert.equal(contact.hoursSource, "https://es.restaurantguru.com/Rosinelda-Ibarra");
    assert.equal(contact.hoursDemo, false);
    assert.equal(contact.embedUrl, undefined);
    assert.match(contact.directionsUrl, /^https:\/\/www\.google\.com\/maps\/dir\//);
    await useDb(
      (db) =>
        db.run(
          "UPDATE store_contact SET phone=?,phoneLabel=? WHERE id=1",
          "+59362640108",
          "Línea descartada",
        ),
      true,
    );
    await seed();
    const corregido = (await api("catalog")).contact;
    assert.equal(corregido.phone, contact.phone);
    assert.equal(corregido.phoneLabel, contact.phoneLabel);
    await useDb(
      (db) =>
        db.run("UPDATE store_contact SET phone=?,phoneLabel=? WHERE id=1", "prueba", "Teléfono de prueba"),
      true,
    );
    await seed();
    const actualizado = (await api("catalog")).contact;
    assert.equal(actualizado.phone, "prueba");
    assert.equal(actualizado.phoneLabel, "Teléfono de prueba");
  });
  await t.test("se rechazan el IVA sumado de nuevo, la tasa obsoleta y descuentos inválidos", async () => {
    await api("checkout", sale({ total: 1006 }), caja, 409);
    await api("checkout", sale({ vat: 12 }), caja, 409);
    for (const discount of [-1, 0.1, 900, 901]) {
      await api("checkout", sale({ discount }), caja, 400);
    }
    assert.equal(await stock(), initial);
    assert.equal((await panel()).attempts.length, 0);
  });
  await t.test("rechazo persistido y sin venta", async () => {
    const b = sale({ card: "prueba-no" });
    assert.equal((await api("checkout", b, caja)).status, "rejected");
    await api("checkout", b, caja);
    assert.equal((await panel()).attempts.length, 1);
    assert.equal((await panel()).attempts[0].amount, 875);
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
    assert.equal(bill.issuerRuc, "DEMO-0000000000001");
    assert.equal(bill.customerDocument, null);
    await useDb((db) => db.run("DELETE FROM invoice_demo WHERE sale=?", bill.sale), true);
    assert.equal(bill.subtotal, 900);
    assert.equal(bill.discount, 25);
    assert.equal(bill.taxIncluded, true);
    assert.equal(bill.base, 761);
    assert.equal(bill.tax, 114);
    assert.equal(bill.total, 875);
    assert.equal(bill.lines[0].qty, 2);
    assert.deepEqual(Object.fromEntries(bill.consumption.map((s) => [s.supply, s.quantity])), {
      helado: 6,
      fruta: 240,
      fresa: 50,
    });
    assert.deepEqual((await panel()).payments, [{ method: "Tarjeta", amount: 875, tax: 114, n: 1 }]);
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
    await api("checkout", sale({ customer: "Prueba", documentKind: "personalizado" }), caja, 400);
    const r = await api(
      "checkout",
      sale({ method: "Transferencia", reference: "DEMO-999", customer: "Cliente de prueba" }),
      caja,
    );
    assert.equal(r.number, 3);
    const cash = await api("invoice&number=2", null, caja);
    assert.equal(cash.cash - cash.total, 225);
    const receipt = await api("invoice&number=3", null, caja);
    const legacy = await api("invoice&number=1", null, caja);
    assert.equal(legacy.issuerRuc, receipt.issuerRuc);
    assert.equal(legacy.total, 875);
    assert.equal(receipt.reference, "DEMO-999");
    assert.equal(receipt.customerDocument, "Cédula ficticia DEMO-0000000003");
    assert.equal(await stock(), 6);
    assert.equal((await panel()).top[0].qty, 4);
  });
  await t.test("cambios se reflejan en la carta y el precio anterior se rechaza", async () => {
    const {
      revision,
      products: [p],
    } = await panel();
    const upd = { ...p, recipe: [{ id: "helado", qty: 2 }], price: 500 };
    await api("product", upd, admin);
    const changed = await updates(revision);
    assert.equal(changed.products[0].price, 500);
    assert.equal(changed.revision, revision + 1);
    for (const key of ["invoices", "payments", "attempts", "moves", "top"]) assert.ok(!(key in changed));
    assert.deepEqual(await updates(changed.revision), { revision: revision + 1 });
    assert.equal((await api("catalog")).products[0].price, 500);
    await api("checkout", sale(), caja, 409);
    await api("product", { ...upd, active: false }, admin);
    const hidden = await updates(changed.revision);
    assert.equal(hidden.products[0].active, 0);
    assert.equal((await api("catalog")).products.length, 20);
    await api("vat", { vat: 12 }, admin);
    assert.equal((await updates(hidden.revision)).vat, 12);
    assert.equal((await panel()).vat, 12);
  });
  await t.test("la carta solo muestra promociones activas creadas por el equipo", async () => {
    assert.deepEqual((await api("catalog")).promos, []);
    const promo = { id: 0, title: "Especial", product: "copa-amor", description: "Prueba", active: true };
    await api("promo", promo, admin);
    const [created] = (await api("catalog")).promos;
    assert.ok(created.id > 0);
    assert.equal(created.title, promo.title);
    assert.equal(created.percent, 0);
    for (const percent of [-1, 100, 1.5]) await api("promo", { ...created, percent }, admin, 400);
    const { revision } = await panel();
    await api("promo", { ...created, title: "Especial actualizado", percent: 10 }, admin);
    const updated = await updates(revision);
    assert.equal(updated.products.find((p) => p.id === promo.product).price, 428);
    const [edited] = (await api("catalog")).promos;
    assert.equal(edited.title, "Especial actualizado");
    assert.equal(edited.percent, 10);
    const price = async () => (await api("catalog")).products.find((p) => p.id === promo.product).price;
    assert.equal(await price(), 428);
    await api("promo", { ...promo, percent: 15 }, admin, 409);
    await api("promo", { ...edited, percent: 0 }, admin);
    assert.equal(await price(), 475);
    await api("promo", { ...edited, active: false }, admin);
    assert.deepEqual((await api("catalog")).promos, []);
    assert.equal((await panel()).promos.find((p) => p.id === created.id).active, 0);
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
          total: 500,
          vat: 12,
        }),
        caja,
      );
      const top = (await panel()).top;
      assert.equal(top.length, 1);
      assert.equal(top[0].qty, 5);
      assert.equal(top[0].title, "Copa de temporada");
      assert.equal((await api("invoice&number=2", null, caja)).lines[0].title, "Copa Rosinelda");
      const edited = await api("invoice&number=" + result.number, null, caja);
      assert.equal(edited.lines[0].title, "Copa de temporada");
      assert.equal(edited.total, 500);
      assert.equal(edited.tax, 54);
      assert.equal(edited.base, 446);
    },
  );
  await t.test("consulta un comprobante y movimientos anteriores a los últimos cien", async () => {
    const p = (await panel()).products.find((p) => p.id === "copa-rosinelda");
    const body = () => sale({ items: [{ id: p.id, price: p.price, qty: 1 }], discount: 0, total: 500 });
    for (let n = 0; n < 101; n++) await api("checkout", body(), caja);
    const first = await panel();
    assert.equal(first.invoices.length, 100);
    assert.ok(first.invoices.every((i) => i.number > 1));
    assert.equal((await api("invoice&number=1", null, caja)).total, 875);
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
  await t.test("el precio de $4,50 se cobra íntegro al 15 % y al 0 %", async () => {
    const p = (await panel()).products.find((p) => p.id === "copa-rosinelda");
    await api("product", { ...p, price: 450, recipe: [{ id: "fruta", qty: 1 }] }, admin);
    const bill = async (vat) => {
      await api("vat", { vat }, admin);
      const r = await api(
        "checkout",
        sale({
          items: [{ id: p.id, price: 450, qty: 1 }],
          method: "Efectivo",
          cash: 450,
          total: 450,
          discount: 0,
          customer: "Empresa de prueba",
          documentKind: "ruc",
          vat,
        }),
        caja,
      );
      assert.equal(r.status, "approved");
      return r.number;
    };
    const taxed = await bill(15);
    const untaxed = await bill(0);
    for (const [number, tax] of [
      [taxed, 59],
      [untaxed, 0],
    ]) {
      const row = await api("invoice&number=" + number, null, caja);
      assert.equal(row.total, 450);
      assert.equal(row.customerDocument, "RUC ficticio DEMO-" + String(number).padStart(10, "0") + "001");
      assert.equal(row.cash, 450);
      assert.equal(row.tax, tax);
      assert.equal(row.base, 450 - tax);
    }
  });
  await t.test("se respetan los comprobantes históricos que sumaban el IVA", async () => {
    // Representa en memoria una factura emitida antes del cambio de precios.
    const { sale: id } = await api("invoice&number=2", null, caja);
    await useDb(async (db) => {
      await db.run("UPDATE sales SET tax=131,total=1006 WHERE id=?", id);
      await db.run("UPDATE payments SET amount=1006 WHERE sale=?", id);
    }, true);
    const old = await api("invoice&number=2", null, caja);
    assert.equal(old.taxIncluded, false);
    assert.equal(old.base, 875);
    assert.equal(old.tax, 131);
    assert.equal(old.total, 1006);
    assert.equal(old.cash - old.total, 94);
    const cash = (await panel()).payments.find((p) => p.method === "Efectivo");
    assert.equal(cash.amount, 1006 + 450 + 450);
    assert.equal(cash.tax, 131 + 59);
  });
  await t.test(
    "al actualizar se retira solo el ejemplo intacto y se respetan ediciones y reactivaciones",
    async () => {
      await useDb(async (db) => {
        await db.run("DELETE FROM seed_changes WHERE name='retirar-ejemplos'");
        await db.run(
          "UPDATE promotions SET title=?,description=?,product=?,active=1 WHERE id=1",
          "La copa de la semana",
          "Texto editado por el equipo",
          "copa-tropical",
        );
        await db.run(
          "INSERT INTO promotions VALUES(2,?,?,?,1)",
          "Una pausa para dos",
          "Comparte un Banana Split con tres sabores de helado.",
          "banana-split",
        );
      }, true);
      await seed();
      const publicIds = async () => (await api("catalog")).promos.map((p) => p.id);
      assert.deepEqual(await publicIds(), [1]);
      const [edited, demo] = (await panel()).promos;
      await api("promo", { ...demo, active: true }, admin);
      await seed();
      assert.deepEqual(await publicIds(), [1, 2]);
      for (const p of [edited, demo]) await api("promo", { ...p, active: false }, admin);
    },
  );
  await t.test(
    "la oferta local se descuenta por unidad, se valida en caja y se conserva en la factura",
    async () => {
      await api("vat", { vat: 15 }, admin);
      await seed({ ofertaDemo: true });
      await seed({ ofertaDemo: true });
      const data = await api("catalog");
      assert.equal(data.promos.length, 2);
      const [promo, tropical] = data.promos;
      assert.equal(tropical.product, "copa-tropical");
      assert.equal(tropical.percent, 10);
      assert.equal(data.products.find((p) => p.id === tropical.product).price, 383);
      await api("promo", { ...tropical, active: false }, admin);
      assert.equal(promo.product, "banana-split");
      assert.equal(promo.percent, 20);
      const banana = (source) => source.products.find((p) => p.id === promo.product);
      const item = banana(data);
      assert.equal(item.price, 380);
      assert.equal(item.regularPrice, 475);
      assert.equal(item.percent, 20);
      const pos = await panel();
      assert.equal(banana(pos).price, item.price);
      const recipe = pos.recipes
        .filter((r) => r.product === item.id)
        .map((r) => ({ id: r.supply, qty: r.qty }));
      const change = (fields) =>
        api("product", { ...item, recipe, price: item.regularPrice, ...fields }, admin);
      const buy = (price, code = 200) =>
        api(
          "checkout",
          sale({ items: [{ id: item.id, price, qty: 1 }], total: price, discount: 0 }),
          caja,
          code,
        );
      const before = await stock();
      await buy(475, 409);
      const { number } = await buy(380);
      assert.equal(await stock(), before - 3);
      await change({ price: 500 });
      assert.equal(banana(await api("catalog")).price, 400);
      await buy(380, 409);
      await change({ active: false });
      assert.deepEqual((await api("catalog")).promos, []);
      assert.equal(banana(await panel()).price, 475);
      await buy(380, 409);
      await change({ public: false });
      assert.deepEqual((await api("catalog")).promos, []);
      assert.equal(banana(await panel()).price, 475);
      await buy(380, 409);
      await change({});
      await api("promo", { ...promo, active: false }, admin);
      await seed({ ofertaDemo: true });
      assert.deepEqual((await api("catalog")).promos, []);
      assert.equal(banana(await api("catalog")).price, 475);
      await buy(380, 409);
      assert.equal(await stock(), before - 3);
      await buy(475);
      const receipt = await api("invoice&number=" + number, null, caja);
      assert.equal(receipt.lines[0].price, 380);
      assert.equal(receipt.total, 380);
      assert.equal(receipt.tax, 50);
    },
  );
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
      assert.equal((await api("invoice&number=1", null, nuevaCaja)).total, 875);
      assert.equal(await rotarAccesos(secret), 0);
      assert.equal((await api("session", null, nuevaCaja)).loggedIn, true);
    },
  );
});
