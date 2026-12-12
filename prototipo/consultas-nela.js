// Las palabras se interpretan en el navegador. Solo se consulta disponibilidad
// con líneas de catálogo validadas. Este módulo nunca confirma una compra.
import { opcionesTaller, precioCreacion } from "./sabores.js";

const numeros = new Map(
  "cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte"
    .split(" ").map((n, i) => [n, i]),
);
numeros.set("un", 1).set("una", 1).set("cien", 100);
for (const [nombre, n] of [...numeros]) {
  if (n > 0 && n < 10) numeros.set("veinti" + nombre, 20 + n);
}
"treinta cuarenta cincuenta sesenta setenta ochenta noventa".split(" ").forEach((n, i) => numeros.set(n, 30 + 10 * i));

function cantidades(texto) {
  return texto
    .replace(/\b[a-z]+\b/g, (p) => numeros.get(p) ?? p)
    .replace(/\b([3-9])0 y ([1-9])\b/g, "$1$2")
    .replace(/\b(\d+) (?:unidades?|porciones?) de /g, "$1 ");
}

const creador = [["Crea tu helado", "/catalogo#crear-helado"]];
const carta = [["Ver la carta", "/catalogo"]];
const rango = { texto: "Escribe una cantidad entera de 1 a 99 unidades de cada producto." };
const falta = { texto: "¿Qué producto y cuántas unidades quieres de cada uno?", enlaces: carta };
const palabras = (texto) => texto.replace(/[^a-z0-9]+/g, " ").trim();
const singular = (p) => p.replace(/ales$/, "al").replace(/s$/, "");
const precioValido = (precio) => Number.isSafeInteger(precio) && precio > 0;
const precio = /\b(precios?|cuant[oa]|cuestan?|cueste|costarian?|valen?|valor|total|importe|suman?|sumame|pago por|a como)\b/;
const stock = /\b(stock|existencias?|disponib\w*|quedan?|alcanzan?|agotad[oa]s?|hay|tienen|maximo|puedo pedir|pueden preparar)\b/;
const pedido = /\b(pedir|agrega\w*|anad\w*|ponme|comprar|llevar|llevo|quiero|quisiera|dame|mandame)\b/;

// Respetar el filtro de alérgenos, las exclusiones, el contacto y los
// presupuestos del asesor, incluso si la misma frase menciona un producto.
const delegar = [
  /\b(alerg\w*|intoler\w*|lactosa|gluten|vegan\w*|celiac\w*|diabet\w*|contaminacion|mani|nueces|azucar|ingredientes?|sin(?! salsa\b))\b/,
  /\b(?:vasos? de (?:agua|jugo|leche|cafe)|(?:contiene|lleva|tiene|trae|hay) (?:algo de )?(?:leche|lacteos?|huevo|frutos secos))\b/,
  /\b(no|menos|salvo|excepto|evitar?|nada de|descarta|aparte de|en vez de|exclu\w*|recomiend\w*|alternativas?|otr[oa]s?|opciones?)\b/,
  /\b(presupuesto|gast\w*|barat\w*|tengo|cuento con|hasta|dolar(?:es|itos?)?|usd|centavos?|me alcanza|ofertas?|descuentos?|promos?|promocion\w*)\b/,
  /\b(tarjetas?|sellos?|estado|entregas?|envios?|domicilio|delivery|horarios?|sabores?|que desayunos? (?:hay|tienen))\b/,
  /\b(?:con|por) \d+ (?:que|cual|me|puedo|puede)\b/,
];

function variantes(producto, norm) {
  const nombres = [producto.title];
  if (producto.id === "paletas") nombres.push("paleta", "paletaz", "heladito de palo", "helado de palito");
  if (producto.id === "fresas") nombres.push("frutillas con crema");
  return nombres.map((nombre) => palabras(norm(nombre)).split(" ").map(singular));
}

// Comparar nombres completos de la carta, no subcadenas. Ante dos fichas
// con el mismo nombre o una segunda parte desconocida, pedir aclaración.
function identificar(tokens, fichas) {
  const partes = [];
  let inicio = 0;
  for (let i = 0; i < tokens.length; i++) {
    const coincide = fichas.filter(({ nombre }) =>
      nombre.every((p, j) => tokens[i + j] && singular(tokens[i + j]) === p),
    );
    if (!coincide.length) continue;
    const { producto, nombre } = coincide[0];
    if (coincide.some((x) => x.nombre.length === nombre.length && x.producto !== producto)) return null;
    const prefijo = tokens.slice(inicio, i);
    const cantidad = /^\d+$/.test(tokens[i - 1]) ? Number(tokens[i - 1]) : undefined;
    if (cantidad !== undefined) prefijo.pop();
    if (prefijo.some((p) => /^\d+$/.test(p))) return null;
    if (!partes.length && prefijo.slice(1).some((p) => /^(y|mas|o)$/.test(p))) return null;
    if (partes.length && !prefijo.every((p) => /^(y|mas|con|el|la|los|las)$/.test(p))) return null;
    partes.push({ producto, cantidad });
    i += nombre.length - 1;
    inicio = i + 1;
  }
  const resto = tokens.slice(inicio).join(" ");
  if (partes.length && /\b(y|mas|o|\d+)\b/.test(resto)) return null;
  return partes;
}

function personalizar(q, data, norm, requiereStock) {
  const taller = opcionesTaller(data);
  const { disponibles, extra, barata } = taller;
  if (!taller.activo)
    return { texto: "El creador de helados no está disponible en este momento.", enlaces: carta };
  const [, unidades, envase] = q.match(/\b(?:(\d+) )?(conos?|vas(?:it)?os?)\b/);
  const qty = Number(unidades ?? 1);
  if (qty < 1 || qty > 99) return rango;
  const base = envase.startsWith("cono") ? "cono" : "vaso";
  if (!taller[base])
    return { texto: "Esa base no está disponible. Puedes elegir " + taller.bases + ".", enlaces: creador };
  // Extraer el nombre completo antes de contar sabores. Un topping puede
  // contener el nombre de un sabor y nunca debe contarse como otra bola.
  const etiqueta = extra && palabras(norm(extra));
  let sinNombre = q;
  if (etiqueta) {
    // Si comparten nombre solo un pedido explícito de salsa suma el extra.
    const coincideSabor = disponibles.some((f) => palabras(norm(f.title)) === etiqueta);
    const nombresExtra = ["salsa de " + etiqueta, "topping de " + etiqueta];
    if (!coincideSabor) nombresExtra.push(etiqueta);
    const nombre = nombresExtra.find((texto) => (" " + q + " ").includes(" " + texto + " "));
    if (nombre) sinNombre = (" " + q + " ").replace(" " + nombre + " ", " salsa ").trim();
  }
  const salsa = /\b(salsa|topping)\b/.test(sinNombre) && !/\bsin (salsa|topping)\b/.test(sinNombre);
  if (salsa && !extra)
    return { texto: "El extra no está disponible. Puedes crear el helado sin ese complemento.", enlaces: creador };
  if (salsa && /\b(salsa|topping) de\b/.test(sinNombre))
    return { texto: "El extra de la carta es " + extra + ". ¿Quieres calcularlo con ese complemento?", enlaces: creador };
  const sinSalsa = sinNombre.replace(/\b(salsa|topping)\b/g, "");
  const elegidos = [];
  const nombres = disponibles.map((f) => ({ ficha: f, nombre: palabras(norm(f.title)).split(" ") }))
    .sort((a, b) => b.nombre.length - a.nombre.length);
  const tokens = sinSalsa.split(" ");
  for (let i = 0; i < tokens.length; i++) {
    const opcion = nombres.find((f) => f.nombre.every((palabra, j) => tokens[i + j] === palabra));
    if (opcion) {
      elegidos.push(opcion.ficha);
      i += opcion.nombre.length - 1;
    }
  }
  const sabores = elegidos.map((f) => f.title);
  const bolas = Number(q.match(/\b(\d+) (?:bolas?|bolitas?)\b/)?.[1] ?? (sabores.length || 1));
  if (bolas < 1 || bolas > 3 || sabores.length > bolas)
    return { texto: "Cada cono o vasito lleva de una a tres bolas. ¿Cuántas quieres por helado?", enlaces: creador };
  if (bolas > taller.maximo)
    return { texto: "Solo puedes pedir el cono de una bola por ahora.", enlaces: creador };
  if ((requiereStock && sabores.length !== bolas) || (!sabores.length && /\b(?:bolas?|bolitas?|conos?|vas(?:it)?os?) de [a-z]/.test(q)))
    return { texto: "Elige el sabor de cada bola en «Crea tu helado» para comprobar la disponibilidad de tu combinación.", enlaces: creador };
  const desde = sabores.length < bolas && disponibles.some((f) => f.adjustment > 0);
  const faltan = Array(bolas - elegidos.length).fill(barata);
  const price = precioCreacion(data.scoopPrices, base, [...elegidos, ...faltan], salsa);
  if (!precioValido(price))
    return { texto: "No pude comprobar el precio de esa combinación. Revisa el creador.", enlaces: creador };
  const title = (base === "cono" ? "Cono" : "Vasito") + " de " + bolas + (bolas === 1 ? " bola" : " bolas") +
    (salsa ? " con " + extra[0].toLowerCase() + extra.slice(1) : "");
  return { title, bolas, desde, linea: { creation: { base, sabores, salsa }, price, qty } };
}

export function crearConsultas(data, { api, norm, money }) {
  const productos = (data.products || []).filter((p) => (p.active ?? true) && (p.public ?? true) && precioValido(p.price));
  const fichas = productos.flatMap((producto) =>
    variantes(producto, norm).map((nombre) => ({ producto, nombre })),
  ).sort((a, b) => b.nombre.length - a.nombre.length);
  let anterior;

  return async function consultar(texto, contexto = []) {
    const ultimo = anterior;
    anterior = undefined;
    const entrada = norm(texto);
    const intencion = palabras(entrada).replace(/\b(?:granizados?|frozens?) de sabores\b/g, "");
    if (entrada.includes("$") || delegar.some((regla) => regla.test(intencion))) return null;
    const q = cantidades(palabras(entrada.replace(/\+/g, " y ")));
    if (!q) return null;
    const continuidad = q.match(/^(?:y )?(?:si )?(?:(?:llevo|quiero|pido|compro|fueran|agrega|dame) )?(\d+)(?: unidades?)?$/);
    const pideStock = stock.test(q);
    const pidePrecio = precio.test(q);
    const pideAgregar = pedido.test(q);
    const tieneCantidad = /\b\d+\b/.test(q);
    if (!continuidad && !pidePrecio && !pideStock && !pideAgregar && !tieneCantidad) return null;
    const envases = q.match(/\b(?:conos?|vas(?:it)?os?)\b/g) || [];
    let partes = identificar(q.split(" "), fichas);
    if (!partes) return falta;
    if (envases.length > 1 || (envases.length && partes.length))
      return { texto: "Para calcularlo bien, pregúntame por una combinación de helado a la vez.", enlaces: creador };
    const retomar = continuidad || /^(?:y )?(?:hay stock|cuantos quedan|hay disponibles|cuanto cuesta|cuanto sale|cuanto vale|quiero pedirlo)$/.test(q);
    const retomarReceta = !partes.length && !envases.length && retomar && ultimo?.receta;
    if (!partes.length && !envases.length && retomar && !retomarReceta) {
      const producto = ultimo?.producto || (contexto.length === 1 && productos.find((p) => p.id === contexto[0].id));
      if (producto) partes = [{ producto, cantidad: Number(continuidad?.[1] ?? ultimo?.qty ?? 1) }];
      else if (contexto.length > 1) return falta;
    }
    if (!partes.length && !envases.length && !retomarReceta) return null;
    if (/\d[.,]\d|[-−]\s*\d|\b(?:media|medio|mil|cientos?)\b/.test(entrada)) return rango;
    if (partes.some(({ producto }) => producto.id === "paletas") && /\b(?:paletas?|palos?) (?:de|con)\b/.test(q))
      return { texto: "La carta no especifica los sabores de las paletas. Consulta al local antes de elegir.", enlaces: carta };
    const verificar = pideStock || Boolean(continuidad && ultimo?.stock);
    let items;
    if (retomarReceta) {
      const qty = Number(continuidad?.[1] ?? retomarReceta.linea.qty);
      if (qty < 1 || qty > 99) return rango;
      if (verificar && retomarReceta.linea.creation.sabores.length !== retomarReceta.bolas) {
        anterior = ultimo;
        return { texto: "Elige el sabor de cada bola en «Crea tu helado» para comprobar la disponibilidad de tu combinación.", enlaces: creador };
      }
      items = [{ ...retomarReceta, linea: { ...retomarReceta.linea, qty } }];
    } else if (envases.length) {
      if (!pidePrecio && !pideStock && !tieneCantidad) return null;
      const preparada = personalizar(q, data, norm, verificar || (pideAgregar && !pidePrecio));
      if (!preparada.linea) return preparada;
      items = [preparada];
    } else {
      if (!verificar && !pideAgregar && partes.length === 1 && partes[0].cantidad === undefined) return null;
      if (partes.some(({ cantidad }) => cantidad < 1 || cantidad > 99)) return rango;
      if (new Set(partes.map((p) => p.producto.id)).size < partes.length) return falta;
      items = partes.map(({ producto, cantidad }) => ({
        title: producto.title,
        linea: { id: producto.id, price: producto.price, qty: cantidad ?? 1 },
      }));
    }
    const lines = items.map((i) => i.linea);
    const receta = Boolean(lines[0].creation);
    if (receta) anterior = { receta: items[0], stock: verificar };
    const total = lines.reduce((suma, l) => suma + l.price * l.qty, 0);
    const resumen = items.map(({ title, linea }) => linea.qty + " × " + title).join(" + ");
    const respuesta = {
      texto: resumen + (items[0].desde ? " desde " : " por ") + money(total) + " en total, IVA incluido." +
        (items[0].desde ? " El precio final depende de los sabores." : "") + (receta ? " Precio de demostración." : ""),
      productos: partes.map(({ producto }) => ({ producto, importe: money(producto.price) })),
      enlaces: receta ? creador : [],
      sugerencias: ["Ver la carta"],
    };
    const unico = partes.length === 1;
    if (unico) anterior = { producto: partes[0].producto, qty: lines[0].qty, stock: Boolean(verificar) };
    if (verificar) {
      if (!data.pickupEnabled || !api)
        return { ...respuesta, texto: "La consulta de disponibilidad está desactivada. Puedes consultar al local." };
      try {
        const r = await api("availability", { lines });
        if (r.ok === false) return { ...respuesta, texto: r.message || "No hay disponibilidad para esa cantidad." };
        if (r.ok !== true) throw Error();
        const limite = lines.length === 1 && r.limits?.[0];
        const maximo = Number.isInteger(limite) ? " Puedes pedir hasta " + limite + (limite === 1 ? " unidad." : " unidades.") : "";
        respuesta.texto = "Disponible para retiro de prueba. " + respuesta.texto + maximo + " Se comprueba de nuevo al pagar.";
      } catch (error) {
        return { ...respuesta, texto: error.status === 409
          ? "La carta cambió. Actualiza la página para consultar de nuevo."
          : "No pude comprobar la disponibilidad. Revisa la conexión y vuelve a intentarlo." };
      }
    }
    if (unico) {
      respuesta.agregar = { id: lines[0].id, qty: lines[0].qty };
      if (!verificar && data.pickupEnabled) respuesta.sugerencias.unshift("¿Hay stock?");
    }
    return respuesta;
  };
}
