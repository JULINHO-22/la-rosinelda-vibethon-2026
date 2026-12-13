import { randomInt } from "node:crypto";
import { hash } from "./db.mjs";
import { invoiceQR } from "./loyalty.mjs";
import { check, checkout, pickupCatalog, validarPresentacion } from "./shop.mjs";

const states = "CASE WHEN i.voided IS NULL THEN r.status ELSE 'voided' END";
const summary = "SELECT i.number,s.created,s.total,r.pickupAt,r.lines," + states + " AS status";
const joins = " FROM pickups r JOIN invoices i ON i.sale=r.sale JOIN sales s ON s.id=r.sale";
const decode = (row) => ({ ...row, lines: JSON.parse(row.lines) });
const fields = (o, allowed) =>
  o && typeof o === "object" && !Array.isArray(o) && Object.keys(o).every((k) => allowed.includes(k));
const ticketHash = (ticket) => {
  check(typeof ticket === "string" && /^[0-9a-f]{64}$/.test(ticket), "Identificador del pedido inválido.");
  return hash("retiro/" + ticket);
};

// Solo quien conserva el identificador aleatorio del navegador puede consultar el código.
// La bandeja de caja recibe el número de comprobante y el detalle, nunca el secreto.
export async function pickupStatus(db, body) {
  check(
    fields(body, ["ticket", "includeInvoice"]) &&
      (body.includeInvoice === undefined || typeof body.includeInvoice === "boolean"),
    "Revisa la consulta del pedido.",
  );
  const { ticket, includeInvoice } = body;
  // Tanto el resumen como la factura se identifican exclusivamente por el ticket.
  // El sondeo periódico no necesita las uniones de pago ni generar el QR.
  const query = includeInvoice
    ? summary + ",r.code,i.voided,s.customer,s.subtotal,s.discount,s.rate,s.tax,p.method,d.issuerRuc,d.customerDocument" +
      joins + " JOIN payments p ON p.sale=r.sale LEFT JOIN invoice_demo d ON d.sale=r.sale"
    : summary + ",r.code" + joins;
  const row = await db.get(query + " WHERE r.ticketHash=?", ticketHash(ticket));
  check(row, "No encontramos este pedido en la demostración.", 404);
  if (row.status === "voided" || row.status === "collected") delete row.code;
  if (!includeInvoice) return decode(row);

  const { number, created, total, pickupAt, status, lines } = decode(row);
  const order = { number, created, total, pickupAt, status, lines };
  if (row.code) order.code = row.code;
  const { issuerRuc, customer, customerDocument, subtotal, discount, rate, tax, method, voided } = row;
  // La lista del retiro muestra el regalo a cero. En la factura su precio bruto
  // forma parte del subtotal y se descuenta una sola vez al aplicar el canje.
  const billed = lines.map(({ title, description, qty, price }) => ({ title, description, qty, price }));
  if (discount && billed.at(-1)?.price === 0) billed.at(-1).price = discount;
  order.invoice = {
    number, created, issuerRuc, customer, customerDocument, subtotal, discount, rate, tax, total, method, voided,
    taxIncluded: total === subtotal - discount,
    base: total - tax,
    lines: billed,
    qr: invoiceQR(row),
  };
  return order;
}
export async function pickups(db) {
  const rows = await db.all(
    summary +
      joins +
      " ORDER BY CASE WHEN i.voided IS NULL AND r.status<>'collected' THEN 0 ELSE 1 END, " +
      "CASE WHEN i.voided IS NULL AND r.status<>'collected' THEN r.pickupAt END, i.number DESC LIMIT 100",
  );
  return rows.map(decode);
}

export async function updatePickup(db, body, user) {
  const { number, status, code } = body;
  check(
    Number.isSafeInteger(number) && number > 0 && ["ready", "collected"].includes(status),
    "Revisa el estado del pedido.",
  );
  const order = await db.get(
    "SELECT r.sale,r.status,r.code,i.voided FROM pickups r JOIN invoices i ON i.sale=r.sale WHERE i.number=?",
    number,
  );
  check(order, "Pedido inexistente.", 404);
  check(
    !order.voided && order.status === (status === "ready" ? "preparing" : "ready"),
    "El estado del pedido cambió. Actualiza los retiros.",
    409,
  );
  if (status === "collected")
    check(typeof code === "string" && code === order.code, "El código no coincide con el del pedido.");
  const column = status === "ready" ? "readyAt" : "collectedAt";
  const result = await db.run(
    "UPDATE pickups SET status=?,handledBy=?," + column + "=? WHERE sale=? AND status=?",
    status,
    user.username,
    new Date().toISOString(),
    order.sale,
    order.status,
  );
  check(Number(result.changes) === 1, "El estado del pedido cambió.", 409);
  return { ok: true };
}

function buildCart(lines, products, flavors) {
  const byTitle = new Map(flavors.filter((f) => f.active).map((f) => [f.title, f]));
  const selected = new Map();
  const catalogById = new Map(products.filter((p) => p.active).map((p) => [p.id, p]));
  const basket = new Map();
  const details = [];
  const components = [];
  const revised = "Cambió el precio o la disponibilidad. Actualiza la página y revisa tu pedido.";
  for (const line of lines) {
    check(
      fields(line, ["id", "price", "qty", "creation"]) &&
        Number.isInteger(line.qty) &&
        line.qty >= 1 &&
        line.qty <= 99,
      "Escribe una cantidad entera de 1 a 99 unidades por producto.",
    );
    const { qty, creation } = line;
    const parts = new Map();
    let price = 0,
      title,
      description = "";
    const add = (id, units) => {
      const p = catalogById.get(id);
      check(p, revised, 409);
      price += p.price * units;
      const quantity = (basket.get(id)?.qty || 0) + qty * units;
      parts.set(id, units);
      basket.set(id, { id, price: p.price, qty: quantity });
    };
    if (creation) {
      check(
        !line.id &&
          fields(creation, ["base", "sabores", "salsa"]) &&
          ["cono", "vaso"].includes(creation.base) &&
          typeof creation.salsa === "boolean" &&
          Array.isArray(creation.sabores) &&
          creation.sabores.length >= 1 &&
          creation.sabores.length <= 3 &&
          creation.sabores.every((s) => byTitle.has(s)),
        "Revisa los sabores y la base de tu helado.",
      );
      const cone = creation.base === "cono",
        count = creation.sabores.length;
      for (const title of creation.sabores) {
        const { id, adjustment } = byTitle.get(title);
        price += adjustment;
        selected.set(id, (selected.get(id) || 0) + qty);
      }
      if (cone) add("cono", 1);
      if (!cone || count > 1) add("sabor", count - Number(cone));
      if (creation.salsa) add("chocolate", 1);
      title = (cone ? "Cono" : "Vasito") + " de " + count + (count === 1 ? " bola" : " bolas");
      description = creation.sabores.join(" · ");
      if (creation.salsa) {
        const extra = catalogById.get("chocolate").title;
        description += " + " + extra.charAt(0).toLowerCase() + extra.slice(1);
      }
    } else {
      const product = catalogById.get(line.id);
      check(product?.public, revised, 409);
      title = product.title;
      add(product.id, 1);
    }
    check(price === line.price, revised, 409);
    details.push({ title, description, qty, price });
    components.push(parts);
  }
  return {
    items: [...basket.values()],
    details,
    components,
    flavors: [...selected].map(([id, qty]) => ({ id, qty })),
  };
}

// Cada unidad de la lista puede requerir varios productos de caja y estos
// pueden compartir insumos. Se limita la unidad completa, sin cambiar su receta.
function capacity({ components, details }, { products, recipes }, redeem) {
  const budget = new Map();
  const byProduct = new Map();
  for (const { product, supply, qty, stock } of recipes) {
    if (!byProduct.has(product)) byProduct.set(product, []);
    byProduct.get(product).push({ key: "s/" + supply, supply, qty });
    budget.set("s/" + supply, stock);
  }
  function needs(parts) {
    const used = new Map();
    for (const [id, units] of parts) {
      const recipe = byProduct.get(id);
      check(recipe, "Un producto no está disponible. Actualiza la carta y revisa el pedido.", 409);
      validarPresentacion(id, recipe, 409);
      budget.set("p/" + id, 99);
      used.set("p/" + id, units);
      for (const { key, qty } of recipe) used.set(key, (used.get(key) || 0) + qty * units);
    }
    return used;
  }
  function maxUnits(cost, remaining) {
    let max = 99;
    for (const [key, qty] of cost) max = Math.min(max, Math.floor(remaining.get(key) / qty));
    return Math.max(0, max);
  }
  function consume(cost, remaining, count) {
    for (const [key, qty] of cost) remaining.set(key, remaining.get(key) - count * qty);
  }
  const costs = components.map(needs);
  if (redeem) {
    const unavailable = "El regalo no está disponible. Desmarca el canje y vuelve a intentarlo.";
    check(products.some((p) => p.id === "sabor") && byProduct.has("sabor"), unavailable, 409);
    const gift = needs([["sabor", 1]]);
    check(maxUnits(gift, budget), unavailable, 409);
    consume(gift, budget, 1);
  }
  // El máximo de cada fila se calcula manteniendo las demás cantidades.
  const remaining = new Map(budget);
  costs.forEach((cost, i) => consume(cost, remaining, details[i].qty));
  const limits = costs.map((cost, i) => {
    const rest = new Map(remaining);
    consume(cost, rest, -details[i].qty);
    return maxUnits(cost, rest);
  });
  // Una lista antigua puede exceder varios topes a la vez. Ofrecer una
  // combinación viable que preserve las primeras elecciones sin mutar el pedido.
  const free = new Map(budget);
  const suggested = costs.map((cost, i) => {
    const count = Math.min(details[i].qty, maxUnits(cost, free));
    consume(cost, free, count);
    return count;
  });
  const changes = suggested.flatMap((n, i) => n === details[i].qty ? [] : [i]);
  if (!changes.length) return { ok: true, limits, suggested, message: "" };
  const empty = changes.find((i) => !suggested[i]);
  let message;
  if (empty !== undefined) {
    const title = "«" + details[empty].title + "»";
    if (components[empty].has("cono") && budget.get("s/cono") === 0)
      message = "Se agotaron los conos. Puedes elegir un vasito en «Crea tu helado».";
    else if (maxUnits(costs[empty], budget))
      message = `Para incluir ${title}, reduce las unidades de otros productos.`;
    else message = `${title} no está disponible para este pedido. Elige otra opción.`;
  } else if (changes.length <= 2) {
    const adjustments = changes.map((i) =>
      `«${details[i].title}» a ${suggested[i]} ${suggested[i] === 1 ? "unidad" : "unidades"}`
    );
    message = "Ajusta " + adjustments.join(" y ") + ".";
  } else {
    message = "Revisa los máximos de los productos o ajusta las cantidades disponibles.";
  }
  return { ok: false, limits, suggested, message };
}

export async function availability(db, body) {
  check(
    fields(body, ["lines", "redeem"]) &&
      (body.redeem === undefined || typeof body.redeem === "boolean") &&
      Array.isArray(body.lines) && body.lines.length > 0 && body.lines.length <= 60,
    "Revisa los productos del pedido.",
  );
  const data = await pickupCatalog(db, true);
  const cart = buildCart(body.lines, data.products, data.flavors);
  return capacity(cart, data, body.redeem);
}

export async function preorder(db, body) {
  const { ticket, lines, minutes, card, total } = body;
  const key = ticketHash(ticket);
  check(
    fields(body, ["ticket", "lines", "minutes", "card", "total", "club", "redeem"]) &&
      [15, 30, 60].includes(minutes) &&
      ["prueba-ok", "prueba-no"].includes(card) &&
      Array.isArray(lines) &&
      lines.length > 0 &&
      lines.length <= 60 &&
      Number.isSafeInteger(total) &&
      total > 0,
    "Revisa el pedido de demostración.",
  );
  const fingerprint = [lines, minutes, card, total];
  if (body.club !== undefined || body.redeem !== undefined) fingerprint.push(body.club, body.redeem);
  const request = hash(JSON.stringify(fingerprint));
  const id = hash("pago/" + key).slice(0, 36);
  const old = await db.get("SELECT requestHash FROM pickups WHERE ticketHash=?", key);
  if (old) {
    check(old.requestHash === request, "Este intento ya identifica otro pedido.", 409);
    return pickupStatus(db, { ticket, includeInvoice: true });
  }
  // Reutilizamos checkout en la misma transacción de la API. Los importes, la oferta,
  // las recetas y los títulos salen de la base. Nunca se acepta un descuento libre.
  const data = await pickupCatalog(db, false);
  const cart = buildCart(lines, data.products, data.flavors);
  const result = capacity(cart, data, body.redeem);
  check(result.ok, result.message, 409);
  const { items, details, flavors } = cart;
  const payment = await checkout(
    db,
    {
      id, items, flavors, method: "Tarjeta", card, discount: 0, total, request,
      club: body.club, redeem: body.redeem,
    },
    { username: "web" },
  );
  if (payment.status === "rejected") return { status: "rejected" };
  if (body.redeem)
    details.push({ title: "Bola de regalo", description: "Canje de 10 sellos", qty: 1, price: 0 });
  const pickupAt = new Date(Date.now() + minutes * 60000).toISOString();
  const code = String(randomInt(1000000)).padStart(6, "0");
  await db.run(
    "INSERT INTO pickups(sale,ticketHash,requestHash,code,pickupAt,lines,status) SELECT sale,?,?,?,?,?,'preparing' FROM invoices WHERE number=?",
    key,
    request,
    code,
    pickupAt,
    JSON.stringify(details),
    payment.number,
  );
  return pickupStatus(db, { ticket, includeInvoice: true });
}
