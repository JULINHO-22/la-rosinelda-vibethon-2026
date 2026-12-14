// Calles en metros respecto al punto municipal. El texto se dibuja en píxeles
// de pantalla para mantenerlo legible en cualquier nivel de acercamiento.
const dia = {
  fondo: "#f4ecdd", recintos: "#f2dfcd", edificios: "#e5d6c5", parques: "#bedbb6",
  agua: "#9edbe4", tren: "#a29490", borde: "#d9cbb7", calle: "#fffefb", secundaria: "#fff0bc",
  avenida: "#ffce63", limite: "#e6ad44", letra: "#65524b", principal: "#623312",
  parque: "#245e42", sitio: "#824038", halo: "#fffcf4", marca: "#a30d31",
};
const noche = {
  fondo: "#271e27", recintos: "#3b2932", edificios: "#402e36", parques: "#284c42",
  agua: "#20566b", tren: "#a08792", borde: "#1d1620", calle: "#59444e", secundaria: "#745057",
  avenida: "#a26340", limite: "#c78a4c", letra: "#e5cdbf", principal: "#fff0c5",
  parque: "#99e6bc", sitio: "#f1b2aa", halo: "#261923", marca: "#ff9eab",
};

const referencias = {
  parque: ["#28734d", "M0 -7 -5 0 H-3 L-6 4 H-1 V7 H1 V4 H6 L3 0 H5Z"],
  terminal: ["#315c9a", "M-5 -5 Q0 -7 5 -5 V5 H4 V7 H2 V5 H-2 V7 H-4 V5 H-5 Z M-3 -3V0H3V-3Z M-3 2V3H-1V2Z M1 2V3H3V2Z"],
  mercado: ["#a25726", "M-5 -5H5L7 0H-7Z M-5 1H-3V4H0V1H5V6H-5Z"],
  escuela: ["#645896", "M0 -6 8 -2 0 2 -8 -2Z M-5 1 0 4 5 1V4L0 7 -5 4Z"],
  hospital: ["#ad2a4a", "M-2 -6H2V-2H6V2H2V6H-2V2H-6V-2H-2Z"],
};
function referencia(ctx, tipo) {
  const [color, icono] = referencias[tipo];
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = "#fffaf1";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.fill(new Path2D(icono), "evenodd");
}

function trazado(lineas = []) {
  const ruta = new Path2D();
  for (const puntos of lineas) {
    ruta.moveTo(puntos[0], puntos[1]);
    for (let i = 2; i < puntos.length; i += 2) ruta.lineTo(puntos[i], puntos[i + 1]);
  }
  return ruta;
}

// Candidatos de rótulo sobre el eje de cada calle, con lectura de izquierda a derecha.
function nombresDeVias(datos) {
  const opciones = [];
  for (const [nivel, nombre, puntos] of datos.vias) {
    if (!nombre) continue;
    const texto = nombre.replace(/^Avenida /, "Av. ");
    const local = datos.direccion.startsWith(texto) || texto.startsWith(datos.direccion.split(" y ")[1]);
    for (let i = 2; i < puntos.length; i += 2) {
      const dx = puntos[i] - puntos[i - 2], dy = puntos[i + 1] - puntos[i - 1];
      const largo = Math.hypot(dx, dy);
      if (largo < 24 && !local) continue;
      const angulo = Math.atan2(dx < 0 ? -dy : dy, Math.abs(dx));
      const pasos = Math.ceil(largo / (local ? 24 : 145));
      for (let j = 0; j < pasos; j++) {
        const t = (j + 0.5) / pasos;
        opciones.push({ texto, nivel, local, angulo, largo,
          x: puntos[i - 2] + dx * t, y: puntos[i - 1] + dy * t });
      }
    }
  }
  return opciones.sort((a, b) => b.nivel - a.nivel || b.largo - a.largo);
}

function rotular(ctx, colores, nombres, sitios, cx, cy, ancho, alto, escala) {
  const ocupado = [[cx - 42, cy - 100, cx + 42, cy + 6],
    [ancho - 64, 0, ancho, 211], [0, 0, 160, 60], [ancho - 132, alto - 32, ancho, alto],
    [0, alto - 44, 135, alto]];
  const impresos = new Set();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.strokeStyle = colores.halo;
  ctx.lineWidth = 3.5;
  function poner(texto, x, y, angulo, tam, color, tipo) {
    if (x < 0 || x > ancho || y < 0 || y > alto || impresos.has(texto)) return;
    ctx.font = `${tam >= 13 ? 700 : 600} ${tam}px system-ui, sans-serif`;
    const lineas = texto.split("\n");
    const medio = Math.max(...lineas.map(l => ctx.measureText(l).width)) / 2;
    const radioX = Math.abs(Math.cos(angulo)) * medio + 8;
    const radioY = Math.abs(Math.sin(angulo)) * medio + tam * 0.65;
    const izq = x - radioX, der = x + radioX, arr = y - radioY - (lineas.length - 1) * 14;
    const abajo = y + (tipo ? 31 : radioY);
    if (izq < 3 || der > ancho - 3 || arr < 4 || abajo > alto - 18) return;
    if (ocupado.some(([a,b,c,d]) => izq < c && der > a && arr < d && abajo > b)) return;
    ocupado.push([izq - 5, arr - 4, der + 5, abajo + 4]);
    impresos.add(texto);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angulo);
    ctx.fillStyle = color;
    for (let i = 0; i < lineas.length; i++) {
      const dy = (i + 1 - lineas.length) * 14;
      ctx.strokeText(lineas[i], 0, dy);
      ctx.fillText(lineas[i], 0, dy);
    }
    if (tipo) {
      ctx.translate(0, 20);
      referencia(ctx, tipo);
    }
    ctx.restore();
  }

  const visibles = nombres.filter(n => n.x * escala + cx > 0 && n.x * escala + cx < ancho &&
      n.y * escala + cy > 0 && n.y * escala + cy < alto);
  // El letrero del negocio y el cruce tienen prioridad sobre las vías secundarias.
  const compacto = ancho < 345;
  const rotulo = compacto ? 82 : 91;
  poner("Rosinelda", cx + rotulo, cy - 36, 0, compacto ? 13 : 16, colores.marca);
  if (!impresos.has("Rosinelda")) poner("Rosinelda", cx - rotulo, cy - 36, 0, compacto ? 13 : 16, colores.marca);
  const distancia = n => Math.hypot(cx + n.x * escala - ancho / 2, cy + n.y * escala - alto / 2);
  for (const n of visibles.filter(n => n.local).sort((a,b) => distancia(a) - distancia(b))) {
    poner(n.texto, cx + n.x * escala, cy + n.y * escala, n.angulo, ancho < 560 ? 12 : 14, colores.principal);
  }
  for (const [tipo, nombre, x, y] of sitios) {
    if (escala < 1.6 && tipo === "escuela") continue;
    if (escala < 0.7 && tipo === "hospital") continue;
    const texto = nombre.split(" (")[0];
    const palabras = texto.split(" ");
    const corte = Math.floor(palabras.length / 2);
    const rotulo = texto.length > 14 && corte ? palabras.slice(0, corte).join(" ") + "\n" + palabras.slice(corte).join(" ") : texto;
    poner(rotulo, cx + x * escala, cy + y * escala - 20, 0, 12,
      tipo === "parque" ? colores.parque : colores.sitio, tipo);
  }
  for (const n of visibles) {
    if (n.local || (n.nivel < 2 && escala < 0.76) || n.largo * escala < 48) continue;
    poner(n.texto, cx + n.x * escala, cy + n.y * escala, n.angulo, n.nivel >= 3 ? 13 : 11,
      n.nivel >= 3 ? colores.principal : colores.letra);
  }
}

export function crearMapa(canvas, datos) {
  const ctx = canvas.getContext("2d", { alpha: false });
  const capas = Object.fromEntries(Object.entries(datos.capas).map(([tipo, lineas]) => [tipo, trazado(lineas)]));
  const calles = Array.from({ length: 5 }, (_, i) => trazado(datos.vias.filter(v => v[0] === i).map(v => v[2])));
  const nombres = nombresDeVias(datos);
  return (ancho, alto, x, y, escala) => {
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(5500000 / (ancho * alto)));
    const w = Math.round(ancho * ratio), h = Math.round(alto * ratio);
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w;
      canvas.height = h;
    }
    const c = document.documentElement.dataset.tema === "oscuro" ? noche : dia;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = c.fondo;
    ctx.fillRect(0, 0, ancho, alto);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(escala, escala);
    ctx.lineJoin = ctx.lineCap = "round";
    function linea(ruta, color, grosor) {
      if (!ruta) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = grosor;
      ctx.stroke(ruta);
    }
    for (const tipo of ["recintos", "parques", "edificios", "agua"]) {
      if (!capas[tipo] || (tipo === "edificios" && escala < 0.72)) continue;
      ctx.fillStyle = c[tipo];
      ctx.fill(capas[tipo]);
    }
    linea(capas.rios, c.agua, 5);
    const grueso = Math.pow(escala, -0.38);
    const anchos = [2.3, 8, 10, 12, 11].map(a => a * grueso);
    for (let i = 1; i < 5; i++)
      linea(calles[i], i === 4 ? c.limite : c.borde, anchos[i] + 2 / escala);
    for (let i = 0; i < 5; i++)
      linea(calles[i], i === 4 ? c.avenida : i === 3 ? c.secundaria : c.calle, anchos[i]);
    ctx.setLineDash([5, 4]);
    linea(capas.tren, c.tren, 2 * grueso);
    ctx.restore();
    rotular(ctx, c, nombres, datos.sitios, x, y, ancho, alto, escala);
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = c.marca;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = c.halo;
    ctx.stroke();
  };
}
