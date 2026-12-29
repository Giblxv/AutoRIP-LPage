// Grava a demonstração da página: artes caindo na pasta de entrada e virando PRT, no programa de verdade.
// Uso: node tools/capture/video.cjs <repo Giblxv/Autorip> [pasta de saída]
// Requer Python com as dependências do AutoRIP, Playwright com Chromium e ffmpeg.
const { chromium } = require(process.env.AUTORIP_PLAYWRIGHT_MODULE || 'playwright');
const { spawn, spawnSync } = require('node:child_process');
const { createInterface } = require('node:readline');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repo = path.resolve(process.argv[2] || '');
const out = path.resolve(process.argv[3] || path.join(__dirname, '..', '..', 'images'));
const FPS = 8;
const VIEW = { width: 1280, height: 800 };

(async () => {
  const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'autorip-quadros-'));
  const child = spawn(process.env.AUTORIP_PYTHON || 'python', [path.join(__dirname, 'video_app.py'), repo]);
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d; });
  let browser;
  try {
    const ready = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(stderr || 'O painel não respondeu.')), 40000);
      createInterface({ input: child.stdout }).on('line', (line) => {
        if (line.startsWith('{"url"')) { clearTimeout(timer); resolve(JSON.parse(line)); }
      });
    });
    browser = await chromium.launch({ headless: true, ...(process.env.AUTORIP_CHROMIUM ? { executablePath: process.env.AUTORIP_CHROMIUM } : {}), args: ['--no-sandbox'] });
    const page = await browser.newPage({ viewport: VIEW, reducedMotion: 'reduce' });
    await page.goto(ready.url);
    await page.waitForFunction(() => typeof sessionResolving === 'undefined' || !sessionResolving);
    await page.evaluate(async (value) => {
      token = value; // eslint-disable-line no-undef
      if (document.getElementById('dlg')?.open) document.getElementById('dlg').close();
      document.getElementById('intro')?.remove();
      await Promise.all([poll(true), pollPrints(true), pollHotFiles(true)]);
      document.activeElement?.blur();
    }, ready.token);
    let shot = 0;
    let next = Date.now();
    const film = async (seconds, stop) => {
      const end = Date.now() + seconds * 1000;
      while (Date.now() < end) {
        await page.screenshot({ path: path.join(frames, `${String(shot).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
        shot += 1;
        if (stop && await page.evaluate(stop)) return;
        next = Math.max(next + 1000 / FPS, Date.now());
        await new Promise((r) => setTimeout(r, Math.max(0, next - Date.now())));
      }
    };
    await film(1.2);
    for (let i = 0; i < 3; i += 1) { child.stdin.write('arte\n'); await film(1); }
    await film(40, () => document.querySelectorAll('.job[data-status="pronto"]').length === 3);
    await film(1.5);
    // Fecha na fila de impressão, onde os PRTs esperam o PrintExp.
    await page.evaluate(() => { document.getElementById('notice')?.replaceChildren(); return pollPrints(true); });
    await page.waitForFunction(() => document.querySelectorAll('#pq .pq').length === 3);
    for (let step = 1; step <= 6; step += 1) {
      await page.evaluate((part) => {
        const card = document.getElementById('pq').closest('.card');
        window.scrollTo(0, (card.getBoundingClientRect().top + window.scrollY - 90) * part);
      }, step / 6);
      await film(0.12);
    }
    await film(3);
    const filter = ['-vf', 'scale=1280:-2:flags=lanczos,format=yuv420p'];
    const run = (args) => {
      const result = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(frames, '%04d.jpg'), ...args], { encoding: 'utf8' });
      if (result.status !== 0) throw new Error(result.stderr || 'ffmpeg falhou.');
    };
    run([...filter, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '27', '-tune', 'animation', '-movflags', '+faststart', '-an', path.join(out, 'demonstracao.mp4')]);
    console.log(`Demonstração da versão ${ready.version}: ${shot} quadros, ${(shot / FPS).toFixed(1)} s, ${(fs.statSync(path.join(out, 'demonstracao.mp4')).size / 1024).toFixed(0)} KB`);
  } finally {
    if (browser) await browser.close();
    child.stdin.end();
    child.kill();
    fs.rmSync(frames, { recursive: true, force: true });
  }
})().catch((error) => { console.error(error); process.exit(1); });
