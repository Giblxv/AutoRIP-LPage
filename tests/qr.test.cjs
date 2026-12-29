'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { make } = require('../js/qr.js');

// Matrizes conferidas ponto a ponto com outro gerador (126 textos, 26 versões) antes de fixar aqui.
test('o QR continua idêntico ao conferido', () => {
  const known = {
    AutoRIP: [21, 'dbce1c7937e5753e'],
    'https://giblxv.github.io/AutoRIP-LPage/conferir-arte.html?loja=Jo%C3%A3o+Estampas&zap=5511999999999&preco=60%2C00': [45, '37f382725bd52864'],
    ['x'.repeat(600)]: [93, 'c662ea2d68481092'],
  };
  for (const [text, [size, digest]] of Object.entries(known)) {
    const rows = make(text, 3).map((row) => row.map((dark) => (dark ? 1 : 0)).join(''));
    assert.equal(rows.length, size);
    assert.equal(createHash('sha256').update(rows.join('\n')).digest('hex').slice(0, 16), digest);
  }
});

test('texto grande demais não vira um QR errado', () => {
  assert.equal(make('x'.repeat(2400)), null);
  assert.equal(make('x'.repeat(2331)).length, 177);
});
