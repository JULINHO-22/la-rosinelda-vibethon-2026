import { activarRecorrido } from "./video.js";
import { $, all } from "./shared.js";
import { copasConMontaje } from "./portadas-medios.js";

export function iniciarPortada(products, src) {
  const cover = $(".cover");
  const cups = products.filter((product) => product.hero);
  if (!cups.length) {
    cover.innerHTML = '<p class="no-results"><a href="/catalogo">Explorar la carta</a></p>';
    return;
  }
  const video = $("video", cover);
  const progress = $(".cover-progress", cover);
  const toggle = $(".cover-toggle", cover);
  const choices = $(".cover-choices", cover);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let wantsPlay = !reduced.matches && !navigator.connection?.saveData;
  let source;
  let pendingSeek = null;
  let inView = true;

  function syncPlayback() {
    if (!source || !wantsPlay || !inView || document.hidden || document.querySelector("dialog[open]")) {
      video.pause();
      return;
    }
    if (!video.hasAttribute("src")) video.src = source;
    video.play().catch((error) => {
      if (error.name === "NotAllowedError") wantsPlay = false;
      controls();
    });
  }
  function controls() {
    const playing = !video.paused && !video.ended;
    const label = playing ? "Pausar" : "Reproducir";
    $("span", toggle).textContent = label;
    toggle.setAttribute("aria-label", label + " video");
    $("path", toggle).setAttribute("d", playing ? "M5 4h5v16H5zM14 4h5v16h-5z" : "M7 4v16l13-8z");
  }
  function showProgress(fraction) {
    progress.value = Math.round(fraction * 1000);
    progress.style.setProperty("--fill", fraction * 100 + "%");
    progress.setAttribute("aria-valuetext", Math.round(fraction * 100) + "%");
  }
  function applySeek() {
    if (pendingSeek === null || !Number.isFinite(video.duration) || video.seeking) return;
    video.currentTime = pendingSeek * Math.max(0, video.duration - 0.035);
    pendingSeek = null;
  }
  function seek(value) {
    if (!source) return;
    wantsPlay = false;
    video.pause();
    pendingSeek = Math.max(0, Math.min(1, value));
    showProgress(pendingSeek);
    if (!video.hasAttribute("src")) {
      video.preload = "metadata";
      video.src = source;
    }
    applySeek();
  }
  function select(i) {
    const product = cups[i];
    video.pause();
    pendingSeek = null;
    const montage = copasConMontaje.includes(product.id);
    source = montage ? src("inicio-" + product.id + ".mp4") : product.clip && src(product.clip);
    video.removeAttribute("src");
    video.preload = "none";
    video.poster = src(montage ? "inicio-" + product.id + ".webp" : product.image);
    video.load();
    video.setAttribute("aria-label", product.title + " en movimiento");
    cover.dataset.flavor = product.id;
    $(".cover-controls", cover).hidden = !source;
    const parts = product.title.trim().split(/\s+/);
    const flavor = document.createElement("span");
    flavor.textContent = parts.length > 1 ? parts.slice(1).join(" ") : parts[0];
    $("h1", cover).replaceChildren(parts.length > 1 ? parts[0] + " " : "", flavor);
    $(".cover-description", cover).textContent = product.description;
    $(".cover-link", cover).href = "/catalogo?producto=" + encodeURIComponent(product.id);
    [...choices.children].forEach((button, index) =>
      button.setAttribute("aria-pressed", String(i === index)),
    );
    showProgress(0);
    syncPlayback();
  }
  cups.forEach((product, i) => {
    const button = document.createElement("button");
    const photo = new Image();
    photo.src = src(product.hero);
    photo.alt = "";
    button.append(photo, document.createTextNode(product.title.replace(/^Copa\s+/i, "")));
    button.setAttribute("aria-label", "Mostrar " + product.title);
    button.onclick = () => select(i);
    choices.append(button);
  });
  choices.hidden = cups.length < 2;
  video.onpause = video.onplay = controls;
  video.onloadedmetadata = video.onseeked = applySeek;
  video.ontimeupdate = () => {
    if (Number.isFinite(video.duration) && video.duration && pendingSeek === null && !video.seeking)
      showProgress(video.currentTime / video.duration);
  };
  video.onerror = () => {
    if (!video.error || !video.hasAttribute("src")) return;
    video.removeAttribute("src");
    video.load();
    $(".cover-controls", cover).hidden = true;
    source = null;
  };
  toggle.onclick = () => {
    wantsPlay = video.paused;
    pendingSeek = null;
    syncPlayback();
  };
  progress.oninput = () => seek(progress.valueAsNumber / 1000);
  activarRecorrido(video, reduced, () => progress.valueAsNumber / 1000, seek);
  document.addEventListener("visibilitychange", syncPlayback);
  const dialogs = new MutationObserver(syncPlayback);
  for (const dialog of all("dialog"))
    dialogs.observe(dialog, { attributes: true, attributeFilter: ["open"] });
  new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      syncPlayback();
    },
    { threshold: 0.05 },
  ).observe(video);
  reduced.addEventListener("change", () => {
    wantsPlay = !reduced.matches && !navigator.connection?.saveData;
    syncPlayback();
  });
  select(0);
}
