import { $, all, api, money, asset, norm, esc as e } from "./shared.js";
import { desglosar, precioConDescuento } from "./importes.js";
import { graficosDelDia, sugerenciasDeCompra } from "./metricas.js";
import { tarjetaSellos } from "./club.js";
import { descargarFactura, prepararFactura } from "./factura.js";
import { mediaEditor, bindMedia, uploadMedia } from "./gestion-medios.js";
let data,
  tab = "Caja",
  section = "",
  catalogSearch = "",
  catalogStatus = "all",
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
let revisionTimer,
  checkingRevision = false,
  checkingPickups = false;
const cents = (v) => Math.round(Number(v) * 100);
const product = (id) => data.products.find((p) => p.id === id);
const scoopCounts = new Map();
const flavorColors = {
  naranja: ["Naranja", "#f8b976"],
  azul: ["Azul", "#87adf3"],
  rosa: ["Rosa", "#f98a9e"],
  amarillo: ["Amarillo", "#ffe070"],
  crema: ["Crema", "#f4e2c3"],
};
const flavorDot = (key) =>
  `<i class="scoop-dot" style="background:${flavorColors[key][1]}" aria-hidden="true"></i>`;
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
const offerBadge = (p) => (p.percent ? `<em class="oferta">−${p.percent} %</em>` : "");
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
  $("#entrada-equipo").hidden = true;
  clearInterval(revisionTimer);
  refreshVersion++;
  sheet.close();
  inside.replaceChildren();
  $("#tabs").replaceChildren();
  $("#who").textContent = "";
  $("#login").hidden = false;
  $("#app").hidden = true;
  view.innerHTML = "";
  basket.clear();
  scoopCounts.clear();
  discount = "0";
  retry = null;
  data = null;
  tab = "Caja";
  section = catalogSearch = search = "";
  catalogStatus = "all";
  filter = "Todo";
}
const claveEquipo = $("#clave");
const verClave = $("#ver-clave");
function mostrarClave(visible) {
  claveEquipo.type = visible ? "text" : "password";
  verClave.setAttribute("aria-label", visible ? "Ocultar contraseña" : "Mostrar contraseña");
}
verClave.onclick = () => mostrarClave(claveEquipo.type === "password");
document.addEventListener("visibilitychange", () => {
  if (document.hidden) mostrarClave(false);
});
$("#signin").onsubmit = async (ev) => {
  ev.preventDefault();
  mostrarClave(false);
  const boton = $('button[type="submit"]', ev.target);
  if (boton.disabled) return;
  verClave.disabled = boton.disabled = true;
  boton.textContent = "Abriendo caja…";
  try {
    await api("login", Object.fromEntries(new FormData(ev.target)));
    ev.target.reset();
    channel?.postMessage("sesion-iniciada");
    await refresh();
  } catch (err) {
    report(err);
  } finally {
    verClave.disabled = boton.disabled = false;
    boton.textContent = "Entrar";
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
  if (data?.user.role !== panel.user.role) tab = panel.user.role === "admin" ? "Catálogo" : "Caja";
  data = panel;
  $("#entrada-equipo").hidden = true;
  $("#login").hidden = true;
  $("#app").hidden = false;
  $("#who").textContent = admin() ? "Administrador" : "Cajero";
  $("#app").dataset.role = data.user.role;
  for (const id of basket.keys()) if (!product(id)?.active) basket.delete(id);
  render();
  watchChanges();
}
function watchChanges() {
  clearInterval(revisionTimer);
  if (!data || document.hidden) return;
  // Solo la caja visible comprueba la revisión. La carta se descarga si hubo cambios.
  if (tab === "Caja") revisionTimer = setInterval(syncRegister, 800);
  if (tab === "Retiros") revisionTimer = setInterval(syncPickups, 5000);
}
async function syncRegister(includeStock = false) {
  const previous = data;
  const version = refreshVersion;
  const ready = () =>
    previous &&
    data === previous &&
    version === refreshVersion &&
    tab === "Caja" &&
    !document.hidden &&
    !inFlight &&
    !sheet.open &&
    $("#discount");
  if (checkingRevision || !ready()) return;
  checkingRevision = true;
  try {
    const next = await api("revision&from=" + (includeStock ? -1 : previous.revision));
    if (!ready() || !next.products) return;
    const active = document.activeElement;
    const controls = active?.closest(".tiles, .lines, #categories");
    const changed = previous.vat !== next.vat || [...basket.keys()].some(
      (id) =>
        previous.products.find((p) => p.id === id)?.price !== next.products.find((p) => p.id === id)?.price,
    );
    data = { ...previous, ...next };
    const removed = [...basket.keys()].filter((id) => !product(id)?.active);
    for (const id of removed) basket.delete(id);
    // No reconstruir los campos de búsqueda y descuento mientras se escribe en ellos.
    categories();
    tiles();
    orderLines();
    if (controls && active.dataset.action) {
      const target = all("[data-action]", controls).find(
        (b) => b.dataset.id === active.dataset.id && b.dataset.action === active.dataset.action,
      );
      (target || $("#search")).focus({ preventScroll: true });
    }
    if (removed.length) message("Se retiraron productos inactivos del pedido. Revisa el total.");
    else if (changed) message("Cambió el precio o el IVA. Revisa el total del pedido.");
  } catch (err) {
    // Una caída temporal no debe interrumpir la venta. Al cobrar, la API vuelve a validar todo.
    if (err.status === 401 && ready()) report(err);
  } finally {
    checkingRevision = false;
  }
}
async function save(op, body, notice = "Cambios guardados") {
  await api(op, body);
  if (op === "product") {
    const name = body.category.trim().replace(/\s+/g, " ");
    section = sectionNames().find((s) => norm(s) === norm(name)) || name;
    catalogSearch = "";
    catalogStatus = "all";
  }
  sheet.close();
  channel?.postMessage(["product", "productState", "promo", "vat", "flavor"].includes(op) ? "actualizar" : "inventario");
  await refresh();
  message(notice);
}
function render() {
  const tabs = {
    Caja: pos,
    Retiros: pickups,
    Resumen: dashboard,
    Comprobantes: bills,
    Inventario: inventory,
    Catálogo: catalog,
    Promociones: promotions,
  };
  const navigation = (names) => names.map((t) => act("tab", t,
    t === "Retiros" ? t + pickupCount() : t === "Comprobantes" ? "Facturas" : t,
    t === tab ? "selected" : "")).join("");
  const queries = ["Catálogo", "Inventario", "Promociones", "Resumen"];
  const readOnly = !admin() && !["Caja", "Retiros"].includes(tab);
  $("#permissions").innerHTML = admin()
    ? "<b>Administración</b><span>Gestiona tu carta, inventario, promociones y facturas.</span>"
    : readOnly
      ? "<b>Solo consulta</b><span>Para hacer cambios en esta sección, entra como administrador.</span>"
      : "<b>Turno de caja</b><span>Registra ventas, entrega pedidos y busca facturas.</span>";
  $("#tabs").innerHTML = admin()
    ? '<span class="nav-caption">Gestionar</span>' + navigation(["Catálogo", "Inventario", "Promociones", "Resumen", "Comprobantes"]) +
      '<span class="nav-caption">Atender</span>' + navigation(["Caja", "Retiros"])
    : navigation(["Caja", "Retiros", "Comprobantes"]) +
      `<details ${queries.includes(tab) ? "open" : ""}><summary>Consultas</summary><div>${navigation(queries)}</div></details>`;
  $("#tabs .selected").setAttribute("aria-current", "page");
  tabs[tab]();
}
function available(p) {
  const recipe = data.recipes.filter((r) => r.product === p.id);
  return recipe.length ? Math.min(...recipe.map((r) => Math.floor(supply(r.supply).stock / r.qty))) : 0;
}
function categories() {
  const names = ["Todo", ...new Set(data.products.filter((p) => p.active).map((p) => p.category))];
  if (!names.includes(filter)) filter = "Todo";
  $("#categories").innerHTML = names
    .map((c) => act("filter", c, e(c), c === filter ? "selected" : ""))
    .join("");
}
function pos() {
  view.innerHTML = `<div class="pos"><section><div class="heading"><h2>Punto de venta</h2><input aria-label="Buscar producto" id="search" type="search" placeholder="Buscar producto" value="${e(search)}"></div>
 <div id="categories"></div>
 <div class="tiles"></div></section>
 <aside id="basket"></aside></div><a href="#basket" id="jump" hidden></a>`;
  $("#search").oninput = (ev) => {
    search = ev.target.value;
    tiles();
  };
  categories();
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
        return `<button data-action="add" data-id="${p.id}" ${units ? "" : "disabled"}>${img(p)}${offerBadge(p)}<b>${e(p.title)}</b><span>${money(p.price)} <small>${units ? units + " disp." : "Agotado"}</small></span></button>`;
      })
      .join("") || "<p>Sin resultados.</p>";
}
function totals() {
  const items = [...basket].map(([id, qty]) => ({ id, qty, price: product(id).price }));
  const extras = data.flavors.reduce((sum, f) => sum + f.adjustment * (scoopCounts.get(f.id) || 0), 0);
  const subtotal = items.reduce((sum, i) => sum + i.qty * i.price, extras);
  const d = cents(discount);
  const valid = $("#discount").validity.valid && d >= 0 && d < subtotal;
  const flavors = [...scoopCounts].map(([id, qty]) => ({ id, qty }));
  return { items, flavors, extras, subtotal, discount: d, vat: data.vat, ...desglosar(valid ? subtotal - d : 0, data.vat) };
}
function flavorPicker() {
  const box = $("#scoop-counts");
  const available = data.flavors.filter((f) => f.active);
  const scoops = data.recipes.reduce(
    (sum, r) => sum + (r.supply === "helado" ? (basket.get(r.product) || 0) * r.qty : 0),
    0,
  );
  let remaining = scoops;
  for (const [id, qty] of scoopCounts) {
    const keep = Math.min(qty, remaining);
    if (!keep || !available.some((f) => f.id === id)) scoopCounts.delete(id);
    else {
      scoopCounts.set(id, keep);
      remaining -= keep;
    }
  }
  box.hidden = !scoops || !available.length;
  if (box.hidden) return;
  box.innerHTML = `<summary>Sabores · <span aria-live="polite"></span></summary>
    <p>Opcional. Registra las bolas que el cliente haya elegido.</p>
    ${available.map((f) => `<div class="row">
      <b>${flavorDot(f.color)}${e(f.title)}${f.adjustment ? ` <small>+${money(f.adjustment)} por bola</small>` : ""}</b>
      <button class="step" type="button" aria-label="Quitar una bola de ${e(f.title)}">−</button>
      <span></span>
      <button class="step" type="button" aria-label="Añadir una bola de ${e(f.title)}">+</button></div>`).join("")}`;
  const controls = all(".row", box);
  function update() {
    $("summary span", box).textContent = `${scoops - remaining} de ${scoops} ${scoops === 1 ? "bola" : "bolas"}`;
    controls.forEach((row, i) => {
      const qty = scoopCounts.get(available[i].id) || 0;
      $("span", row).textContent = qty;
      const [minus, plus] = all("button", row);
      minus.disabled = !qty;
      plus.disabled = !remaining;
    });
  }
  controls.forEach((row, i) => {
    const id = available[i].id;
    const [minus, plus] = all("button", row);
    minus.onclick = () => {
      const qty = scoopCounts.get(id);
      if (!qty) return;
      if (qty === 1) scoopCounts.delete(id);
      else scoopCounts.set(id, qty - 1);
      remaining++;
      update();
      updateTotal();
    };
    plus.onclick = () => {
      if (!remaining) return;
      scoopCounts.set(id, (scoopCounts.get(id) || 0) + 1);
      remaining--;
      update();
      updateTotal();
    };
  });
  update();
}
function cart() {
  $("#basket").innerHTML =
    `<div class="row"><h3>Pedido</h3>${act("clear", "", "Vaciar", "link")}</div><div class="lines"></div>
 <details id="scoop-counts" hidden></details>
 <p id="scoop-extra" class="row" hidden></p>
 <p class="row">Subtotal con IVA <b id="subtotal"></b></p>
 <label class="row">Descuento manual ($) <input type="number" inputmode="decimal" min="0" step=".01" id="discount" value="${e(discount)}"></label>
 <div id="numbers" aria-live="polite"></div>${act("charge", "", "Cobrar", "solid")}<small>Simulación · Sin cobros reales</small>`;
  $("#discount").oninput = (event) => {
    discount = event.target.value;
    updateTotal();
  };
  orderLines();
}
function orderLines() {
  $("[data-action=clear]").hidden = !basket.size;
  $(".lines").innerHTML =
    [...basket]
      .map(
        ([id, q]) =>
          `<div class="line"><b>${e(product(id).title)} ${offerBadge(product(id))}</b><div>${act("minus", id, "−", "step")} <span>${q}</span> ${act("add", id, "+", "step")}</div><b>${money(product(id).price * q)}</b></div>`,
      )
      .join("") || "<p>Elige un producto para comenzar.</p>";
  flavorPicker();
  updateTotal();
}
function updateTotal() {
  const t = totals();
  const missing = shortage(basket);
  const valid = t.total > 0 && !missing;
  const extras = $("#scoop-extra");
  extras.hidden = !t.extras;
  extras.innerHTML = t.extras ? `Extras de sabores <b>+${money(t.extras)}</b>` : "";
  $("#subtotal").textContent = money(t.subtotal);
  $("#numbers").innerHTML =
    basket.size && !t.total
      ? '<p class="status warn">Usa hasta dos decimales y un descuento menor al subtotal.</p>'
      : `<p class="row">Base imponible <b>${money(t.base)}</b></p>
       <p class="row">IVA incluido (${t.vat} %) <b>${money(t.iva)}</b></p>
       <p class="row amount">Total <b>${money(t.total)}</b></p>`;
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
  $("#jump").textContent = t.total ? "Ver pedido · " + money(t.total) : "Revisar descuento";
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
  prepararFactura();
  const t = totals();
  modal(
    "Cobrar " + money(t.total),
    `<form><p>Pago de prueba. Usa datos ficticios.</p>
 ${field("customer", "Nombre ficticio (opcional)", "", "placeholder='Consumidor final' maxlength=60 autocomplete=off")}
 <label id="documento-demo" hidden>Identificación generada para la prueba
   <select name="documentKind" disabled>
     <option value="cedula">Cédula ficticia</option>
     <option value="ruc">RUC ficticio</option>
   </select>
 </label>
 <label>Medio de pago<select name="method"><option>Efectivo</option><option>Tarjeta</option><option>Transferencia</option></select></label>
 <div id="payment"></div><div class="club"></div>${submit("Confirmar pago")}</form>`,
    async (fields) => {
      const b = {
        items: t.items,
        flavors: t.flavors,
        discount: t.discount,
        total: t.total,
        vat: t.vat,
        ...fields,
        ...tarjeta(),
      };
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
      scoopCounts.clear();
      basket.clear();
      discount = "0";
      sheet.close();
      channel?.postMessage("inventario");
      await refresh();
      await showInvoice(result.number);
    },
  );
  const tarjeta = tarjetaSellos($(".club", inside), "caja");
  const customer = $("[name=customer]", inside);
  const documentKind = $("[name=documentKind]", inside);
  customer.oninput = () => {
    const value = customer.value.trim().toLowerCase();
    const anonymous = !value || value === "consumidor final";
    $("#documento-demo", inside).hidden = documentKind.disabled = anonymous;
  };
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
  const tax = data.payments.reduce((sum, p) => sum + p.tax, 0);
  const unitsLeader = data.top[0]?.qty || 1;
  const chartRow = (label, value, fraction, detail = "") =>
    `<li><div class="dato-grafico"><span>${e(label)}</span><strong>${e(value)}</strong></div>
      <span class="pista-grafico" aria-hidden="true"><i style="width:${fraction * 100}%"></i></span>
      ${detail ? `<small>${e(detail)}</small>` : ""}</li>`;
  view.innerHTML =
    heading("Resumen del día", act("refresh", "", "Actualizar")) +
    `<p>${data.day} · Hora local</p><div class="metrics">
 <div>Total cobrado<b>${money(total)}</b><small>Incluye ${money(tax)} de IVA</small></div>
 <div>Comprobantes vigentes<b>${data.payments.reduce((a, r) => a + r.n, 0)}</b></div>
 <div>Insumos por reponer<b>${low.length}</b></div>
 <div>IVA vigente <b>${data.vat}% ${admin() ? act("vat", "", "Cambiar", "link") : ""}</b></div></div>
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
 )}</section></div>` +
    graficosDelDia(data, chartRow);
}
const pickupStatus = {
  preparing: "En preparación",
  ready: "Listo para retirar",
  collected: "Entregado",
  voided: "Anulado",
};
const pending = (p) => p.status === "preparing" || p.status === "ready";
function pickupCount() {
  const count = (data.pickups || []).filter(pending).length;
  return count
    ? ` <span class="pickup-count">${count}<span class="sr-only"> ${count === 1 ? "pendiente" : "pendientes"}</span></span>`
    : "";
}
function pickupLines(order) {
  return `<ul class="pickup-lines">${order.lines
    .map(
      (l) =>
        `<li><b>${e(l.qty)} ×</b> <div>${e(l.title)}${l.description ? `<small>${e(l.description)}</small>` : ""}</div></li>`,
    )
    .join("")}</ul>`;
}
function pickupRow(order) {
  const ready = order.status === "ready";
  const action = ready ? "Entregar pedido" : "Marcar listo";
  return `<article class="pickup-row" data-status="${e(order.status)}">
    <div class="pickup-info">
      <h3>Pedido ${seq(order.number)}</h3>
      <span class="status ${order.status === "preparing" ? "warn" : ""}">${e(pickupStatus[order.status])}</span>
      <div>Retiro · <time datetime="${e(order.pickupAt)}">${stamp(order.pickupAt)}</time></div>
    </div>
    ${pickupLines(order)}
    <div class="pickup-actions">
      <div class="row"><b>${money(order.total)}</b>${act("invoice", order.number, "Ver comprobante", "link")}</div>
      ${pending(order) ? act("pickup", order.number, action, "solid") : ""}
    </div>
  </article>`;
}
function pickupList() {
  const list = data.pickups || [];
  const open = list.filter(pending);
  const history = list.filter((p) => !pending(p));
  const expanded = $(".pickup-history")?.open;
  const active = document.activeElement?.closest(".pickup-row button");
  $('#tabs [data-id="Retiros"]').innerHTML = "Retiros" + pickupCount();
  $("#pickup-list").innerHTML =
    (open.map(pickupRow).join("") || '<p class="pickup-empty">No hay pedidos pendientes de retiro.</p>') +
    (history.length
      ? `<details class="pickup-history" ${expanded ? "open" : ""}><summary>Entregados y anulados (${history.length})</summary>${history.map(pickupRow).join("")}</details>`
      : "");
  if (active) {
    const target = all(".pickup-row button").find(
      (b) => b.dataset.id === active.dataset.id && b.dataset.action === active.dataset.action,
    );
    (target?.offsetWidth ? target : $("[data-action=syncPickups]")).focus({ preventScroll: true });
  }
}
function pickups() {
  view.innerHTML =
    heading("Retiros", act("syncPickups", "", "Actualizar", "solid")) +
    '<p id="pickup-note" role="status"></p><div id="pickup-list"></div>';
  pickupList();
}
async function syncPickups(manual = false) {
  const snapshot = data;
  const version = refreshVersion;
  const ready = () =>
    snapshot &&
    data === snapshot &&
    version === refreshVersion &&
    tab === "Retiros" &&
    !document.hidden &&
    !inFlight &&
    !sheet.open &&
    $("#pickup-list");
  if (checkingPickups || !ready()) return;
  checkingPickups = true;
  try {
    const orders = await api("pickups");
    if (!ready()) return;
    const note = $("#pickup-note");
    note.textContent = "";
    if (JSON.stringify(orders) !== JSON.stringify(data.pickups)) {
      data.pickups = orders;
      pickupList();
    }
    if (manual) message("Retiros actualizados");
  } catch (err) {
    if (!ready()) return;
    if (err.status === 401) report(err);
    else $("#pickup-note").textContent = "No se pudo actualizar la lista. Se reintentará en unos segundos.";
  } finally {
    checkingPickups = false;
  }
}
function confirmPickup(id) {
  const order = data.pickups.find((p) => p.number === Number(id));
  if (!order || !pending(order)) return;
  const deliver = order.status === "ready";
  const instructions = deliver
    ? "Pide al cliente el código de seis dígitos que aparece en su pedido."
    : "Comprueba que el pedido esté completo. El cliente podrá ver que está listo para retirar.";
  modal(
    "Pedido " + seq(order.number),
    `<form><p>Retiro · ${stamp(order.pickupAt)}</p>${pickupLines(order)}
      <p>${instructions}</p>
      ${deliver ? field("code", "Código de retiro", "", 'inputmode="numeric" pattern="[0-9]{6}" maxlength="6" required autocomplete="off"') : ""}
      ${submit(deliver ? "Confirmar entrega" : "Confirmar que está listo")}</form>`,
    async ({ code }) => {
      const status = deliver ? "collected" : "ready";
      try {
        await api("pickupState", { number: order.number, status, code });
      } catch (err) {
        if (err.status === 409 || err.status === 404) {
          sheet.close();
          await refresh();
          message("El pedido cambió en otra caja. Revisa la lista actualizada.");
          return;
        }
        if (deliver) $("[name=code]", inside)?.select();
        throw err;
      }
      channel?.postMessage("retiros");
      if (!sheet.open || tab !== "Retiros" || !data) return;
      sheet.close();
      // Solo actualizar tras la confirmación del servidor. Una consulta anterior
      // no debe volver a mostrar el pedido como pendiente.
      data = {
        ...data,
        pickups: data.pickups.map((p) => (p.number === order.number ? { ...p, status } : p)),
      };
      pickupList();
      message(deliver ? "Pedido entregado" : "Pedido listo para retirar");
    },
  );
  if (deliver) {
    const code = $("[name=code]", inside);
    code.focus();
    sheet.addEventListener("close", () => (code.value = ""), { once: true });
  }
}
function bills() {
  view.innerHTML =
    heading("Facturas", act("refresh", "", "Actualizar")) +
    `<p>Abre una factura de prueba para descargarla en PDF o imprimirla.${admin() ? " También puedes anularla indicando el motivo." : ""}</p>` +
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
  prepararFactura();
  const i = await api("invoice&number=" + Number(number));
  modal(
    "Factura N.º " + seq(i.number),
    `<p>Rosinelda · Documento interno de prueba sin validez tributaria</p>
 ${i.issuerRuc ? `<p>RUC ficticio del emisor · ${e(i.issuerRuc)}</p>` : ""}
 <p>${stamp(i.created)} · ${e(i.username)}<br>${e(i.customer)}${i.customerDocument ? "<br>" + e(i.customerDocument) : ""}</p>
 ${rows(
   ["Detalle", "Cant.", "P. unit.", "Importe"],
   i.lines.map(
     (l) =>
       `<tr><td>${e(l.title)}</td><td>${l.qty}</td><td>${money(l.price)}</td><td>${money(l.qty * l.price)}</td></tr>`,
   ),
 )}
 ${i.choices?.length ? `<p>Sabores · ${i.choices.map((f) => f.qty + " × " + e(f.title)).join(", ")}</p>` : ""}
 <p class="row">Subtotal ${i.taxIncluded ? "con" : "sin"} IVA <b>${money(i.subtotal)}</b></p>
 ${i.discount ? `<p class="row">Descuento <b>−${money(i.discount)}</b></p>` : ""}
 <p class="row">Base imponible <b>${money(i.base)}</b></p>
 <p class="row">${i.taxIncluded ? "IVA incluido" : "IVA"} (${i.rate} %) <b>${money(i.tax)}</b></p>
 <p class="row amount">Total · ${i.method}<b>${money(i.total)}</b></p>
 ${i.cash != null ? `<p>Recibido ${money(i.cash)} · Vuelto ${money(i.cash - i.total)}</p>` : ""}
 ${i.method === "Transferencia" ? `<p>Referencia ${e(i.reference)}</p>` : ""}
 ${i.voided ? `<p>Anulado el ${stamp(i.voided)} por ${e(i.voided_by)} · ${e(i.reason)}</p>` : ""}
 ${i.redeemed == null || i.voided ? "" : `<p class="club-aviso">Tarjeta de sellos · +1 sello${i.redeemed ? " · Canje de 10 sellos por una bola extra incluida en el descuento." : ""}</p>`}
 <figure class="club-qr"><img src="${e(i.qr)}" alt="Código QR del comprobante de prueba" width="148" height="148">
   <figcaption>Escanea el resumen de prueba<small>Fecha, número, IVA y total</small></figcaption></figure>
 <details class="consumo"><summary>${i.voided ? "Insumos devueltos al inventario" : "Insumos descontados del inventario"}</summary>
 ${rows(
   ["Insumo", "Cantidad"],
   i.consumption.map((s) => `<tr><td>${e(s.title)}</td><td>${s.quantity} ${e(s.unit)}</td></tr>`),
 )}</details>
 <div class="acciones-factura">
   <button type="button" class="solid factura-pdf" aria-describedby="aviso-pdf">
     <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>
     Descargar factura PDF
   </button>
   ${act("print", "", "Imprimir")}${!i.voided && admin() ? act("void", i.number, "Anular") : ""}
   <small id="aviso-pdf" role="status">Guarda la factura en tu dispositivo para consultarla sin internet.</small>
 </div>`,
  );
  const descargar = $(".factura-pdf", inside);
  const aviso = $("#aviso-pdf", inside);
  descargar.onclick = async () => {
    descargar.disabled = true;
    try {
      await descargarFactura(i);
      aviso.textContent = "Abre el PDF desde las descargas del dispositivo, incluso sin conexión.";
    } catch {
      aviso.textContent = "No se pudo guardar el PDF. Vuelve a intentarlo o elige Imprimir.";
    } finally {
      descargar.disabled = false;
    }
  };
}
function inventory() {
  view.innerHTML =
    heading("Inventario", act("refresh", "", "Actualizar")) +
    sugerenciasDeCompra(data, admin()) +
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
function sectionNames() {
  return [...new Set([...data.products, ...data.flavors].map((p) => p.category))]
    .sort((a, b) => a.localeCompare(b, "es"));
}
function catalog() {
  const names = sectionNames();
  if (!names.includes(section)) section = "";
  view.innerHTML = heading("Catálogo", admin() ? act("product", "", "Nuevo producto", "solid") : "") +
    `<div class="catalog-tools">
      <div class="sections" role="group" aria-label="Secciones del catálogo">
        ${["", ...names].map((s) => `<button data-action="section" data-id="${e(s)}"
          aria-pressed="${s === section}">${e(s || "Todas")}</button>`).join("")}
      </div>
      <div class="catalog-fields">
        <input type="search" id="catalog-search" aria-label="Buscar en el catálogo" placeholder="Buscar producto o sabor" value="${e(catalogSearch)}">
        <select id="catalog-status" aria-label="Estado del producto">
          ${option("all", "Estado · Todos", catalogStatus)}
          ${option("active", "Activos", catalogStatus)}
          ${option("inactive", "Inactivos", catalogStatus)}
        </select>
      </div>
    </div>
    <p id="matches" role="status"></p>
    <div id="product-results"></div>`;
  $("#catalog-search").oninput = (ev) => { catalogSearch = ev.target.value; catalogResults(); };
  $("#catalog-status").onchange = (ev) => { catalogStatus = ev.target.value; catalogResults(); };
  catalogResults();
}
function catalogResults() {
  const matches = (p) => (!section || section === p.category) &&
    (catalogStatus === "all" || !!p.active === (catalogStatus === "active")) &&
    norm(p.title + " " + p.category).includes(norm(catalogSearch));
  const items = data.products.filter(matches);
  const flavors = data.flavors.filter(matches);
  $("#matches").textContent = (section || "Todas las secciones") + " · " +
    items.length + (items.length === 1 ? " producto" : " productos") +
    (flavors.length ? " · " + flavors.length + (flavors.length === 1 ? " sabor" : " sabores") : "");
  const flavorList = flavors.length || (admin() && !section && !catalogSearch && catalogStatus === "all") ?
    `<section class="flavor-list">
      <div class="row"><h3>Sabores del helado</h3>${admin() ? act("flavor", "", "Nuevo sabor") : ""}</div>
      <div class="flavor-choices">${flavors.map((f) => {
        const name = `${img(f)}<span><b>${flavorDot(f.color)}${e(f.title)}</b>
          <small>${e(f.category)} · ${f.active ? "Activo" : "Inactivo"}</small>
          <strong>${money(f.price)} por bola</strong></span>`;
        return admin() ? act("flavor", f.id, name, "ficha-sabor") : `<div class="ficha-sabor">${name}</div>`;
      }).join("")}</div>
      <p>La bola base cuesta ${money(product("sabor").price)} con IVA. Los sabores con un precio mayor suman la diferencia por cada bola elegida.</p>
    </section>` : "";
  const actions = (p) => admin() ? `<div class="product-actions">${act("product", p.id, "Editar")}
    ${act("toggleProduct", p.id, p.active ? "Retirar" : "Reactivar", "link")}</div>` : "";
  const products = items.length ? rows(
      ["Producto", "Categoría", "Precio con IVA", "Porciones", "Visibilidad", ""],
      items.map(
        (p) =>
          `<tr><td><div class="mini">${img(p)}${e(p.title)}</div></td><td>${e(p.category)}</td><td>${p.percent ? `<del>${money(p.regularPrice)}</del> ` : ""}${money(p.price)} ${offerBadge(p)}</td><td>${available(p)}</td><td>${p.active ? status(p.public ? "Público" : "Solo caja") : status("Inactivo", false)}</td><td>${actions(p)}</td></tr>`,
      ),
    ) : "";
  $("#product-results").innerHTML = (section ? flavorList + products : products + flavorList) ||
    '<p>No hay coincidencias. Prueba otra sección o cambia los filtros.</p>' + act("section", "", "Ver todo");
}
function toggleProduct(id) {
  const p = product(id);
  const active = !p.active;
  modal(active ? "Reactivar producto" : "Retirar producto",
    `<form><h3>${e(p.title)}</h3><p>${active
      ? (p.public ? "Volverá a aparecer en la carta y en caja." : "Volverá a estar disponible solo en caja.")
      : "Dejará de aparecer en la carta y en caja. Se conservan la receta y las ventas anteriores. Puedes reactivarlo desde Inactivos."}</p>
      ${submit(active ? "Confirmar reactivación" : "Confirmar retiro")}
      <button type="button" class="link" data-action="cancel">Cancelar</button></form>`,
    () => save("productState", { id, active }, active ? "Producto reactivado" : "Producto retirado · Puedes reactivarlo en Inactivos"));
}
function fotosDeCarta() {
  const photos = new Map(
    data.products.flatMap((item) =>
      [item.image, ...item.photos].map((file) => [file, file.replace(".webp", "").replaceAll("-", " ")]),
    ),
  );
  for (const file of data.uploads) if (file.endsWith(".webp"))
    photos.set(file, "Foto subida · " + file.slice(7, 13));
  return photos;
}
function editFlavor(id) {
  const base = product("sabor");
  const photos = fotosDeCarta();
  const flavor = data.flavors.find((f) => f.id === id) || { active: true, color: "crema" };
  modal(
    id ? "Editar sabor" : "Nuevo sabor",
    `<form>
      ${field("title", "Nombre del sabor", flavor.title, "required maxlength=30")}
      <div class="pair">
        ${field("category", "Categoría", flavor.ownCategory ?? "", `maxlength="28" placeholder="${e(base.category)}"`)}
        ${field("price", "Precio por bola con IVA ($)", ((flavor.price ?? base.price) / 100).toFixed(2),
          `type="number" inputmode="decimal" step=".01" min="${base.price / 100}" max="1000" required`)}
      </div>
      <p class="nota-sabor" aria-live="polite"></p>
      <div class="foto-sabor"><img alt="" width="68" height="68">
        <label>Foto del sabor<select name="image">
          ${option("", "Usar foto de la bola base", flavor.ownImage ?? "")}
          ${[...photos].map(([file, label]) => option(file, label, flavor.ownImage)).join("")}
        </select></label>
      </div>
      <label>Tono en el creador
        <select name="color">${Object.entries(flavorColors).map(([key, [name]]) => option(key, name, flavor.color)).join("")}</select>
      </label>
      ${check("active", "Disponible en el creador y en caja", flavor.active)}
      <p>Deja la categoría vacía para usar «${e(base.category)}». Desactivar conserva el historial de ventas.</p>
      ${submit()}</form>`,
    (fields) => save("flavor", {
      id, title: fields.title, color: fields.color, active: !!fields.active,
      category: fields.category.trim() || null, image: fields.image || null,
      price: cents(fields.price), basePrice: base.price,
    }),
  );
  const price = $("[name=price]", inside);
  const image = $("[name=image]", inside);
  price.oninput = () => {
    const delta = cents(price.value) - base.price;
    $(".nota-sabor", inside).textContent = `Base de ${money(base.price)} con IVA. ` +
      (delta > 0 && price.validity.valid
        ? `Se sumarán ${money(delta)} por bola. Si cambia la base, se conserva este extra.`
        : "Usa el precio base o uno superior.");
  };
  image.onchange = () => { $(".foto-sabor img", inside).src = asset(data.media, image.value || base.image); };
  price.oninput();
  image.onchange();
}
function editProduct(id) {
  const p = product(id) || {
    title: "",
    category: section,
    description: "",
    price: 0,
    active: 1,
    public: 1,
  };
  const photos = fotosDeCarta();
  modal(
    id ? "Editar producto" : "Nuevo producto",
    `<form>
 ${field("title", "Nombre", p.title, "required maxlength=48")}
 <div class="pair"><label>Sección<select name="category" required>
   ${option("", "Elige la sección", p.category)}
   ${sectionNames().map((c) => option(c, c, p.category)).join("")}
   <option value="__new_section__" data-new>+ Crear sección</option></select></label>
 ${field("price", "Precio regular con IVA ($)", ((p.regularPrice ?? p.price) / 100).toFixed(2), "type=number min=.01 step=.01 required max=1000")}</div>
 <div id="new-section" hidden>${field("newCategory", "Nombre de la nueva sección", "", "maxlength=28 disabled required")}</div>
 ${p.percent ? '<p class="precio-oferta" aria-live="polite"></p>' : ""}
 ${field("description", "Descripción", p.description, "required maxlength=180")}
 ${mediaEditor(data, p, photos, option)}
 <div class="pair">${check("active", "Activo", p.active)}${check("public", "En el sitio público", p.public)}</div>
 <h3>Receta por porción</h3><p>${id === "cono" ? "Incluye un envase de cono y exactamente una bola de helado." :
   id === "sabor" ? "Esta presentación lleva exactamente una bola de helado." : "Indica las cantidades de los insumos que usa."}</p>
 <div class="pair recipe">${data.supplies.map((s) => field("qty-" + s.id, e(s.title) + " (" + s.unit + ")", data.recipes.find((r) => r.product === id && r.supply === s.id)?.qty || "", "type=number min=0 max=100000 placeholder=0")).join("")}</div>
 ${submit()}</form>`,
    async (fields) => {
      const recipe = data.supplies
        .map((s) => ({ id: s.id, qty: Number(fields["qty-" + s.id]) }))
        .filter((r) => r.qty > 0);
      if (!recipe.length) throw Error("Agrega al menos un insumo a la receta.");
      const media = await uploadMedia(inside, fields);
      await save("product", {
        id,
        title: fields.title,
        category: fields.newCategory ?? fields.category,
        description: fields.description,
        price: cents(fields.price),
        ...media,
        active: !!fields.active,
        public: !!fields.public,
        recipe,
      });
    },
  );
  bindMedia(inside, sheet, data.media);
  $("[name=category]", inside).onchange = (ev) => {
    const create = ev.target.selectedOptions[0].hasAttribute("data-new");
    $("#new-section", inside).hidden = !create;
    const input = $("[name=newCategory]", inside);
    input.disabled = !create;
    if (create) input.focus();
  };
  if (p.percent) {
    const price = $("[name=price]", inside);
    price.oninput = () => {
      $(".precio-oferta", inside).textContent = price.validity.valid
        ? `Con la oferta del ${p.percent} % se cobrará ${money(precioConDescuento(cents(price.value), p.percent))}.`
        : "";
    };
    price.oninput();
  }
}
function promotions() {
  view.innerHTML =
    heading("Promociones", admin() ? act("promo", "", "Nueva promoción", "solid") : "") +
    rows(
      ["Título", "Producto", "Descuento", "Estado", ""],
      data.promos.map(
        (p) =>
          `<tr><td>${e(p.title)}</td><td>${e(product(p.product)?.title)}</td><td>${offerBadge(p) || "Sin descuento"}</td><td>${p.active && product(p.product)?.active && product(p.product)?.public ? status("Visible") : status("Oculta", false)}</td><td>${admin() ? act("promo", p.id, "Editar") : ""}</td></tr>`,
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
   .filter((r) => r.public || r.id === p.product)
   .map((r) => option(r.id, r.title, p.product))
   .join("")}</select></label>
 ${field("percent", "Descuento por unidad (%)", p.percent ?? 0, "type=number min=0 max=99 step=1 required")}
 <p class="precio-oferta" aria-live="polite"></p>
 ${check("active", "Activa", p.active)}
 ${submit()}</form>`,
    (f) => save("promo", { ...f, id: Number(id), percent: Number(f.percent), active: !!f.active }),
  );
  const percent = $("[name=percent]", inside);
  const selection = $("[name=product]", inside);
  const preview = () => {
    const item = product(selection.value);
    const price = item?.regularPrice ?? item?.price;
    $(".precio-oferta", inside).textContent =
      item && percent.validity.valid && percent.valueAsNumber
        ? `Precio con oferta e IVA incluido · ${money(precioConDescuento(price, percent.valueAsNumber))} en lugar de ${money(price)}.`
        : "Usa 0 para publicar un anuncio sin cambiar el precio.";
  };
  percent.oninput = selection.onchange = preview;
  preview();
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
        search = "";
        pos();
        break;
      case "section":
        section = id;
        catalogSearch = "";
        catalogStatus = "all";
        catalog();
        $('.sections [aria-pressed="true"]').focus({ preventScroll: true });
        break;
      case "toggleProduct":
        toggleProduct(id);
        break;
      case "cancel":
        sheet.close();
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
      case "syncPickups":
        await syncPickups(true);
        break;
      case "pickup":
        confirmPickup(id);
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
      case "flavor":
        editFlavor(id);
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
          `<form><p>La tasa cambia el desglose de las próximas ventas. Los precios finales y los comprobantes anteriores se mantienen.</p>${field("vat", "IVA incluido (%)", data.vat, "required type=number min=0 max=100")}${submit()}</form>`,
          (f) => save("vat", { vat: Number(f.vat) }),
        );
        break;
      case "stock": {
        const s = supply(id);
        const cantidad = b.hasAttribute("data-sugerir") ? data.restock.find((r) => r.id === id)?.qty : 0;
        modal(
          s.title,
          `<form><p>Stock actual · ${s.stock} ${s.unit}</p>${field("qty", "Ingreso (" + s.unit + ")", cantidad ?? 0, "required type=number min=0")}${field("minimum", "Stock mínimo", s.minimum, "required type=number min=0")}${submit()}</form>`,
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
    if (!data || document.hidden || sheet.open || inFlight) return;
    if (tab === "Retiros") syncPickups();
    else if (evento === "retiros") return;
    else if (tab === "Caja") syncRegister(evento === "inventario");
    else refresh().catch(report);
  };
document.addEventListener("visibilitychange", () => {
  watchChanges();
  if (document.visibilityState !== "visible" || !data || inFlight) return;
  if (sheet.open) {
    api("session")
      .then(({ loggedIn }) => {
        if (!loggedIn) login();
      })
      .catch(report);
  } else if (tab === "Caja") syncRegister(true);
  else if (tab === "Retiros") syncPickups();
  else refresh().catch(report);
});
for (const event of ["online", "focus"]) addEventListener(event, () => syncRegister());
sheet.addEventListener("close", () => syncRegister());
addEventListener("pageshow", (ev) => {
  if (ev.persisted) location.reload();
});
api("session")
  .then(({ loggedIn }) => (loggedIn ? refresh() : login()))
  .catch((err) => {
    login();
    if (err.status !== 401) report(err);
  });
