import test from "node:test";
import assert from "node:assert/strict";
import { desglosar } from "../catalogo/importes.js";

test("el IVA sale del precio final y se redondea una sola vez por venta", () => {
  assert.deepEqual(desglosar(450, 15), { base: 391, iva: 59, total: 450 });
  assert.deepEqual(desglosar(450 * 2, 15), { base: 783, iva: 117, total: 900 });
  assert.deepEqual(desglosar(450 * 2 - 25, 15), { base: 761, iva: 114, total: 875 });
});

test("el desglose conserva hasta el último centavo al cambiar la tasa", () => {
  assert.deepEqual(desglosar(450, 0), { base: 450, iva: 0, total: 450 });
  assert.deepEqual(desglosar(500, 12), { base: 446, iva: 54, total: 500 });
  for (const total of [0, 1, 25, 125, 450, 999, 100000 * 99 * 60]) {
    for (let vat = 0; vat <= 100; vat++) {
      const t = desglosar(total, vat);
      assert.equal(t.total, total);
      assert.equal(t.base + t.iva, total);
      assert.ok(Number.isSafeInteger(t.iva) && t.iva >= 0 && t.iva <= total);
    }
  }
});
