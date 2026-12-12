import test from "node:test";
import assert from "node:assert/strict";
import { crearConsultas } from "../prototipo/consultas-nela.js";
import { money, norm } from "../catalogo/shared.js";

const paleta = { id: "paletas", title: "Helados de palo", price: 125 };
const desayuno = { id: "desayuno", title: "Desayuno", price: 475 };
const tropical = { id: "copa-tropical", title: "Copa Tropical", price: 383, regularPrice: 425 };
const datos = {
  products: [paleta, desayuno, tropical],
  scoopPrices: { cono: 150, sabor: 120, chocolate: 40 },
  scoopOptions: { chocolate: { title: "Salsa de chocolate" } },
  flavors: ["Chocolate", "Vainilla", "Rompasa", "Fresa"].map((title) => ({ title, active: 1 })),
  pickupEnabled: true,
};
const nuevo = (api, cambios = {}) => crearConsultas({ ...datos, ...cambios }, { api, money, norm });

test("Nela usa el precio final activo y multiplica las unidades sin volver a cobrar IVA", async () => {
  const consultar = nuevo();
  const primera = await consultar("¿Cuánto pago por tres paletas?");
  assert.match(primera.texto, /3 × Helados de palo.*\$3,75.*IVA incluido/);
  assert.deepEqual(primera.agregar, { id: "paletas", qty: 3 });
  assert.equal(primera.productos[0].importe, "$1,25");
  assert.match((await consultar("Dame el valor de dos desayunos")).texto, /\$9,50/);
  const oferta = await consultar("Quisiera dos copas tropicales, ¿cuánto me sale?");
  assert.match(oferta.texto, /\$7,66/);
  assert.deepEqual(oferta.agregar, { id: "copa-tropical", qty: 2 });
  const actual = nuevo(null, { products: [{ ...paleta, price: 172 }] });
  assert.match((await actual("Cuánto cuestan 3 helados de palo")).texto, /\$5,16/);
});
test("El seguimiento modifica unidades solo si hay una referencia única y reiniciar borra el contexto", async () => {
  const consultar = nuevo();
  assert.equal(await consultar("¿Y si llevo tres?"), null);
  assert.match((await consultar("¿Y si llevo tres?", [desayuno])).texto, /\$14,25/);
  assert.match((await consultar("¿Y dos?")).texto, /\$9,50/);
  assert.equal(await consultar("Hola"), null);
  assert.equal(await consultar("¿Y dos?"), null);
  assert.equal((await consultar("¿Y dos?", [paleta, desayuno])).agregar, undefined);
});
test("Nela suma varias líneas y evita completar un pedido que solo reconoce en parte", async () => {
  const consultar = nuevo();
  const mixto = await consultar("¿Cuánto cuestan dos desayunos y 3 paletas?");
  assert.match(mixto.texto, /2 × Desayuno.*3 × Helados de palo.*\$13,25/);
  assert.equal(mixto.agregar, undefined);
  for (const q of ["dos paletas y un café", "café y dos paletas", "3 copas y dos paletas", "dos paletas o tres desayunos"]) {
    const r = await consultar(q);
    assert.equal(r?.agregar, undefined);
    assert.doesNotMatch(r?.texto || "", /\$/);
  }
});
test("Los precios de conos y vasitos distinguen unidades, bolas y salsa", async () => {
  const consultar = nuevo();
  for (const [q, importe] of [
    ["¿Cuánto sale un cono de tres bolas con salsa de chocolate?", "$4,30"],
    ["¿Cuánto cuestan dos conos de tres bolas sin salsa?", "$7,80"],
    ["¿Cuánto vale un vasito de 2 bolas?", "$2,40"],
    ["¿Cuánto cuesta un vasito con salsa?", "$1,60"],
  ]) {
    const r = await consultar(q);
    assert.ok(r.texto.includes(importe), q);
    assert.equal(r.agregar, undefined);
    assert.equal(r.enlaces[0][1], "/catalogo#crear-helado");
  }
  const cambio = nuevo(null, { scoopPrices: { cono: 175, sabor: 130, chocolate: 32 } });
  assert.match((await cambio("Un cono de tres bolas con salsa")).texto, /\$4,67/);
  assert.match((await consultar("Un vasito de 4 bolas")).texto, /una a tres/);
});
test("Una consulta de cono reemplaza la paleta anterior y pide sabores antes de revisar existencias", async () => {
  const enviadas = [];
  const consultar = nuevo(async (_, { lines }) => {
    enviadas.push(lines);
    return { ok: true };
  });
  await consultar("Quiero tres paletas");
  await consultar("¿Cuánto cuesta un cono de tres bolas con salsa?");
  assert.match((await consultar("¿Y dos?", [paleta])).texto, /\$8,60/);
  assert.match((await consultar("¿Hay stock?", [paleta])).texto, /sabor de cada bola/);
  assert.equal(enviadas.length, 0);
  await consultar("¿Cuánto sale un cono de vainilla?");
  await consultar("¿Hay stock?", [paleta]);
  assert.deepEqual(enviadas, [[{ creation: { base: "cono", sabores: ["Vainilla"], salsa: false }, price: 150, qty: 1 }]]);
});
test("La disponibilidad envía solo líneas válidas a la operación de lectura, sin texto del usuario", async () => {
  const peticiones = [];
  const consultar = nuevo(async (...args) => {
    peticiones.push(args);
    return { ok: true, limits: [14] };
  });
  const r = await consultar("¿Les quedan ocho paletas? Mi nombre es Irene.");
  assert.match(r.texto, /Disponible.*\$10,00.*14/);
  assert.deepEqual(r.agregar, { id: "paletas", qty: 8 });
  await consultar("¿Y si llevo tres?");
  await consultar("¿Cuánto por veintiún desayunos?");
  await consultar("¿Hay stock?");
  await consultar("¿Hay 2 conos de tres bolas de Rompasa, chocolate y Rompasa con salsa de chocolate?");
  assert.deepEqual(peticiones, [
    ["availability", { lines: [{ id: "paletas", price: 125, qty: 8 }] }],
    ["availability", { lines: [{ id: "paletas", price: 125, qty: 3 }] }],
    ["availability", { lines: [{ id: "desayuno", price: 475, qty: 21 }] }],
    ["availability", { lines: [{
      creation: { base: "cono", sabores: ["Rompasa", "Chocolate", "Rompasa"], salsa: true },
      price: 430, qty: 2,
    }] }],
  ]);
});
test("Una consulta ambigua, cantidad inválida o restricción alimentaria no hace pedidos ni consultas", async () => {
  let peticiones = 0;
  const consultar = nuevo(() => { peticiones++; });
  for (const q of [
    "¿Puedo pedir 8 conos de tres bolas para retirar?", "¿Hay 20 conos?", "¿Tienen un vasito de pistacho?",
    "Quiero 2 conos con salsa", "Cuánto vale un cono con salsa de fresa", "¿Cuánto cuesta un cono de pistacho?",
  ]) {
    const r = await consultar(q);
    assert.equal(r.enlaces[0][1], "/catalogo#crear-helado");
    assert.equal(r.agregar, undefined);
  }
  for (const q of ["¿Hay 100 paletas?", "Quiero 0 desayunos", "¿Hay 1,5 desayunos?", "Agrega -2 paletas"]) {
    assert.equal((await consultar(q))?.agregar, undefined);
  }
  for (const q of [
    "No quiero las copas", "Nada de paletas", "¿Qué me alcanza con tres dólares y medio?",
    "Recomiéndame un desayuno", "¿Hay algo aparte de las paletas?", "Quiero un vaso de agua",
    "¿Con 10 qué desayunos me alcanza?", "¿Qué desayunos tienen?", "¿Hay desayunos por 3 USD?",
    "¿Tienen paletas sin leche?", "¿Sabores de paletas?", "¿Qué es la tarjeta B?",
    "¿Hay paletas si tengo alergia?", "Quiero desayunos por menos de $5", "¿Cómo va mi pedido?",
  ]) assert.equal(await consultar(q), null, q);
  assert.equal(peticiones, 0);
});
test("No se ofrece añadir un producto agotado, desactualizado, fuera de línea o desactivado", async () => {
  for (const api of [
    async () => ({ ok: false, limits: [0], message: "Se agotaron las paletas." }),
    async () => { throw new Error("Error técnico privado"); },
    async () => { throw Object.assign(new Error("Cambio"), { status: 409 }); },
  ]) {
    const r = await nuevo(api)("¿Les quedan ocho paletas?");
    assert.equal(r.agregar, undefined);
    assert.doesNotMatch(r.texto, /Disponible|Error técnico privado/);
  }
  const consultar = nuevo(null, { products: [{ ...paleta, active: 0 }, { ...desayuno, public: false }] });
  assert.equal(await consultar("¿Hay dos paletas?"), null);
  assert.equal(await consultar("2 desayunos"), null);
});
test("Se reconocen los productos que incluyen «de sabores» manteniendo las consultas generales del asesor", async () => {
  const consultar = nuevo(null, { products: [{ id: "granizado", title: "Granizado de sabores", price: 275 }] });
  assert.match((await consultar("¿Cuánto cuestan dos granizados de sabores?")).texto, /\$5,50/);
  assert.equal(await consultar("¿Qué sabores tienen los granizados de sabores?"), null);
});
test("Nela utiliza el topping de la carta y omite los extras desactivados sin perder la base", async () => {
  const peticiones = [];
  const consultar = nuevo(async (_, lines) => { peticiones.push(lines); return { ok: true }; }, {
    scoopOptions: { chocolate: { title: "Salsa de caramelo" } },
  });
  const r = await consultar("¿Cuánto cuesta un cono de fresa con salsa?");
  assert.match(r.texto, /con salsa de caramelo.*\$1,90/);
  assert.doesNotMatch(r.texto, /chocolate/i);
  const conNombre = await consultar("¿Hay un cono de vainilla con salsa de caramelo?");
  assert.match(conNombre.texto, /Disponible.*caramelo.*\$1,90/);
  assert.deepEqual(peticiones, [
    { lines: [{ creation: { base: "cono", sabores: ["Vainilla"], salsa: true }, price: 190, qty: 1 }] },
  ]);
  assert.doesNotMatch((await consultar("¿Cuánto sale un cono con salsa de chocolate?")).texto, /\$/);
  const sinExtra = nuevo(null, { scoopPrices: { cono: 150, sabor: 120 } });
  assert.match((await sinExtra("¿Cuánto vale un cono de tres bolas sin salsa?")).texto, /\$3,90/);
  assert.match((await sinExtra("¿Cuánto vale un vasito con salsa?")).texto, /no está disponible/);
  const sinCono = nuevo(null, { scoopPrices: { sabor: 120 } });
  assert.match((await sinCono("¿Cuánto vale un cono?")).texto, /Puedes elegir vasito/);
  assert.match((await sinCono("¿Cuánto vale un vasito?")).texto, /\$1,20/);
  const sinBolasExtra = nuevo(null, { scoopPrices: { cono: 150 } });
  assert.match((await sinBolasExtra("¿Cuánto vale un cono?")).texto, /\$1,50/);
  assert.match((await sinBolasExtra("¿Cuánto vale un cono de dos bolas?")).texto, /una bola/);
  const mismoNombre = nuevo(null, { scoopOptions: { chocolate: { title: "Fresa" } } });
  assert.match((await mismoNombre("¿Cuánto vale un cono de fresa?")).texto, /1 bola por \$1,50/);
  assert.match((await mismoNombre("¿Cuánto vale un cono de fresa con salsa de fresa?")).texto, /1 bola con fresa por \$1,90/);
});
test("El importe del creador suma ajustes por sabor y distingue precios mínimos de precios exactos", async () => {
  const consultar = nuevo(null, { flavors: [
    { title: "Fresa", adjustment: 25, active: 1 },
    { title: "Chocolate", adjustment: 0, active: 1 },
  ] });
  assert.match((await consultar("¿Cuánto cuesta un cono de dos bolas con salsa?")).texto, /desde \$3,10/);
  assert.match((await consultar("¿Cuánto cuestan dos conos de fresa con salsa?")).texto, /por \$4,30/);
  assert.match((await consultar("¿Cuánto cuesta un vasito de fresa y fresa?")).texto, /por \$2,90/);
  assert.match((await consultar("¿Cuánto cuesta un vasito de fresa y chocolate?")).texto, /por \$2,65/);
});
