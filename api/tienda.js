import { randomBytes } from "node:crypto";
import { invoiceQR, loyalty } from "../lib/loyalty.mjs";
import { useDb, hash, verify } from "../lib/db.mjs";
import { upload } from "../lib/upload.mjs";
import { availability, preorder, pickups, pickupStatus, updatePickup } from "../lib/pickups.mjs";
import {
  catalog,
  panel,
  checkoutCatalog,
  checkout,
  invoice,
  stockHistory,
  manage,
  check,
} from "../lib/shop.mjs";
async function read(req, limit) {
  check(req.headers["content-type"]?.split(";")[0] === "application/json", "Envía JSON.", 415);
  if (req.headers.origin)
    check(new URL(req.headers.origin).host === req.headers.host, "Origen no válido.", 403);
  check(!(Number(req.headers["content-length"]) > limit), "Solicitud demasiado grande.", 413);
  if (req.body && typeof req.body === "object") return req.body;
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    check(body.length <= limit, "Solicitud demasiado grande.", 413);
  }
  try {
    return JSON.parse(body);
  } catch {
    check(false, "Solicitud no válida.");
  }
}
export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "private, no-store");
  try {
    const { searchParams } = new URL(req.url, "http://localhost");
    const op = searchParams.get("op") || "catalog";
    const viaGet = ["catalog", "panel", "revision", "invoice", "movements", "session", "pickups"].includes(
      op,
    );
    const readOnly = viaGet || op === "pickupStatus" || op === "loyalty" || op === "availability";
    check(req.method === (viaGet ? "GET" : "POST"), "Método no permitido.", 405);
    const input = viaGet ? {} : await read(req, op === "upload" ? 4194400 : 40000);
    check(input && typeof input === "object" && !Array.isArray(input), "Datos no válidos.");
    const sid = hash(req.headers.cookie?.match(/(?:^|;\s*)ros_session=([a-f0-9]{64})(?:;|$)/)?.[1] || "");
    if (op === "upload") {
      res.end(JSON.stringify(await upload(sid, input)));
      return;
    }
    const cookie = (token, age) =>
      res.setHeader(
        "Set-Cookie",
        "ros_session=" +
          token +
          "; HttpOnly; Path=/; SameSite=Lax; Max-Age=" +
          age +
          (process.env.VERCEL ? "; Secure" : ""),
      );
    const output = await useDb(async (db) => {
      if (op === "catalog") return catalog(db);
      if (op === "loyalty") return loyalty(db, input.club);
      if (op === "preorder" || op === "pickupStatus" || op === "availability") {
        check(process.env.ROSINELDA_RETIROS === "demo", "Los pedidos de prueba no están habilitados.", 404);
        if (op === "availability") return availability(db, input);
        return op === "preorder" ? preorder(db, input) : pickupStatus(db, input);
      }
      if (op === "login") {
        const u = await db.get(
          "SELECT * FROM users WHERE username=? AND username IN ('admin','caja')",
          String(input.username),
        );
        check(
          u &&
            typeof input.password === "string" &&
            input.password.length <= 128 &&
            verify(input.password, u.digest),
          "Usuario o contraseña incorrectos.",
          401,
        );
        const token = randomBytes(32).toString("hex");
        await db.run("DELETE FROM sessions WHERE expires<=? OR token=?", Date.now(), sid);
        await db.run("INSERT INTO sessions VALUES(?,?,?)", hash(token), u.username, Date.now() + 28800000);
        cookie(token, 28800);
        return { role: u.role };
      }
      if (op === "logout") {
        await db.run("DELETE FROM sessions WHERE token=?", sid);
        cookie("", 0);
        return { ok: true };
      }
      if (op === "revision") {
        // Una sola consulta indexada valida la sesión y lee la versión de caja.
        const current = await db.get(
          "SELECT r.revision FROM sessions s JOIN users u ON s.username=u.username " +
            "JOIN catalog_revision r ON r.id=1 WHERE s.token=? AND s.expires>?",
          sid,
          Date.now(),
        );
        check(current, "Inicia sesión para continuar.", 401);
        const known = searchParams.get("from");
        return known === null || known === String(current.revision)
          ? current
          : checkoutCatalog(db, current.revision);
      }
      const user = await db.get(
        "SELECT u.username,u.role FROM sessions s JOIN users u ON s.username=u.username WHERE s.token=? AND s.expires>?",
        sid,
        Date.now(),
      );
      if (op === "session") return { loggedIn: Boolean(user) };
      check(user, "Inicia sesión para continuar.", 401);
      if (op === "panel") return { ...(await panel(db, user)), pickups: await pickups(db) };
      if (op === "pickups") return pickups(db);
      if (op === "pickupState") return updatePickup(db, input, user);
      if (op === "invoice") {
        const detail = await invoice(db, Number(searchParams.get("number")));
        return { ...detail, qr: invoiceQR(detail) };
      }
      if (op === "movements") return stockHistory(db, Number(searchParams.get("before")));
      if (op === "checkout") return checkout(db, input, user);
      return manage(db, op, input, user);
    }, !readOnly);
    res.end(JSON.stringify(output));
  } catch (e) {
    if (!e.status)
      console.error("Error de operación", e.name, e.code || "", process.env.VERCEL ? "" : e.message);
    res.statusCode = e.status || 500;
    res.end(
      JSON.stringify({
        error: e.status ? e.message : "No se pudo completar la operación. Vuelve a intentarlo.",
      }),
    );
  }
}
