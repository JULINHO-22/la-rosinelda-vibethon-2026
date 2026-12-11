import { mkdir } from "node:fs/promises";
import { connect as remote } from "@tursodatabase/serverless";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";

const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken, VERCEL } = process.env;
export const cloud = Boolean(url && authToken);
if ((url || authToken || VERCEL) && !cloud)
  throw Error("Configura TURSO_DATABASE_URL y TURSO_AUTH_TOKEN.");
let local;
async function connection() {
  if (cloud) return remote({ url, authToken });
  if (!local) {
    await mkdir(".data", { recursive: true });
    const { connect } = await import("@tursodatabase/database");
    local = await connect(process.env.ROSINELDA_DB || ".data/rosinelda.db");
    await local.exec("PRAGMA foreign_keys=ON");
  }
  return local;
}
function queries(db) {
  if (cloud) return db;
  return {
    run: (sql, ...args) => db.prepare(sql).run(args),
    get: (sql, ...args) => db.prepare(sql).get(args),
    all: (sql, ...args) => db.prepare(sql).all(args),
  };
}
// Una conexión local compartida nunca intercala consultas de solicitudes distintas.
let queue = Promise.resolve();
export function useDb(fn, write = false) {
  const work = async () => {
    const db = await connection();
    if (cloud) {
      try {
        return await (write ? db.transactionAsync(async (tx) => fn(tx)).immediate() : fn(db));
      } finally {
        await db.close().catch(() => {});
      }
    }
    if (!write) return fn(queries(db));
    return db.transaction(async () => fn(queries(db))).immediate();
  };
  if (cloud) return work();
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}
export async function batch(rows) {
  if (cloud) return useDb((db) => db.batch(rows, "immediate"));
  return useDb(async (db) => {
    for (const { sql, args } of rows) await db.run(sql, ...args);
  }, true);
}
export async function close() {
  if (local) {
    await local.close();
    local = null;
  }
}
export const hash = (s) => createHash("sha256").update(s).digest("hex");
export function password(value, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(value, salt, 32).toString("hex");
}
export const verify = (value, stored) =>
  timingSafeEqual(Buffer.from(stored), Buffer.from(password(value, stored.split(":")[0])));
export const today = () => new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10);
