import { activarRecorrido } from "./video.js";
import { $, all, api, money, asset, norm } from "./shared.js";
import { iniciarPortada } from "./portada.js";
import { familiasDePortada } from "./portadas-medios.js";
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const requested = new URLSearchParams(location.search);
const cleanPath = location.pathname.replace(/\/+$/, "") || "/";
let path = cleanPath === "/index.html" ? "/" : cleanPath;
if (
  path === "/videos" ||
  (path === "/" && (requested.has("producto") || ["#carta", "#video"].includes(location.hash)))
) {
  if (requested.has("producto") && (path === "/videos" || location.hash === "#video"))
    requested.set("medio", "video");
  path = "/catalogo";
  history.replaceState(null, "", path + (requested.size ? "?" + requested : ""));
} else if (location.pathname !== path) {
  history.replaceState(null, "", path + location.search + location.hash);
}
const title = $('nav a[href="' + path + '"]');
title?.setAttribute("aria-current", "page");
document.body.dataset.view = path.slice(1) || "home";
document.title = (title?.textContent || "Inicio") + " · Rosinelda";
const page = $('[data-page="' + path + '"]');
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
  let activeFilm;
  function stopFilm() {
    if (!activeFilm) return;
    const { video, slot, reset } = activeFilm;
    activeFilm = null;
    video.onerror = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
    slot.replaceChildren();
    slot.hidden = true;
    reset();
  }
  function showFilm(product, slot, reset) {
    stopFilm();
    const video = document.createElement("video");
    video.controls = true;
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.poster = src(product.image);
    video.setAttribute("aria-label", "Video de " + product.title);
    activarRecorrido(
      video,
      reduced,
      () => video.currentTime / video.duration,
      (fraction) => {
        video.pause();
        video.currentTime = Math.max(0, Math.min(1, fraction)) * Math.max(0, video.duration - 0.035);
      },
    );
    activeFilm = { video, slot, reset };
    video.onerror = () => {
      const error = document.createElement("span");
      error.className = "film-error";
      error.setAttribute("role", "status");
      error.textContent = "El video no se pudo cargar.";
      slot.replaceChildren(error);
    };
    slot.hidden = false;
    slot.replaceChildren(video);
    video.src = src(product.clip);
    video.play().catch(() => {
      /* Los controles nativos permiten iniciar la reproducción. */
    });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) activeFilm?.video.pause();
  });
  window.addEventListener("pagehide", stopFilm);

  function openProduct(product) {
    stopFilm();
    const photo = $(".detail-photo", detail);
    const slot = $(".film-slot", detail);
    const angles = $(".angles", detail);
    photo.src = src(product.image);
    photo.alt = product.title;
    angles.replaceChildren();
    angles.hidden = !product.photos?.length && !product.clip;
    function markSelected(button) {
      for (const item of angles.children) item.setAttribute("aria-pressed", String(item === button));
    }
    if (!angles.hidden) {
      for (const [i, file] of [product.image, ...(product.photos || [])].entries()) {
        const button = document.createElement("button");
        const image = new Image();
        image.src = src(file);
        image.alt = "Foto " + (i + 1) + " de " + product.title;
        button.append(image);
        button.setAttribute("aria-pressed", String(i === 0));
        button.onclick = () => {
          stopFilm();
          photo.src = image.src;
          photo.alt = image.alt;
          markSelected(button);
        };
        angles.append(button);
      }
      if (product.clip) {
        const button = document.createElement("button");
        button.className = "angle-film";
        button.innerHTML =
          '<svg class="clip-icon" aria-hidden="true" viewBox="0 0 18 18"><path d="M5 3 15 9 5 15Z"/></svg>Video';
        button.setAttribute("aria-label", "Ver video de " + product.title);
        button.setAttribute("aria-pressed", "false");
        button.onclick = () => {
          showFilm(product, slot, () => {
            photo.hidden = false;
          });
          photo.hidden = true;
          markSelected(button);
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
    detail.showModal();
    detail.scrollTop = 0;
  }
  function makeItem(product) {
    const item = $("#item").content.firstElementChild.cloneNode(true);
    item.dataset.product = product.id;
    item.dataset.category = product.category;
    $(".label span", item).textContent = product.title;
    $("img", item).src = src(product.image);
    const photoButton = $(".photo-open", item);
    photoButton.setAttribute("aria-label", "Ver ficha de " + product.title);
    photoButton.onclick = $(".open", item).onclick = () => openProduct(product);
    const filmButton = $(".card-movie", item);
    const filmSlot = $(".film-slot", item);
    if (product.clip) {
      filmButton.hidden = false;
      const setPlaying = (on) => {
        const label = on ? "Volver a la foto de " : "Ver video de ";
        filmButton.setAttribute("aria-label", label + product.title);
        filmButton.setAttribute("aria-pressed", String(on));
        $("span", filmButton).textContent = on ? "Foto" : "Video";
        photoButton.hidden = on;
      };
      setPlaying(false);
      filmButton.onclick = () => {
        if (activeFilm?.slot === filmSlot) return stopFilm();
        showFilm(product, filmSlot, () => setPlaying(false));
        setPlaying(true);
      };
    }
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
    stopFilm();
    paintSaved();
    saved.showModal();
  };
  $(".favorites").disabled = false;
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
    stopFilm();
    if (saved.open) {
      const id = $(".save", detail).dataset.id;
      paintSaved();
      const button = all(".save", saved).find((b) => b.dataset.id === id);
      (button?.previousElementSibling || $(".close", saved)).focus();
    }
  };

  function startCatalog() {
    const input = $(".search input");
    const buttons = $(".filters");
    const heading = $(".catalog .page-heading");
    const backdrop = document.createElement("div");
    backdrop.className = "catalog-scene";
    backdrop.setAttribute("aria-hidden", "true");
    heading.prepend(backdrop);
    const categories = new Set(products.map((product) => product.category));
    const linkedProduct = products.find((product) => product.id === requested.get("producto"));
    const category = [...categories].find((name) => norm(name) === norm(requested.get("categoria") || ""));
    let current = category ? linkedProduct?.category || category : "Todos";
    let previousCategory;
    function showCategoryPhoto() {
      if (previousCategory === current) return;
      previousCategory = current;
      const family = familiasDePortada.find((f) => f.category === current);
      const preferredId = family?.productId ?? (current === "Todos" ? "copa-tropical" : undefined);
      const featured = products.find((p) => p.id === preferredId);
      const matched = products.find((p) => current === "Todos" || p.category === current);
      const filename = featured ? (family?.image ?? "escena-copa-tropical.webp") : matched?.image;
      if (!filename) return;
      const photo = new Image();
      photo.alt = "";
      photo.decoding = "async";
      photo.src = src(filename);
      const selection = current;
      photo.onload = () => {
        if (current !== selection) return;
        backdrop.replaceChildren(photo);
        heading.dataset.category = selection;
      };
    }
    const filter = () => {
      showCategoryPhoto();
      let count = 0;
      all(".products li").forEach((item, i) => {
        const p = products[i];
        item.hidden =
          (current !== "Todos" && p.category !== current) ||
          !norm(p.title + " " + p.description).includes(norm(input.value));
        count += Number(!item.hidden);
        if (item.hidden && activeFilm && item.contains(activeFilm.slot)) stopFilm();
      });
      $(".no-results").hidden = !!count;
      $(".catalog .sr-only[role='status']").textContent = count + " productos";
      for (const b of all("button", buttons)) b.setAttribute("aria-pressed", b.textContent === current);
    };
    for (const name of new Set(["Todos", ...categories])) {
      const b = document.createElement("button");
      b.textContent = name;
      b.onclick = () => {
        current = name;
        filter();
        const url = new URL(location.href);
        url.searchParams.delete("producto");
        url.searchParams.delete("medio");
        if (name === "Todos") url.searchParams.delete("categoria");
        else url.searchParams.set("categoria", name);
        history.replaceState(null, "", url);
      };
      buttons.append(b);
    }
    input.oninput = filter;
    filter();
    if (linkedProduct) {
      const linkedCard = all(".products li").find((card) => card.dataset.product === linkedProduct.id);
      const clipButton = $(".card-movie", linkedCard);
      const target =
        requested.get("medio") === "video" && !clipButton.hidden ? clipButton : $(".open", linkedCard);
      linkedCard.classList.add("linked-product");
      target.addEventListener("blur", () => linkedCard.classList.remove("linked-product"), { once: true });
      target.focus({ preventScroll: true });
      linkedCard.scrollIntoView({ behavior: "instant", block: "nearest" });
    }
  }
  function startPromos() {
    const posters = $(".posters");
    for (const offer of promos) {
      const product = products.find((p) => p.id === offer.product);
      if (!product) continue;
      const article = document.createElement("article");
      article.innerHTML =
        '<img alt=""><div><h3></h3><p></p><button class="pill primary">Ver producto</button></div>';
      $("img", article).src = src(product.image);
      $("h3", article).textContent = offer.title;
      $("p", article).textContent = offer.description;
      $("button", article).onclick = () => openProduct(product);
      posters.append(article);
    }
    if (!posters.children.length) posters.textContent = "Por ahora no hay promociones.";
  }
  if (path === "/") iniciarPortada(products, src);
  if (path === "/catalogo") startCatalog();
  if (path === "/promociones") startPromos();
  if (path === "/visitanos") for (const img of all("[data-file]")) img.src = src(img.dataset.file);
  // Las actualizaciones de gestión también se reflejan en pestañas públicas abiertas.
  const channel = "BroadcastChannel" in window ? new BroadcastChannel("rosinelda") : null;
  if (channel)
    channel.onmessage = (event) => {
      if (event.data === "actualizar") location.reload();
    };
  addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });
}
