import { readFile } from "node:fs/promises";
import { archivosEstudio, cabeceraEstudio } from "./estudio.mjs";

const archivos = new Map([
  ...archivosEstudio,
  ["/publico.js", "./publico.js"],
  ["/portada.js", "./escena.js"],
  ["/escena.css", "./escena.css"],
  ["/global.css", "./global.css"],
  ["/ayuda.js", "./chat.js"],
  ["/ayuda.css", "./chat.css"],
  ["/asesor.js", "./asesor.js"],
  ["/modelo-nela.js", "./modelo-nela.js"],
  ["/consultas-nela.js", "./consultas-nela.js"],
  ["/sabores.js", "./sabores.js"],
  ["/gsap.min.js", "../node_modules/gsap/dist/gsap.min.js"],
  ["/ScrollTrigger.min.js", "../node_modules/gsap/dist/ScrollTrigger.min.js"],
]);
const escenas = new Map([
  ["/catalogo", "carta"],
  ["/promociones", "ofertas"],
  ["/visitanos", "lugar"],
]);
for (const nombre of escenas.values()) {
  archivos.set(`/${nombre}.js`, `./${nombre}.js`);
  archivos.set(`/prototipo/${nombre}.css`, `./${nombre}.css`);
}
const leer = (nombre) => readFile(new URL(nombre, import.meta.url), "utf8");

// Lista explícita de recursos públicos. No copiar el servidor ni los inicializadores de la base.
export const paginasPublicas = ["/", ...escenas.keys()];
export const recursosPublicos = [...archivos.keys()];
export async function recursoPublico(ruta) {
  let contenido;
  let tipo;
  if (escenas.has(ruta) || ["/", "/index.html", "/videos"].includes(ruta)) {
    const escena = escenas.get(ruta) ?? escenas.get("/catalogo");
    const vista = escenas.has(ruta) ? ruta.slice(1) : ruta === "/videos" ? "catalogo" : "home";
    const [pagina, portada] = await Promise.all([leer("../catalogo/index.html"), leer("./escena.html")]);
    contenido = pagina
      .replace("<body>", `<body data-view="${vista}">`)
      .replace('src="/catalogo.js"', 'src="/novedades.js"')
      .replace(/<section class="cover"[^>]*>[\s\S]*?<\/section>/, portada)
      .replace(
        '<link rel="stylesheet" href="/tema.css" />',
        `
        <link rel="stylesheet" href="/global.css">
        ${ruta === "/" || ruta === "/index.html" ? '<link rel="stylesheet" href="/escena.css">' : ""}
        <link rel="stylesheet" href="/prototipo/${escena}.css">
        ${cabeceraEstudio}
        <script src="/gsap.min.js"></script>
        ${vista === "home" ? "" : '<script src="/ScrollTrigger.min.js"></script>'}
        <link rel="stylesheet" href="/tema.css" />`,
      );
    if (ruta === "/promociones")
      contenido = contenido.replace('<link rel="stylesheet" href="/promociones.css" />', "");
    tipo = "text/html";
  } else if (archivos.has(ruta)) {
    contenido = await leer(archivos.get(ruta));
    tipo = ruta.endsWith(".css") ? "text/css" : "text/javascript";
  } else return null;
  return { contenido, tipo };
}

export async function servir(ruta, request, response) {
  const recurso = await recursoPublico(ruta);
  if (!recurso) return false;
  const { contenido, tipo } = recurso;
  response.writeHead(200, { "Content-Type": tipo + "; charset=utf-8", "Cache-Control": "no-store" });
  response.end(request.method === "HEAD" ? undefined : contenido);
  return true;
}
