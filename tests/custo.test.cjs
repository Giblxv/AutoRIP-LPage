'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { price } = require('../js/custo.js');

test('preço do metro com material, trabalho, perda e margem', () => {
  const result = price({ film: 8, inkMl: 12, inkLiter: 200, powderG: 20, powderKg: 60, hour: 30, speed: 5, other: 1, waste: 5, margin: 50 });
  assert.equal(result.parts.ink.toFixed(2), '2.40');
  assert.equal(result.parts.powder.toFixed(2), '1.20');
  assert.equal(result.parts.work.toFixed(2), '6.00');
  assert.equal(result.cost.toFixed(2), '19.58');
  assert.equal(result.price.toFixed(2), '39.16');
  assert.equal((result.profit / result.price).toFixed(2), '0.50');
  assert.equal(Object.values(result.parts).reduce((a, b) => a + b).toFixed(6), result.cost.toFixed(6));
});

test('sem velocidade o trabalho fica fora, e valores impossíveis não viram preço', () => {
  assert.equal(price({ film: 10, hour: 30 }).cost, 10);
  assert.equal(price({ film: 10, margin: 100 }), null);
  assert.equal(price({ film: -1 }), null);
  assert.equal(price({ film: NaN }), null);
});
