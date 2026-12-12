import { $, all } from "./shared.js";
import { copasConEscena, familiasDePortada } from "./portadas-medios.js";

function crearSeleccion(productos, src) {
  const contenedor = $(".ventanas");
  for (const { category, productId, image } of familiasDePortada) {
    const grupo = productos.filter((p) => p.category === category);
    if (!grupo.length) continue;
    const enlace = document.createElement("a");
    enlace.className = "ventana";
    enlace.href = "/catalogo?" + new URLSearchParams({ categoria: category });
    enlace.innerHTML =
      '<img alt="" loading="lazy" /><strong><svg class="icon" aria-hidden="true"><use href="#arrow"/></svg></strong>';
    $("strong", enlace).prepend(category);
    $("img", enlace).src = src(grupo.some((p) => p.id === productId) ? image : grupo[0].image);
    contenedor.append(enlace);
  }
  $(".seleccion").hidden = !contenedor.childElementCount;
}

function crearCarrusel(productos, src, alElegir, permiteMovimiento) {
  const escena = $(".escenario");
  const vitrina = $(".vitrina");
  const titulo = $("h1", vitrina);
  const nombre = (p) => p.title.replace(/^Copa\s+/i, "");
  const total = productos.length;
  const indice = gsap.utils.wrap(0, total);
  const estado = { posicion: 0 };
  const elementos = [];
  const botones = [];
  let actual = 0;
  let gesto;
  let bloquearClick = false;
  let distancia;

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
    if (cambio || !titulo.firstChild) {
      $(".escenario").dataset.sabor = product.id;
      titulo.setAttribute("aria-label", product.title);
      const letras = [...nombre(product)].map((letra) => {
        const parte = document.createElement("span");
        parte.textContent = letra === " " ? "\u00a0" : letra;
        parte.setAttribute("aria-hidden", "true");
        return parte;
      });
      titulo.replaceChildren(...letras);
      if (mover)
        gsap.from(letras, { yPercent: 27, opacity: 0, duration: 0.3, ease: "power3.out", stagger: 0.016 });
      elementos.forEach((el, i) => {
        el.setAttribute("aria-pressed", i === nuevo);
        el.setAttribute("aria-label", (i === nuevo ? "Ver de cerca " : "Mostrar ") + productos[i].title);
        botones[i].setAttribute("aria-pressed", i === nuevo);
      });
      alElegir(product, avance);
    }
    gsap.to(titulo, { x: 0, duration: mover ? 0.28 : 0, ease: "power3.out", overwrite: "auto" });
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
    el.onclick = (event) => {
      if (event.detail && bloquearClick) return;
      if (indice(actual) === i) $(".acercar").click();
      else boton.click();
    };
    elementos.push(el);
    $(".copas").append(el);
  });
  $(".pasos").hidden = $(".pasos-detalle").hidden = $(".sabores").hidden = total < 2;
  for (const b of all(".retroceder", escena)) b.onclick = () => elegir(actual - 1);
  for (const b of all(".avanzar", escena)) b.onclick = () => elegir(actual + 1);
  const detalle = $(".primer-plano", escena);
  const desplazar = gsap.quickSetter(titulo, "x", "px");
  const plano = $(".encuadre", detalle);
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey || $("dialog[open]")) return;
    if (e.key === "Escape" && gesto) return cancelar();
    if (e.key === "Escape" && !detalle.inert) return $(".regresar").click();
    if (e.target !== document.body && !escena.contains(e.target)) return;
    if (total < 2 || window.scrollY > escena.offsetHeight / 2) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      elegir(actual + (e.key === "ArrowRight" ? 1 : -1));
    }
  });

  // El navegador conserva el desplazamiento vertical y el zoom. Solo capturamos
  // el puntero si la primera intención es claramente horizontal.
  let frame = 0;
  function arrastrar() {
    frame = 0;
    if (!gesto?.horizontal || !permiteMovimiento()) return;
    const desplazamiento = gesto.fraccion * distancia;
    if (gesto.detalle) {
      plano.style.transform = "translate3d(" + desplazamiento * 0.26 + "px,0,0)";
      return;
    }
    estado.posicion = actual - gesto.fraccion;
    desplazar(desplazamiento * 0.45);
    dibujar();
  }
  function finalizar(paso) {
    if (!gesto) return;
    const anterior = gesto;
    gesto = null;
    cancelAnimationFrame(frame);
    frame = 0;
    if (!anterior.horizontal) return;
    escena.classList.remove("arrastrando");
    plano.style.transform = "";
    elegir(actual + paso);
  }
  function cancelar() {
    finalizar(0);
  }
  escena.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || total < 2) return;
    bloquearClick = false;
    if (e.target.closest("a,button:not(.copa)")) return;
    gesto = { id: e.pointerId, x: e.clientX, y: e.clientY, detalle: !detalle.inert };
  });
  escena.addEventListener("pointermove", (e) => {
    if (gesto?.id !== e.pointerId) return;
    const dx = e.clientX - gesto.x;
    const dy = e.clientY - gesto.y;
    if (!gesto.horizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.3) return cancelar();
      escena.setPointerCapture(e.pointerId);
      escena.classList.add("arrastrando");
      gsap.killTweensOf(estado);
      gsap.killTweensOf(titulo, "x");
      gesto.horizontal = bloquearClick = true;
    }
    gesto.fraccion = gsap.utils.clamp(-1, 1, dx / distancia);
    if (!frame) frame = requestAnimationFrame(arrastrar);
  });
  escena.addEventListener("pointerup", (e) => {
    if (gesto?.id !== e.pointerId) return;
    const dx = e.clientX - gesto.x;
    finalizar(Math.abs(dx) >= Math.min(70, distancia * 0.22) ? -Math.sign(dx) : 0);
  });
  for (const evento of ["pointercancel", "lostpointercapture"]) {
    escena.addEventListener(evento, (e) => {
      if (e.pointerId === gesto?.id && (evento === "pointercancel" || e.target === escena)) cancelar();
    });
  }
  window.addEventListener("pointerup", cancelar);
  window.addEventListener("blur", cancelar);
  // Una elección por gesto de trackpad, incluida la inercia del sistema.
  let ultimo = -Infinity, suma = 0, decidido = false;
  escena.addEventListener("wheel", (e) => {
    if (total < 2 || e.ctrlKey || e.metaKey || gesto) return;
    if (e.timeStamp - ultimo > 180) {
      suma = 0;
      decidido = false;
    }
    ultimo = e.timeStamp;
    if (decidido) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.5) {
      if (Math.abs(e.deltaY) > 3) decidido = true;
      return;
    }
    suma += e.deltaX * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? distancia : 1);
    if (Math.abs(suma) >= 38) {
      decidido = true;
      elegir(actual + Math.sign(suma));
    }
  }, { passive: true });
  new ResizeObserver(medir).observe(vitrina);
  medir();
  elegir(0, false);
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
  function mostrarProducto() {
    soltarVideo();
    $("h2", cerca).textContent = producto.title;
    $("p", cerca).textContent = producto.description;
    $(".descubrir", cerca).href = "/catalogo?" + new URLSearchParams({ producto: producto.id });
    $("source", cerca).srcset = src("escena-" + producto.id + "-movil.webp");
    $("picture img", cerca).src = src("escena-" + producto.id + ".webp");
    verVideo.hidden = !producto.clip;
    actualizarMovimiento();
  }
  function seleccionar(p, paso) {
    producto = p;
    if (cerca.inert) return;
    mostrarProducto();
    if (puedeAnimar()) {
      gsap.fromTo(".texto-copa h2, .texto-copa p", { x: Math.sign(paso) * 36, opacity: 0.55 },
        { x: 0, opacity: 1, duration: 0.28, ease: "power2.out", overwrite: true });
    }
  }
  function verPlano(detalle) {
    vitrina.inert = detalle;
    cerca.inert = !detalle;
    pausa.hidden = detalle;
    acercar.setAttribute("aria-expanded", String(detalle));
    cerca.classList.toggle("en-detalle", detalle);
    reproducir = detalle && puedeAnimar() && !navigator.connection?.saveData;
    if (detalle) mostrarProducto();
    else {
      soltarVideo();
      actualizarMovimiento();
    }
    (detalle ? $("h2", cerca) : acercar).focus({ preventScroll: true });
  }
  acercar.onclick = () => verPlano(true);
  $(".regresar").onclick = () => verPlano(false);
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
  crearCarrusel(disponibles, src, seleccionar, puedeAnimar);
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
      .from(".rotulo h1 span", { yPercent: 20, opacity: 0, stagger: 0.02, duration: 0.38 }, 0)
      .from(".copa .producto", { scale: 0.86, yPercent: 10, opacity: 0, duration: 0.46, stagger: 0.04 }, 0)
      .from(".fruta img", { scale: 0.6, opacity: 0, duration: 0.44 }, 0);
  }
}
