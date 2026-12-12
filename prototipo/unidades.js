import { $, api } from "./shared.js";

let secuencia = 0;
const unidades = (n) => n + (n === 1 ? " unidad" : " unidades");

// El campo representa productos completos, aunque su receta consuma varias bolas.
export function editorUnidades(nombre, inicial, cambiar) {
  const raiz = document.createElement("div");
  raiz.className = "unidades";
  raiz.innerHTML = `
    <div role="group">
      <button type="button">−</button>
      <input type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" />
      <button type="button">+</button>
    </div>
    <small></small>`;
  const [menos, mas] = raiz.querySelectorAll("button");
  const campo = $("input", raiz);
  const nota = $("small", raiz);
  nota.id = "limite-" + ++secuencia;
  campo.setAttribute("aria-describedby", nota.id);
  campo.setAttribute("aria-label", "Unidades de " + nombre);
  $("div", raiz).setAttribute("aria-label", "Cantidad de " + nombre);
  menos.setAttribute("aria-label", "Restar una unidad de " + nombre);
  mas.setAttribute("aria-label", "Sumar una unidad de " + nombre);
  campo.value = inicial;
  let max = 99, conocido = false, ajustable = false;
  function valor() {
    return /^\d{1,2}$/.test(campo.value) ? Number(campo.value) : 0;
  }
  function pintar() {
    const qty = valor();
    menos.disabled = qty <= 1;
    mas.disabled = qty >= max;
    campo.setAttribute("aria-invalid", String(!qty || qty > max));
    if (!qty) nota.textContent = max ? "Escribe de 1 a " + max : "Revisa el pedido";
    else if (!conocido) nota.textContent = "";
    else if (!max) nota.textContent = ajustable ? "Revisa el pedido" : "Sin disponibilidad";
    else nota.textContent = "Máximo " + unidades(max);
  }
  function limite(n, mostrar = true, ajustar = false) {
    max = n;
    conocido = mostrar;
    ajustable = ajustar;
    pintar();
  }
  function editar() {
    pintar();
    cambiar(valor());
  }
  function fijar(n) {
    campo.value = n;
    pintar();
  }
  menos.onclick = () => {
    campo.value = Math.max(1, valor() - 1);
    editar();
  };
  mas.onclick = () => {
    campo.value = Math.min(max, valor() + 1);
    editar();
  };
  campo.onfocus = () => campo.select();
  campo.oninput = editar;
  campo.onkeydown = (evento) => {
    if (evento.key === "Enter") {
      evento.preventDefault();
      campo.blur();
    }
  };
  pintar();
  return { raiz, valor, limite, fijar };
}

// Una consulta por selección, después de una pausa al escribir. Cada máximo
// depende del resto del pedido, incluso cuando dos recetas comparten insumos.
export function disponibilidad(boton, panel, aplicar) {
  const aviso = document.createElement("div");
  aviso.className = "disponibilidad";
  aviso.innerHTML = '<span role="status"></span><button type="button" hidden></button>';
  panel.before(aviso);
  const mensaje = $("span", aviso);
  const ajustar = $("button", aviso);
  let version = 0, espera;
  function revisar(filas, canje = false, demora = 160) {
    clearTimeout(espera);
    const actual = ++version;
    boton.disabled = true;
    boton.removeAttribute("aria-busy");
    ajustar.hidden = true;
    aviso.classList.remove("problema");
    mensaje.textContent = "";
    if (!filas.length) return;
    if (filas.some(({ editor }) => !editor.valor())) {
      aviso.classList.add("problema");
      mensaje.textContent = "Escribe una cantidad entera válida en cada producto.";
      return;
    }
    const lines = filas.map(({ linea }) => ({ ...linea }));
    mensaje.textContent = "Comprobando disponibilidad…";
    espera = setTimeout(async () => {
      try {
        boton.setAttribute("aria-busy", "true");
        const r = await api("availability", { lines, redeem: canje });
        if (version !== actual || !boton.isConnected) return;
        filas.forEach(({ editor }, i) => editor.limite(r.limits[i], true, r.suggested[i] > 0));
        boton.disabled = !r.ok;
        mensaje.textContent = r.ok ? "" : r.message;
        aviso.classList.toggle("problema", !r.ok);
        if (!r.ok && r.suggested.every((n) => n > 0)) {
          ajustar.textContent = filas.length === 1 ? "Usar " + unidades(r.suggested[0]) : "Ajustar cantidades";
          ajustar.onclick = () => aplicar(r.suggested);
          ajustar.hidden = false;
        } else if (!r.ok) {
          ajustar.textContent = "Volver a consultar";
          ajustar.onclick = () => revisar(filas, canje, 0);
          ajustar.hidden = false;
        }
      } catch (error) {
        if (version !== actual || !boton.isConnected) return;
        aviso.classList.add("problema");
        mensaje.textContent = error.message;
        ajustar.textContent = "Volver a consultar";
        ajustar.onclick = () => revisar(filas, canje, 0);
        ajustar.hidden = false;
      } finally {
        if (version === actual) boton.removeAttribute("aria-busy");
      }
    }, demora);
  }
  return revisar;
}
