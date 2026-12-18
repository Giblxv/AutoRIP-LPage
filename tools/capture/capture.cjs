// Captura telas reais do painel do AutoRIP para a landing page.
// Uso: node tools/capture/capture.cjs <repo Giblxv/Autorip> [pasta de saída]
// Requer Python com as dependências do AutoRIP e Playwright com Chromium.
const { chromium } = require(process.env.AUTORIP_PLAYWRIGHT_MODULE || 'playwright');
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const fs = require('node:fs');
const path = require('node:path');

const repo = path.resolve(process.argv[2] || '');
const out = path.resolve(process.argv[3] || path.join(__dirname, '..', '..', 'images'));
if (!fs.existsSync(path.join(repo, 'autorip', 'server.py'))) {
  console.error('Informe o caminho do repositório Giblxv/Autorip.');
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });

(async () => {
  const child = spawn(process.env.AUTORIP_PYTHON || 'python', [path.join(__dirname, 'app.py'), repo]);
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d; });
  const lines = createInterface({ input: child.stdout });
  let browser;
  try {
    const ready = await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(stderr || 'O painel não respondeu.')), 30000);
      lines.once('line', (line) => { clearTimeout(t); resolve(JSON.parse(line)); });
    });
    browser = await chromium.launch({
      headless: true,
      ...(process.env.AUTORIP_CHROMIUM ? { executablePath: process.env.AUTORIP_CHROMIUM } : {}),
      args: ['--no-sandbox'],
    });

    const open = async (viewport, scale) => {
      const page = await browser.newPage({ viewport, deviceScaleFactor: scale, reducedMotion: 'reduce' });
      page.setDefaultTimeout(15000);
      await page.goto(ready.url);
      await page.waitForFunction(() => typeof sessionResolving === 'undefined' || !sessionResolving);
      await page.evaluate(async (captureToken) => {
        token = captureToken; // eslint-disable-line no-undef
        if (document.getElementById('dlg')?.open) document.getElementById('dlg').close();
        await Promise.all([poll(true), pollPrints(true), pollHotFiles(true)]);
      }, ready.token);
      await page.waitForFunction(() => document.querySelectorAll('#jobs .job').length >= 6);
      await page.waitForFunction(() => [...document.querySelectorAll('#jobs img')].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 8000 }).catch(() => {});
      await page.evaluate(() => { document.getElementById('intro')?.remove(); document.activeElement?.blur(); });
      await page.waitForTimeout(400);
      return page;
    };

    // Painel no computador.
    const desk = await open({ width: 1440, height: 900 }, 1);
    await desk.screenshot({ path: path.join(out, 'painel-desktop.png') });

    // Planejador de folha com o encaixe calculado (janela alta para caber a prévia).
    await desk.setViewportSize({ width: 1440, height: 1500 });
    await desk.locator('#openSheet').click();
    await desk.waitForFunction(() => document.querySelectorAll('#sheetSources tr').length >= 3);
    const rows = desk.locator('#sheetSources tr');
    const count = await rows.count();
    for (let i = 0; i < count; i += 1) {
      const row = rows.nth(i);
      await row.locator('input[type=checkbox]').check();
      await row.locator('input[type=number]').first().fill(String([4, 2, 3][i % 3]));
    }
    await desk.getByRole('button', { name: 'Calcular encaixe' }).click();
    await desk.waitForFunction(() => { const p = document.getElementById('sheetPreview'); return p && !p.hidden; });
    await desk.waitForTimeout(500);
    await desk.locator('#sheetDlg').evaluate((dialog) => { dialog.scrollTop = 0; });
    await desk.locator('#sheetDlg').screenshot({ path: path.join(out, 'planejador.png') });

    // Painel no celular.
    const phone = await open({ width: 390, height: 844 }, 2);
    await phone.evaluate(() => {
      const card = document.getElementById('jobs')?.closest('.card');
      if (card) window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - 12);
    });
    await phone.waitForTimeout(300);
    await phone.screenshot({ path: path.join(out, 'painel-celular.png') });

    const optimize = spawn(process.env.AUTORIP_PYTHON || 'python', [path.join(__dirname, 'optimize.py'), out], { stdio: 'inherit' });
    const code = await new Promise((resolve) => optimize.on('close', resolve));
    if (code !== 0) throw new Error('Falha ao otimizar as capturas.');
    fs.writeFileSync(path.join(out, 'capturas.json'), `${JSON.stringify({
      version: ready.version,
      capturedAt: new Date().toISOString(),
      files: ['painel-desktop.webp', 'planejador.webp', 'painel-celular.webp', 'og.jpg'],
    }, null, 2)}\n`);
    console.log(`Capturas da versão ${ready.version} salvas em ${out}`);
  } finally {
    if (browser) await browser.close();
    child.stdin.end();
    child.kill();
  }
})().catch((error) => { console.error(error); process.exit(1); });
