import { asset, norm } from "./shared.js";

// Nela toma su silueta de las copas de cristal y la frutilla de Rosinelda.
const nela = `<svg class="nela-dibujo" viewBox="0 0 96 100" fill="none" aria-hidden="true" focusable="false">
  <g stroke="#61340e" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M47 75v11c0 4-9 5-11 8 6 4 23 4 29 0-3-4-12-4-12-8V75" fill="#ceebf4"/>
    <path d="M20 47c-2-12 6-22 20-22 4-11 22-14 31-2 6 1 14 7 13 19l-1 6" fill="#fff2ce"/>
    <path d="M22 46c1-8 8-17 20-13 3-7 16-11 24-4 6-2 11-1 16 2" stroke="#d9c090"/>
    <path d="M51 10c2-5 7-5 10-3 6-3 13 1 10 8-2 7-9 13-16 13-4-4-8-13-4-18Z" fill="#bb1f34"/>
    <path d="m60 7-5-5m5 5 6-4m-6 4 3 4" stroke="#61340e"/>
    <path d="m55 15 1 1m9-3-1 2m-5 6 1-1" stroke="#fbd356" stroke-width="1.7"/>
    <path d="M14 46c0-5 7-6 12-3 5-5 13-5 18-1 6-5 14-5 21-1 6-4 15-4 20-1 5-1 7 1 6 5-3 18-19 34-39 35-19 1-34-12-38-34Z" fill="#a8ddec"/>
    <path d="M16 45c4 4 9 4 14 1 5 4 12 3 17-1 6 4 13 3 18-1 6 3 13 2 17-2" stroke="#fff" stroke-width="3"/>
    <path d="M23 55c2 6 5 10 9 13m41 0 5-6" stroke="#e9f7fb" stroke-width="3"/>
    <path d="M37 56v3m25-4v3" stroke-width="4"/>
    <path d="M46 62c3 4 8 4 11-1"/>
    <path d="m32 62 3-1m31-1 3-1" stroke="#bb1f34" stroke-width="2.8"/>
  </g>
</svg>`;

const icons = {
  map: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  contact: '<path d="M21 11a9 9 0 0 1-12 8.5L3 21l1.6-5A9 9 0 1 1 21 11Z"/><path d="M8 10h8m-8 4h5"/>',
  promos: '<path d="m3 12 9-9h8v8l-9 10Z"/><circle cx="16.5" cy="6.5" r="1"/>',
  saved: '<use href="#heart"/>',
  close: '<use href="#x"/>',
  search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
};

const icon = (name) =>
  `<svg class="nela-icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

const topics = { map: "Cómo llegar", contact: "Contacto", promos: "Promociones", saved: "Mis favoritos" };

function link(text, href) {
  const anchor = document.createElement("a");
  anchor.className = "nela-enlace";
  anchor.textContent = text;
  anchor.href = href;
  return anchor;
}

export function iniciarAyuda({ products, media, promos, contact = {} }) {
  if (document.getElementById("ayuda-nela")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "ayuda-nela";
  dialog.className = "nela-panel";
  dialog.setAttribute("aria-labelledby", "nela-titulo");
  dialog.innerHTML = `
    <div class="nela-cabecera">
      <span class="nela-retrato">${nela}</span>
      <div><p>Ayuda de Rosinelda</p><h2 id="nela-titulo" tabindex="-1">Hola, soy Nela</h2></div>
      <button type="button" class="nela-cerrar" aria-label="Cerrar ayuda">${icon("close")}</button>
    </div>
    <div class="nela-cuerpo">
      <div class="nela-inicio">
        <label for="nela-buscar">¿Qué se te antoja?</label>
        <div class="nela-buscador">${icon("search")}<input type="search" id="nela-buscar" placeholder="Producto o sabor" autocomplete="off"></div>
        <p class="nela-estado" role="status"></p>
        <ul class="nela-resultados" hidden></ul>
        <div class="nela-temas">
          ${Object.entries(topics)
            .map(
              ([key, text]) =>
                `<button type="button" data-tema="${key}">${icon(key)}<span>${text}</span>${icon("next")}</button>`,
            )
            .join("")}
        </div>
      </div>
      <div class="nela-respuesta" hidden>
        <button type="button" class="nela-volver">${icon("back")} Volver a la ayuda</button>
        <h3 tabindex="-1"></h3><div class="nela-detalle"></div>
      </div>
    </div>`;
  document.body.append(dialog);
  const find = (selector) => dialog.querySelector(selector);
  const home = find(".nela-inicio");
  const topic = find(".nela-respuesta");
  const input = find("input");
  const results = find(".nela-resultados");
  const buttons = find(".nela-temas");
  const status = find(".nela-estado");
  let lastTopic;
  let opener;

  function open(event) {
    opener = event.currentTarget;
    home.hidden = false;
    topic.hidden = true;
    input.value = "";
    search();
    dialog.showModal();
    find("#nela-titulo").focus({ preventScroll: true });
  }

  function launcher(label, className) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.setAttribute("aria-controls", dialog.id);
    button.setAttribute("aria-haspopup", "dialog");
    button.innerHTML = nela;
    button.append(document.createTextNode(label));
    button.addEventListener("click", open);
    return button;
  }

  const navButton = launcher("Ayuda", "nela-nav");
  document.querySelector("#nav").append(navButton);
  const footer = document.querySelector("footer .wrap");
  const footerButton = launcher("Ayuda con Nela", "nela-pie");
  const footerSlot = footer.querySelector("#nela-pie-slot");
  if (footerSlot) footerSlot.replaceWith(footerButton);
  else footer.insertBefore(footerButton, footer.lastElementChild);
  find(".nela-cerrar").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    if (opener === navButton && !navButton.offsetWidth && !document.querySelector("dialog[open]")) {
      document.querySelector(".menu").focus({ preventScroll: true });
    }
  });
  dialog.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      dialog.close();
    } else if (event.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (
        event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom
      ) {
        dialog.close();
      }
    }
  });

  function search() {
    const query = norm(input.value);
    results.replaceChildren();
    results.hidden = !query;
    buttons.hidden = Boolean(query);
    status.textContent = "";
    if (!query) return;
    const words = query.split(/\s+/);
    const matches = products.filter((p) => {
      const content = norm([p.title, p.category, p.description].filter(Boolean).join(" "));
      return words.every((word) => content.includes(word));
    });
    status.textContent = matches.length
      ? matches.length + (matches.length === 1 ? " producto encontrado." : " productos encontrados.")
      : "No encontré ese sabor. Prueba con otra palabra o explora la carta.";
    if (!matches.length) {
      const item = document.createElement("li");
      item.append(link("Explorar la carta", "/catalogo"));
      results.append(item);
    }
    for (const product of matches) {
      const item = document.createElement("li");
      const a = link(product.title, "/catalogo?" + new URLSearchParams({ producto: product.id }));
      if (product.image) {
        const photo = new Image(44, 44);
        photo.alt = "";
        photo.loading = "lazy";
        photo.src = asset(media, product.image);
        a.prepend(photo);
      }
      a.insertAdjacentHTML("beforeend", icon("next"));
      item.append(a);
      results.append(item);
    }
  }
  input.oninput = search;

  buttons.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tema]");
    if (!button) return;
    const key = button.dataset.tema;
    lastTopic = button;
    home.hidden = true;
    topic.hidden = false;
    const title = find("h3");
    title.textContent = topics[key];
    const detail = find(".nela-detalle");
    const info = document.createElement("p");
    detail.replaceChildren(info);
    if (key === "map") {
      info.textContent = contact.address
        ? [contact.address, contact.city].filter(Boolean).join(" · ")
        : "Consulta la dirección del local en Ibarra y abre el recorrido en Google Maps.";
      detail.append(link("Ver el mapa de Rosinelda", "/visitanos#mapa"));
    } else if (key === "contact") {
      info.textContent = "¿Quieres hablar con la heladería?";
      if (contact.phone) {
        detail.append(link("Llamar al " + (contact.phoneLabel || contact.phone), "tel:" + contact.phone));
      }
      if (contact.email) detail.append(link(contact.email, "mailto:" + contact.email));
      detail.append(link("Ver los canales de contacto", "/visitanos#contacto"));
    } else if (key === "promos") {
      info.textContent = promos.length
        ? "En la cartelera de hoy"
        : "Por ahora no hay promociones publicadas.";
      if (promos.length) {
        const list = document.createElement("ul");
        for (const promo of promos) {
          const item = document.createElement("li");
          item.textContent = promo.title;
          list.append(item);
        }
        detail.append(list);
      }
      detail.append(link("Ir a promociones", "/promociones"));
    } else {
      info.textContent =
        "Toca el corazón de un producto para guardarlo. Puedes consultar tus favoritos desde este navegador.";
      const viewSaved = document.createElement("button");
      viewSaved.type = "button";
      viewSaved.className = "nela-enlace";
      viewSaved.textContent = "Abrir mis favoritos";
      viewSaved.onclick = () => {
        dialog.close();
        const favorites = document.querySelector(".favorites");
        favorites.focus({ preventScroll: true });
        favorites.click();
      };
      detail.append(viewSaved);
    }
    title.focus({ preventScroll: true });
  });
  find(".nela-volver").onclick = () => {
    topic.hidden = true;
    home.hidden = false;
    lastTopic.focus();
  };
}
