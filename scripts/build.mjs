import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { archivosDeMarcaYCarta } from "./recursos.mjs";

const media = new Map();
if (process.env.VERCEL || process.env.TURSO_DATABASE_URL) {
  const { useDb } = await import("../lib/db.mjs");
  await useDb(async (db) => {
    for (const row of await db.all("SELECT filename,url FROM media")) media.set(row.filename, row.url);
    for (const name of await archivosDeMarcaYCarta(db)) {
      if (!media.has(name)) throw Error("Falta subir a Vercel Blob con npm run media: " + name);
    }
  });
}
await mkdir("dist/assets", { recursive: true });
for (const name of await readdir("catalogo")) {
  if (!/\.(css|js|html)$/.test(name)) continue;
  let content = await readFile("catalogo/" + name, "utf8");
  if (name.endsWith(".html"))
    content = content.replace(/\/assets\/([\w.-]+)/g, (local, file) => media.get(file) || local);
  await writeFile("dist/" + name, content);
}
for (const name of await readdir("catalogo/assets")) {
  const fallbackFont = name.startsWith("open-sans-");
  const localPhoto = !media.size && /\.(webp|mp4)$|^rosinelda_logo_Color\.svg$/.test(name);
  if (fallbackFont || localPhoto) await cp("catalogo/assets/" + name, "dist/assets/" + name);
  else await rm("dist/assets/" + name, { force: true });
}
