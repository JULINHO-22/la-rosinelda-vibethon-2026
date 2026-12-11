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
  let touch;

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
    const name = p.title.replace(/^Copa\s+/i, "") || p.title;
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
    label.textContent = p.title.replace(/^Copa\s+/i, "") || p.title;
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
  stage.onpointerdown = (event) => {
    if (event.pointerType === "touch" && event.isPrimary && !event.target.closest("button"))
      touch = { x: event.clientX, y: event.clientY, id: event.pointerId };
  };
  stage.onpointercancel = () => {
    touch = null;
  };
  stage.onpointerup = (event) => {
    if (touch?.id !== event.pointerId) return;
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      select((cups.indexOf(selected) + (dx < 0 ? 1 : -1) + cups.length) % cups.length);
    }
  };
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
