#!/usr/bin/env node
/*
 * Bateria de testes da landing page do AutoRIP, de ponta a ponta.
 *
 *   node tools/e2e/site-test.cjs [--runs 5] [--only nome]
 *
 * Precisa do Playwright (npm i --no-save playwright@1) e de um Chromium. Use
 * CHROMIUM_PATH para apontar um executável próprio. Sobe o próprio servidor
 * (server.js) numa porta livre e testa a raiz do repositório (não a pasta dist/).
 *
 * Dois grupos de testes:
 *  - estáticos: leem os arquivos (HTML, CSS, JS, JSON-LD, links internos, imagens);
 *  - no navegador: cinco larguras de tela, com e sem "reduzir movimento".
 * Uma rodada passa só se todos os testes passarem. Sai com código 1 se algum falhar.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn, execFileSync } = require('child_process');
const vm = require('vm');

const root = path.resolve(__dirname, '..', '..');
const args = process.argv.slice(2);
const runs = Number(args[args.indexOf('--runs') + 1]) || 1;
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;

function loadPlaywright() {
  const tries = [process.env.PLAYWRIGHT_PATH, 'playwright', '/opt/node-tools/node_modules/playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch { /* próximo */ } }
  throw new Error('Playwright não encontrado. Rode: npm i --no-save playwright@1');
}

/* ---------------- utilidades ---------------- */
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const pages = ['index.html', 'guia.html', 'conferir-arte.html', 'exportar-arte.html', 'quanto-cobrar.html', 'privacidade.html', 'termos.html', 'reembolso.html'];
function lum(rgb) {
  const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
}
function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

/* ---------------- testes estáticos ---------------- */
const staticTests = {
  'unidade: leitor de novidades (npm test)'() {
    execFileSync(process.execPath, ['--test', ...fs.readdirSync(path.join(root, 'tests')).filter((f) => f.endsWith('.test.cjs')).map((f) => path.join(root, 'tests', f))], { stdio: 'pipe' });
  },
  'js: todos os scripts compilam'() {
    for (const f of ['script.js', ...fs.readdirSync(path.join(root, 'js')).map((f) => 'js/' + f)]) {
      if (!f.endsWith('.js')) continue;
      try { new vm.Script(read(f), { filename: f }); } catch (e) { throw new Error(`${f}: ${e.message}`); }
    }
  },
  'html: ids únicos e âncoras internas existentes'() {
    for (const p of pages) {
      const html = read(p);
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
      const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
      if (dup.length) throw new Error(`${p}: id repetido ${dup.join(', ')}`);
      for (const m of html.matchAll(/\shref="#([^"]+)"/g)) if (!ids.includes(m[1])) throw new Error(`${p}: âncora #${m[1]} sem destino`);
      for (const m of html.matchAll(/aria-(?:controls|labelledby|describedby)="([^"]+)"/g)) {
        for (const id of m[1].split(/\s+/)) if (!ids.includes(id)) throw new Error(`${p}: aria aponta para #${id}, que não existe`);
      }
    }
  },
  'html: imagens com alt, largura e altura'() {
    for (const p of pages) {
      for (const m of read(p).matchAll(/<img\b[^>]*>/g)) {
        const tag = m[0];
        if (!/\ssrc="/.test(tag)) continue; // a imagem da janela de ampliar recebe o src na hora
        if (!/\salt="/.test(tag)) throw new Error(`${p}: imagem sem alt: ${tag.slice(0, 80)}`);
        if (!/\swidth="\d+"/.test(tag) || !/\sheight="\d+"/.test(tag)) throw new Error(`${p}: imagem sem width/height: ${tag.slice(0, 80)}`);
      }
    }
  },
  'html: links externos abrem com segurança'() {
    for (const p of pages) {
      for (const m of read(p).matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
        if (!/rel="[^"]*noopener/.test(m[0])) throw new Error(`${p}: link sem rel=noopener: ${m[0].slice(0, 90)}`);
      }
      for (const m of read(p).matchAll(/href="(https?:[^"]+)"/g)) {
        if (m[1].startsWith('http:')) throw new Error(`${p}: link sem https: ${m[1]}`);
      }
    }
  },
  'html: um h1 por página e títulos sem pular nível'() {
    for (const p of pages) {
      const levels = [...read(p).matchAll(/<h([1-6])\b/g)].map((m) => +m[1]);
      if (levels.filter((l) => l === 1).length !== 1) throw new Error(`${p}: precisa de exatamente um h1`);
      levels.reduce((prev, l) => { if (l > prev + 1) throw new Error(`${p}: título pula de h${prev} para h${l}`); return l; }, 0);
    }
  },
  'seo: título, descrição, canônico e idioma'() {
    for (const p of pages) {
      const html = read(p);
      const title = (html.match(/<title>([^<]+)<\/title>/) || [])[1] || '';
      const desc = (html.match(/<meta name="description" content="([^"]+)"/) || [])[1] || '';
      if (!/<html lang="pt-BR">/.test(html)) throw new Error(`${p}: sem lang="pt-BR"`);
      if (title.length < 10 || title.length > 70) throw new Error(`${p}: título com ${title.length} caracteres`);
      if (desc.length < 50 || desc.length > 170) throw new Error(`${p}: descrição com ${desc.length} caracteres`);
      if (!/<link rel="canonical" href="https:\/\/giblxv\.github\.io\/AutoRIP-LPage\//.test(html)) throw new Error(`${p}: sem canônico`);
      if (!/name="viewport"/.test(html)) throw new Error(`${p}: sem viewport`);
    }
  },
  'textos: canais de contato citados existem na configuração'() {
    // Não prometer Instagram ou Facebook enquanto eles não estiverem configurados.
    const html = read('index.html');
    const cfg = read('js/config.js');
    const set = (k) => new RegExp(`${k}:\\s*'https?:`).test(cfg);
    const text = html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<a[^>]*data-contact="(instagram|facebook)"[\s\S]*?<\/a>/g, '').replace(/<[^>]+>/g, ' ');
    for (const k of ['instagram', 'facebook']) {
      const name = k === 'instagram' ? 'Instagram' : 'Facebook';
      if (!set(k) && text.includes(name)) throw new Error(`o texto cita ${name}, mas ele não está configurado`);
    }
  },
  'seo: dados estruturados válidos e iguais à página'() {
    const html = read('index.html');
    const blocks = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    if (!blocks.length) throw new Error('sem JSON-LD');
    const faq = blocks.find((b) => b['@type'] === 'FAQPage');
    const summaries = [...html.matchAll(/<summary>([^<]+)<\/summary>/g)].map((m) => m[1].trim());
    const asked = faq.mainEntity.map((q) => q.name);
    if (JSON.stringify(summaries) !== JSON.stringify(asked)) throw new Error('perguntas do FAQ diferentes entre a página e o JSON-LD');
    // As respostas também têm de ser as mesmas (texto sem as tags).
    const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    const answers = [...html.matchAll(/<summary>[^<]+<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => plain(m[1]));
    faq.mainEntity.forEach((q, i) => { if (plain(q.acceptedAnswer.text) !== answers[i]) throw new Error(`resposta do FAQ diferente do JSON-LD: ${q.name}`); });
    const app = blocks.find((b) => b['@type'] === 'SoftwareApplication');
    const version = (html.match(/data-program="version"><!-- @program:version -->([^<]+)</) || [])[1];
    if (!app || app.softwareVersion !== version) throw new Error(`versão no JSON-LD (${app && app.softwareVersion}) diferente da página (${version})`);
    for (const k of ['url', 'image', 'featureList', 'softwareRequirements', 'dateModified']) if (!app[k]) throw new Error(`JSON-LD do programa sem ${k}`);
    const dt = (html.match(/<time data-program="date" datetime="([^"]+)"/) || [])[1];
    if (dt !== app.dateModified) throw new Error(`data da versão na página (${dt}) diferente do JSON-LD (${app.dateModified})`);
    for (const p of ['og:title', 'og:description', 'og:image', 'og:image:alt', 'og:site_name']) if (!html.includes(`property="${p}"`)) throw new Error(`sem ${p}`);
  },
  'arquivos: tudo o que as páginas e o CSS usam existe'() {
    const refs = new Set();
    for (const p of pages) for (const m of read(p).matchAll(/(?:src|href|srcset)="([^"]+)"/g)) m[1].split(',').forEach((s) => refs.add(s.trim().split(/\s+/)[0]));
    for (const m of read('styles.css').matchAll(/url\("?([^")]+)"?\)/g)) refs.add(m[1]);
    for (const r of refs) {
      if (!r || /^(https?:|mailto:|tel:|#|data:|\/AutoRIP-LPage)/.test(r)) continue;
      const file = r.split(/[?#]/)[0];
      if (!file || file === './') continue;
      if (!fs.existsSync(path.join(root, file))) throw new Error(`arquivo usado e ausente: ${file}`);
    }
  },
  'build: dist/ sai completo'() {
    execFileSync(process.execPath, [path.join(root, 'build.js')], { stdio: 'pipe' });
    for (const f of ['index.html', 'guia.html', 'conferir-arte.html', 'exportar-arte.html', 'quanto-cobrar.html', 'images/demonstracao.mp4', 'privacidade.html', 'termos.html', 'reembolso.html', 'styles.css', 'script.js', 'js/scene3d.js', 'data/program.json', 'robots.txt', 'sitemap.xml']) {
      if (!fs.existsSync(path.join(root, 'dist', f))) throw new Error(`dist sem ${f}`);
    }
    fs.rmSync(path.join(root, 'dist'), { recursive: true, force: true });
  },
  'html: atributos com aspas fechadas e preload válido'() {
    for (const p of pages) {
      const html = read(p);
      for (const m of html.matchAll(/<link\b[^>]*>/g)) {
        const tag = m[0];
        if ((tag.match(/"/g) || []).length % 2) throw new Error(`${p}: aspas abertas em ${tag.slice(0, 90)}`);
        if (/rel="preload"/.test(tag) && !/\sas="(image|font|style|script|fetch)"/.test(tag)) throw new Error(`${p}: preload sem "as" válido: ${tag.slice(0, 90)}`);
      }
      for (const m of html.matchAll(/="[^"\n]*\s[a-z-]+="/g)) throw new Error(`${p}: atributo engolido por aspas abertas: ${m[0].slice(0, 80)}`);
    }
  },
  'página 404: tudo o que ela usa existe no site'() {
    const html = read('404.html');
    if (!/name="robots" content="noindex"/.test(html)) throw new Error('404 sem noindex');
    for (const m of html.matchAll(/(?:src|href)="\/AutoRIP-LPage\/([^"#]*)/g)) {
      const f = m[1] || 'index.html';
      if (!fs.existsSync(path.join(root, f))) throw new Error(`404 usa ${f}, que não existe`);
    }
  },
  'textos: a página não promete versão ou recurso que não existe'() {
    const html = read('index.html');
    const data = JSON.parse(read('data/program.json'));
    const shown = [...html.matchAll(/<li class="release" id="v([\d-]+)">/g)].map((m) => m[1].replace(/-/g, '.'));
    const newer = shown.filter((v) => require(path.join(root, 'js/program.js')).compareVersions(v, data.version) > 0);
    if (newer.length) throw new Error(`novidade de versão não lançada: ${newer.join(', ')}`);
    for (const m of html.matchAll(/<p class="release-text">([\s\S]*?)<\/p>/g)) if (m[1].length > 150) throw new Error(`novidade longa: ${m[1].slice(0, 60)}`);
    if (/App para Android\./.test(html)) throw new Error('o app Android ainda é versão de teste');
  },
  'textos: WhatsApp com mensagem pronta também sem JavaScript'() {
    const cfg = {};
    vm.runInNewContext(read('js/config.js'), { window: cfg });
    for (const m of read('index.html').matchAll(/data-contact="whatsapp" data-message="(\w+)" href="([^"]+)"/g)) {
      const text = new URL(m[2]).searchParams.get('text');
      if (text !== cfg.AUTORIP_SITE.messages[m[1]]) throw new Error(`link "${m[1]}" com a mensagem "${text}"`);
    }
  },
  'peso: página leve para celular'() {
    const size = (f) => fs.statSync(path.join(root, f)).size;
    const code = ['index.html', 'styles.css', 'script.js', 'js/config.js', 'js/program.js', 'js/film.js', 'js/motion.js', 'js/scene3d.js'].reduce((s, f) => s + size(f), 0);
    if (code > 200 * 1024) throw new Error(`HTML, CSS e JS somam ${Math.round(code / 1024)} KB (limite 200 KB)`);
    const imgs = fs.readdirSync(path.join(root, 'images')).filter((f) => /\.(webp|avif|png|jpg)$/.test(f)).reduce((s, f) => s + size('images/' + f), 0);
    if (imgs > 1.5 * 1024 * 1024) throw new Error(`imagens somam ${Math.round(imgs / 1024)} KB (limite 1,5 MB)`);
  },
  'manifesto do app válido'() {
    const m = JSON.parse(read('manifest.webmanifest'));
    for (const k of ['name', 'start_url', 'icons', 'theme_color']) if (!m[k]) throw new Error(`manifesto sem ${k}`);
    for (const i of m.icons) if (!fs.existsSync(path.join(root, i.src))) throw new Error(`ícone ausente: ${i.src}`);
  },
  'html: as três páginas com o mesmo cabeçalho básico'() {
    const base = ['<meta charset="UTF-8"', 'viewport-fit=cover', 'name="theme-color"', 'name="color-scheme"', 'name="format-detection"', 'rel="icon"', '<html lang="pt-BR"'];
    for (const f of ['index.html', 'guia.html', 'conferir-arte.html', 'exportar-arte.html', 'quanto-cobrar.html', 'privacidade.html', 'termos.html', 'reembolso.html', '404.html']) {
      const h = read(f);
      for (const b of base) if (!h.includes(b)) throw new Error(`${f} sem ${b}`);
    }
  },
  'sitemap e robots corretos'() {
    const sm = read('sitemap.xml');
    if (!/<loc>https:\/\/giblxv\.github\.io\/AutoRIP-LPage\/<\/loc>/.test(sm)) throw new Error('sitemap sem a página principal');
    if (!/Sitemap: https:\/\/giblxv\.github\.io\/AutoRIP-LPage\/sitemap\.xml/.test(read('robots.txt'))) throw new Error('robots.txt sem o sitemap');
  },
};

/* ---------------- testes no navegador ---------------- */
const VIEWPORTS = [[320, 640], [360, 740], [390, 844], [768, 1024], [1024, 768], [1440, 900]];

async function browserTests(browser, base) {
  const fails = [];
  const check = async (name, fn) => {
    if (only && !name.includes(only)) return;
    try { await fn(); process.stdout.write('.'); } catch (e) { fails.push(`${name}: ${e.message.split('\n')[0]}`); process.stdout.write('F'); }
  };
  const open = async (url, opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: opts.w || 1440, height: opts.h || 900 }, reducedMotion: opts.calm ? 'reduce' : 'no-preference', hasTouch: !!opts.touch, isMobile: !!opts.touch, javaScriptEnabled: opts.js !== false });
    // A página consulta os lançamentos no GitHub: aqui responde o teste, para não depender da rede.
    await ctx.route('https://api.github.com/**', opts.release || ((r) => r.fulfill({ json: { tag_name: 'v0.0.1', published_at: '2026-01-02T12:00:00Z' }, headers: { 'access-control-allow-origin': '*' } })));
    await ctx.route('https://raw.githubusercontent.com/**', opts.readme || ((r) => r.fulfill({ status: 200, contentType: 'text/plain', body: '# AutoRIP 0.0.1\n\n## Histórico recente\n\n- **0.0.1:** Teste.\n' })));
    if (opts.block) await ctx.route(opts.block, (r) => r.abort());
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push('erro de script: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|WebGL/.test(m.text()))) errors.push(`console (${m.type()}): ` + m.text()); });
    page.on('response', (r) => { if (r.url().startsWith(base) && r.status() >= 400) errors.push(`${r.status()} em ${r.url().slice(base.length)}`); });
    await page.goto(base + url, { waitUntil: 'load' });
    return { page, ctx, errors };
  };

  /* As larguras rodam lado a lado, três por vez: mesma cobertura em bem menos tempo. */
  const widths = [...VIEWPORTS];
  const eachWidth = async (w, h) => {
    const touch = w < 800;
    const { page, ctx, errors } = await open('/', { w, h, touch });
    await check(`${w}px: sem rolagem lateral`, async () => {
      for (const y of [0, 0.25, 0.5, 0.75, 1]) {
        await page.evaluate((f) => scrollTo({ top: (document.body.scrollHeight - innerHeight) * f, behavior: 'instant' }), y);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (over > 0) throw new Error(`a página passa ${over}px da tela`);
      }
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    });
    if (w <= 900) await check(`${w}px: painel em largura cheia, abaixo do texto`, async () => {
      const r = await page.evaluate(() => { const c = document.querySelector('.panel-copy').getBoundingClientRect(), s = document.querySelector('.panel-shot').getBoundingClientRect(); return { cw: c.width, sw: s.width, below: s.top >= c.bottom - 1 }; });
      if (!r.below || r.sw < r.cw * 0.9) throw new Error(`painel espremido ao lado do texto (${Math.round(r.sw)}px)`);
    });
    if (touch) await check(`${w}px: menu fecha ao tocar fora`, async () => {
      if (!(await page.isVisible('.menu-toggle'))) return;
      await page.click('.menu-toggle');
      if (!(await page.evaluate(() => document.getElementById('site-nav').classList.contains('open')))) throw new Error('menu não abriu');
      await page.mouse.click(Math.round(w / 2), 600);
      if (await page.evaluate(() => document.getElementById('site-nav').classList.contains('open'))) throw new Error('menu continua aberto depois de tocar fora');
      await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    });
    await check(`${w}px: impressão do topo anda e pausa`, async () => {
      await page.evaluate(() => document.querySelector('.press').scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(1600);
      const x1 = await page.evaluate(() => document.querySelector('.press-world').style.getPropertyValue('--feed') + document.querySelector('.press-world').style.getPropertyValue('--x'));
      // Em computador ocupado o próximo quadro demora mais: espera até 3 s por ele, em vez de olhar uma vez só.
      const moved = x1 && await page.waitForFunction((before) => document.querySelector('.press-world').style.getPropertyValue('--feed') + document.querySelector('.press-world').style.getPropertyValue('--x') !== before, x1, { timeout: 3000 }).catch(() => null);
      if (!moved) throw new Error('a animação não está andando');
      await page.click('.replay');
      if (!/Continuar/.test(await page.textContent('.replay'))) throw new Error('botão não diz Continuar quando pausado');
      if (!(await page.evaluate(() => document.querySelector('.press').classList.contains('is-parked')))) throw new Error('cabeçote não foi para a estação de limpeza ao pausar');
      const p1 = await page.evaluate(() => document.querySelector('.press-world').style.cssText);
      await page.waitForTimeout(600);
      const p2 = await page.evaluate(() => document.querySelector('.press-world').style.cssText);
      if (p1 !== p2) throw new Error('continua andando depois de pausar');
      await page.click('.replay');
      if (!/Pausar/.test(await page.textContent('.replay'))) throw new Error('botão não volta a dizer Pausar');
      if (await page.evaluate(() => document.querySelector('.press').classList.contains('is-parked'))) throw new Error('cabeçote ficou parado depois de continuar');
    });
    await check(`${w}px: camadas seguem a etapa da vez`, async () => {
      for (let i = 1; i <= 5; i++) {
        await page.evaluate((i) => {
          const s = document.querySelector(`.flow .step[data-stage="${i}"]`);
          const r = s.getBoundingClientRect();
          const line = innerWidth <= 900 ? innerHeight * 0.66 : innerHeight / 2;
          scrollTo({ top: scrollY + r.top + Math.min(r.height / 2, 40) - line, behavior: 'instant' });
        }, i);
        // Até 3 s para a página reagir (o navegador de teste desenha 3D por software, devagar).
        let st;
        for (let k = 0; k < 30; k++) { await page.waitForTimeout(100); st = await page.getAttribute('[data-layers]', 'data-stage'); if (st === String(i)) break; }
        if (st !== String(i)) throw new Error(`na etapa ${i} as camadas mostram a ${st}`);
      }
    });
    await check(`${w}px: botões e links com área de toque`, async () => {
      if (!touch) return;
      const small = await page.evaluate(() => [...document.querySelectorAll('.btn, .copy-number, .ask input, .ask select, .replay, .dock-toggle, .menu-toggle, .nav-buy, .more-news, .social, summary, .footer-nav a, .release-notes, .text-link')]
        .filter((e) => e.offsetParent !== null)
        .map((e) => [e.textContent.trim().slice(0, 30), e.offsetWidth, e.offsetHeight]) // tamanho sem o 3D da rolagem
        .filter(([, w, h]) => w < 44 || h < 44));
      if (small.length) throw new Error('alvos menores que 44px: ' + JSON.stringify(small.slice(0, 3)));
    });
    await check(`${w}px: contraste do texto`, async () => {
      const bad = await page.evaluate(() => {
        const parse = (c) => (c.match(/[\d.]+/g) || []).map(Number);
        const out = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const seen = new Set();
        while (walker.nextNode()) {
          const el = walker.currentNode.parentElement;
          if (!el || seen.has(el) || !walker.currentNode.textContent.trim()) continue;
          seen.add(el);
          if (el.closest('[aria-hidden="true"], .skip-link, svg, [hidden], .sr-only')) continue;
          const cs = getComputedStyle(el);
          if (cs.visibility === 'hidden' || +cs.opacity === 0 || el.offsetParent === null && cs.position !== 'fixed') continue;
          let bg = null, n = el;
          while (n && n !== document.documentElement) {
            const s = getComputedStyle(n);
            if (s.backgroundImage !== 'none' && !/gradient/.test(s.backgroundImage)) { bg = 'img'; break; }
            const c = parse(s.backgroundColor);
            if (c.length >= 3 && (c[3] === undefined || c[3] > 0.85)) { bg = c; break; }
            n = n.parentElement;
          }
          if (bg === 'img') continue;
          if (!bg) bg = [13, 7, 26];
          const fg = parse(cs.color);
          out.push({ t: walker.currentNode.textContent.trim().slice(0, 30), fg, bg, size: parseFloat(cs.fontSize), weight: +cs.fontWeight || 400 });
        }
        return out;
      });
      const lumOf = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
      const ratio = (a, b) => { const x = lumOf(a), y = lumOf(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      const fails = bad.filter((b) => {
        const large = b.size >= 24 || (b.size >= 18.66 && b.weight >= 700);
        return ratio(b.fg, b.bg) < (large ? 3 : 4.5);
      });
      if (fails.length) throw new Error('pouco contraste: ' + fails.slice(0, 3).map((f) => `"${f.t}" ${ratio(f.fg, f.bg).toFixed(2)}`).join('; '));
    });
    await check(`${w}px: imagens carregam`, async () => {
      await page.evaluate(async () => { for (const img of document.images) { img.loading = 'eager'; } });
      await page.waitForTimeout(400);
      const broken = await page.evaluate(() => [...document.images].filter((i) => i.getAttribute('src') && i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src')));
      if (broken.length) throw new Error('imagens quebradas: ' + broken.join(', '));
    });
    if (touch) {
      await check(`${w}px: menu abre e fecha`, async () => {
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        if (!(await page.isVisible('.menu-toggle'))) return;
        await page.click('.menu-toggle');
        if ((await page.getAttribute('.menu-toggle', 'aria-expanded')) !== 'true') throw new Error('menu não abriu');
        await page.keyboard.press('Escape');
        if ((await page.getAttribute('.menu-toggle', 'aria-expanded')) !== 'false') throw new Error('Esc não fechou o menu');
      });
    }
    await check(`${w}px: sem erros na página`, async () => { if (errors.length) throw new Error(errors.slice(0, 3).join(' | ')); });
    await ctx.close();
  };
  await Promise.all(Array.from({ length: 3 }, async () => { while (widths.length) await eachWidth(...widths.shift()); }));

  // Reduzir movimento: folha já impressa, sem botão de pausa e sem animação.
  await check('reduzir movimento: cena parada e impressa', async () => {
    const { page, ctx, errors } = await open('/', { w: 390, h: 844, calm: true });
    await page.waitForTimeout(900);
    const st = await page.evaluate(() => ({ style: document.querySelector('.press-world').getAttribute('style'), btn: document.querySelector('.replay').hidden }));
    if (st.style) throw new Error('a cena recebeu animação: ' + st.style.slice(0, 60));
    if (!st.btn) throw new Error('botão de pausa aparece sem animação');
    if (errors.length) throw new Error(errors[0]);
    await ctx.close();
  });
  await check('teclado: foco visível e na ordem da página', async () => {
    const { page, ctx } = await open('/', { w: 1440, h: 900 });
    let lastTop = -1;
    for (let i = 0; i < 22; i++) {
      await page.keyboard.press('Tab');
      // Espera o elemento em foco assentar (o link de pular conteúdo desliza para a tela).
      let f;
      for (let k = 0; k < 12; k++) {
        f = await page.evaluate(() => {
          const e = document.activeElement; const cs = getComputedStyle(e); const r = e.getBoundingClientRect();
          return { tag: e.tagName, t: (e.textContent || '').trim().slice(0, 25), outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, color: (cs.outlineColor.match(/[\d.]+/g) || []).map(Number), inView: r.bottom > 0 && r.top < innerHeight && r.width > 0 };
        });
        if (f.inView) break;
        await page.waitForTimeout(100);
      }
      if (f.tag === 'BODY') continue;
      if (!f.outline) throw new Error(`foco sem contorno em ${f.tag} "${f.t}"`);
      if (contrast(f.color, [13, 7, 26]) < 3) throw new Error(`contorno de foco com pouco contraste em ${f.tag} "${f.t}"`);
      if (!f.inView) throw new Error(`foco fora da tela em ${f.tag} "${f.t}"`);
    }
    await ctx.close();
  });
  await check('espaçamento de texto maior (WCAG 1.4.12) sem cortar nada', async () => {
    const { page, ctx } = await open('/', { w: 390, h: 844, touch: true });
    await page.addStyleTag({ content: '*{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}p{margin-bottom:2em!important}' });
    await page.waitForTimeout(300);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) throw new Error(`a página passa ${over}px da tela com o texto espaçado`);
    const clipped = await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, p, li, summary, .btn')].filter((e) => {
      const cs = getComputedStyle(e); return e.offsetParent !== null && /hidden|clip/.test(cs.overflow + cs.overflowX) && e.scrollWidth > e.clientWidth + 1;
    }).map((e) => e.textContent.trim().slice(0, 25)));
    if (clipped.length) throw new Error('texto cortado: ' + clipped.slice(0, 3).join(' | '));
    await ctx.close();
  });
  await check('ampliar captura abre e fecha com Esc', async () => {
    const { page, ctx } = await open('/', { w: 1440, h: 900 });
    await page.locator('.panel a.zoom').scrollIntoViewIfNeeded();
    await page.click('.panel a.zoom');
    if (!(await page.evaluate(() => document.querySelector('.lightbox').open))) throw new Error('não abriu');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    if (await page.evaluate(() => document.querySelector('.lightbox').open)) throw new Error('Esc não fechou');
    await ctx.close();
  });
  await check('estabilidade visual ao carregar (CLS)', async () => {
    const { page, ctx } = await open('/', { w: 1440, h: 900 });
    const cls = await page.evaluate(() => new Promise((res) => {
      let v = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) v += e.value; }).observe({ type: 'layout-shift', buffered: true });
      setTimeout(() => res(v), 1500);
    }));
    if (cls > 0.1) throw new Error(`CLS ${cls.toFixed(3)}`);
    await ctx.close();
  });
  await check('dúvidas: endereço com #duvida-... abre a resposta', async () => {
    const { page, ctx, errors } = await open('/#duvida-uv', { w: 1024, h: 768 });
    await page.waitForTimeout(300);
    if (!(await page.evaluate(() => document.getElementById('duvida-uv').open))) throw new Error('a pergunta não abriu');
    const ext = await page.evaluate(() => [...document.querySelectorAll('a[target="_blank"]')].filter((a) => !/abre em outra aba/.test(a.textContent)).length);
    if (ext) throw new Error(`${ext} links de outra aba sem aviso para leitor de tela`);
    if (errors.length) throw new Error(errors[0]);
    await ctx.close();
  });
  for (const w of [390, 1440]) await check(`${w}px sem JavaScript: conteúdo, menu e dúvidas funcionam`, async () => {
    const { page, ctx } = await open('/', { w, h: w > 800 ? 900 : 844, js: false });
    const r = await page.evaluate(() => {
      const shown = (e) => !!e && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden';
      const links = [...document.querySelectorAll('#site-nav a')];
      return { links: links.length, visible: links.filter(shown).length, toggle: shown(document.querySelector('.menu-toggle')), dock: shown(document.querySelector('.dock-toggle')), over: document.documentElement.scrollWidth - innerWidth };
    });
    if (r.visible !== r.links) throw new Error(`só ${r.visible} de ${r.links} links do menu aparecem`);
    if (r.toggle || r.dock) throw new Error('botão que depende de script continua na tela');
    if (r.over > 0) throw new Error(`a página passa ${r.over}px da tela`);
    // Rola antes (sem animação de rolagem) para o cartão estar parado na hora do clique.
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('duvida-internet').scrollIntoView({ block: 'center' }); });
    await page.waitForTimeout(400);
    await page.click('#duvida-internet summary');
    if (!(await page.evaluate(() => document.getElementById('duvida-internet').open))) throw new Error('dúvida não abre');
    await ctx.close();
  });
  const github = (body, type = 'application/json') => (r) => r.fulfill({ status: 200, contentType: type, headers: { 'access-control-allow-origin': '*' }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  const launch = (tag) => github({ tag_name: tag, published_at: '2027-01-05T12:00:00Z' });
  const notes = (version) => github(`# AutoRIP ${version}\n\n## Histórico recente\n\n- **99.0.1:** Ainda não saiu: segredo.\n- **${version}:** Fila mais rápida: detalhe.\n`, 'text/plain');
  await check('novidades: versão lançada depois do build aparece sozinha, com a data certa', async () => {
    const { page, ctx, errors } = await open('/', { release: launch('v99.0.0'), readme: notes('99.0.0') });
    await page.waitForFunction(() => document.querySelector('[data-program="version"]').textContent === '99.0.0', null, { timeout: 8000 });
    const r = await page.evaluate(() => ({ date: document.querySelector('[data-program="date"]').textContent, list: document.getElementById('lista-novidades').textContent, status: document.querySelector('[data-program="status"]').textContent }));
    if (r.date !== '5 de janeiro de 2027') throw new Error(`data ${r.date}`);
    if (!/Fila mais rápida\./.test(r.list) || /segredo|99\.0\.1/.test(r.list)) throw new Error('lista: ' + r.list.slice(0, 80));
    if (!/99\.0\.0/.test(r.status)) throw new Error('sem aviso da versão nova');
    if (errors.length) throw new Error(errors[0]);
    await ctx.close();
  });
  await check('novidades: README à frente do lançamento não anuncia nada', async () => {
    const { page, ctx } = await open('/', { readme: notes('99.0.0') });
    const before = await page.textContent('[data-program="version"]');
    await page.waitForTimeout(1800);
    if (await page.textContent('[data-program="version"]') !== before) throw new Error('anunciou versão que não foi lançada');
    await ctx.close();
  });
  for (const w of [390, 1440]) await check(`${w}px: conta de filme responde a cada mudança`, async () => {
    const { page, ctx, errors } = await open('/', { w, h: 844, touch: w < 800 });
    const answer = () => page.textContent('.film-answer');
    const expect = async (part) => { const text = (await answer()).replace(/\u00a0/g, ' '); if (!text.includes(part)) throw new Error(`esperava "${part}" em "${text}"`); };
    await page.locator('#filme').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('.film-answer').textContent);
    await expect('10 cópias gastam 1,76 m de filme: 2 lado a lado.');
    await page.fill('#film-price', '12,50');
    await expect('Só de filme são R$ 22,03, ou R$ 2,20 por cópia.');
    await page.fill('#film-width', '40'); await page.fill('#film-height', '10,5'); await page.fill('#film-copies', '5');
    await expect('5 cópias gastam 40,4 cm de filme: 5 lado a lado, com a arte girada.');
    if (await page.locator('.film-art').count() !== 5) throw new Error('desenho com outra quantidade');
    const text = new URL(await page.getAttribute('.film-send', 'href')).searchParams.get('text');
    if (!text.includes('40 × 10,5 cm e preciso de 5 cópias')) throw new Error('mensagem: ' + text);
    await page.fill('#film-width', '70'); await page.fill('#film-height', '90');
    await expect('mais larga do que o filme');
    if (await page.isVisible('.film-send')) throw new Error('oferece mandar uma conta que não fecha');
    for (const bad of ['', 'abc', '-3', '0']) { await page.fill('#film-width', bad); await expect('Confira a largura da arte'); }
    await page.fill('#film-width', '5'); await page.fill('#film-copies', '2,5'); await expect('Confira a quantidade');
    if (errors.length) throw new Error(errors[0]);
    await ctx.close();
  });
  for (const w of [390, 1440]) await check(`${w}px: pedido monta a mensagem do WhatsApp e o número é copiado`, async () => {
    const { page, ctx, errors } = await open('/', { w, h: 844, touch: w < 800 });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
    await ctx.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }));
    await page.fill('#ask-printer', 'Epson L1800 & cia #2');
    await page.selectOption('#ask-kind', { index: 2 });
    await page.selectOption('#ask-volume', 'de 5 a 20 metros');
    const [popup] = await Promise.all([ctx.waitForEvent('page'), page.click('.ask .btn')]);
    await popup.waitForURL(/wa\.me/);
    const url = new URL(popup.url());
    const text = url.searchParams.get('text');
    if (!/^\/\d{12,13}$/.test(url.pathname)) throw new Error('número: ' + url.pathname);
    for (const part of ['Impressora: Epson L1800 & cia #2', 'Imprimo: DTF e DTF UV', 'Volume: de 5 a 20 metros por dia']) if (!text.includes(part)) throw new Error('mensagem: ' + text);
    await popup.close();
    await page.click('[data-copy-number]');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    if (!/^\+55\d{10,11}$/.test(copied)) throw new Error('copiou: ' + copied);
    if (errors.length) throw new Error(errors[0]);
    await ctx.close();
  });
  await check('rede: GitHub fora do ar ou estranho não muda a página nem dá erro', async () => {
    for (const release of [(r) => r.abort(), (r) => r.fulfill({ status: 403, body: '{}' }), github('<!doctype html>', 'text/html'), github({ tag_name: 'mobile-v99.0.0', published_at: '2027-01-05T12:00:00Z' })]) {
      const { page, ctx } = await open('/', { release });
      await page.waitForTimeout(1200);
      const v = await page.textContent('[data-program="version"]');
      if (!/^0\.\d+\.\d+$/.test(v.trim())) throw new Error(`versão ${v}`);
      await ctx.close();
    }
    for (const readme of [(r) => r.abort(), (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><p>erro</p>' }), (r) => r.fulfill({ status: 200, contentType: 'text/plain', body: '# AutoRIP v9\n\n## Histórico recente\n\n- **9:** x' })]) {
      const { page, ctx, errors } = await open('/', { readme, release: launch('v9.9.9') });
      await page.waitForTimeout(1800);
      const n = await page.evaluate(() => document.querySelectorAll('.releases .release').length);
      const v = await page.textContent('[data-program="version"]');
      if (n !== 6 || !/^\d+\.\d+\.\d+$/.test(v.trim())) throw new Error(`novidades mudaram (${n} itens, versão ${v})`);
      if (errors.filter((e) => !/githubusercontent|api\.github|Failed to load resource/.test(e)).length) throw new Error(errors[0]);
      await ctx.close();
    }
  });
  await check('rede: sem o config.js, o botão de comprar ainda leva ao WhatsApp', async () => {
    const { page, ctx } = await open('/', { block: '**/js/config.js' });
    const href = await page.getAttribute('.hero-actions a', 'href');
    if (!/^https:\/\/wa\.me\/\d+/.test(href || '')) throw new Error(`link do botão: ${href}`);
    await ctx.close();
  });
  await check('captura ampliada que não carrega mostra aviso', async () => {
    const { page, ctx } = await open('/', { block: '**/images/painel-desktop*' });
    await page.evaluate(() => document.querySelector('a.zoom').scrollIntoView());
    await page.click('a.zoom');
    await page.waitForSelector('.lightbox-error', { timeout: 3000 });
    await page.keyboard.press('Escape');
    await ctx.close();
  });
  await check('pausa da animação é lembrada ao recarregar', async () => {
    const { page, ctx } = await open('/');
    await page.waitForSelector('.replay:not([hidden])');
    await page.click('.replay');
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(700);
    if (!/Continuar/.test(await page.textContent('.replay'))) throw new Error('voltou a animar depois de recarregar');
    await page.click('.replay');
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(700);
    if (!/Pausar/.test(await page.textContent('.replay'))) throw new Error('continuou pausada depois de pedir para continuar');
    await ctx.close();
  });
  await check('conferir arte: mede no aparelho e leva o tamanho para a conta de filme', async () => {
    const { page, ctx, errors } = await open('/conferir-arte.html', '/exportar-arte.html', '/quanto-cobrar.html', { w: 390, h: 844, touch: true });
    const sent = [];
    page.on('request', (request) => { if (request.method() !== 'GET') sent.push(request.url()); });
    const art = await page.evaluate(() => {
      const canvas = Object.assign(document.createElement('canvas'), { width: 1181, height: 1181 });
      canvas.getContext('2d').fillRect(0, 0, 1181, 590);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await page.setInputFiles('#arte-arquivo', { name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from(art, 'base64') });
    await page.waitForFunction(() => /10,0 × 10,0 cm/.test(document.querySelector('#arte-medida').textContent));
    if (!/O desenho mede 10,0 × 5,0 cm/.test(await page.textContent('#arte-lista'))) throw new Error('não achou a sobra vazia');
    if (sent.length) throw new Error(`enviou dados: ${sent[0]}`);
    await page.click('#arte-filme');
    await page.waitForFunction(() => /cópias gastam/.test(document.querySelector('.film-answer')?.textContent));
    const size = await page.evaluate(() => [document.querySelector('#film-width').value, document.querySelector('#film-height').value]);
    if (size.join() !== '10,5') throw new Error(`a conta recebeu ${size}`);
    if (errors.length) throw new Error(errors[0]);
    await ctx.close();
  });
  await check('demonstração: o vídeo só baixa no clique e a captura volta se ele falhar', async () => {
    const { page, ctx, errors } = await open('/', { w: 390, h: 844, touch: true });
    let asked = 0;
    await page.route('**/demonstracao.mp4', (route) => { asked += 1; return route.abort(); });
    const button = page.locator('[data-demo]');
    await button.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    if (asked) throw new Error('baixou o vídeo sem ninguém pedir');
    if (!(await page.evaluate(() => document.createElement('video').canPlayType('video/mp4')))) { await ctx.close(); return; }
    await button.click();
    await page.waitForFunction(() => /não abriu/.test(document.querySelector('[data-demo]').textContent) && document.querySelector('.panel-shot .zoom'));
    if (!asked) throw new Error('não tentou baixar o vídeo');
    if (errors.filter((text) => !/ERR_FAILED/.test(text)).length) throw new Error(errors[0]);
    await ctx.close();
  });
  for (const legal of ['/guia.html', '/conferir-arte.html', '/exportar-arte.html', '/quanto-cobrar.html', '/termos.html', '/reembolso.html']) await check(`${legal}: abre sem erros`, async () => {
    const { page, ctx, errors } = await open(legal, { w: 390, h: 844, touch: true });
    if (!(await page.isVisible('h1'))) throw new Error('sem título');
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 0) throw new Error(`a página passa ${over}px da tela`);
    if (errors.length) throw new Error(errors[0]);
    await ctx.close();
  });
  await check('privacidade: abre sem erros', async () => {
    const { page, ctx, errors } = await open('/privacidade.html', { w: 390, h: 844, touch: true });
    if (!(await page.isVisible('h1'))) throw new Error('sem título');
    if (errors.length) throw new Error(errors[0]);
    await ctx.close();
  });
  return fails;
}

function startServer() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer(); srv.listen(0, () => {
      const port = srv.address().port; srv.close(() => {
        fs.rmSync(path.join(root, 'dist'), { recursive: true, force: true });
        const child = spawn(process.execPath, [path.join(root, 'server.js')], { env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
        const t0 = Date.now();
        const ping = () => http.get(`http://127.0.0.1:${port}/`, (r) => { r.resume(); resolve({ child, base: `http://127.0.0.1:${port}` }); })
          .on('error', () => (Date.now() - t0 > 8000 ? reject(new Error('servidor não subiu')) : setTimeout(ping, 150)));
        ping();
      });
    });
  });
}

(async () => {
  const { chromium } = loadPlaywright();
  let failedRuns = 0;
  for (let run = 1; run <= runs; run++) {
    const fails = [];
    process.stdout.write(`Rodada de testes ${run}/${runs} `);
    for (const [name, fn] of Object.entries(staticTests)) {
      if (only && !name.includes(only)) continue;
      try { await fn(); process.stdout.write('.'); } catch (e) { fails.push(`${name}: ${e.message.split('\n')[0]}`); process.stdout.write('F'); }
    }
    const { child, base } = await startServer();
    const browser = await chromium.launch({
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-zygote', '--use-gl=angle', '--use-angle=swiftshader', '--in-process-gpu', '--hide-scrollbars'],
    });
    try { fails.push(...await browserTests(browser, base)); } finally { await browser.close(); child.kill(); }
    const total = Object.keys(staticTests).length;
    console.log(fails.length ? ` FALHOU (${fails.length})` : ' ok');
    fails.forEach((f) => console.log('  - ' + f));
    if (fails.length) failedRuns++;
  }
  console.log(failedRuns ? `${failedRuns} de ${runs} rodadas falharam.` : `${runs} de ${runs} rodadas passaram, sem falhas.`);
  process.exit(failedRuns ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
