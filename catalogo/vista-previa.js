// Todas las fotos comparten una sola vista previa y una sola descarga a la vez.
export function crearVistasPrevias(reduced, puedeReproducir) {
  const puntero = matchMedia("(any-hover: hover) and (any-pointer: fine)");
  const conexion = navigator.connection;
  let actual;

  function detener() {
    if (!actual) return;
    const { timer, video } = actual;
    actual = null;
    clearTimeout(timer);
    if (!video) return;
    video.onplaying = video.onerror = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.remove();
  }

  function permitida() {
    return (
      puntero.matches && !reduced.matches && !conexion?.saveData && !document.hidden && puedeReproducir()
    );
  }

  function asociar(foto, url) {
    const salir = () => {
      if (actual?.foto === foto) detener();
    };
    foto.addEventListener("pointerleave", salir);
    foto.addEventListener("pointercancel", salir);
    foto.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" || !permitida()) return;
      detener();
      const seleccion = { foto };
      actual = seleccion;
      // Cruzar la carta de camino a otro producto no debería descargar cada clip.
      seleccion.timer = setTimeout(() => {
        if (!permitida() || !foto.matches(":hover")) return salir();
        const video = document.createElement("video");
        seleccion.video = video;
        video.className = "card-preview";
        video.muted = true;
        video.playsInline = true;
        video.loop = true;
        video.setAttribute("aria-hidden", "true");
        video.onplaying = () => video.classList.add("ready");
        const fallo = () => {
          if (actual === seleccion) detener();
        };
        video.onerror = fallo;
        foto.append(video);
        video.src = url;
        video.play().catch(fallo);
      }, 140);
    });
  }

  function revisarPreferencias() {
    if (actual && !permitida()) detener();
  }
  for (const preferencia of [puntero, reduced, conexion])
    preferencia?.addEventListener("change", revisarPreferencias);
  return { asociar, detener };
}
