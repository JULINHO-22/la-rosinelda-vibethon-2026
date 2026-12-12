// El precio de venta ya incluye IVA. Redondeamos una vez sobre el total
// en centavos después del descuento, sin acumular redondeos por unidad.
export function desglosar(total, vat) {
  const iva = Math.round((total * vat) / (100 + vat));
  return { base: total - iva, iva, total };
}

// El descuento se aplica al precio final de cada unidad antes de sumar el pedido.
export function precioConDescuento(precio, porcentaje) {
  return Math.max(1, Math.round((precio * (100 - porcentaje)) / 100));
}
