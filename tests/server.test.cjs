const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { server, safePath } = require('../server.js');

function request(port, method, url) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: url }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => { body += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('servidor local: página, 404, HEAD, método recusado e caminho fora da pasta', async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  try {
    const home = await request(port, 'GET', '/');
    assert.equal(home.status, 200);
    assert.match(home.headers['content-type'], /text\/html/);
    assert.match(home.body, /<h1/);

    const missing = await request(port, 'GET', '/nao-existe');
    assert.equal(missing.status, 404);
    assert.match(missing.body, /<html/);

    const head = await request(port, 'HEAD', '/styles.css');
    assert.equal(head.status, 200);
    assert.equal(head.body, '');
    assert.ok(Number(head.headers['content-length']) > 0);

    const post = await request(port, 'POST', '/');
    assert.equal(post.status, 405);
    assert.equal(post.headers.allow, 'GET, HEAD');
  } finally {
    await new Promise((r) => server.close(r));
  }
  assert.equal(safePath('/../../etc/passwd'), null);
  assert.equal(safePath('/%E0%A4%A'), null);
});
