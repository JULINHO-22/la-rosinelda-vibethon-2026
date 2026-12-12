import { $, all } from "./shared.js";
import { abrirFicha } from "./catalogo.js";
import { productosConCartel } from "./artes.js";

const flecha = '<svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>';
const ampliar =
  '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 4H4v5m11-5h5v5m0 6v5h-5M4 15v5h5"/></svg>';
const reducido = matchMedia("(prefers-reduced-motion: reduce)");

function crearVisor(carteles) {
  const visor = document.createElement("dialog");
  visor.id = "visor-carteles";
  visor.setAttribute("aria-label", "Carteles de Rosinelda");
  visor.innerHTML = `
    <div class="visor-mandos">
      <span class="visor-cuenta"></span>
      <button type="button" class="visor-ficha" aria-haspopup="dialog">Ver ficha</button>
      <button type="button" class="visor-zoom" aria-pressed="false">${ampliar}<span>Ampliar</span></button>
      <button type="button" class="visor-cerrar" autofocus aria-label="Cerrar cartel"><svg class="icon" aria-hidden="true"><use href="#x"/></svg></button>
    </div>
    <div class="visor-marco" tabindex="0" aria-label="Vista del cartel"></div>
    <div class="visor-navegacion">
      <button type="button" aria-label="Cartel anterior">${flecha}</button>
      <span aria-live="polite" aria-atomic="true"></span>
      <button type="button" aria-label="Cartel siguiente">${flecha}</button>
    </div>`;
  document.body.append(visor);
  const marco = $(".visor-marco", visor);
  const [anterior, siguiente] = all(".visor-navegacion button", visor);
  const zoom = $(".visor-zoom", visor);
  let coleccion = carteles;
  let actual = 0;

  function acercar(activo) {
    marco.classList.toggle("ampliado", activo);
    zoom.setAttribute("aria-pressed", String(activo));
    $("span", zoom).textContent = activo ? "Ajustar" : "Ampliar";
    marco.scrollLeft = (marco.scrollWidth - marco.clientWidth) / 2;
    marco.scrollTop = (marco.scrollHeight - marco.clientHeight) / 2;
  }
  function mostrar(indice, direccion = 0) {
    actual = (indice + coleccion.length) % coleccion.length;
    const { titulo, archivo } = coleccion[actual];
    const foto = new Image();
    foto.draggable = false;
    foto.alt = "Cartel de " + titulo;
    foto.src = archivo;
    $(".visor-cuenta", visor).textContent = actual + 1 + " / " + coleccion.length;
    $(".visor-navegacion span", visor).textContent = titulo;
    zoom.disabled = false;
    foto.onerror = () => {
      if (!foto.isConnected) return;
      marco.textContent = "No se pudo cargar este cartel.";
      zoom.disabled = true;
    };
    marco.replaceChildren(foto);
    acercar(false);
    if (direccion && !reducido.matches)
      foto.animate(
        [
          { opacity: 0.32, transform: "translateX(" + direccion * 10 + "%) scale(.96)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 300, easing: "cubic-bezier(.17,.8,.3,1)" },
      );
  }
  const mover = (paso) => {
    if (coleccion.length > 1) mostrar(actual + paso, paso);
  };
  anterior.onclick = () => mover(-1);
  siguiente.onclick = () => mover(1);
  zoom.onclick = () => acercar(!marco.classList.contains("ampliado"));
  $(".visor-ficha", visor).onclick = () => {
    visor.close();
    const producto = coleccion[actual].producto;
    if ($("#detail").open && $("#detail .save").dataset.id === producto.id) return;
    abrirFicha(producto);
    $("#detail .close").focus({ preventScroll: true });
  };
  $(".visor-cerrar", visor).onclick = () => visor.close();
  visor.onkeydown = (e) => {
    if (marco.classList.contains("ampliado") && e.target === marco) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    mover(e.key === "ArrowLeft" ? -1 : 1);
  };
  visor.onclick = (e) => {
    if (e.target === visor) visor.close();
  };
  let x;
  marco.onpointerdown = (e) => {
    if (!e.isPrimary || e.button || marco.classList.contains("ampliado")) return;
    x = e.clientX;
    marco.setPointerCapture(e.pointerId);
  };
  marco.onpointerup = (e) => {
    if (!marco.hasPointerCapture(e.pointerId)) return;
    const distancia = e.clientX - x;
    if (Math.abs(distancia) > 36) mover(distancia > 0 ? -1 : 1);
  };
  return (indice, idsVisibles) => {
    coleccion = idsVisibles ? carteles.filter((c) => idsVisibles.has(c.id)) : carteles;
    anterior.disabled = siguiente.disabled = coleccion.length === 1;
    mostrar(coleccion.indexOf(carteles[indice]));
    visor.showModal();
  };
}

function incluirEnFichas(carteles, abrir) {
  const ficha = $("#detail");
  const medios = $(".angles", ficha);
  const controles = document.createElement("div");
  controles.className = "ficha-medios";
  medios.before(controles);
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "ficha-ver-cartel";
  boton.setAttribute("aria-haspopup", "dialog");
  boton.innerHTML = '<img alt="" width="28" height="35"><span>Cartel</span>' + ampliar;
  controles.append(medios, boton);
  // Una sola ficha compartida por la carta, promociones, el chat y el pedido.
  const observarFicha = new MutationObserver(() => {
    if (!ficha.open) return;
    const id = $(".save", ficha).dataset.id;
    const indice = carteles.findIndex((c) => c.id === id);
    boton.hidden = indice < 0;
    if (indice < 0) return;
    const miniatura = $("img", boton);
    miniatura.onerror = () => (boton.hidden = true);
    miniatura.src = carteles[indice].archivo;
    boton.setAttribute("aria-label", "Ver cartel de " + carteles[indice].titulo);
    boton.onclick = () => {
      $(".film-slot video", ficha)?.pause();
      abrir(indice);
    };
  });
  observarFicha.observe(ficha, { attributes: true, attributeFilter: ["open"] });
  observarFicha.observe($(".save", ficha), { attributes: true, attributeFilter: ["data-id"] });
}

function iniciarVistas(carteles, abrir) {
  const lista = $(".catalog .products");
  const fila = document.createElement("div");
  fila.className = "carta-acciones";
  fila.innerHTML = `
    <div class="carta-vistas" role="group" aria-label="Vista de los productos">
      <button type="button">
        <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><rect x="2.5" y="4" width="19" height="16" rx="3"/><path d="m3 16 5.5-5.5 4.5 4.5 3-3 5 5M16.5 8h.01"/></svg>
        Fotos
      </button>
      <button type="button">
        <svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M9 7h6m-6 4h3m-3 6h6"/></svg>
        Carteles
      </button>
    </div>
    <div id="crear-helado-slot"></div>`;
  lista.before(fila);
  const [fotos, artes] = all(".carta-vistas button", fila);
  const tarjetas = all("li", lista);
  function montarCarteles() {
    for (const tarjeta of tarjetas) {
      const indice = carteles.findIndex((c) => c.id === tarjeta.dataset.product);
      if (indice < 0) continue;
      const { titulo, archivo } = carteles[indice];
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "cartel-original";
      boton.setAttribute("aria-haspopup", "dialog");
      boton.setAttribute("aria-label", "Ampliar cartel de " + titulo);
      const img = new Image();
      img.loading = "lazy";
      img.decoding = "async";
      img.alt = "";
      img.onerror = () => boton.remove();
      img.src = archivo;
      boton.append(img);
      boton.onclick = () =>
        abrir(indice, new Set(tarjetas.filter((t) => !t.hidden).map((t) => t.dataset.product)));
      $(".card-art", tarjeta).append(boton);
    }
  }
  function seleccionar(cartelesActivos, usuario = true) {
    if (usuario && lista.classList.contains("modo-carteles") === cartelesActivos) return;
    if (cartelesActivos) {
      $('.card-movie[aria-pressed="true"]', lista)?.click();
      if (!$(".cartel-original", lista)) montarCarteles();
    }
    lista.classList.toggle("modo-carteles", cartelesActivos);
    fotos.setAttribute("aria-pressed", String(!cartelesActivos));
    artes.setAttribute("aria-pressed", String(cartelesActivos));
    if (usuario) {
      const url = new URL(location.href);
      if (cartelesActivos) url.searchParams.set("vista", "carteles");
      else url.searchParams.delete("vista");
      history.replaceState(null, "", url);
      if (!reducido.matches && !navigator.connection?.saveData) {
        const visibles = tarjetas.filter(
          (t) => !t.hidden && t.getBoundingClientRect().top < innerHeight + 120,
        );
        visibles.forEach((tarjeta, i) =>
          $(".card-art", tarjeta).animate(
            [
              { opacity: 0.4, transform: "perspective(700px) rotateY(-15deg) translateY(14px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 410, delay: i * 35, easing: "cubic-bezier(.17,.8,.3,1)", fill: "backwards" },
          ),
        );
      }
    }
    window.ScrollTrigger?.refresh();
  }
  fotos.onclick = () => seleccionar(false);
  artes.onclick = () => seleccionar(true);
  const params = new URLSearchParams(location.search);
  seleccionar(params.get("vista") === "carteles" && params.get("medio") !== "video", false);
  $(".linked-product", lista)?.scrollIntoView({ behavior: "instant", block: "nearest" });
}

export function iniciarCarteles({ products }, src) {
  const carteles = products
    .filter((p) => productosConCartel.includes(p.id))
    .map((p) => ({
      id: p.id,
      titulo: p.title,
      producto: p,
      archivo: src("cartel-" + p.id + ".webp"),
    }));
  const abrir = crearVisor(carteles);
  incluirEnFichas(carteles, abrir);
  if (document.body.dataset.view === "catalogo") iniciarVistas(carteles, abrir);
}
