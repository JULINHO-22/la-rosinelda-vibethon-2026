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
