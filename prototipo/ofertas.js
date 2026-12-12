import { $, all } from "./shared.js";

// Mantener la oferta y su botón originales conserva la ficha, el pedido y los precios del catálogo.
function prepararOferta(articulo, producto, indice, ofertas, src) {
  const texto = $(".offer-copy", articulo);
  const titulo = $("h2", texto);
  const arte = $(".offer-art", articulo);
  const primera = !indice;
  const destino = ofertas[indice + 1] || ofertas[0];
  articulo.classList.add("escena-interior");
  articulo.dataset.producto = producto.id;
  titulo.id = "especial-" + indice;
  titulo.tabIndex = -1;
  articulo.setAttribute("aria-labelledby", titulo.id);
  titulo.classList.toggle("extenso", titulo.textContent.length > 25);
  texto.append($(".offer-open", articulo));
  if (primera) texto.prepend($(".promo-heading"));
  else {
    const anterior = $(".promo-heading");
    const etiqueta = anterior.cloneNode(true);
    $("h1", etiqueta).replaceWith($("h1", anterior).textContent);
    texto.prepend(etiqueta);
  }

  const lente = document.createElement("div");
  lente.className = "oferta-lente";
  lente.setAttribute("aria-hidden", "true");
  arte.replaceWith(lente);
  lente.append(arte);
  const sello = $(".oferta-sello", articulo);
  if (sello) lente.append(sello);
  if (producto.id === "banana-split" && !navigator.connection?.saveData) {
    // El clip de giro está recortado a partir del original sin rótulos del Drive.
    $(".offer-angle", arte)?.remove();
    const video = document.createElement("video");
    video.loop = video.muted = video.playsInline = video.disablePictureInPicture = true;
    video.dataset.src = src("banana-giro.mp4");
    video.onplaying = () => video.classList.add("visible");
    video.onerror = () => video.classList.remove("visible");
    arte.append(video);
  }
  const fondo = document.createElement("div");
  fondo.className = "oferta-fondo";
  fondo.setAttribute("aria-hidden", "true");
  for (const sabor of ["cereza", "kiwi", "frutilla"]) {
    const fruta = document.createElement("span");
    const foto = new Image();
    foto.src = src("escena-fruta-" + sabor + ".webp");
    foto.alt = "";
    fruta.append(foto);
    fondo.append(fruta);
  }
  articulo.prepend(fondo);

  const pie = document.createElement("div");
  pie.className = "oferta-pie";
  pie.innerHTML = `
    <span class="oferta-indice">${String(indice + 1).padStart(2, "0")}<i><span class="sr-only"> de </span></i>${String(ofertas.length).padStart(2, "0")}</span>
    <button type="button" class="oferta-paso">
      ${indice + 1 === ofertas.length ? "Volver arriba" : "Siguiente promoción"}
      <svg class="icon ${indice + 1 === ofertas.length ? "up" : "down"}" aria-hidden="true"><use href="#arrow"/></svg>
    </button>
    <button type="button" class="oferta-pausa" aria-label="Pausar movimiento">
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 3h4v14H4zm8 0h4v14h-4z"/></svg>
    </button>`;
  articulo.append(pie);
  if (ofertas.length === 1) {
    const unico = $(".oferta-indice", pie);
    unico.outerHTML =
      '<a class="oferta-carta" href="/catalogo">Explorar la carta <svg class="icon" aria-hidden="true"><use href="#arrow"/></svg></a>';
  }
  const paso = $(".oferta-paso", pie);
  paso.hidden = ofertas.length === 1;
  paso.onclick = () => {
    $("h2", destino).focus({ preventScroll: true });
    destino.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  };
}

function animarOfertas(ofertas) {
  const botones = all(".oferta-pausa");
  const videos = all(".oferta-lente video");
  const tablero = $(".offer-board");
  const vertical = matchMedia("(max-width: 800px) and (orientation: portrait)");
  let pausa = false;
  const recorridos = [];
  function desplazar(x, y) {
    tablero.style.setProperty("--acercar-x", x + "px");
    tablero.style.setProperty("--acercar-y", y + "px");
  }
  tablero.onpointermove = (e) => {
    if (pausa || e.pointerType !== "mouse") return;
    desplazar((e.clientX / innerWidth - 0.5) * 32, (e.clientY / innerHeight - 0.5) * 24);
  };
  tablero.onpointerleave = () => desplazar(0, 0);
  function reproducir() {
    const visible = !pausa && !document.hidden && !document.querySelector("dialog[open]");
    for (const video of videos) {
      if (visible && video.classList.contains("en-vista")) {
        if (!video.src) video.src = video.dataset.src;
        video.play().catch(() => {});
      } else video.pause();
    }
  }
  const observador = new IntersectionObserver(
    (entradas) => {
      for (const { target, intersectionRatio } of entradas)
        target.classList.toggle("en-vista", intersectionRatio >= 0.25);
      reproducir();
    },
    { threshold: [0, 0.25] },
  );
  videos.forEach((video) => observador.observe(video));
  document.addEventListener("visibilitychange", reproducir);
  const dialogos = new MutationObserver(reproducir);
  all("dialog").forEach((d) => dialogos.observe(d, { attributes: true, attributeFilter: ["open"] }));
  function actualizarPausa() {
    tablero.classList.toggle("en-pausa", pausa);
    for (const recorrido of recorridos) {
      if (pausa) recorrido.disable(false);
      else recorrido.enable();
    }
    for (const b of botones) {
      b.setAttribute("aria-label", pausa ? "Reanudar movimiento" : "Pausar movimiento");
      $("path", b).setAttribute("d", pausa ? "M5 3v14l12-7Z" : "M4 3h4v14H4zm8 0h4v14h-4z");
    }
    reproducir();
  }
  for (const boton of botones)
    boton.onclick = () => {
      pausa = !pausa;
      actualizarPausa();
    };
  actualizarPausa();

  ofertas.forEach((articulo, i) => {
    const lente = $(".oferta-lente", articulo);
    const titulo = $("h2", articulo);
    const texto = $(".offer-copy", articulo);
    const frutas = all(".oferta-fondo span", articulo);
    const sentido = i % 2 ? -1 : 1;
    // El punto medio de cada recorrido corresponde a la composición en reposo.
    const escena = gsap.timeline({
      defaults: { ease: "none", duration: 1 },
      scrollTrigger: {
        trigger: articulo,
        start: "top bottom",
        end: "bottom top",
        scrub: 0.34,
        invalidateOnRefresh: true,
      },
    });
    recorridos.push(escena.scrollTrigger);
    escena
      .fromTo(
        lente,
        { scale: 0.56, rotation: 16 * sentido, yPercent: 25 },
        { scale: 1, rotation: 0, yPercent: 0 },
        0,
      )
      // En móvil, la imagen crece hacia arriba y deja sitio a la descripción.
      .to(lente, { scale: 1.48, rotation: -12 * sentido, yPercent: () => (vertical.matches ? -20 : 23) }, 1)
      .fromTo(texto, { xPercent: -12 * sentido, y: 65 }, { xPercent: 0, y: 0 }, 0)
      .to(texto, { y: -80 }, 1)
      .fromTo(titulo, { xPercent: 10 * sentido }, { xPercent: -10 * sentido, duration: 2 }, 0)
      .fromTo(frutas, { yPercent: 95, rotation: -50 }, { yPercent: -95, rotation: 50, duration: 2 }, 0)
      .fromTo(frutas[1], { xPercent: 50 * sentido }, { xPercent: -50 * sentido, duration: 2 }, 0);
    if (i === 0) {
      gsap.from($(".offer-art", articulo), {
        scale: 0.75,
        rotation: -10,
        duration: 0.85,
        ease: "power3.out",
      });
      gsap.from(all(":scope > :not(button)", texto), {
        opacity: 0,
        y: 22,
        stagger: 0.075,
        duration: 0.6,
        ease: "power3.out",
      });
      gsap.from($(".offer-open", texto), { opacity: 0, duration: 0.48, delay: 0.22 });
    }
  });
  return () => {
    document.removeEventListener("visibilitychange", reproducir);
    dialogos.disconnect();
    observador.disconnect();
    videos.forEach((video) => {
      video.pause();
      video.classList.remove("en-vista", "visible");
    });
    botones.forEach((b) => (b.onclick = null));
    tablero.onpointerleave = tablero.onpointermove = null;
    tablero.classList.remove("en-pausa");
  };
}

export function iniciarOfertas({ products, promos }, src) {
  const ofertas = all(".offer-print");
  if (!ofertas.length) {
    $(".specials").classList.add("escena-interior", "sin-ofertas");
    return;
  }
  const productos = promos
    .map((p) => products.find((producto) => producto.id === p.product))
    .filter(Boolean);
  ofertas.forEach((articulo, i) => prepararOferta(articulo, productos[i], i, ofertas, src));
  if (!window.gsap || !window.ScrollTrigger || navigator.connection?.saveData) {
    for (const boton of all(".oferta-pausa")) boton.hidden = true;
    return;
  }
  gsap.registerPlugin(ScrollTrigger);
  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => animarOfertas(ofertas));
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
