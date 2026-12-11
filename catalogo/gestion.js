import { $, all, api, money, asset, norm, esc as e } from "./shared.js";
let data,
  tab = "Caja",
  filter = "Todo",
  search = "",
  basket = new Map(),
  discount = "0",
  inFlight = false,
  refreshVersion = 0,
  retry = null;
const view = $("#view"),
  sheet = $("#sheet"),
  inside = $("#inside");
const channel = "BroadcastChannel" in window ? new BroadcastChannel("rosinelda") : null;
const cents = (v) => Math.round(Number(v) * 100);
const product = (id) => data.products.find((p) => p.id === id);
const supply = (id) => data.supplies.find((p) => p.id === id);
const admin = () => data.user.role === "admin";
const stamp = (s) =>
  new Date(s).toLocaleString("es-EC", {
    timeZone: "America/Guayaquil",
    dateStyle: "short",
    timeStyle: "short",
  });
const seq = (n) => String(n).padStart(6, "0");
const submit = (s = "Guardar cambios") => `<button class="solid" type="submit">${s}</button>`;
const field = (name, label, value = "", attrs = "") =>
  `<label>${label}<input name="${name}" value="${e(value)}" ${attrs}></label>`;
const option = (v, label, selected) =>
  `<option value="${e(v)}" ${v === selected ? "selected" : ""}>${e(label)}</option>`;
const check = (name, label, value) =>
  `<label class="checkbox"><input type="checkbox" name="${name}" ${value ? "checked" : ""}>${label}</label>`;
const rows = (labels, content) =>
  `<div class="table"><table><thead><tr>${labels.map((l) => `<th>${l}</th>`).join("")}</tr></thead><tbody>${content.join("") || `<tr><td colspan="${labels.length}">Sin registros todavía.</td></tr>`}</tbody></table></div>`;
const img = (p) => `<img src="${e(asset(data.media, p.image))}" alt="" loading="lazy">`;
const status = (text, ok = true) => `<span class="status ${ok ? "" : "warn"}">${e(text)}</span>`;
const heading = (title, action = "") => `<div class="heading"><h2>${title}</h2>${action}</div>`;
const act = (action, id, label, cls = "soft") =>
  `<button class="${cls}" data-action="${action}" data-id="${e(id)}">${label}</button>`;
let timer;
function message(text) {
  if (sheet.open) {
    $(".error").textContent = text;
    return;
  }
  clearTimeout(timer);
  $("#message").textContent = text;
  $("#message").hidden = false;
  timer = setTimeout(() => ($("#message").hidden = true), 4500);
}
function report(err) {
  if (err.status === 401) {
    login();
  }
  message(err.message || "Revisa la conexión y vuelve a intentarlo.");
}
function modal(title, html, fn) {
  $(".error").textContent = "";
  inside.innerHTML = `<h2>${e(title)}</h2>` + html;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  const form = $("form", inside);
  if (form)
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (inFlight) return;
      const btn = $("button[type=submit]", form);
      inFlight = true;
      btn.disabled = true;
      try {
        await fn(Object.fromEntries(new FormData(form)));
      } catch (err) {
        report(err);
      } finally {
        inFlight = false;
        btn.disabled = false;
      }
    };
}
$(".closeSheet").onclick = () => {
  if (!inFlight) sheet.close();
};
sheet.oncancel = (ev) => {
  if (inFlight) ev.preventDefault();
};
function login() {
  refreshVersion++;
  sheet.close();
  inside.replaceChildren();
  $("#tabs").replaceChildren();
  $("#who").textContent = "";
  $("#login").hidden = false;
  $("#app").hidden = true;
  view.innerHTML = "";
  basket.clear();
  discount = "0";
  retry = null;
  data = null;
  tab = "Caja";
}
$("#signin").onsubmit = async (ev) => {
  ev.preventDefault();
  try {
    await api("login", Object.fromEntries(new FormData(ev.target)));
    ev.target.reset();
    channel?.postMessage("sesion-iniciada");
    await refresh();
  } catch (err) {
    report(err);
  }
};
$("#logout").onclick = async () => {
  try {
    await api("logout", {});
    login();
    channel?.postMessage("sesion-cerrada");
  } catch (err) {
    report(err);
  }
};
async function refresh() {
  const version = ++refreshVersion;
  const panel = await api("panel");
  if (version !== refreshVersion) return;
  data = panel;
  $("#login").hidden = true;
  $("#app").hidden = false;
  $("#who").textContent = admin() ? "Administrador" : "Cajero";
  for (const id of basket.keys()) if (!product(id)?.active) basket.delete(id);
  render();
}
async function save(op, body) {
  await api(op, body);
  sheet.close();
  channel?.postMessage(["product", "promo", "vat"].includes(op) ? "actualizar" : "inventario");
  await refresh();
  message("Cambios guardados");
}
function render() {
  const tabs = {
    Caja: pos,
    Resumen: dashboard,
    Comprobantes: bills,
    Inventario: inventory,
    Catálogo: catalog,
    Promociones: promotions,
  };
  $("#tabs").innerHTML = Object.keys(tabs)
    .map((t) => act("tab", t, t, t === tab ? "selected" : ""))
    .join("");
  tabs[tab]();
}
function available(p) {
  const recipe = data.recipes.filter((r) => r.product === p.id);
  return recipe.length ? Math.min(...recipe.map((r) => Math.floor(supply(r.supply).stock / r.qty))) : 0;
}
function pos() {
  const categories = ["Todo", ...new Set(data.products.filter((p) => p.active).map((p) => p.category))];
  if (!categories.includes(filter)) filter = "Todo";
  view.innerHTML = `<div class="pos"><section><div class="heading"><h2>Punto de venta</h2><input aria-label="Buscar producto" id="search" type="search" placeholder="Buscar producto" value="${e(search)}"></div>
 <div id="categories">${categories.map((c) => act("filter", c, e(c), c === filter ? "selected" : "")).join("")}</div>
 <div class="tiles"></div></section>
 <aside id="basket"></aside></div><a href="#basket" id="jump" hidden></a>`;
  $("#search").oninput = (ev) => {
    search = ev.target.value;
    tiles();
  };
  tiles();
  cart();
}
function tiles() {
  const results = data.products.filter(
    (p) => p.active && (filter === "Todo" || filter === p.category) && norm(p.title).includes(norm(search)),
  );
  $(".tiles").innerHTML =
    results
      .map((p) => {
        const units = available(p);
        return `<button data-action="add" data-id="${p.id}" ${units ? "" : "disabled"}>${img(p)}<b>${e(p.title)}</b><span>${money(p.price)} <small>${units ? units + " disp." : "Agotado"}</small></span></button>`;
      })
      .join("") || "<p>Sin resultados.</p>";
}
function totals() {
  const items = [...basket].map(([id, qty]) => ({ id, qty, price: product(id).price }));
  const subtotal = items.reduce((sum, i) => sum + i.qty * i.price, 0);
  const d = cents(discount),
    tax = Math.round(((subtotal - d) * data.vat) / 100);
  return { items, subtotal, discount: d, tax, total: subtotal - d + tax };
}
function cart() {
  $("#basket").innerHTML =
    `<div class="row"><h3>Pedido</h3>${basket.size ? act("clear", "", "Vaciar", "link") : ""}</div><div class="lines">${[...basket].map(([id, q]) => `<div class="line"><b>${e(product(id).title)}</b><div>${act("minus", id, "−", "step")} <span>${q}</span> ${act("add", id, "+", "step")}</div><b>${money(product(id).price * q)}</b></div>`).join("") || "<p>Elige un producto para comenzar.</p>"}</div>
 <label class="row">Descuento ($) <input type="number" min="0" step=".01" id="discount" value="${e(discount)}"></label>
 <div id="numbers"></div>${act("charge", "", "Cobrar", "solid")}<small>Simulación · Sin cobros reales</small>`;
  $("#discount").oninput = (event) => {
    discount = event.target.value;
    updateTotal();
  };
  updateTotal();
}
function updateTotal() {
  const t = totals();
  const missing = shortage(basket);
  const valid = t.total > 0 && t.discount >= 0 && !missing;
  $("#numbers").innerHTML =
    `<p class="row">Subtotal <b>${money(t.subtotal)}</b></p><p class="row">IVA (${data.vat} %) <b>${money(Math.max(0, t.tax))}</b></p><p class="row amount">Total <b>${money(Math.max(0, t.total))}</b></p>`;
  const charge = $("[data-action=charge]");
  charge.disabled = !valid;
  charge.textContent = valid
    ? "Cobrar " + money(t.total)
    : missing
      ? "Stock insuficiente"
      : basket.size
        ? "Revisa el descuento"
        : "Cobrar";
  if (missing)
    $("#numbers").insertAdjacentHTML(
      "beforeend",
      `<p class="status warn">Falta ${e(missing.title.toLowerCase())}. Reduce la cantidad del pedido.</p>`,
    );
  $("#jump").hidden = !basket.size;
  $("#jump").textContent = "Ver pedido · " + money(Math.max(0, t.total));
}
function shortage(quantities) {
  const needed = new Map();
  for (const { product, supply: id, qty } of data.recipes) {
    if (!quantities.has(product)) continue;
    needed.set(id, (needed.get(id) || 0) + qty * quantities.get(product));
  }
  return data.supplies.find((s) => (needed.get(s.id) || 0) > s.stock);
}
function change(id, d) {
  const next = (basket.get(id) || 0) + d;
  if (next > 99) return message("Máximo de 99 unidades.");
  if (d > 0) {
    const missing = shortage(new Map(basket).set(id, next));
    if (missing) return message("No hay suficiente " + missing.title.toLowerCase() + ".");
  }
  if (next > 0) basket.set(id, next);
  else basket.delete(id);
  cart();
}
function charge() {
  const t = totals();
  modal(
    "Cobrar " + money(t.total),
    `<form><p>Pago de prueba. Usa datos ficticios.</p>
 ${field("customer", "Cliente ficticio", "", "placeholder='Consumidor final' maxlength=60")}
 <label>Medio de pago<select name="method"><option>Efectivo</option><option>Tarjeta</option><option>Transferencia</option></select></label>
 <div id="payment"></div>${submit("Confirmar pago")}</form>`,
    async (fields) => {
      const b = { items: t.items, discount: t.discount, total: t.total, ...fields };
      if (b.method === "Efectivo") b.cash = cents(fields.cash);
      const fingerprint = JSON.stringify(b);
      if (retry?.fingerprint !== fingerprint) retry = { fingerprint, id: crypto.randomUUID() };
      let result;
      try {
        result = await api("checkout", { ...b, id: retry.id });
      } catch (err) {
        if (err.status !== 409) throw err;
        retry = null;
        sheet.close();
        await refresh();
        message(err.message + " Revisa el pedido actualizado.");
        return;
      }
      retry = null;
      if (result.status === "rejected") {
        message("Pago rechazado y registrado. El pedido sigue abierto.");
        return;
      }
      basket.clear();
      discount = "0";
      sheet.close();
      channel?.postMessage("inventario");
      await refresh();
      await showInvoice(result.number);
    },
  );
  const method = $("[name=method]");
  method.onchange = () => {
    $(".error").textContent = "";
    $("#payment").innerHTML =
      method.value === "Efectivo"
        ? field(
            "cash",
            "Efectivo recibido ($)",
            (t.total / 100).toFixed(2),
            "type=number required min=0 step=.01",
          ) + '<p id="change"></p>'
        : method.value === "Tarjeta"
          ? '<label>Tarjeta de prueba<select name="card"><option value="prueba-ok">Prueba A · Aprueba</option><option value="prueba-no">Prueba B · Rechaza</option></select></label>'
          : field(
              "reference",
              "Referencia ficticia",
              "",
              "required minlength=3 maxlength=40 placeholder=DEMO-123",
            );
    const cash = $("[name=cash]");
    if (cash) {
      cash.oninput = () => {
        const d = cents(cash.value) - t.total;
        $("#change").textContent = d >= 0 ? "Vuelto " + money(d) : "Faltan " + money(-d);
      };
      cash.oninput();
    }
  };
  method.onchange();
}

function dashboard() {
  const low = data.supplies.filter((s) => s.stock <= s.minimum);
  const total = data.payments.reduce((sum, p) => sum + p.amount, 0);
  const unitsLeader = data.top[0]?.qty || 1;
  const chartRow = (label, value, fraction, detail = "") =>
    `<li><div class="dato-grafico"><span>${e(label)}</span><strong>${e(value)}</strong></div>
      <span class="pista-grafico" aria-hidden="true"><i style="width:${fraction * 100}%"></i></span>
      ${detail ? `<small>${e(detail)}</small>` : ""}</li>`;
  view.innerHTML =
    heading("Resumen del día", act("refresh", "", "Actualizar")) +
    `<p>${data.day} · Hora de Ibarra</p><div class="metrics">
 <div>Ventas netas<b>${money(total)}</b></div>
 <div>Comprobantes vigentes<b>${data.payments.reduce((a, r) => a + r.n, 0)}</b></div>
 <div>Insumos por reponer<b>${low.length}</b></div>
 <div>IVA <b>${data.vat}% ${admin() ? act("vat", "", "Cambiar", "link") : ""}</b></div></div>
 <div class="reports"><section aria-labelledby="titulo-medios"><h3 id="titulo-medios">Por medio de pago</h3>
 ${
   data.payments.length
     ? `<ul class="grafico-ventas" role="list">${[...data.payments]
         .sort((a, b) => b.amount - a.amount)
         .map((p) =>
           chartRow(
             p.method,
             money(p.amount),
             total ? p.amount / total : 0,
             p.n + (p.n === 1 ? " venta" : " ventas"),
           ),
         )
         .join("")}</ul>`
     : "<p class='grafico-vacio'>Todavía no hay cobros vigentes hoy.</p>"
 }</section>
 <section aria-labelledby="titulo-productos"><h3 id="titulo-productos">Más vendidos</h3>
 ${
   data.top.length
     ? `<ol class="grafico-ventas ranking" role="list">${data.top
         .map((p) =>
           chartRow(p.title, p.qty + (p.qty === 1 ? " unidad" : " unidades"), p.qty / unitsLeader),
         )
         .join("")}</ol>`
     : "<p class='grafico-vacio'>Todavía no hay productos vendidos hoy.</p>"
 }</section>
 <section><h3>Stock bajo</h3>${rows(
   ["Insumo", "Disponible", "Mínimo"],
   low.map((s) => `<tr><td>${e(s.title)}</td><td>${s.stock} ${e(s.unit)}</td><td>${s.minimum}</td></tr>`),
 )}</section></div>`;
}
function bills() {
  view.innerHTML =
    heading("Comprobantes", act("refresh", "", "Actualizar")) +
    '<form class="buscar-factura"><label>Número de comprobante<input name="number" type="number" inputmode="numeric" min="1" step="1" required placeholder="000001"></label><button class="soft" type="submit">Buscar comprobante</button></form>' +
    rows(
      ["N.º", "Fecha", "Cliente", "Pago", "Total", "Estado", ""],
      data.invoices.map(
        (i) =>
          `<tr><td>${seq(i.number)}</td><td>${stamp(i.created)}</td><td>${e(i.customer)}</td><td>${i.method}</td><td>${money(i.total)}</td><td>${i.voided ? status("Anulado", false) : status("Vigente")}</td><td>${act("invoice", i.number, "Ver")}</td></tr>`,
      ),
    ) +
    "<h3>Últimos intentos de pago</h3>" +
    rows(
      ["Fecha", "Usuario", "Medio", "Importe", "Estado"],
      data.attempts.map(
        (p) =>
          `<tr><td>${stamp(p.created)}</td><td>${e(p.username)}</td><td>${p.method}</td><td>${money(p.amount)}</td><td>${p.status === "approved" ? status("Aprobado") : status("Rechazado", false)}</td></tr>`,
      ),
    );
  $(".buscar-factura").onsubmit = async (event) => {
    event.preventDefault();
    const number = event.currentTarget.elements.number.valueAsNumber;
    try {
      await showInvoice(number);
    } catch (err) {
      report(err);
    }
  };
}
async function showInvoice(number) {
  const i = await api("invoice&number=" + Number(number));
  modal(
    "Comprobante " + seq(i.number),
    `<p>Rosinelda · Documento interno de prueba sin validez tributaria</p>
 <p>${stamp(i.created)} · ${e(i.username)}<br>${e(i.customer)}</p>
 ${rows(
   ["Detalle", "Cant.", "P. unit.", "Importe"],
   i.lines.map(
     (l) =>
       `<tr><td>${e(l.title)}</td><td>${l.qty}</td><td>${money(l.price)}</td><td>${money(l.qty * l.price)}</td></tr>`,
   ),
 )}
 <p class="row">Subtotal <b>${money(i.subtotal)}</b></p>
 <p class="row">Descuento <b>−${money(i.discount)}</b></p>
 <p class="row">IVA ${i.rate}% <b>${money(i.tax)}</b></p>
 <p class="row amount">Total · ${i.method}<b>${money(i.total)}</b></p>
 ${i.cash != null ? `<p>Recibido ${money(i.cash)} · Vuelto ${money(i.cash - i.total)}</p>` : ""}
 ${i.method === "Transferencia" ? `<p>Referencia ${e(i.reference)}</p>` : ""}
 ${i.voided ? `<p>Anulado el ${stamp(i.voided)} por ${e(i.voided_by)} · ${e(i.reason)}</p>` : ""}
 <details class="consumo"><summary>${i.voided ? "Insumos devueltos al inventario" : "Insumos descontados del inventario"}</summary>
 ${rows(
   ["Insumo", "Cantidad"],
   i.consumption.map((s) => `<tr><td>${e(s.title)}</td><td>${s.quantity} ${e(s.unit)}</td></tr>`),
 )}</details>
 <div class="row">${act("print", "", "Imprimir", "solid")}${!i.voided && admin() ? act("void", i.number, "Anular") : ""}</div>`,
  );
}
function inventory() {
  view.innerHTML =
    heading("Inventario", act("refresh", "", "Actualizar")) +
    rows(
      ["Insumo", "Stock", "Mínimo", "Estado", ""],
      data.supplies.map(
        (s) =>
          `<tr><td>${e(s.title)}</td><td>${s.stock} ${s.unit}</td><td>${s.minimum} ${s.unit}</td><td>${s.stock <= s.minimum ? status("Reponer", false) : status("Disponible")}</td><td>${admin() ? act("stock", s.id, "Ingresar / mínimo") : ""}</td></tr>`,
      ),
    ) +
    "<h3>Historial de movimientos</h3>" +
    rows(
      ["Fecha", "Insumo", "Cambio", "Motivo", "Usuario"],
      data.moves.map(
        (m) =>
          `<tr><td>${stamp(m.created)}</td><td>${e(supply(m.supply).title)}</td><td>${m.qty > 0 ? "+" : ""}${m.qty}</td><td>${m.kind}</td><td>${m.username}</td></tr>`,
      ),
    ) +
    (data.hasEarlierMoves ? act("earlier", "", "Ver movimientos anteriores") : "");
}
function catalog() {
  view.innerHTML =
    heading("Catálogo", admin() ? act("product", "", "Nuevo producto", "solid") : "") +
    rows(
      ["Producto", "Categoría", "Precio base", "Porciones", "Visibilidad", ""],
      data.products.map(
        (p) =>
          `<tr><td><div class="mini">${img(p)}${e(p.title)}</div></td><td>${e(p.category)}</td><td>${money(p.price)}</td><td>${available(p)}</td><td>${p.active ? status(p.public ? "Público" : "Solo caja") : status("Inactivo", false)}</td><td>${admin() ? act("product", p.id, "Editar") : ""}</td></tr>`,
      ),
    );
}
function editProduct(id) {
  const p = product(id) || {
    title: "",
    category: "Copas",
    description: "",
    price: 0,
    active: 1,
    public: 1,
  };
  const photos = new Map(
    data.products.flatMap((item) =>
      [item.image, ...item.photos].map((file) => [file, file.replace(".webp", "").replaceAll("-", " ")]),
    ),
  );
  modal(
    id ? "Editar producto" : "Nuevo producto",
    `<form>
 ${field("title", "Nombre", p.title, "required maxlength=48")}
 <div class="pair">${field("category", "Categoría", p.category, "list=cats required maxlength=28")}
 <datalist id="cats">${[...new Set(data.products.map((p) => p.category))].map((c) => option(c, c)).join("")}</datalist>
 ${field("price", "Precio base sin IVA ($)", (p.price / 100).toFixed(2), "type=number min=.01 step=.01 required max=1000")}</div>
 ${field("description", "Descripción", p.description, "required maxlength=180")}
 <label>Foto del Drive<select name="image">${[...photos].map(([file, n]) => option(file, n, p.image)).join("")}</select></label>
 <div class="pair">${check("active", "Activo", p.active)}${check("public", "En el sitio público", p.public)}</div>
 <h3>Receta por porción</h3><p>Indica las cantidades de los insumos que usa.</p>
 <div class="pair recipe">${data.supplies.map((s) => field("qty-" + s.id, e(s.title) + " (" + s.unit + ")", data.recipes.find((r) => r.product === id && r.supply === s.id)?.qty || "", "type=number min=0 max=100000 placeholder=0")).join("")}</div>
 ${submit()}</form>`,
    (fields) =>
      save("product", {
        id,
        title: fields.title,
        category: fields.category,
        description: fields.description,
        price: cents(fields.price),
        image: fields.image,
        active: !!fields.active,
        public: !!fields.public,
        recipe: data.supplies
          .map((s) => ({ id: s.id, qty: Number(fields["qty-" + s.id]) }))
          .filter((r) => r.qty > 0),
      }),
  );
}
function promotions() {
  view.innerHTML =
    heading("Promociones", admin() ? act("promo", "", "Nueva promoción", "solid") : "") +
    rows(
      ["Título", "Producto", "Estado", ""],
      data.promos.map(
        (p) =>
          `<tr><td>${e(p.title)}</td><td>${e(product(p.product)?.title)}</td><td>${p.active && product(p.product)?.active && product(p.product)?.public ? status("Visible") : status("Oculta", false)}</td><td>${admin() ? act("promo", p.id, "Editar") : ""}</td></tr>`,
      ),
    );
}
function editPromo(id) {
  const p = data.promos.find((r) => r.id === Number(id)) || { active: true };
  modal(
    id ? "Editar promoción" : "Nueva promoción",
    `<form>
 ${field("title", "Título", p.title, "required maxlength=60")}
 ${field("description", "Descripción", p.description, "required maxlength=180")}
 <label>Producto<select name="product">${data.products
   .filter((p) => p.public)
   .map((r) => option(r.id, r.title, p.product))
   .join("")}</select></label>
 ${check("active", "Activa", p.active)}
 ${submit()}</form>`,
    (f) => save("promo", { ...f, id: Number(id), active: !!f.active }),
  );
}
document.addEventListener("click", async (event) => {
  const b = event.target.closest("[data-action]");
  if (!b || inFlight) return;
  const { action, id } = b.dataset;
  try {
    switch (action) {
      case "tab":
        tab = id;
        await refresh();
        window.scrollTo({ top: 0, behavior: "instant" });
        $("#tabs .selected").scrollIntoView({ block: "nearest", inline: "nearest" });
        break;
      case "filter":
        filter = id;
        pos();
        break;
      case "clear":
        basket.clear();
        discount = "0";
        cart();
        break;
      case "add":
        change(id, 1);
        break;
      case "minus":
        change(id, -1);
        break;
      case "charge":
        charge();
        break;
      case "refresh":
        await refresh();
        break;
      case "earlier": {
        b.disabled = true;
        const snapshot = data;
        const before = data.moves.at(-1).id;
        try {
          const history = await api("movements&before=" + before);
          if (data === snapshot && tab === "Inventario") {
            data.moves.push(...history.moves);
            data.hasEarlierMoves = history.hasEarlierMoves;
            inventory();
          }
        } finally {
          b.disabled = false;
        }
        break;
      }
      case "invoice":
        await showInvoice(id);
        break;
      case "print":
        window.print();
        break;
      case "product":
        editProduct(id);
        break;
      case "promo":
        editPromo(id);
        break;
      case "void":
        modal(
          "Anular " + seq(id),
          `<form><p>Se devolverán las cantidades originales al inventario.</p>${field("reason", "Motivo", "", "required maxlength=160")}${submit("Confirmar anulación")}</form>`,
          (f) => save("void", { number: Number(id), reason: f.reason }),
        );
        break;
      case "vat":
        modal(
          "Configurar IVA",
          `<form>${field("vat", "Porcentaje", data.vat, "required type=number min=0 max=100")}${submit()}</form>`,
          (f) => save("vat", { vat: Number(f.vat) }),
        );
        break;
      case "stock": {
        const s = supply(id);
        modal(
          s.title,
          `<form><p>Stock actual · ${s.stock} ${s.unit}</p>${field("qty", "Ingreso (" + s.unit + ")", 0, "required type=number min=0")}${field("minimum", "Stock mínimo", s.minimum, "required type=number min=0")}${submit()}</form>`,
          (f) => save("stock", { id, qty: Number(f.qty), minimum: Number(f.minimum) }),
        );
        break;
      }
    }
  } catch (err) {
    report(err);
  }
});
if (channel)
  channel.onmessage = ({ data: evento }) => {
    if (evento === "sesion-cerrada") return login();
    if (evento === "sesion-iniciada") {
      login();
      return refresh().catch(report);
    }
    if (data && !sheet.open) refresh().catch(report);
  };
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !data || inFlight) return;
  if (sheet.open) {
    api("session")
      .then(({ loggedIn }) => {
        if (!loggedIn) login();
      })
      .catch(report);
  } else refresh().catch(report);
});
addEventListener("pageshow", (ev) => {
  if (ev.persisted) location.reload();
});
api("session")
  .then(({ loggedIn }) => (loggedIn ? refresh() : login()))
  .catch((err) => {
    login();
    if (err.status !== 401) report(err);
  });
