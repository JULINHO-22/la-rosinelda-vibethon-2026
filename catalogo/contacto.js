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
      let url;
      try {
        url = new URL(valor);
      } catch {
        continue;
      }
      if (url.protocol !== "https:") continue;
      if (campo === "sourceUrl") etiqueta.textContent = contact.sourceLabel || "Ficha del local";
      else {
        if (![campo + ".com", "www." + campo + ".com"].includes(url.hostname)) continue;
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
  }
  if (["#mapa", "#contacto"].includes(location.hash)) {
    requestAnimationFrame(() => document.querySelector(location.hash)?.scrollIntoView());
  }
}
