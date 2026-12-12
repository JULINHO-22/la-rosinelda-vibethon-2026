import { list, put } from "@vercel/blob";
import { readFile } from "node:fs/promises";
import { batch, close, cloud, useDb } from "../lib/db.mjs";
import { createHash } from "node:crypto";
import { archivosDeMarcaYCarta } from "./recursos.mjs";
const soloBlob = process.argv.includes("--solo-blob");
if ((!soloBlob && !cloud) || !process.env.BLOB_READ_WRITE_TOKEN)
  throw Error("Configura Turso Cloud y el token de Blob para migrar los medios.");
if (soloBlob && !cloud) {
  // Leer el catálogo de la semilla de forma aislada, incluso si la caja local está abierta.
  process.env.ROSINELDA_DB = ":memory:";
  const { seed } = await import("./seed.mjs");
  await seed();
}
const existentes = new Map();
let cursor;
do {
  const pagina = await list({ prefix: "rosinelda/", cursor });
  for (const archivo of pagina.blobs) existentes.set(archivo.pathname, archivo.url);
  cursor = pagina.cursor;
} while (cursor);

async function subir(filename) {
  const bytes = await readFile("catalogo/assets/" + filename);
  const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  const path = "rosinelda/" + digest + "/" + filename;
  if (existentes.has(path)) return existentes.get(path);
  const file = await put(path, bytes, { access: "public", addRandomSuffix: false, allowOverwrite: true });
  return file.url;
}

try {
  const archivos = await useDb(async (db) => {
    const requeridos = await archivosDeMarcaYCarta(db);
    // Los archivos del panel ya viven en Blob y no forman parte del Drive.
    for (const name of requeridos) if (name.startsWith("subida-")) requeridos.delete(name);
    if (process.argv.includes("--faltantes")) {
      for (const { filename } of await db.all("SELECT filename FROM media")) requeridos.delete(filename);
    }
    return [...requeridos];
  });
  const registros = [];
  for (let i = 0; i < archivos.length; i += 4) {
    const grupo = archivos.slice(i, i + 4);
    const urls = await Promise.all(grupo.map(subir));
    for (const [n, nombre] of grupo.entries()) {
      registros.push({
        sql: "INSERT OR REPLACE INTO media(filename,url) VALUES (?,?)",
        args: [nombre, urls[n]],
      });
    }
  }
  if (!soloBlob && registros.length) await batch(registros);
  console.log(
    archivos.length +
      (soloBlob
        ? " archivos disponibles en Vercel Blob."
        : " archivos de Vercel Blob registrados en Turso Cloud."),
  );
} finally {
  await close();
}
