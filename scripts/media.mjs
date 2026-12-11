import { put } from "@vercel/blob";
import { readFile } from "node:fs/promises";
import { cloud, useDb } from "../lib/db.mjs";
import { createHash } from "node:crypto";
import { archivosDeMarcaYCarta } from "./recursos.mjs";
if (!cloud || !process.env.BLOB_READ_WRITE_TOKEN)
  throw Error("Configura Turso Cloud y el token de Blob para migrar los medios.");
for (const filename of await useDb(archivosDeMarcaYCarta)) {
  const bytes = await readFile("catalogo/assets/" + filename);
  const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  const path = "rosinelda/" + digest + "/" + filename;
  const previous = await useDb((db) => db.get("SELECT url FROM media WHERE filename=?", filename));
  if (previous?.url.endsWith("/" + path)) continue;
  const file = await put(path, bytes, {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
  await useDb(
    (db) => db.run("INSERT OR REPLACE INTO media(filename,url) VALUES (?,?)", filename, file.url),
    true,
  );
  console.log(filename);
}
