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
      gsap.set(el, {
        x: pos * distancia,
        xPercent: -50,
        yPercent: -50 + 5 * fondo,
        rotation: angulo,
        "--nivel": -angulo + "deg",
        scale: 1 - fondo * 0.395,
        opacity: gsap.utils.clamp(0, 1, (1.5 - Math.abs(pos)) * 2),
        zIndex: Math.round(100 - fondo * 75),
      });
    });
  }
  function elegir(posicion, animar = true) {
    gsap.killTweensOf(estado);
    const nuevo = indice(posicion);
    const product = productos[nuevo];
    const mover = animar && permiteMovimiento();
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
        gsap.from(letras, { yPercent: 27, opacity: 0, duration: 0.44, ease: "power3.out", stagger: 0.024 });
      elementos.forEach((el, i) => {
        el.setAttribute("aria-pressed", i === nuevo);
        el.setAttribute("aria-label", (i === nuevo ? "Ver de cerca " : "Mostrar ") + productos[i].title);
        botones[i].setAttribute("aria-pressed", i === nuevo);
      });
      alElegir(product);
    }
    gsap.to(titulo, { x: 0, duration: mover ? 0.45 : 0, ease: "power3.out", overwrite: "auto" });
    gsap.to(estado, { posicion, duration: mover ? 0.68 : 0, ease: "power3.out", onUpdate: dibujar });
    if (cambio && mover) {
      gsap.fromTo(
        ".fruta img",
        { rotation: avance * 20 },
        { rotation: 0, duration: 0.95, ease: "power3.out", overwrite: "auto" },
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
  $(".pasos").hidden = total < 2;
  $(".sabores").hidden = total < 2;
  $(".retroceder").onclick = () => elegir(actual - 1);
  $(".avanzar").onclick = () => elegir(actual + 1);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && gesto) cancelar();
    if (event.altKey || event.metaKey || event.ctrlKey || $("dialog[open]") || vitrina.inert || total < 2)
      return;
    if (event.target !== document.body && !vitrina.contains(event.target)) return;
    if (window.scrollY > vitrina.offsetHeight / 2) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      elegir(actual + (event.key === "ArrowRight" ? 1 : -1));
    }
  });
  function cancelar() {
    if (!gesto) return;
    gesto = null;
    // Un gesto vertical nativo no desplazó las copas. No volver a dibujarlas
    // mientras el navegador está desplazando el escenario.
    if (!bloquearClick) return;
    vitrina.classList.remove("arrastrando");
    elegir(actual);
  }
  vitrina.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest(".mandos,.pasos") || total < 2) return;
    bloquearClick = false;
    gesto = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  vitrina.addEventListener("pointermove", (e) => {
    if (gesto?.id !== e.pointerId) return;
    const dx = e.clientX - gesto.x;
    const dy = e.clientY - gesto.y;
    if (!bloquearClick) {
      if (Math.abs(dx) + Math.abs(dy) < 7) return;
      if (Math.abs(dy) > Math.abs(dx)) return cancelar();
      vitrina.setPointerCapture(e.pointerId);
      vitrina.classList.add("arrastrando");
      gsap.killTweensOf(estado);
      gsap.killTweensOf(titulo, "x");
      bloquearClick = true;
    }
    const fraccion = gsap.utils.clamp(-1, 1, dx / distancia);
    estado.posicion = actual - fraccion;
    gsap.set(titulo, { x: fraccion * distancia * 0.52 });
    dibujar();
  });
  vitrina.addEventListener("pointerup", (e) => {
    if (gesto?.id !== e.pointerId) return;
    gesto = null;
    vitrina.classList.remove("arrastrando");
    if (!bloquearClick) return;
    const avance = estado.posicion - actual;
    elegir(actual + (Math.abs(avance) > 0.22 ? Math.sign(avance) : 0));
  });
  vitrina.addEventListener("pointercancel", (e) => {
    if (e.pointerId === gesto?.id) cancelar();
  });
  vitrina.addEventListener("lostpointercapture", (e) => {
    if (e.target === vitrina && e.pointerId === gesto?.id) cancelar();
  });
  window.addEventListener("pointerup", cancelar);
  window.addEventListener("blur", cancelar);
  window.addEventListener("resize", medir);
  medir();
  elegir(0, false);
}

export function iniciarPortada(productos, src) {
  gsap.registerPlugin(ScrollTrigger);
  crearSeleccion(productos, src);
  const disponibles = productos.filter((p) => p.hero && copasConEscena.includes(p.id));
  if (!disponibles.length) {
    $(".viaje").hidden = true;
    document.querySelector("#top").style.background = "var(--cereza)";
    return;
  }
  const reducido = matchMedia("(prefers-reduced-motion: reduce)");
  const vitrina = $(".vitrina");
  const viaje = $(".viaje");
  const cerca = $(".primer-plano");
  const video = $("video", cerca);
  const verVideo = $(".reproducir");
  const pausa = $(".pausar");
  let pelicula;
  let precarga;
  let reproducir = !reducido.matches && !navigator.connection?.saveData;
  let pausado = false;
  let visible = false;
  let flotacion;
  let focoPendiente;
  const puedeAnimar = () => !reducido.matches && !pausado;
  const etiquetaVideo = () => {
    verVideo.textContent = video.paused ? "Ver video" : "Pausar video";
  };
  video.onplaying = () => {
    video.classList.add("en-pantalla");
    etiquetaVideo();
  };
  video.onpause = etiquetaVideo;
  video.onerror = () => {
    video.classList.remove("en-pantalla");
    verVideo.hidden = true;
  };
  function prepararVideo() {
    clearTimeout(precarga);
    if (reproducir && pelicula && !document.hidden && !video.hasAttribute("src")) video.src = pelicula;
  }
  function actualizarMovimiento() {
    const activo = !document.hidden && !$("dialog[open]");
    flotacion?.paused(!activo || !puedeAnimar() || vitrina.inert);
    if (!activo || !visible || !reproducir || !cerca.classList.contains("con-video") || !pelicula) {
      video.pause();
      return;
    }
    prepararVideo();
    if (video.paused) video.play().catch(etiquetaVideo);
  }
  function seleccionar(p) {
    clearTimeout(precarga);
    $("h2", cerca).textContent = p.title;
    $("p", cerca).textContent = p.description;
    $(".descubrir", cerca).href = "/catalogo?" + new URLSearchParams({ producto: p.id });
    $("source", cerca).srcset = src("escena-" + p.id + "-movil.webp");
    $("picture img", cerca).src = src("escena-" + p.id + ".webp");
    video.classList.remove("en-pantalla");
    video.pause();
    if (video.hasAttribute("src")) {
      video.removeAttribute("src");
      video.load();
    }
    pelicula = p.clip && src("cine-" + p.id + ".mp4");
    verVideo.hidden = !pelicula;
    // Dejar pasar las imágenes iniciales y los cambios rápidos de copa. Si la
    // conexión es lenta, esperar al gesto. En ahorro de datos solo se carga a petición.
    if (pelicula && reproducir && !["slow-2g", "2g", "3g"].includes(navigator.connection?.effectiveType)) {
      precarga = setTimeout(prepararVideo, 300);
    }
    actualizarMovimiento();
  }
  crearCarrusel(disponibles, src, seleccionar, puedeAnimar);
  for (const img of all("[data-fruta]")) img.src = src("escena-fruta-" + img.dataset.fruta + ".webp");
  const recorrido = () => viaje.offsetHeight - vitrina.offsetHeight;
  const moverHasta = (y) => window.scrollTo({ top: y, behavior: puedeAnimar() ? "smooth" : "instant" });
  function verPlano(detalle, teclado) {
    focoPendiente = teclado ? (detalle ? $("h2", cerca) : $(".acercar")) : null;
    moverHasta(detalle ? recorrido() : 0);
    if (reducido.matches) focoPendiente?.focus({ preventScroll: true });
  }
  $(".acercar").onclick = (e) => verPlano(true, e.detail === 0);
  $(".regresar").onclick = (e) => verPlano(false, e.detail === 0);
  verVideo.onclick = () => {
    reproducir = video.paused;
    cerca.classList.add("con-video");
    actualizarMovimiento();
  };
  pausa.onclick = () => {
    pausado = !pausado;
    pausa.setAttribute("aria-label", pausado ? "Reanudar movimiento" : "Pausar movimiento");
    $("path", pausa).setAttribute("d", pausado ? "M5 3v14l12-7Z" : "M4 3h4v14H4zm8 0h4v14h-4z");
    reproducir = !pausado && !navigator.connection?.saveData;
    actualizarMovimiento();
  };
  new IntersectionObserver(([entrada]) => {
    visible = entrada.isIntersecting;
    actualizarMovimiento();
  }).observe(cerca);
  document.addEventListener("visibilitychange", actualizarMovimiento);
  const observarDialogos = new MutationObserver(actualizarMovimiento);
  for (const dialog of all("dialog"))
    observarDialogos.observe(dialog, { attributes: true, attributeFilter: ["open"] });

  function modoDetalle(detalle) {
    cerca.inert = !detalle && !reducido.matches;
    vitrina.inert = detalle && !reducido.matches;
    pausa.hidden = vitrina.inert;
    actualizarMovimiento();
  }
  gsap.matchMedia().add(
    {
      normal: "(prefers-reduced-motion: no-preference)",
      reducido: "(prefers-reduced-motion: reduce)",
      movil: "(max-width:700px)",
      horizontal: "(max-height:575px) and (orientation:landscape)",
    },
    ({ conditions }) => {
      cerca.classList.remove("con-video", "en-detalle");
      modoDetalle(false);
      if (conditions.reducido) {
        reproducir = false;
        actualizarMovimiento();
        return;
      }
      const movil = conditions.movil && !conditions.horizontal;
      const carteles = all(".copa");
      let entrada;
      const dx = gsap.quickTo(".reflejo", "xPercent", { duration: 0.82, ease: "power2.out" });
      const dy = gsap.quickTo(".reflejo", "yPercent", { duration: 0.82, ease: "power2.out" });
      function iluminar(e) {
        if (e.pointerType !== "mouse" || pausado || vitrina.inert) return;
        dx((e.clientX / window.innerWidth - 0.5) * 90);
        dy((e.clientY / window.innerHeight - 0.5) * 68);
      }
      vitrina.addEventListener("pointermove", iluminar);
      flotacion = gsap
        .timeline({ repeat: -1, yoyo: true, defaults: { ease: "sine.inOut" } })
        .to(".flotar", { yPercent: -2.8, rotation: 2.3, stagger: 0.31, duration: 2.9 }, 0)
        .to(".rotulo h1", { yPercent: 3.5, scale: 1.018, duration: 3.5 }, 0)
        .to(".fruta", { yPercent: -28, stagger: 0.2, duration: 3 }, 0)
        .to(".acercar svg", { x: 6, duration: 1.5, repeat: 1, yoyo: true }, 0);
      actualizarMovimiento();

      // El escenario se queda en la ventana. Cada plano interno recorre una distancia propia.
      const camara = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: viaje,
          start: "top top",
          end: () => "+=" + recorrido(),
          scrub: 0.12,
          onEnter: () => {
            // Si el visitante se adelanta a la precarga, dar prioridad al gesto.
            prepararVideo();
            if (entrada?.isActive()) entrada.timeScale(3);
          },
        },
        onUpdate: () => {
          const avance = camara.progress();
          const detalle = avance > 0.62;
          if (detalle !== vitrina.inert) modoDetalle(detalle);
          // El zoom sigue al dedo. El fundido termina aunque se detenga a mitad
          // del recorrido para no dejar superpuestas dos fotos distintas.
          if (avance > 0.46 || avance < 0.42) cerca.classList.toggle("en-detalle", avance > 0.46);
          if (avance > 0.34 && !cerca.classList.contains("con-video")) {
            cerca.classList.add("con-video");
            actualizarMovimiento();
          } else if (avance < 0.22 && cerca.classList.contains("con-video")) {
            cerca.classList.remove("con-video");
            actualizarMovimiento();
          }
          if (focoPendiente && (avance === 1 || avance === 0)) {
            focoPendiente.focus({ preventScroll: true });
            focoPendiente = null;
          }
        },
      });
      camara
        .to(".luz", { scale: 1.29, yPercent: -7.2, duration: 0.6 }, 0)
        .to(".rotulo", { yPercent: -76, scale: 1.12, autoAlpha: 0, duration: 0.46 }, 0)
        .to(".frutas", { scale: 1.81, yPercent: -28, duration: 0.6 }, 0)
        .to(
          ".copas",
          {
            scale: movil ? 1.74 : 1.94,
            xPercent: movil ? 0 : 9.6,
            yPercent: movil ? 0.6 : 10.8,
            rotation: 3,
            duration: 0.6,
          },
          0,
        )
        .to([".mandos", ".pasos", pausa], { autoAlpha: 0, y: 20, duration: 0.2 }, 0)
        // La foto y el vídeo comparten la posición del acercamiento.
        .fromTo(".encuadre", { scale: 1.14 }, { scale: 1, duration: 0.61 }, 0.39)
        .fromTo(
          ".texto-copa > *",
          { autoAlpha: 0, y: 38 },
          { autoAlpha: 1, y: 0, duration: 0.21, stagger: 0.045 },
          0.5,
        )
        .fromTo(".regresar", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.16 }, 0.63);

      for (const [i, enlace] of all(".ventana").entries()) {
        const aparicion = gsap.timeline({
          scrollTrigger: {
            trigger: enlace,
            start: "clamp(top 100%)",
            end: "clamp(bottom 46%)",
            scrub: 0.4,
          },
          defaults: { ease: "none" },
        });
        aparicion
          .from(
            enlace,
            { scale: 0.76, rotation: (i - 1) * 4, y: 38, duration: 0.72, ease: "power1.out" },
            0,
          )
          .fromTo(
            $("img", enlace),
            { yPercent: -8, scale: 1.22 },
            { yPercent: 8, scale: 1, duration: 1 },
            0,
          );
      }
      if (!window.scrollY) {
        entrada = gsap
          .timeline({ defaults: { ease: "power3.out" } })
          .from(".rotulo h1 span", { yPercent: 24, opacity: 0, stagger: 0.027, duration: 0.61 }, 0)
          .from(
            carteles.map((el) => $(".producto", el)),
            { scale: 0.7, yPercent: 20, rotation: -13, opacity: 0, duration: 0.76, stagger: 0.06 },
            0.03,
          )
          .from(".fruta img", { scale: 0.3, opacity: 0, duration: 0.68, stagger: 0.03 }, 0.1);
      }
      return () => {
        vitrina.removeEventListener("pointermove", iluminar);
        flotacion = null;
      };
    },
  );
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
