import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import handler from "../api/tienda.js";

const root = fileURLToPath(new URL(".", import.meta.url));
const prototypeFont = resolve(root, "../.data/MyriadPro-Bold.otf");
const hasPrototypeFont = await stat(prototypeFont).then(
  (s) => s.isFile(),
  () => false,
);
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".png": "image/png",
  ".mp4": "video/mp4",
};

async function atender(request, response, preview) {
  try {
    const url = new URL(request.url, "http://localhost");
    const pathname = decodeURIComponent(url.pathname);
    if (pathname === "/api/tienda") return await handler(request, response);
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    if (preview && (await preview.servir(pathname, request, response))) return;
    if (pathname === "/pdf-lib.esm.min.js") {
      const pdf = await readFile(resolve(root, "../node_modules/pdf-lib/dist/pdf-lib.esm.min.js"));
      response.writeHead(200, { "Content-Type": types[".js"], "Content-Length": pdf.length });
      response.end(request.method === "HEAD" ? undefined : pdf);
      return;
    }
    if (/^\/(catalogo|promociones|visitanos|videos|gestion)\/+$/.test(url.pathname)) {
      const canonical = url.pathname.replace(/\/+$/, "");
      response.writeHead(308, { Location: canonical + url.search }).end();
      return;
    }
    // Esta copia de la fuente entregada solo se sirve en la vista previa de loopback.
    if (hasPrototypeFont && pathname === "/fuente-local.otf") {
      response.writeHead(200, { "Content-Type": "font/otf" });
      if (request.method === "HEAD") response.end();
      else
        createReadStream(prototypeFont)
          .on("error", () => response.destroy())
          .pipe(response);
      return;
    }
    if (hasPrototypeFont && pathname === "/marca.css") {
      const css = await readFile(resolve(root, "marca.css"), "utf8");
      response.writeHead(200, { "Content-Type": types[".css"] });
      response.end(
        request.method === "HEAD"
          ? undefined
          : css.replace(
              'local("MyriadPro-Bold")',
              'local("MyriadPro-Bold"), url("/fuente-local.otf") format("opentype")',
            ),
      );
      return;
    }

    const page = ["/", "/catalogo", "/promociones", "/videos", "/visitanos"].includes(pathname)
      ? "/index.html"
      : pathname === "/gestion"
        ? "/gestion.html"
        : pathname;
    const upload = /^\/assets\/(subida-[a-f0-9]{64}\.(?:webp|mp4))$/.exec(page);
    const file = upload ? resolve(".data/subidas", upload[1]) : resolve(root, `.${page}`);
    const type = page === "/assets/ibarra.json" ? "application/json; charset=utf-8" : types[extname(file)];
    if ((!upload && !file.startsWith(resolve(root) + sep)) || !type) {
      response.writeHead(404).end();
      return;
    }

    const { size } = await stat(file);
    const match = request.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
    const suffix = match?.[1] === "" && match[2] !== "";
    const start = suffix ? Math.max(0, size - Number(match[2])) : Number(match?.[1] || 0);
    const end = suffix ? size - 1 : Math.min(size - 1, Number(match?.[2] || size - 1));
    if (request.headers.range && (!match || start > end || start >= size || (!match[1] && !match[2]))) {
      response.writeHead(416, { "Content-Range": `bytes */${size}` }).end();
      return;
    }
    const headers = {
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      "Content-Length": end - start + 1,
    };
    if (match) headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
    response.writeHead(match ? 206 : 200, headers);
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    const stream = createReadStream(file, { start, end });
    stream.on("error", () => response.destroy());
    response.on("close", () => stream.destroy());
    stream.pipe(response);
  } catch {
    response.writeHead(404).end();
  }
}

export async function crearServidor({ parallax = false } = {}) {
  const preview = parallax ? await import("../prototipo/vista.mjs") : null;
  return createServer((req, res) => atender(req, res, preview));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await crearServidor({ parallax: process.argv.includes("--parallax") });
  server.listen(Number(process.argv[2] ?? 4173), "127.0.0.1", () => {
    console.log(`Catálogo de Rosinelda en http://127.0.0.1:${server.address().port}/`);
  });
}
