// El dibujo, los rótulos de la ficha y el marcador se mueven en el mismo plano.
export function iniciarCroquis() {
  const base = document.querySelector(".croquis");
  const ampliado = document.querySelector("#croquis-ampliado");
  const marco = base.querySelector(".croquis-marco");
  const visor = marco.querySelector(".croquis-visor");
  const trazo = marco.querySelector(".croquis-trazo");
  const botones = Object.fromEntries([...marco.querySelectorAll("[data-mapa]")].map(b => [b.dataset.mapa, b]));
  const dedos = new Map();
  let ancho, alto, inicial, minimo, maximo, escala;
  let x = 0, y = 0;
  let origenX = 0, origenY = 0;

  function dibujar(suave = false) {
    // El SVG mide 2200 × 1560. Dejar un pequeño margen evita ver sus bordes al arrastrar.
    const limiteX = 1090 * escala - ancho / 2;
    const limiteY = 770 * escala - alto / 2;
    x = Math.min(limiteX, Math.max(-limiteX, x));
    y = Math.min(limiteY, Math.max(-limiteY, y));
    trazo.classList.toggle("suave", suave);
    trazo.style.transform = `translate(${x}px, ${y}px) scale(${escala})`;
    botones.alejar.disabled = escala <= minimo;
    botones.acercar.disabled = escala >= maximo;
  }
  function ajustar() {
    const factor = inicial ? escala / inicial : 1;
    const previoX = origenX;
    const previoY = origenY;
    ancho = visor.clientWidth;
    alto = visor.clientHeight;
    // En un móvil, dejar espacio para los botones y el nombre de la avenida.
    origenX = ancho < 620 ? -20 : 0;
    origenY = ancho < 620 && alto < 460 ? 20 : 0;
    minimo = Math.max(ancho / 2040, alto / 1440, 0.52);
    inicial = Math.max(ancho / 1250, Math.min(alto / 460, ancho / 390, 1.15), minimo * 1.15);
    maximo = inicial * 2.25;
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
    marco.classList.add("croquis-usado");
    dibujar(suave);
  }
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
}
