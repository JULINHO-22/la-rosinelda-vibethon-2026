import { $, api, asset, norm, money } from "./shared.js";
import { crearAsesor } from "./asesor.js";
import { crearConsultas } from "./consultas-nela.js";

const burbuja = `<svg viewBox="0 0 24 24" class="icon" aria-hidden="true"><path d="M21.5 11.3a9.5 8.7 0 0 1-9.5 8.8 11 11 0 0 1-4.2-.9L2.5 21l1.4-5.2a8.3 8.3 0 0 1-1.4-4.5 9.5 8.7 0 0 1 19 0Z"/><path stroke-width="2.6" d="M8 11.6h.01m4 0h.01m4 0h.01"/></svg>`;
const flecha = '<svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>';
const sugerencias = {
  home: ["¿Qué me recomiendas?", "¿Cuánto cuestan tres paletas?", "¿Cómo llego al local?"],
  catalogo: ["Quiero algo con chocolate", "¿Qué hay por menos de $4?", "¿Qué sabores tienen?"],
  promociones: ["¿Qué promociones tienen?", "¿Algo para compartir?", "¿Cómo llego al local?"],
  visitanos: ["¿Cómo llego al local?", "¿Qué hay para desayunar?", "Quiero hablar con alguien"],
};
function crear(tag, clase, texto) {
  const nodo = document.createElement(tag);
  nodo.className = clase;
  if (texto) nodo.textContent = texto;
  return nodo;
}

export function iniciarAyuda(data, abrirFicha) {
  const panel = crear("dialog", "chat");
  panel.id = "chat";
  panel.setAttribute("aria-labelledby", "chat-titulo");
  panel.innerHTML = `
    <div class="chat-cabecera">
      <img alt="" width="58" height="58"/>
      <div><h2 id="chat-titulo">Nela</h2><span>IA local de Rosinelda</span></div>
      <button type="button" class="chat-reiniciar" aria-label="Reiniciar conversación" title="Reiniciar conversación">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4v6h6M3.6 10a8.5 8.5 0 1 1 1 7"/></svg>
      </button>
      <button type="button" class="chat-cerrar" aria-label="Cerrar chat"><svg class="icon" aria-hidden="true"><use href="#x"/></svg></button>
    </div>
    <div class="chat-mensajes" role="log" aria-label="Conversación" aria-live="polite" aria-relevant="additions" tabindex="0"></div>
    <form class="chat-form">
      <div class="chat-campo">
        <input type="text" name="consulta" placeholder="Escribe tu pregunta…" aria-label="Tu pregunta" maxlength="280" enterkeyhint="send" autocomplete="off" required/>
        <button type="submit" aria-label="Enviar mensaje" disabled>${flecha}</button>
      </div>
    </form>`;
  document.body.append(panel);
  const entrada = $("input", panel);
  const log = $(".chat-mensajes", panel);
  const enviar = $("button[type=submit]", panel);
  const cerrar = $(".chat-cerrar", panel);
  const movil = matchMedia("(pointer: coarse)");
  (movil.matches ? cerrar : entrada).autofocus = true;
  const mascota = asset(data.media, "nela-mascota.webp");
  $(".chat-cabecera img", panel).src = mascota;
  const boton = crear("button", "chat-flotante");
  boton.type = "button";
  boton.setAttribute("aria-controls", "chat");
  boton.setAttribute("aria-haspopup", "dialog");
  boton.setAttribute("aria-label", "Abrir chat de ayuda con Nela");
  boton.innerHTML = `<img alt="" width="40" height="40"><span><small>Chat con</small>Nela</span>${burbuja}`;
  $("img", boton).src = mascota;
  $(".favorites").after(boton);
  boton.onclick = () => {
    panel.showModal();
    if (!movil.matches) entrada.focus({ preventScroll: true });
  };
  let responder, operaciones, consultaStock, generacion = 0, pendiente = false;
  async function consultarStock(op, { lines }) {
    if (op !== "availability") throw Error("Consulta no admitida");
    const control = new AbortController();
    consultaStock = control;
    const limite = setTimeout(() => control.abort(), 10000);
    try {
      return await api("availability", { lines }, control.signal);
    } finally {
      clearTimeout(limite);
      if (consultaStock === control) consultaStock = undefined;
    }
  }
  function mensaje({ texto, productos = [], enlaces = [], sugerencias = [], agregar }) {
    const grupo = crear("div", "chat-respuesta");
    grupo.append(crear("p", "chat-globo", texto));
    for (const { producto, importe } of productos) {
      const tarjeta = crear("button", "chat-producto");
      tarjeta.type = "button";
      tarjeta.setAttribute("aria-haspopup", "dialog");
      tarjeta.innerHTML = `<img alt="" width="60" height="60"/><span><strong></strong><small></small></span>${flecha}`;
      $("img", tarjeta).src = asset(data.media, producto.image);
      $("strong", tarjeta).textContent = producto.title;
      $("small", tarjeta).textContent = importe + " · IVA incluido";
      tarjeta.onclick = () => abrirFicha(producto);
      grupo.append(tarjeta);
    }
    if (productos.length) grupo.append(crear("small", "chat-nota", "Precios de demostración"));
    if (agregar) {
      const boton = crear("button", "chat-enlace chat-agregar", "Añadir " + agregar.qty + " al pedido");
      boton.type = "button";
      const aviso = crear("small", "chat-nota");
      aviso.setAttribute("role", "status");
      let agregado = false;
      boton.onclick = () => {
        if (!panel.open) return;
        if (!agregado) {
          const detail = { id: agregar.id, qty: agregar.qty };
          document.dispatchEvent(new CustomEvent("nela-agregar", { detail }));
          if (!detail.agregado) {
            aviso.textContent = detail.error || "Abre la ficha del producto para revisar tu pedido.";
            return;
          }
          agregado = true;
          aviso.textContent = "";
          boton.textContent = "Ver mi pedido";
        }
        panel.close();
        $(".favorites").click();
      };
      grupo.append(boton, aviso);
    }
    for (const [nombre, url] of enlaces) {
      if (!url) continue;
      const a = crear("a", "chat-enlace", nombre);
      a.href = url;
      if (url === "#favoritos") {
        a.onclick = (event) => {
          event.preventDefault();
          panel.close();
          $(".favorites").click();
        };
      }
      if (a.protocol === "https:" && a.origin !== location.origin) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      if (a.pathname === location.pathname && a.hash === "#mapa") {
        a.onclick = () => {
          panel.close();
          $("#mapa").scrollIntoView();
        };
      }
      if (a.hash === "#crear-helado" && $("[data-crear]:enabled")) {
        a.onclick = (event) => {
          event.preventDefault();
          panel.close();
          $("[data-crear]:enabled").click();
        };
      }
      a.insertAdjacentHTML("beforeend", flecha);
      grupo.append(a);
    }
    const fila = crear("div", "chat-sugerencias");
    const inicial = log.childElementCount === 0;
    if (inicial) fila.classList.add("chat-inicio");
    for (const idea of sugerencias) {
      const opcion = crear("button", "chat-idea", idea);
      if (inicial) opcion.insertAdjacentHTML("beforeend", flecha);
      opcion.type = "button";
      opcion.onclick = () => consultar(idea);
      fila.append(opcion);
    }
    grupo.append(fila);
    log.append(grupo);
    // Mostrar la respuesta completa cuando cabe y, si es larga, empezar por su primera línea.
    if (panel.open) log.scrollTop = Math.max(0, grupo.offsetTop - 10);
  }
  async function consultar(texto) {
    if (!texto || pendiente) return;
    const turno = generacion;
    pendiente = true;
    $(".chat-sugerencias", log)?.remove();
    $(".chat-agregar", log)?.remove();
    log.append(crear("p", "chat-globo chat-cliente", texto));
    entrada.value = "";
    enviar.disabled = true;
    // Al enviar en móvil, dar espacio a las fichas y sus acciones cerrando el teclado.
    if (movil.matches) entrada.blur();
    else entrada.focus({ preventScroll: true });
    const espera = crear("p", "chat-nota", "Consultando disponibilidad…");
    const demora = setTimeout(() => {
      if (turno !== generacion) return;
      log.append(espera);
      log.scrollTop = log.scrollHeight;
    }, 300);
    try {
      const resultado = await operaciones(texto, responder.contexto());
      if (turno !== generacion) return;
      if (resultado?.productos?.length) responder.recordar(resultado.productos);
      mensaje(resultado ?? responder(texto));
    } catch {
      if (turno === generacion)
        mensaje({ texto: "No pude resolver tu consulta. Intenta con el nombre del producto.", enlaces: [["Ver la carta", "/catalogo"]] });
    } finally {
      clearTimeout(demora);
      espera.remove();
      if (turno === generacion) {
        pendiente = false;
        enviar.disabled = !entrada.value.trim();
      }
    }
  }
  function reiniciar() {
    generacion++;
    consultaStock?.abort();
    pendiente = false;
    responder = crearAsesor(data, { norm, money, hayTaller: () => Boolean($("#taller")) });
    operaciones = crearConsultas(data, { api: consultarStock, norm, money });
    entrada.value = "";
    enviar.disabled = true;
    log.replaceChildren();
    mensaje({
      texto:
        "¡Hola! Soy Nela. Dime qué te apetece o cuánto quieres gastar. También puedo calcular el total y consultar si queda lo que buscas.",
      sugerencias: sugerencias[document.body.dataset.view],
    });
  }
  reiniciar();
  entrada.oninput = () => (enviar.disabled = pendiente || !entrada.value.trim());
  $("form", panel).onsubmit = (event) => {
    event.preventDefault();
    consultar(entrada.value.trim());
  };
  cerrar.onclick = () => panel.close();
  $(".chat-reiniciar", panel).onclick = reiniciar;
  panel.onclick = (event) => {
    if (event.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      panel.close();
  };
  // El teclado virtual reduce el área visible aunque el navegador conserve el alto del documento.
  function ajustar() {
    const vista = window.visualViewport;
    if (!vista || !panel.open) return;
    panel.style.setProperty("--alto-visible", vista.height + "px");
    panel.style.setProperty("--teclado", Math.max(0, innerHeight - vista.height - vista.offsetTop) + "px");
  }
  window.visualViewport?.addEventListener("resize", ajustar);
  panel.addEventListener("toggle", ajustar);
}
