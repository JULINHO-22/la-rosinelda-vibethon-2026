import { opcionesTaller, precioCreacion } from "./sabores.js";
import { clasificar } from "./modelo-nela.js";

const opciones = ["Ayúdame a elegir", "Ver promociones", "Cómo llegar"];
const masOpciones =
  /\b(mas (opciones|ideas|alternativas|recomendaciones|productos|sugerencias)|que mas|otr[ao]s?|diferentes?|distint[ao]s?|alternativas?)\b/;
const varias = /\b(opciones|alternativas|otr[oa]s|ideas|que mas|recomendaciones|sugerencias)\b/;
const esPaleta = /\b(paletas?|helados? (de |en |con )?(palo|palito)s?)\b/;
const esDesayuno = /\b(desayunos?|desayunar)\b/;
// Una inserción, omisión, sustitución o inversión de letras en estos términos.
// Las cantidades, los datos del pedido y la carta se mantienen tal como llegaron.
const vocabulario = ["paleta", "paletas", "desayuno", "desayunos", "chocolate", "chocolates"];
function corregir(palabra) {
  if (vocabulario.includes(palabra)) return palabra;
  return vocabulario.find((termino) => {
    if (Math.abs(termino.length - palabra.length) > 1) return false;
    let i = 0;
    while (palabra[i] === termino[i]) i++;
    if (palabra.length > termino.length) return palabra.slice(i + 1) === termino.slice(i);
    if (palabra.length < termino.length) return palabra.slice(i) === termino.slice(i + 1);
    return palabra.slice(i + 1) === termino.slice(i + 1) ||
      (palabra[i] === termino[i + 1] && palabra[i + 1] === termino[i] &&
        palabra.slice(i + 2) === termino.slice(i + 2));
  }) || palabra;
}
const sabores = {
  chocolate: /\b(chocolates?|choco)\b/,
  frutilla: /\b(fresas?|frutillas?)\b/,
  fruta: /\b(frutas?|frutal|fruteria)\b/,
  cafe: /\b(cafe|cafecito)\b/,
  crema: /\bcrema\b/,
  leche: /\bleche\b/,
  banana: /\b(banana|platano|guineo)\b/,
  durazno: /\bduraznos?\b/,
  granizado: /\bgranizados?\b/,
  barquillo: /\bbarquillos?\b/,
  cereza: /\bcerezas?\b/,
};
const categorias = {
  copas: /\bcopas?\b(?! (?:del mundo|mundial)\b)/,
  helados: /\bhelados?\b/,
  bebidas: /\b(bebidas?|(?:para|de) (?:tomar|beber))\b/,
  cafeteria: /\bcafeteria\b/,
  fruteria: /\bfruteria\b/,
};
const tiposDeContacto = {
  whatsapp: "No tengo un WhatsApp confirmado. Puedes contactar al local por estos medios.",
  telefono: "No tengo un teléfono confirmado. Puedes escribir al equipo de Rosinelda por estos canales.",
  contacto: "Puedes hablar directamente con el equipo de Rosinelda por estos canales.",
  horarios: "No tengo un horario confirmado. Te recomiendo consultar al local antes de ir.",
  pedidos:
    "Aquí puedes armar tu lista en «Mi pedido». Para compras o reservas, consulta directamente al local.",
  ingredientes:
    "La carta no detalla todos los ingredientes ni los posibles alérgenos. Confírmalo con el local antes de pedir.",
};
const enteros = [
  "cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve",
  "diez", "once", "doce", "trece", "catorce", "quince", "dieciseis", "diecisiete",
  "dieciocho", "diecinueve", "veinte",
];
const importes = new Map(enteros.map((s, i) => [s, i]));
importes.set("un", 1);
const centavos = new Map([["medio", 50], ["media", 50], ["cuarto", 25], ["veinticinco", 25], ["cincuenta", 50], ["setenta y cinco", 75]]);

// Distinguir cantidades de dinero de «dos bolas», «tres paletas» o «para 4».
function leerPresupuesto(frase, esperandoMonto) {
  const partes = frase.match(
    /\b(?:menos de|menor a|hasta|tope de|maximo(?: de)?|gastar(?: mas de)?|(?:me )?alcanza con|tengo(?: solo)?|cuento con|presupuesto(?: es)?(?: de)?)\s+(\d+(?:[.,]\d+)?|[a-z]+)\b(.*)/,
  ) || frase.match(/\b(?:con|por)\s+(\d+(?:[.,]\d+)?)\b(.*)/) ||
    (esperandoMonto && frase.trim().match(/^(\d+(?:[.,]\d+)?|[a-z]+)((?: y medio)?)$/));
  const dinero = frase.match(/(?:\$|\busd\s*)\s*(\d+(?:[.,]\d+)?)\b(.*)/) ||
    frase.match(/\b(\d+(?:[.,]\d+)?|[a-z]+)\s+(?:dolar(?:es|itos?)?|usd)\b(.*)/);
  if (partes && !dinero && (partes[1] === "un" ||
    /^\s+(?:bolas?|conos?|vasitos?|personas?|paletas?|helados?|copas?|sellos?|unidades?|pedidos?|centavos?)\b/.test(partes[2])))
    return null;
  if (!partes && !dinero) return null;
  const [, cantidad, resto] = dinero || partes;
  const decimal = cantidad.match(/^(\d+)(?:[.,](\d{1,2}))?$/);
  const entero = decimal ? Number(decimal[1]) : importes.get(cantidad);
  if (!Number.isSafeInteger(entero) || entero > 10000) return null;
  const adicional = resto.match(/^\s+(?:con|y)\s+(medio|media|cuarto|veinticinco|cincuenta|setenta y cinco|\d{1,2})\b/);
  const fraccion = decimal?.[2] ? Number(decimal[2].padEnd(2, "0"))
    : adicional ? (centavos.get(adicional[1]) ?? Number(adicional[1])) : 0;
  return entero * 100 + fraccion - Number(/\b(menos de|menor a)\b/.test(frase));
}

function intencion(q, inferida) {
  if (/\b(whats\s*\w*|wsp|wasap)\b/.test(q)) return "whatsapp";
  if (/\b(telef\w*|llamar\w*|como (?:les |los )?llamo|llamo al local|celular|numero)\b/.test(q)) return "telefono";
  if (/\b(redes sociales|instagram|facebook|correo|e ?mail|mail|contactar\w*|contacto)\b/.test(q)) return "contacto";
  if (/\b(horarios?|abiert\w*|cerrad\w*|cierran?|abren?|atienden?|apertura|cierre|hasta que hora)\b/.test(q)) return "horarios";
  if (/\b(llegar|llego|direccion|ubicacion|mapa|quiero ir|en que calle)\b/.test(q)) return "ubicacion";
  if (/\b(promos?|promociones?|promocion|ofertas?|descuentos?)\b/.test(q)) return "promos";
  if (/\b(precios?|cuestan?|valen?|valor|total|iva|costaria|costara|cuanto salen?|a cuanto estan)\b/.test(q)) return "precio";
  if (/\b(trae|lleva|contiene|ingredientes|tiene|como es)\b/.test(q)) return "detalle";
  if (masOpciones.test(q)) return "otra";
  if (/\b(compartir|para dos|para 2)\b/.test(q)) return "compartir";
  if (/\b(ayudarme|ayudas|ayudame)\b/.test(q)) return "sugerencia";
  return inferida;
}
export function crearAsesor(
  { products, promos, contact, pickupEnabled, flavors, scoopPrices, scoopOptions },
  { norm, money, hayTaller = () => false },
) {
  let anteriores = [];
  const vistos = new Set();
  const descartados = new Set();
  const gruposDescartados = new Set();
  const gustosDescartados = new Set();
  let presupuesto = Infinity;
  let esperandoMonto = false;
  let preferencia = [];
  let familia;
  const taller = opcionesTaller({ flavors, scoopPrices, scoopOptions });
  const bases = scoopPrices ? taller.bases : "cono o vasito";
  const disponibles = taller.disponibles.map((f) => f.title);
  const listaSabores = new Intl.ListFormat("es").format(disponibles);
  const nombres = disponibles.map((s) =>
    norm(s)
      .replace(/[^a-z0-9]+/g, " ")
      .trim(),
  );
  const fichas = products.map((p) => ({
    p,
    nombre: norm(p.title),
    texto: norm(p.title + " " + p.description),
  }));
  const contiene = (texto, nombre) => (" " + texto + " ").includes(" " + nombre + " ");
  function buscarFicha(texto) {
    return (
      fichas.find((f) => contiene(texto, f.nombre)) ||
      fichas.find((f) =>
        (f.p.id === "paletas" && esPaleta.test(texto)) ||
        (f.p.id === "desayuno" && esDesayuno.test(texto)) ||
        (f.nombre.startsWith("copa ") && f.nombre !== "copa rosinelda" && contiene(texto, f.nombre.slice(5))),
      )
    );
  }
  const deFamilia = (f, categoria) =>
    norm(f.p.category) === categoria || (categoria === "helados" && /\bhelados?\b/.test(f.texto));
  const descartada = (f) =>
    descartados.has(f.p) || [...gruposDescartados].some((grupo) => deFamilia(f, grupo)) ||
    [...gustosDescartados].some((reg) => reg.test(f.texto));
  // Una negativa limita también las siguientes propuestas, hasta que se pida lo contrario.
  // Distinguir «no quiero la copa Tropical» de «no quiero copas» y «no quiero esa».
  function excluir(frase) {
    const indice = posicion(frase);
    if (anteriores[indice]) {
      descartados.add(anteriores[indice]);
      return;
    }
    const ficha = buscarFicha(frase);
    if (ficha) {
      descartados.add(ficha.p);
      return;
    }
    const grupos = Object.keys(categorias).filter((c) => categorias[c].test(frase));
    const gustos = Object.values(sabores).filter((reg) => reg.test(frase));
    if (!grupos.length && !gustos.length) {
      anteriores.forEach((p) => descartados.add(p));
      return;
    }
    // «Helados con chocolate» descarta la combinación, no todos los helados.
    if (grupos.length && gustos.length && /\bcon\b/.test(frase)) {
      for (const f of fichas)
        if (grupos.some((g) => deFamilia(f, g)) && gustos.some((reg) => reg.test(f.texto))) descartados.add(f.p);
      return;
    }
    grupos.forEach((grupo) => gruposDescartados.add(grupo));
    if (grupos.includes(familia)) familia = undefined;
    preferencia = preferencia.filter((reg) => !gustos.includes(reg));
    gustos.forEach((reg) => gustosDescartados.add(reg));
  }
  function posicion(q) {
    return /\b(segund[ao]|2da)\b/.test(q) ? 1 : /\b(primer[ao]?|1ra)\b/.test(q) ? 0 : -1;
  }
  function recordar(lista) {
    anteriores = lista;
    lista.forEach((p) => vistos.add(p));
    return lista;
  }
  const canales = [];
  if (contact?.phone) canales.push(["Llamar al " + (contact.phoneLabel || contact.phone), "tel:" + contact.phone]);
  if (contact?.instagram) canales.push(["Instagram", contact.instagram]);
  if (contact?.email) canales.push([contact.email, "mailto:" + contact.email]);
  if (contact?.facebook) canales.push(["Facebook", contact.facebook]);
  const carta = [["Explorar la carta", "/catalogo"]];
  const respuesta = (texto, lista = [], sugerencias = opciones, enlaces = []) => ({
    texto,
    productos: lista.map((p) => ({ producto: p, importe: money(p.price) })),
    sugerencias,
    enlaces,
  });
  function responder(pregunta) {
    const normal = norm(pregunta)
      .replace(/\s+/g, " ")
      .replace(/\b[a-z]{6,11}\b/g, corregir)
      .replace(/\bno (?:(?:quiero|puedo) gastar |tengo )?mas de\b/g, "hasta");
    const original = normal.replace(/[^a-z0-9]+/g, " ").trim();
    const monto = leerPresupuesto(normal, esperandoMonto);
    esperandoMonto = false;
    // No deducir restricciones alimentarias, disponibilidad ni modos de pago de una foto.
    if (
      /\b(alerg\w*|intoler\w*|lactosa|gluten|vegan\w*|celiac\w*|diabet\w*|sin(?! (?:las? |los? )?(?:copas?|bebidas?|paletas?|helados?)\b)|contaminacion|mani|nueces|azucar|no puedo (comer|consumir|tomar))\b/.test(
        original,
      ) || /\b(tienen?|llevan?|contienen?|traen?|hay)\s+(?:algo de )?(?:leche|lacteos?|huevos?|frutos secos)\b/.test(original)
    )
      return respuesta(tiposDeContacto.ingredientes, [], opciones, canales);
    if (/^(olvida (todo|mis preferencias)|empezar de nuevo|todas las opciones)$/.test(original)) {
      descartados.clear();
      gruposDescartados.clear();
      gustosDescartados.clear();
      vistos.clear();
      anteriores = [];
      presupuesto = Infinity;
      familia = undefined;
      preferencia = [];
      return respuesta(
        "Podemos elegir de toda la carta. ¿Qué te apetece?",
        [],
        ["Copas", "Desayunos", "Paletas"],
        carta,
      );
    }
    // Resolver dudas del pago antes de interpretar «no pasó mi tarjeta» como un rechazo de producto.
    const consulta = clasificar(original);
    if (pickupEnabled && (consulta === "sellos" || /\b(sellos?|canje|canjear|mis puntos|fidelidad)\b/.test(original)))
      return respuesta(
        "Abre «Mi pedido» y luego «Mis sellos» para ver tu saldo. Con tu tarjeta vinculada, cada compra aprobada suma un sello. En la décima puedes canjearlos por un helado de una bola en la demostración.",
        [],
        ["¿Qué es la tarjeta B?", "¿Cómo consulto mi pedido?"],
        [["Abrir mi pedido", "#favoritos"]],
      );
    if (
      pickupEnabled && monto === null &&
      (/\b(tarjetas?|rechazad[oa]|rechazo|no paso el pago|simular pago|pago de prueba|me cobran|no puedo pagar|reintentar el pago)\b/.test(original) ||
        (consulta === "pago" && !buscarFicha(original)))
    )
      return respuesta(
        "La tarjeta A aprueba el pago de prueba. La tarjeta B simula un rechazo. Puedes reintentar con la A sin perder tu selección. No hay cobros reales ni necesitas datos de una tarjeta.",
        [],
        ["¿Cómo puedo pedir para retirar?", "¿Cómo van mis sellos?"],
        [["Abrir mi pedido", "#favoritos"]],
      );
    // Separar «no quiero copas, prefiero café» antes de clasificar la petición positiva.
    let rechazo = false;
    const q = normal
      .replace(/\bno (?:quiero|quisiera|deseo|me gustan?|me apetecen?|sea)\b/g, "excluye")
      .replace(/\b(pero|prefiero|mejor|quiero|me gustan?|solo|dame|dime|recomiendame|busco|hasta|por menos de)\b/g, ",$1")
      .replace(
        /\b(?:excluye |no (?=(?:las? |los? )?(?:copas?|paletas?|bebidas?|helados?|chocolate|cafe)\b)|nada de |sin |excepto |salvo |menos (?!de\b)|descarta |evita |aparte de |ademas de )([^,;.!?]+)/g,
        (_, frase) => {
          if (/\b(pedidos?|pago|comprar|pagar)\b/.test(frase)) return frase;
          rechazo = true;
          for (const parte of frase.split(/\b(?:ni|y)\b/)) if (parte.trim()) excluir(parte.trim());
          return " ";
        },
      )
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    const ficha = buscarFicha(q);
    const tema = q.replace(ficha?.nombre || "", "").trim();
    const tipo = intencion(tema, tema === original ? consulta : clasificar(tema));
    if (pickupEnabled && (
      (tipo === "seguimiento" && !/\bpedir\b/.test(q)) ||
      /\b(estado|listo|seguimiento|consultar mi pedido|codigo (?:de retiro|para recoger)|ya prepararon|cuando (?:lo )?puedo retirar)\b/.test(q)
    ))
      return respuesta(
        "Abre «Mi pedido» y luego «Mis pedidos» en este navegador. Elige tu pedido para ver si está listo. El estado se actualiza solo. «Consultar estado» vuelve a comprobarlo. Solo el equipo puede cambiarlo.",
        [],
        ["¿Cómo llego al local?"],
        [["Abrir mi pedido", "#favoritos"]],
      );
    if (pickupEnabled && /\b(envios?|domicilio|delivery|reparto)\b/.test(q)) {
      return respuesta(
        "La demostración permite retirar en el local. Para saber si la heladería ofrece entregas, consulta con el equipo.",
        [],
        ["¿Cómo puedo pedir para retirar?"],
        canales,
      );
    }
    if (tipo === "disponibilidad" || /\b(stock|existencias?|cuantos quedan|cuantas quedan)\b/.test(q))
      return respuesta(
        pickupEnabled
          ? "¿Qué producto y cuántas unidades quieres consultar?" +
            (taller.activo ? " Para un " + bases + ", indica también los sabores." : "")
          : "No puedo comprobar la disponibilidad en este momento. Consulta al local antes de ir.",
        [],
        [],
        pickupEnabled ? carta : canales,
      );
    if (
      pickupEnabled &&
      monto === null &&
      (tipo === "pedidos" ||
        tipo === "favoritos" ||
        (tipo !== "otra" && /\b(pedir|pagar|retiro|retirar|recoger|pedidos?|comprar|reservar)\b/.test(q)))
    ) {
      if (ficha)
        return respuesta(
          "Abre la ficha y toca «Pedir para retirar». Para combinar productos, toca «Añadir al pedido» en cada ficha y abre «Mi pedido». El pago y el retiro son simulados.",
          [ficha.p],
          ["¿Cómo llego al local?"],
          [["Abrir mi pedido", "#favoritos"]],
        );
      return respuesta(
        "Toca la bolsa de cada producto y abre «Mi pedido». Elige las cantidades y toca «Pedir para retirar». Tras simular el pago, verás el código y el estado en «Mis pedidos». Es una demostración, sin cobros ni encargos reales.",
        [],
        ["¿Cómo llego al local?", "¿Qué sabores tienen?"],
        [["Abrir mi pedido", "#favoritos"], ...carta],
      );
    }
    if (tipo === "horarios" && contact?.hours) {
      const titulo = contact.hoursDemo ? "Horario de ejemplo" : "Horario de referencia";
      const confirmar = canales.length ? " Antes de ir, confirma el horario con el local." : "";
      return respuesta(titulo + " · " + contact.hours + "." + confirmar, [], ["¿Cómo llego al local?"], canales.slice(0, 2));
    }
    if (tipo === "telefono" && contact?.phone)
      return respuesta("Puedes llamar directamente a Rosinelda.", [], ["¿Cuál es el horario?"], canales);
    if (Object.hasOwn(tiposDeContacto, tipo))
      return respuesta(tiposDeContacto[tipo], [], opciones, canales);
    if ((tipo === "presupuesto" || /\b(presupuesto|me alcanza|quiero gastar)\b/.test(q)) &&
      monto === null && !/\b(barat\w*|economic\w*)\b/.test(q)) {
      esperandoMonto = true;
      return respuesta("¿Cuánto quieres gastar? Puedes escribir el monto en dólares.", [], ["Ver la carta"], carta);
    }
    const pideSabores = /\bsabor(?:es)?\b/.test(q);
    const aliasRompasa = nombres.includes("rompasa") && /\bron pasas?\b/.test(q);
    const saborConocido = nombres.some((nombre) => contiene(q, nombre)) || aliasRompasa;
    const saborNoRegistrado =
      !saborConocido &&
      q.match(
        /\b(pistacho|menta|mora|limon|coco|maracuya|mango|oreo|caramelo|naranjilla|guanabana|taxo|chirimoya|nutella|arandano|naranja|chicle|rompasa|ron pasas?|vainilla)\b/,
      );
    const consultaBola = /\b(helados?|bolas?|conos?|vasitos?)\b/.test(q) ||
      (tipo !== "otra" && !/\bcon\b/.test(q) && /\b(tienen|hay|venden)\b/.test(q));
    const creador = [["Crea tu helado", "/catalogo#crear-helado"]];
    const consultaPaleta =
      esPaleta.test(q) ||
      (!ficha && anteriores[0]?.id === "paletas" && pideSabores &&
        !/\b(conos?|vasitos?|bolas?|creador)\b/.test(q));
    if (!ficha && (esPaleta.test(q) || esDesayuno.test(q)))
      return respuesta("Ese producto no aparece en la carta actual.", [], ["Dame otras opciones"], carta);
    if (consultaPaleta && (pideSabores || saborConocido || saborNoRegistrado)) {
      const paleta = ficha?.p || anteriores[0];
      return respuesta(
        "La carta no especifica los sabores de las paletas. Consulta al local." +
          (bases && disponibles.length ? " Puedes elegir sabores en un " + bases + "." : ""),
        recordar([paleta]),
        bases && disponibles.length ? ["Sabores del " + (taller.cono ? "cono" : "vasito"), "Contacto"] : ["Contacto"],
        hayTaller() ? creador : [],
      );
    }
    const pideBase = /\b(conos?|vasitos?|bolas?)\b/.test(q);
    const pideExtra = /\b(salsas?|toppings?|extras?)\b/.test(q) ||
      (taller.extra && !nombres.includes(norm(taller.extra)) && contiene(q, norm(taller.extra)));
    if (!ficha && scoopPrices && (pideBase || pideExtra || pideSabores || saborConocido && consultaBola) && !taller.activo)
      return respuesta("El creador de helados no está disponible en este momento.", [], ["Ver la carta"], carta);
    if (!ficha && taller.activo && (
      (!taller.cono && /\bconos?\b/.test(q)) || (!taller.vaso && /\bvasitos?\b/.test(q))
    ))
      return respuesta("Esa base no está disponible. Puedes elegir " + bases + ".", [], ["Ver la carta"], creador);
    if (!ficha && taller.activo && pideExtra && !pideBase) {
      const mensaje = taller.extra
        ? "El extra disponible es " + taller.extra + " por " + money(scoopPrices.chocolate) + ". Precio de demostración con IVA incluido."
        : "Ahora mismo no hay extras disponibles.";
      return respuesta(mensaje, [], ["Ver la carta"], creador);
    }
    if (!ficha && !saborNoRegistrado && tipo === "precio" && pideBase && hayTaller() && taller.activo) {
      const indice = nombres.findIndex((nombre) => contiene(q, nombre));
      const elegido = taller.disponibles[indice] || taller.barata;
      const desde = indice < 0 && taller.disponibles.some((f) => f.adjustment > 0) ? "desde " : "";
      const importe = (base) => desde + money(precioCreacion(scoopPrices, base, [elegido], false));
      const partes = [];
      if (taller.cono) partes.push("el cono cuesta " + importe("cono"));
      if (taller.vaso) partes.push("el vasito " + importe("vaso"));
      return respuesta(
        "Con una bola, " + partes.join(" y ") + "." +
          (taller.vaso ? " Cada bola adicional cuesta " + importe("vaso") + "." : "") +
          (taller.extra ? " " + taller.extra + " por " + money(scoopPrices.chocolate) + "." : "") +
          (desde ? " El total depende de los sabores." : "") + " Precios de demostración con IVA incluido.",
        [],
        ["¿Qué sabores tienen?"],
        creador,
      );
    }
    if (
      !ficha &&
      !saborNoRegistrado &&
      tipo !== "promos" &&
      tipo !== "ubicacion" &&
      (pideSabores || (saborConocido && (consultaBola || nombres.includes(q) || aliasRompasa ||
        (!Object.values(sabores).some((reg) => reg.test(q)) && !/\bcopas?\b/.test(q)))))
    ) {
      if (!disponibles.length)
        return respuesta(
          "No hay sabores disponibles en el creador en este momento.",
          [],
          ["Ver la carta"],
          carta,
        );
      return respuesta(
        "Para tu " + bases + " puedes elegir entre " + listaSabores + ".",
        [],
        ["Ver la carta", "Contactar al local"],
        hayTaller() ? creador : carta,
      );
    }
    if (
      hayTaller() &&
      disponibles.length &&
      !saborNoRegistrado &&
      /\b(conos?|vasitos?|helado simple|helado sencillo|crear? (un |mi |tu )?helado|armar|disenar|personalizar|bolas?)\b/.test(
        q,
      ) &&
      !ficha &&
      tipo !== "ubicacion"
    )
      return respuesta(
        "Arma un " + bases + (taller.maximo === 1 ? " de una bola." : " de una a tres bolas.") + " Puedes elegir entre " +
          listaSabores +
          ". El precio de demostración ya incluye IVA.",
        [],
        ["Ver la carta"],
        creador,
      );
    if (tipo === "ubicacion" && contact?.address)
      return respuesta(
        "Nos encuentras en " + contact.address + ". " + contact.city + ".",
        [],
        ["Contactar al local", "Ver promociones"],
        [
          ["Ver en el mapa", "/visitanos#mapa"],
          ["Cómo llegar", contact.directionsUrl],
        ],
      );
    if (tipo === "promos" || tipo === "compartir") {
      const activas = promos
        .filter((o) => tipo === "promos" || /compart|para dos/.test(norm(o.title + " " + o.description)))
        .map((o) => ({ oferta: o, p: fichas.find((f) => f.p.id === o.product && !descartada(f))?.p }))
        .filter((o) => o.p && (!ficha || o.p === ficha.p));
      recordar(activas.map((o) => o.p));
      presupuesto = Infinity;
      preferencia = [];
      familia = undefined;
      if (!activas.length)
        return respuesta(
          "No encontré promociones para esa consulta. ¿Te ayudo a elegir de la carta?",
          [],
          ["Ayúdame a elegir"],
          carta,
        );
      return respuesta(
        activas
          .map(({ oferta, p }) => {
            const precio = oferta.percent
              ? " " +
                oferta.percent +
                " % de descuento. De " +
                money(p.regularPrice) +
                " a " +
                money(p.price) +
                " con IVA incluido."
              : "";
            return "Promoción de demostración · " + oferta.title + "." + precio + " " + oferta.description;
          })
          .join("\n\n"),
        anteriores.slice(0, 2),
        ["¿Cuánto cuesta?", "Contactar al local"],
        [["Ver promociones", "/promociones"]],
      );
    }
    if (tipo === "favoritos")
      return respuesta(
        hayTaller()
          ? "Toca la bolsa y abre «Mi pedido». Puedes cambiar las cantidades, consultar el total con IVA y copiar tu lista para mostrarla en el local."
          : "Toca la bolsa de un producto para añadirlo. Puedes volver a verlo en «Mi pedido» desde este navegador.",
        [],
        opciones,
        carta,
      );
    const limite = monto ?? Infinity;
    const barato = /\b(barat\w*|economic\w*|asequible|menor precio)\b/.test(q);
    const gustos = Object.values(sabores).filter((reg) => reg.test(q));
    if (saborNoRegistrado) {
      if (!fichas.some((f) => f.texto.includes(saborNoRegistrado[0])))
        return respuesta(
          "No veo ese sabor en las descripciones de la carta. Puedes preguntar al local si está disponible.",
          [],
          ["Ayúdame a elegir", "Ver la carta"],
          canales,
        );
      gustos.push({ test: (texto) => texto.includes(saborNoRegistrado[0]) });
    }
    const categoria = Object.keys(categorias).find((c) => categorias[c].test(q));
    const indice = posicion(q);
    const anterior = anteriores[0];
    const otra = rechazo || tipo === "otra" || masOpciones.test(q);
    const explicito = categoria || gustos.length || barato || monto !== null;
    if (indice < 0 && !ficha && !explicito && !otra && anteriores.length > 1 && (tipo === "precio" || tipo === "detalle"))
      return respuesta(
        "¿De cuál de estas opciones quieres saber más?",
        [],
        anteriores.slice(0, 3).map((p) => p.title),
      );
    const producto =
      ficha?.p || anteriores[indice] ||
      (!explicito && !otra && (tipo === "precio" || tipo === "detalle") ? anterior : null);
    if (producto) {
      if (ficha || producto !== anterior) {
        descartados.delete(producto);
        recordar([producto]);
        presupuesto = Infinity;
        preferencia = [];
        familia = norm(producto.category);
      }
      const valor =
        money(producto.price) +
        " por unidad, IVA incluido." +
        (producto.percent ? " Ya incluye el " + producto.percent + " % de descuento de demostración." : "");
      if (producto.id === "desayuno")
        return respuesta(
          producto.title + ". " + producto.description + " " + valor,
          [producto],
          ["Otras opciones de cafetería"],
          [["Ver " + producto.category, "/catalogo?categoria=" + encodeURIComponent(producto.category)]],
        );
      if (producto.id === "paletas")
        return respuesta(
          producto.title + ". " + valor + " Consulta al local qué sabores hay disponibles.",
          [producto],
          ["Sabores de paletas", "Ver la carta"],
        );
      return respuesta(
        producto.title + ". " + (tipo === "precio" ? valor : producto.description),
        [producto],
        [tipo === "precio" ? "¿Qué lleva?" : "¿Cuánto cuesta?", "Algo más barato"],
      );
    }
    if (!explicito && !otra) {
      if (tipo === "precio" || tipo === "detalle")
        return respuesta(
          "¿Qué producto tienes en mente?",
          [],
          fichas.filter((f) => !descartada(f)).slice(0, 3).map((f) => f.p.title),
          carta,
        );
      if (tipo === "carta") {
        const familias = [...new Set(fichas.filter((f) => !descartada(f)).map((f) => f.p.category))];
        return respuesta(
          "Puedes abrir la carta completa o elegir una categoría.",
          [],
          familias.length ? familias.slice(0, 3) : ["Todas las opciones"],
          carta,
        );
      }
      if (tipo === "gracias") return respuesta("¡Con gusto! Aquí estoy si necesitas algo más.");
      if (tipo === "saludo" || tipo === "sugerencia")
        return respuesta(
          "¿Prefieres algo con fruta, chocolate o café? También puedes decirme cuánto quieres gastar.",
          [],
          ["Con frutilla", "Con chocolate", "Hasta $4"],
        );
      return respuesta(
        "No tengo ese dato. Puedo ayudarte a elegir un producto, consultar un precio o contactar al local.",
        [],
        ["Ver la carta", "Contactar al local"],
      );
    }
    const continuar = otra || (barato && /\bmas\b/.test(q)) || /^y\b/.test(q) ||
      (monto !== null && !categoria && !gustos.length);
    for (const gusto of gustos) gustosDescartados.delete(gusto);
    if (!continuar) vistos.clear();
    if (gustos.length || !continuar) preferencia = gustos;
    if (categoria || !continuar) familia = categoria;
    presupuesto = Math.min(
      limite,
      continuar && monto === null ? presupuesto : Infinity,
      barato && continuar && anterior ? anterior.price - 1 : Infinity,
    );
    if (categoria && !otra) gruposDescartados.delete(categoria);
    const lista = fichas
      .filter((f) =>
        (!familia || deFamilia(f, familia)) &&
        preferencia.every((reg) => reg.test(f.texto)) &&
        f.p.price <= presupuesto &&
        !descartada(f) &&
        !(otra && vistos.has(f.p)),
      )
      .map((f) => f.p);
    if (barato) lista.sort((a, b) => a.price - b.price);
    if (!lista.length) {
      anteriores = [];
      return respuesta(
        "No encontré más opciones" + (presupuesto < Infinity ? " hasta " + money(Math.max(0, presupuesto)) : "") +
          " con esas preferencias. ¿Quieres volver a ver toda la carta?",
        [],
        ["Todas las opciones", "Contactar al local"],
        carta,
      );
    }
    if (tipo === "precio" && categoria) {
      const precios = lista.map((p) => p.price);
      const menor = Math.min(...precios);
      const mayor = Math.max(...precios);
      const rango = menor === mayor ? money(menor) + " por unidad" : "entre " + money(menor) + " y " + money(mayor);
      return respuesta(
        "Precios de demostración con IVA incluido, " + rango + ".",
        recordar(lista.slice(0, 2)),
        lista.length > 2 ? ["Más opciones"] : ["Ver la carta"],
        carta,
      );
    }
    const mostrarDos = (rechazo && lista.length > 2) || varias.test(q) || (monto !== null && !gustos.length);
    const seleccion = recordar(lista.slice(0, mostrarDos ? 2 : 1));
    const hayMas = lista.length > seleccion.length;
    if (monto !== null)
      return respuesta(
        "Con un máximo de " + money(monto) + " por producto, te sugiero " +
          new Intl.ListFormat("es", { type: "disjunction" }).format(seleccion.map((p) => p.title)) +
          ". Precios de prueba con IVA incluido.",
        seleccion,
        hayMas ? ["Más opciones", "Ver la carta"] : ["Ver la carta"],
      );
    if (seleccion.length > 1)
      return respuesta(
        rechazo ? "¿Te apetecen estas alternativas?" : "Aquí tienes dos opciones más.",
        seleccion,
        hayMas ? ["Más opciones", "Ver la carta"] : ["Ver la carta"],
      );
    return respuesta(
      "Te sugiero " + lista[0].title + ". " + lista[0].description,
      seleccion,
      ["¿Cuánto cuesta?", hayMas ? "Otra opción" : "Ver la carta"],
    );
  }
  // El módulo de operaciones comparte solo fichas del catálogo actual con la conversación.
  responder.recordar = (lista) => {
    if (!lista?.length) return;
    const actuales = lista.map((item) => products.find((p) => p.id === (item?.producto || item)?.id)).filter(Boolean);
    if (!actuales.length) return;
    if (!actuales.every((p) => anteriores.includes(p))) {
      preferencia = [];
      familia = undefined;
      presupuesto = Infinity;
    }
    recordar(actuales);
  };
  responder.contexto = () => anteriores.slice();
  return responder;
}
