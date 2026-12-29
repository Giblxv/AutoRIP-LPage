#!/usr/bin/env node
/*
 * Checagem rápida do código, sem dependências:
 *  - todo arquivo .js/.cjs passa no `node --check` (sem erro de sintaxe);
 *  - os scripts do navegador usam 'use strict';
 *  - toda variável CSS usada sem valor reserva está definida;
 *  - o WhatsApp escrito nas páginas e no CSS é o mesmo de js/config.js;
 *  - nenhum arquivo de texto tem espaço sobrando no fim da linha ou tabulação.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const skip = new Set(['node_modules', '.git', 'dist', '_autorip']);
const problems = [];

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (skip.has(name)) continue;
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out); else out.push(full);
  }
  return out;
}
const files = walk(root);
const rel = (f) => path.relative(root, f);

for (const f of files.filter((f) => /\.c?js$/.test(f))) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); }
  catch (e) { problems.push(`${rel(f)}: erro de sintaxe\n${String(e.stderr).trim()}`); }
}

for (const f of ['script.js', 'js/motion.js', 'js/scene3d.js', 'js/program.js', 'js/arte.js']) {
  if (!fs.readFileSync(path.join(root, f), 'utf8').includes("'use strict'")) problems.push(`${f}: falta 'use strict'`);
}

const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const scripts = ['script.js', ...fs.readdirSync(path.join(root, 'js')).map((f) => 'js/' + f)].map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
const defined = new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
for (const [, v] of css.matchAll(/var\((--[\w-]+)\s*\)/g)) {
  if (!defined.has(v) && !scripts.includes(`'${v}'`)) problems.push(`styles.css: ${v} é usada sem valor reserva e não está definida`);
}

const site = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/config.js'), 'utf8'), { window: site });
const number = site.AUTORIP_SITE.whatsapp;
const shown = number.replace(/^55(\d{2})(\d{5})(\d{4})$/, '$1 $2-$3');
for (const f of files.filter((f) => /\.(html|css)$/.test(f))) {
  fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    for (const [, n] of line.matchAll(/wa\.me\/(\d+)/g)) if (n !== number) problems.push(`${rel(f)}:${i + 1}: link do WhatsApp com ${n}, mas js/config.js tem ${number}`);
    for (const [n] of line.matchAll(/\b\d{2} \d{5}-\d{4}\b/g)) if (n !== shown) problems.push(`${rel(f)}:${i + 1}: telefone ${n}, mas js/config.js tem ${shown}`);
  });
}

for (const f of files.filter((f) => /\.(html|css|js|cjs|json|md|yml|xml|txt|webmanifest)$/.test(f))) {
  fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (/\t/.test(line)) problems.push(`${rel(f)}:${i + 1}: tabulação`);
    else if (/[ ]+$/.test(line) && !f.endsWith('.md')) problems.push(`${rel(f)}:${i + 1}: espaço no fim da linha`);
  });
}

if (problems.length) {
  console.error([...new Set(problems)].join('\n'));
  console.error(`\n${problems.length} problema(s).`);
  process.exit(1);
}
console.log('lint: tudo certo.');
