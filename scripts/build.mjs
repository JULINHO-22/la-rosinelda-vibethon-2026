import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { archivosDeMarcaYCarta } from "./recursos.mjs";
import { esMedioPublico } from "../lib/media.mjs";
import { paginasPublicas, recursosPublicos, recursoPublico } from "../prototipo/vista.mjs";

const media = new Map();
if (process.env.VERCEL || process.env.TURSO_DATABASE_URL) {
  const { useDb } = await import("../lib/db.mjs");
  await useDb(async (db) => {
    for (const row of await db.all("SELECT filename,url FROM media WHERE url<>''")) {
      if (!esMedioPublico(row.url)) throw Error("URL de medio no pública");
      media.set(row.filename, row.url);
    }
    for (const name of await archivosDeMarcaYCarta(db)) {
      if (!media.has(name)) throw Error("Falta subir a Vercel Blob con npm run media: " + name);
    }
  });
}
await mkdir("dist/assets", { recursive: true });
await mkdir("dist/prototipo", { recursive: true });
await cp("node_modules/pdf-lib/dist/pdf-lib.esm.min.js", "dist/pdf-lib.esm.min.js");
await cp("node_modules/pdf-lib/LICENSE.md", "dist/pdf-lib-LICENSE.txt");
const conMedios = (html) => html.replace(/\/assets\/([\w.-]+)/g, (local, file) => media.get(file) || local);
for (const name of await readdir("catalogo")) {
  if (!/\.(css|js|html)$/.test(name) || name === "index.html" || recursosPublicos.includes("/" + name))
    continue;
  let content = await readFile("catalogo/" + name, "utf8");
  if (name.endsWith(".html")) content = conMedios(content);
  await writeFile("dist/" + name, content);
}
for (const ruta of paginasPublicas) {
  const { contenido } = await recursoPublico(ruta);
  await writeFile("dist" + (ruta === "/" ? "/index" : ruta) + ".html", conMedios(contenido));
}
for (const ruta of recursosPublicos) {
  const { contenido } = await recursoPublico(ruta);
  await writeFile("dist" + ruta, contenido);
}
for (const name of await readdir("catalogo/assets")) {
  const fuentePublica = name.startsWith("open-sans-") || name.startsWith("pacifico-");
  const localPhoto = !media.size && /\.(webp|mp4)$|^rosinelda_logo_Color\.svg$/.test(name);
  if (fuentePublica || localPhoto || name === "ibarra.json")
    await cp("catalogo/assets/" + name, "dist/assets/" + name);
  else await rm("dist/assets/" + name, { force: true });
}
