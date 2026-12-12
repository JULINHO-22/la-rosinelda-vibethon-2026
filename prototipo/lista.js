import { $, asset, money } from "./shared.js";
import { iniciarPedidos } from "./pedido.js";
import { disponibilidad, editorUnidades } from "./unidades.js";

const claveCantidades = "rosinelda.cantidades";
const papelera = '<svg aria-hidden="true" class="icon"><use href="#quitar-producto"/></svg>';
const copiar =
  '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2"/></svg>';

function leer(clave) {
  try {
    const lista = JSON.parse(localStorage.getItem(clave));
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

// Solo se guardan cantidades. Los precios y la tasa se consultan en la carta de cada visita.
export function iniciarLista({ products, media, contact, pickupEnabled }) {
  const dialogo = $("#saved");
  const originales = $("ul", dialogo);
  const vacio = $(".empty", dialogo);
  const titulo = $("#saved-title");
  const cabecera = document.createElement("div");
  cabecera.className = "lista-cabecera";
  cabecera.innerHTML = '<img width="56" height="56" alt="Rosinelda"><div><span>Para tu visita</span></div>';
  $("img", cabecera).src = asset(media, "rosinelda_logo_Color.svg");
  $("div", cabecera).append(titulo);
  cabecera.append($(".close", dialogo));
  dialogo.prepend(cabecera);
  const zona = document.createElement("div");
  zona.className = "lista-zona";
  zona.append(originales);
  zona.insertAdjacentHTML(
    "beforeend",
    '<div id="combinaciones" hidden><ul aria-label="Tus creaciones"></ul></div>',
  );
  dialogo.append(zona, vacio);
  $("p", vacio).textContent = pickupEnabled
    ? "Tu pedido está vacío. Toca la bolsa de un producto para añadirlo y simular el retiro en el local."
    : "Tu pedido está vacío. Toca la bolsa de un producto para añadirlo, ajusta las cantidades y copia tu lista.";
  dialogo.insertAdjacentHTML(
    "beforeend",
    `
    <div class="lista-resumen" hidden>
      <div class="lista-importes">
        <div><span data-unidades></span><span>IVA incluido</span></div>
        <div data-ahorro hidden><span>Ahorro de demostración</span><span></span></div>
        <div class="lista-final" aria-live="polite" aria-atomic="true">Total estimado <span data-importe></span></div>
      </div>
      <small>Precios de demostración</small>
      <div class="lista-acciones">
        <button type="button" class="lista-pedir pill" aria-haspopup="dialog">Pedir para retirar <svg class="icon" aria-hidden="true"><use href="#arrow"/></svg></button>
        <button type="button" class="lista-copiar pill" aria-label="Copiar lista" title="Copiar lista">${copiar}</button>
      </div>
      <span class="lista-estado" role="status"></span>
      <textarea aria-label="Lista para copiar manualmente" readonly hidden></textarea>
    </div>`,
  );
  const resumen = $(".lista-resumen", dialogo);
  const pedidos = pickupEnabled ? iniciarPedidos(dialogo, contact, mostrar) : null;
  const directo = document.createElement("button");
  directo.className = "pedido-directo";
  directo.type = "button";
  directo.setAttribute("aria-haspopup", "dialog");
  directo.textContent = "Pedir para retirar";
  const guardar = $("#detail .save");
  if (pickupEnabled) guardar.after(directo);
  directo.onclick = () => {
    const p = products.find((p) => p.id === guardar.dataset.id);
    if (p) pedidos.abrir([{ id: p.id, price: p.price, qty: 1, title: p.title }]);
  };
  const omitidos = new Set();
  const pedir = $(".lista-pedir", resumen);
  pedir.hidden = !pickupEnabled;
  if (!pickupEnabled) $(".lista-copiar", resumen).append(" Copiar lista");
  const estado = $(".lista-estado", resumen);
  const texto = $("textarea", resumen);
  const combinaciones = $("#combinaciones", dialogo);
  const contador = $("#total");
  const cantidades = new Map(
    leer(claveCantidades).filter(
      (par) =>
        Array.isArray(par) &&
        typeof par[0] === "string" &&
        Number.isInteger(par[1]) &&
        par[1] > 1 &&
        par[1] <= 99,
    ),
  );
  let marcados = new Set(leer("rosinelda.favoritos"));
  let creaciones = [];
  const controles = new Map();
  const verificar = disponibilidad(pedir, $(".lista-acciones", resumen), (valores) => {
    seleccionActual.forEach(([, clave], i) => asignar(clave, valores[i]));
    mostrar();
  });
  let seleccionActual = [];

  function recordar() {
    try {
      localStorage.setItem(claveCantidades, JSON.stringify([...cantidades]));
    } catch {
      // La lista también funciona durante esta visita si no hay almacenamiento persistente.
    }
  }
  function cantidad(clave) {
    return cantidades.get(clave) || 1;
  }
  function asignar(clave, n, actualizarCampo = true) {
    if (n === 1) cantidades.delete(clave);
    else cantidades.set(clave, n);
    if (actualizarCampo) controles.get(clave)?.fijar(n);
    recordar();
  }

  function mostrar() {
    const lista = [
      ...products.filter((p) => marcados.has(p.id)).map((p) => [p, p.id]),
      ...creaciones.map((p) => [p, "creacion/" + p.id]),
    ];
    contador.hidden = !lista.length;
    contador.textContent = lista.length;
    const seleccion = lista.filter(([, clave]) => !omitidos.has(clave));
    seleccionActual = seleccion;
    const filas = [];
    for (const [p, clave] of lista) {
      const editor = controles.get(clave);
      if (!editor) continue;
      const qty = editor.valor();
      $("strong", editor.raiz.parentElement).textContent = qty ? money(qty * p.price) : "—";
      if (omitidos.has(clave) || !pickupEnabled) editor.limite(99, false);
      if (!omitidos.has(clave))
        filas.push({
          editor,
          linea: { price: p.price, qty, ...(p.creation ? { creation: p.creation } : { id: p.id }) },
        });
    }
    const valido = filas.length === seleccion.length && filas.every(({ linea }) => linea.qty);
    $(".lista-copiar", resumen).disabled = !valido || !seleccion.length;
    verificar(pickupEnabled && dialogo.open && !$("#pedido")?.open ? filas : []);
    pedir.onclick = () => {
      if (!valido || pedir.disabled) return;
      pedidos.abrir(
        seleccion.map(([p], i) => ({
          title: p.title,
          description: p.creation ? p.description : "",
          ...filas[i].linea,
        })),
        (indice, n) => {
          asignar(seleccion[indice][1], n);
          mostrar();
        },
      );
    };
    resumen.hidden = zona.hidden = !lista.length;
    vacio.hidden = Boolean(lista.length);
    originales.hidden = !originales.childElementCount;
    combinaciones.hidden = !creaciones.length;
    estado.textContent = "";
    texto.hidden = true;
    const lineas = ["Rosinelda · Mi pedido", ""];
    let unidades = 0;
    let total = 0;
    let ahorro = 0;
    for (const [p, clave] of seleccion) {
      const n = cantidad(clave);
      unidades += n;
      total += p.price * n;
      if (p.regularPrice > p.price) ahorro += (p.regularPrice - p.price) * n;
      lineas.push(`${n} × ${p.title} (${money(p.price)} c/u)  ${money(n * p.price)}`);
      if (clave !== p.id && p.description) lineas.push(p.description);
    }
    $("[data-unidades]", resumen).textContent = valido ? `${unidades} ${unidades === 1 ? "unidad" : "unidades"}` : "Revisa las unidades";
    $("[data-ahorro]", resumen).hidden = !ahorro || !valido;
    $("[data-ahorro] span:last-child", resumen).textContent = money(ahorro);
    $("[data-importe]", resumen).textContent = valido ? money(total) : "—";
    texto.value = [
      ...lineas,
      "",
      ...(ahorro ? ["Ahorro de demostración " + money(ahorro)] : []),
      "Total estimado " + money(total) + " (IVA incluido)",
      "Precios de demostración",
    ].join("\n");
  }

  function preparar(fila, producto, clave) {
    const elegir = document.createElement("input");
    elegir.type = "checkbox";
    elegir.className = "para-pedir";
    elegir.setAttribute("aria-label", "Incluir en el pedido " + producto.title);
    elegir.checked = !omitidos.has(clave);
    elegir.onchange = () => {
      if (elegir.checked) omitidos.delete(clave);
      else omitidos.add(clave);
      mostrar();
    };
    fila.prepend(elegir);
    const control = document.createElement("div");
    control.className = "lista-control";
    const editor = editorUnidades(producto.title, cantidad(clave), (n) => {
      if (n) asignar(clave, n, false);
      mostrar();
    });
    controles.set(clave, editor);
    control.append(editor.raiz, document.createElement("strong"));
    fila.append(control);
  }

  function creacion(p) {
    const fila = document.createElement("li");
    fila.innerHTML = `
      <div class="lista-dibujo" aria-hidden="true"></div>
      <div class="lista-creacion"><strong></strong><small></small></div>
      <button type="button" class="lista-quitar circle">${papelera}</button>`;
    $(".lista-dibujo", fila).dataset.id = p.id;
    $("strong", fila).textContent = p.title;
    $("small", fila).textContent = p.description || "";
    const boton = $("button", fila);
    boton.setAttribute("aria-label", "Quitar " + p.title + " del pedido");
    boton.onclick = () => {
      document.dispatchEvent(new CustomEvent("quitar-combinacion", { detail: p.id }));
      ($(".lista-quitar", dialogo) || $(".save", dialogo) || $(".close", dialogo)).focus();
    };
    preparar(fila, p, "creacion/" + p.id);
    return fila;
  }

  document.addEventListener("combinaciones", ({ detail }) => {
    for (const anterior of creaciones) {
      if (!detail.some((p) => p.id === anterior.id)) {
        cantidades.delete("creacion/" + anterior.id);
        omitidos.delete("creacion/" + anterior.id);
        controles.delete("creacion/" + anterior.id);
      }
    }
    creaciones = [...detail];
    $("ul", combinaciones).replaceChildren(...creaciones.map(creacion));
    recordar();
    mostrar();
  });
  document.addEventListener("favoritos", ({ detail }) => {
    const nuevos = new Set(detail);
    for (const id of marcados)
      if (!nuevos.has(id)) {
        omitidos.delete(id);
        controles.delete(id);
        if (cantidades.delete(id)) recordar();
      }
    marcados = nuevos;
    // La tienda recrea las filas al abrir Mi pedido y al volver de cada ficha.
    for (const fila of originales.children) {
      if ($(".lista-control", fila)) continue;
      const p = products.find((p) => p.id === fila.dataset.product);
      if (p) preparar(fila, p, p.id);
    }
    mostrar();
  });
  $(".lista-copiar", dialogo).onclick = async () => {
    try {
      await navigator.clipboard.writeText(texto.value);
      estado.textContent = "Lista copiada. Puedes mostrarla en el local.";
    } catch {
      texto.hidden = false;
      estado.textContent = "Copia el texto seleccionado para llevar tu lista.";
      texto.focus();
      texto.select();
    }
  };
  new MutationObserver(mostrar).observe(dialogo, { attributes: true, attributeFilter: ["open"] });
  mostrar();
}
