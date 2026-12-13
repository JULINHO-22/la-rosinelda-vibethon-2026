import { money } from "./shared.js";

// Cargar el motor local al abrir el pago o el historial, sin ralentizar la portada.
// Ningún dato de las facturas se envía a un servicio de conversión.
let motor;
export function prepararFactura() {
  motor ??= import("./pdf-lib.esm.min.js").catch(() => null);
  return motor;
}
const fechaLocal = new Intl.DateTimeFormat("es-EC", {
  timeZone: "America/Guayaquil", day: "2-digit", month: "2-digit", year: "numeric",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const numero = (n) => String(n).padStart(6, "0");

// A5, con cifras alineadas y cabecera repetida para pedidos largos.
async function crearPDF(factura) {
  const { PDFDocument, StandardFonts, rgb } = await prepararFactura() || await import("./pdf-lib.esm.min.js?reintento");
  const pdf = await PDFDocument.create();
  const normal = await pdf.embedFont(StandardFonts.Helvetica);
  const fuerte = await pdf.embedFont(StandardFonts.HelveticaBold);
  const caracteres = new Set(normal.getCharacterSet());
  const serie = numero(factura.number);
  const cabecera = "Factura N.º " + serie;
  pdf.setTitle("La Rosinelda · " + cabecera + (factura.voided ? " · Anulada" : ""));
  pdf.setAuthor("La Rosinelda");
  pdf.setSubject("Comprobante de demostración sin validez tributaria");
  const ancho = 420, alto = 595, margen = 24, derecha = ancho - margen;
  const tinta = rgb(.21, .12, .08), tenue = rgb(.39, .31, .27);
  const rojo = rgb(.66, .06, .16), blanco = rgb(1, 1, 1);
  const crema = rgb(.987, .964, .916), linea = rgb(.89, .84, .78);
  let pagina, y;

  // Helvetica cubre los caracteres latinos. Un símbolo no admitido en el nombre
  // de un producto no debe impedir la descarga de todo el documento.
  function limpiar(valor) {
    return Array.from(String(valor).normalize("NFC").replace(/\s+/g, " "),
      c => caracteres.has(c.codePointAt(0)) ? c : "?").join("");
  }
  function texto(valor, x, arriba, size = 10, font = normal, color = tinta, alinear = false) {
    const s = limpiar(valor);
    if (alinear) x -= font.widthOfTextAtSize(s, size);
    pagina.drawText(s, { x, y: alto - arriba, size, font, color });
  }
  function caja(x, arriba, width, height, color) {
    pagina.drawRectangle({ x, y: alto - arriba - height, width, height, color });
  }
  function partir(valor, limite, size = 10, font = normal) {
    const filas = [];
    let s = limpiar(valor).trim();
    while (font.widthOfTextAtSize(s, size) > limite) {
      let i = 1;
      while (i < s.length && font.widthOfTextAtSize(s.slice(0, i + 1), size) <= limite) i++;
      const corte = s.lastIndexOf(" ", i) > 0 ? s.lastIndexOf(" ", i) : i;
      filas.push(s.slice(0, corte));
      s = s.slice(corte).trimStart();
    }
    if (s.length) filas.push(s);
    return filas;
  }
  function nuevaPagina() {
    pagina = pdf.addPage([ancho, alto]);
    caja(0, 0, ancho, 62, rojo);
    texto("La Rosinelda", margen, 30, 20, fuerte, blanco);
    texto("COMPROBANTE DE PRUEBA", margen, 46, 8, fuerte, blanco);
    texto(cabecera, derecha, 29, 13, fuerte, blanco, true);
    texto(fechaLocal.format(new Date(factura.created)) + " · Ecuador", derecha, 46, 9, normal, blanco, true);
    y = 80;
    if (factura.voided) {
      texto("ANULADA  ·  " + fechaLocal.format(new Date(factura.voided)), margen, y, 11, fuerte, rojo);
      y += 18;
    }
    const datos = [
      factura.issuerRuc && "RUC ficticio del emisor · " + factura.issuerRuc,
      "Cliente · " + (factura.customer || "Consumidor final"),
      factura.customerDocument,
    ];
    for (const dato of datos.filter(Boolean)) {
      for (const fila of partir(dato, derecha - margen, 9)) {
        texto(fila, margen, y, 9, normal, tenue);
        y += 13;
      }
    }
    y += 5;
  }
  function columnas() {
    caja(margen, y, derecha - margen, 24, crema);
    texto("Detalle", 31, y + 16, 9, fuerte);
    for (const [nombre, x] of [["Cant.", 235], ["P. unitario", 308], ["Importe", 389]])
      texto(nombre, x, y + 16, 9, fuerte, tinta, true);
    y += 24;
  }
  nuevaPagina();
  columnas();
  for (const item of factura.lines) {
    const nombre = partir(item.title, 163, 10, fuerte);
    const descripcion = partir(item.description || "", 163, 9);
    const altura = Math.max(1, nombre.length + descripcion.length) * 13 + 14;
    if (y + altura > 548) { nuevaPagina(); columnas(); }
    let lineaY = y + 16;
    for (const fila of nombre) { texto(fila, 31, lineaY, 10, fuerte); lineaY += 13; }
    for (const fila of descripcion) { texto(fila, 31, lineaY, 9, normal, tenue); lineaY += 13; }
    texto(item.qty, 235, y + 16, 10, normal, tinta, true);
    texto(money(item.price), 308, y + 16, 10, normal, tinta, true);
    texto(money(item.qty * item.price), 389, y + 16, 10, fuerte, tinta, true);
    y += altura;
    caja(margen, y, derecha - margen, .6, linea);
  }
  if (factura.choices?.length) {
    const sabores = factura.choices.map(f => f.qty + " × " + f.title).join(" · ");
    y += 6;
    for (const fila of partir("Sabores · " + sabores, 358, 9)) {
      if (y + 14 > 548) nuevaPagina();
      texto(fila, 31, y + 11, 9, normal, tenue);
      y += 14;
    }
  }
  const resumen = [
    ["Subtotal " + (factura.taxIncluded ? "con" : "sin") + " IVA", money(factura.subtotal)],
    ...(factura.discount ? [["Descuento", "-" + money(factura.discount)]] : []),
    ["Base imponible", money(factura.base)],
    [(factura.taxIncluded ? "IVA incluido" : "IVA") + " (" + factura.rate + " %)", money(factura.tax)],
  ];
  const pago = ["Pago simulado · " + factura.method];
  if (factura.cash != null) pago.push("Recibido " + money(factura.cash) + " · Vuelto " + money(factura.cash - factura.total));
  if (factura.method === "Transferencia" && factura.reference) pago.push("Referencia " + factura.reference);
  const detallePago = pago.flatMap(dato => partir(dato, 235, 9));
  if (y + Math.max(140, 65 + 16 * resumen.length + 13 * detallePago.length) > 548) nuevaPagina();
  const inicio = y + 12;
  y += 24;
  for (const [etiqueta, importe] of resumen) {
    texto(etiqueta, 160, y, 10, normal, tenue);
    texto(importe, 389, y, 10, fuerte, tinta, true);
    y += 16;
  }
  caja(151, y - 4, 245, 31, crema);
  texto("Total USD", 160, y + 16, 12, fuerte, rojo);
  texto(money(factura.total), 389, y + 17, 15, fuerte, rojo, true);
  y += 43;
  for (const fila of detallePago) { texto(fila, 160, y, 9, normal, tenue); y += 13; }

  // Reutilizar el trazado de la factura emitida, sin pedir imágenes ni guardar
  // el identificador secreto o el código de retiro dentro del PDF.
  if (factura.qr?.startsWith("data:image/svg+xml;base64,")) {
    const svg = atob(factura.qr.split(",")[1]);
    const lado = Number(svg.match(/viewBox="0 0 (\d+) /)?.[1]);
    const forma = svg.match(/<path d="([^"]+)"/)?.[1];
    if (forma && lado > 0) {
      pagina.drawSvgPath(forma, { x: 24, y: alto - inicio, scale: 96 / lado, color: rgb(0, 0, 0) });
      texto("Resumen de prueba", 30, inicio + 105, 9, fuerte, tenue);
    }
  }
  const paginas = pdf.getPages();
  paginas.forEach((hoja, i) => {
    pagina = hoja;
    caja(margen, 556, derecha - margen, .75, linea);
    texto("Sin validez tributaria · Demostración", margen, 574, 9, fuerte, rojo);
    texto("Página " + (i + 1) + " de " + paginas.length, derecha, 574, 9, normal, tenue, true);
  });
  return pdf.save();
}

export async function descargarFactura(factura) {
  const pdf = await crearPDF(factura);
  const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = "Rosinelda-Factura-" + numero(factura.number) + (factura.voided ? "-anulada" : "") + ".pdf";
  document.body.append(enlace);
  try {
    enlace.click();
  } finally {
    enlace.remove();
    // Safari puede consumir el blob después de volver del manejador de clic.
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}
