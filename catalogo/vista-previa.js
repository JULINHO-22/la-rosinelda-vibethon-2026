// Todas las fotos comparten una sola vista previa y una sola descarga a la vez.
export function crearVistasPrevias(reduced, puedeReproducir, cerrarVideo) {
  const puntero = matchMedia("(any-hover: hover) and (any-pointer: fine)");
  const conexion = navigator.connection;
  const clips = new WeakMap();
  let actual;
  let tactoActivo = false;

  function detener() {
    if (!actual) return;
    const { timer, video } = actual;
    actual = null;
    clearTimeout(timer);
    if (!video) return;
    video.onplaying = video.onerror = video.onended = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    video.remove();
  }

  function permitida(tactil) {
    return (tactil || puntero.matches) && !reduced.matches && !conexion?.saveData && !document.hidden;
  }

  function reproducir(seleccion) {
    if (actual !== seleccion) return;
    const { foto, tactil } = seleccion;
    if (!permitida(tactil) || !puedeReproducir() || (!tactil && !foto.matches(":hover"))) return detener();
    const video = document.createElement("video");
    seleccion.video = video;
    video.className = "card-preview";
    video.muted = video.defaultMuted = true;
    video.playsInline = true;
    video.loop = !tactil;
    video.setAttribute("aria-hidden", "true");
    video.onplaying = () => video.classList.add("ready");
    const finalizar = () => {
      if (actual === seleccion) detener();
    };
    video.onended = video.onerror = finalizar;
    foto.append(video);
    video.src = clips.get(foto);
    video.play().catch(finalizar);
  }

  function activarTacto() {
    tactoActivo = true;
    let gesto;
    let omitirClic;
    const pasivo = { capture: true, passive: true };
    document.addEventListener("pointerdown", (event) => {
      omitirClic = null;
      if (actual && !actual.foto.contains(event.target)) detener();
    }, pasivo);
    document.addEventListener("touchstart", (event) => {
      gesto = null;
      if (event.touches.length !== 1 || !permitida(true)) return;
      const { clientX, clientY } = event.touches[0];
      const origen = event.target.closest(".photo-open");
      if (!origen && event.target.closest("a, button, input, video, dialog")) return;
      gesto = { clientX, clientY, origen };
    }, pasivo);

    // El navegador cancela los eventos de puntero al iniciar el desplazamiento.
    // Los eventos táctiles pasivos dejan que la página conserve el gesto y la inercia.
    document.addEventListener("touchmove", (event) => {
      if (!gesto || event.touches.length !== 1) return;
      const { clientX, clientY } = event.touches[0];
      if (Math.hypot(clientX - gesto.clientX, clientY - gesto.clientY) < 10) return;
      const foto = document.elementFromPoint(clientX, clientY)?.closest(".photo-open");
      if (!clips.has(foto) || foto === gesto.ultima || !permitida(true)) return;
      gesto.ultima = foto;
      omitirClic = gesto.origen;
      if (actual?.tactil && actual.foto === foto) return;
      cerrarVideo();
      const seleccion = { foto, tactil: true };
      actual = seleccion;
      reproducir(seleccion);
    }, pasivo);

    const soltar = () => { gesto = null; };
    document.addEventListener("touchend", soltar, pasivo);
    document.addEventListener("touchcancel", soltar, pasivo);
    // Algunos navegadores emiten también un clic al terminar un deslizamiento corto.
    document.addEventListener("click", (event) => {
      if (event.detail && omitirClic?.contains(event.target)) event.stopPropagation();
      omitirClic = null;
    }, pasivo);
  }

  function asociar(foto, url) {
    if (!tactoActivo) activarTacto();
    clips.set(foto, url);
    const salir = () => {
      if (actual?.foto === foto && !actual.tactil) detener();
    };
    foto.addEventListener("pointerleave", salir);
    foto.addEventListener("pointercancel", salir);
    foto.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" || !permitida(false) || !puedeReproducir()) return;
      detener();
      const seleccion = { foto, tactil: false };
      actual = seleccion;
      // Cruzar la carta de camino a otro producto no debería descargar cada clip.
      seleccion.timer = setTimeout(() => reproducir(seleccion), 140);
    });
  }

  function revisarPreferencias() {
    if (actual && !permitida(actual.tactil)) detener();
  }
  for (const preferencia of [puntero, reduced, conexion])
    preferencia?.addEventListener("change", revisarPreferencias);
  return { asociar, detener };
}
