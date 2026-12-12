import { $, all, money, esc } from "./shared.js";
import { abrirFicha } from "./catalogo.js";
import { dibujarHelado, dibujarMuestra } from "./dibujo.js";
import { opcionesTaller, precioCreacion } from "./sabores.js";

const flecha = '<svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>';
const bolsa = '<svg class="icon" aria-hidden="true"><use href="#sumar-bolsa"/></svg>';
const reposo = matchMedia("(prefers-reduced-motion: reduce)");
const clave = "rosinelda.creaciones-v2";
// Los identificadores del pedido enlazan cada receta con su cantidad guardada.
const anteriores = { chocolate: "naranja", frutilla: "rosa", vainilla: "crema" };
const ids = new Map(Object.entries(anteriores).map(([id, color]) => [color, id]));
const identificar = (h) =>
  [h.base, ...h.sabores.map((s) => ids.get(s) ?? s), h.salsa ? "con" : "sin"].join("-");
function recuperar() {
  try {
    const actuales = localStorage.getItem(clave);
    const datos = JSON.parse(actuales ?? localStorage.getItem("rosinelda.creaciones-v1"));
    if (actuales === null && Array.isArray(datos)) {
      // La primera versión guardaba nombres. Solo se recuperan las equivalencias conocidas.
      for (const h of datos) {
        if (Array.isArray(h?.sabores)) h.sabores = h.sabores.map((s) => anteriores[s]);
      }
    }
    if (Array.isArray(datos))
      return datos.filter(
        (x) =>
          x &&
          ["cono", "vaso"].includes(x.base) &&
          typeof x.salsa === "boolean" &&
          Array.isArray(x.sabores) &&
          x.sabores.length > 0 &&
          x.sabores.length <= 3 &&
          x.sabores.every((s) => typeof s === "string" && s.length > 0 && s.length <= 64),
      );
  } catch {}
  return [];
}
const nombre = (h) =>
  (h.base === "vaso" ? "Vasito" : "Cono") +
  " de " +
  h.sabores.length +
  (h.sabores.length === 1 ? " bola" : " bolas");

function activarMarca(src, marca) {
  const top = $("#top");
  const img = new Image();
  img.src = src("rosinelda_logo_Color.svg");
  img.alt = marca;
  const pie = document.createElement("a");
  pie.className = "marca-pie";
  pie.href = "/";
  pie.append(img);
  $(".pie-canales").prepend(pie);
  const cambiar = () => {
    top.classList.toggle("fijada", scrollY > 1);
  };
  cambiar();
  addEventListener("scroll", cambiar, { passive: true });
  all('a[href="#top"]').forEach((a) =>
    a.addEventListener("click", (e) => {
      e.preventDefault();
      top.focus({ preventScroll: true });
      scrollTo({ top: 0, behavior: reposo.matches ? "instant" : "smooth" });
    }),
  );
}

// Pintar el cono de muestra una sola vez. El trazado vectorial completo de la
// galleta y las bolas durante el primer desplazamiento era costoso en móvil.
async function ilustrarMuestra(destino, base, sabores) {
  const plantilla = document.createElement("template");
  plantilla.innerHTML = dibujarHelado({ base, sabores, salsa: false }, "", true);
  const dibujo = plantilla.content.firstElementChild;
  const marco = dibujo.viewBox.baseVal;
  const lienzo = document.createElement("canvas");
  lienzo.height = 880;
  lienzo.width = Math.round(lienzo.height * marco.width / marco.height);
  dibujo.setAttribute("width", lienzo.width);
  dibujo.setAttribute("height", lienzo.height);
  try {
    const imagen = new Image();
    imagen.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(dibujo.outerHTML);
    await imagen.decode();
    const contexto = lienzo.getContext("2d", { willReadFrequently: true });
    contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    destino.replaceChildren(lienzo);
  } catch {
    destino.replaceChildren(dibujo);
  }
}

function presentarSencillos(data, src, taller) {
  const lugar = $(".viaje");
  const palo = data.products.find((p) => p.id === "paletas");
  if (!lugar || (!palo && !taller.activo) || document.body.dataset.view !== "home") return;
  const seccion = document.createElement("section");
  seccion.className = "simples";
  seccion.setAttribute("aria-label", "Helados sencillos");
  seccion.innerHTML = `
    <button class="simples-palo" type="button" aria-haspopup="dialog">
       <img alt="" loading="lazy">
       <span class="simples-texto"><small>Para llevar</small><strong></strong><span>Ver producto ${flecha}</span></span>
    </button>
    <button class="simples-crear" type="button" data-crear aria-haspopup="dialog" disabled>
       <span class="simples-texto"><small>${taller.bases}</small><strong>Crea tu<br>helado</strong><span>Elegir sabores ${flecha}</span></span>
       <span class="simples-dibujo" aria-hidden="true"></span>
    </button>`;
  lugar.after(seccion);
  if (taller.activo) {
    const colores = taller.disponibles.slice(0, taller.maximo).map((f) => f.color);
    ilustrarMuestra($(".simples-dibujo", seccion), taller.cono ? "cono" : "vaso", colores);
  } else $(".simples-crear", seccion).remove();
  if (palo) {
    $(".simples-palo img", seccion).src = src(palo.image);
    $(".simples-palo strong", seccion).textContent = palo.title;
    $(".simples-palo", seccion).onclick = () => abrirFicha(palo);
  } else $(".simples-palo", seccion).remove();
}

function crearTaller(data, src, marca, taller) {
  const { disponibles, extra: nombreExtra, maximo } = taller;
  const precios = data.scoopPrices;
  const logo = src("rosinelda_logo_Color.svg");
  const opciones = disponibles.map((f) => f.id);
  const fichas = new Map(disponibles.map((f) => [f.id, f]));
  const sabores = Object.fromEntries(disponibles.map((f) => [f.id, f.title]));
  const colores = Object.fromEntries(disponibles.map((f) => [f.id, f.color]));
  const nombres = (h) => h.sabores.map((s) => sabores[s]).join(" · ");
  const descripcion = (h) => nombres(h) + (h.salsa ? " + " + nombreExtra[0].toLowerCase() + nombreExtra.slice(1) : "");
  const ilustrar = (h, mini = false) =>
    dibujarHelado({ ...h, sabores: h.sabores.map((s) => colores[s]) }, logo, mini);
  const usarSelector = disponibles.length !== 5 || disponibles.some((f) => f.title.length > 10);
  const costo = (h) => precioCreacion(precios, h.base, h.sabores.map((s) => fichas.get(s)), h.salsa);
  const aviso = document.createElement("div");
  aviso.className = "taller-aviso";
  aviso.setAttribute("role", "status");
  $("#saved .lista-cabecera")?.after(aviso);
  let guardados = recuperar();
  const armarLista = () => {
    const aptos = guardados.filter((h) => costo(h) !== null);
    aviso.hidden = aptos.length === guardados.length;
    aviso.textContent = aviso.hidden ? "" :
      "Hay combinaciones guardadas con opciones que ya no se ofrecen. Se mantienen fuera del total hasta que vuelvan a estar disponibles.";
    const detail = aptos.map((h) => ({
      id: identificar(h),
      title: nombre(h),
      creation: { base: h.base, sabores: h.sabores.map((s) => sabores[s]), salsa: h.salsa },
      vasito: h.base === "cono" && taller.vaso ? {
        id: identificar({ ...h, base: "vaso" }),
        price: costo({ ...h, base: "vaso" }),
      } : null,
      price: costo(h),
      description: descripcion(h),
    }));
    document.dispatchEvent(new CustomEvent("combinaciones", { detail }));
    const porId = new Map(aptos.map((h) => [identificar(h), h]));
    for (const mini of all("#combinaciones .lista-dibujo")) {
      const h = porId.get(mini.dataset.id);
      if (h) mini.innerHTML = ilustrar(h, true);
    }
  };
  function conservar() {
    try {
      localStorage.setItem(clave, JSON.stringify(guardados));
    } catch {}
    armarLista();
  }
  document.addEventListener("quitar-combinacion", (event) => {
    guardados = guardados.filter((h) => identificar(h) !== event.detail);
    conservar();
  });
  document.addEventListener("creaciones-pagadas", ({ detail }) => {
    guardados = guardados.filter((h) => !detail.includes(identificar(h)));
    conservar();
    if (panel.open) actualizar();
  });
  document.addEventListener("pasar-a-vasito", ({ detail }) => {
    const original = guardados.find((h) => identificar(h) === detail);
    if (original?.base !== "cono" || !taller.vaso) return;
    original.base = "vaso";
    conservar();
    if (panel.open) actualizar();
  });
  addEventListener("storage", (e) => {
    if (e.key === clave) {
      guardados = recuperar();
      armarLista();
    }
  });
  armarLista();

  const panel = document.createElement("dialog");
  panel.id = "taller";
  panel.setAttribute("aria-labelledby", "taller-titulo");
  panel.innerHTML = `
    <div class="taller-vista">
      <div class="taller-luz"></div>
      <img alt="${esc(marca)}" class="taller-logo">
      <div class="taller-sombra"></div>
      <div class="taller-figura" role="img"></div>
      <span class="taller-receta" aria-hidden="true"></span>
    </div>
    <button type="button" class="taller-cerrar" aria-label="Cerrar creador de helados" autofocus><svg class="icon" aria-hidden="true"><use href="#x"/></svg></button>
    <div class="taller-editor">
      <h2 id="taller-titulo">Crea tu helado</h2>
      <p>Precios de demostración con IVA incluido</p>
      <fieldset><legend>${taller.cono && taller.vaso ? "Elige la base" : "Base disponible"}</legend>
        <div class="taller-bases">
          ${taller.cono ? `<button data-base="cono"><span>Cono</span><small></small></button>` : ""}
          ${taller.vaso ? `<button data-base="vaso"><span>Vasito</span><small></small></button>` : ""}
        </div>
        <small class="taller-base-actual"></small>
      </fieldset>
      <fieldset>
        <legend>${maximo === 1 ? "Elige el sabor de tu bola" : "Elige tus sabores · Hasta 3 bolas"}</legend>
        ${usarSelector ? "" : `<div class="taller-sabores" aria-hidden="true">${disponibles.map((f) =>
          `<span>${esc(f.title)}${f.adjustment ? `<small>+${money(f.adjustment)}</small>` : ""}</span>`).join("")}</div>`}
        <div class="taller-capas"></div>
        <div class="taller-seleccion" aria-live="polite"></div>
        <button type="button" class="taller-mas">＋ Añadir una bola <small></small></button>
      </fieldset>
      ${nombreExtra ? `<label class="taller-extra"><input type="checkbox"><span>${esc(nombreExtra)}</span><small>+ ${money(precios.chocolate)}</small></label>` : ""}
    </div>
    <div class="taller-pie">
      <div aria-live="polite" aria-atomic="true"><small>Total final</small><strong></strong></div>
      <button class="taller-guardar">${bolsa} <span>Añadir al pedido</span></button>
    </div>`;
  document.body.append(panel);
  const dibujo = $(".taller-figura", panel),
    extra = $(".taller-extra input", panel),
    capas = $(".taller-capas", panel),
    mas = $(".taller-mas", panel),
    boton = $(".taller-guardar", panel);
  $(".taller-logo", panel).src = logo;
  const helado = { base: taller.cono ? "cono" : "vaso", sabores: [opciones[0]], salsa: false };
  const siguiente = () => opciones.find((s) => !helado.sabores.includes(s)) ?? opciones[0];
  const similares = () => guardados.some((h) => identificar(h) === identificar(helado));
  const movimiento = (nodo, keyframes) => {
    if (nodo && !reposo.matches)
      nodo.animate(keyframes, { duration: 360, easing: "cubic-bezier(.18,.75,.27,1)" });
  };
  function actualizar(efecto) {
    dibujo.innerHTML = ilustrar(helado);
    dibujo.setAttribute("aria-label", nombre(helado) + ". " + descripcion(helado));
    $(".taller-receta", panel).textContent = nombres(helado);
    panel.dataset.base = helado.base;
    panel.dataset.sabor = colores[helado.sabores.at(-1)];
    for (const b of all(".taller-bases button", panel)) {
      b.setAttribute("aria-pressed", b.dataset.base === helado.base);
      $("small", b).textContent = money(precioCreacion(precios, b.dataset.base, [fichas.get(helado.sabores[0])], false));
    }
    const base = data.scoopOptions?.[helado.base === "cono" ? "cono" : "sabor"];
    $(".taller-base-actual", panel).textContent = base?.title ? base.title + " · Incluye la primera bola" : "";
    mas.hidden = helado.sabores.length >= maximo;
    if (!mas.hidden)
      $("small", mas).textContent = "+ " + money(precios.sabor + (fichas.get(siguiente()).adjustment ?? 0));
    const elegido = fichas.get(helado.sabores[Number.isInteger(efecto) ? efecto : helado.sabores.length - 1]);
    const ficha = $(".taller-seleccion", panel);
    ficha.innerHTML = `${elegido.image ? '<img alt="" width="36" height="36">' : ""}
      <span>${elegido.category ? esc(elegido.category) + " · " : ""}${esc(elegido.title)}</span>
      ${elegido.price && taller.vaso ? `<small>${money(elegido.price)} / bola</small>` : ""}`;
    if (elegido.image) $("img", ficha).src = src(elegido.image);
    $(".taller-pie strong", panel).textContent = money(costo(helado));
    const incluido = similares();
    $("span", boton).textContent = incluido ? "Ver mi pedido" : "Añadir al pedido";
    $("use", boton).setAttribute("href", incluido ? "#en-bolsa" : "#sumar-bolsa");
    const bola = all(".helado-bola", dibujo)[efecto];
    if (bola)
      movimiento(bola, [
        { opacity: 0.4, transform: "translateY(-58px)" },
        { transform: "translateY(6px)", opacity: 1, offset: 0.78 },
        { transform: "translateY(0px)" },
      ]);
    else if (efecto === "salsa" && extra?.checked)
      movimiento($(".helado-salsa", dibujo), [
        { clipPath: "inset(0 0 95% 0)" },
        { clipPath: "inset(0 0 0 0)" },
      ]);
    else
      movimiento(dibujo, [
        { opacity: 0.68, transform: "scale(.92) rotate(-4deg)" },
        { opacity: 1, transform: "none" },
      ]);
  }
  function filas() {
    capas.replaceChildren(
      ...helado.sabores.map((actual, i) => {
        const fila = document.createElement("div");
        fila.className = "taller-fila";
        const etiqueta = `Sabor de la bola ${i + 1}`;
        let controles;
        if (usarSelector) {
          fila.classList.add("taller-selector");
          controles = `<div class="taller-muestra">${dibujarMuestra(colores[actual])}</div>
            <select name="bola-${i}" aria-label="${etiqueta}">
            ${disponibles.map((f) => `<option value="${esc(f.id)}" ${f.id === actual ? "selected" : ""}>${esc(f.title)}${f.adjustment ? " +" + money(f.adjustment) : ""}</option>`).join("")}
            </select>`;
        } else {
          fila.setAttribute("role", "radiogroup");
          fila.setAttribute("aria-label", etiqueta);
          controles = opciones
            .map(
              (s) => `<label title="${esc(sabores[s])}">
            <input type="radio" name="bola-${i}" value="${esc(s)}" aria-label="${esc(sabores[s])}" ${s === actual ? "checked" : ""}>
            ${dibujarMuestra(colores[s])}
          </label>`,
            )
            .join("");
        }
        fila.innerHTML = `<span aria-hidden="true">${i + 1}</span>${controles}
          <button type="button" aria-label="Quitar bola ${i + 1}">−</button>`;
        fila.onchange = (event) => {
          helado.sabores[i] = event.target.value;
          if (usarSelector)
            $(".taller-muestra", fila).innerHTML = dibujarMuestra(colores[event.target.value]);
          actualizar(i);
        };
        const menos = $("button", fila);
        menos.hidden = helado.sabores.length === 1;
        menos.onclick = () => {
          helado.sabores.splice(i, 1);
          filas();
          actualizar();
          mas.focus({ preventScroll: true });
        };
        return fila;
      }),
    );
  }
  for (const b of all(".taller-bases button", panel))
    b.onclick = () => {
      helado.base = b.dataset.base;
      actualizar();
    };
  mas.onclick = () => {
    if (helado.sabores.length >= maximo) return;
    helado.sabores.push(siguiente());
    filas();
    actualizar(helado.sabores.length - 1);
    all("input:checked, select", capas).at(-1).focus();
  };
  if (extra) extra.onchange = () => {
    helado.salsa = extra.checked;
    actualizar("salsa");
  };
  boton.onclick = () => {
    if (!similares()) {
      guardados.push(structuredClone(helado));
      conservar();
    }
    panel.close();
    $(".favorites").click();
  };
  $(".taller-cerrar", panel).onclick = () => panel.close();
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
  const abrir = (sugerido) => {
    if (opciones.includes(sugerido)) helado.sabores = [sugerido];
    filas();
    panel.showModal();
    $(".taller-editor", panel).scrollTop = 0;
    actualizar();
  };
  for (const b of all("[data-crear]")) {
    b.disabled = false;
    b.onclick = () => abrir(b.dataset.sabor);
  }
  // Un enlace dentro de la carta puede cambiar solo el fragmento, sin recargar la página.
  const abrirDesdeEnlace = () => {
    if (location.hash !== "#crear-helado") {
      if (panel.open) panel.close();
      return;
    }
    if (panel.open) return;
    $("#detail[open]")?.close();
    abrir(new URLSearchParams(location.search).get("sabor"));
  };
  panel.addEventListener("close", () => {
    if (location.hash === "#crear-helado" && !panel.open)
      history.replaceState(history.state, "", location.pathname + location.search);
  });
  addEventListener("hashchange", abrirDesdeEnlace);
  abrirDesdeEnlace();
}

export function iniciarAntojo(data, src) {
  const marca = "Rosinelda" + (data.contact?.foundedYear ? " desde " + data.contact.foundedYear : "");
  activarMarca(src, marca);
  const taller = opcionesTaller(data);
  presentarSencillos(data, src, taller);
  const slot = $("#crear-helado-slot");
  if (slot)
    slot.innerHTML =
      '<button type="button" class="crear-accion" data-crear aria-haspopup="dialog" disabled><svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><path d="M7 12 12 22 17 12M6 8C2 8 3 13 7 12L10 11Q12 15 14 11L17 12C21 13 22 8 18 8M6 8a6 6 0 0 1 12 0"/></svg>Crea tu helado</button>';
  if (taller.activo) {
    crearTaller(data, src, marca, taller);
  } else {
    if (recuperar().length) {
      const aviso = document.createElement("div");
      aviso.className = "taller-aviso";
      aviso.textContent = "Tus helados siguen guardados. Podrás pedirlos cuando el creador vuelva a estar disponible.";
      $("#saved .lista-cabecera")?.after(aviso);
    }
    for (const b of all("[data-crear]")) b.hidden = true;
  }
}
