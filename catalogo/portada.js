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
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const pictures = [];
  let index = -1;
  let generation = 0;
  let enabled = !reduced.matches && !navigator.connection?.saveData;
  let visible = true;

  function motion() {
    show.dataset.moving = String(
      enabled && visible && !document.hidden && !document.querySelector("dialog[open]"),
    );
    const action = enabled ? "Pausar recorrido" : "Iniciar recorrido";
    toggle.setAttribute("aria-label", action);
    toggle.title = action;
    $("path", toggle).setAttribute("d", enabled ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M6 4v16l13-8z");
  }
  function picture(i) {
    if (pictures[i]) return pictures[i];
    const product = cups[i];
    const frame = document.createElement("picture");
    const img = new Image();
    img.alt = "";
    img.decoding = "async";
    if (i === 0) img.fetchPriority = "high";
    if (copasConEscena.includes(product.id)) {
      const mobile = document.createElement("source");
      mobile.media = "(max-width: 700px)";
      mobile.srcset = src("escena-" + product.id + "-movil.webp");
      frame.append(mobile);
      img.src = src("escena-" + product.id + ".webp");
    } else img.src = src(product.image);
    img.onerror = () => {
      img.onerror = null;
      frame.querySelector("source")?.remove();
      img.src = src(product.image);
    };
    frame.append(img);
    images.append(frame);
    pictures[i] = frame;
    return frame;
  }
  function updateText(i) {
    const p = cups[i];
    const words = p.title.trim().split(/\s+/);
    const end = document.createElement("span");
    end.textContent = words.length > 1 ? words.slice(1).join(" ") : words[0];
    $("h1", show).replaceChildren(words.length > 1 ? words[0] + " " : "", end);
    $(".cover-description", show).textContent = p.description;
    const link = $(".cover-link", show);
    link.href = "/catalogo?" + new URLSearchParams({ producto: p.id });
    link.setAttribute("aria-label", "Ver " + p.title + " en la carta");
  }
  async function select(i) {
    const ticket = ++generation;
    if (index === -1) updateText(i);
    const frame = picture(i);
    if (index === -1) frame.classList.add("opening");
    try {
      await frame.querySelector("img").decode();
    } catch {
      /* La imagen de respaldo puede seguir cargando. */
    }
    if (ticket !== generation) return;
    index = i;
    pictures.forEach((pic, n) => pic.classList.toggle("current", n === i));
    for (const pic of pictures) {
      if (pic && pic !== frame) pic.classList.remove("opening");
    }
    updateText(i);
    [...choices.children].forEach((button, n) => button.setAttribute("aria-pressed", String(n === i)));
    if (enabled && cups.length > 1 && !document.hidden) picture((i + 1) % cups.length);
  }
  cups.forEach((p, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = p.title;
    button.setAttribute("aria-label", "Mostrar " + p.title);
    const track = document.createElement("span");
    track.className = "scene-track";
    const clock = document.createElement("i");
    track.append(clock);
    button.append(track);
    button.onclick = () => select(i);
    clock.onanimationend = () => {
      if (index === i && cups.length > 1) select((i + 1) % cups.length);
    };
    choices.append(button);
  });
  choices.onkeydown = (event) => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const next = (index + (event.key === "ArrowRight" ? 1 : -1) + cups.length) % cups.length;
    choices.children[next].focus();
    select(next);
  };
  toggle.onclick = () => {
    enabled = !enabled;
    motion();
  };
  reduced.onchange = () => {
    enabled = !reduced.matches && !navigator.connection?.saveData;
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
  motion();
  select(0);
}
