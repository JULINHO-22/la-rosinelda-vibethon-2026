import { esc, money } from "./shared.js";

const hora = (n) => String(n).padStart(2, "0") + ":00";
const unidad = (n, singular, plural) => n + " " + (n === 1 ? singular : plural);

// El gráfico resume el ritmo del día. Cada importe se puede leer también
// sin ratón, sin distinguir colores y sin depender de la altura de las barras.
function horas(hourly) {
  if (!hourly.length) return '<p class="grafico-vacio">Las ventas aparecerán aquí al cobrar.</p>';
  const max = hourly.reduce((a, b) => (b.amount > a.amount ? b : a));
  const montos = new Map(hourly.map((v) => [v.hour, v.amount]));
  const barras = Array.from({ length: 24 }, (_, h) => {
    const monto = montos.get(h) || 0;
    const altura = monto ? Math.max(3, (monto / max.amount) * 100) : 0;
    return `<i style="height:${altura}%" class="${monto === max.amount ? "hora-pico" : ""}"></i>`;
  });
  return `<div class="grafico-ventas horas-dia">
    <div class="dato-grafico"><span>Mayor ingreso · ${hora(max.hour)}</span><strong>${money(max.amount)}</strong></div>
    <div aria-hidden="true">
      <div class="barras-horas">${barras.join("")}</div>
      <div class="escala-horas"><span>00 h</span><span>06 h</span><span>12 h</span><span>18 h</span></div>
    </div>
    <ul class="detalle-horas" role="list">${hourly
      .map(
        ({ hour, amount, qty }) =>
          `<li><span>${hora(hour)}</span><span>${unidad(qty, "venta", "ventas")}</span><strong>${money(amount)}</strong></li>`,
      )
      .join("")}</ul>
  </div>`;
}

export function graficosDelDia({ hourly, byFlavor, flavors }, fila) {
  const opciones = new Map(flavors.map((f) => [f.id, f.title]));
  const sabores = byFlavor.length
    ? `<ol role="list" class="grafico-ventas gustos-dia">${byFlavor
        .map(({ id, qty }) => fila(opciones.get(id), unidad(qty, "bola", "bolas"), qty / byFlavor[0].qty))
        .join("")}</ol>`
    : '<p class="grafico-vacio">Hoy aún no hay ventas con sabor elegido.</p>';
  return `<div class="reports actividad-dia">
    <section aria-labelledby="ventas-hora"><h3 id="ventas-hora">Ventas por hora</h3>${horas(hourly)}</section>
    <section aria-labelledby="ventas-sabor"><h3 id="ventas-sabor">Ventas por sabor</h3>${sabores}
    <p class="nota-actividad">Solo cuentan los sabores elegidos en ventas vigentes de hoy.</p></section>
  </div>`;
}

export function sugerenciasDeCompra({ supplies, restock }, puedeIngresar) {
  if (!restock.length)
    return '<p class="nota-actividad">Todos los insumos están por encima del mínimo.</p>';
  const lotes = restock.map(({ id, weekly, qty, target }) => {
    const s = supplies.find((r) => r.id === id);
    const unidad = esc(s.unit);
    const ingresar = puedeIngresar
      ? `<button class="soft" data-action="stock" data-id="${esc(id)}" data-sugerir aria-label="Revisar ingreso de ${qty} ${unidad} de ${esc(s.title)}">Revisar ingreso</button>`
      : "";
    return `<li><span><b>${esc(s.title)}</b><small>Uso en 7 días · ${weekly} ${unidad}</small></span>
      <span><b>+ ${qty} ${unidad}</b><small>De ${s.stock} a ${target} ${unidad}</small></span>${ingresar}</li>`;
  });
  return `<section class="sugerencias-stock" aria-labelledby="titulo-reponer">
    <h3 id="titulo-reponer">Reposición sugerida</h3>
    <ul role="list">${lotes.join("")}</ul>
    <details><summary>¿Cómo se calcula?</summary>
      <p>Al alcanzar el mínimo, proponemos recuperarlo y añadir una reserva. Usamos el mayor entre el mínimo, dos días de consumo medio de los últimos siete días y una unidad. Las ventas anuladas quedan fuera.</p>
      <p>El stock solo cambia cuando administración confirma un ingreso.</p>
    </details>
  </section>`;
}
