import { mkdir, writeFile } from "node:fs/promises";
import { cloud, hash, useDb } from "./db.mjs";
import { esMedioPublico } from "./media.mjs";
import { check } from "./shop.mjs";

// La beta comparte sus cuentas. El límite es del almacén completo, incluso
// si se cambian los productos o se inicia otra sesión.
const maxFiles = 24;

function extension(bytes) {
  const tag = (i) => bytes.toString("latin1", i, i + 4);
  if (bytes.length >= 30 && tag(0) === "RIFF" && bytes.readUInt32LE(4) === bytes.length - 8 &&
      tag(8) === "WEBP" && ["VP8 ", "VP8L", "VP8X"].includes(tag(12)) &&
      bytes.readUInt32LE(16) <= bytes.length - 20) return "webp";
  if (tag(4) !== "ftyp") return;
  let movie = false, media = false;
  for (let offset = 0; offset < bytes.length;) {
    if (offset + 8 > bytes.length) return;
    const length = bytes.readUInt32BE(offset);
    if (length < 8 || offset + length > bytes.length) return;
    const type = tag(offset + 4);
    if (type === "moov") {
      const box = bytes.subarray(offset + 8, offset + length);
      movie = box.includes("vide") && box.includes("avc1") && box.includes("trak");
    }
    if (type === "mdat" && length > 8) media = true;
    offset += length;
  }
  if (movie && media) return "mp4";
}

async function store(filename, bytes, ext) {
  if (!cloud) {
    await mkdir(".data/subidas", { recursive: true });
    await writeFile(".data/subidas/" + filename, bytes);
    return "/assets/" + filename;
  }
  const { put } = await import("@vercel/blob");
  const { url } = await put("rosinelda/productos/" + filename, bytes, {
    access: "public", addRandomSuffix: false, allowOverwrite: true,
    contentType: ext === "webp" ? "image/webp" : "video/mp4",
  });
  if (!esMedioPublico(url)) throw Error("Dirección de Blob inesperada.");
  return url;
}

export async function upload(sid, { bytes }) {
  const { filename, buffer, ext } = await useDb(async (db) => {
    const user = await db.get(
      "SELECT role FROM sessions JOIN users USING(username) WHERE token=? AND expires>?", sid, Date.now(),
    );
    check(user, "Inicia sesión para continuar.", 401);
    check(user.role === "admin", "Solo un administrador puede subir archivos.", 403);
    check(typeof bytes === "string" && bytes.length <= 4194304, "El archivo supera los 3 MB.", 413);
    const buffer = Buffer.from(bytes, "base64");
    const ext = extension(buffer);
    check(ext, "Elige una foto válida o un video MP4 con códec H.264.");
    const filename = "subida-" + hash(buffer) + "." + ext;
    const current = await db.get("SELECT url FROM media WHERE filename=?", filename);
    if (current) {
      check(current.url, "El archivo todavía se está subiendo. Vuelve a intentarlo.", 409);
      return { filename };
    }
    const { n } = await db.get("SELECT COUNT(*) AS n FROM media WHERE filename LIKE 'subida-%'");
    check(n < maxFiles, "Se alcanzó el límite de 24 archivos de la beta. Elige uno de la galería.", 409);
    await db.run("INSERT INTO media(filename,url) VALUES(?, '')", filename);
    return { filename, buffer, ext };
  }, true);
  if (!buffer) return { filename };
  // No mantener la transacción de Turso abierta mientras responde Blob.
  try {
    const url = await store(filename, buffer, ext);
    await useDb((db) => db.run("UPDATE media SET url=? WHERE filename=?", url, filename), true);
    return { filename };
  } catch {
    await useDb((db) => db.run("DELETE FROM media WHERE filename=? AND url=''", filename), true);
    check(false, "No se pudo guardar el archivo. Reintenta la carga.", 503);
  }
}
