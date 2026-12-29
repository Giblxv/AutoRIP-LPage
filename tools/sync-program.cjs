#!/usr/bin/env node
/*
 * Sincroniza a landing page com o programa AutoRIP.
 *
 *   node tools/sync-program.cjs                     # lê a última versão lançada no GitHub
 *   node tools/sync-program.cjs --repo ../Autorip   # usa uma cópia local, que precisa estar numa versão lançada
 *   node tools/sync-program.cjs --release ultima.json   # resposta de releases/latest já salva (sem usar a API)
 *
 * A página só anuncia versão lançada. Uma cópia local mais nova que o último lançamento é
 * recusada, porque ninguém consegue instalar o que ela descreve.
 *
 * Grava data/program.json e reescreve no index.html os trechos marcados com
 * <!-- @program:nome --> … <!-- @end -->, para a página estática já sair atualizada.
 */
const fs = require('node:fs');
const path = require('node:path');
const program = require('../js/program.js');
const { adapt } = require('./recursos.cjs');

const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const repoArg = args.includes('--repo') ? args[args.indexOf('--repo') + 1] : null;
const releaseArg = args.includes('--release') ? args[args.indexOf('--release') + 1] : null;
const CHANGES_ON_PAGE = 6;

async function github(url, kind) {
  const headers = { 'User-Agent': 'autorip-landing-sync' };
  const ask = (extra) => fetch(url, { headers: { ...headers, ...extra }, signal: AbortSignal.timeout(20000) });
  const token = url.startsWith('https://api.github.com/') && process.env.GITHUB_TOKEN;
  let response = await ask(token ? { Authorization: `Bearer ${token}` } : {});
  if (response.status === 401 && token) response = await ask(); // chave vencida: a lista de versões é pública
  if (!response.ok) throw new Error(`GitHub respondeu ${response.status} em ${new URL(url).pathname}`);
  return response[kind]();
}

async function latestRelease() {
  const source = releaseArg ? JSON.parse(fs.readFileSync(path.resolve(releaseArg), 'utf8')) : await github(program.RELEASE_URL, 'json');
  if (program.WITHDRAWN.has(String(source?.tag_name || '').replace(/^v/, ''))) {
    console.log(`O último lançamento no GitHub (${source.tag_name}) foi retirado: a página continua com a versão que já mostra.`);
    process.exit(0);
  }
  const release = program.parseRelease(source);
  if (!release) throw new Error('O último lançamento do AutoRIP no GitHub não tem versão e data válidas.');
  return release;
}

async function readSource() {
  const release = await latestRelease();
  if (repoArg) {
    const repo = path.resolve(repoArg);
    const readme = fs.readFileSync(path.join(repo, 'README.md'), 'utf8');
    let initVersion = null;
    try {
      const init = fs.readFileSync(path.join(repo, 'autorip', '__init__.py'), 'utf8');
      initVersion = (init.match(/__version__\s*=\s*["']([\d.]+)["']/) || [])[1] || null;
    } catch { /* opcional */ }
    const read = async (file) => (fs.existsSync(path.join(repo, file)) ? fs.readFileSync(path.join(repo, file), 'utf8') : null);
    return { release, readme, read, localVersion: initVersion || program.parseReadme(readme).version };
  }
  const read = async (file) => {
    const response = await fetch(program.readmeUrl(release.tag).replace(/README\.md$/, file), { signal: AbortSignal.timeout(20000) });
    if (response.status === 404) return null;               // esta versão ainda não tem o recurso
    if (!response.ok) throw new Error(`GitHub respondeu ${response.status} em ${file}`);
    return response.text();
  };
  return { release, readme: await github(program.readmeUrl(release.tag), 'text'), read, localVersion: null };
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
  const { release, readme, read, localVersion } = await readSource();
  const { version } = release;
  if (localVersion && localVersion !== version) throw new Error(`A cópia do programa está na ${localVersion}, mas a última versão lançada é a ${version}. A página ficou como estava.`);
  const parsed = program.parseReadme(readme);
  parsed.changes = parsed.changes.filter((change) => program.compareVersions(change.version, version) <= 0);
  if (!parsed.changes.length) throw new Error('Não consegui ler as novidades do README.');

  const indexFile = path.join(root, 'index.html'), guideFile = path.join(root, 'guia.html');
  // Antes de gravar qualquer coisa: se faltar internet, a página fica inteira como estava.
  const pages = await adapt({ 'index.html': fs.readFileSync(indexFile, 'utf8'), 'guia.html': fs.readFileSync(guideFile, 'utf8') }, read);

  const dataFile = path.join(root, 'data', 'program.json');
  const data = {
    repository: program.REPO,
    version,
    updatedAt: release.date,
    changes: parsed.changes,
  };
  const json = `${JSON.stringify(data, null, 2)}\n`;
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  if (fs.readFileSync(dataFile, { encoding: 'utf8', flag: 'a+' }) !== json) fs.writeFileSync(dataFile, json);

  const dateText = program.longDate(data.updatedAt);
  const day = program.isoDay(data.updatedAt);
  let html = pages['index.html'];
  html = replaceBlock(html, 'version', program.escapeHtml(version));
  html = replaceBlock(html, 'date', program.escapeHtml(dateText));
  html = html.replace(/(<time data-program="date" datetime=")[^"]*/, `$1${day}`);
  html = replaceBlock(html, 'changes', `\n${program.renderChanges(parsed.changes, CHANGES_ON_PAGE)}\n`);
  html = html.replace(/("softwareVersion"\s*:\s*")[^"]*(")/, `$1${version}$2`);
  html = html.replace(/("dateModified"\s*:\s*")[^"]*(")/, `$1${day}$2`);
  html = withFaqData(html);
  fs.writeFileSync(indexFile, html);
  fs.writeFileSync(guideFile, pages['guia.html']);

  // Data da última mudança no sitemap, para os buscadores saberem que a página mudou.
  const sitemapFile = path.join(root, 'sitemap.xml');
  if (fs.existsSync(sitemapFile)) {
    const sitemap = fs.readFileSync(sitemapFile, 'utf8');
    const next = /<lastmod>/.test(sitemap)
      ? sitemap.replace(/<lastmod>[^<]*<\/lastmod>/, `<lastmod>${day}</lastmod>`)
      : sitemap.replace(/(<loc>[^<]*<\/loc>)/, `$1\n    <lastmod>${day}</lastmod>`);
    if (next !== sitemap) fs.writeFileSync(sitemapFile, next);
  }
  console.log(`AutoRIP ${version}: ${parsed.changes.length} novidades lidas, página atualizada.`);
})().catch((error) => { console.error(error.message); process.exit(1); });
