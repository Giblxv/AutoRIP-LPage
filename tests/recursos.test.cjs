// As frases que dependem da versão lançada trocam sozinhas, e voltam se a versão for retirada.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { SWAPS, adapt } = require('../tools/recursos.cjs');

const root = path.resolve(__dirname, '..');
const load = () => Object.fromEntries(['index.html', 'guia.html'].map((name) => [name, fs.readFileSync(path.join(root, name), 'utf8')]));
const none = async () => null, all = async () => 'sale_minimum: float = 0.0';

test('cada frase tem um lugar só na página, e nenhuma se perde na ida e na volta', async () => {
  const old = await adapt(load(), none), again = structuredClone(old);
  for (const { page, before } of SWAPS) assert.equal(old[page].split(before).length, 2, before);
  const fresh = await adapt(again, all);
  for (const { page, after } of SWAPS) assert.equal(fresh[page].split(after).length, 2, after);
  assert.doesNotMatch(fresh['index.html'], /Não remove o fundo|até 100\speças|não manda nada para a impressora/);
  const twice = await adapt(structuredClone(fresh), all);
  assert.deepEqual(twice, fresh);
  assert.deepEqual(await adapt(twice, none), await adapt(load(), none));
});

test('recurso pela metade não vira promessa: o arquivo existe, mas sem o que a frase diz', async () => {
  const pages = await adapt(load(), async (file) => (file === 'autorip/config.py' ? 'offline_mode: bool = True' : null));
  assert.doesNotMatch(pages['index.html'], /Cliente e valor em cada trabalho/);
});

test('texto reescrito à mão fica como a pessoa escreveu, com aviso, e o resto troca', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const pages = load();
  pages['index.html'] = pages['index.html'].replace(SWAPS[0].before, '<li>Outra coisa</li>');
  const fresh = await adapt(pages, all);
  assert.match(fresh['index.html'], /<li>Outra coisa<\/li>/);
  assert.match(fresh['index.html'], /Cópia de segurança/);
  assert.equal(warn.mock.callCount(), 1);
});
