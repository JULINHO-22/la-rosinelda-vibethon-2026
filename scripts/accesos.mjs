import { pathToFileURL } from "node:url";
import { close, cloud, password, useDb, verify } from "../lib/db.mjs";

// Exclusivas del entorno de evaluación en loopback. No se aceptan en Turso Cloud.
const locales = { admin: "DemoAdmin26!", caja: "DemoCaja26!" };

export function clavesDeEquipo(env = process.env, permitirDemoLocal = false) {
  const admin = env.ROSINELDA_ADMIN_PASSWORD;
  const caja = env.ROSINELDA_CASHIER_PASSWORD;
  if (permitirDemoLocal && !admin && !caja) return { ...locales };
  if (
    [admin, caja].some((key) => typeof key !== "string" || key.length < 16 || key.length > 128) ||
    admin === caja ||
    [admin, caja].some((key) => Object.values(locales).includes(key))
  )
    throw Error(
      "Define ROSINELDA_ADMIN_PASSWORD y ROSINELDA_CASHIER_PASSWORD con dos claves privadas distintas de 16 a 128 caracteres.",
    );
  return { admin, caja };
}

export async function rotarAccesos(env = process.env) {
  const claves = clavesDeEquipo(env);
  return useDb(async (db) => {
    let actualizadas = 0;
    for (const [rol, clave] of Object.entries(claves)) {
      const cuenta = await db.get("SELECT role,digest FROM users WHERE username=?", rol);
      if (cuenta?.role === rol && verify(clave, cuenta.digest)) continue;
      await db.run(
        "INSERT INTO users(username,role,digest) VALUES(?,?,?) ON CONFLICT(username) DO UPDATE SET role=excluded.role,digest=excluded.digest",
        rol,
        rol,
        password(clave),
      );
      await db.run("DELETE FROM sessions WHERE username=?", rol);
      actualizadas++;
    }
    return actualizadas;
  }, true);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const actualizadas = await rotarAccesos();
    console.log("Cuentas actualizadas en Turso " + (cloud ? "Cloud" : "local") + ": " + actualizadas);
  } finally {
    await close();
  }
}
