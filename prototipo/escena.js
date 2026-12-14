import { $, all } from "./shared.js";
import { copasConEscena, familiasActivas } from "./portadas-medios.js";

function crearSeleccion(productos, src) {
  const contenedor = $(".ventanas");
  for (const { category, image } of familiasActivas(productos)) {
    const enlace = document.createElement("a");
    enlace.className = "ventana";
    enlace.href = "/catalogo?" + new URLSearchParams({ categoria: category });
    enlace.innerHTML =
      '<img alt="" loading="lazy" /><strong><svg class="icon" aria-hidden="true"><use href="#arrow"/></svg></strong>';
    $("strong", enlace).prepend(category);
    $("img", enlace).src = src(image);
    contenedor.append(enlace);
  }
  $(".seleccion").hidden = !contenedor.childElementCount;
}

function crearCarrusel(productos, src, alElegir, permiteMovimiento, abrir) {
  const escena = $(".escenario");
  const vitrina = $(".vitrina");
  const titulo = $("h1", vitrina);
  const tipo = $(".tipo-copa", titulo);
  const variedad = $(".nombre-copa", titulo);
  const nombre = (p) => p.title.replace(/^Copa\s+/i, "");
  const total = productos.length;
  const indice = gsap.utils.wrap(0, total);
  const estado = { posicion: 0 };
  const elementos = [];
  const botones = [];
  let actual = 0;
  let distancia;

  // Respetar el ancho disponible con ambas fuentes, incluso si cambia el título en gestión.
  function ajustarNombre() {
    const ancho = titulo.offsetWidth / parseFloat(getComputedStyle(titulo).fontSize);
    if (ancho > 0) titulo.style.setProperty("--ancho-nombre", ancho.toFixed(3));
  }

  function medir() {
    const estrecha = matchMedia("(max-width:700px) and (orientation:portrait)").matches;
    distancia = vitrina.clientWidth * (estrecha ? 0.46 : 0.36);
    dibujar();
  }
  function dibujar() {
    // Al girar, la copa del extremo reaparece por el otro lado.
    elementos.forEach((el, i) => {
      const delta = i - estado.posicion;
      const pos = gsap.utils.wrap(-total / 2, total / 2, delta);
      const fondo = Math.min(Math.abs(pos), 1);
      const angulo = pos * 12 - (1 - fondo) * 4;
      el.style.transform = `translate3d(calc(-50% + ${pos * distancia}px), ${-50 + 5 * fondo}%, 0) rotate(${angulo}deg) scale(${1 - fondo * 0.395})`;
      el.style.opacity = gsap.utils.clamp(0, 1, (1.5 - Math.abs(pos)) * 2);
      el.style.zIndex = Math.round(100 - fondo * 75);
    });
  }
  function elegir(posicion, animar = true) {
    gsap.killTweensOf(estado);
    const nuevo = indice(posicion);
    const product = productos[nuevo];
    const mover = animar && permiteMovimiento() && !vitrina.inert;
    const cambio = nuevo !== indice(actual);
    const avance = posicion - estado.posicion;
    actual = posicion;
    if (cambio || !variedad.firstChild) {
      $(".escenario").dataset.sabor = product.id;
      titulo.setAttribute("aria-label", product.title);
      const corto = nombre(product);
      const prefijo = product.title.slice(0, product.title.length - corto.length).trim();
      if (tipo.textContent !== prefijo) tipo.textContent = prefijo;
      const letras = Array.from(corto, letra => {
        const parte = document.createElement("span");
        parte.textContent = letra;
        return parte;
      });
      variedad.replaceChildren(...letras);
      ajustarNombre();
      if (mover)
        gsap.from(letras, { yPercent: 27, opacity: 0, duration: 0.3, ease: "power3.out", stagger: 0.016 });
      elementos.forEach((el, i) => {
        el.setAttribute("aria-pressed", i === nuevo);
        el.setAttribute("aria-label", (i === nuevo ? "Ver de cerca " : "Mostrar ") + productos[i].title);
        botones[i].setAttribute("aria-pressed", i === nuevo);
      });
      // La guía comparte el área táctil y los gestos del botón de la copa.
      const pista = $(".pista-toque", escena);
      if (pista) elementos[nuevo].append(pista);
      alElegir(product, avance);
    }
    gsap.to(estado, { posicion, duration: mover ? 0.4 : 0, ease: "power3.out", onUpdate: dibujar });
    if (cambio && mover) {
      gsap.fromTo(
        ".fruta img",
        { rotation: avance * 20 },
        { rotation: 0, duration: 0.48, ease: "power3.out", overwrite: "auto" },
      );
    }
  }

  productos.forEach((producto, i) => {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.textContent = nombre(producto);
    boton.setAttribute("aria-label", "Mostrar " + producto.title);
    boton.onclick = () => {
      const paso = indice(i - actual);
      elegir(actual + (paso > total / 2 ? paso - total : paso));
    };
    $(".sabores").append(boton);
    botones.push(boton);
    const el = document.createElement("button");
    el.type = "button";
    el.className = "copa";
    el.innerHTML =
      '<span class="producto"><span class="flotar"><img draggable="false" alt=""/></span></span>';
    const foto = $("img", el);
    foto.fetchPriority = i === 0 ? "high" : "auto";
    foto.onerror = () => {
      foto.onerror = null;
      foto.src = src(producto.image);
    };
    foto.src = src("recorte-" + producto.id + ".webp");
    el.onclick = (e) => {
      if (indice(actual) === i) abrir(e);
      else boton.click();
    };
    elementos.push(el);
    $(".copas").append(el);
  });
  for (const selector of [".pasos", ".pasos-detalle", ".sabores", ".pista-copas"])
    $(selector, escena).hidden = total < 2;
  if (total < 2) $(".copas", escena).removeAttribute("aria-describedby");
  for (const b of all(".retroceder", escena)) b.onclick = () => elegir(actual - 1);
  for (const b of all(".avanzar", escena)) b.onclick = () => elegir(actual + 1);
  const detalle = $(".primer-plano", escena);
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || $("dialog[open]")) return;
    if (escena.classList.contains("arrastrando")) return;
    if (e.key === "Escape" && !detalle.inert) return $(".regresar").click();
    if (e.target !== document.body && !escena.contains(e.target)) return;
    if (total < 2 || window.scrollY > escena.offsetHeight / 2) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      elegir(actual + (e.key === "ArrowRight" ? 1 : -1));
    }
  });

  new ResizeObserver(medir).observe(vitrina);
  medir();
  elegir(0, false);
  document.fonts.ready.then(ajustarNombre);
  if (total < 2) return null;

  let inicio;
  const moverTitulo = gsap.quickSetter(titulo, "x", "px");
  return {
    empezar() {
      gsap.killTweensOf(estado);
      gsap.killTweensOf(titulo, "x");
      inicio = estado.posicion;
      return distancia;
    },
    avanzar(fraccion) {
      if (!permiteMovimiento()) return;
      estado.posicion = inicio - fraccion;
      moverTitulo(fraccion * distancia * 0.42);
      dibujar();
    },
    terminar(sentido) {
      gsap.to(titulo, { x: 0, duration: permiteMovimiento() ? 0.28 : 0, ease: "power3.out" });
      elegir(actual - sentido);
    },
    umbral: 68,
  };
}

// Se elige la acción al comenzar el gesto. Cambiar de zona durante el arrastre
// nunca cambia de acción. El desplazamiento vertical y la pinza siguen nativos.
function activarGesto(escena, accionPara) {
  let gesto;
  let bloquearClick = false;
  let frame = 0;
  let temporizador;
  let ultimaRueda = -Infinity;
  let ruedaResuelta = false;

  function dibujar() {
    frame = 0;
    if (gesto?.horizontal)
      gesto.accion.avanzar(gsap.utils.clamp(-1, 1, gesto.dx / gesto.recorrido));
  }
  function mover(dx) {
    if (!gesto.horizontal) {
      gesto.horizontal = true;
      gesto.recorrido = gesto.accion.empezar();
      escena.classList.add("arrastrando");
    }
    gesto.dx = dx;
    if (!frame) frame = requestAnimationFrame(dibujar);
  }
  function finalizar(cancelado = false) {
    const anterior = gesto;
    gesto = null;
    clearTimeout(temporizador);
    cancelAnimationFrame(frame);
    frame = 0;
    if (!anterior?.horizontal) return;
    escena.classList.remove("arrastrando");
    const umbral = Math.min(anterior.rueda ? 44 : anterior.accion.umbral, anterior.recorrido * 0.22);
    const confirmado = !cancelado && Math.abs(anterior.dx) >= umbral;
    anterior.accion.terminar(confirmado ? Math.sign(anterior.dx) : 0);
  }
  const cancelar = () => finalizar(true);
  escena.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary) return cancelar();
    if (e.button !== 0) return;
    if (gesto) cancelar();
    bloquearClick = false;
    if (e.target.closest("a,button:not(.copa,.acercar)")) return;
    gesto = { id: e.pointerId, x: e.clientX, y: e.clientY, accion: accionPara(e) };
  });
  escena.addEventListener("pointermove", (e) => {
    if (gesto?.id !== e.pointerId) return;
    const dx = e.clientX - gesto.x;
    const dy = e.clientY - gesto.y;
    if (!gesto.horizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.3) return cancelar();
      escena.setPointerCapture(e.pointerId);
      bloquearClick = true;
    }
    mover(dx);
  });
  escena.addEventListener("pointerup", (e) => {
    if (gesto?.id !== e.pointerId) return;
    gesto.dx = e.clientX - gesto.x;
    finalizar();
  });
  escena.addEventListener("click", (e) => {
    if (bloquearClick && e.detail) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  for (const evento of ["pointercancel", "lostpointercapture"]) {
    escena.addEventListener(evento, (e) => {
      if (gesto?.id === e.pointerId && (evento === "pointercancel" || e.target === escena)) cancelar();
    });
  }
  window.addEventListener("pointerup", (e) => {
    if (gesto?.id === e.pointerId) cancelar();
  });
  window.addEventListener("blur", cancelar);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && gesto?.horizontal) {
      e.preventDefault();
      cancelar();
    }
  }, true);

  // Una ráfaga del panel táctil incluye inercia. Confirmar una sola vez al
  // soltar, o antes si se ha recorrido el ancho de la transición.
  escena.addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.metaKey || (gesto && !gesto.rueda)) return;
    if (e.timeStamp - ultimaRueda > 190) ruedaResuelta = false;
    ultimaRueda = e.timeStamp;
    if (ruedaResuelta) return;
    if (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.5) {
      if (Math.abs(e.deltaY) > 3) {
        if (gesto?.rueda) cancelar();
        ruedaResuelta = true;
      }
      return;
    }
    const delta = e.deltaX || (e.shiftKey ? e.deltaY : 0);
    if (!delta) return;
    gesto ??= { rueda: true, dx: 0, accion: accionPara(e) };
    const dx = gesto.dx - delta * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 360 : 1);
    gesto.dx = dx;
    if (gesto.horizontal || Math.abs(dx) > 6) mover(dx);
    clearTimeout(temporizador);
    const confirmar = () => {
      ruedaResuelta = true;
      finalizar();
    };
    if (Math.abs(dx) >= gesto.recorrido) confirmar();
    else temporizador = setTimeout(confirmar, 110);
  }, { passive: true });
}

export function iniciarPortada(productos, src) {
  crearSeleccion(productos, src);
  const disponibles = productos.filter((p) => p.hero && copasConEscena.includes(p.id));
  if (!disponibles.length) {
    $(".viaje").hidden = true;
    $("#top").style.background = "var(--cereza)";
    return;
  }
  const reducido = matchMedia("(prefers-reduced-motion: reduce)");
  const escena = $(".escenario");
  const vitrina = $(".vitrina");
  const cerca = $(".primer-plano");
  const video = $("video", cerca);
  const verVideo = $(".reproducir");
  const acercar = $(".acercar");
  const pausa = $(".pausar");
  let producto;
  let pausado = false;
  let visible = false;
  let reproducir = false;
  const puedeAnimar = () => !reducido.matches && !pausado;
  const etiqueta = () => {
    verVideo.textContent = video.paused ? "Ver video" : "Pausar video";
  };
  video.onplaying = () => {
    if (video.paused || cerca.inert) return;
    video.classList.add("en-pantalla");
    etiqueta();
  };
  video.onpause = etiqueta;
  video.onerror = () => {
    video.classList.remove("en-pantalla");
    verVideo.textContent = "Reintentar video";
  };
  function actualizarMovimiento() {
    const activo = visible && !document.hidden && !$("dialog[open]");
    escena.classList.toggle("en-reposo", !activo || !puedeAnimar() || vitrina.inert);
    if (!activo || cerca.inert || !reproducir || !producto?.clip) {
      video.pause();
      return;
    }
    if (!video.hasAttribute("src") || video.error) video.src = src("cine-" + producto.id + ".mp4");
    if (video.paused) video.play().catch(etiqueta);
  }
  function soltarVideo() {
    video.pause();
    video.classList.remove("en-pantalla");
    if (video.hasAttribute("src")) {
      video.removeAttribute("src");
      video.load();
    }
    etiqueta();
  }
  // El primer plano se prepara solo al pedirlo. Deslizar la carta o cambiar
  // de copa en la vitrina no descarga ni decodifica ninguna película.
  let ficha;
  function prepararFicha() {
    if (ficha === producto) return;
    ficha = producto;
    $("h2", cerca).textContent = producto.title;
    $("p", cerca).textContent = producto.description;
    $(".descubrir", cerca).href = "/catalogo?" + new URLSearchParams({ producto: producto.id });
    $("source", cerca).srcset = src("escena-" + producto.id + "-movil.webp");
    $("picture img", cerca).src = src("escena-" + producto.id + ".webp");
    verVideo.hidden = !producto.clip;
  }
  function seleccionar(p, paso) {
    producto = p;
    if (cerca.inert) return;
    soltarVideo();
    prepararFicha();
    actualizarMovimiento();
    if (puedeAnimar()) {
      gsap.fromTo(".texto-copa h2, .texto-copa p", { x: Math.sign(paso) * 36, opacity: 0.55 },
        { x: 0, opacity: 1, duration: 0.28, ease: "power2.out", overwrite: true });
    }
  }
  // Esta línea de tiempo nunca se vincula al desplazamiento de la página.
  // El recorte se acerca primero. El cartel y la película comparten encuadre.
  const camara = gsap.timeline({
    paused: true,
    defaults: { ease: "none" },
    onUpdate() {
      // El fundido termina aunque se detenga el gesto entre los dos encuadres.
      const progreso = this.progress();
      if (progreso > 0.61 || progreso < 0.55)
        cerca.classList.toggle("en-foco", progreso > 0.61);
    },
  })
    .to(".copas", { scale: 1.94, rotation: 3, duration: 0.8 }, 0)
    .to(".frutas", { scale: 1.56, yPercent: -18, opacity: 0, duration: 0.55 }, 0)
    .to(".rotulo h1", { yPercent: -44, scale: 1.1, duration: 0.5 }, 0)
    .to(".rotulo", { opacity: 0, duration: 0.38 }, 0)
    .to([".sabores", ".pista-copas", ".mandos .descubrir", ".pasos", pausa], { opacity: 0, duration: 0.28 }, 0)
    .to(["#pista-video", ".avance-video"], { opacity: 0, duration: 0.18 }, 0)
    .to(".riel", { xPercent: 100, duration: 0.67 }, 0)
    .to(acercar, { opacity: 0, duration: 0.1 }, 0.57)
    .fromTo(".encuadre", { scale: 1.12 }, { scale: 1, duration: 0.65 }, 0.35)
    .fromTo(".texto-copa", { opacity: 0 }, { opacity: 1, duration: 0.28 }, 0.65)
    .fromTo(".barra-detalle", { opacity: 0 }, { opacity: 1, duration: 0.18 }, 0.82);
  let origen;
  let base;
  let animacion;
  const detalleAbierto = () => vitrina.inert;
  function verPlano(detalle, enfocar = false) {
    animacion?.kill();
    escena.classList.remove("en-video");
    if (detalle !== detalleAbierto()) {
      if (detalle) {
        origen = vitrina.contains(document.activeElement) ? document.activeElement : acercar;
        $(".pista-toque", escena)?.remove();
        prepararFicha();
      }
      vitrina.inert = detalle;
      cerca.inert = !detalle;
      pausa.hidden = detalle;
      acercar.setAttribute("aria-expanded", String(detalle));
      cerca.classList.toggle("en-detalle", detalle);
      reproducir = detalle && puedeAnimar() && !navigator.connection?.saveData;
      actualizarMovimiento();
    }
    const destino = detalle ? 1 : 0;
    const recorrido = Math.abs(destino - camara.progress());
    const acabar = () => {
      if (!detalle) soltarVideo();
      escena.classList.toggle("en-video", detalle);
      if (enfocar) (detalle ? $("h2", cerca) : origen || acercar).focus({ preventScroll: true });
    };
    if (!puedeAnimar() || recorrido < 0.001) {
      camara.progress(destino, false);
      acabar();
      return;
    }
    animacion = gsap.to(camara, {
      progress: destino,
      duration: (detalle ? 0.68 : 0.52) * Math.sqrt(recorrido),
      ease: recorrido > 0.95 ? "power1.inOut" : "power2.out",
      onComplete: acabar,
    });
  }
  const zoom = {
    empezar() {
      animacion?.kill();
      base = camara.progress();
      escena.classList.remove("en-video");
      if (detalleAbierto()) return Math.min(360, escena.clientWidth * 0.43);
      prepararFicha();
      return $(".riel", acercar).offsetWidth / 0.67;
    },
    avanzar(fraccion) {
      if (!puedeAnimar()) return;
      const destino = detalleAbierto() ? 0 : 1;
      camara.progress(base + (destino - base) * Math.abs(fraccion));
    },
    terminar(sentido) {
      verPlano(sentido ? !detalleAbierto() : detalleAbierto());
    },
    umbral: 32,
  };
  acercar.onclick = (e) => verPlano(true, e.detail === 0);
  $(".regresar").onclick = (e) => verPlano(false, e.detail === 0);
  verVideo.onclick = () => {
    reproducir = video.paused;
    actualizarMovimiento();
  };
  pausa.onclick = () => {
    pausado = !pausado;
    pausa.setAttribute("aria-label", pausado ? "Reanudar movimiento" : "Pausar movimiento");
    $("path", pausa).setAttribute("d", pausado ? "M5 3v14l12-7Z" : "M4 3h4v14H4zm8 0h4v14h-4z");
    actualizarMovimiento();
  };
  const carrusel = crearCarrusel(disponibles, src, seleccionar, puedeAnimar, acercar.onclick);
  activarGesto(escena, (e) => {
    if (!carrusel || detalleAbierto() || acercar.contains(e.target) || (e.type === "wheel" && e.shiftKey))
      return zoom;
    return carrusel;
  });
  for (const img of all("[data-fruta]")) img.src = src("escena-fruta-" + img.dataset.fruta + ".webp");
  // Una franja cubierta por la cabecera fija no justifica decodificar el vídeo.
  const umbralVisible = 0.1;
  new IntersectionObserver(([entrada]) => {
    visible = entrada.intersectionRatio >= umbralVisible;
    actualizarMovimiento();
  }, { threshold: umbralVisible }).observe(escena);
  document.addEventListener("visibilitychange", actualizarMovimiento);
  reducido.addEventListener("change", () => {
    if (reducido.matches) reproducir = false;
    actualizarMovimiento();
  });
  const observarDialogos = new MutationObserver(actualizarMovimiento);
  for (const dialog of all("dialog"))
    observarDialogos.observe(dialog, { attributes: true, attributeFilter: ["open"] });

  if (!reducido.matches && !window.scrollY) {
    gsap.timeline({ defaults: { ease: "power3.out" } })
      .from(".rotulo .nombre-copa span", { yPercent: 20, opacity: 0, stagger: 0.02, duration: 0.38 }, 0)
      .from(".copa .producto", { scale: 0.86, yPercent: 10, opacity: 0, duration: 0.46, stagger: 0.04 }, 0)
      .from(".fruta img", { scale: 0.6, opacity: 0, duration: 0.44 }, 0);
  }
}
