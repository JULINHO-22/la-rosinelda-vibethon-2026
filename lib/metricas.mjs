import { today } from "./db.mjs";

// Las fechas de venta ya se guardan en hora de Ibarra. Incluimos el día en curso.
function inicioSemanaMovil(day) {
  const first = new Date(day + "T00:00:00Z");
  first.setUTCDate(first.getUTCDate() - 6);
  return first.toISOString().slice(0, 10);
}

// Esta consulta va en el mismo lote que la carta pública. Solo devuelve la
// referencia ganadora y el periodo, nunca cantidades, importes ni comprobantes.
export function consultaDelDia() {
  const day = today();
  const first = inicioSemanaMovil(day);
  return `WITH vigentes AS (
      SELECT s.id,s.day,s.created FROM sales s JOIN invoices i ON i.sale=s.id
      WHERE s.day BETWEEN '${first}' AND '${day}' AND i.voided IS NULL
    ), seleccion AS (
      SELECT 'flavor' AS kind,f.id AS id,s.day,s.created,sf.qty AS qty
      FROM vigentes s JOIN sale_flavors sf ON sf.sale=s.id JOIN flavors f ON f.id=sf.flavor
      WHERE f.active=1
      AND EXISTS (SELECT 1 FROM products p WHERE p.id IN ('sabor','cono') AND p.active=1
        AND NOT EXISTS (SELECT 1 FROM recipes r JOIN supplies a ON a.id=r.supply
          WHERE r.product=p.id AND a.stock<r.qty))
      AND EXISTS (SELECT 1 FROM supplies WHERE id='helado' AND stock>0)
      UNION ALL
      SELECT 'product',p.id,s.day,s.created,l.qty FROM vigentes s
      JOIN sale_lines l ON l.sale=s.id JOIN products p ON p.id=l.product
      WHERE p.active=1 AND p.public=1 AND p.category IN ('Helados','Copas')
      AND NOT EXISTS (
        SELECT 1 FROM recipes r JOIN supplies a ON a.id=r.supply
        WHERE r.product=p.id AND a.stock<r.qty
      )
    ), ranking AS (
      SELECT kind,id,SUM(CASE WHEN day='${day}' THEN qty ELSE 0 END) AS hoy,
        SUM(qty) AS semana,MAX(created) AS ultima FROM seleccion GROUP BY kind,id
    )
    SELECT kind,id,CASE WHEN hoy>0 THEN 1 ELSE 7 END AS days
    FROM ranking ORDER BY kind,hoy DESC,semana DESC,ultima DESC,id LIMIT 1`;
}

// Cada serie se agrega por separado para no multiplicar el importe de la venta
// por cada bola de helado o cada insumo de su receta.
export async function actividad(db, day, supplies) {
  const rows = await db.all(
    `WITH vigentes AS (
       SELECT s.id,s.day,s.created,s.total FROM sales s JOIN invoices i ON i.sale=s.id
       WHERE s.day BETWEEN ? AND ? AND i.voided IS NULL
     )
     SELECT 'hour' AS kind,strftime('%H',created,'-5 hours') AS id,SUM(total) AS amount,COUNT(*) AS qty
       FROM vigentes WHERE day=? GROUP BY strftime('%H',created,'-5 hours')
     UNION ALL
     SELECT 'flavor',f.flavor,0,SUM(f.qty)
       FROM vigentes s JOIN sale_flavors f ON f.sale=s.id WHERE s.day=? GROUP BY f.flavor
     UNION ALL
     SELECT 'use',m.supply,0,SUM(-m.qty)
       FROM vigentes s JOIN movements m ON m.sale=s.id WHERE m.kind='Venta' GROUP BY m.supply`,
    inicioSemanaMovil(day),
    day,
    day,
    day,
  );
  const hourly = [];
  const byFlavor = [];
  const used = new Map();
  for (const { kind, id, amount, qty } of rows) {
    if (kind === "hour") hourly.push({ hour: Number(id), amount, qty });
    if (kind === "flavor") byFlavor.push({ id, qty });
    if (kind === "use") used.set(id, qty);
  }
  hourly.sort((a, b) => a.hour - b.hour);
  byFlavor.sort((a, b) => b.qty - a.qty || a.id.localeCompare(b.id));
  const restock = supplies
    .filter((s) => s.stock <= s.minimum)
    .map(({ id, minimum, stock }) => {
      const weekly = used.get(id) || 0;
      // Recuperar el mínimo más una reserva que alcance para al menos dos días.
      const target = minimum + Math.max(1, minimum, Math.ceil((weekly * 2) / 7));
      return { id, weekly, target, qty: target - stock };
    });
  return { hourly, byFlavor, restock };
}
