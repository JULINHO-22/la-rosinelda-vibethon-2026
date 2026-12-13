import { pathToFileURL } from "node:url";
import { batch, close, cloud, useDb } from "../lib/db.mjs";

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

// Celular de Visit Ibarra (ficha 148). El horario del directorio es orientativo.
// La migración no reemplaza datos posteriores del establecimiento.
const correo = "artisanrosinelda@gmail.com";
const camposHorario = {
  hours: "TEXT",
  hoursSource: "TEXT",
  hoursDemo: "INTEGER NOT NULL DEFAULT 0 CHECK(hoursDemo IN (0,1))",
};

// En instalaciones anteriores se amplía la ficha sin cambiar sus relaciones.
export async function atencionDelLocal() {
  const campos = await useDb((db) => db.all("PRAGMA table_info(store_profile)"));
  const cambios = Object.entries(camposHorario)
    .filter(([campo]) => !campos.some(({ name }) => name === campo))
    .map(([campo, tipo]) => ({ sql: `ALTER TABLE store_profile ADD COLUMN ${campo} ${tipo}`, args: [] }));
  return [...cambios, ...datosDeAtencion];
}

const datosDeAtencion = [
  {
    sql: "UPDATE store_contact SET phone=?,phoneLabel=? WHERE id=1 AND TRIM(COALESCE(phone,'')) IN ('',?)",
    args: ["+593992579079", "099 257 9079", "+59362640108"],
  },
  {
    sql: "UPDATE store_contact SET email=? WHERE id=1 AND TRIM(COALESCE(email,''))=''",
    args: [correo],
  },
  {
    sql: "UPDATE store_profile SET hours=?,hoursSource=?,hoursDemo=0 WHERE id=1 AND hours IS NULL",
    args: ["Lunes a domingo de 09:30 a 19:30", "https://es.restaurantguru.com/Rosinelda-Ibarra"],
  },
];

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
      correo,
      // Facebook figura en Visit Ibarra.
      "https://www.facebook.com/rosineldaec",
      null,
      "https://www.google.com/maps/dir/?api=1&destination=Rosinelda%2C%20Ibarra&destination_place_id=ChIJSX7JQM88Ko4RBcCeIseaEd0",
      "", // Compatibilidad con la columna obligatoria de la primera versión del esquema.
      "https://visitibarra.ec/servicios_detalle.php?id=148",
    ],
  },
  instagramLocal,
  ...perfilDelLocal,
];

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const soloPerfil = process.argv.includes("--perfil");
    const soloAtencion = process.argv.includes("--horario");
    if (process.argv.includes("--cloud") && !cloud) throw Error("No se configuró la conexión a Turso Cloud.");
    const base = soloAtencion ? [] : soloPerfil ? perfilDelLocal : fichaDelLocal;
    await batch([...base, ...await atencionDelLocal()]);
    console.log("Datos del local preparados", cloud ? "en Turso Cloud" : "en Turso local");
  } finally {
    await close();
  }
}
