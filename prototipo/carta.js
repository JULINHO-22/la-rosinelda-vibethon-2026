import { rotularOrigen } from "./contacto.js";

// Se conserva la carta de la tienda. El filtro existente sustituye las muestras
// y actualiza el recuento después de determinar qué productos son visibles.
export function iniciarCarta(data, src) {
  const carta = document.querySelector(".catalog");
  const cabecera = carta.querySelector(".page-heading");
  const texto = cabecera.querySelector(".catalog-heading-text");
  const titulo = texto.querySelector("h2");
  const galeria = cabecera.querySelector(".catalog-samples");
  const lista = carta.querySelector(".products");
  cabecera.classList.add("escena-interior");
  carta.classList.add("carta-estudio");

  const origen = document.createElement("div");
  origen.className = "origen-carta";
  rotularOrigen(origen, data.contact);
  texto.prepend(origen);

  const frutas = ["cereza", "frutilla", "kiwi"].map((nombre) => {
    const capa = document.createElement("div");
    capa.className = "aire-carta " + nombre;
    const fruta = new Image();
    fruta.src = src("escena-fruta-" + nombre + ".webp");
    fruta.alt = "";
    capa.append(fruta);
    cabecera.append(capa);
    return capa;
  });

  const { gsap, ScrollTrigger } = window;
  const destino = lista.querySelector(".linked-product");
  // El enlace a un producto se resolvió antes de dar a la cabecera su altura final.
  if (destino) destino.scrollIntoView({ behavior: "instant", block: "nearest" });
  if (!gsap || !ScrollTrigger || navigator.connection?.saveData) return;
  gsap.registerPlugin(ScrollTrigger);

  gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
    const viaje = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: cabecera, start: "top top", end: "bottom top", scrub: 0.32 },
    });
    viaje
      .to(texto, { yPercent: 43, xPercent: -5, scale: 1.14 }, 0)
      .to(galeria, { yPercent: 27, scale: 1.29, rotation: -3 }, 0)
      .to(frutas, { yPercent: (i) => (i === 1 ? -174 : 91), rotation: 49, scale: 1.42 }, 0);

    let entrada;
    const pausa = cabecera.querySelector(".catalog-motion");
    function sincronizarPausa() {
      if (cabecera.hasAttribute("data-motion-paused")) {
        entrada?.progress(1);
        viaje.scrollTrigger.disable(false);
      } else {
        viaje.scrollTrigger.enable();
      }
    }
    pausa.addEventListener("click", sincronizarPausa);

    function cambiarMuestras() {
      entrada?.kill();
      const nombre = titulo.textContent;
      titulo.setAttribute("aria-label", nombre);
      const letras = [...nombre].map((letra, i) => {
        const parte = document.createElement("span");
        parte.textContent = letra;
        parte.style.setProperty("--orden", i);
        parte.setAttribute("aria-hidden", "true");
        return parte;
      });
      titulo.replaceChildren(...letras);
      if (cabecera.hasAttribute("data-motion-paused")) return;
      const muestras = [...galeria.children];
      const centro = (muestras.length - 1) / 2;
      entrada = gsap.timeline({ defaults: { ease: "power3.out" } });
      entrada.from(letras, { yPercent: 33, rotation: -4, opacity: 0, duration: 0.48, stagger: 0.025 }).from(
        muestras,
        {
          xPercent: (i) => (centro - i) * 68,
          yPercent: 20,
          scale: 0.74,
          opacity: 0,
          duration: 0.67,
          stagger: { each: 0.055, from: "center" },
          clearProps: "transform,opacity",
        },
        0,
      );
    }

    let productos;
    function encuadrarFotos() {
      productos?.revert();
      // Un disparador por producto visible. El vídeo y los controles quedan
      // fuera del recorte ampliado de la foto, también en las vistas alternativas.
      productos = gsap.context(() => {
        for (const ficha of lista.querySelectorAll("li:not([hidden])")) {
          const foto = ficha.querySelector(".photo");
          gsap
            .timeline({
              scrollTrigger: { trigger: ficha, start: "top bottom", end: "bottom top", scrub: 0.28 },
            })
            .from(ficha, { scale: 0.88, y: 24, duration: 0.25, ease: "power2.out" }, 0)
            .fromTo(
              foto,
              { scale: 1.15, yPercent: -5 },
              { scale: 1.09, yPercent: 4, ease: "none", duration: 1 },
              0,
            );
        }
      });
    }
    cambiarMuestras();
    encuadrarFotos();
    const muestras = new MutationObserver(cambiarMuestras);
    muestras.observe(galeria, { childList: true });
    const filtros = new MutationObserver(encuadrarFotos);
    filtros.observe(texto.querySelector("p"), { childList: true });

    return () => {
      pausa.removeEventListener("click", sincronizarPausa);
      filtros.disconnect();
      muestras.disconnect();
      productos?.revert();
      entrada?.kill();
      titulo.removeAttribute("aria-label");
      titulo.textContent = titulo.textContent;
      gsap.set(galeria.children, { clearProps: "transform,opacity" });
    };
  });
}
