// El servidor local y la compilación estática comparten la lista explícita de módulos de la carta.
export const archivosEstudio = [
  ...["novedades", "carteles", "lista", "dibujo", "antojo", "pedido", "unidades"].map((n) => [
    "/" + n + ".js",
    "./" + n + ".js",
  ]),
  ...["carteles", "lista", "antojo", "pedido"].map((n) => ["/prototipo/" + n + ".css", "./" + n + ".css"]),
];
export const cabeceraEstudio = archivosEstudio
  .filter(([ruta]) => ruta.endsWith(".css"))
  .map(([ruta]) => '<link rel="stylesheet" href="' + ruta + '">')
  .join("\n");
