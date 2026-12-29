// Testes do sincronizador (tools/sync-program.cjs) numa cópia da página. Rodar: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const README = (version) => `# AutoRIP ${version}\n\n## Histórico recente\n\n- **9.9.9:** Ainda não lançada: segredo.\n- **${version}:** Novidade da versão: detalhe.\n- **0.1.0:** Primeira.\n`;

function run(release, version) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sync-'));
  for (const name of ['index.html', 'guia.html', 'sitemap.xml', 'js', 'data', 'tools', 'images/capturas.json']) fs.cpSync(path.join(root, name), path.join(dir, name), { recursive: true });
  const program = path.join(dir, 'programa');
  fs.mkdirSync(program);
  fs.writeFileSync(path.join(program, 'README.md'), README(version));
  fs.writeFileSync(path.join(dir, 'ultima.json'), JSON.stringify(release));
  const before = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const result = spawnSync(process.execPath, [path.join(dir, 'tools/sync-program.cjs'), '--release', path.join(dir, 'ultima.json'), '--repo', program], { encoding: 'utf8' });
  const after = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  fs.rmSync(dir, { recursive: true, force: true });
  return { status: result.status, message: result.stderr, before, after };
}
const release = { tag_name: 'v1.2.3', published_at: '2026-12-30T12:00:00Z' };

test('a página recebe a versão, o dia do lançamento e só as novidades já lançadas', () => {
  const { status, message, after } = run(release, '1.2.3');
  assert.equal(status, 0, message);
  assert.match(after, /@program:version -->1\.2\.3</);
  assert.match(after, /datetime="2026-12-30"><!-- @program:date -->30 de dezembro de 2026</);
  assert.match(after, /"softwareVersion": "1\.2\.3"/);
  assert.match(after, /Novidade da versão\.<\/p>/);
  assert.doesNotMatch(after, /9\.9\.9|segredo/);
});

test('programa numa versão ainda não lançada não muda a página', () => {
  const { status, message, before, after } = run(release, '1.2.4');
  assert.equal(status, 1);
  assert.match(message, /1\.2\.4.*última versão lançada é a 1\.2\.3/);
  assert.equal(after, before);
});

test('resposta inválida do GitHub não muda a página', () => {
  const { status, before, after } = run({ message: 'API rate limit exceeded' }, '1.2.3');
  assert.equal(status, 1);
  assert.equal(after, before);
});

test('as capturas são de uma versão que já foi lançada', () => {
  const read = (file) => JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', file), 'utf8'));
  const { compareVersions } = require('../js/program.js');
  const shot = read('images/capturas.json').version, released = read('data/program.json').version;
  assert.ok(compareVersions(shot, released) <= 0, `capturas da ${shot}, mas a página anuncia a ${released}`);
});
