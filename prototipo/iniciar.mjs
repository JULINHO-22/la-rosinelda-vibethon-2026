// Esta vista usa su propia base de demostración, incluso si hay otra tienda abierta.
delete process.env.TURSO_AUTH_TOKEN;
delete process.env.TURSO_DATABASE_URL;
delete process.env.VERCEL;
process.env.ROSINELDA_DB = ".data/parallax.db";
process.env.ROSINELDA_RETIROS = "demo";
const { seed } = await import("../scripts/seed.mjs");
await seed({ ofertaDemo: true });
