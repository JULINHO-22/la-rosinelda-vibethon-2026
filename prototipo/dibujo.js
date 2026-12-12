// El dibujo se compone en el navegador, con identificadores propios por instancia.
let serie = 0;
// Orden de la lámina «Colores» de Rosinelda. Cada color conserva su clave entre sesiones.
const paletas = {
  naranja: ["#fff3dd", "#ffdaad", "#f8b976", "#dd8749", "#a95d31", "#984922"],
  azul: ["#e0efff", "#aeceff", "#87adf3", "#4f7ac9", "#284992", "#142f76"],
  rosa: ["#ffe8ed", "#ffbac3", "#f98a9e", "#df5369", "#ad233f", "#9d0932"],
  amarillo: ["#fffde5", "#fff5ad", "#ffe070", "#e3b943", "#bd8f20", "#a97819"],
  crema: ["#fffefa", "#fff7e8", "#f4e2c3", "#d8bb91", "#ae855d", "#865738"],
};
export const opciones = Object.keys(paletas);

// Una rejilla plana se comprime en los lados y en la punta de la galleta.
function gofre(segmentos) {
  const lineas = [];
  for (const signo of [-1, 1]) {
    for (let i = -6; i < 27; i++) {
      const puntos = [];
      for (let j = 0; j <= segmentos; j++) {
        const angulo = Math.PI * (j / segmentos - 0.5);
        const h = 1 - Math.exp(-(i * 0.317 + signo * angulo) / 3);
        if (h < -0.1 || h > 0.98) continue;
        const x = 114 * (1 - h) * Math.sin(angulo);
        const y = 52 + 304 * h + 20 * (1 - h) * Math.cos(angulo);
        puntos.push(Math.round(x) + " " + Math.round(y));
      }
      if (puntos.length > 1) lineas.push("M" + puntos.join("L"));
    }
  }
  return lineas.join("");
}
const relieve = gofre(32);
const relieveMini = gofre(10);

const forma =
  "M-120 15C-125 -16 -103 -75 -78 -91Q-64 -108 -44 -111C-31 -119 -6 -123 7 -120C32 -122 60 -110 76 -98Q101 -81 110 -47Q124 -26 121 11Q128 22 123 28Q133 41 124 48Q125 61 106 63Q100 77 83 73C64 91 45 75 29 83Q11 96 -12 83Q-36 88 -52 77Q-78 85 -89 72Q-109 76 -113 61Q-135 53 -125 40Q-136 26 -120 15Z";

function cobertura() {
  return `<g class="helado-salsa">
    <path fill="url(#@fudge)" stroke="#371108" stroke-width="1.6" d="M-109 -53Q-88 -117 -23 -122Q26 -136 67 -103Q99 -87 113 -46C116 -34 107 -22 102 -42C98 -62 84 -69 83 -48C83 -12 64 -13 63 -30C62 -44 58 -64 49 -64C29 -68 41 -32 26 -33C16 -33 23 -63 4 -64C-19 -63 -11 -9 -19 7C-25 18 -42 16 -39 -5C-35 -41 -46 -52 -57 -52C-70 -51 -66 -26 -76 -26C-89 -26 -79 -71 -91 -67C-97 -65 -100 -39 -109 -53Z"/>
    <path fill="#ffc594" opacity=".55" d="M-89 -83Q-61 -119 5 -117Q-45 -111 -56 -101Q-69 -94 -89 -83M-49 -96Q-17 -111 4 -110Q-16 -102 -49 -96"/>
    <path d="M-81 -53Q-81 -39 -78 -36M-37 -31Q-34 -21 -36 -4Q-36 5 -33 6M65 -44Q65 -29 69 -26M25 -46L27 -41M-57 -57Q-44 -59 -41 -49M18 -64Q26 -62 31 -70" stroke="#f7b585" stroke-width="3.5" opacity=".61" stroke-linecap="round" fill="none"/>
    <path d="M-62 -101Q-58 -105 -45 -107M-35 -5L-34 1M69 -36L70 -33" stroke="white" opacity=".8" stroke-width="2.5" stroke-linecap="round"/>
  </g>`;
}

function bola(sabor, indice, ultima, salsa, mini) {
  const color = paletas[sabor];
  const x = [0, -6, 6][indice];
  const y = -132 * indice + (indice === 2 ? 6 : 0);
  const s = [1, 0.954, 0.9][indice];
  const corte = "@corte" + indice;
  // Variaciones deterministas para conservar el grano al cambiar un sabor.
  let semilla = 190 + indice * 701;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const trazos = [];
  const brillos = [];
  const motas = [];
  if (!mini) {
    for (let n = 0; n < 46; n++) {
      const px = Math.round(azar() * 230) - 115;
      const py = Math.round(azar() * 167) - 102;
      const d = Math.round(azar() * 29) + 4;
      const sube = Math.round(((px + 50) * d) / 147);
      (n % 2 ? trazos : brillos).push(
        `M${px} ${py}q${Math.round(d * 0.46)} ${Math.round(sube * 0.5) - 3} ${d} ${sube}q${-Math.round(d * 0.45)} ${-Math.round(sube * 0.5) + 1} ${-d} ${-sube + 2}Z`,
      );
    }
    for (let i = 0; i < 65; i++) {
      const a = Math.round(azar() * 226) - 113;
      const b = Math.round(azar() * 186) - 108;
      const w = 1 + 2 * azar();
      motas.push(`M${a} ${b}l${w.toFixed(1)} -1l1 ${(w * 1.35).toFixed(1)}l-2 1Z`);
    }
  }
  const copos = [];
  for (let i = 0; i < 26; i += mini ? 2 : 1) {
    const a = Math.round(i * 9.3 - 116);
    const b = Math.round(35 + azar() * 33 - (a * a) / 495);
    copos.push(
      `<path fill="url(#@hielo${indice})" opacity=".49" transform="translate(${a} ${b}) rotate(${Math.round(azar() * 100 - 50)})" d="M-14 0Q-16 -9 -7 -12Q0 -19 10 -11L13 -4Q19 5 8 9Q3 15 -6 11Q-15 11 -14 0Z"/>`,
    );
  }
  return `<g transform="translate(${x} ${y}) scale(${s})"><g class="helado-bola">
   <defs>
     <radialGradient id="@bola${indice}" cx="31%" cy="21%" r="80%">
       ${color
         .slice(0, 5)
         .map((tono, i) => `<stop offset="${[0, 35, 65, 89, 100][i]}%" stop-color="${tono}"/>`)
         .join("")}
     </radialGradient>
     <radialGradient id="@hielo${indice}" cx="29%" cy="14%" r="81%">
       <stop stop-color="${color[1]}"/><stop offset=".56" stop-color="${color[2]}"/><stop offset="1" stop-color="${color[4]}" stop-opacity=".34"/>
     </radialGradient>
     <clipPath id="${corte}"><path d="${forma}"/></clipPath>
   </defs>
   <g ${mini ? "" : 'filter="url(#@grano)"'}>
    <g clip-path="url(#${corte})">
     <path d="${forma}" fill="url(#@bola${indice})"/>
     <path fill="${color[4]}" opacity=".32" d="M-95 -64Q-24 -139 71 -73Q-19 -129 -95 -64M-116 -20Q-38 -121 99 -34Q-30 -108 -116 -20M-79 -33Q16 -79 99 -12Q14 -68 -79 -33"/>
     <path fill="white" opacity=".47" d="M-98 -62Q-25 -149 70 -74Q-24 -140 -98 -62M-113 -24Q-38 -131 100 -36Q-36 -119 -113 -24M-76 -36Q13 -88 102 -11Q13 -77 -76 -36"/>
     <path d="M-125 37Q-22 120 130 17L132 98H-131Z" fill="${color[5]}" opacity=".25"/>
     <path d="M-103 16Q-81 62 -13 64C-41 48 -75 43 -103 16M-35 6Q30 17 90 -14Q22 25 -35 6M-62 -40Q-28 -86 63 -77Q-23 -92 -62 -40Z" fill="#fff" opacity=".16"/>
     ${copos.join("")}
     <path d="${trazos.join("")}" fill="${color[4]}" opacity=".19"/>
     <path d="${brillos.join("")}" fill="white" opacity=".2"/>
     <path d="${motas.join("")}" fill="${color[5]}" opacity=".38"/>
     ${ultima ? "" : '<ellipse cx="-4" cy="-96" rx="155" ry="112" fill="url(#@sombra)"/>'}
    </g>
   </g>
   ${salsa && ultima ? cobertura() : ""}
   </g></g>`;
}

function cucurucho() {
  return `<g clip-path="url(#@cono)">
  <path fill="url(#@galleta)" d="M-116 39H116V360H-116Z"/>
  <g fill="none" stroke-linecap="round">
    <use href="#@rejilla" stroke="#7f310e" stroke-width="8" opacity=".44" y="2"/>
    <use href="#@rejilla" stroke="#f1a040" stroke-width="6"/>
    <use href="#@rejilla" stroke="#ffdd83" stroke-width="2" y="-2"/>
    <path d="M-110 70Q86 111 14 334" stroke="#833800" stroke-width="11" opacity=".53"/>
    <path d="M-110 68Q81 110 13 330" stroke="#f6ae46" stroke-width="9"/>
    <path d="M-110 67Q79 108 12 329" stroke="#ffdd83" stroke-width="3"/>
  </g>
  <path fill="url(#@lado)" d="M-116 40H116V360H-116Z"/>
  <path d="M-16 305L0 360 16 305Z" fill="url(#@punta)"/>
  <path fill="url(#@bajo)" d="M-116 40H116V148H-116Z"/>
  </g>`;
}

function recipiente(logo) {
  return `<g>
  <ellipse cx="0" cy="50" rx="149" ry="36" fill="#f7dfc2" />
  <path d="M-148 49L-124 218C-120 259 120 259 124 218L148 49Z" fill="url(#@vaso)"/>
  <path d="M-124 208C-118 247 118 247 124 208L124 219C120 256 -120 256 -124 219Z" fill="#ffe7b7"/>
  <path d="M-114 87Q-108 154 -95 208Q-126 181 -114 87Z" fill="white" opacity=".18"/>
  <ellipse cx="0" cy="165" rx="61" ry="62" fill="#fffbf4"/>
  <image x="-53" y="110" height="110" width="106" href="${logo}"/>
  </g>`;
}

export function dibujarMuestra(color) {
  const id = "muestra-" + ++serie + "-";
  return `<svg aria-hidden="true" focusable="false" viewBox="-136 -130 272 222">${bola(color, 0, true, false, true).replaceAll("@", id)}</svg>`;
}

export function dibujarHelado({ base, sabores, salsa }, logo, mini = false) {
  const lista = Array.isArray(sabores)
    ? Array.from(sabores.slice(0, 3), (x) =>
        typeof x === "string" && Object.hasOwn(paletas, x) ? x : "naranja",
      )
    : [];
  if (!lista.length) lista.push("naranja");
  const vaso = base === "vaso";
  const altura = vaso ? 249 : 361;
  const ancho = vaso ? 332 : 298;
  const techo = 143 + (lista.length - 1) * 133;
  const id = "helado-" + ++serie + "-";
  const logoSeguro =
    typeof logo === "string" && /^(?:https?:\/\/|\/(?!\/)|\.\.?\/)[^\s<>"']+$/i.test(logo)
      ? logo.replaceAll("&", "&amp;").replaceAll("@", "&#64;")
      : "/assets/rosinelda_logo_Color.svg";
  const dibujo = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="${-ancho / 2} ${-techo} ${ancho} ${altura + techo + 5}" aria-hidden="true" focusable="false">
 <defs>
   <linearGradient id="@galleta"><stop stop-color="#ca661d"/><stop offset=".38" stop-color="#efab55"/><stop offset=".83" stop-color="#bd5714"/><stop offset="1" stop-color="#873912"/></linearGradient>
   <linearGradient id="@lado"><stop stop-color="#682204" stop-opacity=".58"/><stop offset=".22" stop-color="#fff2ac" stop-opacity=".19"/><stop offset=".46" stop-color="#fff8be" stop-opacity=".27"/><stop offset=".72" stop-color="#a74a0e" stop-opacity=".18"/><stop offset=".99" stop-color="#381203" stop-opacity=".69"/></linearGradient>
   <linearGradient id="@punta" x2="0" y2="1"><stop stop-color="#de7f18" stop-opacity="0"/><stop offset="1" stop-color="#b75f1b" stop-opacity=".88"/></linearGradient>
   <linearGradient id="@bajo" x2="0" y2="1"><stop stop-color="#351305" stop-opacity=".95"/><stop offset="1" stop-color="#5b2113" stop-opacity="0"/></linearGradient>
   <radialGradient id="@sombra"><stop stop-color="#371005" stop-opacity=".95"/><stop offset=".69" stop-color="#440808" stop-opacity=".58"/><stop offset="1" stop-color="#47100a" stop-opacity="0"/></radialGradient>
   <linearGradient id="@vaso"><stop stop-color="#8b0929"/><stop offset=".04" stop-color="#df233b"/><stop offset=".3" stop-color="#fe5055"/><stop offset=".49" stop-color="#d91e37"/><stop offset=".8" stop-color="#a50f2c"/><stop offset=".97" stop-color="#680a21"/><stop offset="1" stop-color="#a81430"/></linearGradient>
   <radialGradient id="@fudge" cx=".31" cy=".1" r=".77"><stop stop-color="#ae6945"/><stop offset=".3" stop-color="#864123"/><stop offset=".64" stop-color="#4c1d10"/><stop offset=".91" stop-color="#280d07"/><stop offset="1" stop-color="#531f12"/></radialGradient>
   ${vaso ? "" : `<path id="@rejilla" d="${mini ? relieveMini : relieve}"/><clipPath id="@cono"><path d="M-114 51Q0 38 114 51L5 352Q0 361 -5 352Z"/></clipPath>`}
   ${
     mini
       ? ""
       : `<filter id="@grano" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".041 .072" numOctaves="4" seed="7" result="ruido"/>
    <feDisplacementMap in="SourceGraphic" in2="ruido" scale="10" xChannelSelector="R" yChannelSelector="G" result="borde"/>
    <feDiffuseLighting in="ruido" surfaceScale="3.6" diffuseConstant="1.32" lighting-color="#fff8ed" result="luz">
      <feDistantLight azimuth="230" elevation="48"/>
    </feDiffuseLighting>
    <feComposite in="borde" in2="luz" operator="arithmetic" k1=".37" k2=".63"/>
   </filter>`
   }
 </defs>
 ${vaso ? recipiente(logoSeguro) : cucurucho()}
 ${lista.map((s, i) => bola(s, i, i === lista.length - 1, salsa === true, mini)).join("")}
 ${
   vaso
     ? `<path d="M-149 48C-149 95 149 95 149 48" fill="none" stroke="#82112a" stroke-opacity=".45" stroke-width="14" transform="translate(0 4)"/>
 <path d="M-149 48C-149 95 149 95 149 48" fill="none" stroke="#ffebcd" stroke-width="13" stroke-linecap="round"/>
 <path d="M-151 48C-151 88 151 88 151 48" fill="none" stroke="white" stroke-width="5" stroke-linecap="round"/>`
     : ""
 }
 </svg>`;
  return dibujo.replaceAll("@", id);
}
