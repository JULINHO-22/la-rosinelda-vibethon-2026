import { $, all, api, money, esc } from "./shared.js";
import { tarjetaSellos } from "./club.js";
import { disponibilidad, editorUnidades } from "./unidades.js";
import { descargarFactura, prepararFactura } from "./factura.js";

const bolsa = '<svg class="icon" aria-hidden="true"><use href="#bolsa"/></svg>';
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
const fecha = (d) => new Date(d).toLocaleDateString("es-EC", {
  timeZone: "America/Guayaquil", day: "numeric", month: "short",
});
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

export function iniciarPedidos(lista, contact, alCerrar) {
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
  const atajos = document.createElement("div");
  atajos.className = "club-atajos";
  const sellos = document.createElement("button");
  sellos.type = "button";
  sellos.className = "club-acceso";
  sellos.setAttribute("aria-haspopup", "dialog");
  sellos.innerHTML =
    '<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M2 9h20M6 14h3m4 0h4"/></svg> Mis sellos';
  sellos.onclick = () => {
    pantalla(
      "Mi tarjeta de sellos",
      '<div class="club"></div><p class="pedido-nota">Programa de demostración. Los sellos solo valen en este simulador.</p>',
      "Club Rosinelda",
    );
    tarjetaSellos($(".club", contenido), "cartera");
  };
  atajos.append(sellos, historial);
  $(".lista-cabecera", lista).after(atajos);
  historial.hidden = !ids.length;
  // Copias de esta pestaña. No escribir facturas ni códigos de retiro en el almacenamiento.
  const copias = new Map();
  function actualizarHistorial(actuales) {
    ids = actuales;
    historial.hidden = !ids.length;
    for (const ticket of copias.keys()) if (!ids.includes(ticket)) copias.delete(ticket);
  }
  function conservarFactura(ticket, pedido) {
    const { number, pickupAt, lines, total, status, invoice } = pedido;
    const previa = copias.get(ticket);
    if (previa && (previa.number !== number || Boolean(previa.invoice.voided) !== (status === "voided")))
      copias.delete(ticket);
    if (invoice && invoice.number === number && Boolean(invoice.voided) === (status === "voided"))
      copias.set(ticket, { number, pickupAt, lines, total, invoice });
  }
  function recordar(actuales) {
    actualizarHistorial(actuales);
    try {
      localStorage.setItem(clave, JSON.stringify(ids));
      almacenado = true;
    } catch {
      almacenado = false;
    }
  }
  window.addEventListener("storage", (evento) => {
    if (evento.key === clave || evento.key === null) actualizarHistorial(leer());
  });
  const canal = "BroadcastChannel" in window ? new BroadcastChannel("rosinelda") : null;
  function parar() {
    clearInterval(consulta);
    consulta = null;
    vista++;
  }
  function pantalla(titulo, html, seccion = "Retiro en el local") {
    parar();
    $(".pedido-superior span", modal).innerHTML = bolsa + " " + esc(seccion);
    $(".pedido-cerrar", modal).setAttribute("aria-label", "Cerrar " + seccion.toLowerCase());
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
  modal.addEventListener("close", () => {
    parar();
    if (lista.open) alCerrar();
  });
  const ubicacion = esc([contact?.address, contact?.locality].filter(Boolean).join(" · ") || "Local de retiro");
  function detalle(ticket, r, sello = false) {
    const actual = pantalla(
      "Pedido #" + numero(r.number),
      `
      <div class="pedido-estado" role="status"></div>
      <div class="pedido-boleto">
        <div class="pedido-codigo"><span>Código de retiro</span><strong></strong><small>Muéstralo al equipo para recibir tu pedido.</small></div>
        <div class="pedido-lugar"><b>Retiro · ${fecha(r.pickupAt)} · ${hora(r.pickupAt)} h</b><span>${ubicacion}</span></div>
      </div>
      <div class="pedido-detalle">${lineas(r.lines)}</div>${totalHtml(r.total)}
      <div class="pedido-documento">
        <button type="button" class="pedido-factura" aria-describedby="factura-ayuda">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></svg>
          Descargar factura PDF
        </button>
        <small id="factura-ayuda" role="status"></small>
      </div>
      ${sello && r.status !== "voided" ? '<p class="club-aviso">+1 sello · Consulta tu tarjeta en «Mi pedido» → «Mis sellos».</p>' : ""}
      <p class="pedido-nota">Pago simulado. Este pedido de prueba no llegará a la heladería.</p>
      <p class="pedido-nota">${almacenado ? "Para consultar el estado en este navegador, abre «Mi pedido» y luego «Mis pedidos»." : "El navegador bloqueó el almacenamiento. Conserva el código antes de salir."}</p>
      <div class="pedido-consulta">
        <p class="pedido-nota">Esta pantalla se actualiza sola cuando el equipo cambia el estado.</p>
        <span role="status" class="pedido-respuesta"></span>
      </div>
      <div class="pedido-acciones"><button class="pedido-volver">Mis pedidos</button><button class="pedido-actualizar">Consultar estado</button></div>`,
    );
    const boton = $(".pedido-actualizar", modal);
    const etiqueta = $(".pedido-estado", modal);
    const respuesta = $(".pedido-respuesta", modal);
    const descargar = $(".pedido-factura", modal);
    const ayuda = $("#factura-ayuda", modal);
    const indicacion = "Guarda el PDF en tu dispositivo para abrirlo sin internet.";
    $(".pedido-volver", modal).onclick = historia;
    descargar.onclick = async () => {
      if (!copias.has(ticket)) await refrescar(true);
      const factura = copias.get(ticket)?.invoice;
      if (!factura || vista !== actual) return;
      descargar.disabled = true;
      try {
        await descargarFactura(factura);
        ayuda.textContent = "Abre el PDF desde las descargas de tu dispositivo, incluso sin internet.";
      } catch {
        ayuda.textContent = "No se pudo descargar. Permite las descargas e inténtalo de nuevo.";
      } finally {
        descargar.disabled = false;
      }
    };
    function estado(order) {
      // Al consultar sin red se ofrece solo el documento, nunca un estado de retiro obsoleto.
      if (order.status) conservarFactura(ticket, order);
      etiqueta.textContent = estados[order.status] || "Copia de la factura · Estado sin consultar";
      etiqueta.dataset.estado = order.status || "copia";
      if (copias.has(ticket) && (!ayuda.textContent || order.invoice)) {
        ayuda.textContent = indicacion;
        descargar.disabled = false;
      }
      if (order.status === "voided") $(".club-aviso", modal)?.remove();
      $(".pedido-codigo", modal).hidden = !order.code;
      $(".pedido-codigo strong", modal).textContent = order.code || "";
      const finalizado = ["voided", "collected"].includes(order.status);
      boton.hidden = $(".pedido-consulta", modal).hidden = finalizado;
      if (finalizado) {
        clearInterval(consulta);
        consulta = null;
      } else if (!consulta) {
        consulta = setInterval(refrescar, 6500);
      }
    }
    async function refrescar(manual = false) {
      if (document.hidden || boton.disabled || !modal.open || vista !== actual) return;
      if (!navigator.onLine && copias.has(ticket)) {
        respuesta.textContent = "Sin conexión. Puedes descargar la factura guardada en esta pestaña.";
        if (estados[etiqueta.dataset.estado])
          etiqueta.textContent = "Último estado · " + estados[etiqueta.dataset.estado];
        return;
      }
      boton.disabled = true;
      if (manual) respuesta.textContent = "Consultando al local…";
      const solicitarFactura = !copias.has(ticket);
      if (solicitarFactura) {
        descargar.disabled = true;
        ayuda.textContent = "Preparando la factura…";
      }
      try {
        const info = await api("pickupStatus", solicitarFactura ? { ticket, includeInvoice: true } : { ticket });
        if (vista === actual) {
          estado(info);
          respuesta.textContent = "Última consulta a las " + hora(Date.now()) + " h · " + estados[info.status];
        }
      } catch (error) {
        if (vista !== actual) return;
        if (error.status === 404) copias.delete(ticket);
        respuesta.textContent = "No pudimos consultar el estado. Volveremos a intentarlo.";
        if (estados[etiqueta.dataset.estado])
          etiqueta.textContent = "Último estado · " + estados[etiqueta.dataset.estado];
      } finally {
        boton.disabled = false;
      }
      if (vista !== actual || copias.has(ticket)) return;
      // Una anulación invalida la copia en cuanto la detectamos. Pedir su versión anulada.
      if (!solicitarFactura && etiqueta.dataset.estado === "voided") return refrescar();
      descargar.disabled = false;
      ayuda.textContent = "Conéctate a internet y pulsa de nuevo para obtener la factura.";
    }
    boton.onclick = () => refrescar(true);
    estado(r);
    if (!copias.has(ticket)) refrescar();
  }
  async function historia() {
    prepararFactura();
    const actual = pantalla(
      "Mis pedidos",
      `<p class="pedido-nota">Elige un pedido de prueba para ver su detalle y consultar el estado del retiro.</p>
      <div class="pedido-historial" aria-live="polite">Consultando…</div>`,
    );
    const zona = $(".pedido-historial", modal);
    const tickets = ids.slice();
    const resultados = navigator.onLine
      ? await Promise.allSettled(tickets.map((ticket) => api("pickupStatus", { ticket })))
      : tickets.map(() => ({ status: "rejected" }));
    if (actual !== vista) return;
    zona.replaceChildren();
    resultados.forEach((res, i) => {
      const b = document.createElement("button");
      const ticket = tickets[i];
      if (res.status === "fulfilled") conservarFactura(ticket, res.value);
      else if (res.reason?.status === 404) copias.delete(ticket);
      const r = res.status === "fulfilled" ? res.value : copias.get(ticket);
      if (r) {
        b.innerHTML = `<span>#${numero(r.number)}<small>${fecha(r.pickupAt)} · ${hora(r.pickupAt)} h</small>
          <span class="pedido-fase">${estados[r.status] || "Ver copia de la factura"}</span></span><strong>${money(r.total)}</strong>
          <svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>`;
        b.onclick = () => detalle(ticket, r);
      } else {
        b.textContent = "No se pudo consultar · Reintentar";
        b.onclick = historia;
      }
      zona.append(b);
    });
  }
  historial.onclick = historia;
  function abrir(lineItems, alEditar, alConfirmar) {
    prepararFactura();
    const lines = lineItems.map(({ title, description, ...item }) => item);
    const ahora = Date.now();
    const retiro = (minutos) => {
      const cuando = ahora + minutos * 60000;
      return hora(cuando) + " h" + (fecha(cuando) === fecha(ahora) ? "" : "<br>mañana");
    };
    let total;
    pantalla(
      "Tu pedido",
      `<form>
        <div class="pedido-productos">${lineItems.map((p) => `
          <div class="pedido-producto">
            <div><b>${esc(p.title)}</b><strong></strong></div>
            ${p.description ? `<small>${esc(p.description)}</small>` : ""}
            ${p.id === "paletas" ? "<small>Consulta los sabores de paletas en el local.</small>" : ""}
            <div class="pedido-cantidad"><small>${money(p.price)} c/u</small></div>
          </div>`).join("")}</div>
        ${totalHtml(0)}
        <fieldset><legend>¿Cuándo pasas a retirar?</legend>
        <div class="pedido-horas">${[15, 30, 60]
          .map(
            (m, i) => `<label><input type="radio" name="minutes" value="${m}" ${!i ? "checked" : ""}>
        <span>En ${m} min<small>${retiro(m)}</small></span></label>`,
          )
          .join("")}</div>
        </fieldset>
        <p class="pedido-direccion">${ubicacion}</p>
        <fieldset><legend>Pago de prueba</legend>
        <div class="pedido-pagos">
          <label><input type="radio" name="card" value="prueba-ok" checked><span>Tarjeta A <small>Simula aprobación</small></span></label>
          <label><input type="radio" name="card" value="prueba-no"><span>Tarjeta B <small>Simula rechazo</small></span></label>
        </div></fieldset>
        <div class="club"></div>
        <p class="pedido-nota">Es una simulación. No se hará ningún cobro ni se enviará el pedido al local.</p>
        <p class="pedido-alerta" role="alert"></p>
        <button class="pedido-pagar pill" type="submit" disabled>Simular pago</button>
        <button type="button" class="pedido-editar">${alEditar ? "Volver a mi pedido" : "Volver al producto"}</button>
      </form>`,
    );
    const form = $("form", modal),
      alerta = $(".pedido-alerta", form);
    const boton = $(".pedido-pagar", modal);
    const tarjeta = tarjetaSellos($(".club", form), "web");
    const cerrar = $(".pedido-cerrar", modal);
    $(".pedido-editar", form).onclick = () => modal.close();
    let intento, canje = false;
    const productos = all(".pedido-producto", form);
    const filas = lines.map((linea, indice) => {
      const editor = editorUnidades(lineItems[indice].title, linea.qty, (n) => {
        if (n) alEditar?.(indice, n);
        recalcular();
      });
      $(".pedido-cantidad", productos[indice]).prepend(editor.raiz);
      return { linea, editor };
    });
    const verificar = disponibilidad(boton, $(".pedido-total", form), (valores) => {
      filas.forEach(({ editor }, i) => {
        editor.fijar(valores[i]);
        alEditar?.(i, valores[i]);
      });
      recalcular();
    });
    function recalcular() {
      intento = null;
      alerta.textContent = "";
      total = 0;
      filas.forEach(({ linea, editor }, i) => {
        linea.qty = editor.valor();
        const subtotal = linea.qty * linea.price;
        $("strong", productos[i]).textContent = linea.qty ? money(subtotal) : "—";
        total += subtotal;
      });
      const valido = lines.every((linea) => linea.qty);
      $(".pedido-total strong", form).textContent = valido ? money(total) : "—";
      boton.textContent = valido ? "Simular pago · " + money(total) : "Simular pago";
      canje = Boolean($(".club-canje input", form)?.checked);
      verificar(filas, canje);
    }
    recalcular();
    form.onchange = (event) => {
      alerta.textContent = "";
      if (event.target.matches(".club-canje input")) recalcular();
    };
    $(".club", form).addEventListener("click", (e) => {
      if (canje && e.target.closest(".club-retirar") && !$(".club-canje input", form)) recalcular();
    });
    form.onsubmit = async (event) => {
      event.preventDefault();
      if (enviando || boton.disabled) return;
      const card = form.elements.card.value,
        minutes = Number(form.elements.minutes.value);
      let sellos;
      try {
        sellos = tarjeta();
      } catch (error) {
        alerta.textContent = error.message;
        return;
      }
      if (
        !intento ||
        intento.card !== card ||
        intento.minutes !== minutes ||
        intento.club !== sellos.club ||
        intento.redeem !== sellos.redeem
      )
        intento = { ticket: nuevoTicket(), lines, minutes, card, total, ...sellos };
      const { ticket } = intento;
      const normal = boton.textContent;
      let revisarStock = false;
      enviando = true;
      cerrar.disabled = true;
      const activos = all("input:enabled,button:enabled", form);
      for (const node of activos) node.disabled = true;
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
        detalle(ticket, r, Boolean(sellos.club));
        // La confirmación ya es definitiva. Un fallo visual al vaciar la bolsa
        // no debe presentar una venta aprobada como un intento pendiente.
        if (r.status !== "voided") {
          try {
            alConfirmar?.(lines);
          } catch {
            const aviso = document.createElement("p");
            aviso.className = "pedido-alerta";
            aviso.textContent = "Pago confirmado. Revisa la bolsa antes de hacer otro pedido.";
            $(".pedido-estado", modal).after(aviso);
          }
        }
      } catch (error) {
        if (!error.status || error.status >= 500) {
          // Si la respuesta se perdió, repetir el mismo identificador no crea otra venta.
          alerta.textContent = "No recibimos la confirmación. Reintenta el mismo pago para verificarlo.";
        } else {
          intento = null;
          alerta.textContent = error.message;
          revisarStock = error.status === 409;
        }
      } finally {
        enviando = false;
        cerrar.disabled = false;
        for (const node of activos) node.disabled = false;
        boton.textContent = normal;
        if (alerta.textContent) {
          alerta.scrollIntoView({ block: "nearest" });
          if (revisarStock) verificar(filas, canje, 0);
        }
      }
    };
  }
  return { abrir };
}
