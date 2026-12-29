'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readDpi, readAlpha, writeDpi, review, refuse, phone, shopFrom, shopLink } = require('../js/arte.js');

const bytes = (...parts) => Uint8Array.from(parts.flat()).buffer;
const u32 = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (s) => [...s].map((c) => c.charCodeAt(0));
const png = (chunks) => bytes([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10], u32(13), ascii('IHDR'), new Array(17).fill(0), ...chunks);
const full = { empty: false, opaque: false, soft: 0, box: [0, 0, 1, 1] };
const titles = (result) => result.answers.map(({ level, title }) => `${level}: ${title}`);

test('lê o DPI do PNG e do JPEG', () => {
  const phys = (x, unit) => [u32(9), ascii('pHYs'), u32(x), u32(x), [unit], u32(0)].flat();
  assert.equal(Math.round(readDpi(png([phys(11811, 1)]))), 300);
  assert.equal(readDpi(png([phys(11811, 0)])), 0);
  assert.equal(readDpi(png([[u32(0), ascii('IDAT'), u32(0)].flat(), phys(11811, 1)])), 0);
  const jfif = (unit, density) => bytes([0xff, 0xd8, 0xff, 0xe0, 0, 16], ascii('JFIF'), [0, 1, 1, unit, 0, density, 0, density, 0, 0], new Array(20).fill(0));
  assert.equal(readDpi(jfif(1, 150)), 150);
  assert.equal(Math.round(readDpi(jfif(2, 118))), 300);
  assert.equal(readDpi(jfif(0, 1)), 0);
  for (const junk of [bytes(), bytes([0xff]), bytes([0xff, 0xd8, 0xff, 0xe0, 0, 0]), bytes(new Array(64).fill(0xff))]) assert.equal(readDpi(junk), 0);
});

test('mede a área com desenho e as partes meio transparentes', () => {
  const alpha = new Uint8Array(100);
  for (let y = 2; y < 7; y++) for (let x = 1; x < 9; x++) alpha[y * 10 + x] = x === 1 ? 120 : 255;
  assert.deepEqual(readAlpha(alpha, 10, 10), { empty: false, opaque: false, soft: 0.05, box: [0.1, 0.2, 0.9, 0.7] });
  assert.equal(readAlpha(new Uint8Array(9), 3, 3).empty, true);
  assert.deepEqual(readAlpha(new Uint8Array(9).fill(255), 3, 3), { empty: false, opaque: true, soft: 0, box: [0, 0, 1, 1] });
});

test('responde o que dá para fazer com a arte', () => {
  const good = review({ width: 3543, height: 1772, dpi: 300, alpha: full });
  assert.equal(good.width.toFixed(1), '30.0');
  assert.deepEqual(titles(good), ['ok: Resolução boa: 300 dpi', 'ok: Tem fundo transparente']);
  const wide = review({ width: 1000, height: 500, dpi: 300, alpha: { ...full, opaque: true } }, 28);
  assert.deepEqual(titles(wide), ['erro: Resolução baixa: 91 dpi', 'erro: A arte não tem fundo transparente']);
  assert.match(wide.answers[0].text, /Use até 16,9 cm/);
  const loose = review({ width: 1181, height: 1181, dpi: 0, alpha: { empty: false, opaque: false, soft: 0.2, box: [0, 0.25, 1, 0.75] } });
  assert.deepEqual(titles(loose), ['aviso: O arquivo não diz o tamanho', 'ok: Resolução boa: 300 dpi', 'ok: Tem fundo transparente', 'aviso: Tem sobra vazia em volta', 'aviso: Tem partes meio transparentes']);
  assert.match(loose.answers[3].text, /10,0 × 5,0 cm/);
  assert.deepEqual(titles(review({ width: 9, height: 9, dpi: 300, alpha: { empty: true, box: null } })), ['erro: A arte está vazia']);
});

test('explica por que um arquivo não abre', () => {
  for (const [name, says] of [['logo.PDF', /PDF não entra direto/], ['arte.cdr', /CDR/], ['a.tiff', /lê TIFF/], ['IMG_1.HEIC', /HEIC/], ['nota.docx', /Escolha uma imagem/], ['', /Escolha/]]) assert.match(refuse(name, ''), says);
  for (const name of ['a.png', 'B.JPG', 'c.jpeg', 'd.webp']) assert.equal(refuse(name, ''), '');
  assert.equal(refuse('colada', 'image/png'), '');
});

test('grava no PNG recortado o DPI que ele mesmo lê', () => {
  const file = new Uint8Array(png([[u32(0), ascii('IDAT'), u32(0)].flat()]));
  for (const dpi of [72, 150, 300, 599.5]) {
    const out = writeDpi(file, dpi);
    assert.equal(out.length, file.length + 21);
    assert.ok(Math.abs(readDpi(out.buffer) - dpi) < 0.02);
  }
  assert.deepEqual([...writeDpi(file, 300).subarray(50, 54)], [0x78, 0xa5, 0x3f, 0x76]);
});

test('o link da loja leva nome, WhatsApp, preço e filme, e recusa o que não serve', () => {
  const link = shopLink('https://exemplo.test/conferir-arte.html', { name: ' Estampa & Cia ', zap: '(11) 91234-5678', price: '60,00', roll: '58' });
  assert.equal(new URL(link).search, '');              // nada da loja vai ao servidor
  assert.deepEqual(shopFrom(new URL(link).hash.slice(1)), { name: 'Estampa & Cia', zap: '5511912345678', price: '60,00', roll: '58' });
  assert.equal(phone('011 91234 5678'), '5511912345678');
  assert.equal(phone('+351 912 345 678'), '351912345678');
  for (const bad of ['', '123', 'abc', '1'.repeat(16)]) assert.equal(phone(bad), '');
  assert.equal(shopFrom('?loja=X'), null);
  assert.equal(shopFrom('?zap=11912345678'), null);
  const odd = shopFrom(`?loja=${encodeURIComponent(`<b>${'x'.repeat(80)}`)}&zap=11912345678&preco=-1&filme=9999`);
  assert.equal(odd.name.length, 40);
  assert.deepEqual([odd.price, odd.roll], ['', '']);
  assert.equal(shopFrom(`?loja=${encodeURIComponent('A\u202eB\n C')}&zap=11912345678`).name, 'AB C');
});

test('o pedido mínimo da loja vai no link e volta igual', () => {
  const link = shopLink('https://exemplo.test/a.html', { name: 'Loja', zap: '11912345678', price: '60', roll: '', least: '25,00' });
  assert.equal(shopFrom(new URL(link).hash.slice(1)).least, '25,00');
  assert.equal(shopFrom('loja=X&zap=11912345678&minimo=abc').least, undefined);
});
