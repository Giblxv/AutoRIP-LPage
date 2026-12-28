const fs = require('fs');
const path = require('path');

/* Copia a página para dist/. A raiz já é publicável; o build só separa o que vai ao ar. */
const root = __dirname;
const dist = path.join(root, 'dist');
const pages = fs.readdirSync(root).filter((name) => name.endsWith('.html'));
const entries = [...pages, 'styles.css', 'script.js', 'robots.txt', 'sitemap.xml', 'manifest.webmanifest', 'manus-routes.json', 'js', 'images', 'fonts', 'data'];

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
for (const entry of entries) {
  const from = path.join(root, entry);
  if (!fs.existsSync(from)) throw new Error(`Arquivo ausente: ${entry}`);
  // capturas.json só serve ao GitHub Actions (saber de que versão são as capturas); não vai ao ar.
  fs.cpSync(from, path.join(dist, entry), { recursive: true, filter: (src) => !src.endsWith('capturas.json') });
}
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log(`Static build ready: ${path.relative(root, dist)}`);
