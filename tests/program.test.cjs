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

test('cada versão vira uma frase curta, sem a lista técnica depois dos dois-pontos', () => {
  const { changes } = program.parseReadme(`# AutoRIP 9.9.2

## Histórico recente

- **9.9.2:** Fila no controle: reordenar com a posição de cada trabalho, parar e liberar a fila inteira, segurar trabalhos novos.
- **9.9.1:** ${'palavra comprida '.repeat(30)}sem ponto final
- **9.9.0:** **Contas de operador** (login salvo): cada um com a sua.
- **0.8.112:** Texto técnico com \`smokes\` de navegador.
`);
  const short = Object.fromEntries(changes.map((c) => [c.version, c.short]));
  assert.equal(short['9.9.2'], 'Fila no controle.');
  assert.ok(short['9.9.1'].length <= 141 && short['9.9.1'].endsWith('…'));
  assert.equal(short['9.9.0'], 'Contas de operador (login salvo).');
  assert.equal(short['0.8.112'], 'Painel mais fácil de ler e de tocar no celular.');
  assert.match(program.renderChanges(changes, 1), /<p class="release-text">Fila no controle\.<\/p>/);
});

test('só aceita lançamento publicado do programa', () => {
  const good = { tag_name: 'v0.8.117', published_at: '2026-12-29T02:30:00Z', draft: false, prerelease: false };
  assert.deepEqual(program.parseRelease(good), { version: '0.8.117', tag: 'v0.8.117', date: good.published_at });

test('versão retirada não vira a versão da página nem novidade', () => {
  assert.equal(program.parseRelease({ tag_name: 'v0.8.116', published_at: '2026-12-28T14:19:25Z', draft: false, prerelease: false }), null);
  const readme = '# AutoRIP 0.8.117\n\n## Histórico recente\n\n- **0.8.117:** Corrige a anterior.\n- **0.8.116:** Contas.\n- **0.8.112:** Painel.\n';
  assert.deepEqual(program.parseReadme(readme).changes.map((change) => change.version), ['0.8.117', '0.8.112']);
});
  assert.equal(program.isoDay(good.published_at), '2026-12-28'); // dia em São Paulo, não em Londres
  assert.equal(program.longDate(good.published_at), '28 de dezembro de 2026');
  for (const bad of [null, 'x', {}, { ...good, draft: true }, { ...good, prerelease: true }, { ...good, tag_name: 'mobile-v0.2.2' },
    { ...good, tag_name: 'v1.0.0/../../x' }, { ...good, published_at: 'ontem' }]) assert.equal(program.parseRelease(bad), null);
});

test('README estranho não quebra a leitura', () => {
  for (const junk of ['', '<!doctype html><title>Erro</title>', '# Sem versão\n\nnada aqui', '\u0000\u0001']) {
    const parsed = program.parseReadme(junk);
    assert.ok(!parsed.version || typeof parsed.version === 'string');
    assert.ok(Array.isArray(parsed.changes));
  }
});

test('nenhum script usa o que derruba a página num iPhone antigo', () => {
  // Antes do iOS 16.4, uma expressão com "olhar para trás" impede o arquivo inteiro de carregar.
  const fs = require('node:fs'), path = require('node:path'), root = path.resolve(__dirname, '..');
  for (const name of ['script.js', ...fs.readdirSync(path.join(root, 'js')).map((file) => `js/${file}`)]) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, name), 'utf8'), /\(\?<[=!]/, name);
  }
});
