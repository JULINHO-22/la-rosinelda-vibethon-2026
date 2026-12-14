import { crearMapa } from "./mapa.js";

export async function iniciarMapa(contacto) {
  const respuesta = await fetch("/assets/ibarra.json");
  if (!respuesta.ok) return;
  const datos = await respuesta.json();
  // Si cambia el local, no mostrar el punto de la dirección anterior.
  if (datos.localidad !== contacto.locality || datos.direccion !== contacto.address) return;
  const base = document.querySelector(".croquis");
  const ampliado = document.querySelector("#croquis-ampliado");
  const marco = base.querySelector(".croquis-marco");
  const visor = marco.querySelector(".croquis-visor");
  const pintar = crearMapa(visor.querySelector("canvas"), datos);
  const pin = visor.querySelector(".pin-local");
  const regla = marco.querySelector(".mapa-escala");
  const opcionZona = marco.querySelector(".mapa-region span");
  const reducir = matchMedia("(prefers-reduced-motion: reduce)");
  base.hidden = false;
  const botones = Object.fromEntries([...marco.querySelectorAll("[data-mapa]")].map(b => [b.dataset.mapa, b]));
  const dedos = new Map();
  let ancho, alto, inicial, minimo, maximo, escala;
  let x = 0, y = 0;
  let origenX = 0, origenY = 0;
  let cuadro, vista;

  function presentar(dx, dy, zoom) {
    const px = ancho / 2 + dx, py = alto / 2 + dy;
    pintar(ancho, alto, px, py, zoom);
    pin.style.transform = `translate(${px}px, ${py}px) translate(-50%, -124%)`;
    const metros = [500, 250, 200, 100, 50, 25, 20, 10, 5, 2, 1].find(m => m * zoom <= 115) || 1;
    regla.style.width = metros * zoom + "px";
    regla.textContent = metros + " m";
    Object.assign(visor.dataset, { x: dx, y: dy, escala: zoom });
    vista = { dx, dy, zoom };
  }
  function dibujar(suave = false) {
    const limiteX = datos.radioMetros * escala - ancho / 2;
    const limiteY = datos.radioMetros * escala - alto / 2;
    x = Math.min(limiteX, Math.max(-limiteX, x));
    y = Math.min(limiteY, Math.max(-limiteY, y));
    botones.alejar.disabled = escala <= minimo;
    botones.acercar.disabled = escala >= maximo;
    const titulo = escala < inicial * 0.75 ? "Ver Rosinelda" : "Vista general";
    if (opcionZona.textContent !== titulo) opcionZona.textContent = titulo;
    cancelAnimationFrame(cuadro);
    if (!vista || reducir.matches || !suave) {
      if (!vista || reducir.matches) presentar(x, y, escala);
      else cuadro = requestAnimationFrame(() => presentar(x, y, escala));
      return;
    }
    const antes = vista, inicio = performance.now();
    function animar(t) {
      const k = 1 - Math.pow(1 - Math.min(1, Math.max(0, t - inicio) / 220), 3);
      presentar(antes.dx + (x - antes.dx) * k, antes.dy + (y - antes.dy) * k,
        antes.zoom + (escala - antes.zoom) * k);
      if (k < 1) cuadro = requestAnimationFrame(animar);
    }
    cuadro = requestAnimationFrame(animar);
  }
  function ajustar() {
    const factor = inicial ? escala / inicial : 1;
    const previoX = origenX;
    const previoY = origenY;
    ancho = visor.clientWidth;
    alto = visor.clientHeight;
    if (!ancho || !alto) return;
    origenX = ancho < 620 ? -12 : 0;
    origenY = 18;
    minimo = Math.max(ancho, alto) / (datos.radioMetros * 2);
    inicial = Math.max(0.94, ancho / 1350, minimo * 1.15);
    maximo = Math.max(5, inicial * 2.25);
    const nueva = Math.max(minimo, Math.min(maximo, inicial * factor));
    x = origenX + (x - previoX) * (nueva / (escala || nueva));
    y = origenY + (y - previoY) * (nueva / (escala || nueva));
    escala = nueva;
    dibujar();
  }
  function centrar() {
    x = origenX;
    y = origenY;
    escala = inicial;
    dibujar(true);
  }
  function mover(dx, dy, factor = 1, puntoX = 0, puntoY = 0, suave = false) {
    const nueva = Math.max(minimo, Math.min(maximo, escala * factor));
    x = puntoX + (x - puntoX) * (nueva / escala) + dx;
    y = puntoY + (y - puntoY) * (nueva / escala) + dy;
    escala = nueva;
    dibujar(suave);
  }
  botones.zona.onclick = () => {
    if (escala < inicial * 0.75) return centrar();
    escala = Math.max(minimo, ancho / 2600, alto / 2100);
    x = y = 0;
    dibujar(true);
  };
  botones.acercar.onclick = () => mover(0, 0, 1.3, 0, 0, true);
  botones.alejar.onclick = () => mover(0, 0, 1 / 1.3, 0, 0, true);
  botones.centrar.onclick = centrar;
  botones.ampliar.onclick = () => {
    dedos.clear();
    ampliado.append(marco);
    ampliado.showModal();
    ajustar();
    visor.focus({ preventScroll: true });
  };
  botones.cerrar.onclick = () => ampliado.close();
  ampliado.addEventListener("close", () => {
    dedos.clear();
    base.append(marco);
    ajustar();
    botones.ampliar.focus({ preventScroll: true });
  });

  // El gesto vertical y la rueda recorren la página en la vista normal.
  function gesto() {
    const [a, b = a] = dedos.values();
    return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2,
      distancia: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
  }
  visor.addEventListener("pointerdown", e => {
    if (e.button !== 0 || dedos.size >= (ampliado.open ? 2 : 1)) return;
    visor.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, e);
  });
  visor.addEventListener("pointermove", e => {
    if (!dedos.has(e.pointerId)) return;
    const antes = gesto();
    dedos.set(e.pointerId, e);
    const ahora = gesto();
    const factor = antes.distancia > 1 ? ahora.distancia / antes.distancia : 1;
    const rect = visor.getBoundingClientRect();
    const dx = (ahora.x - antes.x) * ancho / rect.width;
    const dy = e.pointerType === "touch" && !ampliado.open ? 0 : (ahora.y - antes.y) * alto / rect.height;
    if (dx || dy || factor !== 1)
      mover(dx, dy, factor, antes.x - rect.left - ancho / 2, antes.y - rect.top - alto / 2);
  });
  for (const tipo of ["pointerup", "pointercancel", "lostpointercapture"])
    visor.addEventListener(tipo, e => dedos.delete(e.pointerId));
  visor.addEventListener("wheel", e => {
    if (!ampliado.open || e.ctrlKey || e.metaKey || !e.deltaY) return;
    e.preventDefault();
    const rect = visor.getBoundingClientRect();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    mover(0, 0, Math.exp(-delta * 0.002), e.clientX - rect.left - ancho / 2, e.clientY - rect.top - alto / 2);
  }, { passive: false });
  const teclas = new Map([
    ["ArrowLeft", () => mover(60, 0)], ["ArrowRight", () => mover(-60, 0)],
    ["ArrowUp", () => mover(0, 60)], ["ArrowDown", () => mover(0, -60)],
    ["Home", centrar], ["+", botones.acercar.onclick], ["=", botones.acercar.onclick], ["-", botones.alejar.onclick],
  ]);
  visor.addEventListener("keydown", e => {
    if (e.altKey || e.ctrlKey || e.metaKey || !teclas.has(e.key)) return;
    e.preventDefault();
    teclas.get(e.key)();
  });
  ajustar();
  new ResizeObserver(ajustar).observe(visor);
  new MutationObserver(() => dibujar()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
  window.ScrollTrigger?.refresh();
}
