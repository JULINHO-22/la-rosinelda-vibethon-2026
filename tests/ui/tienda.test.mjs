import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";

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
const { manage } = await import("../../lib/shop.mjs");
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

for (const dispositivo of dispositivos) {
  test(dispositivo.nombre + " · la portada muestra el nombre completo de cada copa y abrevia los selectores", async (t) => {
    const page = await abrir(t, { ...dispositivo, reducedMotion: "reduce" });
    await page.goto("/");
    const titulo = page.locator(".vitrina h1");
    const origen = page.locator(".vitrina .rotulo [data-origen]");
    const botones = page.locator(".sabores button");
    const nombres = ["Rosinelda", "Tropical", "Amor"];
    const normalizar = texto => texto.replace(/\s+/g, " ").trim();
    await botones.first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    const pantallas = dispositivo.isMobile ? [[320, 568], [390, 844], [412, 745]] : [[820, 1180], [1280, 720], [1440, 900]];
    for (const [width, height] of pantallas) {
      await page.setViewportSize({ width, height });
      assert.deepEqual((await botones.allInnerTexts()).map(normalizar), nombres);
      for (const [i, nombre] of nombres.entries()) {
        await botones.nth(i).click();
        const completo = "Copa " + nombre;
        assert.equal(await titulo.getAttribute("aria-label"), completo);
        const palabras = titulo.locator(".tipo-copa, .nombre-copa");
        assert.equal((await palabras.allTextContents()).map(normalizar).join(" "), completo);
        assert.equal(normalizar(await origen.textContent()), "Ibarra Desde 1988");
        const [lugar, categoria, texto] = await Promise.all([
          origen.boundingBox(), palabras.first().boundingBox(), palabras.last().boundingBox(),
        ]);
        assert.ok(lugar.height > 0 && lugar.y >= 0 && lugar.y + lugar.height <= texto.y, "Ibarra y el año sobre el título");
        assert.ok(categoria.x > 0 && categoria.x < texto.x && categoria.y < texto.y, "Copa arriba a la izquierda");
        assert.ok(categoria.y + categoria.height > texto.y + texto.height * .15, "Copa debe tocar la esquina de la inicial");
        assert.ok(texto.width <= width * .8 && texto.x > 0 && texto.x + texto.width < width);
        if (dispositivo.isMobile) {
          const baya = await page.locator(".vitrina .baya").boundingBox();
          assert.ok(categoria.y + categoria.height < baya.y, "La frutilla no debe cubrir la palabra Copa");
        }
      }
    }
  });

  test(dispositivo.nombre + " · el balanceo de Copa respeta la pausa y la reducción de movimiento", async (t) => {
    const page = await abrir(t, { ...dispositivo, reducedMotion: "no-preference" });
    await page.goto("/");
    const estado = valor => page.waitForFunction(estado =>
      document.querySelector(".tipo-copa")?.getAnimations().some(a => a.playState === estado), valor);
    await estado("running");
    const pausa = page.locator(".escenario .pausar");
    await pausa.click();
    await estado("paused");
    await pausa.click();
    await estado("running");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForFunction(() => document.querySelector(".tipo-copa").getAnimations().length === 0);
  });

  test(dispositivo.nombre + " · la mano acompaña la copa elegida y abre el video una sola vez como guía", async (t) => {
    const page = await abrir(t, { ...dispositivo, reducedMotion: "reduce" });
    await page.goto("/");
    const pista = page.locator('.copa[aria-pressed="true"] .pista-toque');
    await pista.waitFor();
    const activa = page.locator('.copa[aria-pressed="true"]');
    const primera = await activa.getAttribute("aria-label");
    await page.locator(".vitrina .avanzar").click();
    assert.notEqual(await activa.getAttribute("aria-label"), primera);
    await pista.locator(dispositivo.isMobile ? ".con-dedo" : ".con-raton").waitFor();
    if (dispositivo.isMobile) await pista.tap();
    else await pista.click();
    await page.locator('.acercar[aria-expanded="true"]').waitFor({ state: "attached" });
    await page.locator(".regresar").click();
    await page.locator('.acercar[aria-expanded="false"]').waitFor();
    assert.equal(await page.locator(".pista-toque").count(), 0);
  });

  test(dispositivo.nombre + " · Promociones y carteles conservan el foco sin recuadros dobles en la carta", async (t) => {
    const page = await abrir(t, {
      ...dispositivo, reducedMotion: "reduce", colorScheme: dispositivo.isMobile ? "dark" : "light",
    });
    async function comprobarFicha(boton, nombre) {
      assert.ok(await boton.evaluate(el => el === document.activeElement));
      await page.keyboard.press("Enter");
      await page.locator("#detail[open]").waitFor();
      assert.equal(await page.locator("#detail h2").textContent(), nombre);
      await page.keyboard.press("Escape");
      await page.locator("#detail").waitFor({ state: "hidden" });
      assert.ok(await boton.evaluate(el => el.matches(":focus-visible")), "Escape debe devolver el foco al botón");
    }

    // La oferta abre la ficha directamente. El cartel lleva a la tarjeta de la carta.
    await page.goto("/promociones");
    const oferta = page.locator('.offer-print[data-producto="copa-tropical"] .offer-open');
    await oferta.focus();
    await comprobarFicha(oferta, "Copa Tropical");

    await page.goto("/visitanos");
    await page.locator('.carteles a[href="/catalogo?producto=copa-rosinelda"]').click();
    const tarjeta = page.locator('.products li[data-product="copa-rosinelda"]');
    const abrirFicha = tarjeta.locator(".open");
    await tarjeta.locator(".open:focus").waitFor();
    const resaltado = await tarjeta.evaluate(el => {
      const foto = getComputedStyle(el.querySelector(".card-art"));
      return {
        contornos: [el, el.querySelector(".open")].map(nodo => getComputedStyle(nodo).outlineStyle),
        fotoRedondeada: parseFloat(foto.borderRadius) > 0 && foto.boxShadow !== "none",
      };
    });
    assert.deepEqual(resaltado, { contornos: ["none", "none"], fotoRedondeada: true });
    await comprobarFicha(abrirFicha, "Copa Rosinelda");
    assert.ok(await abrirFicha.evaluate(el => parseFloat(getComputedStyle(el).borderRadius) > 0));
  });

  test(dispositivo.nombre + " · el mapa de Ibarra se dibuja con datos locales, se amplía y vuelve a Rosinelda", async (t) => {
    const page = await abrir(t, { ...dispositivo, reducedMotion: "reduce" });
    const [mapa] = await Promise.all([
      page.waitForResponse(r => new URL(r.url()).pathname === "/assets/ibarra.json"),
      page.goto("/visitanos#mapa"),
    ]);
    assert.ok(mapa.ok());
    const visor = page.locator(".croquis-visor[data-escala][data-x][data-y]");
    const boton = nombre => page.locator('[data-mapa="' + nombre + '"]');
    const estado = () => visor.evaluate(async e => {
      await new Promise(requestAnimationFrame);
      const valor = campo => Number(Number(e.dataset[campo]).toFixed(3));
      return { escala: valor("escala"), x: valor("x"), y: valor("y") };
    });
    await visor.scrollIntoViewIfNeeded();
    const atribucion = page.locator('.croquis a[href*="openstreetmap.org/copyright"]');
    assert.ok(await atribucion.isVisible());
    assert.doesNotMatch(await page.locator(".croquis").innerText(), /sin escala/i);
    // Una miniatura permite detectar un lienzo en blanco sin comparar capturas dependientes de la fuente.
    const colores = await visor.locator("canvas").evaluate(canvas => {
      const muestra = document.createElement("canvas");
      muestra.width = muestra.height = 32;
      const ctx = muestra.getContext("2d");
      ctx.drawImage(canvas, 0, 0, 32, 32);
      return new Set(new Uint32Array(ctx.getImageData(0, 0, 32, 32).data.buffer)).size;
    });
    assert.ok(colores > 8, "El mapa debe mostrar las calles sobre el fondo");
    const base = await estado();
    assert.ok(base.escala > 0);
    const regla = page.locator(".mapa-escala");
    const metros = await regla.innerText();
    await page.getByRole("button", { name: "Vista general" }).click();
    assert.ok((await estado()).escala < base.escala * 0.75);
    assert.notEqual(await regla.innerText(), metros);
    await page.getByRole("button", { name: "Ver Rosinelda", exact: true }).click();
    assert.deepEqual(await estado(), base);
    const rect = await visor.boundingBox();
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    const sesion = dispositivo.isMobile && await page.context().newCDPSession(page);
    const gesto = (type, touchPoints) => sesion.send("Input.dispatchTouchEvent", { type, touchPoints });
    if (dispositivo.isMobile) {
      await gesto("touchStart", [{ x, y }]);
      await gesto("touchMove", [{ x: x - 85, y }]);
      await gesto("touchEnd", []);
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 85, y + 40, { steps: 5 });
      await page.mouse.up();
    }
    assert.ok((await estado()).x < base.x - 50);
    await boton("acercar").click();
    assert.ok((await estado()).escala > base.escala);
    await boton("alejar").click();
    await boton("centrar").click();
    assert.deepEqual(await estado(), base);
    await boton("ampliar").click();
    await page.locator("#croquis-ampliado[open] .croquis-visor").waitFor();
    assert.ok(await page.locator('#croquis-ampliado a[href*="openstreetmap.org/copyright"]').isVisible());
    const completo = await estado();
    if (dispositivo.isMobile) {
      await gesto("touchStart", [{ x: 145, y: 415 }, { x: 245, y: 415 }]);
      await gesto("touchMove", [{ x: 100, y: 415 }, { x: 290, y: 415 }]);
      await gesto("touchEnd", []);
      assert.ok((await estado()).escala > completo.escala * 1.5);
      await boton("cerrar").tap();
    } else {
      await visor.press("ArrowDown");
      assert.ok((await estado()).y < completo.y);
      await visor.press("Home");
      assert.deepEqual(await estado(), completo);
      await page.keyboard.press("Escape");
    }
    await page.locator(".croquis .croquis-visor").waitFor();
    await boton("centrar").click();
    assert.deepEqual(await estado(), base);
    const pin = await page.locator(".croquis .pin-local").boundingBox();
    const marco = await visor.boundingBox();
    assert.ok(
      pin && pin.x >= marco.x && pin.y >= marco.y &&
        pin.x + pin.width <= marco.x + marco.width && pin.y + pin.height <= marco.y + marco.height,
      "Al volver al local, el marcador debe quedar dentro del mapa",
    );
    assert.equal(new URL(page.url()).pathname, "/visitanos");
  });

  test(dispositivo.nombre + " · el tema sigue al sistema hasta elegirlo y se conserva entre tienda y gestión", async (t) => {
    const page = await abrir(t, { ...dispositivo, colorScheme: "dark", reducedMotion: "reduce" });
    const tema = () => page.locator("html").getAttribute("data-tema");
    const activar = (modo) => page.getByRole("button", { name: "Activar modo " + modo, exact: true });
    await page.goto("/");
    await page.locator(".chat-flotante").waitFor();
    assert.equal(await tema(), "oscuro");
    await page.emulateMedia({ colorScheme: "light" });
    await activar("oscuro").press("Enter");
    assert.equal(await tema(), "oscuro");
    assert.equal(await page.locator(".cambio-tema").count(), 0);
    await page.goto("/catalogo");
    await page.locator(".chat-flotante").waitFor();
    assert.equal(await tema(), "oscuro");
    assert.equal(await page.locator("html").evaluate(e => e.scrollWidth <= e.clientWidth), true);
    const vista = page.locator('.carta-vistas button[aria-pressed="true"]');
    await vista.waitFor();
    const contraste = await vista.evaluate(e => {
      const luminancia = css => {
        const [r, g, b] = css.match(/\d+/g).map(n => Number(n) / 255)
          .map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const texto = luminancia(getComputedStyle(e).color);
      const fondo = luminancia(getComputedStyle(e.parentElement, "::before").backgroundColor);
      return (Math.max(texto, fondo) + 0.05) / (Math.min(texto, fondo) + 0.05);
    });
    assert.ok(contraste >= 4.5, "Se debe leer el selector activo de Fotos y Carteles");
    if (dispositivo.isMobile) {
      await page.setViewportSize({ width: 460, height: 844 });
      await page.locator(".products .save[data-id]").first().click();
      await page.locator("#total").waitFor();
      const lineas = await page.locator(".pedido-nombre").evaluate(e => {
        const rango = document.createRange();
        rango.selectNodeContents(e);
        return rango.getClientRects().length;
      });
      assert.equal(lineas, 1, "Mi pedido cabe junto al selector de tema");
    }
    await page.goto("/gestion");
    await activar("claro").click();
    assert.equal(await tema(), "claro");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/visitanos");
    await activar("oscuro").waitFor();
    assert.equal(await tema(), "claro");
  });

  test(dispositivo.nombre + " · el ojo conserva la clave, no envía el formulario y se oculta al entrar", async (t) => {
    const page = await abrir(t, dispositivo);
    await page.goto("/gestion");
    const clave = page.locator("#signin [name=password]");
    const ojo = page.getByRole("button", { name: "Mostrar contraseña" });
    await clave.fill("ejemplo");
    assert.equal(await clave.getAttribute("type"), "password");
    assert.equal(await ojo.count(), 1);
    await ojo.click();
    assert.equal(await clave.getAttribute("type"), "text");
    assert.equal(await clave.inputValue(), "ejemplo");
    await page.getByRole("button", { name: "Ocultar contraseña" }).press("Space");
    assert.equal(await clave.getAttribute("type"), "password");
    await page.locator("#signin [name=username]").fill("caja");
    await clave.fill(process.env.ROSINELDA_CASHIER_PASSWORD);
    await ojo.click();
    await clave.press("Enter");
    await page.locator("#who").waitFor();
    assert.equal(await page.locator("#who").textContent(), "Cajero");
    assert.equal(await page.locator("#tabs .selected").innerText(), "Caja");
    assert.equal(await page.locator('#tabs [data-id="Catálogo"]').isVisible(), false);
    await page.locator("#tabs summary").click();
    await page.locator('#tabs [data-id="Catálogo"]').click();
    await page.getByText(/Solo consulta/).first().waitFor();
    assert.equal(await page.locator('[data-action="product"],input[type=file]').count(), 0);
    const forbidden = await page.request.post("/api/tienda?op=upload", { data: { bytes: "AAAA" } });
    assert.equal(forbidden.status(), 403);
    await page.locator("#logout").click();
    await clave.waitFor();
    assert.equal(await clave.getAttribute("type"), "password");
    assert.equal(await clave.inputValue(), "");
  });
}

async function cartaConVideo(t, dispositivo) {
  const page = await abrir(t, { ...dispositivo, reducedMotion: "no-preference" });
  await page.goto("/catalogo");
  // El Chromium de Linux puede venir sin H.264. En ese caso, probar con
  // cuatro fotogramas negros generados en VP8, sin simular play ni ended.
  const h264 = await page.evaluate(() => document.createElement("video").canPlayType('video/mp4; codecs="avc1.42E01E"'));
  if (!h264) {
    const webm = Buffer.from(
      "GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwH/////////EU2bdKtNu4tTq4QVSalmU6yBoU27i1Or" +
      "hBZUrmtTrIG7TbuMU6uEElTDZ1OsggEI7AEAAAAAAABoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" +
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmlSrX" +
      "sYMPQkBNgIRMYXZmV0GETGF2ZhZUrmvIrgEAAAAAAAA/14EBc8WIAAAAAAAAAAGcgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPj" +
      "g4Q7msoA4JCwgRC6gRCagQJVsIRVuYEBElTDZ6xzc6ljwItjxYgAAAAAAAAAAWfImEWjh0VOQ09ERVJEh4tMYXZjIGxpYnZw" +
      "eB9DtnXC54EAo6OBAACAEAIAnQEqEAAQAABHCIWFiJmEiAICAAwNYAD+/6tQgKOYgQPoALEBAAUQrAAYADA/9AwAAAD+9rkA" +
      "H0O2dbjnggfQo5iBAAAAsQEABRCsABgAMD/0DAAAAP72uQCjmIED6ACxAQAFEKwAGAAwP/QMAAAA/va5AA==",
      "base64",
    );
    const origen = new URL(page.url()).origin;
    await page.route(origen + "/assets/*.mp4", route =>
      route.fulfill({ contentType: "video/webm", body: webm }));
  }
  const copas = page.locator('.products li[data-product^="copa-"]');
  await copas.first().evaluate(el => el.scrollIntoView({ behavior: "instant", block: "center" }));
  return { page, copas };
}

test("móvil · la vista previa sigue al levantar el dedo sin bloquear el desplazamiento", async (t) => {
  const { page, copas } = await cartaConVideo(t, dispositivos[0]);
  const sesion = await page.context().newCDPSession(page);
  const gesto = (type, touchPoints) => sesion.send("Input.dispatchTouchEvent", { type, touchPoints });
  const vistas = page.locator(".products video.card-preview");
  async function deslizar(copa, sentido) {
    const foto = await copa.locator(".photo-open").boundingBox();
    const x = foto.x + foto.width / 2, y = foto.y + foto.height / 2;
    await gesto("touchStart", [{ x, y }]);
    for (let i = 1; i <= 10; i++) await gesto("touchMove", [{ x, y: y + sentido * i * 6 }]);
    await gesto("touchEnd", []);
    const video = copa.locator("video.card-preview.ready");
    await video.waitFor();
    assert.equal(await vistas.count(), 1);
    assert.ok(await video.evaluate(v => !v.paused && v.muted && v.playsInline && !v.loop));
    assert.equal(await page.locator("#detail[open]").count(), 0);
  }
  const inicio = await page.evaluate(() => scrollY);
  await deslizar(copas.first(), -1);
  assert.ok(await page.evaluate(() => scrollY) > inicio + 10);
  await deslizar(copas.nth(1), 1);
  await page.touchscreen.tap(3, 420);
  await vistas.waitFor({ state: "detached" });
  await deslizar(copas.first(), -1);
  await vistas.evaluate(v => v.playbackRate = 8);
  await vistas.waitFor({ state: "detached" });
  await copas.first().locator(".photo-open").tap();
  await page.locator("#detail[open]").waitFor();
  await page.locator("#detail .close").tap();
  await deslizar(copas.nth(1), 1);
  await copas.nth(1).locator(".card-movie").tap();
  await copas.nth(1).locator(".film-slot video").waitFor();
  assert.equal(await vistas.count(), 0);
});

test("escritorio · la vista previa del catálogo se detiene al apartar el ratón", async (t) => {
  const { page, copas } = await cartaConVideo(t, dispositivos[1]);
  const video = copas.first().locator("video.card-preview.ready");
  await copas.first().locator(".photo-open").hover();
  await video.waitFor();
  assert.ok(await video.evaluate(v => !v.paused && v.muted && v.loop));
  await page.mouse.move(2, 420);
  await video.waitFor({ state: "detached" });
});

async function editarEnGestion(page, accion, id) {
  await page.goto("/gestion");
  await page.locator("#signin [name=username]").fill("admin");
  await page.locator("#signin [name=password]").fill(process.env.ROSINELDA_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.locator('#tabs [data-id="Catálogo"]').click();
  await page.locator(`#view [data-action="${accion}"][data-id="${id}"]`).click();
  return page.locator("#inside form");
}

async function guardarEnGestion(page, formulario) {
  await formulario.locator('button[type="submit"]').click();
  await page.locator("#message").filter({ hasText: "Cambios guardados" }).waitFor();
}

for (const dispositivo of dispositivos) {
  test(dispositivo.nombre + " · el administrador sube foto y video y puede retirar el clip", async (t) => {
    const page = await abrir(t, dispositivo);
    await page.goto("/gestion");
    await page.fill("#signin [name=username]", "admin");
    await page.fill("#signin [name=password]", process.env.ROSINELDA_ADMIN_PASSWORD);
    await page.click("#signin [type=submit]");
    await page.locator("#who").waitFor();
    assert.equal(await page.locator("#tabs .selected").innerText(), "Catálogo");
    await page.getByRole("button", { name: "Nuevo producto" }).click();
    const form = page.locator("#inside form");
    assert.equal(await form.locator('input[type=file]').count(), 2);
    await form.locator("[name=title]").fill("Copa de prueba");
    await form.locator("[name=category]").selectOption("Copas");
    await form.locator("[name=description]").fill("Prueba aislada de la galería");
    await form.locator("[name=price]").fill("2.00");
    await form.locator("[name=qty-helado]").fill("1");
    const bad = await page.request.post("/api/tienda?op=upload", { data: { bytes: "AAAA" } });
    assert.equal(bad.status(), 400);
    await form.locator("#photo-file").setInputFiles("catalogo/assets/affogato.webp");
    await form.locator("#clip-file").setInputFiles("catalogo/assets/avance-clip-frozen.mp4");
    await guardarEnGestion(page, form);
    const carta = async () => (await (await page.request.get("/api/tienda?op=catalog")).json())
      .products.find((p) => p.title === "Copa de prueba");
    const item = await carta();
    assert.match(item.image, /^subida-\w+\.webp$/);
    assert.match(item.clip, /^subida-\w+\.mp4$/);
    await page.goto("/catalogo");
    await page.locator('[data-product="' + item.id + '"] .photo-open').first().click();
    await page.locator('#detail img[src$="' + item.image + '"]').first().evaluate((img) => img.decode());
    const clipResponse = page.waitForResponse("**/assets/" + item.clip);
    await page.locator("#detail .angle-film").click();
    assert.ok((await clipResponse).ok());
    await page.waitForFunction((src) => {
      const v = document.querySelector("#detail video");
      return v?.src.endsWith(src) && (!v.canPlayType('video/mp4; codecs="avc1.42E01E"') || v.readyState >= 2);
    }, item.clip);
    await page.goto("/gestion");
    await page.locator('[data-action="product"][data-id="' + item.id + '"]').click();
    await form.locator("select[name=clip]").selectOption("");
    await guardarEnGestion(page, form);
    const edited = await carta();
    assert.equal(edited.clip, null);
    assert.equal(edited.image, item.image);
  });
}

for (const dispositivo of dispositivos) {
  test(dispositivo.nombre + " · Cafetería filtra, propone la sección y permite retirar y recuperar un producto", async (t) => {
    const page = await abrir(t, dispositivo);
    await page.goto("/gestion");
    await page.fill("#signin [name=username]", "admin");
    await page.fill("#signin [name=password]", process.env.ROSINELDA_ADMIN_PASSWORD);
    await page.click("#signin [type=submit]");
    await page.locator("#who").waitFor();
    const cafe = page.locator('[data-action="section"][data-id="Cafetería"]');
    assert.equal(await cafe.count(), 1);
    await cafe.click();
    const list = page.locator("#product-results");
    assert.equal(await list.locator('[data-id="copa-amor"]').count(), 0);
    assert.ok(await list.locator("tbody tr").count() > 1);
    await page.getByRole("button", { name: "Nuevo producto" }).click();
    assert.equal(await page.locator("#inside select[name=category]").inputValue(), "Cafetería");
    await page.locator(".closeSheet").click();
    await page.fill("#catalog-search", "desayuno");
    assert.equal(await list.locator("tbody tr").count(), 1);
    const products = async () => (await (await page.request.get("/api/tienda?op=catalog")).json()).products;
    const before = await cuentas();
    for (const [label, active] of [["Retirar", false], ["Reactivar", true]]) {
      await list.getByRole("button", { name: label, exact: true }).click();
      await page.locator("#inside button[type=submit]").click();
      await page.locator("#sheet").waitFor({ state: "hidden" });
      assert.equal((await products()).some((p) => p.id === "desayuno"), active);
      await page.locator("#catalog-status").selectOption(active ? "active" : "inactive");
      await list.locator('[data-action=product][data-id=desayuno]').waitFor();
    }
    assert.deepEqual(await cuentas(), before);
  });
}

async function comprobarDescarga(page, caso, anulada = false) {
  const boton = page.getByRole("button", { name: "Descargar factura PDF", exact: true });
  await boton.waitFor();
  const [archivo] = await Promise.all([page.waitForEvent("download", { timeout: 8000 }), boton.click()]);
  assert.equal(archivo.suggestedFilename(), "Rosinelda-Factura-000001" + (anulada ? "-anulada" : "") + ".pdf");
  const bytes = await readFile(await archivo.path());
  assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
  const pdf = await PDFDocument.load(bytes);
  assert.equal(pdf.getPageCount(), 1);
  assert.match(pdf.getTitle(), /La Rosinelda · Factura N.º 000001/);
  assert.equal(pdf.getTitle().includes("Anulada"), anulada);
  assert.match(pdf.getSubject(), /sin validez tributaria/);
  if (process.env.ROSINELDA_MUESTRAS_PDF === "1") {
    await archivo.saveAs("output/pdf/" + caso + ".pdf");
    await page.screenshot({ path: "output/playwright/factura-" + caso + ".png" });
  }
}

test("Caja cobra e imprime una factura y solo administración puede anularla", async (t) => {
  const page = await abrir(t, dispositivos[1]);
  await page.goto("/gestion");
  async function login(username, password) {
    await page.fill("#signin [name=username]", username);
    await page.fill("#signin [name=password]", password);
    await page.click("#signin [type=submit]");
    await page.locator("#who").waitFor();
  }
  await login("caja", process.env.ROSINELDA_CASHIER_PASSWORD);
  const before = await cuentas();
  await page.click('#categories [data-id="Cafetería"]');
  await page.locator('.tiles [data-id=desayuno]').waitFor();
  await page.click('#categories [data-id="Conos"]');
  await page.click('.tiles [data-id=cono]');
  await page.click('[data-action=charge]');
  await page.selectOption("#inside [name=method]", "Tarjeta");
  await page.selectOption("#inside [name=card]", "prueba-no");
  await page.click("#inside [type=submit]");
  await page.locator("#sheet .error").filter({ hasText: "Pago rechazado" }).waitFor();
  assert.deepEqual(await cuentas(), { ...before, rechazos: 1 });
  await page.selectOption("#inside [name=card]", "prueba-ok");
  await page.click("#inside [type=submit]");
  await page.getByText("Factura N.º 000001").waitFor();
  assert.match(await page.locator("#inside").innerText(), /RUC ficticio del emisor/);
  assert.equal(await page.locator('[data-action=void]').count(), 0);
  assert.equal((await cuentas()).conos, before.conos - 1);
  await page.context().setOffline(true);
  await comprobarDescarga(page, "caja");
  await page.context().setOffline(false);
  await page.evaluate(() => { window.print = () => { document.body.dataset.printed = "yes"; }; });
  await page.click("[data-action=print]");
  assert.equal(await page.getAttribute("body", "data-printed"), "yes");
  const pdf = await page.pdf({ format: "A4" });
  assert.ok(pdf.length > 1000);
  await page.click(".closeSheet");
  await page.click("#logout");
  await login("admin", process.env.ROSINELDA_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Facturas", exact: true }).click();
  await page.click("[data-action=invoice]");
  await page.click("[data-action=void]");
  await page.fill("#inside [name=reason]", "Revisión de inventario");
  await page.click("#inside [type=submit]");
  await page.locator("#view").getByText("Anulado", { exact: true }).waitFor();
  await page.click("[data-action=invoice]");
  await page.locator(".factura-pdf").waitFor();
  await page.context().setOffline(true);
  await comprobarDescarga(page, "anulada", true);
  assert.deepEqual(await cuentas(), { ...before, ventas: 1, rechazos: 1, facturas: 1 });
});

async function abrirCreador(page) {
  await page.goto("/catalogo");
  await page.locator(".chat-flotante").waitFor();
  const abrir = page.locator("[data-crear]:enabled:visible").first();
  assert.ok(await abrir.count(), "El creador debe estar disponible con o sin topping");
  await abrir.click();
  await page.locator('#taller [data-base="cono"]').click();
  await page.locator(".taller-fila").getByRole("radio", { name: "Fresa" }).check();
}

async function pagarCreacion(page, importe) {
  assert.equal(await page.locator(".taller-pie strong").innerText(), importe);
  await page.locator(".taller-guardar").click();
  await page.locator("#saved[open]").waitFor();
  assert.equal(await page.locator("#saved [data-importe]").innerText(), importe);
  await page.locator(".lista-pedir").click();
  await page.locator(".pedido-pagar").click();
  await page.locator(".pedido-codigo strong").waitFor();
  assert.equal(await page.locator(".pedido-total strong").innerText(), importe);
  assert.equal((await cuentas()).ventas, 1);
}

test("El nombre y el importe del topping coinciden en Nela, creador, retiro y factura", async (t) => {
  const page = await abrir(t, dispositivos[0]);
  const formulario = await editarEnGestion(page, "product", "chocolate");
  await formulario.locator("[name=title]").fill("Salsa de caramelo");
  await formulario.locator("[name=price]").fill("0.53");
  await guardarEnGestion(page, formulario);
  await abrirCreador(page);
  assert.match(await page.locator(".taller-extra").innerText(), /salsa de caramelo/i);
  await page.locator(".taller-extra input").check();
  await pagarCreacion(page, "$2,03");
  assert.match(await page.locator(".pedido-detalle").innerText(), /salsa de caramelo/i);
  const registrado = await useDb((db) => db.get(
    "SELECT title,price FROM sale_lines WHERE product='chocolate'",
  ));
  assert.deepEqual(registrado, { title: "Salsa de caramelo", price: 53 });
  await page.goto("/catalogo");
  await page.locator(".chat-flotante").click();
  await page.locator("#chat input").fill("¿Cuánto cuesta un cono de fresa con salsa?");
  await page.locator("#chat input").press("Enter");
  const respuesta = await page.locator(".chat-respuesta").nth(1).innerText();
  assert.match(respuesta, /salsa de caramelo/i);
  assert.match(respuesta, /\$2,03/);
});

test("Desactivar el topping conserva el creador y permite retirar un cono sin salsa", async (t) => {
  const page = await abrir(t, dispositivos[1]);
  const formulario = await editarEnGestion(page, "product", "chocolate");
  await formulario.locator("[name=active]").uncheck();
  await guardarEnGestion(page, formulario);
  await abrirCreador(page);
  assert.equal(await page.locator(".taller-extra input:enabled:visible").count(), 0);
  await pagarCreacion(page, "$1,50");
  assert.doesNotMatch(await page.locator(".pedido-detalle").innerText(), /salsa/i);
  assert.equal((await cuentas()).conos, 9);
  const salsas = await useDb((db) => db.get("SELECT COUNT(*) n FROM sale_lines WHERE product='chocolate'"));
  assert.equal(salsas.n, 0);
});

test("La gestión rechaza una receta de cono sin helado y conserva la receta anterior", async (t) => {
  const page = await abrir(t, dispositivos[1]);
  const formulario = await editarEnGestion(page, "product", "cono");
  await formulario.locator('[name="qty-helado"]').fill("0");
  const peticion = page.waitForResponse("**/api/tienda?op=product");
  await formulario.locator('button[type="submit"]').click();
  assert.equal((await peticion).status(), 400);
  await page.locator("#sheet .error").filter({ hasText: /helado|bola/i }).waitFor();
  const receta = await useDb((db) => db.all(
    "SELECT supply,qty FROM recipes WHERE product='cono' ORDER BY supply",
  ));
  assert.deepEqual(receta, [{ supply: "cono", qty: 1 }, { supply: "helado", qty: 1 }]);
});

test("Editar precio, categoría y foto por sabor actualiza la caja y el creador por cada bola", async (t) => {
  const page = await abrir(t, dispositivos[1]);
  const formulario = await editarEnGestion(page, "flavor", "naranja");
  await formulario.locator("[name=price]").fill("1.55");
  await formulario.locator("[name=category]").fill("Especiales");
  const foto = formulario.locator("select[name=image]");
  const anterior = await foto.inputValue();
  const alternativa = (await foto.evaluate((n) => [...n.options].map((o) => o.value)))
    .find((valor) => valor && valor !== anterior);
  assert.ok(alternativa);
  await foto.selectOption(alternativa);
  await guardarEnGestion(page, formulario);

  const respuesta = await page.request.get("/api/tienda?op=catalog");
  const { flavors } = await respuesta.json();
  const especial = flavors.find((f) => f.id === "naranja");
  assert.equal(especial.price, 155);
  assert.equal(especial.category, "Especiales");
  assert.equal(especial.image, alternativa);
  assert.equal(especial.adjustment, 35);
  assert.equal(flavors.find((f) => f.id === "rosa").price, 120);

  await page.locator('#tabs [data-id="Caja"]').click();
  await page.locator('.tiles [data-id="cono"]').click();
  await page.locator("#scoop-counts summary").click();
  await page.getByRole("button", { name: "Añadir una bola de Chocolate" }).click();
  assert.match(await page.locator("#numbers").innerText(), /\$1,85/);
  await abrirCreador(page);
  assert.equal(await page.locator(".taller-pie strong").innerText(), "$1,50");
  await page.locator(".taller-fila").getByRole("radio", { name: "Chocolate" }).check();
  assert.equal(await page.locator(".taller-pie strong").innerText(), "$1,85");
  await page.locator(".taller-mas").click();
  await page.locator(".taller-fila").last().getByRole("radio", { name: "Chocolate" }).check();
  await pagarCreacion(page, "$3,40");
  const vendido = await useDb((db) => db.get(
    "SELECT s.total,f.qty FROM sales s JOIN sale_flavors f ON f.sale=s.id WHERE f.flavor='naranja'",
  ));
  assert.deepEqual(vendido, { total: 340, qty: 2 });
});

test("La portada, carta y visita reflejan cambios de la ficha de la tienda y de los productos", async (t) => {
  const page = await abrir(t, dispositivos[1]);
  await useDb(async (db) => {
    await db.run(
      "UPDATE store_contact SET city=?,address=?,email=? WHERE id=1",
      "Quito, Pichincha · Ecuador", "Calle A y Avenida B", "demo@example.com",
    );
    await db.run(
      "UPDATE store_profile SET foundedYear=?,story=?,sourceLabel=? WHERE id=1",
      1999, "Nuestra historia de prueba.", "Ficha de prueba",
    );
    await db.run("UPDATE products SET category=? WHERE id='banana-split'", "Postres");
    await db.run("UPDATE products SET title=? WHERE id='desayuno'", "Desayuno de ejemplo");
  }, true);
  await page.goto("/");
  await page.locator(".ventana strong").filter({ hasText: "Postres" }).waitFor();
  assert.match(await page.locator(".origen").textContent(), /Quito\s+Desde 1999/);
  await page.goto("/catalogo");
  await page.locator(".origen-carta").waitFor();
  assert.match(await page.locator(".origen-carta").textContent(), /Quito\s+Desde 1999/);
  await page.goto("/visitanos");
  await page.locator(".lugar-titulo").waitFor();
  for (const area of [".postal-acciones", ".pie-redes"]) {
    const enlace = page.locator(area + " [data-canal=instagram]");
    assert.equal(await enlace.isVisible(), true);
    assert.equal(await enlace.getAttribute("href"), "https://www.instagram.com/rosinelda_ec/");
    assert.equal(await enlace.getAttribute("target"), "_blank");
    assert.ok(await page.locator(area + " [data-canal=facebook]").isVisible());
  }
  assert.equal(await page.locator("[data-canal=instagram] [data-perfil]").textContent(), "@rosinelda_ec");
  assert.match(await page.locator(".lugar-titulo").textContent(), /Quito/);
  assert.equal(await page.locator(".lugar-sello b").textContent(), "1999");
  assert.equal(
    await page.locator("[data-historia]").textContent(),
    "Desde 1999 servimos helados en Quito. Nuestra historia de prueba.",
  );
  assert.equal(await page.locator("[data-canal=email]").getAttribute("href"), "mailto:demo@example.com");
  assert.match(await page.locator(".carteles").textContent(), /Ver Desayuno de ejemplo/);
  const direccion = page.locator("#mapa [data-direccion]");
  assert.ok(await direccion.isVisible());
  assert.equal(await direccion.innerText(), "Calle A y Avenida B");
  assert.ok(await page.locator(".croquis").isHidden(), "No mostrar el mapa de Ibarra para otra dirección");
});

for (const { nombre, ...opciones } of dispositivos) {
  test(nombre + " · horario y canales de Visítanos, pie y Nela usan la misma ficha", async (t) => {
    const page = await abrir(t, opciones);
    await page.goto("/visitanos");
    await page.locator(".lugar-titulo").waitFor();
    for (const area of [".lugar-datos", "#contacto"]) {
      const zona = page.locator(area);
      const horario = zona.locator("[data-horario]");
      assert.match(await horario.innerText(), /Horario de referencia/i);
      assert.match(await horario.innerText(), /Lunes a domingo de 09:30 a 19:30/);
      assert.match(await horario.locator("a").getAttribute("href"), /^https:\/\/es\.restaurantguru\.com\//);
      const llamada = zona.locator("[data-canal=phone]");
      assert.equal(await llamada.getAttribute("href"), "tel:+593992579079");
      assert.match(await llamada.innerText(), /099 257 9079/);
      assert.ok(await llamada.isVisible());
    }
    assert.equal(await page.locator("#contacto [data-canal=email]").getAttribute("href"), "mailto:artisanrosinelda@gmail.com");
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    async function preguntar(texto) {
      const respuestas = page.locator(".chat-respuesta");
      const nueva = respuestas.nth(await respuestas.count());
      await page.locator("#chat input").fill(texto);
      await page.locator("#chat input").press("Enter");
      await nueva.waitFor();
      return nueva;
    }
    await page.locator(".chat-flotante").click();
    const hora = await preguntar("¿Hasta qué hora atienden?");
    assert.match(await hora.innerText(), /09:30 a 19:30/);
    assert.ok(await hora.locator('a[href="tel:+593992579079"]').isVisible());
    const whatsapp = await preguntar("¿Tienen WhatsApp?");
    assert.match(await whatsapp.innerText(), /No tengo un WhatsApp confirmado/);
    assert.ok(await whatsapp.getByRole("link", { name: "Instagram" }).isVisible());
    await useDb(async (db) => {
      await db.run("UPDATE store_contact SET phone=?,email=? WHERE id=1", "inválido", "sin-correo");
      await db.run("UPDATE store_profile SET hours=?,hoursDemo=1,hoursSource=? WHERE id=1", "Martes de 12:00 a 14:00", "javascript:void(0)");
    }, true);
    await page.reload();
    await page.locator(".lugar-titulo").waitFor();
    assert.match(await page.locator(".lugar-datos [data-horario]").innerText(), /ejemplo/i);
    assert.equal(await page.locator("[data-horario] a[href], a[href^='tel:'], a[href^='mailto:']").count(), 0);
    await page.locator(".chat-flotante").click();
    const telefono = await preguntar("¿Cuál es el teléfono?");
    assert.match(await telefono.innerText(), /No tengo un teléfono confirmado/);
    assert.ok(await telefono.getByRole("link", { name: "Instagram" }).isVisible());
    assert.match(await (await preguntar("¿Cuál es el horario?")).innerText(), /ejemplo.*Martes de 12:00 a 14:00/i);
    assert.equal(await page.locator("#chat a[href^='tel:'], #chat a[href^='mailto:']").count(), 0);
  });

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

  test(nombre + " · descarga de factura sin conexión desde el pago y desde Mis pedidos", async (t) => {
    const page = await abrir(t, opciones);
    await conoTriple(page);
    await page.locator(".lista-pedir").click();
    assert.equal(await page.locator(".pedido-factura").count(), 0);
    await page.locator(".pedido-pagar").click();
    await page.locator(".pedido-codigo strong").waitFor();
    const antes = await cuentas();
    await page.context().setOffline(true);
    await comprobarDescarga(page, nombre);
    await page.locator(".pedido-volver").click();
    await page.getByText("Ver copia de la factura").click();
    assert.ok(await page.locator(".pedido-codigo").isHidden());
    await comprobarDescarga(page, nombre + "-copia");
    await page.context().setOffline(false);
    await page.reload();
    await page.locator(".favorites").click();
    await page.locator(".mis-pedidos").click();
    await page.locator(".pedido-historial button").first().click();
    await page.locator("#factura-ayuda").filter({ hasText: /Guarda el PDF/ }).waitFor();
    await page.context().setOffline(true);
    await comprobarDescarga(page, nombre + "-historial");
    assert.deepEqual(await cuentas(), antes);
    await page.context().setOffline(false);
    await useDb(db => manage(db, "void", { number: 1, reason: "Prueba de devolución" },
      { username: "admin", role: "admin" }), true);
    const actualizada = page.waitForResponse(r => r.url().endsWith("op=pickupStatus") &&
      r.request().postDataJSON().includeInvoice === true);
    await page.locator(".pedido-actualizar").click();
    await actualizada;
    await page.locator(".pedido-estado").filter({ hasText: "Anulado" }).waitFor();
    await page.locator(".pedido-factura:enabled").waitFor();
    await page.context().setOffline(true);
    await comprobarDescarga(page, nombre + "-anulada", true);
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
    assert.equal(await modal.locator(".pedido-factura").count(), 0);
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
