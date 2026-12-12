import { hash } from "./db.mjs";
import qrcode from "qrcode-generator";

export const rewardCost = 10;

export function clubHash(club) {
  if (typeof club !== "string" || !/^[A-HJ-NP-Z2-9]{16}$/.test(club))
    throw Object.assign(new Error("Revisa el código de la tarjeta de sellos."), { status: 400 });
  return hash("sellos/" + club);
}

export async function loyalty(db, club) {
  // El saldo se reconstruye con comprobantes vigentes. Una anulación deshace
  // el sello y también el canje. Un saldo negativo compensa canjes ya gastados.
  const { points, active } = await db.get(
    "SELECT COALESCE(SUM(1 - e.redeemed * ?), 0) points, " +
      "EXISTS(SELECT 1 FROM products p WHERE p.id='sabor' AND p.active=1 " +
        "AND EXISTS(SELECT 1 FROM flavors WHERE active=1) " +
        "AND EXISTS(SELECT 1 FROM recipes WHERE product=p.id) " +
        "AND NOT EXISTS(SELECT 1 FROM recipes r JOIN supplies s ON r.supply=s.id " +
          "WHERE r.product=p.id AND r.qty>s.stock)) active " +
      "FROM loyalty_events e JOIN invoices i ON e.sale=i.sale WHERE e.cardHash=? AND i.voided IS NULL",
    rewardCost,
    clubHash(club),
  );
  // El canje solo se registra junto al pago aprobado, que aporta el último sello.
  return { points, goal: rewardCost, canRedeem: Boolean(active) && points + 1 >= rewardCost };
}

// Resumen autónomo. La imagen nunca contiene el código del club, datos del
// cliente, la referencia del pago o el identificador secreto del retiro.
export function invoiceQR(row) {
  const qr = qrcode(0, "M");
  const local = new Date(row.created).toLocaleString("es-EC", {
    timeZone: "America/Guayaquil",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  qr.addData(
    [
      "Rosinelda DEMO #" + String(row.number).padStart(6, "0"),
      local + " (hora local)",
      "IVA USD " + (row.tax / 100).toFixed(2),
      "Total USD " + (row.total / 100).toFixed(2),
      row.voided ? "ANULADO" : "Sin validez tributaria",
    ].join("\n"),
  );
  qr.make();
  return "data:image/svg+xml;base64," + Buffer.from(qr.createSvgTag(4, 16)).toString("base64");
}
