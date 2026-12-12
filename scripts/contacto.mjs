import { pathToFileURL } from "node:url";
import { batch, close, cloud } from "../lib/db.mjs";

// Datos de presentación verificados en la marca y en la ficha municipal.
// El texto acompaña al año y la ciudad de la ficha, sin repetirlos dentro de la historia.
export const perfilDelLocal = [
  {
    sql: `CREATE TABLE IF NOT EXISTS store_profile (
      id INTEGER PRIMARY KEY REFERENCES store_contact(id) CHECK(id=1),
      foundedYear INTEGER NOT NULL CHECK(foundedYear BETWEEN 1000 AND 9999),
      story TEXT NOT NULL, sourceLabel TEXT NOT NULL
    )`,
    args: [],
  },
  {
    sql: "INSERT OR IGNORE INTO store_profile(id,foundedYear,story,sourceLabel) VALUES(1,?,?,?)",
    args: [1988, "Aquí el café se acompaña con humitas, quimbolitos y tamales lojanos.", "Visit Ibarra"],
  },
];

// Ficha municipal, pin de Rosinelda en Maps y tarjeta de la casa en la revista del Geoparque.
// Las fuentes y la fecha de comprobación constan en PROYECTO.md.
// Perfil facilitado por el participante el 12 de diciembre de 2026.
export const instagramLocal = {
  sql: "UPDATE store_contact SET instagram=? WHERE id=1 AND COALESCE(instagram,'')=''",
  args: ["https://www.instagram.com/rosinelda_ec/"],
};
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
      // Facebook figura en Visit Ibarra.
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
  instagramLocal,
  ...perfilDelLocal,
];

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const soloPerfil = process.argv.includes("--perfil");
    await batch(soloPerfil ? perfilDelLocal : fichaDelLocal);
    console.log(soloPerfil ? "Perfil del local preparado" : "Ficha del local preparada", cloud ? "en Turso Cloud" : "en Turso local");
  } finally {
    await close();
  }
}
