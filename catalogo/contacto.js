import { iniciarCroquis } from "./croquis.js";

function enlaceSeguro(valor, red) {
  if (!valor) return "";
  try {
    const url = new URL(valor);
    if (url.protocol !== "https:" || url.username || url.password) return "";
    if (red && ![red + ".com", "www." + red + ".com"].includes(url.hostname)) return "";
    return url.href;
  } catch {
    return "";
  }
}

// Compartir los mismos destinos válidos entre la web y las respuestas de Nela.
export function normalizarContacto(ficha) {
  if (!ficha) return ficha;
  const phone = /^\+[1-9]\d{7,14}$/.test(ficha.phone) ? ficha.phone : "";
  const phoneLabel = ficha.phoneLabel?.trim() || "";
  return {
    ...ficha,
    phone,
    phoneLabel: phone && /^[+\d ()-]+$/.test(phoneLabel) &&
      [phone.slice(1), phone.replace(/^\+593/, "0")].includes(phoneLabel.replace(/\D/g, "")) ? phoneLabel : phone,
    email: /^[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}$/i.test(ficha.email) ? ficha.email : "",
    facebook: enlaceSeguro(ficha.facebook, "facebook"),
    instagram: enlaceSeguro(ficha.instagram, "instagram"),
    sourceUrl: enlaceSeguro(ficha.sourceUrl),
    hours: ficha.hours?.trim(),
    hoursSource: ficha.hoursDemo ? "" : enlaceSeguro(ficha.hoursSource),
  };
}

function mostrarHorario(nodo, { hours, hoursSource, hoursDemo }) {
  if (!hours) return;
  nodo.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#reloj" /></svg>';
  const titulo = document.createElement(hoursSource ? "a" : "span");
  titulo.textContent = hoursDemo ? "Horario de ejemplo" : "Horario de referencia";
  if (hoursSource) {
    titulo.href = hoursSource;
    titulo.target = "_blank";
    titulo.rel = "noopener noreferrer";
    titulo.title = "Consultar la fuente del horario";
    titulo.insertAdjacentHTML("beforeend", '<svg class="icon red-salida" aria-hidden="true"><use href="#arrow" /></svg>');
  }
  const detalle = document.createElement("span");
  detalle.textContent = hours;
  nodo.append(titulo, detalle);
  nodo.hidden = false;
}

export function rotularOrigen(nodo, ficha) {
  const { locality, foundedYear } = ficha || {};
  nodo.replaceChildren(locality || "");
  if (!foundedYear) return;
  if (locality) nodo.append(" ", document.createElement("i"), " ");
  nodo.append("Desde " + foundedYear);
}

export function iniciarContacto(contact, vista) {
  if (!contact) return;
  const { locality, foundedYear, story } = contact;
  for (const nodo of document.querySelectorAll("[data-origen]")) rotularOrigen(nodo, contact);
  for (const nodo of document.querySelectorAll("[data-localidad]")) nodo.textContent = locality;
  for (const nodo of document.querySelectorAll("[data-fundacion]")) nodo.textContent = foundedYear ?? "";
  for (const nodo of document.querySelectorAll("[data-horario]")) mostrarHorario(nodo, contact);
  const pais = document.querySelector(".place-country");
  const nombrePais = contact.city.split("·")[1]?.trim();
  if (pais && nombrePais) pais.textContent = ", " + nombrePais;
  const inicio = foundedYear && locality ? `Desde ${foundedYear} servimos helados en ${locality}.` : "";
  document.querySelector("[data-historia]").textContent = [inicio, story].filter(Boolean).join(" ");
  for (const elemento of document.querySelectorAll("[data-direccion]"))
    elemento.textContent = contact.address;
  document.querySelector("[data-ciudad]").textContent = contact.city;
  for (const enlace of document.querySelectorAll("[data-canal]")) {
    const campo = enlace.dataset.canal;
    const valor = contact[campo];
    if (!valor) continue;
    const etiqueta = enlace.querySelector("[data-etiqueta]");
    if (campo === "phone") {
      enlace.href = "tel:" + valor;
      etiqueta.textContent = contact.phoneLabel;
      enlace.setAttribute("aria-label", "Llamar al " + contact.phoneLabel);
    } else if (campo === "email") {
      enlace.href = "mailto:" + valor;
      etiqueta.textContent = valor;
    } else if (campo === "facebook" || campo === "instagram" || campo === "sourceUrl") {
      const url = new URL(valor);
      if (campo === "sourceUrl") etiqueta.textContent = contact.sourceLabel || "Ficha del local";
      else {
        const perfil = enlace.querySelector("[data-perfil]");
        const usuario = url.pathname.match(/^\/([a-zA-Z0-9._]+)\/?$/)?.[1];
        if (perfil && usuario && usuario !== "profile.php") perfil.textContent = "@" + usuario;
      }
      enlace.href = url.href;
    } else if (campo === "directionsUrl") {
      if (!/^https:\/\/www\.google\.com\/maps\/dir\//.test(valor)) continue;
      enlace.href = valor;
    } else continue;
    enlace.hidden = false;
  }
  if (vista === "/visitanos") {
    const [calle, avenida] = contact.address.split(/\s+y\s+/i);
    document.querySelector(".calle-local").textContent = calle;
    document.querySelector(".avenida-local").textContent = avenida || "";
    iniciarCroquis();
  }
  if (["#mapa", "#contacto"].includes(location.hash)) {
    requestAnimationFrame(() => document.querySelector(location.hash)?.scrollIntoView());
  }
}
