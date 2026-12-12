// Turso identifica los sabores. El color es una opción de dibujo y puede repetirse.
export function saboresActivos(data) {
  return (data.flavors || []).filter((f) => f.active);
}

const importe = (n) => Number.isSafeInteger(n) && n > 0;

// La primera bola ya forma parte del precio del cono. Los recargos de cada
// sabor se suman una sola vez, también cuando se repite un sabor.
export function precioCreacion(precios, base, elegidos, salsa) {
  const { sabor, cono, chocolate } = precios;
  if (!["cono", "vaso"].includes(base) || elegidos.length < 1 || elegidos.length > 3) return null;
  if ((base === "cono" && !importe(cono)) || (salsa && !importe(chocolate))) return null;
  const bolas = elegidos.length - Number(base === "cono");
  if (bolas && !importe(sabor)) return null;
  let total = (base === "cono" ? cono : 0) + (bolas ? bolas * sabor : 0) + (salsa ? chocolate : 0);
  for (const opcion of elegidos) {
    if (!opcion?.active) return null;
    const ajuste = opcion.adjustment ?? 0;
    if (!Number.isSafeInteger(ajuste) || ajuste < 0) return null;
    total += ajuste;
  }
  return total;
}

export function opcionesTaller({ scoopPrices = {}, scoopOptions = {}, flavors }) {
  const disponibles = saboresActivos({ flavors });
  const cono = importe(scoopPrices.cono);
  const vaso = importe(scoopPrices.sabor);
  const bases = [cono && "cono", vaso && "vasito"].filter(Boolean).join(" o ");
  const extra = importe(scoopPrices.chocolate) ? scoopOptions.chocolate?.title || "Salsa" : null;
  const barata = disponibles.reduce((a, b) => (a.adjustment ?? 0) <= (b.adjustment ?? 0) ? a : b, disponibles[0]);
  return {
    disponibles, cono, vaso, bases, extra, barata,
    maximo: vaso ? 3 : 1,
    activo: Boolean(disponibles.length && bases),
  };
}
