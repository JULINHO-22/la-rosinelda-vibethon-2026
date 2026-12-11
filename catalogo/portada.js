import { $, all } from "./shared.js";
import { copasConEscena, familiasDePortada } from "./portadas-medios.js";

function mostrarFamilias(products, src) {
  const list = $(".family-links");
  for (const { category, image, productId } of familiasDePortada) {
    const family = products.filter((p) => p.category === category);
    if (!family.length) continue;
    const selected = family.find((p) => p.id === productId);
    const a = document.createElement("a");
    a.href = "/catalogo?" + new URLSearchParams({ categoria: category });
    const photo = new Image();
    photo.loading = "lazy";
    photo.decoding = "async";
    photo.alt = "";
    photo.src = src(selected ? image : family[0].image);
    const name = document.createElement("span");
    name.textContent = category;
    const arrow = document.createElement("span");
    arrow.className = "family-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";
    a.append(photo, name, arrow);
    list.append(a);
  }
  $(".family-index").hidden = !list.children.length;
}

function nombreCorto(product) {
  return product.title.replace(/^Copa\s+/i, "") || product.title;
}

function habilitarArrastre({ stage, cups, choices, selectedIndex, select, canAnimate, centerCup }) {
  const current = document.createElement("div");
  current.className = "scene-slide";
  const heading = $("h1", stage);
  heading.before(current);
  current.append(heading, $(".scene-cups", stage));
  const preview = document.createElement("div");
  preview.className = "scene-slide scene-preview";
  preview.setAttribute("aria-hidden", "true");
  preview.hidden = true;
  current.after(preview);
  let gesture;
  let frame;

  function reset() {
    const id = gesture?.id;
    gesture = null;
    cancelAnimationFrame(frame);
    if (id != null && stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
    stage.removeAttribute("data-sliding");
    stage.style.removeProperty("--slide-x");
    preview.hidden = true;
  }
  function draw(dx) {
    const g = gesture;
    g.dx = Math.max(-g.width, Math.min(dx, g.width));
    const direction = g.dx < 0 ? 1 : -1;
    if (g.direction !== direction) {
      g.direction = direction;
      g.next = (g.start + direction + cups.length) % cups.length;
      const next = cups[g.next];
      const title = document.createElement("div");
      title.className = "scene-peek-title";
      title.textContent = nombreCorto(next);
      const layer = document.createElement("div");
      layer.className = "scene-cups";
      const photo = choices.children[g.next].querySelector("img").cloneNode();
      photo.className = "scene-cutout";
      photo.classList.toggle("rectangular", !copasConEscena.includes(next.id));
      layer.append(photo);
      preview.replaceChildren(title, layer);
      preview.dataset.flavor = next.id;
      preview.style.setProperty("--slide-step", direction * g.width + "px");
      preview.hidden = false;
    }
    stage.style.setProperty("--slide-x", g.dx + "px");
  }
  function release(commit) {
    const g = gesture;
    g.destination = commit ? g.next : g.start;
    if (!canAnimate()) return select(g.destination, false);
    const from = g.dx;
    const to = commit ? -g.direction * g.width : 0;
    const duration = 150 + (150 * Math.abs(to - from)) / g.width;
    const start = performance.now();
    function settle(now) {
      const t = Math.min(1, (now - start) / duration);
      stage.style.setProperty("--slide-x", from + (to - from) * (1 - (1 - t) ** 3) + "px");
      if (t < 1) frame = requestAnimationFrame(settle);
      else select(g.destination, false);
    }
    frame = requestAnimationFrame(settle);
  }

  stage.addEventListener("dragstart", (event) => {
    if (!event.target.closest("a")) event.preventDefault();
  });
  stage.addEventListener("pointerdown", (event) => {
    if (
      !event.isPrimary ||
      event.button !== 0 ||
      cups.length < 2 ||
      event.target.closest("button, a, .cover-description") ||
      stage.closest(".scene-show").dataset.closeup === "true"
    )
      return;
    if (gesture?.destination !== undefined) select(gesture.destination, false);
    else reset();
    gesture = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      start: selectedIndex(),
      width: stage.closest(".scene-show").clientWidth,
    };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointermove", (event) => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 7) return;
      if (Math.abs(dy) > Math.abs(dx)) return reset();
      gesture.active = true;
      centerCup();
      stage.setAttribute("data-sliding", "");
    }
    draw(dx);
  });
  stage.addEventListener("pointerup", (event) => {
    if (gesture?.id !== event.pointerId) return;
    if (!gesture.active) return reset();
    draw(event.clientX - gesture.x);
    gesture.id = null;
    release(Math.abs(gesture.dx) >= Math.min(110, gesture.width * 0.17));
  });
  for (const type of ["lostpointercapture", "pointercancel"])
    stage.addEventListener(type, (event) => {
      if (gesture?.id === event.pointerId) reset();
    });
  document.addEventListener("keydown", (event) => {
    if (gesture && event.key === "Escape") reset();
  });
  window.addEventListener("blur", reset);
  window.addEventListener("resize", reset);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reset();
  });
  return {
    reset,
    get active() {
      return !!gesture;
    },
  };
}

export function iniciarPortada(products, src) {
  mostrarFamilias(products, src);
  const show = $(".scene-show");
  const cups = products.filter((product) => product.hero);
  if (!cups.length) {
    show.innerHTML = '<a class="pill primary" href="/catalogo">Explorar la carta</a>';
    return;
  }
  const choices = $(".cover-choices", show);
  const toggle = $(".scene-toggle", show);
  const images = $(".scene-images", show);
  const stage = $(".scene-stage", show);
  const cupsLayer = $(".scene-cups", show);
  const loupe = $(".scene-loupe", show);
  const glass = $(".glass-detail", show);
  const enlarged = $("img", glass);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const scenes = new Map();
  let selected;
  let visible = !document.hidden;
  let enabled = !reduced.matches && !navigator.connection?.saveData;
  let explicitFilm = false;

  const posterFile = (product) =>
    copasConEscena.includes(product.id) ? "escena-" + product.id + "-movil.webp" : product.image;

  function getScene(product) {
    if (scenes.has(product)) return scenes.get(product);
    const el = document.createElement("div");
    el.className = "scene-media";
    const poster = new Image();
    poster.alt = "";
    poster.className = "scene-poster";
    poster.decoding = "async";
    poster.fetchPriority = "high";
    poster.src = src(posterFile(product));
    poster.onerror = () => {
      poster.onerror = null;
      poster.src = src(product.image);
    };
    el.append(poster);
    images.append(el);
    const cutout = new Image();
    cutout.alt = "";
    cutout.decoding = "async";
    cutout.fetchPriority = "high";
    cutout.className = "scene-cutout";
    const known = copasConEscena.includes(product.id);
    if (known) cutout.crossOrigin = "anonymous";
    if (!known) cutout.classList.add("rectangular");
    cutout.onerror = () => {
      cutout.onerror = null;
      cutout.classList.add("rectangular");
      cutout.src = src(product.image);
    };
    cutout.src = src(known ? "recorte-" + product.id + ".webp" : product.image);
    cupsLayer.append(cutout);
    const scene = { el, cutout, film: null };
    scenes.set(product, scene);
    return scene;
  }

  function getFilm(product, scene) {
    if (scene.film || !product.clip) return scene.film;
    const film = document.createElement("video");
    film.muted = true;
    film.defaultMuted = true;
    film.playsInline = true;
    film.loop = true;
    film.disablePictureInPicture = true;
    film.setAttribute("aria-hidden", "true");
    film.onplaying = () => film.classList.add("ready");
    film.onerror = () => film.classList.remove("ready");
    film.src = src(copasConEscena.includes(product.id) ? "cine-" + product.id + ".mp4" : product.clip);
    scene.el.append(film);
    scene.film = film;
    return film;
  }

  function motion() {
    const onScreen = visible && !document.hidden && !document.querySelector("dialog[open]");
    const moving = enabled && onScreen;
    show.dataset.moving = String(moving);
    if (!moving) {
      $("h1", show).removeAttribute("data-entrada");
      centerCup();
    }
    const playing = enabled || explicitFilm;
    const action = playing ? "Pausar movimiento" : "Reproducir movimiento";
    toggle.setAttribute("aria-label", action);
    toggle.title = action;
    $("path", toggle).setAttribute("d", playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M6 4v16l13-8z");
    const scene = scenes.get(selected);
    if (!scene) return;
    if (!playing || !onScreen) {
      scene.film?.pause();
      return;
    }
    const film = getFilm(selected, scene);
    if (!film?.paused) return;
    film.play().catch((error) => {
      if (error.name === "NotAllowedError" && scene === scenes.get(selected) && (enabled || explicitFilm)) {
        enabled = false;
        explicitFilm = false;
        motion();
      }
    });
  }
  function updateText(p, animateTitle) {
    const heading = $("h1", show);
    const flavor = document.createElement("span");
    flavor.className = "scene-flavor";
    flavor.setAttribute("aria-hidden", "true");
    const name = nombreCorto(p);
    for (const [i, character] of [...name].entries()) {
      const glyph = document.createElement("span");
      glyph.className = "scene-glyph";
      glyph.textContent = character === " " ? "\u00a0" : character;
      glyph.style.setProperty("--letra", i);
      flavor.append(glyph);
    }
    heading.setAttribute("aria-label", p.title);
    heading.toggleAttribute("data-entrada", animateTitle && show.dataset.moving === "true");
    heading.replaceChildren(flavor);
    show.dataset.flavor = p.id;
    $(".cover-description", show).textContent = p.description;
    const link = $(".cover-link", show);
    link.href = "/catalogo?" + new URLSearchParams({ producto: p.id });
    link.setAttribute("aria-label", "Ver " + p.title + " en la carta");
  }
  function select(i, animateTitle = true) {
    drag.reset();
    const product = cups[i];
    if (product === selected) return;
    if (selected) {
      const previous = scenes.get(selected);
      previous.el.hidden = true;
      previous.cutout.hidden = true;
      previous.film?.pause();
    }
    selected = product;
    const scene = getScene(product);
    scene.el.hidden = false;
    scene.cutout.hidden = false;
    setCloseup(false);
    for (const [n, button] of [...choices.children].entries())
      button.setAttribute("aria-pressed", String(n === i));
    updateText(product, animateTitle);
    if (animateTitle && !reduced.matches && show.dataset.moving === "true") {
      scene.cutout.animate(
        [
          { opacity: 0.55, translate: "0 10px", scale: "0.96" },
          { opacity: 1, translate: "0 0", scale: "1" },
        ],
        { duration: 300, easing: "cubic-bezier(.22,.75,.23,1)" },
      );
    }
  }

  cups.forEach((p, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", "Mostrar " + p.title);
    const photo = new Image();
    photo.alt = "";
    photo.src = src(copasConEscena.includes(p.id) ? "recorte-" + p.id + ".webp" : posterFile(p));
    photo.onerror = () => {
      photo.onerror = null;
      photo.src = src(p.image);
    };
    const label = document.createElement("span");
    label.textContent = nombreCorto(p);
    button.append(photo, label);
    button.onclick = (event) => select(i, event.detail !== 0);
    choices.append(button);
  });

  choices.onkeydown = (event) => {
    const index = cups.indexOf(selected);
    const keys = {
      ArrowLeft: (index + cups.length - 1) % cups.length,
      ArrowRight: (index + 1) % cups.length,
      Home: 0,
      End: cups.length - 1,
    };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    const next = keys[event.key];
    choices.children[next].focus();
    select(next, false);
  };

  function setCloseup(open) {
    glass.hidden = true;
    explicitFilm = open && !enabled;
    show.dataset.closeup = String(open);
    loupe.setAttribute("aria-pressed", String(open));
    const label = open ? "Volver a la copa" : "Ver de cerca";
    $(".loupe-label", loupe).textContent = label;
    loupe.setAttribute("aria-label", label + ", " + selected.title);
    motion();
  }
  loupe.onclick = () => setCloseup(show.dataset.closeup !== "true");
  show.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && show.dataset.closeup === "true") {
      setCloseup(false);
      loupe.focus();
    }
  });
  function centerCup() {
    glass.hidden = true;
    stage.style.removeProperty("--pointer-x");
    stage.style.removeProperty("--pointer-y");
  }
  function sobreCristal(scene, x, y) {
    if (scene.mask === undefined) {
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 94;
      const ctx = canvas.getContext("2d");
      try {
        ctx.drawImage(scene.cutout, 0, 0, canvas.width, canvas.height);
        scene.mask = ctx.getImageData(0, 0, canvas.width, canvas.height);
      } catch {
        // Si el servidor de una foto alternativa restringe la lectura, la lupa sigue disponible.
        scene.mask = null;
      }
    }
    const mask = scene.mask;
    if (!mask) return true;
    const col = Math.min(mask.width - 1, Math.max(0, Math.floor(x * mask.width)));
    const row = Math.min(mask.height - 1, Math.max(0, Math.floor(y * mask.height)));
    return mask.data[4 * (row * mask.width + col) + 3] > (glass.hidden ? 80 : 32);
  }
  stage.addEventListener("pointermove", (event) => {
    if (drag.active) return;
    const scene = scenes.get(selected);
    const cup = scene?.cutout;
    if (
      event.pointerType === "mouse" &&
      event.target === cup &&
      cup.naturalWidth &&
      !cup.classList.contains("rectangular")
    ) {
      const bounds = cup.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      if (!sobreCristal(scene, x, y)) {
        glass.hidden = true;
        return;
      }
      const frame = stage.getBoundingClientRect();
      if (enlarged.src !== cup.currentSrc) enlarged.src = cup.currentSrc;
      glass.hidden = false;
      glass.style.left = event.clientX - frame.left + "px";
      glass.style.top = event.clientY - frame.top + "px";
      enlarged.style.width = 1.8 * bounds.width + "px";
      enlarged.style.transform = "translate(" + -100 * x + "%," + -100 * y + "%)";
      return;
    }
    glass.hidden = true;
    if (event.pointerType !== "mouse" || !enabled || reduced.matches || show.dataset.closeup === "true")
      return;
    const box = stage.getBoundingClientRect();
    stage.style.setProperty(
      "--pointer-x",
      (18 * ((event.clientX - box.left) / box.width - 0.5)).toFixed(1) + "px",
    );
    stage.style.setProperty(
      "--pointer-y",
      (12 * ((event.clientY - box.top) / box.height - 0.5)).toFixed(1) + "px",
    );
  });
  stage.addEventListener("pointerleave", centerCup);
  const drag = habilitarArrastre({
    stage,
    cups,
    choices,
    selectedIndex: () => cups.indexOf(selected),
    select,
    canAnimate: () => enabled && !reduced.matches,
    centerCup,
  });
  if (cups.length > 1) $("#elegir-copa", show).textContent = "Elige o arrastra una copa";
  toggle.onclick = () => {
    enabled = !(enabled || explicitFilm);
    explicitFilm = false;
    motion();
  };
  reduced.onchange = () => {
    enabled = !reduced.matches && !navigator.connection?.saveData;
    explicitFilm = false;
    motion();
  };
  document.addEventListener("visibilitychange", motion);
  const dialogs = new MutationObserver(motion);
  for (const dialog of all("dialog"))
    dialogs.observe(dialog, { attributes: true, attributeFilter: ["open"] });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    motion();
  }).observe(show);
  select(0);
}
