'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { background, remove } = require('../js/fundo.js');

/** Círculo vermelho suavizado, com um furo da cor do fundo no meio. */
function art(size, bg) {
  const data = new Uint8ClampedArray(size * size * 4), c = size / 2;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot(x + 0.5 - c, y + 0.5 - c), a = Math.min(1, Math.max(0, size * 0.35 + 0.5 - d)) * Math.min(1, Math.max(0, d - size * 0.12 + 0.5));
    [220, 30, 60].forEach((v, k) => { data[(y * size + x) * 4 + k] = v * a + bg[k] * (1 - a); });
    data[(y * size + x) * 4 + 3] = 255;
  }
  return data;
}
const at = (data, size, x, y) => [...data.subarray((y * size + x) * 4, (y * size + x) * 4 + 4)];

test('tira o fundo ligado à borda, limpa a mistura e deixa o furo só quando não pedem', () => {
  for (const bg of [[255, 255, 255], [0, 150, 80], [0, 0, 0]]) for (const inside of [false, true]) {
    const size = 200, data = art(size, bg);
    assert.deepEqual(background(data, size, size), bg);
    assert.equal(remove(data, size, size, inside), true);
    assert.deepEqual(at(data, size, 0, 0), [0, 0, 0, 0]);
    assert.equal(at(data, size, 100, 100)[3], inside ? 0 : 255);
    assert.deepEqual(at(data, size, 100, 60), [220, 30, 60, 255]);
    for (let i = 0; i < size * size; i++) if (data[i * 4 + 3] > 60 && Math.hypot(i % size - 99.5, Math.floor(i / size) - 99.5) > 60) assert.ok(Math.abs(data[i * 4 + 1] - 30) < 12, `borda com cor do fundo: ${at(data, size, i % size, Math.floor(i / size))}`);
  }
});

test('recusa fundo com desenho, fundo transparente e arte lisa', () => {
  const noise = new Uint8ClampedArray(60 * 60 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7919) % 256));
  assert.equal(remove(noise, 60, 60), false);
  assert.equal(remove(new Uint8ClampedArray(60 * 60 * 4), 60, 60), false);
  const flat = new Uint8ClampedArray(60 * 60 * 4).fill(255);
  assert.equal(remove(flat, 60, 60), false);
  assert.ok(flat.every((v) => v === 255));
});
