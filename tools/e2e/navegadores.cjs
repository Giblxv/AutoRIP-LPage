#!/usr/bin/env node
/*
 * A página nos outros navegadores: o do iPhone (WebKit) e o Firefox.
 *
 *   node tools/e2e/navegadores.cjs [webkit] [firefox] [chromium]
 *
 * Os clientes abrem o link do WhatsApp no celular que têm. A bateria completa roda no Chromium;
 * aqui vai o caminho de cada ferramenta, do começo ao fim, em celular e computador.
 */
'use strict';
const path = require('path');
const zlib = require('zlib');
const { spawn } = require('child_process');

const root = path.resolve(__dirname, '..', '..');
const playwright = (() => {
  for (const place of [process.env.PLAYWRIGHT_PATH, 'playwright', '/opt/node-tools/node_modules/playwright'].filter(Boolean)) {
    try { return require(place); } catch { /* próximo */ }
  }
  throw new Error('Playwright não encontrado. Rode: npm i --no-save playwright@1');
})();
const engines = process.argv.slice(2).length ? process.argv.slice(2) : ['webkit', 'firefox'];
const PORT = 4700 + Math.floor(Math.random() * 200), base = `http://127.0.0.1:${PORT}/`;
const PAGES = ['', 'guia.html', 'conferir-arte.html', 'exportar-arte.html', 'quanto-cobrar.html', 'privacidade.html', 'termos.html', 'reembolso.html'];

/** PNG de verdade, com 300 dpi: um retângulo vermelho sobre fundo branco ou transparente. */
function png(width, height, background) {
  const chunk = (kind, data) => {
    const body = Buffer.concat([Buffer.from(kind), data]), size = Buffer.alloc(4), sum = Buffer.alloc(4);
    size.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body));
    return Buffer.concat([size, body, sum]);
  };
  const crc = (data) => {
    let value = ~0;
    for (const byte of data) { value ^= byte; for (let bit = 0; bit < 8; bit += 1) value = (value >>> 1) ^ (0xedb88320 & -(value & 1)); }
    return ~value >>> 0;
  };
  const head = Buffer.alloc(13), density = Buffer.alloc(9), rows = [];
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([8, 6, 0, 0, 0], 8);
  density.writeUInt32BE(11811, 0); density.writeUInt32BE(11811, 4); density[8] = 1;
  for (let y = 0; y < height; y += 1) {
    const row = Buffer.alloc(1 + width * 4);
    for (let x = 0; x < width; x += 1) row.set(x > 40 && x < width - 40 && y > 40 && y < height - 40 ? [220, 30, 60, 255] : background, 1 + x * 4);
    rows.push(row);
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('pHYs', density), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}
const file = (name, background) => ({ name, mimeType: 'image/png', buffer: png(1181, 591, background) });

async function visit(browser, phone) {
  const wrong = [], errors = [];
  const check = (name, ok, seen) => { if (!ok) wrong.push(`${name}: ${String(seen).slice(0, 200)}`); };
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, ...(phone ? { hasTouch: true } : {}) });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (error) => errors.push(String(error)));
  // Nada sai para a internet no teste: a versão mostrada é a que já está na página.
  await page.route((url) => url.hostname !== '127.0.0.1', (route) => route.abort());
  const text = (selector) => page.textContent(selector);
  for (const name of PAGES) {
    await page.goto(base + name);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(`${name || 'index.html'} passa da tela`, extra <= 0, extra);
  }
  await page.goto(base);
  if (phone) { await page.click('.menu-toggle'); check('menu', await page.getAttribute('.menu-toggle', 'aria-expanded') === 'true', 'fechado'); await page.click('.menu-toggle'); }
  await page.fill('#film-copies', '20');
  await page.waitForFunction(() => /^20 cópias gastam/.test(document.querySelector('#filme').textContent.match(/20 cópias gastam/)?.[0] || ''));

  await page.goto(`${base}quanto-cobrar.html`);
  await page.fill('#custo-filme', '8,00');
  await page.fill('#custo-tinta-ml', '12');
  await page.fill('#custo-tinta-litro', '200');
  check('preço do metro', /^Cobre R\$\s\d+,\d\d por metro/.test(await text('#custo-resposta')), await text('#custo-resposta'));

  await page.goto(`${base}conferir-arte.html`);
  await page.fill('#loja-campo-nome', 'Estamparia São João');
  await page.fill('#loja-campo-zap', '(11) 98765-4321');
  await page.fill('#loja-campo-preco', '60');
  await page.click('#loja-montar button[type=submit]');
  await page.waitForSelector('#loja-cartaz canvas');
  const link = new URL(await page.getAttribute('#loja-link', 'href'));
  await page.goto('about:blank');
  await page.goto(base + 'conferir-arte.html' + link.hash);
  check('nome da loja', await text('#loja-nome') === 'Estamparia São João', await text('#loja-nome'));
  await page.setInputFiles('#arte-arquivo', [file('logo transparente.png', [0, 0, 0, 0]), file('fundo branco.png', [255, 255, 255, 255])]);
  await page.waitForFunction(() => /^2 artes/.test(document.querySelector('#arte-estado').textContent));
  await page.fill('#pedido-nome', 'Ana');
  const order = new URL(await page.getAttribute('#pedido-enviar', 'href')), message = order.searchParams.get('text');
  check('número da loja', order.pathname === '/5511987654321', order.pathname);
  check('pedido', /Cliente: Ana/.test(message) && /logo transparente\.png/.test(message) && /fundo branco\.png/.test(message), message);
  await page.click("#arte-varias button:has-text('fundo branco.png')");
  await page.waitForSelector('#arte-fundo-caixa:not([hidden])');
  check('medida', /^10,0 × 5,0 cm/.test(await text('#arte-medida')), await text('#arte-medida'));
  await page.click('#arte-fundo-tirar');
  await page.waitForSelector('#arte-fundo-baixar:not([hidden])');
  const drawn = await page.evaluate(() => { const canvas = document.querySelector('#arte-desenho'); return canvas.getContext('2d').getImageData(2, 2, 1, 1).data[3]; });
  check('fundo tirado', drawn === 0, drawn);
  await context.close();
  return [...wrong, ...errors.map((error) => `erro na página: ${error}`)];
}

(async () => {
  const server = spawn(process.execPath, ['server.js'], { cwd: root, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  let failed = false;
  try {
    for (let tries = 0; tries < 50; tries += 1) { try { await fetch(base); break; } catch { await new Promise((done) => setTimeout(done, 100)); } }
    for (const name of engines) {
      const browser = await playwright[name].launch(name === 'chromium' && process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, args: ['--no-sandbox'] } : {});
      for (const phone of [true, false]) {
        const wrong = await visit(browser, phone).catch((error) => [error.message]);
        failed ||= wrong.length > 0;
        console.log(`${wrong.length ? 'FALHOU' : 'ok'}  ${name} ${browser.version()} ${phone ? 'celular' : 'computador'}${wrong.map((line) => `\n    ${line}`).join('')}`);
      }
      await browser.close();
    }
  } finally { server.kill(); }
  process.exit(failed ? 1 : 0);
})();
