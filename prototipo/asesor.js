import { saboresActivos } from "./sabores.js";

// Clasificador local por vecino más cercano. El corpus solo contiene ejemplos de intención.
// Los precios, las descripciones y los enlaces proceden de la respuesta pública de la tienda.
const ejemplos = {
  ubicacion: [
    "donde estan",
    "ubicacion del local",
    "como llego",
    "ver mapa",
    "direccion",
    "donde queda la heladeria",
    "como llegar a rosinelda",
  ],
  contacto: [
    "contacto",
    "hablar con una persona",
    "servicio al cliente",
    "contactar al local",
    "atencion al cliente",
    "necesito un asesor",
    "correo",
    "redes sociales",
    "facebook",
    "escribir al equipo",
    "quiero hacer un reclamo",
    "quiero comunicarme con la heladeria",
    "hablar con alguien",
  ],
  telefono: [
    "telefono del local",
    "numero para llamar",
    "tienen whatsapp",
    "celular",
    "como llamo",
    "numero de contacto",
  ],
  horarios: [
    "horario",
    "a que hora abren",
    "estan abiertos hoy",
    "cuando cierran",
    "atienden los domingos",
    "hasta que hora atienden",
  ],
  pedidos: [
    "pedido",
    "reservas",
    "delivery",
    "envios a domicilio",
    "quiero comprar",
    "puedo pagar en linea",
  ],
  promos: [
    "promos",
    "ver promociones",
    "tienen alguna oferta",
    "hay descuentos",
    "promocion de la semana",
    "que promociones hay hoy",
  ],
  favoritos: ["mis favoritos", "como guardar una copa", "guarde un helado", "donde veo mis guardados"],
  precio: [
    "cuanto cuesta",
    "cuanto vale",
    "que precio tiene",
    "cuanto sale",
    "precio con iva",
    "que valor tiene",
    "cuanto es el total",
  ],
  detalle: [
    "que contiene",
    "que lleva",
    "que tiene",
    "ingredientes",
    "que trae",
    "como es",
    "de que esta hecha",
  ],
  otra: ["otra opcion", "alguna otra", "otra recomendacion", "algo diferente", "dame otra", "y la segunda"],
  carta: ["ver el menu", "ver la carta", "catalogo", "que venden", "lista de precios"],
  sugerencia: [
    "que me recomiendas",
    "recomiendame algo",
    "ayudame a elegir",
    "algo dulce",
    "que me sugieres",
    "una recomendacion",
    "que puedo probar",
    "un postre",
  ],
  saludo: ["buenas tardes", "hola", "buenos dias", "buenas noches", "que tal", "ayuda"],
  gracias: ["gracias", "muchas gracias", "perfecto", "adios"],
};
function terminos(frase) {
  const rasgos = new Map();
  for (const palabra of frase.split(" ")) {
    if (
      palabra.length < 3 ||
      /^(una|del|los|que|por|con|las|para|hay|tienen|rosinelda|copas?|helados?|heladeria|quiero|quisiera|puedo|sus|son|cuales|cual)$/.test(
        palabra,
      )
    )
      continue;
    rasgos.set(palabra, 2);
    const rodeada = "^" + palabra + "$";
    for (let i = 0; i < rodeada.length - 2; i++) rasgos.set(":" + rodeada.slice(i, i + 3), 1);
  }
  return rasgos;
}
function entrenar() {
  const filas = Object.entries(ejemplos).flatMap(([tipo, frases]) =>
    frases.map((frase) => ({ tipo, vector: terminos(frase) })),
  );
  const frecuencia = new Map();
  for (const { vector } of filas)
    for (const k of vector.keys()) frecuencia.set(k, (frecuencia.get(k) || 0) + 1);
  function ponderar(vector) {
    let suma = 0;
    for (const [k, valor] of vector) {
      const peso = valor * Math.log((filas.length + 1) / (frecuencia.get(k) || 1));
      vector.set(k, peso);
      suma += peso * peso;
    }
    for (const [k, valor] of vector) vector.set(k, valor / Math.sqrt(suma));
    return vector;
  }
  filas.forEach((f) => ponderar(f.vector));
  return (frase) => {
    const consulta = ponderar(terminos(frase));
    let mejor = 0.38,
      resultado;
    for (const { vector, tipo } of filas) {
      let similitud = 0;
      for (const [k, peso] of vector) similitud += peso * (consulta.get(k) || 0);
      if (similitud > mejor) {
        mejor = similitud;
        resultado = tipo;
      }
    }
    return resultado;
  };
}
const clasificar = entrenar();
const opciones = ["Ayúdame a elegir", "Ver promociones", "Cómo llegar"];
const masOpciones =
  /\b(mas (opciones|ideas|alternativas|recomendaciones|productos|sugerencias)|que mas|otr[ao]s?|diferentes?|distint[ao]s?|alternativas?)\b/;
const varias = /\b(opciones|alternativas|otr[oa]s|ideas|que mas|recomendaciones|sugerencias)\b/;
const esPaleta = /\b(paletas?|helados? (de |en |con )?(palo|palito)s?)\b/;
const esDesayuno = /\b(desayunos?|desayunar)\b/;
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
  copas: /\bcopas?\b/,
  helados: /\bhelados?\b/,
  bebidas: /\b(bebidas?|para tomar|para beber)\b/,
  cafeteria: /\bcafeteria\b/,
  fruteria: /\bfruteria\b/,
};
const tiposDeContacto = {
  telefono: "No tengo un teléfono confirmado. Puedes escribir al equipo de Rosinelda por estos canales.",
  contacto: "Puedes hablar directamente con el equipo de Rosinelda por correo o Facebook.",
  horarios: "No tengo un horario confirmado. Te recomiendo consultar al local antes de ir.",
  pedidos:
    "Aquí puedes armar tu lista en «Mi pedido». Para compras o reservas, consulta directamente al local.",
  ingredientes:
    "La carta no detalla todos los ingredientes ni los posibles alérgenos. Confírmalo con el local antes de pedir.",
};
function intencion(q) {
  if (/\b(whats\w*|wsp|telef\w*|llamar\w*|celular|numero)\b/.test(q)) return "telefono";
  if (/\b(horarios?|abiert\w*|cierran|abren|atienden)\b/.test(q)) return "horarios";
  if (/\b(llegar|llego|direccion|ubicacion|mapa|quiero ir)\b/.test(q)) return "ubicacion";
  if (/\b(promos?|promociones?|promocion|ofertas?|descuentos?)\b/.test(q)) return "promos";
  if (/\b(precio|cuesta|vale|valor|total|iva|costaria|costara|cuanto sale)\b/.test(q)) return "precio";
  if (masOpciones.test(q)) return "otra";
  if (/\b(compartir|para dos|para 2)\b/.test(q)) return "compartir";
  if (/\d/.test(q)) return "sugerencia";
  return clasificar(q);
}
export function crearAsesor(
  { products, promos, contact, pickupEnabled, flavors, scoopPrices },
  { norm, money, hayTaller = () => false },
) {
  let anteriores = [];
  const vistos = new Set();
  const descartados = new Set();
  const gruposDescartados = new Set();
  let presupuesto = Infinity;
  let preferencia = [];
  let familia;
  const disponibles = saboresActivos({ flavors }).map((f) => f.title);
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
    descartados.has(f.p) || [...gruposDescartados].some((grupo) => deFamilia(f, grupo));
  // Una negativa limita también las siguientes propuestas, hasta que se pida lo contrario.
  // Distinguir «no quiero la copa Tropical» de «no quiero copas» y «no quiero esa».
  function excluir(frase) {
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
    grupos.forEach((grupo) => gruposDescartados.add(grupo));
    if (grupos.includes(familia)) familia = undefined;
    preferencia = preferencia.filter((reg) => !gustos.includes(reg));
    for (const f of fichas) if (gustos.some((reg) => reg.test(f.texto))) descartados.add(f.p);
  }
  function recordar(lista) {
    anteriores = lista;
    lista.forEach((p) => vistos.add(p));
    return lista;
  }
  const canales = [];
  if (contact?.email) canales.push([contact.email, "mailto:" + contact.email]);
  if (contact?.facebook) canales.push(["Facebook", contact.facebook]);
  const carta = [["Explorar la carta", "/catalogo"]];
  const respuesta = (texto, lista = [], sugerencias = opciones, enlaces = []) => ({
    texto,
    productos: lista.map((p) => ({ producto: p, importe: money(p.price) })),
    sugerencias,
    enlaces,
  });
  return (pregunta) => {
    const normal = norm(pregunta);
    const original = normal.replace(/[^a-z0-9]+/g, " ").trim();
    // No deducir restricciones alimentarias, disponibilidad ni modos de pago de una foto.
    if (
      /\b(alerg\w*|intoler\w*|lactosa|gluten|vegan\w*|celiac\w*|diabet\w*|sin(?! (?:las? |los? )?(?:copas?|bebidas?|paletas?)\b)|contaminacion|mani|nueces|azucar)\b/.test(
        original,
      )
    )
      return respuesta(tiposDeContacto.ingredientes, [], opciones, canales);
    if (/^(olvida (todo|mis preferencias)|empezar de nuevo|todas las opciones)$/.test(original)) {
      descartados.clear();
      gruposDescartados.clear();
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
    // Separar «no quiero copas, prefiero café» antes de clasificar la petición positiva.
    let rechazo = false;
    const q = normal
      .replace(/\bno (?:quiero|quisiera|me gustan?|me apetecen?)\b/g, "no")
      .replace(/\b(pero|prefiero|mejor|quiero|me gustan?|solo|dame|dime|recomiendame|busco|hasta|por menos de|y)\b/g, ",$1")
      .replace(
        /\b(?:no (?!se\b|tengo\b)|nada de |sin |excepto |salvo |menos (?!de\b)|descarta |evita |aparte de |ademas de )([^,;.!?]+)/g,
        (_, frase) => {
          rechazo = true;
          for (const parte of frase.split(/\bni\b/)) excluir(parte.trim());
          return " ";
        },
      )
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    const ficha = buscarFicha(q);
    const tipo = intencion(q.replace(ficha?.nombre || "", "").trim());
    if (pickupEnabled && /\b(estado|listo|seguimiento|consultar mi pedido)\b/.test(q))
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
    if (
      pickupEnabled &&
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
    if (Object.hasOwn(tiposDeContacto, tipo))
      return respuesta(tiposDeContacto[tipo], [], opciones, canales);
    const pideSabores = /\bsabores?\b/.test(q);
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
        "La carta no especifica los sabores de las paletas. Consulta al local o elige sabores en un cono o vasito.",
        recordar([paleta]),
        ["Sabores del cono", "Contacto"],
        hayTaller() ? creador : [],
      );
    }
    if (
      !ficha &&
      !saborNoRegistrado &&
      tipo === "precio" &&
      /\b(conos?|vasitos?|bolas?)\b/.test(q) &&
      hayTaller() &&
      disponibles.length &&
      [scoopPrices?.cono, scoopPrices?.sabor, scoopPrices?.chocolate].every((n) => Number.isInteger(n) && n > 0)
    ) {
      const { cono, sabor, chocolate } = scoopPrices;
      return respuesta(
        "Con una bola, el cono cuesta " + money(cono) + " y el vasito " + money(sabor) +
          ". Cada bola adicional cuesta " + money(sabor) + " y la salsa de chocolate " + money(chocolate) +
          ". Puedes elegir hasta tres bolas. Precios de demostración con IVA incluido.",
        [],
        ["¿Qué sabores tienen para el cono?"],
        creador,
      );
    }
    if (
      !ficha &&
      !saborNoRegistrado &&
      tipo !== "promos" &&
      tipo !== "ubicacion" &&
      (pideSabores || (saborConocido && (consultaBola || nombres.includes(q) || aliasRompasa)))
    ) {
      if (!disponibles.length)
        return respuesta(
          "No hay sabores disponibles en el creador en este momento.",
          [],
          ["Ver la carta"],
          carta,
        );
      return respuesta(
        "Para tu cono o vasito puedes elegir entre " + listaSabores + ".",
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
        "Arma un cono o vasito de una a tres bolas. Puedes elegir entre " +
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
    const cifra = pregunta.match(/\d+(?:[.,]\d{1,2})?/);
    const limite = cifra
      ? Math.round(Number(cifra[0].replace(",", ".")) * 100) - (/menos de|menor a/.test(q) ? 1 : 0)
      : Infinity;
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
    const indice = /\b(segund[ao]|2da)\b/.test(q) ? 1 : /\b(primer[ao]?|1ra)\b/.test(q) ? 0 : -1;
    const anterior = anteriores[0];
    const otra = rechazo || tipo === "otra" || masOpciones.test(q);
    const explicito = categoria || gustos.length || barato || cifra;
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
    const continuar = otra || (barato && /\bmas\b/.test(q)) || /^y\b/.test(q);
    if (!continuar) vistos.clear();
    if (gustos.length || !continuar) preferencia = gustos;
    if (categoria || !continuar) familia = categoria;
    presupuesto = Math.min(
      limite,
      continuar ? presupuesto : Infinity,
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
        "No encontré más opciones con esas preferencias. ¿Quieres volver a ver toda la carta?",
        [],
        ["Todas las opciones", "Contactar al local"],
        carta,
      );
    }
    const mostrarDos = (rechazo && lista.length > 2) || varias.test(q);
    const seleccion = recordar(lista.slice(0, mostrarDos ? 2 : 1));
    const hayMas = lista.length > seleccion.length;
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
  };
}
