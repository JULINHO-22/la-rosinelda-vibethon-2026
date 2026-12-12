// Turso identifica los sabores. El color es una opción de dibujo y puede repetirse.
export function saboresActivos(data) {
  return (data.flavors || []).filter((f) => f.active);
}
