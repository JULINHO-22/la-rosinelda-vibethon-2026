import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { chromium } from "playwright";

// El backend lee su configuración al importarse. Aislarlo antes de cargar la tienda.
delete process.env.TURSO_DATABASE_URL;
delete process.env.TURSO_AUTH_TOKEN;
delete process.env.VERCEL;
process.env.ROSINELDA_DB = ":memory:";
process.env.ROSINELDA_RETIROS = "demo";
process.env.ROSINELDA_ADMIN_PASSWORD = randomBytes(24).toString("hex");
process.env.ROSINELDA_CASHIER_PASSWORD = randomBytes(24).toString("hex");
const { close, useDb, cloud } = await import("../../lib/db.mjs");
assert.equal(cloud, false);
const { seed } = await import("../../scripts/seed.mjs");
const { crearServidor } = await import("../../catalogo/servir.mjs");

let browser;
before(async () => {
  try {
    browser = await chromium.launch();
  } catch (error) {
    if (!error.message.includes("Executable doesn't exist")) throw error;
    try {
      browser = await chromium.launch({ channel: "chrome" });
    } catch (cause) {
      throw new Error("Instala Chromium con npx playwright install chromium y repite npm run test:ui.", { cause });
    }
  }
});
after(async () => browser?.close());

const dispositivos = [
  { nombre: "móvil", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { nombre: "escritorio", viewport: { width: 1440, height: 900 } },
];

async function abrir(t, opciones) {
  let ctx, servidor;
  const errores = [];
  t.after(async () => {
    await ctx?.close();
    if (servidor?.listening) await new Promise((resolve) => servidor.close(resolve));
    await close();
    assert.deepEqual(errores, []);
  });
  await seed({ ofertaDemo: true });
  servidor = await crearServidor({ parallax: true });
  servidor.listen(0, "127.0.0.1");
  await once(servidor, "listening");
  const baseURL = "http://127.0.0.1:" + servidor.address().port;
  ctx = await browser.newContext({ baseURL, ...opciones, serviceWorkers: "block" });
  await ctx.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === baseURL) return route.continue();
    errores.push("Conexión externa a " + url.origin);
    return route.abort();
  });
  await ctx.routeWebSocket("**/*", (socket) => {
    errores.push("WebSocket inesperado");
    return socket.close();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && ["document", "script", "stylesheet"].includes(r.request().resourceType()))
      errores.push(r.status() + " " + new URL(r.url()).pathname);
  });
  return page;
}

async function conoTriple(page) {
  await page.goto("/catalogo#crear-helado");
  await page.locator('#taller [data-base="cono"]').click();
  await page.locator(".taller-mas").click();
  await page.locator(".taller-mas").click();
  const sabores = ["Rompasa", "Chocolate", "Rompasa"];
  for (const [i, nombre] of sabores.entries())
    await page.locator(".taller-fila").nth(i).getByRole("radio", { name: nombre }).check();
  await page.locator(".taller-extra input").check();
  await page.locator(".taller-guardar").click();
  await page.locator("#saved[open]").waitFor();
  assert.equal(await page.locator("#saved [data-importe]").innerText(), "$4,30");
}

const cuentas = () => useDb((db) => db.get(`
  SELECT (SELECT COUNT(*) FROM sales) AS ventas,
         (SELECT COUNT(*) FROM invoices) AS facturas,
         (SELECT COUNT(*) FROM pickups) AS retiros,
         (SELECT COUNT(*) FROM payments WHERE status='rejected') AS rechazos,
         (SELECT COUNT(*) FROM loyalty_events) AS sellos,
         (SELECT stock FROM supplies WHERE id='cono') AS conos`));

for (const { nombre, ...opciones } of dispositivos) {
  test(nombre + " · al agotarse los conos se conserva la receta y se ofrece el vasito", async (t) => {
    const page = await abrir(t, opciones);
    await page.clock.setFixedTime(new Date("2026-12-11T23:46:00-05:00"));
    await conoTriple(page);
    await page.locator(".lista-pedir").click();
    await page.locator(".pedido-pagar:enabled").waitFor();
    assert.match(await page.locator(".pedido-horas label").first().innerText(), /00:01 h\s+mañana/i);
    // Otro cliente agota el inventario justo después de la primera comprobación.
    await useDb((db) => db.run("UPDATE supplies SET stock=0 WHERE id='cono'"), true);
    const antes = await cuentas();
    await page.locator(".pedido-pagar").click();
    await page.locator("#pedido .disponibilidad.problema").waitFor();
    assert.equal(await page.locator(".pedido-pagar").isDisabled(), true);
    await page.locator(".pedido-editar").click();
    await page.locator("#saved .disponibilidad.problema").waitFor();
    assert.equal(await page.locator(".lista-pedir").isDisabled(), true);
    await page.locator("#saved .cambiar-vasito").click();
    await page.locator(".lista-pedir:enabled").waitFor();
    const pedido = await page.locator("#combinaciones").innerText();
    assert.match(pedido, /Vasito de 3 bolas/);
    assert.match(pedido, /Rompasa · Chocolate · Rompasa \+ salsa de chocolate/);
    assert.equal(await page.locator("#saved [data-importe]").innerText(), "$4,00");
    assert.deepEqual(await cuentas(), antes);
    await page.locator(".lista-pedir").click();
    await page.locator(".pedido-pagar").click();
    await page.locator(".pedido-codigo strong").waitFor();
    assert.equal((await cuentas()).conos, 0);
    await page.locator(".pedido-cerrar").click();
    await page.locator("#saved[open] .empty").waitFor();
    assert.equal(await page.locator("#combinaciones li").count(), 0);
  });

  test(nombre + " · rechazo, doble pulsación, historial, sellos y limpieza de la selección pagada", async (t) => {
    const page = await abrir(t, opciones);
    await conoTriple(page);
    await page.locator("#saved .close").click();
    await page.locator('.products .save[data-id="copa-rosinelda"]').click();
    await page.locator(".favorites").click();
    await page.locator("#combinaciones .para-pedir").uncheck();
    await page.locator(".lista-pedir").click();
    const modal = page.locator("#pedido");
    await modal.locator("summary").click();
    await modal.locator(".club-nueva").click();
    await modal.getByText("0 / 10", { exact: true }).waitFor();
    let intentos = 0;
    page.on("request", (r) => {
      if (r.url().endsWith("/api/tienda?op=preorder")) intentos++;
    });
    await modal.locator('input[value="prueba-no"]').check();
    await modal.locator(".pedido-pagar").click();
    await modal.locator(".pedido-alerta").filter({ hasText: /rechazado/i }).waitFor();
    const rechazado = await cuentas();
    assert.deepEqual(rechazado, { ventas: 0, facturas: 0, retiros: 0, rechazos: 1, sellos: 0, conos: 10 });
    assert.equal(await modal.locator(".pedido-total strong").innerText(), "$4,50");
    await modal.locator('input[value="prueba-ok"]').check();
    await modal.locator(".pedido-pagar").dblclick();
    await modal.locator(".pedido-codigo strong").waitFor();
    assert.equal(intentos, 2, "Un intento rechazado y un pago aprobado, sin duplicados");
    assert.deepEqual(await cuentas(), { ...rechazado, ventas: 1, facturas: 1, retiros: 1, sellos: 1 });
    await modal.locator(".pedido-volver").click();
    await modal.locator(".pedido-historial button").first().waitFor();
    assert.equal(await modal.locator(".pedido-historial button").count(), 1);
    await page.reload();
    await page.locator(".favorites").click();
    const bolsa = page.locator("#saved[open]");
    await bolsa.waitFor();
    assert.equal(await bolsa.locator("li").count(), 1);
    assert.match(await bolsa.innerText(), /Cono de 3 bolas/);
    assert.doesNotMatch(await bolsa.innerText(), /Copa Rosinelda/);
    await bolsa.locator(".club-acceso").click();
    await modal.getByText("1 / 10", { exact: true }).waitFor();
  });

  test(nombre + " · el pago directo descuenta solo las unidades pagadas, también tras recargar", async (t) => {
    const page = await abrir(t, opciones);
    await page.goto("/catalogo");
    await page.locator('.products .save[data-id="paletas"]').click();
    await page.locator(".favorites").click();
    const bolsa = page.locator("#saved[open]");
    const modal = page.locator("#pedido[open]");
    await bolsa.locator(".unidades input").fill("3");
    await bolsa.locator(".lista-pedir:enabled").waitFor();
    assert.equal(await bolsa.locator("[data-importe]").innerText(), "$3,75");
    await bolsa.locator(".open").click();
    await page.locator("#detail .pedido-directo").click();
    await modal.locator(".unidades input").fill("2");
    await modal.locator(".pedido-pagar").click();
    await modal.locator(".pedido-codigo strong").waitFor();
    assert.equal(await modal.locator(".pedido-total strong").innerText(), "$2,50");
    await page.reload();
    await page.locator(".favorites").click();
    assert.equal(await bolsa.locator(".unidades input").inputValue(), "1");
    assert.equal(await bolsa.locator("[data-importe]").innerText(), "$1,25");
    await bolsa.locator(".lista-pedir").click();
    await modal.locator(".pedido-pagar").click();
    await modal.locator(".pedido-codigo strong").waitFor();
    await page.reload();
    await page.locator(".favorites").click();
    await bolsa.locator(".empty").waitFor();
    assert.equal(await bolsa.locator("li").count(), 0);
    assert.equal(await page.locator("#total").isHidden(), true);
    assert.equal((await cuentas()).ventas, 2);
  });

  test(nombre + " · Nela recuerda exclusiones y calcula tres paletas sin enviar la conversación", async (t) => {
    const page = await abrir(t, opciones);
    await page.goto("/catalogo");
    await page.locator(".chat-flotante").click();
    const llamadas = [];
    page.on("request", (r) => {
      const url = new URL(r.url());
      if (["xhr", "fetch", "ping", "eventsource"].includes(r.resourceType()) || r.method() !== "GET" || url.search)
        llamadas.push([r.method(), url.pathname + url.search, r.postData()]);
    });
    async function enviar(texto) {
      const respuestas = page.locator(".chat-respuesta");
      const siguiente = respuestas.nth(await respuestas.count());
      await page.locator("#chat input").fill(texto);
      await page.locator("#chat input").press("Enter");
      await siguiente.waitFor();
      return siguiente;
    }
    const primeras = await (await enviar("No quiero las copas")).locator(".chat-producto strong").allTextContents();
    const otras = await (await enviar("Dime qué más opciones")).locator(".chat-producto strong").allTextContents();
    assert.ok(primeras.length && otras.length);
    assert.doesNotMatch([...primeras, ...otras].join(" "), /\bcopa\b/i);
    assert.ok(otras.every((s) => !primeras.includes(s)));
    const importe = await enviar("¿Cuánto cuestan tres paletas?");
    assert.match(await importe.innerText(), /\$3,75/);
    assert.deepEqual(llamadas, []);
    const stock = await enviar("¿Hay stock?");
    assert.match(await stock.innerText(), /Disponible.*\$3,75/);
    assert.equal(llamadas.length, 1);
    const [[metodo, ruta, cuerpo]] = llamadas;
    assert.equal(metodo, "POST");
    assert.equal(ruta, "/api/tienda?op=availability");
    assert.deepEqual(JSON.parse(cuerpo), { lines: [{ id: "paletas", price: 125, qty: 3 }] });
    await stock.locator(".chat-agregar").click();
    const bolsa = page.locator("#saved[open]");
    await bolsa.locator(".lista-pedir:enabled").waitFor();
    assert.equal(await bolsa.locator(".unidades input").inputValue(), "3");
    assert.equal(await bolsa.locator("[data-importe]").innerText(), "$3,75");
  });

  test(nombre + " · reiniciar Nela cancela una consulta pendiente y los precios funcionan sin conexión", async (t) => {
    const page = await abrir(t, opciones);
    await page.goto("/catalogo");
    await page.locator(".chat-flotante").click();
    const chat = page.locator("#chat");
    const campo = chat.locator("input");
    const ruta = "**/api/tienda?op=availability";
    let liberar;
    const pausa = new Promise((resolver) => { liberar = resolver; });
    await page.route(ruta, async (route) => {
      await pausa;
      await route.fulfill({ json: { ok: true, limits: [5] } });
    });
    try {
      const consulta = page.waitForRequest(ruta);
      await campo.fill("¿Hay tres paletas?");
      await campo.press("Enter");
      await consulta;
      const cancelada = page.waitForEvent("requestfailed", (r) => r.url().endsWith("op=availability"));
      await chat.locator(".chat-reiniciar").click();
      await cancelada;
    } finally {
      liberar();
    }
    assert.equal(await chat.locator(".chat-respuesta").count(), 1);
    await page.unroute(ruta);
    await page.context().setOffline(true);
    await campo.fill("¿Cuánto pago por tres paletas?");
    await campo.press("Enter");
    await chat.getByText(/3 × Helados de palo.*3,75/).waitFor();
    await chat.getByRole("button", { name: "¿Hay stock?" }).click();
    await chat.getByText(/No pude comprobar la disponibilidad/).waitFor();
    assert.equal(await chat.locator(".chat-agregar").count(), 0);
  });
}
