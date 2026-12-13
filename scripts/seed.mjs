import { readFile } from "node:fs/promises";
import { batch, close, password, cloud } from "../lib/db.mjs";
import { pathToFileURL } from "node:url";
import { clavesDeEquipo } from "./accesos.mjs";
import { atencionDelLocal, fichaDelLocal } from "./contacto.mjs";

// Productos del Drive. Importes en centavos y consumos ficticios para la prueba.
const products = [
  [
    "copa-rosinelda",
    "Copa Rosinelda",
    "Copas",
    450,
    "Tres bolas de helado sobre fruta fresca, con una frutilla en la cima.",
    { helado: 3, fruta: 120, fresa: 25 },
    "rosinelda",
  ],
  [
    "copa-tropical",
    "Copa Tropical",
    "Copas",
    425,
    "Fruta, helado y crema con dos barquillos y una cereza para terminar.",
    { helado: 2, fruta: 140, barquillo: 2, crema: 30 },
    "tropical",
  ],
  [
    "copa-amor",
    "Copa Amor",
    "Copas",
    475,
    "Frutillas picadas, helado y salsa de chocolate entre dos barquillos.",
    { helado: 3, fresa: 140, barquillo: 2, salsa: 20 },
    "amor",
  ],
  [
    "banana-split",
    "Banana Split",
    "Helados",
    475,
    "Banana y tres bolas de helado con frutillas a los lados.",
    { helado: 3, fruta: 100, fresa: 40 },
  ],
  [
    "mix",
    "Copa Mix",
    "Copas",
    350,
    "Helados de distintos sabores con frutilla y un barquillo crujiente.",
    { helado: 2, fresa: 30, barquillo: 1 },
  ],
  [
    "payaso",
    "Copa Payaso",
    "Copas",
    375,
    "Una cara de helado coronada con un cono y dos barquillos.",
    { helado: 2, cono: 1, barquillo: 2 },
  ],
  [
    "frisky",
    "Copa Frisky",
    "Copas",
    425,
    "Una copa alta con trozos de fruta y helado.",
    { helado: 2, fruta: 160 },
  ],
  [
    "paletas",
    "Helados de palo",
    "Helados",
    125,
    "Helados individuales servidos en vasito, listos para llevar.",
    { paleta: 1 },
  ],
  [
    "fresas",
    "Fresas con crema",
    "Frutería",
    325,
    "Frutillas en trozos entre capas de crema.",
    { fresa: 170, crema: 60 },
  ],
  [
    "duraznos",
    "Duraznos con crema",
    "Frutería",
    325,
    "Duraznos en copa con crema y un toque de frutilla.",
    { fruta: 170, fresa: 15, crema: 60 },
  ],
  [
    "ensalada",
    "Ensalada de frutas",
    "Frutería",
    375,
    "Fruta picada servida con crema y frutillas.",
    { fruta: 200, fresa: 30, crema: 45 },
  ],
  [
    "granizado",
    "Granizado de sabores",
    "Bebidas",
    275,
    "Una copa de hielo granizado con jarabe de sabor.",
    { hielo: 200, fresa: 30, fruta: 70 },
  ],
  [
    "natural",
    "Granizado natural",
    "Bebidas",
    300,
    "Fruta y hielo picado en un granizado de la casa.",
    { fruta: 160, hielo: 200 },
  ],
  [
    "frozen",
    "Frozen de sabores",
    "Bebidas",
    350,
    "Bebida helada con crema y un remolino de chocolate.",
    { leche: 200, crema: 45, salsa: 20, hielo: 90 },
  ],
  [
    "latte",
    "Latte frío",
    "Cafetería",
    275,
    "Café con leche fría servido en vaso alto.",
    { cafe: 1, leche: 170, hielo: 50 },
  ],
  ["affogato", "Affogato", "Cafetería", 300, "Una bola de helado bañada en café.", { cafe: 1, helado: 1 }],
  [
    "mocaccino",
    "Mocaccino",
    "Cafetería",
    300,
    "Café, chocolate y leche en una taza.",
    { cafe: 1, salsa: 20, leche: 160 },
  ],
  [
    "crepes",
    "Crepes",
    "Cafetería",
    425,
    "Crepe con frutillas, chocolate y una bola de helado.",
    { masa: 1, fresa: 60, salsa: 15, helado: 1 },
  ],
  [
    "waffles",
    "Waffles",
    "Cafetería",
    425,
    "Waffle con frutas frescas y helado.",
    { masa: 1, fruta: 50, fresa: 35, helado: 1 },
  ],
  [
    "sanduches",
    "Sánduches",
    "Cafetería",
    375,
    "Sánduche tostado con vegetales y guarnición.",
    { sanduche: 1 },
  ],
  [
    "desayuno",
    "Desayuno",
    "Cafetería",
    475,
    "Huevos, pan, jugo y café para empezar el día.",
    { desayuno: 1, cafe: 1 },
  ],
  ["sabor", "Bola de helado", "Sabores", 120, "Porción individual de helado.", { helado: 1 }, null, "mix"],
  [
    "cono",
    "Cono sencillo",
    "Conos",
    150,
    "Un cono con una bola de helado.",
    { helado: 1, cono: 1 },
    null,
    "payaso",
  ],
  [
    "chocolate",
    "Salsa de chocolate",
    "Toppings",
    40,
    "Porción extra de salsa de chocolate.",
    { salsa: 20 },
    null,
    "frozen",
  ],
];
const supplies = [
  ["helado", "Helado", "bolas", 180, 30],
  ["fruta", "Fruta mixta", "g", 8500, 1000],
  ["fresa", "Frutilla", "g", 2400, 500],
  ["barquillo", "Barquillo", "ud", 70, 10],
  ["cono", "Cono", "ud", 10, 10],
  ["crema", "Crema", "ml", 3500, 500],
  ["salsa", "Salsa de chocolate", "ml", 1300, 200],
  ["paleta", "Helado de palo", "ud", 40, 8],
  ["hielo", "Hielo", "g", 7000, 1000],
  ["leche", "Leche", "ml", 4600, 800],
  ["cafe", "Café", "dosis", 70, 12],
  ["masa", "Masa", "porciones", 35, 6],
  ["sanduche", "Sánduche preparado", "ud", 12, 4],
  ["desayuno", "Desayuno preparado", "ud", 8, 3],
];
export async function seed({ ofertaDemo = false } = {}) {
  const schema = await readFile(new URL("./schema.sql", import.meta.url), "utf8");
  const rows = [...fichaDelLocal, ...await atencionDelLocal()];
  const put = (sql, ...args) => rows.push({ sql, args });
  for (const sql of schema
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean))
    put(sql);
  for (const [role, pin] of Object.entries(clavesDeEquipo(process.env, !cloud)))
    put("INSERT OR IGNORE INTO users VALUES(?,?,?)", role, role, password(pin));
  // Identificador contable del canal de retiro. No tiene contraseña ni acceso al panel.
  if (process.env.ROSINELDA_RETIROS === "demo")
    put("INSERT OR IGNORE INTO users VALUES('web','caja','sin-acceso')");
  for (const s of supplies) put("INSERT OR IGNORE INTO supplies VALUES(?,?,?,?,?)", ...s);
  // Los identificadores originales permiten recuperar creaciones guardadas en el navegador.
  for (const [position, [id, title]] of [
    ["naranja", "Chocolate"],
    ["azul", "Chicle"],
    ["rosa", "Fresa"],
    ["amarillo", "Rompasa"],
    ["crema", "Vainilla"],
  ].entries()) {
    put("INSERT OR IGNORE INTO flavors(id,title,color,position,active) VALUES(?,?,?,?,1)", id, title, id, position);
  }
  for (const [i, [id, title, cat, price, text, recipe, hero, extra]] of products.entries()) {
    put(
      "INSERT OR IGNORE INTO products VALUES(?,?,?,?,?,1,?,?,?,?,?)",
      id,
      title,
      cat,
      text,
      price,
      (extra || id) + (["granizado", "natural"].includes(id) ? "-video" : "") + ".webp",
      extra || id === "affogato" ? null : "clip-" + id + ".mp4",
      hero ? "portada-" + hero + ".webp" : null,
      i,
      extra ? 0 : 1,
    );
    if (!extra) {
      put("INSERT OR IGNORE INTO gallery VALUES(?,?)", id, id + ".webp");
      if (["copa-tropical", "banana-split", "paletas", "sanduches"].includes(id))
        put("INSERT OR IGNORE INTO gallery VALUES(?,?)", id, id + "-dos.webp");
      if (["granizado", "natural"].includes(id))
        put("INSERT OR IGNORE INTO gallery VALUES(?,?)", id, id + "-video.webp");
    }
    for (const [supply, qty] of Object.entries(recipe)) {
      put(
        "INSERT OR IGNORE INTO recipes SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM settings WHERE id=1)",
        id,
        supply,
        qty,
      );
    }
  }
  // Retirar solo los ejemplos originales, una vez. Si el equipo los editó o vuelve a
  // activarlos después, la siguiente inicialización debe respetar esa decisión.
  put("CREATE TABLE IF NOT EXISTS seed_changes (name TEXT PRIMARY KEY)");
  const pendiente = "NOT EXISTS (SELECT 1 FROM seed_changes WHERE name='retirar-ejemplos')";
  put(
    `UPDATE promotions SET active=0 WHERE ${pendiente} AND (
      (id=1 AND product='copa-tropical' AND title=? AND description=?) OR
      (id=2 AND product='banana-split' AND title=? AND description=?))`,
    "La copa de la semana",
    "Descubre la Copa Tropical con fruta, crema y dos barquillos.",
    "Una pausa para dos",
    "Comparte un Banana Split con tres sabores de helado.",
  );
  put(
    `UPDATE products SET description=? WHERE ${pendiente} AND id='sabor' AND description=?`,
    "Porción individual de helado.",
    "Porción individual de helado de vainilla.",
  );
  put("INSERT OR IGNORE INTO seed_changes VALUES('retirar-ejemplos')");
  // La carga de las dos ofertas es explícita. No reactivarlas si el equipo las deshabilitó.
  if (ofertaDemo) {
    for (const [id, product, title, description, percent] of [
      [
        "promo-demo-banana",
        "banana-split",
        "Banana Split",
        "El descuento se aplica automáticamente en caja por cada Banana Split.",
        20,
      ],
      [
        "promo-demo-tropical",
        "copa-tropical",
        "Copa Tropical",
        "Fruta, crema y dos barquillos. La rebaja se aplica por cada copa, sin cupón.",
        10,
      ],
    ]) {
      put(
        `INSERT INTO promotions(title,description,product,active)
         SELECT ?,?,?,1 WHERE NOT EXISTS(SELECT 1 FROM seed_changes WHERE name=?)
         AND NOT EXISTS(SELECT 1 FROM promotions WHERE product=? AND active=1)`,
        title,
        description,
        product,
        id,
        product,
      );
      put(
        "INSERT INTO promotion_discounts(promo, percent) SELECT last_insert_rowid(),? WHERE changes()=1",
        percent,
      );
      put("INSERT OR IGNORE INTO seed_changes VALUES(?)", id);
    }
  }
  put("INSERT OR IGNORE INTO settings VALUES(1,15)");
  await batch(rows);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await seed({ ofertaDemo: process.argv.includes("--ofertas-demo") });
    console.log("Datos de demostración preparados en Turso", cloud ? "Cloud" : "local");
  } finally {
    await close();
  }
}
