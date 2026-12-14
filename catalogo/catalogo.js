import { activarRecorrido } from "./video.js";
import { $, all, api, money, asset, norm } from "./shared.js";
import { iniciarPortada } from "./portada.js";
import { copasConEscena, familiasActivas, nombreVistaPrevia } from "./portadas-medios.js";
import { iniciarCartel } from "./cartel.js";
import { iniciarContacto, normalizarContacto } from "./contacto.js";
import { iniciarAyuda } from "./ayuda.js";
import { crearVistasPrevias } from "./vista-previa.js";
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
$(".menu").onclick = (event) => {
  const open = !$("nav").classList.contains("visible");
  setMenu(open);
  if (open && event.detail === 0) $("nav a").focus();
};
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
let abrirFicha;
export { path, data, abrirFicha };
try {
  data = await api("catalog");
} catch {
  $("#loading").innerHTML = 'No se pudo cargar la carta. <button class="pill primary">Reintentar</button>';
  $("#loading button").onclick = () => location.reload();
}
if (data) {
  const { products, promos, media } = data;
  const src = (name) => asset(media, name);
  // El segundo archivo original de las paletas repite el mismo encuadre con otra compresión.
  const paletas = products.find((p) => p.id === "paletas");
  if (paletas?.image === "paletas.webp" && paletas.photos)
    paletas.photos = paletas.photos.filter((foto) => foto !== "paletas-dos.webp");
  $(".logo img").src = src("rosinelda_logo_Color.svg");
  $("#loading").hidden = true;
  page.hidden = false;
  data.contact = normalizarContacto(data.contact);
  iniciarContacto(data.contact, path);
  abrirFicha = openProduct;
  iniciarAyuda(data, openProduct);
  const saved = $("#saved");
  const detail = $("#detail");
  // Conservar el pedido de quienes ya habían elegido productos en la versión anterior.
  const key = "rosinelda.favoritos";
  const favorites = new Set();
  try {
    const previous = JSON.parse(localStorage.getItem(key));
    for (const p of products) if (previous?.includes(p.id)) favorites.add(p.id);
  } catch {
    /* En modo privado el pedido puede durar solo esta sesión. */
  }

  function syncSaves() {
    $("#total").hidden = !favorites.size;
    $("#total").textContent = favorites.size;
    for (const button of all(".save[data-id]")) {
      const active = favorites.has(button.dataset.id);
      const quitar = button.closest("#saved");
      $("use", button).setAttribute("href", quitar ? "#quitar-producto" : active ? "#en-bolsa" : "#sumar-bolsa");
      if (button.closest("#detail")) {
        $("span", button).textContent = active ? "Quitar del pedido" : "Añadir al pedido";
      } else {
        const nombre = button.dataset.nombre;
        button.title = active ? "Quitar " + nombre + " del pedido" : "Añadir " + nombre + " al pedido";
        button.setAttribute("aria-label", button.title);
        button.classList.toggle("en-pedido", active);
      }
    }
    $(".empty", saved).hidden = favorites.size > 0;
    document.dispatchEvent(new CustomEvent("favoritos", { detail: [...favorites] }));
  }
  function persistSelection() {
    try {
      localStorage.setItem(key, JSON.stringify([...favorites]));
    } catch {}
    if (saved.open) paintSaved();
    else syncSaves();
  }
  function toggle(product) {
    const id = product.id;
    if (favorites.has(id)) favorites.delete(id);
    else favorites.add(id);
    persistSelection();
    if (saved.open && !detail.open) {
      ($(".save", saved) || $(".close", saved)).focus();
    }
  }
  document.addEventListener("editar-seleccion", ({ detail: { agregar, quitar = [] } }) => {
    if (agregar && products.some((p) => p.id === agregar)) favorites.add(agregar);
    for (const id of quitar) favorites.delete(id);
    persistSelection();
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== key) return;
    let previous;
    try {
      previous = JSON.parse(event.newValue) || [];
    } catch {
      return;
    }
    if (!Array.isArray(previous)) return;
    favorites.clear();
    for (const p of products) if (previous.includes(p.id)) favorites.add(p.id);
    if (saved.open) paintSaved();
    else syncSaves();
  });
  let activeFilm;
  const previews = crearVistasPrevias(reduced, () => !activeFilm && !saved.open && !detail.open, stopFilm);
  function stopFilm() {
    previews.detener();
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
    if (document.hidden) {
      previews.detener();
      activeFilm?.video.pause();
    }
  });
  window.addEventListener("pagehide", stopFilm);

  function showOptions(product) {
    const box = $(".detail-options", detail);
    const note = $("span", box);
    const link = $("a", box);
    const isPop = product.id === "paletas";
    const hasMore = products.some((p) => p.id !== product.id && p.category === product.category);
    note.hidden = !isPop;
    note.textContent = isPop
      ? "Elige la cantidad en Mi pedido. Consulta los sabores de paletas disponibles en el local."
      : "";
    link.hidden = isPop ? !$("#taller") : !hasMore;
    $("span", link).textContent = isPop
      ? "Elegir sabores de cono o vasito"
      : "Ver más de " + product.category;
    link.href = isPop
      ? "/catalogo#crear-helado"
      : "/catalogo?" + new URLSearchParams({ categoria: product.category });
    box.hidden = note.hidden && link.hidden;
  }

  function openProduct(product, index = 0) {
    stopFilm();
    const photo = $(".detail-photo", detail);
    const slot = $(".film-slot", detail);
    const angles = $(".angles", detail);
    const photos = [product.image, ...(product.photos || [])];
    photo.src = src(photos[index]);
    photo.alt = index ? "Foto " + (index + 1) + " de " + product.title : product.title;
    angles.replaceChildren();
    angles.hidden = !product.photos?.length && !product.clip;
    function markSelected(button) {
      for (const item of angles.children) item.setAttribute("aria-pressed", String(item === button));
    }
    if (!angles.hidden) {
      for (const [i, file] of photos.entries()) {
        const button = document.createElement("button");
        const image = new Image();
        image.src = src(file);
        image.alt = "Foto " + (i + 1) + " de " + product.title;
        button.append(image);
        button.setAttribute("aria-pressed", String(i === index));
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
    showOptions(product);
    const button = $(".save", detail);
    button.dataset.id = product.id;
    button.onclick = () => toggle(product);
    syncSaves();
    $("#family").textContent = product.category + " · Precio de demostración";
    $(".detail-base", detail).textContent = product.percent
      ? "Antes " + money(product.regularPrice) + " · " + product.percent + " % de descuento"
      : "Precio por unidad";
    $(".detail-total", detail).textContent = money(product.price) + " · IVA incluido";
    detail.showModal();
    detail.scrollTop = 0;
  }
  function makeItem(product, inCatalog = false) {
    const item = $("#item").content.firstElementChild.cloneNode(true);
    item.dataset.product = product.id;
    item.dataset.category = product.category;
    $(".label span", item).textContent = product.title;
    $("img", item).src = src(product.image);
    const photoButton = $(".photo-open", item);
    photoButton.setAttribute("aria-label", "Ver ficha de " + product.title);
    let photoIndex = 0;
    photoButton.onclick = $(".open", item).onclick = () => openProduct(product, photoIndex);
    if (inCatalog && product.photos?.length) {
      const photos = [product.image, ...product.photos];
      const picture = $(".photo", item);
      const turn = document.createElement("button");
      turn.type = "button";
      turn.className = "card-turn";
      turn.innerHTML =
        '<span></span><svg aria-hidden="true" viewBox="0 0 20 20"><path d="m7.5 4.5 5.5 5.5-5.5 5.5"/></svg>';
      const updateLabel = () => {
        $("span", turn).textContent = "Foto " + (photoIndex + 1) + "/" + photos.length;
        turn.setAttribute(
          "aria-label",
          product.title +
            ", foto " +
            (photoIndex + 1) +
            " de " +
            photos.length +
            ". Mostrar la siguiente foto",
        );
      };
      updateLabel();
      let requestedPhoto = 0;
      let generation = 0;
      turn.onclick = async () => {
        const ticket = ++generation;
        requestedPhoto = (requestedPhoto + 1) % photos.length;
        if (requestedPhoto === photoIndex) return;
        const next = new Image();
        next.alt = "";
        next.src = src(photos[requestedPhoto]);
        try {
          await next.decode();
        } catch {
          if (ticket === generation) {
            requestedPhoto = photoIndex;
            $(".catalog [role='status']").textContent =
              "No se pudo cargar la otra foto de " + product.title + ".";
          }
          return;
        }
        if (ticket !== generation) return;
        photoIndex = requestedPhoto;
        const before = picture.lastElementChild;
        picture.replaceChildren(next);
        if (!reduced.matches) {
          picture.prepend(before);
          const reveal = next.animate([{ clipPath: "inset(0 0 0 97%)" }, { clipPath: "inset(0 0 0 0)" }], {
            duration: 280,
            easing: "cubic-bezier(.23,1,.32,1)",
          });
          reveal.onfinish = () => before.remove();
        }
        updateLabel();
      };
      $(".card-art", item).append(turn);
    }
    const filmButton = $(".card-movie", item);
    const filmSlot = $(".film-slot", item);
    if (product.clip) {
      if (inCatalog) previews.asociar(photoButton, src(nombreVistaPrevia(product.clip)));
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
    button.dataset.nombre = product.title;
    button.onclick = () => toggle(product);
    if (path === "/catalogo") {
      const amount = document.createElement("strong");
      amount.textContent = money(product.price);
      if (product.percent) {
        const badge = document.createElement("small");
        badge.className = "rebaja";
        badge.textContent = "−" + product.percent + " %";
        amount.append(" ", badge);
      }
      $(".open", item).append(amount);
    }
    return item;
  }
  function paintSaved() {
    $("ul", saved).replaceChildren(...products.filter((p) => favorites.has(p.id)).map((p) => makeItem(p)));
    syncSaves();
  }
  if (path === "/catalogo") $(".products").append(...products.map((p) => makeItem(p, true)));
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
    const headingTitle = $("h2", heading);
    const priceNote = $("p", heading);
    headingTitle.parentElement.classList.add("catalog-heading-text");
    const gallery = document.createElement("div");
    gallery.className = "catalog-samples";
    gallery.setAttribute("role", "group");
    gallery.setAttribute("aria-label", "Productos de la categoría");
    heading.append(gallery);

    const toolbar = document.createElement("div");
    toolbar.className = "catalog-tools";
    buttons.before(toolbar);
    toolbar.append(input.closest(".search"), buttons);
    const motionButton = document.createElement("button");
    motionButton.type = "button";
    motionButton.className = "catalog-motion";
    motionButton.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path/></svg>';
    heading.append(motionButton);
    const still = () => reduced.matches || navigator.connection?.saveData;
    let paused = false;
    let inView = true;
    function syncHeaderMotion() {
      heading.toggleAttribute("data-motion-paused", paused || still() || !inView || document.hidden);
      motionButton.hidden = Boolean(still());
      motionButton.title = (paused ? "Reanudar" : "Pausar") + " el movimiento de la cabecera";
      motionButton.setAttribute("aria-label", motionButton.title);
      $("path", motionButton).setAttribute("d", paused ? "M7 4v16l13-8z" : "M6 4h4v16H6zM14 4h4v16h-4z");
    }
    motionButton.onclick = () => {
      paused = !paused;
      syncHeaderMotion();
    };
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncHeaderMotion();
    }).observe(heading);
    document.addEventListener("visibilitychange", syncHeaderMotion);
    syncHeaderMotion();
    const categories = new Set(products.map((product) => product.category));
    const familias = familiasActivas(products);
    const linkedProduct = products.find((product) => product.id === requested.get("producto"));
    const category = [...categories].find((name) => norm(name) === norm(requested.get("categoria") || ""));
    let current = category ? linkedProduct?.category || category : "Todos";
    let previousCategory;
    function updateCategoryGallery() {
      if (previousCategory === current) return;
      previousCategory = current;
      headingTitle.textContent = current === "Todos" ? "La carta" : current;
      heading.dataset.category = current;
      const matching = products.filter((p) => current === "Todos" || p.category === current);
      const family = familias.find((f) => f.category === current);
      const preferred =
        current === "Todos" ? ["paletas", "copa-tropical", "mocaccino"] : [family?.productId];
      const samples = [
        ...new Set([...preferred.map((id) => matching.find((p) => p.id === id)), ...matching]),
      ]
        .filter(Boolean)
        .slice(0, 3);
      gallery.replaceChildren(
        ...samples.map((product) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "catalog-sample";
          button.setAttribute("aria-haspopup", "dialog");
          button.setAttribute("aria-label", "Ver ficha de " + product.title);
          const image = new Image();
          image.alt = "";
          image.decoding = "async";
          const familyScene = familias.find((f) => f.productId === product.id);
          const photo =
            familyScene?.image ||
            (product.id === "copa-tropical" ? "escena-copa-tropical.webp" : product.image);
          image.src = src(photo);
          const caption = document.createElement("span");
          caption.textContent = product.title;
          button.append(image, caption);
          button.onclick = () => openProduct(product);
          return button;
        }),
      );
      if (!reduced.matches && !paused) {
        headingTitle.animate(
          [
            { opacity: 0.6, transform: "translateY(.07em)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 210, easing: "ease-out" },
        );
      }
    }
    reduced.addEventListener("change", syncHeaderMotion);
    navigator.connection?.addEventListener("change", syncHeaderMotion);
    // Los carteles del local usan otros nombres para estos dos productos.
    const aliases = new Map([
      ["paletas", "paletas heladitos de palo helado de palo"],
      ["desayuno", "desayunos"],
    ]);
    const searchable = products.map((p) =>
      norm([p.title, p.description, p.category, aliases.get(p.id)].join(" ")),
    );
    const filter = () => {
      previews.detener();
      updateCategoryGallery();
      let count = 0;
      const query = norm(input.value);
      all(".products li").forEach((item, i) => {
        const p = products[i];
        item.hidden = (current !== "Todos" && p.category !== current) || !searchable[i].includes(query);
        count += Number(!item.hidden);
        if (item.hidden && activeFilm && item.contains(activeFilm.slot)) stopFilm();
      });
      const tally = count + (count === 1 ? " producto" : " productos");
      priceNote.textContent = tally + " · Precios de demostración con IVA incluido.";
      $(".no-results").hidden = !!count;
      $(".catalog .sr-only[role='status']").textContent = tally;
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
    const board = $(".offer-board");
    for (const offer of promos) {
      const product = products.find((p) => p.id === offer.product);
      if (!product) continue;
      const article = document.createElement("article");
      article.className = "offer-print";
      article.innerHTML = `
        <div class="offer-art" aria-hidden="true"><img alt="" decoding="async"></div>
        <div class="offer-copy"><h2></h2><p></p></div>
        <button type="button" class="offer-open" aria-haspopup="dialog">
          <span></span><svg class="icon" aria-hidden="true"><use href="#arrow"></use></svg>
        </button>`;
      const art = $(".offer-art", article);
      const picture = $("img", art);
      const hasCutout = copasConEscena.includes(product.id);
      art.classList.toggle("cut-paper", hasCutout);
      picture.loading = board.children.length < 2 ? "eager" : "lazy";
      if (hasCutout) {
        picture.onerror = () => {
          picture.onerror = null;
          art.classList.remove("cut-paper");
          picture.src = src(product.image);
        };
      }
      picture.src = src(hasCutout ? "recorte-" + product.id + ".webp" : product.image);
      if (!hasCutout && product.photos?.length && !navigator.connection?.saveData) {
        const alternate = new Image();
        alternate.alt = "";
        alternate.className = "offer-angle";
        alternate.decoding = "async";
        alternate.loading = "lazy";
        alternate.src = src(product.photos[0]);
        alternate.onerror = () => alternate.remove();
        art.append(alternate);
      }
      $("h2", article).textContent = offer.title;
      $(".offer-copy p", article).textContent = offer.description;
      if (offer.percent && offer.percent === product.percent) {
        const price = document.createElement("div");
        price.className = "oferta-precio";
        price.innerHTML = "<del></del><strong></strong><span>IVA incluido</span>";
        $("del", price).textContent = money(product.regularPrice);
        $("strong", price).textContent = money(product.price);
        $(".offer-copy p", article).before(price);
        const sello = document.createElement("div");
        sello.className = "oferta-sello";
        sello.innerHTML = "<strong></strong><span>de descuento</span>";
        $("strong", sello).textContent = offer.percent + " %";
        art.after(sello);
      }
      $(".offer-open span", article).textContent =
        offer.title === product.title ? "Ver detalles" : "Ver " + product.title;
      $(".offer-open", article).onclick = () => openProduct(product);
      board.append(article);
    }
    $(".offers-empty").hidden = Boolean(board.childElementCount);
    $(".promo-heading p").hidden = !board.childElementCount;
  }
  if (path === "/") iniciarPortada(products, src);
  if (path === "/catalogo") startCatalog();
  if (path === "/promociones") startPromos();
  if (path === "/visitanos") {
    const foto = $(".postal-estampilla img", page);
    const portada = products.find((p) => p.id === "desayuno") || products[0];
    if (portada) {
      foto.src = src(portada.image);
      foto.alt = portada.title;
    } else foto.hidden = true;
    for (const enlace of all(".carteles a", page)) {
      const id = new URL(enlace.href).searchParams.get("producto");
      const producto = products.find((p) => p.id === id);
      if (!producto) enlace.remove();
      else $("span", enlace).prepend("Ver " + producto.title + " ");
    }
    for (const img of all("[data-file]", page)) img.src = src(img.dataset.file);
    iniciarCartel(products, reduced);
  }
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
