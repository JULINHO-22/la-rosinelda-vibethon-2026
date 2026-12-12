// Migración aditiva para tiendas ya inicializadas. Repetirla no modifica los datos.
import { readFile } from "node:fs/promises";
import { batch, close } from "../lib/db.mjs";

const schema = await readFile(new URL("./schema.sql", import.meta.url), "utf8");
const tables = schema.split(";").map((sql) => sql.trim()).filter((sql) =>
  /^CREATE TABLE IF NOT EXISTS (flavor_options|sale_flavor_details) \(/.test(sql)
);
if (tables.length !== 2) throw Error("Falta el esquema de variantes.");
try {
  await batch(tables.map((sql) => ({ sql, args: [] })));
  console.log("Esquema de sabores y detalle histórico comprobado.");
} finally {
  await close();
}
