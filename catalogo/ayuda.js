import { asset, norm } from "./shared.js";

const icons = {
  map: '<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  contact: '<path d="M21 11a9 9 0 0 1-12 8.5L3 21l1.6-5A9 9 0 1 1 21 11Z"/><path d="M8 10h8m-8 4h5"/>',
  promos: '<path d="m3 12 9-9h8v8l-9 10Z"/><circle cx="16.5" cy="6.5" r="1"/>',
  saved: '<use href="#bolsa"/>',
  close: '<use href="#x"/>',
  search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
  next: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="m14 5-7 7 7 7"/>',
};

const icon = (name) =>
  `<svg class="nela-icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

const topics = { map: "Cómo llegar", contact: "Contacto", promos: "Promociones", saved: "Mi pedido" };

function link(text, href) {
  const anchor = document.createElement("a");
  anchor.className = "nela-enlace";
  anchor.textContent = text;
  anchor.href = href;
  return anchor;
}

export function iniciarAyuda({ products, media, promos, contact = {} }) {
  if (document.getElementById("ayuda-nela")) return;
  const nela = new Image();
  nela.className = "nela-dibujo";
  nela.alt = "";
  nela.src = asset(media, "nela-mascota.webp");
  const dialog = document.createElement("dialog");
  dialog.id = "ayuda-nela";
  dialog.className = "nela-panel";
  dialog.setAttribute("aria-labelledby", "nela-titulo");
  dialog.innerHTML = `
    <div class="nela-cabecera">
      <span class="nela-retrato"></span>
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
  find(".nela-retrato").append(nela);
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
    button.append(nela.cloneNode(), label);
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
        : "Consulta la dirección del local y abre el recorrido en Google Maps.";
      detail.append(link("Ver el mapa de Rosinelda", "/visitanos#mapa"));
    } else if (key === "contact") {
      info.textContent = contact.hours
        ? (contact.hoursDemo ? "Horario de ejemplo" : "Horario de referencia") + " · " + contact.hours
        : "¿Quieres hablar con la heladería?";
      if (contact.phone) {
        detail.append(link("Llamar al " + (contact.phoneLabel || contact.phone), "tel:" + contact.phone));
      } else if (contact.instagram) detail.append(link("Instagram", contact.instagram));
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
        "Toca la bolsa de un producto para añadirlo. Puedes consultar tu pedido desde este navegador.";
      const viewSaved = document.createElement("button");
      viewSaved.type = "button";
      viewSaved.className = "nela-enlace";
      viewSaved.textContent = "Abrir mi pedido";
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
