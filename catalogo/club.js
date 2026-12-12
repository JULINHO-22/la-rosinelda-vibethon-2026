import { $, api } from "./shared.js";

// Solo el cliente guarda su código. En la caja se solicita en cada compra.
const llave = "rosinelda.sellos.v1";
const alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const valida = (s) => typeof s === "string" && /^[A-HJ-NP-Z2-9]{16}$/.test(s);
const generar = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => alfabeto[n % alfabeto.length]).join("");
const formato = (s) => s.match(/.{4}/g).join("-");
function guardada() {
  try {
    const s = localStorage.getItem(llave);
    if (valida(s)) return s;
  } catch {}
  return "";
}

export function tarjetaSellos(raiz, modo) {
  const caja = modo === "caja";
  const cartera = modo === "cartera";
  let codigo = caja ? "" : guardada();
  let version = 0;

  function inicio() {
    const bloque = document.createElement(cartera ? "section" : "details");
    if (!cartera) {
      bloque.innerHTML = "<summary>Tarjeta de sellos · Opcional</summary>";
      bloque.open = Boolean(codigo);
    }
    bloque.insertAdjacentHTML("beforeend", '<div class="club-cuerpo"></div>');
    raiz.replaceChildren(bloque);
    return $(".club-cuerpo", bloque);
  }
  const panel = inicio();
  function formulario() {
    version++;
    panel.innerHTML = `
      <p>Una compra, un sello. En tu décima compra de prueba puedes pedir un helado de una bola gratis.</p>
      <button type="button" class="club-nueva">Crear tarjeta sin registro</button>
      <label class="club-label">Ya tengo tarjeta
        <input class="club-entrada" type="text" autocomplete="off" spellcheck="false" maxlength="23" placeholder="Código de 16 caracteres">
      </label>
      <button type="button" class="club-vincular">Usar código</button>
      <p class="club-error" role="alert"></p>`;
    $(".club-nueva", panel).onclick = () => activar(generar());
    const campo = $(".club-entrada", panel);
    const vincular = $(".club-vincular", panel);
    vincular.onclick = () => {
      const valor = campo.value.toUpperCase().replace(/[-\s]/g, "");
      if (valida(valor)) activar(valor);
      else
        $(".club-error", panel).textContent =
          "Revisa el código de tu tarjeta. No ingreses datos personales.";
    };
    campo.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        vincular.click();
      }
    };
  }
  async function activar(valor) {
    const actual = ++version;
    codigo = valor;
    let aviso = "";
    if (!caja) {
      try {
        localStorage.setItem(llave, codigo);
      } catch {
        aviso = "No pudimos guardar tu tarjeta en este navegador. Conserva el código.";
      }
    }
    panel.innerHTML = `
      <div class="club-tarjeta">
        <div class="club-marca"><strong>Rosinelda</strong><b class="club-cuenta">…</b></div>
        <div class="club-sellos" aria-hidden="true"></div>
        <code>${formato(codigo)}</code>
      </div>
      <p class="club-estado" role="status">Consultando sellos…</p>
      <div class="club-premio"></div>
      <p class="club-ayuda">${aviso || (caja ? "Entrega este código al cliente antes de cobrar." : "Conserva el código. Úsalo en caja o en otro dispositivo.")}</p>
      <button class="club-retirar" type="button">${caja ? "Quitar de esta compra" : "Desvincular tarjeta"}</button>`;
    $(".club-retirar", panel).onclick = () => {
      if (
        !caja &&
        !confirm("Guarda el código para recuperar tus sellos. ¿Desvincular la tarjeta de este dispositivo?")
      )
        return;
      if (!caja) {
        try {
          localStorage.removeItem(llave);
        } catch {}
      }
      codigo = "";
      formulario();
    };
    try {
      const { points, goal, canRedeem } = await api("loyalty", { club: codigo });
      if (actual !== version || !raiz.isConnected) return;
      $(".club-cuenta", panel).textContent = points + " / " + goal;
      $(".club-sellos", panel).innerHTML = Array.from({ length: goal }, (_, n) =>
        n < points ? '<i class="marcado">✓</i>' : "<i></i>",
      ).join("");
      $(".club-estado", panel).textContent =
        points + 1 >= goal
          ? canRedeem
            ? points < goal
              ? "Con el próximo pago aprobado completas los 10 sellos y puedes llevar tu helado gratis."
              : "¡Tienes un helado gratis disponible!"
            : "El canje no está disponible ahora. Conservas los sellos."
          : points < 0
            ? "Saldo ajustado por anulaciones. Faltan " +
              (goal - points) +
              " compras para el próximo regalo."
            : "Te faltan " + (goal - points) + " compras para un helado gratis.";
      if (canRedeem)
        $(".club-premio", panel).innerHTML = cartera
          ? "<p>Elige el canje al simular tu próximo pago.</p>"
          : '<label class="club-canje"><input type="checkbox">Canjear 10 sellos por un helado de una bola gratis</label>';
    } catch {
      if (actual !== version) return;
      $(".club-estado", panel).textContent = "No se pudo consultar el saldo.";
      const boton = document.createElement("button");
      boton.type = "button";
      boton.textContent = "Volver a consultar";
      boton.onclick = () => activar(codigo);
      $(".club-premio", panel).append(boton);
    }
  }
  if (codigo) activar(codigo);
  else formulario();
  return () => {
    if (!codigo && $(".club-entrada", panel)?.value.trim())
      throw Error("Pulsa «Usar código» o borra el campo para continuar.");
    return codigo ? { club: codigo, redeem: Boolean($(".club-canje input", panel)?.checked) } : {};
  };
}
