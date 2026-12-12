import test from "node:test";
import assert from "node:assert/strict";
import { clasificar } from "../prototipo/modelo-nela.js";

test("El clasificador local generaliza a frases distintas de los ejemplos de entrenamiento", () => {
  for (const [consulta, esperada] of [
    ["¿Cómo simulo un cobro?", "pago"],
    ["¿Dónde veo mi orden?", "seguimiento"],
    ["¿Con qué puedo canjear mi premio?", "sellos"],
    ["¿Me recomiendas un postre?", "sugerencia"],
    ["¿Hay stock para todos?", "disponibilidad"],
    ["¿Me pasas la dirección del local?", "ubicacion"],
    ["Quiero comprar con mi presupuesto", "presupuesto"],
    ["¿Tienen redes sociales?", "contacto"],
  ]) assert.equal(clasificar(consulta), esperada, consulta);
});

test("El clasificador no aprende de los mensajes y se abstiene si falta contexto", () => {
  for (let i = 0; i < 3; i++) {
    for (const q of ["", "1", "Mañana sale el sol", "¿Me vendes una entrada?", "¿Cuánto mide el Everest?", "¿Tiene leche?"])
      assert.equal(clasificar(q), undefined, q);
    assert.equal(clasificar("¿Cuántos sellos llevo?"), "sellos");
  }
});
