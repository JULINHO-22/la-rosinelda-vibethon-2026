// Intenciones de conversación. Sin precios, disponibilidad ni datos de clientes.
// El navegador ajusta el clasificador una sola vez, al recibir la primera consulta.
const ejemplos = {
  precio: [
    "cuánto cuesta", "cuánto sería en total", "cuánto debo pagar por dos", "a cómo sale",
    "dime el precio de cada uno", "en cuánto me salen", "cuánto vale con salsa", "súmame los precios",
    "a cuánto están", "qué valor tiene",
  ],
  disponibilidad: [
    "cuántos quedan", "hay suficiente para el grupo", "cuántas unidades hay", "qué está agotado",
    "aún tienen disponibles", "tienen stock para todos", "cuántos puedo pedir como máximo", "les queda alguno",
  ],
  presupuesto: [
    "qué puedo comprar con mi dinero", "solo tengo tres dólares", "quiero algo que cueste menos de",
    "quiero gastar hasta", "algo barato", "cuál me alcanza", "no tengo más de dos dólares",
    "se ajusta a mi presupuesto", "algo económico",
  ],
  pago: [
    "cómo pago", "tarjeta a o b", "se rechazó mi tarjeta", "por qué no pasó el pago", "cómo simulo el cobro",
    "no me acepta la tarjeta", "tarjeta rechazada", "la tarjeta de prueba aprueba", "el intento fue rechazado",
  ],
  sellos: [
    "dónde veo los puntos", "cuántos sellos me faltan", "tarjeta de fidelidad", "quiero canjear un premio",
    "cómo gano sellos", "la décima compra", "regalo por mis compras", "consultar la tarjeta de sellos",
  ],
  seguimiento: [
    "mi pedido ya está listo", "ver estado del pedido", "dónde veo el código de retiro",
    "qué significa en preparación", "cuándo lo puedo retirar", "qué pasó con mi compra",
    "cómo saber si ya está listo", "quiero recoger mi orden", "ya lo prepararon",
  ],
  otra: [
    "alguna otra opción", "quiero ver más", "recomiéndame otra cosa", "no me gusta eso",
    "nada de eso", "algo diferente", "otra sugerencia", "qué otra cosa hay", "alguna alternativa",
  ],
  ubicacion: [
    "dónde está el local", "cómo llego", "en qué calle están", "dame la dirección",
    "quiero ver el mapa", "cómo llegar a la tienda", "dónde queda la heladería", "pásame la ubicación",
    "dónde están ubicados", "cómo encuentro el local",
  ],
  contacto: [
    "hablar con una persona", "servicio al cliente", "contactar al local", "necesito un asesor",
    "correo", "redes sociales", "facebook", "escribir al equipo", "quiero hacer un reclamo",
    "quiero comunicarme con la heladería", "hablar con alguien", "contacto", "atención al cliente",
  ],
  telefono: ["teléfono del local", "número para llamar", "tienen whatsapp", "celular", "llamar al local"],
  horarios: ["horario", "cuándo abren", "están abiertos hoy", "cuándo cierran", "atienden los domingos"],
  pedidos: ["pedido", "reservas", "delivery", "envíos a domicilio", "quiero comprar", "puedo pagar en línea"],
  promos: ["promos", "ver promociones", "tienen alguna oferta", "hay descuentos", "promoción de la semana"],
  favoritos: ["mis favoritos", "cómo guardar una copa", "guardé un helado", "dónde veo mis guardados"],
  detalle: ["qué contiene", "qué lleva", "qué tiene", "ingredientes", "qué trae", "de qué está hecha"],
  carta: ["ver el menú", "ver la carta", "catálogo", "qué venden", "lista de precios"],
  sugerencia: [
    "qué me recomiendas", "recomiéndame algo", "ayúdame a elegir", "algo dulce",
    "qué me sugieres", "una recomendación", "qué puedo probar", "un postre", "busco algo rico",
    "qué tienen de rico", "qué hay para probar", "estoy buscando una recomendación",
  ],
  saludo: ["buenas tardes", "hola", "buenos días", "buenas noches", "qué tal", "ayuda"],
  gracias: ["gracias", "muchas gracias", "perfecto", "adiós"],
};
const clases = Object.keys(ejemplos);
const palabras = (frase) =>
  frase.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .match(/[a-z]+/g)?.filter((palabra) =>
      !/^(y|que|de|con|me|se|las?|los?|el|en|un|una|por|para|es|mi|al|como|quiero|eso|rosinelda)$/.test(palabra),
    ) || [];

function entrenar() {
  // Palabras y grupos de tres letras. El vocabulario solo se crea con frases de entrenamiento.
  const vocabulario = new Map();
  function extraer(frase, aprender = false) {
    const rasgos = new Map();
    function tomar(nombre, peso) {
      if (aprender && !vocabulario.has(nombre)) vocabulario.set(nombre, vocabulario.size);
      const id = vocabulario.get(nombre);
      if (id !== undefined) rasgos.set(id, peso);
    }
    for (const palabra of palabras(frase)) {
      tomar("p:" + palabra, 1.5);
      const token = "_" + palabra + "_";
      for (let i = 0; i < token.length - 2; i++) tomar(token.slice(i, i + 3), 1);
    }
    const escala = Math.hypot(...rasgos.values()) || 1;
    return Array.from(rasgos, ([id, v]) => [id, v / escala]);
  }
  const filas = clases.flatMap((tipo, k) => ejemplos[tipo].map((s) => [extraer(s, true), k]));
  const pesos = clases.map(() => new Float32Array(vocabulario.size));
  const valores = new Float64Array(clases.length);
  function calcular(x) {
    for (let j = 0; j < pesos.length; j++) {
      let z = 0;
      for (let i = 0; i < x.length; i++) z += pesos[j][x[i][0]] * x[i][1];
      valores[j] = z;
    }
    const max = Math.max(...valores);
    let suma = 0;
    for (let j = 0; j < valores.length; j++) {
      valores[j] = Math.exp(valores[j] - max);
      suma += valores[j];
    }
    for (let j = 0; j < valores.length; j++) valores[j] /= suma;
  }
  // Regresión logística multiclase. No se entrena con las conversaciones.
  for (let epoca = 0; epoca < 6; epoca++) {
    for (const [x, k] of filas) {
      calcular(x);
      for (let j = 0; j < pesos.length; j++) {
        const ajuste = 1.25 * (Number(j === k) - valores[j]);
        for (let i = 0; i < x.length; i++) pesos[j][x[i][0]] += ajuste * x[i][1];
      }
    }
  }
  return (frase) => {
    const x = extraer(frase);
    const tokens = palabras(frase);
    const conocidas = tokens.filter((p) => vocabulario.has("p:" + p)).length;
    if (x.length < 3 || conocidas < Math.ceil(tokens.length * 0.6)) return;
    calcular(x);
    const [a, b] = valores.slice().sort().reverse();
    // Ante señales débiles o dos intenciones muy cercanas, dejar que Nela pida una aclaración.
    if (a >= 0.36 && a - b >= 0.16) {
      const clase = clases[valores.indexOf(a)];
      if (!pistas[clase] || pistas[clase].test(tokens.join(" "))) return clase;
    }
  };
}

// Validar términos de dominio antes de usar una predicción. «Hay» por sí sola,
// por ejemplo, no permite inferir que haya una promoción.
const pistas = {
  promos: /promo|descuent|ofert/,
  ubicacion: /local|lleg|calle|direccion|mapa|ubic|heladeria|tienda|est[áa]n/,
  disponibilidad: /disponib|stock|unidad|suficiente|maxim|quedan?|agotad/,
  presupuesto: /dolar|alcanz|gastar|dinero|barat|econom|presupuest|menos/,
  pago: /pag|tarjet|cobr|rechaz|aproba/,
  seguimiento: /pedido|retiro|recog|retirar|codigo|prepar|estado|listo|orden/,
  sellos: /sello|punto|premio|canj|fidel|decim|regalo/,
  telefono: /telefono|llam[ae]r|whats|celular/,
  otra: /diferente|distint|opcion|alternativa|otr[ao]|ver mas|nada|gusta/,
  precio: /prec|valor|cuest|sale|salen|total|vale|pagar|cuanto estan/,
  detalle: /contien|lleva|trae|ingredien|hech/,
};

let modelo;
export function clasificar(frase) {
  modelo ??= entrenar();
  return modelo(frase);
}
