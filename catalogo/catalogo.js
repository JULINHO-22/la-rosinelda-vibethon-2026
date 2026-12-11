"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const products = [
  {
    id: "copa-rosinelda",
    title: "Copa Rosinelda",
    group: "copas",
    text: "Tres bolas de helado sobre fruta fresca, con una frutilla en la cima.",
  },
  {
    id: "copa-tropical",
    title: "Copa Tropical",
    group: "copas",
    text: "Fruta, helado y crema con dos barquillos y una cereza para terminar.",
  },
  {
    id: "banana-split",
    title: "Banana Split",
    group: "helados",
    text: "Tres bolas de helado sobre banana, con salsa y frutillas a los lados.",
  },
  {
    id: "copa-amor",
    title: "Copa Amor",
    group: "copas",
    text: "Frutillas picadas, helado y salsa de chocolate entre dos barquillos.",
  },
  {
    id: "granizado",
    title: "Granizados de sabores",
    group: "bebidas",
    text: "Hielo granizado con un toque de fruta y una frutilla al borde del vaso.",
  },
  {
    id: "frozen",
    title: "Frozen de sabores",
    group: "bebidas",
    text: "Bebida helada con crema batida y un remolino de chocolate.",
  },
  {
    id: "paletas",
    title: "Helados de palo",
    group: "helados",
    text: "Helados de distintos sabores en su propio vasito, para llevar.",
  },
  {
    id: "affogato",
    title: "Affogato",
    group: "bebidas",
    text: "Una bola de helado bañada en café, servida en vaso de cristal.",
  },
];
const cups = products.filter((p) => p.group === "copas");
const hero = $(".hero");
const feature = $(".featured");
const dots = all(".dots button");
let index = 0;
let change = 0;
const photos = cups.map(({ id }, i) => {
  const img = i === 0 ? $("img", feature) : new Image();
  img.src = "assets/" + id.replace("copa-", "portada-") + ".webp";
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
    return;
  }
  if (ticket !== change) return;
  hero.dataset.slide = index;
  $("h1 span").textContent = cup.title.slice(5);
  $(".description p").textContent = cup.text;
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
$(".prev").onclick = () => selectCup(index - 1);
$(".next").onclick = () => selectCup(index + 1);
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
  $("img", detail).src = "assets/" + product.id + ".webp";
  $("h2", detail).textContent = product.title;
  $("p", detail).textContent = product.text;
  const button = $(".save", detail);
  button.dataset.id = product.id;
  button.onclick = () => toggle(product);
  syncSaves();
  detail.showModal();
  detail.scrollTop = 0;
}
function makeItem(product) {
  const item = $("#item").content.firstElementChild.cloneNode(true);
  item.dataset.category = product.group;
  $(".label span", item).textContent = product.title;
  $("img", item).src = "assets/" + product.id + ".webp";
  $(".open", item).onclick = () => openProduct(product);
  const button = $(".save", item);
  button.dataset.id = product.id;
  button.setAttribute("aria-label", product.title + " en favoritos");
  button.onclick = () => toggle(product);
  return item;
}
function paintSaved() {
  $("ul", saved).replaceChildren(...products.filter((p) => favorites.has(p.id)).map(makeItem));
  syncSaves();
}
$(".products").append(...products.map(makeItem));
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
const filters = all("[data-filter]");
for (const filter of filters) {
  filter.onclick = () => {
    const category = filter.dataset.filter;
    filters.forEach((b) => b.setAttribute("aria-pressed", b === filter));
    const items = all(".products li");
    for (const item of items) item.hidden = category !== "todos" && category !== item.dataset.category;
    $(".sr-only").textContent = items.filter((item) => !item.hidden).length + " productos";
    scheduleScroll();
  };
}

// El clip es una sola toma. Cada actualización usa la última posición solicitada,
// incluso cuando el navegador sigue decodificando un fotograma anterior.
const track = $("#video");
const stage = $(".stage");
const video = $("video");
const slider = $(".controls input");
const play = $(".play");
const clamp = (value) => Math.max(0, Math.min(1, value));
let target = 0;
let frame = 0;
let lastProgress = -1;
let manual = false;
let failed = false;
function progressUI(value) {
  slider.value = Math.round(value * 1000);
  slider.style.setProperty("--fill", value * 100 + "%");
  slider.setAttribute("aria-valuetext", Math.round(value * 100) + "%");
}
function seek() {
  if (video.seeking || !video.paused || !Number.isFinite(video.duration)) return;
  const time = target * Math.max(0, video.duration - 1 / 30);
  if (Math.abs(time - video.currentTime) > 0.012) video.currentTime = time;
}
function showFrame(value) {
  video.pause();
  target = clamp(value);
  progressUI(target);
  seek();
}
function updateScroll() {
  frame = 0;
  if (!track.classList.contains("scrub")) return;
  const distance =
    track.offsetHeight - stage.offsetHeight - parseFloat(getComputedStyle(track).paddingBottom);
  const progress = clamp(-track.getBoundingClientRect().top / Math.max(distance, 1));
  if (progress === lastProgress) return;
  lastProgress = progress;
  manual = false;
  showFrame(progress);
}
function scheduleScroll() {
  if (!frame) frame = requestAnimationFrame(updateScroll);
}
function loadVideo() {
  if (!video.hasAttribute("src") && !failed) {
    video.preload = "auto";
    video.src = "assets/banana-giro.mp4";
  }
}
function mode() {
  if (failed) return;
  const scrub = !reduced.matches && stage.offsetHeight <= innerHeight;
  track.classList.toggle("scrub", scrub);
  $("#hint").textContent = scrub
    ? "Baja para avanzar y sube para retroceder."
    : "Toca el botón para ver el video.";
  if (scrub) loadVideo();
  else video.pause();
  lastProgress = -1;
  scheduleScroll();
}
function updatePlay() {
  const paused = video.paused;
  play.setAttribute("aria-label", paused ? "Reproducir video" : "Pausar video");
  $("path", play).setAttribute("d", paused ? "M6 3v18l15-9z" : "M5 4h5v16H5zM14 4h5v16h-5z");
}
play.onclick = async () => {
  if (!video.paused) {
    video.pause();
    return;
  }
  loadVideo();
  manual = true;
  if (video.currentTime >= video.duration - 0.06) video.currentTime = 0;
  video.playbackRate = 0.8;
  try {
    await video.play();
  } catch {
    updatePlay();
  }
};
slider.oninput = () => {
  loadVideo();
  manual = true;
  showFrame(slider.valueAsNumber / 1000);
};
function playingProgress() {
  if (!manual || video.paused) return;
  progressUI(video.currentTime / video.duration || 0);
  requestAnimationFrame(playingProgress);
}
video.onplay = () => {
  updatePlay();
  playingProgress();
};
video.onpause = updatePlay;
video.onended = () => {
  if (manual) progressUI(1);
};
video.onloadedmetadata = seek;
video.onseeked = seek;
video.onerror = () => {
  failed = true;
  track.classList.remove("scrub");
  $(".controls").hidden = true;
  video.hidden = true;
  const image = new Image();
  image.alt = "Banana Split visto desde arriba";
  image.src = video.poster;
  $(".player").append(image);
  $("#hint").textContent = products.find((p) => p.id === "banana-split").text;
};
addEventListener("scroll", scheduleScroll, { passive: true });
addEventListener("resize", mode);
reduced.addEventListener("change", mode);
mode();
