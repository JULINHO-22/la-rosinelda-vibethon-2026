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
      /^(una|del|los|que|por|con|las|para|tienen|rosinelda|copas?|helados?|heladeria|quiero|quisiera|puedo|sus|son|cuales|cual)$/.test(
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
const consultas = ["¿Qué lleva?", "¿Cuánto cuesta?", "Otra opción"];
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
  if (/\b(compartir|para dos|para 2)\b/.test(q)) return "compartir";
  if (/\d/.test(q)) return "sugerencia";
  return clasificar(q);
}
export function crearAsesor(
  { products, promos, contact, pickupEnabled, flavors },
  { norm, money, hayTaller = () => false },
) {
  let anteriores = [];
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
    const q = norm(pregunta)
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    const contiene = (nombre) => (" " + q + " ").includes(" " + nombre + " ");
    const ficha =
      fichas.find((f) => contiene(f.nombre)) ||
      fichas.find(
        (f) => f.nombre.startsWith("copa ") && f.nombre !== "copa rosinelda" && contiene(f.nombre.slice(5)),
      );
    const tipo = intencion(q.replace(ficha?.nombre || "", "").trim());
    // No deducir restricciones alimentarias, disponibilidad ni modos de pago de una foto.
    if (
      /\b(alerg\w*|intoler\w*|lactosa|gluten|vegan\w*|celiac\w*|diabet\w*|sin|contaminacion|mani|nueces|azucar)\b/.test(
        q,
      )
    )
      return respuesta(tiposDeContacto.ingredientes, [], opciones, canales);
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
        /\b(pedir|pagar|retiro|retirar|recoger|pedidos?|comprar|reservar)\b/.test(q))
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
    const saborConocido = nombres.some(contiene) || aliasRompasa;
    const saborNoRegistrado =
      !saborConocido &&
      q.match(
        /\b(pistacho|menta|mora|limon|coco|maracuya|mango|oreo|caramelo|naranjilla|guanabana|taxo|chirimoya|nutella|arandano|naranja|chicle|rompasa|ron pasas?|vainilla)\b/,
      );
    const consultaBola = /\b(helados?|bolas?|conos?|vasitos?|tienen|hay|venden)\b/.test(q);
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
        "Sabores disponibles para tu helado: " + listaSabores + ".",
        [],
        ["Ver la carta", "Contactar al local"],
        hayTaller() ? [["Crea tu helado", "/catalogo#crear-helado"]] : carta,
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
        products.filter((p) => p.id === "paletas"),
        ["Ver la carta"],
        [["Crea tu helado", "/catalogo#crear-helado"]],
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
        .map((o) => ({ oferta: o, p: products.find((p) => p.id === o.product) }))
        .filter((o) => o.p);
      anteriores = activas.map((o) => o.p);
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
    const anterior = anteriores[0];
    const otra = tipo === "otra" || /\b(otr[ao]s?|diferente|segunda)\b/.test(q);
    const explicito = categoria || gustos.length || barato || cifra;
    const producto =
      ficha?.p || (!explicito && !otra && (tipo === "precio" || tipo === "detalle") ? anterior : null);
    if (producto) {
      if (producto !== anterior) {
        anteriores = [producto];
        presupuesto = Infinity;
        preferencia = [];
        familia = norm(producto.category);
      }
      const valor =
        money(producto.price) +
        " por unidad, IVA incluido." +
        (producto.percent ? " Ya incluye el " + producto.percent + " % de descuento de demostración." : "");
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
          products.slice(0, 3).map((p) => p.title),
          carta,
        );
      if (tipo === "carta")
        return respuesta(
          "Tenemos " + products.length + " opciones en la carta. ¿Qué te apetece?",
          [],
          ["Copas", "Frutería", "Cafetería"],
          carta,
        );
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
    const continuar =
      (otra || (barato && /\b(uno|algo|una|opcion) mas\b/.test(q)) || /^y\b/.test(q)) && anterior;
    if (gustos.length || !continuar) preferencia = gustos;
    if (categoria || !continuar) familia = categoria;
    presupuesto = Math.min(
      limite,
      continuar ? presupuesto : Infinity,
      barato && continuar ? anterior.price - 1 : Infinity,
    );
    let lista;
    if (otra && anteriores.length > 1 && !explicito) {
      lista = anteriores.slice(1);
    } else {
      lista = fichas
        .filter(
          ({ p, texto }) =>
            (!familia ||
              norm(p.category) === familia ||
              (familia === "helados" && /\bhelados?\b/.test(texto))) &&
            preferencia.every((reg) => reg.test(texto)) &&
            p.price <= presupuesto &&
            !(otra && p === anterior),
        )
        .map((f) => f.p);
      if (barato || (otra && anterior)) lista.sort((a, b) => a.price - b.price);
    }
    if (!lista.length) {
      anteriores = [];
      return respuesta(
        "No encontré una opción que coincida en la carta. Prueba con otro sabor o presupuesto.",
        [],
        ["Ver la carta", "Ayúdame a elegir", "Contactar al local"],
        carta,
      );
    }
    anteriores = lista;
    return respuesta(
      "Te sugiero " + lista[0].title + ". " + lista[0].description,
      lista.slice(0, 1),
      lista.length > 1 ? consultas.slice(1) : ["¿Cuánto cuesta?", "Ver la carta"],
    );
  };
}
