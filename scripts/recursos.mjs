import { copasConEscena, familiasDePortada, nombreVistaPrevia } from "../catalogo/portadas-medios.js";
import { productosConCartel } from "../catalogo/artes.js";

// Recursos que se usan también antes de iniciar sesión o fuera de una ficha.
export const mediaFijos = [
  "rosinelda_logo_Color.svg",
  "nela-mascota.webp",
  ...productosConCartel.map((id) => "cartel-" + id + ".webp"),
  "portada-rosinelda.webp",
  "placer.webp",
  "archivo-placer-completa.webp",
  "crepes.webp",
  "desayuno.webp",
  "archivo-desayunos.webp",
  "archivo-copa-rosinelda.webp",
  "archivo-duraznos.webp",
  "banana-giro.mp4",
  "escena-fruta-kiwi.webp",
  "escena-fruta-frutilla.webp",
  "escena-fruta-cereza.webp",
  ...copasConEscena.flatMap((id) => ["escena-" + id + ".webp", "escena-" + id + "-movil.webp"]),
  ...copasConEscena.map((id) => "cine-" + id + ".mp4"),
  ...copasConEscena.map((id) => "recorte-" + id + ".webp"),
  ...familiasDePortada.map((familia) => familia.image),
];

export async function archivosDeMarcaYCarta(db) {
  const rows = await db.all(`
    SELECT image AS filename FROM products
    UNION SELECT hero FROM products WHERE hero IS NOT NULL
    UNION SELECT clip FROM products WHERE clip IS NOT NULL
    UNION SELECT filename FROM gallery
  `);
  const archivos = new Set(mediaFijos);
  for (const { filename } of rows) {
    archivos.add(filename);
    archivos.add(nombreVistaPrevia(filename));
  }
  return archivos;
}
