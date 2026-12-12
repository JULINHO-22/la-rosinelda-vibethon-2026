import { $, all, money } from "./shared.js";
import { abrirFicha } from "./catalogo.js";

// Tres planos de cordillera para que el horizonte se desplace detrás de las postales.
const paisaje = `
  <div class="lugar-cielo" aria-hidden="true"></div>
  <svg class="lugar-andes" viewBox="0 0 1440 320" preserveAspectRatio="none" aria-hidden="true">
    <path fill="#9c2134" opacity=".48" d="M-110 83 42 53 162 84 227 78 314 99 361 100 487 131
      628 88 667 65 703 59 785 11 819 8 851 24 890 27 977 82 1058 104 1135 124 1212 87
      1304 70 1465 8 1590 0V420H-110Z"/>
    <path fill="#721632" opacity=".64" d="M-110 77 49 120 99 136 199 144 221 159 333 177
      425 168 557 133 647 162 723 171 766 183 869 165 917 166 985 137 1050 127 1123 96
      1201 108 1265 86 1344 72 1482 82 1590 94V420H-110Z"/>
    <path fill="#4c0a20" opacity=".72" d="M-110 132 77 175 140 206 264 217 298 234 466 249
      559 248 638 257 808 238 912 225 1041 209 1173 161 1252 153 1300 133 1367 136
      1492 91 1590 70V420H-110Z"/>
  </svg>`;

function iniciarPostales(album, productos, src) {
  const destacados = ["waffles", "desayuno", "copa-rosinelda"]
    .map((id) => productos.find((p) => p.id === id))
    .filter(Boolean);
  const fotos = [...new Set([...destacados, ...productos])].slice(0, 3);
  if (!fotos.length) {
    album.innerHTML = '<a href="/catalogo">Ver la carta</a>';
    return;
  }
  album.innerHTML = `
    <button type="button" class="lugar-pila" aria-haspopup="dialog">
      <span class="lugar-cta">Ver ficha <svg class="icon" aria-hidden="true"><use href="#arrow"/></svg></span>
      <span class="lugar-plato" aria-live="polite" aria-atomic="true"><strong></strong><small></small></span>
    </button>
    <div class="lugar-sello">Desde <b>1988</b></div>
    <figcaption>
      <button type="button" aria-label="Foto anterior">
        <svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>
      </button>
      <button type="button" aria-label="Foto siguiente">
        <svg class="icon" aria-hidden="true"><use href="#arrow"/></svg>
      </button>
    </figcaption>`;
  const pila = $(".lugar-pila", album);
  const [anterior, siguiente] = all("figcaption button", album);
  anterior.hidden = siguiente.hidden = fotos.length < 2;
  const postales = fotos.map((producto) => {
    const imagen = new Image();
    imagen.src = src(producto.image);
    imagen.alt = "";
    imagen.draggable = false;
    pila.insertBefore(imagen, $(".lugar-cta", pila));
    return imagen;
  });
  let actual = 0;
  function mostrar(paso) {
    actual = (actual + paso + postales.length) % postales.length;
    const producto = fotos[actual];
    postales.forEach((imagen, i) => {
      imagen.dataset.orden = (i - actual + postales.length) % postales.length;
    });
    const precio = money(producto.price) + " · Demo";
    $(".lugar-plato strong", album).textContent = producto.title;
    $(".lugar-plato small", album).textContent = precio;
    pila.setAttribute("aria-label", "Ver ficha de " + producto.title + ", " + precio);
  }
  mostrar(0);
  anterior.onclick = () => mostrar(-1);
  siguiente.onclick = () => mostrar(1);
  album.onkeydown = (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      mostrar(event.key === "ArrowLeft" ? -1 : 1);
    }
  };
  let origen;
  let arrastre;
  pila.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    origen = event.clientX;
    arrastre = false;
    pila.setPointerCapture(event.pointerId);
  };
  pila.onpointermove = (event) => {
    if (!pila.hasPointerCapture(event.pointerId)) return;
    const distancia = Math.max(-100, Math.min(100, event.clientX - origen));
    if (Math.abs(distancia) > 9) arrastre = true;
    pila.style.setProperty("--arrastre", distancia + "px");
  };
  pila.onlostpointercapture = () => pila.style.removeProperty("--arrastre");
  pila.onpointerup = (event) => {
    if (!pila.hasPointerCapture(event.pointerId)) return;
    const distancia = event.clientX - origen;
    if (Math.abs(distancia) > 9) arrastre = true;
    if (Math.abs(distancia) > 35) mostrar(distancia > 0 ? -1 : 1);
  };
  pila.onclick = (event) => {
    if (!event.detail || !arrastre) abrirFicha(fotos[actual]);
  };
}

function animarLugar() {
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger || navigator.connection?.saveData) return;
  gsap.registerPlugin(ScrollTrigger);
  const medios = gsap.matchMedia();
  medios.add("(prefers-reduced-motion: no-preference)", () => {
    gsap
      .timeline({ defaults: { ease: "power3.out" } })
      .from(".lugar-titulo span, .lugar-titulo strong, .lugar-datos", {
        y: 45,
        opacity: 0,
        duration: 0.75,
        stagger: 0.08,
      })
      .from(".lugar-pila", { rotation: 14, yPercent: 30, scale: 0.72, opacity: 0, duration: 0.94 }, 0)
      .from(".lugar-sello", { scale: 1.6, rotation: -40, opacity: 0, duration: 0.48 }, 0.42);

    gsap
      .timeline({
        scrollTrigger: { trigger: ".lugar", start: "top top", end: "bottom top", scrub: 0.45 },
        defaults: { ease: "none", duration: 1 },
      })
      .to(".lugar-cielo", { xPercent: -12, scale: 1.18 }, 0)
      .to(".lugar-andes path", { y: (i) => [-98, -51, -15][i], x: (i) => [45, -45, -80][i] }, 0)
      .to(".lugar-titulo", { xPercent: -18, yPercent: -25 }, 0)
      .to(".lugar-album", { scale: 1.26, rotation: 10, yPercent: -5 }, 0);

    const entrada = (trigger) => ({ trigger, start: "clamp(top 98%)", end: "clamp(top 48%)", scrub: 0.4 });
    gsap.from(".mapa-cabecera", { scrollTrigger: entrada("#mapa"), y: 38 });
    gsap.from("#mapa .croquis", { scrollTrigger: entrada("#mapa"), scale: 0.94 });
    gsap.from("#archivo-titulo", { scrollTrigger: entrada(".archivo-casa"), xPercent: -3, y: 16 });
    gsap.from(".cartel-escena", { scrollTrigger: entrada(".archivo-portada"), scale: 0.82 });
    gsap.from(".visit .carteles a", {
      scrollTrigger: entrada(".visit .carteles"),
      y: 65,
      rotation: (i) => (i - 1) * 6,
      stagger: 0.12,
    });
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  });

  medios.add("(prefers-reduced-motion: no-preference) and (pointer: fine)", () => {
    const escena = $(".lugar");
    const pila = $(".lugar-album");
    gsap.set(pila, { transformPerspective: 950 });
    const girar = gsap.quickTo(pila, "rotationY", { duration: 0.5, ease: "power2.out" });
    const inclinar = gsap.quickTo(pila, "rotationX", { duration: 0.5, ease: "power2.out" });
    escena.onpointermove = (event) => {
      girar((event.clientX / innerWidth - 0.5) * 13);
      inclinar((0.5 - event.clientY / innerHeight) * 10);
    };
    escena.onpointerleave = () => {
      girar(0);
      inclinar(0);
    };
    return () => {
      escena.onpointermove = escena.onpointerleave = null;
    };
  });
}

export function iniciarLugar(data, src) {
  const lugar = $(".postal-fondo");
  const titulo = $(".postal-ciudad", lugar);
  const album = $(".postal-foto", lugar);
  const datos = $(".postal-datos", lugar);
  const historia = $(".postal-al-pie", lugar);
  lugar.className = "escena-interior lugar";
  titulo.className = "lugar-titulo";
  titulo.innerHTML = "<span>Visítanos en</span> <strong>Ibarra</strong>";
  album.className = "lugar-album";
  album.setAttribute("aria-label", "Fotos de la casa");
  iniciarPostales(album, data.products, src);
  datos.className = "lugar-datos";
  $("p", historia).textContent =
    "Desde 1988 servimos helados en Ibarra. Aquí el café se acompaña con humitas, quimbolitos y tamales lojanos.";
  $("#mapa").append(historia);
  lugar.replaceChildren(titulo, album, datos);
  lugar.insertAdjacentHTML("afterbegin", paisaje);
  animarLugar();
  // El módulo local se carga después de situar el ancla en la página original.
  if (["#mapa", "#contacto", "#el-placer-de-saborear"].includes(location.hash)) {
    const destino = $(location.hash);
    requestAnimationFrame(() => destino.scrollIntoView({ behavior: "instant" }));
  }
}
