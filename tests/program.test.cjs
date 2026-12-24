// Testes do leitor do README do AutoRIP (js/program.js). Rodar: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const program = require('../js/program.js');

const README = `# AutoRIP 0.9.2

Texto de abertura.

## Histórico recente

- **0.9.2:** Fila mais rápida no celular. O resto fica no detalhe. [Notas](docs/releases/v0.9.2.md)
- **0.9.1:** Incorpora a evolução contínua do Manus (ciclos 11–191, PR #153): robustez do servidor e PRT validado.
- **0.9.10:** Versão de dois dígitos para testar a ordem.
- **0.9.0:** Link perigoso [clique](javascript:alert(1)) e <script>alert(1)</script> no texto.

## Outra seção

- **0.1.0:** Não deve entrar.
`;

test('lê a versão do título e as novidades só da seção certa', () => {
  const { version, changes } = program.parseReadme(README);
  assert.equal(version, '0.9.2');
  assert.deepEqual(changes.map((c) => c.version), ['0.9.10', '0.9.2', '0.9.1', '0.9.0']);
});

test('usa só a primeira frase e aponta o link de detalhes para o GitHub', () => {
  const change = program.parseReadme(README).changes.find((c) => c.version === '0.9.2');
  assert.equal(change.html, 'Fila mais rápida no celular.');
  assert.equal(change.notesUrl, 'https://github.com/Giblxv/Autorip/blob/main/docs/releases/v0.9.2.md');
});

test('tira referências internas de desenvolvimento do texto', () => {
  const change = program.parseReadme(README).changes.find((c) => c.version === '0.9.1');
  assert.equal(change.html, 'Robustez do servidor e PRT validado.');
});

test('não deixa passar HTML nem links que não sejam do GitHub', () => {
  const change = program.parseReadme(README).changes.find((c) => c.version === '0.9.0');
  assert.doesNotMatch(change.html, /<script|javascript:|<a /);
  assert.match(change.html, /&lt;script&gt;/);
});

test('compara versões número a número', () => {
  assert.equal(program.compareVersions('0.8.114', '0.8.99'), 1);
  assert.equal(program.compareVersions('0.8.9', '0.8.10'), -1);
  assert.equal(program.compareVersions('1.0', '1.0.0'), 0);
});

test('a lista renderizada respeita o limite e escapa a versão', () => {
  const html = program.renderChanges(program.parseReadme(README).changes, 2);
  assert.equal((html.match(/<li class="release"/g) || []).length, 2);
  assert.match(html, /<li class="release" id="v0-9-10">/);
  assert.match(html, /Detalhes da v0\.9\.10/);
});

test('README estranho não quebra a leitura', () => {
  for (const junk of ['', '<!doctype html><title>Erro</title>', '# Sem versão\n\nnada aqui', '\u0000\u0001']) {
    const parsed = program.parseReadme(junk);
    assert.ok(!parsed.version || typeof parsed.version === 'string');
    assert.ok(Array.isArray(parsed.changes));
  }
});
