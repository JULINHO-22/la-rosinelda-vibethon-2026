import { randomUUID } from "node:crypto";
import { clubHash, loyalty } from "./loyalty.mjs";
import { desglosar, precioConDescuento } from "../catalogo/importes.js";
import { today, hash } from "./db.mjs";
import { esMedioPublico } from "./media.mjs";
import { actividad, consultaDelDia } from "./metricas.mjs";
export function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { status });
}
const number = (n, min = 0, max = 1000000) => Number.isSafeInteger(n) && n >= min && n <= max;
function string(s, max) {
  check(typeof s === "string" && s.trim() && s.length <= max, "Revisa el texto ingresado.");
  return s.trim();
}
// Una porción de estas presentaciones representa una bola en el selector.
// La misma regla rige en Gestión, en disponibilidad y al cobrar.
export function validarPresentacion(id, recipe, status = 400) {
  if (id !== "sabor" && id !== "cono") return;
  const amount = (key) => recipe.find((r) => (r.supply ?? r.id) === key)?.qty || 0;
  check(amount("helado") === 1, "La receta de esta presentación debe incluir exactamente una bola de helado.", status);
  if (id === "cono") check(amount("cono") >= 1, "La receta del cono debe incluir el envase de cono.", status);
}
function promotionQuery(internal = false) {
  return (
    "SELECT p.*, COALESCE(d.percent,0) percent FROM promotions p JOIN products c ON c.id=p.product " +
      "LEFT JOIN promotion_discounts d ON d.promo=p.id " +
      (internal ? "" : "WHERE p.active=1 AND c.active=1 AND c.public=1 ") +
      "ORDER BY p.id"
  );
}
function promotions(rows, internal = false) {
  // Un solo descuento por producto. Ante duplicados antiguos prevalece la mayor rebaja.
  const offers = new Map();
  for (const row of rows) {
    if (row.active && row.percent > (offers.get(row.product)?.percent || 0)) offers.set(row.product, row);
  }
  return {
    promos: internal ? rows : rows.filter((p) => !p.percent || offers.get(p.product) === p),
    offers,
  };
}
function applyOffers(products, offers) {
  for (const p of products) {
    const offer = offers.get(p.id);
    if (!p.active || !p.public || !offer) continue;
    p.regularPrice = p.price;
    p.percent = offer.percent;
    p.price = precioConDescuento(p.regularPrice, p.percent);
  }
}
// En Turso Cloud las consultas de lectura comparten una instantánea y un solo viaje.
// Al cobrar se usa la transacción ya abierta por la API.
async function queryRows(db, queries, readOnly) {
  if (readOnly && db.batch) {
    const batch = await db.batch(queries.map((sql) => ({ sql, args: [] })), "deferred");
    return batch.map((result) => result.rows);
  }
  const results = [];
  for (const sql of queries) results.push(await db.all(sql));
  return results;
}

// El suplemento se guarda en centavos sobre el precio de la bola. Un sabor
// sin ficha personalizada hereda los datos vigentes de la presentación.
function flavorQuery(internal) {
  return `SELECT f.id,f.title,f.color,f.position,f.active,
    COALESCE(o.category,b.category) category, COALESCE(o.image,b.image) image,
    COALESCE(o.adjustment,0) adjustment, b.price AS basePrice
    ${internal ? ",o.category AS ownCategory,o.image AS ownImage" : ""}
    FROM flavors f JOIN products b ON b.id='sabor'
    LEFT JOIN flavor_options o ON o.flavor=f.id
    ${internal ? "" : "WHERE f.active=1"} ORDER BY f.position,f.id`;
}

// Datos internos para validar el retiro. Evita volver a cargar la galería y los
// medios cada vez que se edita una cantidad.
export async function pickupCatalog(db, readOnly) {
  const [products, rows, flavors, recipes] = await queryRows(db, [
    "SELECT id,price,title,active,public FROM products WHERE active=1 AND (public=1 OR id IN ('sabor','cono','chocolate'))",
    promotionQuery(),
    "SELECT f.id,f.title,f.active,COALESCE(o.adjustment,0) adjustment FROM flavors f LEFT JOIN flavor_options o ON o.flavor=f.id WHERE f.active=1",
    "SELECT r.product,r.supply,r.qty,s.stock FROM recipes r JOIN supplies s ON s.id=r.supply",
  ], readOnly);
  applyOffers(products, promotions(rows).offers);
  return { products, flavors, recipes };
}

export async function catalog(db, internal = false, withStock = false) {
  const queries = [
    "SELECT * FROM products " + (internal ? "" : "WHERE active=1 AND public=1 ") + "ORDER BY position,title",
    promotionQuery(internal),
    "SELECT filename,url FROM media",
    "SELECT vat FROM settings WHERE id=1",
    `SELECT address,city,phone,phoneLabel,email,facebook,instagram,directionsUrl,sourceUrl,
            foundedYear,story,sourceLabel,hours,hoursSource,hoursDemo
       FROM store_contact LEFT JOIN store_profile USING(id)
      WHERE store_contact.id=1`,
    "SELECT product,filename FROM gallery",
    flavorQuery(internal),
  ];
  if (!internal) {
    queries.push("SELECT id,title,category,image,price FROM products WHERE id IN ('sabor','cono','chocolate') AND active=1");
    queries.push(consultaDelDia());
  } else if (withStock) {
    queries.push("SELECT * FROM supplies ORDER BY title", "SELECT * FROM recipes");
  }
  const results = await queryRows(db, queries, !internal || withStock);
  const [products, rows, files, [{ vat }], [contact], gallery, flavors, ...extra] = results;
  const { promos, offers } = promotions(rows, internal);
  applyOffers(products, offers);
  const media = Object.fromEntries(files.filter((m) => esMedioPublico(m.url)).map((m) => [m.filename, m.url]));
  for (const p of products)
    p.photos = gallery.filter((g) => g.product === p.id && g.filename !== p.image).map((g) => g.filename);
  const data = { products, promos, media, vat, contact, flavors };
  if (contact) {
    contact.locality = contact.city.split(/[,·]/, 1)[0].trim();
    contact.hoursDemo = Boolean(contact.hoursDemo);
  }
  const scoop = products.find((p) => p.id === "sabor");
  for (const f of flavors) {
    f.price = (scoop?.price ?? f.basePrice) + f.adjustment;
    delete f.basePrice;
  }
  if (!internal) {
    const [options, selection] = extra;
    for (const row of options) row.price = products.find((p) => p.id === row.id)?.price ?? row.price;
    data.scoopOptions = Object.fromEntries(options.map((row) => [row.id, row]));
    data.scoopPrices = Object.fromEntries(options.map((row) => [row.id, row.price]));
    data.pickupEnabled = process.env.ROSINELDA_RETIROS === "demo";
    data.dailyPick = selection[0] ?? null;
  } else if (withStock) {
    [data.supplies, data.recipes] = extra;
    data.uploads = files.filter((m) => m.url && m.filename.startsWith("subida-")).map((m) => m.filename);
  }
  return data;
}
export async function checkoutCatalog(db, revision) {
  return { ...(await catalog(db, true, true)), revision };
}
export async function panel(db, user) {
  // Si alguien edita la carta durante la lectura, la próxima consulta detectará el cambio.
  const { revision } = await db.get("SELECT revision FROM catalog_revision WHERE id=1");
  const data = await checkoutCatalog(db, revision);
  const history = await stockHistory(db);
  const day = today();
  const invoices = await db.all(
    "SELECT i.*,s.*,p.method,p.cash,p.reference FROM invoices i JOIN sales s ON i.sale=s.id JOIN payments p ON p.sale=i.sale ORDER BY i.number DESC LIMIT 100",
  );
  const attempts = await db.all(
    "SELECT created,method,status,amount,username FROM payments ORDER BY created DESC LIMIT 30",
  );
  const payments = await db.all(
    "SELECT method,SUM(s.total) amount,SUM(s.tax) tax,COUNT(*) n FROM sales s JOIN invoices i ON s.id=i.sale JOIN payments p ON s.id=p.sale WHERE i.voided IS NULL AND s.day=? GROUP BY method",
    day,
  );
  const top = await db.all(
    "SELECT p.id,p.title,SUM(l.qty) qty FROM sale_lines l JOIN products p ON p.id=l.product JOIN invoices i ON i.sale=l.sale JOIN sales s ON s.id=l.sale WHERE s.day=? AND i.voided IS NULL GROUP BY p.id,p.title ORDER BY qty DESC,p.title,p.id LIMIT 8",
    day,
  );
  const metrics = await actividad(db, day, data.supplies);
  return { ...data, ...history, invoices, attempts, payments, top, day, user, ...metrics };
}
export async function stockHistory(db, before) {
  if (before !== undefined) check(number(before, 1, Number.MAX_SAFE_INTEGER), "Movimiento inválido.");
  const moves = await db.all(
    "SELECT * FROM movements " +
      (before === undefined ? "" : "WHERE id < ? ") +
      "ORDER BY id DESC LIMIT 101",
    ...(before === undefined ? [] : [before]),
  );
  return { moves: moves.slice(0, 100), hasEarlierMoves: moves.length > 100 };
}
export async function invoice(db, id) {
  const row = await db.get(
    "SELECT i.*,s.*,p.method,p.cash,p.reference,d.issuerRuc,d.customerDocument,le.redeemed " +
      "FROM invoices i JOIN sales s ON s.id=i.sale JOIN payments p ON p.sale=i.sale " +
      "LEFT JOIN invoice_demo d ON d.sale=i.sale LEFT JOIN loyalty_events le ON le.sale=i.sale WHERE i.number=?",
    id,
  );
  check(row, "Comprobante inexistente.", 404);
  // El primer comprobante es anterior a invoice_demo. Solo completar la
  // lectura cuando todos los documentos identifican a un único emisor.
  if (!row.issuerRuc) {
    const issuers = await db.all("SELECT DISTINCT issuerRuc FROM invoice_demo LIMIT 2");
    if (issuers.length === 1) row.issuerRuc = issuers[0].issuerRuc;
  }
  const consumption = await db.all(
    "SELECT m.supply,s.title,s.unit,-m.qty quantity FROM movements m JOIN supplies s ON s.id=m.supply WHERE m.sale=? AND m.kind='Venta' ORDER BY s.title",
    row.sale,
  );
  const lines = await db.all("SELECT * FROM sale_lines WHERE sale=?", row.sale);
  // Mantener el precio y el nombre que se cobraron aun si se edita el sabor.
  const choices = await db.all(
    "SELECT d.title,d.adjustment,f.qty FROM sale_flavor_details d JOIN sale_flavors f " +
      "ON f.sale=d.sale AND f.flavor=d.flavor WHERE d.sale=? ORDER BY d.title",
    row.sale,
  );
  for (const f of choices) {
    if (f.adjustment) lines.push({ title: "Extra · " + f.title, qty: f.qty, price: f.adjustment });
  }
  // En comprobantes anteriores el IVA se añadía al subtotal descontado.
  // Conservamos lo cobrado incluso si desde entonces cambió la tasa.
  return {
    ...row,
    taxIncluded: row.total === row.subtotal - row.discount,
    base: row.total - row.tax,
    lines,
    choices,
    consumption,
  };
}
export async function checkout(db, b, user) {
  const { items, method, id } = b;
  check(typeof id === "string" && /^[0-9a-f-]{36}$/.test(id), "Falta el identificador de intento.");
  const fingerprint = hash(JSON.stringify([user.username, b]));
  const prev = await db.get("SELECT fingerprint,status,sale FROM payments WHERE id=?", id);
  if (prev) {
    check(prev.fingerprint === fingerprint, "El intento ya pertenece a otro pedido.", 409);
    return {
      status: prev.status,
      number: prev.sale
        ? (await db.get("SELECT number FROM invoices WHERE sale=?", prev.sale)).number
        : null,
    };
  }
  check(Array.isArray(items) && items.length && items.length <= 60, "Revisa los productos del pedido.");
  check(["Efectivo", "Tarjeta", "Transferencia"].includes(method), "Selecciona el medio de pago.");
  const customer = b.customer ? string(b.customer, 60) : "Consumidor final";
  const identified = customer.toLowerCase() !== "consumidor final";
  const kind = b.documentKind || (identified ? "cedula" : "");
  check(
    identified ? ["cedula", "ruc"].includes(kind) : !kind,
    "Elige el tipo de identificación ficticia del cliente.",
  );
  const ids = items.map((x) => x?.id);
  check(
    ids.every((id) => typeof id === "string") && new Set(ids).size === ids.length,
    "Productos repetidos o inválidos.",
  );
  check(b.redeem === undefined || typeof b.redeem === "boolean", "Canje inválido.");
  const cardHash = b.club === undefined ? null : clubHash(b.club);
  if (b.redeem) {
    check(cardHash, "Se requiere la tarjeta de sellos.");
    check((await loyalty(db, b.club)).canRedeem, "El canje no está disponible. Revisa los sellos.", 409);
    if (!ids.includes("sabor")) ids.push("sabor");
  }
  const slots = ids.map(() => "?").join(",");
  const products = await db.all(
    "SELECT id,price,title,active,public FROM products WHERE active=1 AND id IN (" + slots + ")",
    ...ids,
  );
  applyOffers(products, promotions(await db.all(promotionQuery())).offers);
  const recipes = await db.all(
    "SELECT r.*,s.title,s.stock FROM recipes r JOIN supplies s ON r.supply=s.id WHERE product IN (" +
      slots +
      ")",
    ...ids,
  );
  const needs = new Map();
  let subtotal = 0;
  const lines = [];
  const charged = items.slice();
  const gift = b.redeem ? products.find((p) => p.id === "sabor") : null;
  if (b.redeem) {
    check(gift, "La bola de regalo no está disponible.", 409);
    const index = charged.findIndex((line) => line.id === gift.id);
    if (index < 0) charged.push({ id: gift.id, price: gift.price, qty: 1 });
    else {
      check(number(charged[index].qty, 1, 98), "Reduce la cantidad para añadir la bola de regalo.");
      charged[index] = { ...charged[index], qty: charged[index].qty + 1 };
    }
  }
  for (const item of charged) {
    const p = products.find((x) => x.id === item.id);
    check(p && item.price === p.price, "La carta cambió. Actualiza el pedido antes de cobrar.", 409);
    check(number(item.qty, 1, 99), "Cantidad fuera de rango.");
    subtotal += p.price * item.qty;
    lines.push({ ...p, qty: item.qty });
    const recipe = recipes.filter((r) => r.product === item.id);
    check(recipe.length, "Falta la receta de " + p.title, 409);
    validarPresentacion(item.id, recipe, 409);
    for (const r of recipe) {
      const qty = (needs.get(r.supply) || 0) + r.qty * item.qty;
      check(qty <= r.stock, "No hay suficiente " + r.title.toLowerCase() + ".", 409);
      needs.set(r.supply, qty);
    }
  }
  // En la caja cada sabor es opcional. Nunca atribuir ventas de helado a un
  // sabor inferido ni contar más bolas que las que consumen las recetas.
  const flavors = b.flavors === undefined ? [] : b.flavors;
  check(Array.isArray(flavors), "Revisa los sabores elegidos.");
  const choices = [];
  if (flavors.length) {
    const available = new Map((await db.all(flavorQuery(false))).map((f) => [f.id, f]));
    let scoops = 0;
    for (const entry of flavors) {
      check(number(entry?.qty, 1), "Revisa las cantidades de sabores.");
      const flavor = available.get(entry.id);
      check(available.delete(entry.id), "Hay un sabor repetido o no disponible. Revisa el pedido.", 409);
      choices.push(flavor);
      subtotal += flavor.adjustment * entry.qty;
      scoops += entry.qty;
    }
    check(scoops <= (needs.get("helado") || 0), "Hay más sabores que bolas de helado en el pedido.");
  }
  const reward = gift?.price || 0;
  check(number(b.discount, 0, subtotal - reward - 1), "El descuento debe ser menor al subtotal.");
  const discount = b.discount + reward;
  const { vat } = await db.get("SELECT vat FROM settings WHERE id=1");
  const { iva: tax, total } = desglosar(subtotal - discount, vat);
  check(total === b.total, "El total cambió. Revisa el pedido.", 409);
  check(b.vat === undefined || b.vat === vat, "Cambió la tasa de IVA.", 409);
  let cash = null,
    reference = null,
    approved = true;
  if (method === "Efectivo") {
    check(number(b.cash, 0, 100000000), "Ingresa un importe válido.");
    cash = b.cash;
    approved = cash >= total;
  }
  if (method === "Tarjeta") {
    check(["prueba-ok", "prueba-no"].includes(b.card), "Elige una tarjeta de prueba.");
    approved = b.card === "prueba-ok";
    reference = b.card;
  }
  if (method === "Transferencia") {
    reference = string(b.reference, 40);
    check(/^[\w-]{3,40}$/.test(reference), "Usa una referencia ficticia de 3 a 40 caracteres.");
  }
  const now = new Date().toISOString(),
    sale = approved ? randomUUID() : null;
  const status = approved ? "approved" : "rejected";
  const username = user.username;
  if (approved)
    await db.run(
      "INSERT INTO sales VALUES(?,?,?,?,?,?,?,?,?,?)",
      sale,
      today(),
      now,
      username,
      customer,
      subtotal,
      discount,
      vat,
      tax,
      total,
    );
  await db.run(
    "INSERT INTO payments VALUES(?,?,?,?,?,?,?,?,?,?)",
    id,
    fingerprint,
    sale,
    username,
    now,
    method,
    total,
    cash,
    reference,
    status,
  );
  if (!approved) return { status, number: null };
  for (const f of flavors)
    await db.run("INSERT INTO sale_flavors(sale,flavor,qty) VALUES(?,?,?)", sale, f.id, f.qty);
  for (const f of choices)
    await db.run("INSERT INTO sale_flavor_details(sale,flavor,title,adjustment) VALUES(?,?,?,?)",
      sale, f.id, f.title, f.adjustment);
  for (const l of lines)
    await db.run("INSERT INTO sale_lines VALUES(?,?,?,?,?)", sale, l.id, l.title, l.qty, l.price);
  for (const [supply, qty] of needs) {
    const delta = await db.run(
      "UPDATE supplies SET stock=stock-? WHERE id=? AND stock>=?",
      qty,
      supply,
      qty,
    );
    check(Number(delta.changes) === 1, "El stock cambió. Revisa el pedido.", 409);
    await db.run(
      "INSERT INTO movements(supply,qty,kind,sale,created,username) VALUES(?,?,'Venta',?,?,?)",
      supply,
      -qty,
      sale,
      now,
      username,
    );
  }
  await db.run("INSERT INTO invoices(sale) VALUES(?)", sale);
  const { number: invoiceNumber } = await db.get("SELECT number FROM invoices WHERE sale=?", sale);
  if (cardHash)
    await db.run(
      "INSERT INTO loyalty_events(sale,cardHash,redeemed) VALUES(?,?,?)",
      sale,
      cardHash,
      b.redeem ? 1 : 0,
    );
  // La simulación genera sus propios identificadores. No se pide un documento real.
  const serial = String(invoiceNumber).padStart(10, "0");
  const document =
    kind === "ruc"
      ? "RUC ficticio DEMO-" + serial + "001"
      : kind === "cedula"
        ? "Cédula ficticia DEMO-" + serial
        : null;
  await db.run(
    "INSERT INTO invoice_demo(sale,issuerRuc,customerDocument) VALUES(?,?,?)",
    sale,
    "DEMO-0000000000001",
    document,
  );
  await db.run("UPDATE catalog_revision SET revision=revision+1 WHERE id=1");
  return { status, number: invoiceNumber };
}
async function validPhoto(db, name) {
  if (typeof name !== "string") return false;
  return /^subida-[a-f0-9]{64}\.webp$/.test(name)
    ? db.get("SELECT filename FROM media WHERE filename=? AND url<>''", name)
    : db.get("SELECT filename FROM gallery WHERE filename=?", name);
}
export async function manage(db, op, b, user) {
  check(user.role === "admin", "Se requiere acceso de administrador.", 403);
  const now = new Date().toISOString();
  if (op === "void") {
    const reason = string(b.reason, 160);
    const inv = await invoice(db, b.number);
    check(!inv.voided, "Este comprobante ya está anulado.", 409);
    const result = await db.run(
      "UPDATE invoices SET reason=?,voided=?,voided_by=? WHERE number=? AND voided IS NULL",
      reason,
      now,
      user.username,
      b.number,
    );
    check(Number(result.changes) === 1, "Ya se anuló el comprobante.", 409);
    // Revertir cantidades históricas incluso si la receta cambió desde la venta.
    for (const m of inv.consumption) {
      await db.run("UPDATE supplies SET stock=stock+? WHERE id=?", m.quantity, m.supply);
      await db.run(
        "INSERT INTO movements(supply,qty,kind,sale,created,username) VALUES(?,?,'Anulación',?,?,?)",
        m.supply,
        m.quantity,
        inv.sale,
        now,
        user.username,
      );
    }
  } else if (op === "vat") {
    check(number(b.vat, 0, 100), "IVA inválido.");
    await db.run("UPDATE settings SET vat=? WHERE id=1", b.vat);
  } else if (op === "stock") {
    check(number(b.qty, 0) && number(b.minimum), "Cantidad o mínimo incorrecto.");
    check(await db.get("SELECT id FROM supplies WHERE id=?", b.id), "Insumo inexistente.");
    await db.run("UPDATE supplies SET stock=stock+?,minimum=? WHERE id=?", b.qty, b.minimum, b.id);
    if (b.qty)
      await db.run(
        "INSERT INTO movements(supply,qty,kind,created,username) VALUES(?,?,'Ingreso',?,?)",
        b.id,
        b.qty,
        now,
        user.username,
      );
  } else if (op === "promo") {
    let id = b.id || 0;
    check(number(id, 0, Number.MAX_SAFE_INTEGER), "Promoción inválida.");
    check(typeof b.product === "string" && b.product, "Selecciona un producto público.");
    const current =
      id &&
      (await db.get(
        "SELECT p.product,d.percent FROM promotions p LEFT JOIN promotion_discounts d ON d.promo=p.id WHERE p.id=?",
        id,
      ));
    check(!id || current, "Promoción inexistente.", 404);
    const percent = b.percent ?? current?.percent ?? 0;
    check(number(percent, 0, 99), "Usa un porcentaje entero de 0 a 99.");
    check(
      (!b.active && current?.product === b.product) ||
        (await db.get("SELECT id FROM products WHERE id=? AND public=1", b.product)),
      "Selecciona un producto público.",
    );
    if (b.active && percent)
      check(
        !(await db.get(
          "SELECT 1 FROM promotions p JOIN promotion_discounts d ON d.promo=p.id WHERE p.product=? AND p.active=1 AND p.id<>?",
          b.product,
          id,
        )),
        "Este producto ya tiene un descuento activo. Edita o desactiva la oferta anterior.",
        409,
      );
    const values = [string(b.title, 60), string(b.description, 180), b.product, b.active ? 1 : 0];
    if (id)
      await db.run(
        "UPDATE promotions SET title=?,description=?,product=?,active=? WHERE id=?",
        ...values,
        id,
      );
    else
      id = (
        await db.get(
          "INSERT INTO promotions(title,description,product,active) VALUES(?,?,?,?) RETURNING id",
          ...values,
        )
      ).id;
    if (percent)
      await db.run(
        "INSERT INTO promotion_discounts(promo,percent) VALUES(?,?) ON CONFLICT(promo) DO UPDATE SET percent=excluded.percent",
        id,
        percent,
      );
    else await db.run("DELETE FROM promotion_discounts WHERE promo=?", id);
  } else if (op === "flavor") {
    const title = string(b.title, 30).replace(/\s+/g, " ");
    check(/^[\p{L}\d][\p{L}\p{M}\d '&.()-]*$/u.test(title), "Usa un nombre de sabor válido.");
    check(["naranja", "azul", "rosa", "amarillo", "crema"].includes(b.color), "Elige un color de la guía.");
    check(typeof b.active === "boolean", "Indica si el sabor está activo.");
    const rows = await db.all("SELECT id,title FROM flavors");
    const name = (s) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
    check(!rows.some((r) => r.id !== b.id && name(r.title) === name(title)), "Ya existe un sabor con ese nombre.", 409);
    const id = b.id || randomUUID();
    const previous = b.id && await db.get("SELECT * FROM flavor_options WHERE flavor=?", id);
    const category = b.category === undefined ? previous?.category ?? null :
      b.category === null ? null : string(b.category, 28);
    const image = b.image === undefined ? previous?.image ?? null : b.image;
    if (image !== null) {
      check(await validPhoto(db, image),
        "Selecciona una foto de la galería.");
    }
    let adjustment = previous?.adjustment ?? 0;
    if (b.price !== undefined) {
      const base = await db.get("SELECT id,price,active,public FROM products WHERE id='sabor'");
      check(base, "Falta la presentación de una bola.", 409);
      applyOffers([base], promotions(await db.all(promotionQuery())).offers);
      if (b.basePrice !== undefined)
        check(b.basePrice === base.price, "El precio base cambió. Vuelve a abrir el sabor.", 409);
      check(b.price === null || number(b.price, base.price, 100000),
        "El precio del sabor debe cubrir el precio de la bola base.");
      adjustment = b.price === null ? 0 : b.price - base.price;
    }
    if (b.id) {
      check(rows.some((r) => r.id === b.id), "Sabor inexistente.", 404);
      await db.run("UPDATE flavors SET title=?,color=?,active=? WHERE id=?", title, b.color, Number(b.active), b.id);
    } else {
      await db.run(
        "INSERT INTO flavors(id,title,color,position,active) SELECT ?,?,?,COALESCE(MAX(position),-1)+1,? FROM flavors",
        id, title, b.color, Number(b.active),
      );
    }
    await db.run(
      "INSERT INTO flavor_options(flavor,category,image,adjustment) VALUES(?,?,?,?) " +
        "ON CONFLICT(flavor) DO UPDATE SET category=excluded.category,image=excluded.image,adjustment=excluded.adjustment",
      id, category, image, adjustment,
    );
  } else if (op === "productState") {
    check(typeof b.id === "string" && typeof b.active === "boolean", "Revisa el producto y su estado.");
    const result = await db.run("UPDATE products SET active=? WHERE id=? AND active=?",
      Number(b.active), b.id, Number(!b.active));
    check(Number(result.changes) === 1, "El estado cambió. Actualiza el catálogo.", 409);
  } else if (op === "product") {
    const id = b.id || randomUUID();
    check(Array.isArray(b.recipe) && b.recipe.length &&
      b.recipe.every((r) => r && typeof r.id === "string") &&
      new Set(b.recipe.map((r) => r.id)).size === b.recipe.length,
      "Agrega al menos un insumo sin repetirlo.");
    validarPresentacion(id, b.recipe);
    const title = string(b.title, 48), description = string(b.description, 180);
    const requested = string(b.category, 28).replace(/\s+/g, " ");
    const key = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    check(!["todos", "todo"].includes(key(requested)), "Elige un nombre de sección distinto de Todo o Todos.");
    const sections = await db.all("SELECT DISTINCT category FROM products");
    const category = sections.find((s) => key(s.category) === key(requested))?.category ?? requested;
    check(number(b.price, 1, 100000), "Precio no válido.");
    check(await validPhoto(db, b.image), "Selecciona o sube una foto del producto.");
    if (b.clip !== undefined && b.clip !== null) {
      check(typeof b.clip === "string" && /^(?:clip-[a-z0-9-]+|subida-[a-f0-9]{64})\.mp4$/.test(b.clip) &&
        await db.get("SELECT filename FROM media WHERE filename=? AND url<>'' UNION SELECT clip FROM products WHERE clip=?", b.clip, b.clip),
        "Selecciona o sube un video del catálogo.");
    }
    const values = [title, category, description, b.price, b.active ? 1 : 0, b.image, b.public ? 1 : 0];
    if (b.id) {
      check(await db.get("SELECT id FROM products WHERE id=?", id), "Producto inexistente.");
      await db.run(
        "UPDATE products SET title=?,category=?,description=?,price=?,active=?,image=?,public=? WHERE id=?",
        ...values,
        id,
      );
      await db.run("DELETE FROM recipes WHERE product=?", id);
    } else
      await db.run(
        "INSERT INTO products(title,category,description,price,active,image,public,id,position) VALUES(?,?,?,?,?,?,?,?,999)",
        ...values,
        id,
      );
    if (b.clip !== undefined) await db.run("UPDATE products SET clip=? WHERE id=?", b.clip, id);
    const supplies = await db.all("SELECT id FROM supplies");
    for (const r of b.recipe) {
      check(
        number(r.qty, 1, 100000) && supplies.some((s) => s.id === r.id),
        "Ingrediente o cantidad inválidos.",
      );
      await db.run("INSERT INTO recipes VALUES(?,?,?)", id, r.id, r.qty);
    }
  } else check(false, "Operación inexistente.", 404);
  if (["product", "productState", "promo", "vat", "flavor", "void", "stock"].includes(op))
    await db.run("UPDATE catalog_revision SET revision=revision+1 WHERE id=1");
  return { ok: true };
}
