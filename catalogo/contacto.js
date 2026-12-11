export function iniciarContacto(contact, vista) {
  if (!contact) return;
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
    } else {
      enlace.href = valor;
    }
    enlace.hidden = false;
  }
  if (vista === "/visitanos") document.querySelector("#mapa iframe").src = contact.embedUrl;
  if (["#mapa", "#contacto"].includes(location.hash)) {
    requestAnimationFrame(() => document.querySelector(location.hash)?.scrollIntoView());
  }
}
