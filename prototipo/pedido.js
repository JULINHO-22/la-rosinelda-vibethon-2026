import { $, all, api, money, esc } from "./shared.js";

const bolsa =
  '<svg class="icon" aria-hidden="true"><use href="#bolsa"/></svg>';
const estados = {
  preparing: "En preparación",
  ready: "Listo para retirar",
  collected: "Entregado",
  voided: "Anulado",
};
const clave = "rosinelda.retiros.v1";
const hora = (fecha) =>
  new Date(fecha).toLocaleTimeString("es-EC", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "America/Guayaquil",
  });
const numero = (n) => String(n).padStart(6, "0");
const nuevoTicket = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) => v.toString(16).padStart(2, "0")).join("");
function leer() {
  try {
    const ids = JSON.parse(localStorage.getItem(clave));
    if (Array.isArray(ids)) return ids.filter((x) => typeof x === "string" && /^[0-9a-f]{64}$/.test(x));
  } catch {}
  return [];
}
const lineas = (items) =>
  items
    .map(
      (p) => `<div class="pedido-linea">
   <span>${p.qty} ×</span><div>${esc(p.title)}${p.description ? `<small>${esc(p.description)}</small>` : ""}</div>
   <strong>${money(p.qty * p.price)}</strong></div>`,
    )
    .join("");
const totalHtml = (total) =>
  `<div class="pedido-total"><span>Total <small>IVA incluido</small></span><strong>${money(total)}</strong></div>`;

export function iniciarPedidos(lista, contact) {
  let ids = leer(),
    vista = 0,
    consulta,
    enviando = false,
    almacenado = true;
  const modal = document.createElement("dialog");
  modal.id = "pedido";
  modal.setAttribute("aria-labelledby", "pedido-titulo");
  modal.innerHTML = `<div class="pedido-superior"><span>${bolsa} Retiro en el local</span>
    <button class="pedido-cerrar circle" type="button" aria-label="Cerrar pedido"><svg class="icon" aria-hidden="true"><use href="#x"/></svg></button></div>
    <div class="pedido-contenido"></div>`;
  document.body.append(modal);
  const contenido = $(".pedido-contenido", modal);
  const historial = document.createElement("button");
  historial.className = "mis-pedidos";
  historial.type = "button";
  historial.setAttribute("aria-haspopup", "dialog");
  historial.innerHTML =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2"/></svg> Mis pedidos <svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>';
  $(".lista-cabecera", lista).after(historial);
  historial.hidden = !ids.length;
  function recordar(actuales) {
    ids = actuales;
    historial.hidden = !ids.length;
    try {
      localStorage.setItem(clave, JSON.stringify(ids));
      almacenado = true;
    } catch {
      almacenado = false;
    }
  }
  window.addEventListener("storage", (evento) => {
    if (evento.key === clave) {
      ids = leer();
      historial.hidden = !ids.length;
    }
  });
  const canal = "BroadcastChannel" in window ? new BroadcastChannel("rosinelda") : null;
  function parar() {
    clearInterval(consulta);
    consulta = null;
    vista++;
  }
  function pantalla(titulo, html) {
    parar();
    contenido.innerHTML = `<h2 id="pedido-titulo" tabindex="-1">${titulo}</h2>` + html;
    if (!modal.open) modal.showModal();
    contenido.scrollTop = 0;
    $("#pedido-titulo", modal).focus({ preventScroll: true });
    return vista;
  }
  $(".pedido-cerrar", modal).onclick = () => {
    if (!enviando) modal.close();
  };
  modal.addEventListener("cancel", (e) => {
    if (enviando) e.preventDefault();
  });
  modal.addEventListener("close", parar);
  const ubicacion = esc(contact?.address || "Rosinelda, Ibarra");
  function detalle(ticket, r) {
    const actual = pantalla(
      "Pedido #" + numero(r.number),
      `
      <div class="pedido-estado" role="status"></div>
      <div class="pedido-boleto">
        <div class="pedido-codigo"><span>Código de retiro</span><strong></strong><small>Muéstralo al equipo para recibir tu pedido.</small></div>
        <div class="pedido-lugar"><b>Retiro · ${hora(r.pickupAt)} h</b><span>${ubicacion}</span></div>
      </div>
      <div class="pedido-detalle">${lineas(r.lines)}</div>${totalHtml(r.total)}
      <p class="pedido-nota">Pago simulado. Este pedido de prueba no llegará a la heladería.</p>
      <p class="pedido-nota">${almacenado ? "Para consultar el estado en este navegador, abre «Mi pedido» y luego «Mis pedidos»." : "El navegador bloqueó el almacenamiento. Conserva el código antes de salir."}</p>
      <div class="pedido-acciones"><button class="pedido-volver">Mis pedidos</button><button class="pedido-actualizar">Actualizar estado</button></div>`,
    );
    const boton = $(".pedido-actualizar", modal);
    const etiqueta = $(".pedido-estado", modal);
    $(".pedido-volver", modal).onclick = historia;
    function estado(order) {
      etiqueta.textContent = estados[order.status];
      etiqueta.dataset.estado = order.status;
      $(".pedido-codigo", modal).hidden = !order.code;
      $(".pedido-codigo strong", modal).textContent = order.code || "";
      if (!order.code) {
        clearInterval(consulta);
        boton.hidden = true;
      }
    }
    async function refrescar() {
      if (document.hidden || boton.disabled || !modal.open || vista !== actual) return;
      boton.disabled = true;
      try {
        const info = await api("pickupStatus", { ticket });
        if (vista === actual) estado(info);
      } catch {
        if (vista === actual) etiqueta.textContent = "Sin actualización. Inténtalo de nuevo.";
      } finally {
        boton.disabled = false;
      }
    }
    boton.onclick = refrescar;
    if (r.code) consulta = setInterval(refrescar, 6500);
    estado(r);
  }
  async function historia() {
    const actual = pantalla(
      "Mis pedidos",
      `<p class="pedido-nota">Pedidos simulados en este navegador.</p>
      <div class="pedido-historial" aria-live="polite">Consultando…</div>`,
    );
    const zona = $(".pedido-historial", modal);
    const resultados = await Promise.allSettled(ids.map((ticket) => api("pickupStatus", { ticket })));
    if (actual !== vista) return;
    zona.replaceChildren();
    resultados.forEach((res, i) => {
      const b = document.createElement("button");
      if (res.status === "fulfilled") {
        const r = res.value;
        b.innerHTML = `<span>#${numero(r.number)} · ${hora(r.pickupAt)} h<small>${estados[r.status]}</small></span><strong>${money(r.total)}</strong>`;
        const ticket = ids[i];
        b.onclick = () => detalle(ticket, r);
      } else {
        b.textContent = "No se pudo consultar · Reintentar";
        b.onclick = historia;
      }
      zona.append(b);
    });
  }
  historial.onclick = historia;
  function abrir(lineItems) {
    const total = lineItems.reduce((v, p) => v + p.qty * p.price, 0);
    const lines = lineItems.map(({ title, description, ...item }) => item);
    pantalla(
      "Tu pedido",
      `<div class="pedido-detalle">${lineas(lineItems)}</div>
      ${totalHtml(total)}
      <form>
        <fieldset><legend>¿Cuándo pasas a retirar?</legend>
        <div class="pedido-horas">${[15, 30, 60]
          .map(
            (m, i) => `<label><input type="radio" name="minutes" value="${m}" ${!i ? "checked" : ""}>
        <span>En ${m} min<small>${hora(Date.now() + m * 60000)} h</small></span></label>`,
          )
          .join("")}</div>
        </fieldset>
        <p class="pedido-direccion">${ubicacion} · Ibarra</p>
        <fieldset><legend>Pago de demostración</legend>
        <div class="pedido-pagos">
          <label><input type="radio" name="card" value="prueba-ok" checked><span>Tarjeta A <small>Aprueba el pago</small></span></label>
          <label><input type="radio" name="card" value="prueba-no"><span>Tarjeta B <small>Rechaza el pago</small></span></label>
        </div></fieldset>
        <p class="pedido-nota">Simulación del reto. Sin cobros, datos personales ni encargos reales.</p>
        <p class="pedido-alerta" role="alert"></p>
        <button class="pedido-pagar pill" type="submit">Simular pago · ${money(total)}</button>
        <button type="button" class="pedido-editar">Volver</button>
      </form>`,
    );
    const form = $("form", modal),
      alerta = $(".pedido-alerta", form);
    const boton = $(".pedido-pagar", modal);
    const cerrar = $(".pedido-cerrar", modal);
    $(".pedido-editar", form).onclick = () => modal.close();
    let intento;
    form.onchange = () => {
      alerta.textContent = "";
    };
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (enviando) return;
      const card = form.elements.card.value,
        minutes = Number(form.elements.minutes.value);
      if (!intento || intento.card !== card || intento.minutes !== minutes)
        intento = { ticket: nuevoTicket(), lines, minutes, card, total };
      const { ticket } = intento;
      const normal = boton.textContent;
      enviando = true;
      cerrar.disabled = true;
      for (const node of all("input,button", form)) node.disabled = true;
      boton.textContent = "Procesando…";
      alerta.textContent = "";
      try {
        const r = await api("preorder", intento);
        if (r.status === "rejected") {
          intento = null;
          alerta.textContent =
            "Pago de prueba rechazado. Tu selección sigue aquí. Prueba con la tarjeta A.";
          return;
        }
        recordar([ticket, ...ids.filter((t) => t !== ticket)].slice(0, 10));
        canal?.postMessage("inventario");
        canal?.postMessage("retiros");
        detalle(ticket, r);
      } catch (error) {
        if (!error.status || error.status >= 500) {
          // Si la respuesta se perdió, repetir el mismo identificador no crea otra venta.
          alerta.textContent = "No recibimos la confirmación. Reintenta el mismo pago para verificarlo.";
        } else {
          intento = null;
          alerta.textContent = error.message;
        }
      } finally {
        enviando = false;
        cerrar.disabled = false;
        for (const node of all("input,button", form)) node.disabled = false;
        boton.textContent = normal;
        if (alerta.textContent) alerta.scrollIntoView({ block: "nearest" });
      }
    };
  }
  return { abrir };
}
