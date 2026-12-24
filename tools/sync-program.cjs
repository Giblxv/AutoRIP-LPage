#!/usr/bin/env node
/*
 * Sincroniza a landing page com o programa AutoRIP.
 *
 *   node tools/sync-program.cjs --repo ../Autorip   # usa uma cópia local do repositório
 *   node tools/sync-program.cjs                     # baixa o README publicado no GitHub
 *
 * Grava data/program.json e reescreve no index.html os trechos marcados com
 * <!-- @program:nome --> … <!-- @end -->, para a página estática já sair atualizada.
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const program = require('../js/program.js');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const repoArg = args.includes('--repo') ? args[args.indexOf('--repo') + 1] : null;
const CHANGES_ON_PAGE = 6;

async function readSource() {
  if (repoArg) {
    const repo = path.resolve(repoArg);
    const readme = fs.readFileSync(path.join(repo, 'README.md'), 'utf8');
    let commitDate = null;
    try {
      commitDate = execFileSync('git', ['-C', repo, 'log', '-1', '--format=%cI'], { encoding: 'utf8' }).trim() || null;
    } catch { /* sem git: segue sem data */ }
    let initVersion = null;
    try {
      const init = fs.readFileSync(path.join(repo, 'autorip', '__init__.py'), 'utf8');
      initVersion = (init.match(/__version__\s*=\s*["']([\d.]+)["']/) || [])[1] || null;
    } catch { /* opcional */ }
    return { readme, commitDate, initVersion };
  }
  const response = await fetch(program.README_URL, { headers: { 'User-Agent': 'autorip-landing-sync' } });
  if (!response.ok) throw new Error(`README indisponível (${response.status})`);
  return { readme: await response.text(), commitDate: null, initVersion: null };
}

/* Dados estruturados das dúvidas (FAQPage), sempre iguais às perguntas da página. */
function withFaqData(html) {
  const section = html.match(/<section class="faq"[\s\S]*?<\/section>/);
  if (!section) return html;
  const text = (fragment) => fragment.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
  const questions = [...section[0].matchAll(/<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/g)]
    .map(([, question, answer]) => ({ '@type': 'Question', name: text(question), acceptedAnswer: { '@type': 'Answer', text: text(answer) } }));
  if (!questions.length) return html;
  const json = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: questions }, null, 2)
    .replace(/</g, '\\u003c').replace(/\n/g, '\n  ');
  const block = `<script type="application/ld+json" id="faq-dados">\n  ${json}\n  </script>`;
  return /<script type="application\/ld\+json" id="faq-dados">[\s\S]*?<\/script>/.test(html)
    ? html.replace(/<script type="application\/ld\+json" id="faq-dados">[\s\S]*?<\/script>/, block)
    : html.replace('</head>', `  ${block}\n</head>`);
}

function replaceBlock(html, name, content) {
  const re = new RegExp(`(<!-- @program:${name} -->)[\\s\\S]*?(<!-- @end -->)`, 'g');
  if (!re.test(html)) throw new Error(`Marcador @program:${name} não encontrado no index.html`);
  return html.replace(re, `$1${content}$2`);
}

(async () => {
  const { readme, commitDate, initVersion } = await readSource();
  const parsed = program.parseReadme(readme);
  const version = initVersion || parsed.version;
  if (!version || !parsed.changes.length) throw new Error('Não consegui ler a versão e as novidades do README.');

  const dataFile = path.join(root, 'data', 'program.json');
  const previous = fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : {};
  const data = {
    repository: program.REPO,
    version,
    updatedAt: commitDate || previous.updatedAt || new Date().toISOString(),
    changes: parsed.changes,
  };
  const json = `${JSON.stringify(data, null, 2)}\n`;
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  if (fs.readFileSync(dataFile, { encoding: 'utf8', flag: 'a+' }) !== json) fs.writeFileSync(dataFile, json);

  const date = new Date(data.updatedAt);
  const dateText = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
  const indexFile = path.join(root, 'index.html');
  let html = fs.readFileSync(indexFile, 'utf8');
  html = replaceBlock(html, 'version', program.escapeHtml(version));
  html = replaceBlock(html, 'date', program.escapeHtml(dateText));
  if (!Number.isNaN(date.getTime())) html = html.replace(/(<time data-program="date" datetime=")[^"]*/, `$1${date.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })}`);
  html = replaceBlock(html, 'changes', `\n${program.renderChanges(parsed.changes, CHANGES_ON_PAGE)}\n`);
  html = html.replace(/("softwareVersion"\s*:\s*")[^"]*(")/, `$1${version}$2`);
  if (!Number.isNaN(date.getTime())) html = html.replace(/("dateModified"\s*:\s*")[^"]*(")/, `$1${date.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })}$2`);
  html = withFaqData(html);
  fs.writeFileSync(indexFile, html);

  // Data da última mudança no sitemap, para os buscadores saberem que a página mudou.
  const sitemapFile = path.join(root, 'sitemap.xml');
  if (!Number.isNaN(date.getTime()) && fs.existsSync(sitemapFile)) {
    const day = date.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const sitemap = fs.readFileSync(sitemapFile, 'utf8');
    const next = /<lastmod>/.test(sitemap)
      ? sitemap.replace(/<lastmod>[^<]*<\/lastmod>/, `<lastmod>${day}</lastmod>`)
      : sitemap.replace(/(<loc>[^<]*<\/loc>)/, `$1\n    <lastmod>${day}</lastmod>`);
    if (next !== sitemap) fs.writeFileSync(sitemapFile, next);
  }
  console.log(`AutoRIP ${version}: ${parsed.changes.length} novidades lidas, página atualizada.`);
})().catch((error) => { console.error(error.message); process.exit(1); });
