import { pathToFileURL } from "node:url";
import { batch, close, cloud } from "../lib/db.mjs";

// Ficha municipal, pin de Rosinelda en Maps y tarjeta de la casa en la revista del Geoparque.
// Las fuentes y la fecha de comprobación constan en PROYECTO.md.
export const fichaDelLocal = [
  {
    sql: `CREATE TABLE IF NOT EXISTS store_contact (
      id INTEGER PRIMARY KEY CHECK(id=1), address TEXT NOT NULL, city TEXT NOT NULL,
      phone TEXT, phoneLabel TEXT, email TEXT, facebook TEXT, instagram TEXT,
      directionsUrl TEXT NOT NULL, embedUrl TEXT NOT NULL, sourceUrl TEXT NOT NULL
    )`,
    args: [],
  },
  {
    sql: `INSERT OR IGNORE INTO store_contact
      (id,address,city,phone,phoneLabel,email,facebook,instagram,directionsUrl,embedUrl,sourceUrl)
      VALUES (1,?,?,?,?,?,?,?,?,?,?)`,
    args: [
      "Bartolomé García 345 y Av. Teodoro Gómez",
      "Ibarra, Imbabura · Ecuador",
      null,
      null,
      "artisanrosinelda@gmail.com",
      // Visit Ibarra enlaza este perfil. El arte del Drive incluye el icono de Instagram
      // sin identificar la cuenta. No deducir el usuario a partir del de Facebook.
      "https://www.facebook.com/rosineldaec",
      null,
      "https://www.google.com/maps/dir/?api=1&destination=Rosinelda%2C%20Ibarra&destination_place_id=ChIJSX7JQM88Ko4RBcCeIseaEd0",
      "", // Compatibilidad con la columna obligatoria de la primera versión del esquema.
      "https://visitibarra.ec/servicios_detalle.php?id=148",
    ],
  },
  // El participante descartó la antigua línea. Conservar cualquier sustitución posterior.
  {
    sql: "UPDATE store_contact SET phone=NULL,phoneLabel=NULL WHERE id=1 AND phone=?",
    args: ["+59362640108"],
  },
];

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await batch(fichaDelLocal);
    console.log("Ficha del local preparada en Turso", cloud ? "Cloud" : "local");
  } finally {
    await close();
  }
}
