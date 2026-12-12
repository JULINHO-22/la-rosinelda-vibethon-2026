import { $ } from "./shared.js";

// Centros de las seis fotografías en la composición original del Drive, en porcentajes.
const especialidades = [
  ["affogato", 11.5, 43],
  ["frisky", 28, 61],
  ["waffles", 42.5, 39],
  ["paletas", 57, 54],
  ["ensalada", 73.4, 42],
  ["granizado", 88, 61],
];

export function iniciarCartel(products, reduced) {
  const cartel = $("#el-placer-de-saborear");
  const enlaces = $(".cartel-productos", cartel);
  for (const [id, x, y] of especialidades) {
    const product = products.find((p) => p.id === id);
    if (!product) continue;
    const enlace = document.createElement("a");
    enlace.href = "/catalogo?" + new URLSearchParams({ producto: product.id });
    enlace.style.setProperty("--x", x + "%");
    enlace.style.setProperty("--y", y + "%");
    const nombre = document.createElement("span");
    nombre.className = "cartel-nombre";
    nombre.textContent = product.title;
    const flecha = document.createElement("span");
    flecha.className = "cartel-flecha";
    flecha.setAttribute("aria-hidden", "true");
    flecha.innerHTML = '<svg class="icon red-salida"><use href="#arrow"/></svg>';
    enlace.append(nombre, flecha);
    enlaces.append(enlace);
  }
  $(".cartel-indicacion", cartel).hidden = !enlaces.childElementCount;
  const pausa = $(".cartel-pausa", cartel);
  let activo = !reduced.matches && !navigator.connection?.saveData;
  let visible = false;
  function actualizar() {
    cartel.dataset.animado = String(activo && visible && !document.hidden && !reduced.matches);
    pausa.hidden = reduced.matches;
    const accion = activo ? "Pausar movimiento del cartel" : "Reanudar movimiento del cartel";
    pausa.setAttribute("aria-label", accion);
    pausa.title = accion;
    $("path", pausa).setAttribute("d", activo ? "M7 5v14m9-14v14" : "M7 4l12 8-12 8z");
  }
  pausa.onclick = () => {
    activo = !activo;
    actualizar();
  };
  reduced.addEventListener("change", () => {
    activo = !reduced.matches && !navigator.connection?.saveData;
    actualizar();
  });
  document.addEventListener("visibilitychange", actualizar);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    actualizar();
  }).observe(cartel);
  actualizar();
  if (location.hash === "#" + cartel.id) cartel.scrollIntoView({ behavior: "instant", block: "start" });
}
