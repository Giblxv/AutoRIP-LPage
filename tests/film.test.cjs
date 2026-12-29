'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { GAP, number, plan, pack } = require('../js/film.js');

test('números como a pessoa digita', () => {
  for (const [text, value] of [['12,5', 12.5], [' 12.5 cm', 12.5], ['R$ 9,90', 9.9], ['58', 58]]) assert.equal(number(text), value);
  for (const text of ['', 'abc', '-3', '1,2,3', '1e9', undefined, null, 'Infinity']) assert.ok(Number.isNaN(number(text)), String(text));
});

test('cópias cabem na largura e não se sobrepõem', () => {
  for (let i = 0; i < 4000; i += 1) {
    const film = 20 + (i * 7) % 45, width = 1 + (i * 13) % 60 / 1.7, height = 1 + (i * 29) % 80 / 1.3, copies = 1 + (i * 31) % 90;
    const result = plan({ film, width, height, copies });
    if (!result) { assert.ok(Math.min(width, height) + 2 * GAP > film - 1e-6); continue; }
    assert.ok(result.across * result.width + (result.across - 1) * GAP + 2 * GAP <= film + 1e-6, 'passou da largura');
    assert.equal(result.rows, Math.ceil(copies / result.across));
    assert.ok(result.cm >= width * height * copies / film - 1e-6, 'menos filme do que a área da arte');
  }
});

test('escolhe a posição que gasta menos e não gira à toa', () => {
  assert.equal(plan({ film: 58, width: 40, height: 10, copies: 5 }).rotated, true);
  assert.equal(plan({ film: 58, width: 10, height: 10, copies: 5 }).rotated, false);
  assert.equal(plan({ film: 58, width: 58, height: 70 }), null);
});

test('entrada impossível não vira conta', () => {
  for (const bad of [{ film: 0 }, { width: NaN }, { height: -1 }, { copies: 2.5 }, { copies: 0 }, { film: Infinity }]) {
    assert.equal(plan({ film: 58, width: 10, height: 10, copies: 1, ...bad }), null);
  }
});

test('custo pelo metro de filme', () => {
  const result = plan({ film: 58, width: 28, height: 35, copies: 10, price: 12.5 });
  assert.ok(Math.abs(result.cm - 176.2) < 1e-9 && Math.abs(result.cost - 22.025) < 1e-9);
  assert.ok(Math.abs(result.each - 2.2025) < 1e-9);
  assert.equal(plan({ film: 58, width: 28, height: 35, copies: 10 }).cost, 0);
});

test('encaixa um pedido misto sem sobrepor, sem sair do filme e sem gastar mais que fileiras separadas', () => {
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let n = 0; n < 60; n++) {
    const film = [30, 40, 58, 60][n % 4], items = Array.from({ length: 1 + Math.floor(random() * 8) }, () => ({ width: 2 + random() * 25, height: 2 + random() * 40, copies: Math.floor(random() * 9) }));
    const result = pack({ film, items }), total = items.reduce((sum, item) => sum + item.copies, 0);
    if (!total) { assert.equal(result, null); continue; }
    assert.equal(result.spots.length, total);
    const separate = items.filter((item) => item.copies).reduce((sum, item) => sum + plan({ film, ...item }).cm - GAP, GAP);
    assert.ok(result.cm <= separate + 1e-6);
    result.spots.forEach((a, i) => {
      assert.ok(a.x >= GAP - 1e-6 && a.x + a.width <= film - GAP + 1e-6 && a.y >= GAP - 1e-6 && a.y + a.height <= result.cm - GAP + 1e-6);
      for (const b of result.spots.slice(i + 1)) assert.ok(a.x + a.width + GAP <= b.x + 1e-6 || b.x + b.width + GAP <= a.x + 1e-6 || a.y + a.height + GAP <= b.y + 1e-6 || b.y + b.height + GAP <= a.y + 1e-6);
    });
  }
  assert.equal(pack({ film: 30, items: [{ width: 40, height: 40, copies: 1 }] }).tooWide, 0);
  assert.equal(pack({ film: 30, items: [{ width: 1, height: 1, copies: 501 }] }).tooMany, true);
  assert.equal(pack({ film: 58, items: [{ width: 10, height: 10, copies: 1.5 }] }), null);
});
