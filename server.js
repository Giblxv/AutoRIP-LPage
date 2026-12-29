const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, fs.existsSync(path.join(__dirname, 'dist')) ? 'dist' : '.');
const port = Number(process.env.PORT || 3000);
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };

function safePath(urlPath) {
  let pathname;
  try {
    pathname = decodeURIComponent((urlPath || '/').split('?')[0]);
  } catch {
    return null;
  }
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const rootPath = path.resolve(root);
  const candidate = path.resolve(rootPath, relative);
  const fromRoot = path.relative(rootPath, candidate);
  return path.isAbsolute(fromRoot) || fromRoot === '..' || fromRoot.startsWith(`..${path.sep}`) ? null : candidate;
}

const notFound = path.join(root, '404.html');

function send(req, res, status, file, type) {
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) return res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    res.writeHead(status, { 'Content-Type': type || mime[path.extname(file)] || 'application/octet-stream', 'Content-Length': stat.size, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    // HEAD responde só os cabeçalhos.
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  // Site estático: só leitura.
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405, { Allow: 'GET, HEAD' }).end('Method not allowed');
  const file = safePath(req.url);
  if (!file) return res.writeHead(400).end('Bad request');
  fs.stat(file, (error, stat) => {
    // Endereço que não existe: a mesma página 404 do GitHub Pages, com status 404.
    if (error || !stat.isFile()) return send(req, res, 404, notFound, mime['.html']);
    send(req, res, 200, file);
  });
});

if (require.main === module) server.listen(port, '0.0.0.0', () => console.log(`AutoRIP landing page listening on ${port}`));
module.exports = { server, safePath };
