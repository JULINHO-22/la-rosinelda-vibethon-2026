import test from "node:test";
import assert from "node:assert/strict";
import { crearAsesor } from "../prototipo/asesor.js";
import { money, norm } from "../catalogo/shared.js";

const products = [
  {
    id: "amor",
    title: "Copa Amor",
    price: 475,
    category: "Copas",
    description: "Frutillas con helado y salsa de chocolate.",
  },
  { id: "mix", title: "Copa Mix", price: 350, category: "Copas", description: "Helado y frutilla." },
  {
    id: "frozen",
    title: "Frozen de sabores",
    price: 350,
    category: "Bebidas",
    description: "Crema con chocolate.",
  },
  {
    id: "cafe",
    title: "Mocaccino",
    price: 300,
    category: "Cafetería",
    description: "Café, chocolate y leche.",
  },
];
const contact = {
  address: "Calle de prueba",
  city: "Ibarra",
  email: "local@example.org",
  directionsUrl: "https://example.org/mapa",
};
const promos = [{ title: "Para dos", description: "Comparte esta copa.", product: "amor" }];
const flavors = ["Chocolate", "Chicle", "Fresa", "Rompasa", "Vainilla"].map((title) => ({
  title,
  active: 1,
}));
const iniciar = (datos = {}) =>
  crearAsesor({ products, contact, promos, flavors, vat: 15, ...datos }, { money, norm });

const ampliada = [
  ...products,
  { id: "paletas", title: "Helados de palo", price: 175, category: "Helados", description: "Por unidad." },
  { id: "desayuno", title: "Desayuno", price: 515, category: "Cafetería", description: "Pan y huevos." },
];

test("Nela entiende el rechazo de las copas y muestra alternativas distintas entre turnos", () => {
  for (const frase of [
    "No quiero las copas",
    "No me gustan las copas",
    "Mejor algo que no sea una copa",
    "Todo menos copas",
    "Algo sin copas",
  ]) {
    const pedir = iniciar({ products: ampliada, pickupEnabled: true });
    const primera = pedir(frase);
    const segunda = pedir("Dime qué más opciones");
    const ids = [...primera.productos, ...segunda.productos].map((x) => x.producto.id);
    assert.deepEqual(ids, ["frozen", "cafe", "paletas", "desayuno"], frase);
    assert.equal(pedir("¿Qué más puedo pedir?").productos.length, 0);
    assert.equal(pedir("¿Hay promociones?").productos.length, 0);
    assert.equal(pedir("Ahora quiero una copa").productos[0].producto.id, "amor");
  }
});
test("Las exclusiones se aplican a productos, sabores y a las opciones con presupuesto", () => {
  const pedir = iniciar({ products: ampliada });
  const idea = pedir("No quiero la Copa Amor, prefiero otra copa");
  assert.deepEqual(idea.productos.map((x) => x.producto.id), ["mix"]);
  const ideas = pedir("No quiero copas ni chocolate, hasta $4");
  assert.deepEqual(ideas.productos.map((x) => x.producto.id), ["paletas"]);
  assert.equal(pedir("Otra opción").productos.length, 0);
  pedir("Todas las opciones");
  assert.equal(pedir("Quiero algo con chocolate").productos[0].producto.id, "amor");
  assert.equal(pedir("Algo sin leche").productos.length, 0);
  assert.equal(pedir("No quiero copas").productos[0].producto.id, "frozen");
  assert.equal(pedir("Dime qué más opciones").productos[0].producto.id, "cafe");
  assert.equal(pedir("No quiero las copas me gustan las paletas").productos[0].producto.id, "paletas");
});
test("Los precios del cono, vasito y salsa se consultan en los datos del creador", () => {
  const scoopPrices = { cono: 185, sabor: 130, chocolate: 25 };
  const pedir = crearAsesor(
    { products, contact, promos, flavors, scoopPrices },
    { money, norm, hayTaller: () => true },
  );
  assert.match(pedir("¿Cuánto cuesta el cono?").texto, /\$1,85.*\$1,30.*\$0,25.*IVA incluido/);
  assert.doesNotMatch(iniciar()("¿Cuánto cuesta el cono?").texto, /\$/);
});
test("Nela distingue sabores de paletas y del creador, sin inventar disponibilidad", () => {
  const pedir = crearAsesor({ products: ampliada, contact, promos, flavors }, { money, norm, hayTaller: () => true });
  assert.equal(pedir("¿Qué precio tiene la paleta?").productos[0].importe, "$1,75");
  for (const q of ["¿Qué sabores hay?", "¿Hay paletas de fresa?", "¿Qué sabores de helados de palo hay?"]) {
    const r = pedir(q);
    assert.match(r.texto, /no especifica los sabores/);
    assert.doesNotMatch(r.texto, /Fresa|Chicle|Rompasa/i);
    assert.equal(r.productos[0].producto.id, "paletas");
  }
  assert.match(pedir("¿Qué sabores tienen para el cono?").texto, /Fresa/);
  assert.equal(pedir("Quiero un vasito").productos.length, 0);
  assert.equal(iniciar()("Paletas").productos.length, 0);
});
test("Las sugerencias del creador solo ofrecen bases y extras activos con el nombre vigente", () => {
  const opciones = { chocolate: { title: "Salsa de caramelo" } };
  const pedir = iniciar({ scoopPrices: { sabor: 123, chocolate: 26 }, scoopOptions: opciones });
  assert.match(pedir("¿Qué sabores tienen?").texto, /tu vasito.*Fresa/);
  assert.match(pedir("¿Cuánto vale el topping?").texto, /Salsa de caramelo.*\$0,26/);
  assert.match(pedir("¿Qué sabores tienen para el cono?").texto, /base no está disponible.*vasito/);
  const soloCono = iniciar({ scoopPrices: { cono: 148 }, scoopOptions: opciones });
  assert.match(soloCono("¿Cuánto vale el topping?").texto, /no hay extras disponibles/);
  assert.match(soloCono("¿Qué sabores tienen?").texto, /tu cono puedes elegir/);
  const cerrado = iniciar({ scoopPrices: {}, scoopOptions: {} });
  assert.match(cerrado("¿Qué sabores tienen?").texto, /no está disponible/);
});
test("El desayuno usa la ficha y el precio actual de la carta, con acceso a la categoría", () => {
  const pedir = iniciar({ products: ampliada });
  for (const q of ["Desayunos", "¿Qué hay para desayunar?", "Precio del desayuno"]) {
    const r = pedir(q);
    assert.match(r.texto, /Pan y huevos.*\$5,15.*IVA incluido/);
    assert.equal(r.productos[0].producto.id, "desayuno");
    assert.equal(r.enlaces[0][1], "/catalogo?categoria=Cafeter%C3%ADa");
  }
  assert.equal(pedir("Otras opciones de cafetería").productos[0].producto.id, "cafe");
  assert.equal(pedir("¿Hay promoción de desayuno?").productos.length, 0);
  assert.equal(iniciar()("Desayunos").productos.length, 0);
});
test("La consulta de estado responde con instrucciones sin inventar un estado del pedido", () => {
  const pedir = iniciar({ pickupEnabled: true });
  const r = pedir("¿Qué hace actualizar estado?");
  assert.match(r.texto, /«Mis pedidos».*«Consultar estado».*Solo el equipo/);
  assert.equal(r.enlaces[0][1], "#favoritos");
});

test("El asesor respeta el presupuesto final y recuerda el sabor al pedir otra opción", () => {
  const pedir = iniciar();
  const idea = pedir("Algo de chocolate por menos de $4");
  assert.equal(idea.productos[0].producto.id, "frozen");
  assert.equal(idea.productos[0].importe, "$3,50");
  assert.match(pedir("¿Cuánto cuesta?").texto, /\$3,50.*IVA incluido/);
  assert.equal(pedir("¿Algo más barato?").productos[0].producto.id, "cafe");
  assert.match(pedir("¿Qué lleva?").texto, /Café, chocolate/);
  assert.equal(pedir("Una copa hasta 3,50").productos[0].producto.id, "mix");
  assert.equal(pedir("Una copa por menos de 3,50").productos.length, 0);
});
test("Las recomendaciones y promociones respetan los productos visibles y el IVA vigente", () => {
  const pedir = iniciar({ products: products.slice(1), vat: 0 });
  assert.equal(pedir("quiero algo con fresas").productos[0].importe, "$3,50");
  assert.equal(pedir("¿hay promociones?").productos.length, 0);
  assert.equal(iniciar()("¿Algo para compartir?").productos[0].producto.id, "amor");
  assert.match(iniciar()("¿Qué contiene la Copa Amor?").texto, /salsa de chocolate/);
});
test("Nela usa los cinco sabores del creador y solo ofrece un enlace si está disponible", () => {
  const pedir = crearAsesor({ products, contact, promos, flavors }, { money, norm, hayTaller: () => true });
  for (const pregunta of [
    "¿Qué sabores tienen?",
    "¿Hay helado de chicle?",
    "Vainilla",
    "¿Tienen ron pasas?",
    "¿Hay Rompasa?",
  ]) {
    const r = pedir(pregunta);
    assert.match(r.texto, /Chocolate, Chicle, Fresa, Rompasa y Vainilla/);
    assert.equal(r.enlaces[0][1], "/catalogo#crear-helado");
  }
  assert.equal(iniciar()("¿Qué sabores tienen?").enlaces[0][1], "/catalogo");
  assert.match(pedir("Un cono de pistacho").texto, /No veo ese sabor/);
});
test("Nela muestra altas y respeta sabores desactivados y cartas vacías", () => {
  const pedir = iniciar({
    flavors: [
      { title: "Pistacho", active: 1 },
      { title: "Chicle", active: 0 },
    ],
  });
  assert.match(pedir("¿Hay pistacho?").texto, /Pistacho/);
  assert.doesNotMatch(pedir("¿Qué sabores tienen?").texto, /Chicle/);
  assert.match(iniciar({ flavors: [] })("¿Qué sabores tienen?").texto, /No hay sabores/);
});
test("El chat expresa el precio promocional de demostración sin sumar el IVA por segunda vez", () => {
  const pedir = iniciar({
    products: [{ ...products[0], regularPrice: 475, price: 380, percent: 20 }],
    promos: [{ ...promos[0], percent: 20 }],
  });
  const promo = pedir("¿Tienen promociones?");
  assert.match(promo.texto, /demostración.*20 %.*\$4,75.*\$3,80.*IVA incluido/);
  assert.equal(promo.productos[0].importe, "$3,80");
  assert.match(pedir("¿Cuánto cuesta?").texto, /\$3,80.*IVA incluido.*20 %/);
});
test("Nela explica los retiros solo en la demostración activa y no promete repartos", () => {
  const pedir = iniciar({ pickupEnabled: true });
  assert.deepEqual(pedir("¿Cómo puedo pedir para retirar?").enlaces[0], ["Abrir mi pedido", "#favoritos"]);
  assert.match(pedir("Mis favoritos").texto, /«Mi pedido».*«Mis pedidos»/);
  assert.equal(pedir("Quiero pedir una Copa Amor").productos[0].producto.id, "amor");
  assert.match(pedir("¿Hacen envíos a domicilio?").texto, /consulta con el equipo/);
  assert.doesNotMatch(iniciar()("¿Puedo pagar en línea?").texto, /Pedir para retirar/);
});
test("Consultas del local y dudas que requieren confirmación", () => {
  const pedir = iniciar();
  const ubicacion = pedir("¿Dónde están ubicados?");
  assert.match(ubicacion.texto, /Calle de prueba/);
  assert.equal(ubicacion.enlaces[0][1], "/visitanos#mapa");
  for (const q of [
    "Quiero hablar con alguien",
    "¿Tienen WhatsApp?",
    "¿cuáles son sus horarios?",
    "Algo sin lactosa",
    "¿Tienen helados de pistacho?",
  ]) {
    const r = pedir(q);
    assert.equal(r.productos.length, 0);
    assert.deepEqual(r.enlaces, [[contact.email, "mailto:" + contact.email]]);
  }
  assert.match(pedir("¿Cuál es su teléfono?").texto, /No tengo un teléfono confirmado/);
  assert.match(pedir("¿Quién ganó el mundial?").texto, /No tengo ese dato/);
});

test("Nela admite el presupuesto en palabras y lo conserva al precisar el sabor", () => {
  const pedir = iniciar({ products: ampliada, pickupEnabled: true });
  for (const [frase, limite] of [
    ["Solo cuento con tres dólares y medio", 350],
    ["Me gustaría algo por menos de cinco", 499],
    ["No quiero gastar más de cuatro", 400],
    ["¿Qué postre me alcanza con $3?", 300],
    ["No tengo más de tres dólares con veinticinco", 325],
  ]) {
    const r = pedir(frase);
    assert.ok(r.texto.includes(money(limite)), frase);
    assert.ok(r.productos.length && r.productos.every((x) => x.producto.price <= limite), frase);
  }
  pedir("Solo tengo tres dólares");
  assert.deepEqual(pedir("¿Y de chocolate?").productos.map((x) => x.producto.id), ["cafe"]);
  assert.match(pedir("¿Y cuánto cuesta?").texto, /\$3,00.*IVA incluido/);
  pedir.recordar(pedir.contexto());
  assert.equal(pedir("Otra opción").productos.length, 0);
  assert.match(pedir("Hasta dos dólares").texto, /No encontré.*\$2,00/);
  pedir("Todas las opciones");
  pedir("Quiero algo de chocolate");
  assert.equal(pedir("Solo tengo tres dólares y medio").productos[0].producto.id, "frozen");
  assert.match(pedir("¿Cuál me alcanza?").texto, /Cuánto quieres gastar/);
  assert.match(pedir("3,50").texto, /\$3,50/);
  assert.doesNotMatch(pedir("Tengo un pedido").texto, /máximo de/);
});

test("Las negaciones distinguen grupos, combinaciones y alternativas", () => {
  const pedir = iniciar({ products: ampliada });
  const idea = pedir("No me gustan los helados con chocolate, recomiéndame una copa");
  assert.deepEqual(idea.productos.map((x) => x.producto.id), ["mix"]);
  pedir("Todas las opciones");
  const primera = pedir("No quiero copas y helados");
  const segunda = pedir("Ninguno de esos, ¿algo distinto?");
  assert.deepEqual([...primera.productos, ...segunda.productos].map((x) => x.producto.id), ["frozen", "cafe", "desayuno"]);
  assert.deepEqual(pedir("Dime qué más opciones").productos, []);
  pedir("Todas las opciones");
  pedir("No quiero chocolate");
  assert.match(pedir("Ahora sí quiero chocolate").texto, /Copa Amor/);
});

test("Nela reconoce erratas cercanas sin crear productos ni suponer qué sabor tiene la paleta", () => {
  const pedir = iniciar({ products: ampliada });
  assert.match(pedir("¿Tienen paletaz?").texto, /\$1,75/);
  assert.match(pedir("¿De qué sabor es?").texto, /no especifica los sabores/);
  assert.match(pedir("¿Y los sabores?").texto, /no especifica los sabores/);
  assert.match(pedir("Quiero chicle").texto, /cono o vasito.*Chicle/);
  for (const q of ["Quiero un desyuno", "Desayunoo", "¿Qué incluye el desayuon?"])
    assert.match(pedir(q).texto, /Pan y huevos.*\$5,15/);
  assert.equal(iniciar()("¿Tienen desyuno?").productos.length, 0);
});

test("Nela explica los pagos y sellos de prueba sin inventar un saldo ni un estado", () => {
  const pedir = iniciar({ pickupEnabled: true });
  for (const q of ["¿Qué es la tarjeta B?", "¿Por qué no pasó el pago?", "¿Puedo reintentar el pago?", "¿Me cobran?"]) {
    const r = pedir(q);
    assert.match(r.texto, /tarjeta A.*tarjeta B.*rechazo.*reintentar.*No hay cobros reales/);
    assert.equal(r.enlaces[0][1], "#favoritos");
    assert.equal(r.productos.length, 0);
  }
  for (const q of ["¿Cómo van mis sellos?", "¿Me toca un regalo por la décima?", "¿Ya puedo canjear mis puntos?"])
    assert.match(pedir(q).texto, /Mis sellos.*décima.*una bola/);
  for (const q of ["¿Ya prepararon lo que pedí?", "¿Dónde está mi código para recoger?", "¿Cómo actualizo el estado?"])
    assert.match(pedir(q).texto, /Mis pedidos.*Consultar estado/);
  assert.match(pedir("¿Cómo puedo pedir para retirar?").texto, /Pedir para retirar/);
  assert.doesNotMatch(iniciar()("¿Qué es la tarjeta B?").texto, /aprueba/);
});

test("Las consultas externas al asesor recuerdan solo fichas actuales y conservan los precios de la carta", () => {
  const pedir = iniciar({ products: ampliada });
  pedir.recordar([{ producto: { id: "frozen", price: 1 } }, { id: "inexistente" }]);
  assert.deepEqual(pedir.contexto(), [products[2]]);
  pedir.contexto().pop();
  assert.match(pedir("¿Y cuánto cuesta?").texto, /\$3,50/);
  assert.ok(pedir("Dime más opciones").productos.every((x) => x.producto.id !== "frozen"));
  pedir.recordar([products[0], products[1]]);
  const duda = pedir("¿Qué lleva?");
  assert.deepEqual(duda.sugerencias, ["Copa Amor", "Copa Mix"]);
  assert.deepEqual(duda.productos, []);
  assert.match(pedir("La segunda").texto, /Copa Mix/);
  assert.match(pedir("¿A cuánto están las copas?").texto, /\$3,50.*\$4,75/);
});

test("Nela distingue una presentación de una solicitud del teléfono del local", () => {
  const pedir = iniciar({ contact: { ...contact, phone: "+593990000000", phoneLabel: "099 000 0000" } });
  assert.match(pedir("Me llamo Esteban").texto, /No tengo ese dato/);
  for (const q of ["¿Cómo les llamo?", "¿A qué número llamo?", "¿Cómo llamo al local?"])
    assert.equal(pedir(q).enlaces[0]?.[1], "tel:+593990000000", q);
});

test("El asesor se abstiene ante temas desconocidos, stock impreciso y datos alimentarios sin confirmar", () => {
  const pedir = iniciar({ products: ampliada, pickupEnabled: true });
  for (const q of ["Me llamo Esteban", "cuánto mide el Everest", "¿Me venden autos?", "No acepto términos"])
    assert.match(pedir(q).texto, /No tengo ese dato/, q);
  for (const q of ["¿Tiene leche?", "¿No tienen leche?", "No puedo consumir leche", "¿Lleva huevo?"])
    assert.match(pedir(q).texto, /alérgenos/, q);
  assert.match(pedir("¿Alcanza el stock para veinte personas?").texto, /Qué producto y cuántas unidades/);
  assert.match(pedir("Estoy buscando algo rico").texto, /Prefieres/);
  assert.match(pedir("¿En qué calle queda Rosinelda?").texto, /Calle de prueba/);
});
