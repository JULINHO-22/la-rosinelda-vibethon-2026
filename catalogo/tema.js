// Se ejecuta antes de pintar la página para evitar un destello claro al navegar.
(() => {
  const raiz = document.documentElement;
  const clave = "rosinelda.tema.v1";
  const sistema = matchMedia("(prefers-color-scheme: dark)");
  const movimiento = matchMedia("(prefers-reduced-motion: no-preference)");
  const barra = document.querySelector('meta[name="theme-color"]');
  const colorOriginal = barra?.content;
  let preferencia, botones = [];
  function leer() {
    try {
      const valor = localStorage.getItem(clave);
      preferencia = ["claro", "oscuro"].includes(valor) ? valor : null;
    } catch { /* Sin almacenamiento, la elección dura lo que dura la página. */ }
    aplicar();
  }
  function aplicar() {
    const tema = preferencia || (sistema.matches ? "oscuro" : "claro");
    raiz.dataset.tema = tema;
    if (barra) barra.content = tema === "oscuro" ? "#201316" : colorOriginal;
    for (const boton of botones) {
      boton.title = tema === "oscuro" ? "Activar modo claro" : "Activar modo oscuro";
      boton.setAttribute("aria-label", boton.title);
    }
  }
  function cambiar(evento) {
    preferencia = raiz.dataset.tema === "oscuro" ? "claro" : "oscuro";
    try { localStorage.setItem(clave, preferencia); } catch {}
    if (!document.startViewTransition || !movimiento.matches || raiz.classList.contains("cambio-tema")) {
      aplicar();
      return;
    }
    const { x, y, width, height } = evento.currentTarget.getBoundingClientRect();
    raiz.style.setProperty("--origen-tema", (x + width / 2) + "px " + (y + height / 2) + "px");
    raiz.classList.add("cambio-tema");
    const transicion = document.startViewTransition(aplicar);
    transicion.finished.finally(() => {
      raiz.classList.remove("cambio-tema");
      raiz.style.removeProperty("--origen-tema");
    });
  }
  leer();
  sistema.addEventListener("change", aplicar);
  window.addEventListener("storage", e => { if (e.key === clave || e.key === null) leer(); });
  window.addEventListener("pageshow", e => { if (e.persisted) leer(); });
  document.addEventListener("DOMContentLoaded", () => {
    botones = document.querySelectorAll("button.tema");
    for (const boton of botones) {
      boton.innerHTML = `<svg viewBox="0 0 24 24" width="23" height="23" aria-hidden="true" fill="none"
        stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
        <g class="luna"><path d="M20.8 14.4A9 9 0 0 1 9.6 3.2a9 9 0 1 0 11.2 11.2Z"/>
          <path d="M17 2v6m-3-3h6m-7 4v2m-1-1h2"/></g>
        <g class="sol"><circle cx="12" cy="12" r="4.5" fill="currentColor"/>
          <path d="M12 1.5V4m0 16v2.5M1.5 12H4m16 0h2.5M4.6 4.6l1.8 1.8m11.2 11.2 1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/></g>
      </svg>`;
      boton.addEventListener("click", cambiar);
    }
    aplicar();
  });
})();
