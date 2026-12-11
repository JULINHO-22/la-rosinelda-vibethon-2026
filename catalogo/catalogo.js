import { $, all, api, money, asset, norm } from "./shared.js";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
if (location.pathname === "/" && ["#carta", "#video"].includes(location.hash))
  history.replaceState({}, "", location.hash === "#carta" ? "/catalogo" : "/videos");
const path = location.pathname;
const title = $('nav a[href="' + path + '"]');
title?.setAttribute("aria-current", "page");
document.body.dataset.view = path.slice(1) || "home";
document.title = (title?.textContent || "Inicio") + " · Rosinelda";
const page = $('[data-page="' + path + '"]');
let data;
try {
  data = await api("catalog");
} catch {
  $("#loading").innerHTML = 'No se pudo cargar la carta. <button class="pill primary">Reintentar</button>';
  $("#loading button").onclick = () => location.reload();
}
if (data) {
  const { products, promos, media } = data;
  const src = (name) => asset(media, name);
  $(".logo img").src = src("rosinelda_logo_Color.svg");
  $("#loading").hidden = true;
  page.hidden = false;
  function setMenu(open) {
    $("nav").classList.toggle("visible", open);
    $(".menu").setAttribute("aria-expanded", open);
    $(".menu").setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
  }
  $(".menu").onclick = () => setMenu(!$("nav").classList.contains("visible"));
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".menu")) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $("nav").classList.contains("visible")) {
      setMenu(false);
      $(".menu").focus();
    }
  });

  const saved = $("#saved");
  const detail = $("#detail");
  const key = "rosinelda.favoritos";
  const favorites = new Set();
  try {
    const previous = JSON.parse(localStorage.getItem(key));
    for (const p of products) if (previous?.includes(p.id)) favorites.add(p.id);
  } catch {
    /* En modo privado los favoritos pueden durar solo esta sesión. */
  }

  function syncSaves() {
    $("#total").hidden = !favorites.size;
    $("#total").textContent = favorites.size;
    for (const button of all(".save[data-id]")) {
      const active = favorites.has(button.dataset.id);
      button.setAttribute("aria-pressed", active);
      if (button.closest("#detail")) {
        $("span", button).textContent = active ? "Quitar de favoritos" : "Guardar en favoritos";
      }
    }
    $(".empty", saved).hidden = favorites.size > 0;
  }
  function toggle(product) {
    const id = product.id;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    try {
      localStorage.setItem(key, JSON.stringify([...favorites]));
    } catch {}
    syncSaves();
    if (saved.open && !detail.open) {
      paintSaved();
      ($(".save", saved) || $(".close", saved)).focus();
    }
  }
  function openProduct(product) {
    $("img", detail).src = src(product.image);
    const angles = $(".angles", detail);
    angles.replaceChildren();
    angles.hidden = !product.photos?.length;
    if (!angles.hidden) {
      for (const [i, file] of [product.image, ...product.photos].entries()) {
        const button = document.createElement("button");
        const image = new Image();
        image.src = src(file);
        image.alt = "Foto " + (i + 1) + " de " + product.title;
        button.append(image);
        button.setAttribute("aria-pressed", String(i === 0));
        button.onclick = () => {
          $("img", detail).src = image.src;
          for (const b of angles.children) b.setAttribute("aria-pressed", String(button === b));
        };
        angles.append(button);
      }
    }
    $("h2", detail).textContent = product.title;
    $("p", detail).textContent = product.description;
    const button = $(".save", detail);
    button.dataset.id = product.id;
    button.onclick = () => toggle(product);
    syncSaves();
    $("#family").textContent = product.category + " · " + money(product.price) + " antes de IVA · Demo";
    const watch = $("#watch");
    watch.hidden = !product.clip || path === "/videos";
    watch.href = "/videos?producto=" + encodeURIComponent(product.id);
    detail.showModal();
    detail.scrollTop = 0;
  }
  function makeItem(product) {
    const item = $("#item").content.firstElementChild.cloneNode(true);
    item.dataset.category = product.category;
    $(".label span", item).textContent = product.title;
    $("img", item).src = src(product.image);
    $(".open", item).onclick = () => openProduct(product);
    const button = $(".save", item);
    button.dataset.id = product.id;
    button.setAttribute("aria-label", product.title + " en favoritos");
    button.onclick = () => toggle(product);
    if (path === "/catalogo") {
      const amount = document.createElement("strong");
      amount.textContent = money(product.price);
      $(".open", item).append(amount);
    }
    return item;
  }
  function paintSaved() {
    $("ul", saved).replaceChildren(...products.filter((p) => favorites.has(p.id)).map(makeItem));
    syncSaves();
  }
  if (path === "/catalogo") $(".products").append(...products.map(makeItem));
  syncSaves();
  $(".favorites").onclick = () => {
    paintSaved();
    saved.showModal();
  };
  $(".empty a").onclick = () => saved.close();
  for (const dialog of [saved, detail]) {
    $(".close", dialog).onclick = () => dialog.close();
    dialog.onclick = (event) => {
      if (event.target !== dialog) return;
      const b = dialog.getBoundingClientRect();
      if (
        event.clientX < b.left ||
        event.clientX > b.right ||
        event.clientY < b.top ||
        event.clientY > b.bottom
      )
        dialog.close();
    };
  }
  detail.onclose = () => {
    if (saved.open) {
      const id = $(".save", detail).dataset.id;
      paintSaved();
      const button = all(".save", saved).find((b) => b.dataset.id === id);
      (button?.previousElementSibling || $(".close", saved)).focus();
    }
  };

  function startHome() {
    const cups = products.filter((p) => p.hero);
    const hero = $(".hero");
    const feature = $(".featured");
    if (!cups.length) {
      hero.innerHTML = '<p class="no-results">Conoce nuestra <a href="/catalogo">carta</a>.</p>';
      return;
    }
    for (const c of cups) {
      const dot = document.createElement("button");
      dot.setAttribute("aria-label", "Mostrar " + c.title);
      $(".dots").append(dot);
    }
    if (cups.length === 1) $(".switcher").hidden = true;
    const dots = all(".dots button");
    let index = 0;
    let change = 0;
    const photos = cups.map(({ hero }, i) => {
      const img = i === 0 ? $("img", feature) : new Image();
      img.src = src(hero);
      img.alt = "";
      img.draggable = false;
      return img;
    });

    async function selectCup(next) {
      const ticket = ++change;
      index = (next + cups.length) % cups.length;
      const cup = cups[index];
      const img = photos[index];
      try {
        await img.decode();
      } catch {
        img.src = src(cup.image);
      }
      if (ticket !== change) return;
      hero.dataset.slide = cup.position;
      document.body.dataset.slide = cup.position;
      const words = cup.title.split(" "),
        last = document.createElement("span");
      last.textContent = words.length > 1 ? words.slice(1).join(" ") : cup.title;
      $("h1").replaceChildren(words.length > 1 ? words[0] + " " : "", last);
      $("h1").classList.toggle("long", cup.title.length > 14);
      $(".description p").textContent = cup.description;
      feature.setAttribute("aria-label", "Ver ficha de " + cup.title);
      feature.replaceChildren(img);
      dots.forEach((dot, i) => dot.setAttribute("aria-pressed", i === index));
      if (!reduced.matches && ticket > 1) {
        img.animate(
          [
            { opacity: 0, transform: "translateY(10px) rotate(3deg)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 330, easing: "cubic-bezier(.2,.74,.24,1)" },
        );
        $("h1 span").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
      }
    }
    selectCup(0);
    $(".prev", hero).onclick = () => selectCup(index - 1);
    $(".next", hero).onclick = () => selectCup(index + 1);
    dots.forEach((dot, i) => (dot.onclick = () => selectCup(i)));
    $(".switcher").onkeydown = (event) => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      selectCup(index + (event.key === "ArrowRight" ? 1 : -1));
      dots[index].focus();
    };
    let origin;
    let swiped = false;
    feature.onpointerdown = (event) => {
      origin = event.clientX;
      swiped = false;
      feature.setPointerCapture(event.pointerId);
    };
    feature.onpointerup = (event) => {
      const distance = event.clientX - origin;
      if (Math.abs(distance) > 40) {
        swiped = true;
        selectCup(index + (distance > 0 ? -1 : 1));
      }
    };
    feature.onclick = (event) => {
      if (!swiped || !event.detail) openProduct(cups[index]);
    };
  }
  function startCatalog() {
    const input = $(".search input");
    const buttons = $(".filters");
    let current = "Todos";
    const filter = () => {
      let count = 0;
      all(".products li").forEach((item, i) => {
        const p = products[i];
        item.hidden =
          (current !== "Todos" && p.category !== current) ||
          !norm(p.title + " " + p.description).includes(norm(input.value));
        count += Number(!item.hidden);
      });
      $(".no-results").hidden = !!count;
      $(".sr-only").textContent = count + " productos";
      for (const b of all("button", buttons)) b.setAttribute("aria-pressed", b.textContent === current);
    };
    for (const name of new Set(["Todos", ...products.map((p) => p.category)])) {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = () => {
        current = name;
        filter();
      };
      buttons.append(b);
    }
    input.oninput = filter;
    filter();
  }
  function startPromos() {
    const posters = $(".posters");
    for (const offer of promos) {
      const product = products.find((p) => p.id === offer.product);
      if (!product) continue;
      const article = document.createElement("article");
      article.innerHTML =
        '<img alt=""><div><h3></h3><p></p><button class="pill primary">Ver producto</button></div>';
      $("img", article).src = src(product.hero || product.image);
      $("img", article).classList.toggle("cutout", !!product.hero);
      $("h3", article).textContent = offer.title;
      $("p", article).textContent = offer.description;
      $("button", article).onclick = () => openProduct(product);
      posters.append(article);
    }
    if (!posters.children.length) posters.textContent = "Por ahora no hay promociones.";
  }
  function startGallery() {
    const clips = products.filter((p) => p.clip);
    if (!clips.length) {
      page.textContent = "Por ahora no hay videos disponibles.";
      return;
    }
    const player = $(".player"),
      v = $("video"),
      bar = $(".controls input"),
      play = $(".play"),
      big = $(".big-play"),
      strip = $(".strip");
    let index = 0,
      pending = null;
    const progress = (value) => {
      bar.value = Math.round(value * 1000);
      bar.style.setProperty("--fill", value * 100 + "%");
      bar.setAttribute("aria-valuetext", Math.round(value * 100) + "%");
    };
    const state = () => {
      const paused = v.paused;
      big.hidden = !paused || (v.currentTime > 0.05 && !v.ended);
      play.setAttribute("aria-label", paused ? "Reproducir video" : "Pausar video");
      $("path", play).setAttribute("d", paused ? "M6 3v18l15-9z" : "M5 4h5v16H5zM14 4h5v16h-5z");
    };
    const toggle = async () => {
      if (!v.paused) {
        v.pause();
        return;
      }
      pending = null;
      if (v.ended || v.duration - v.currentTime < 0.06) v.currentTime = 0;
      try {
        await v.play();
      } catch {
        state();
      }
    };
    const seek = () => {
      if (pending === null || v.seeking || !Number.isFinite(v.duration)) return;
      const t = pending;
      pending = null;
      v.currentTime = t * Math.max(0, v.duration - 0.045);
    };
    const scrub = (value) => {
      v.pause();
      pending = Math.min(1, Math.max(0, value));
      progress(pending);
      seek();
    };
    bar.oninput = () => scrub(bar.valueAsNumber / 1000);
    const tip = $(".scrub-tip");
    const touch = matchMedia("(pointer: coarse)");
    function hint() {
      tip.textContent = reduced.matches
        ? "Mueve la barra para elegir un momento."
        : touch.matches
          ? "Desliza hacia arriba o abajo sobre el video para recorrerlo."
          : "Sobre el video, usa la rueda para avanzar o retroceder.";
    }
    hint();
    reduced.addEventListener("change", hint);
    touch.addEventListener("change", hint);
    let gesture;
    let dragged = false;
    player.addEventListener("pointerdown", (event) => {
      dragged = false;
      if (
        event.pointerType !== "touch" ||
        !event.isPrimary ||
        event.target.closest(".controls") ||
        reduced.matches ||
        !v.duration
      )
        return;
      gesture = { id: event.pointerId, start: event.clientY, value: bar.valueAsNumber / 1000 };
    });
    player.addEventListener("pointermove", (event) => {
      if (event.pointerId !== gesture?.id) return;
      const delta = gesture.start - event.clientY;
      if (!dragged && Math.abs(delta) < 8) return;
      dragged = true;
      player.setPointerCapture(event.pointerId);
      scrub(gesture.value + delta / Math.min(210, player.clientHeight * 0.8));
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
      player.addEventListener(type, (event) => {
        if (event.pointerId === gesture?.id) gesture = null;
      });
    player.addEventListener(
      "click",
      (event) => {
        if (dragged && event.detail) {
          event.preventDefault();
          event.stopPropagation();
          dragged = false;
        }
      },
      true,
    );
    v.onseeked = () => {
      seek();
      state();
    };
    v.onloadedmetadata = seek;
    v.ontimeupdate = () => {
      if (pending === null && v.duration && !v.seeking) progress(v.currentTime / v.duration);
    };
    v.onpause = v.onplay = v.onended = state;
    play.onclick = big.onclick = v.onclick = toggle;
    player.addEventListener(
      "wheel",
      (e) => {
        if (reduced.matches || e.ctrlKey || Math.abs(e.deltaY) < 2 || !v.duration) return;
        const at = bar.valueAsNumber / 1000;
        if ((at < 0.005 && e.deltaY < 0) || (at > 0.98 && e.deltaY > 0)) return;
        e.preventDefault();
        scrub(at + (e.deltaY * (e.deltaMode ? 16 : 1)) / 315);
      },
      { passive: false },
    );
    v.onerror = () => {
      big.hidden = true;
      $(".controls").hidden = true;
      $(".film-info p").textContent = "Video no disponible. Puedes abrir la ficha o elegir otro producto.";
    };
    function select(n, autoplay) {
      index = (n + clips.length) % clips.length;
      const p = clips[index];
      history.replaceState(null, "", "/videos?producto=" + encodeURIComponent(p.id));
      v.pause();
      pending = null;
      progress(0);
      v.poster = src(p.image);
      v.src = src(p.clip);
      v.setAttribute("aria-label", p.title);
      $(".controls").hidden = false;
      $(".film-info h2").textContent = p.title;
      $(".film-info p").textContent = p.description;
      $(".see").onclick = () => {
        v.pause();
        openProduct(p);
      };
      $("#position").textContent =
        String(index + 1).padStart(2, "0") + " / " + clips.length + " · " + p.category;
      all("button", strip).forEach((b, i) => b.setAttribute("aria-pressed", i === index));
      const active = strip.children[index];
      strip.scrollTo({
        left: active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2,
        behavior: reduced.matches ? "instant" : "smooth",
      });
      state();
      if (autoplay && !reduced.matches) toggle();
    }
    for (const [i, p] of clips.entries()) {
      const b = document.createElement("button");
      const img = new Image();
      img.loading = "lazy";
      img.alt = "";
      img.src = src(p.image);
      b.append(img, document.createTextNode(p.title));
      b.onclick = () => select(i, true);
      strip.append(b);
    }
    $(".film-nav .prev").onclick = () => select(index - 1, true);
    $(".film-nav .next").onclick = () => select(index + 1, true);
    const requested = new URLSearchParams(location.search).get("producto");
    select(
      Math.max(
        0,
        clips.findIndex((p) => p.id === requested),
      ),
      !!requested,
    );
  }
  if (path === "/") startHome();
  if (path === "/catalogo") startCatalog();
  if (path === "/promociones") startPromos();
  if (path === "/visitanos") for (const img of all("[data-file]")) img.src = src(img.dataset.file);
  if (path === "/videos") startGallery();
  // Las actualizaciones de gestión también se reflejan en pestañas públicas abiertas.
  const channel = "BroadcastChannel" in window ? new BroadcastChannel("rosinelda") : null;
  if (channel) channel.onmessage = () => location.reload();
  addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });
}
