/*
 * "Confira sua arte": tamanho, resolução, transparência e sobra de uma arte, sem enviar o arquivo.
 * As contas ficam em funções puras, testadas em tests/arte.test.cjs.
 */
'use strict';
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.AutoRIPArte = api;
})(typeof self !== 'undefined' ? self : this, () => {
  const SHARP = 250, FAIR = 150;

  function readExifDpi(view, base, size) {
    if (base + 8 > size) return 0;
    const little = view.getUint16(base) === 0x4949, dir = base + view.getUint32(base + 4, little);
    let dpi = 0, unit = 2;
    for (let i = 0, n = dir + 2 <= size ? view.getUint16(dir, little) : 0; i < n && dir + 14 + i * 12 <= size; i++) {
      const entry = dir + 2 + i * 12, tag = view.getUint16(entry, little);
      if (tag === 296) unit = view.getUint16(entry + 8, little);
      const at = tag === 282 ? base + view.getUint32(entry + 8, little) : size;
      if (at + 8 <= size) dpi = view.getUint32(at, little) / (view.getUint32(at + 4, little) || 1);
    }
    return unit === 3 ? dpi * 2.54 : unit === 2 ? dpi : 0;
  }

  /** DPI gravado no arquivo (PNG ou JPEG) pelos primeiros bytes; 0 quando ele não diz. */
  function readDpi(buffer) {
    const view = new DataView(buffer), size = view.byteLength;
    const text = (at, length) => { let out = ''; for (let i = 0; i < length && at + i < size; i++) out += String.fromCharCode(view.getUint8(at + i)); return out; };
    if (size > 33 && view.getUint32(0) === 0x89504e47) {
      for (let at = 8; at + 12 <= size;) {
        const length = view.getUint32(at), kind = text(at + 4, 4);
        if (kind === 'IDAT' || kind === 'IEND') break;
        if (kind === 'pHYs' && at + 17 <= size) return view.getUint8(at + 16) === 1 ? view.getUint32(at + 8) * 0.0254 : 0;
        at += 12 + length;
      }
    } else if (size > 4 && view.getUint16(0) === 0xffd8) {
      let camera = 0;
      for (let at = 2; at + 16 <= size && view.getUint8(at) === 0xff;) {
        const marker = view.getUint8(at + 1), length = view.getUint16(at + 2);
        if (marker === 0xe0 && text(at + 4, 4) === 'JFIF') {
          const unit = view.getUint8(at + 11), density = view.getUint16(at + 12);
          if (density > 1 && unit) return unit === 2 ? density * 2.54 : density;
        }
        if (marker === 0xe1 && text(at + 4, 4) === 'Exif') camera = readExifDpi(view, at + 10, size);
        if (marker === 0xda || length < 2) break;
        at += 2 + length;
      }
      return camera;
    }
    return 0;
  }

  /** Resume o alfa (0 a 255) de uma cópia reduzida: área com desenho, partes vazias e meio transparentes. */
  function readAlpha(alpha, width, height) {
    let left = width, right = -1, top = height, bottom = -1, clear = 0, soft = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const a = alpha[y * width + x];
      if (a < 250) clear += 1;
      if (a <= 8) continue;
      if (a >= 26 && a <= 217) soft += 1;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
    const drawn = right >= 0, area = width * height;
    return {
      empty: !drawn,
      opaque: clear === 0,
      soft: drawn ? soft / area : 0,
      box: drawn ? [left / width, top / height, (right + 1) / width, (bottom + 1) / height] : null,
    };
  }

  const cm = (value) => value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  /** Transforma as medidas em respostas: cada uma com nível (ok, aviso, erro), título e o que fazer. */
  function review(art, widthCm) {
    const known = art.dpi >= 30 && art.dpi <= 2400, dpi = known ? art.dpi : 300;
    const width = widthCm > 0 ? widthCm : art.width / dpi * 2.54, height = width * art.height / art.width;
    const real = art.width * 2.54 / width, best = art.width / SHARP * 2.54, limit = art.width / FAIR * 2.54;
    const answers = [];
    const say = (level, title, text) => answers.push({ level, title, text });
    if (art.alpha.empty) {
      say('erro', 'A arte está vazia', 'Todo o arquivo está transparente. Confira se a camada certa estava visível ao exportar.');
      return { width, height, used: [width, height], dpi: Math.round(real), answers };
    }
    if (!known && !(widthCm > 0)) say('aviso', 'O arquivo não diz o tamanho', `Sem DPI, ele é lido como 300 dpi: ${cm(width)} cm de largura. Digite a largura que você quer imprimir.`);
    if (real >= SHARP) say('ok', `Resolução boa: ${Math.round(real)} dpi`, `Continua nítida até ${cm(best)} cm de largura.`);
    else if (real >= FAIR) say('aviso', `Resolução no limite: ${Math.round(real)} dpi`, `Serve para arte vista de longe. Para letra pequena e traço fino, use até ${cm(best)} cm de largura.`);
    else say('erro', `Resolução baixa: ${Math.round(real)} dpi`, `Nesse tamanho a borda sai serrilhada. Use até ${cm(limit)} cm de largura ou peça a arte original, maior.`);
    if (art.alpha.opaque) say('erro', 'A arte não tem fundo transparente', 'O fundo inteiro imprime, com branco atrás. Remova o fundo e exporte em PNG.');
    else say('ok', 'Tem fundo transparente', 'Só o desenho recebe tinta. O branco entra por baixo dele.');
    const [l, t, r, b] = art.alpha.box, sides = [(1 - (r - l)) * width, (1 - (b - t)) * height];
    if (!art.alpha.opaque && Math.max(...sides) >= 1) say('aviso', 'Tem sobra vazia em volta', `O desenho mede ${cm(width - sides[0])} × ${cm(height - sides[1])} cm. Recorte a sobra para gastar menos filme.`);
    if (art.alpha.soft > 0.03) say('aviso', 'Tem partes meio transparentes', 'Sombra, brilho e borda esfumada mudam mais no filme do que na tela. Faça uma prova antes de produzir.');
    // Para a conta do filme vale o desenho, já sem a sobra.
    return { width, height, used: [width - sides[0], height - sides[1]], dpi: Math.round(real), answers };
  }

  /** Por que um arquivo não pode ser conferido aqui, ou '' se pode. */
  function refuse(name, type) {
    const ext = (/\.([a-z0-9]+)$/i.exec(name || '') || ['', ''])[1].toLowerCase();
    if (['pdf', 'psd', 'ai', 'cdr', 'eps', 'svg'].includes(ext)) return `Arquivo ${ext.toUpperCase()} não entra direto no RIP. Exporte a arte em PNG, no tamanho final, com 300 dpi e fundo transparente.`;
    if (['tif', 'tiff'].includes(ext)) return 'O AutoRIP lê TIFF, mas o navegador não abre esse formato. Para conferir aqui, exporte uma cópia em PNG.';
    if (['heic', 'heif'].includes(ext)) return 'Foto HEIC do iPhone não abre aqui nem no RIP. Exporte em PNG ou JPEG.';
    if (['png', 'jpg', 'jpeg', 'webp'].includes(ext) || /^image\/(png|jpeg|webp)$/.test(type || '')) return '';
    return 'Escolha uma imagem PNG, JPEG ou WebP.';
  }

  return { readDpi, readAlpha, review, refuse, cm };
});

if (typeof document !== 'undefined') (() => {
  const { readDpi, readAlpha, review, refuse, cm } = window.AutoRIPArte;
  const $ = (id) => document.getElementById(id);
  const tool = $('ferramenta');
  if (!tool || !window.createImageBitmap || !window.Blob || !Blob.prototype.arrayBuffer) return;
  const number = (window.AUTORIP_SITE || {}).whatsapp || '5511953336229';
  let art = null, turn = 0;
  $('sem-ferramenta').hidden = true;
  tool.hidden = false;

  const status = (text) => { $('arte-estado').textContent = text; };
  function show() {
    if (!art) return;
    const typed = Number($('arte-largura').value.trim().replace(',', '.'));
    const bad = $('arte-largura').value.trim() !== '' && !(typed > 0 && typed <= 300);
    $('arte-largura').toggleAttribute('aria-invalid', bad);
    if (bad) { status('Digite a largura em centímetros, de 1 a 300. Exemplo: 28,5.'); return; }
    const result = review(art, typed), size = `${cm(result.width)} × ${cm(result.height)} cm`;
    $('arte-medida').textContent = size;
    $('arte-lista').replaceChildren(...result.answers.map(({ level, title, text }) => {
      const item = document.createElement('li'), strong = document.createElement('strong'), span = document.createElement('span');
      item.className = `arte-${level}`;
      strong.textContent = `${{ ok: '✓', aviso: '!', erro: '✕' }[level]} ${title}`;
      span.textContent = text;
      item.append(strong, span);
      return item;
    }));
    const wrong = result.answers.filter(({ level }) => level === 'erro').length, mind = result.answers.filter(({ level }) => level === 'aviso').length;
    status(wrong ? `${size}: ${wrong === 1 ? '1 problema' : `${wrong} problemas`} para corrigir antes de imprimir.` : mind ? `${size}: dá para imprimir, com ${mind === 1 ? '1 ponto' : `${mind} pontos`} de atenção.` : `${size}: pronta para imprimir.`);
    const summary = result.answers.map(({ title }) => title).join('; ');
    $('arte-whatsapp').href = `https://wa.me/${number}?text=${encodeURIComponent(`Olá! Conferi uma arte no site do AutoRIP: ${size}. ${summary}. Pode me ajudar?`)}`;
    $('arte-filme').href = `./?largura=${result.used[0].toFixed(1)}&altura=${result.used[1].toFixed(1)}#filme`;
    $('arte-resultado').hidden = false;
  }

  async function open(file) {
    const mine = ++turn, reason = refuse(file.name, file.type);
    art = null;
    $('arte-resultado').hidden = true;
    if (reason) { status(reason); return; }
    status('Conferindo a arte…');
    let image;
    try {
      const dpi = readDpi(await file.slice(0, 262144).arrayBuffer());
      image = await createImageBitmap(file);
      if (mine !== turn) return;
      const { width, height } = image, scale = Math.min(1, 1200 / Math.max(width, height));
      const canvas = $('arte-desenho'), w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
      canvas.width = w; canvas.height = h;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0, w, h);
      const pixels = context.getImageData(0, 0, w, h).data, alpha = new Uint8Array(w * h);
      for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3];
      art = { width, height, dpi, alpha: readAlpha(alpha, w, h) };
      $('arte-nome').textContent = file.name;
      canvas.setAttribute('aria-label', `Prévia de ${file.name}`);
      show();
    } catch (error) {
      if (mine === turn) status('Não consegui abrir essa imagem. Ela pode estar incompleta ou ser grande demais para este aparelho.');
    } finally {
      if (image) image.close();
    }
  }

  $('arte-arquivo').addEventListener('change', (event) => { const [file] = event.target.files; if (file) open(file); event.target.value = ''; });
  $('arte-largura').addEventListener('input', show);
  document.querySelectorAll('[name="tecido"]').forEach((radio) => radio.addEventListener('change', () => { $('arte-fundo').dataset.tecido = radio.value; }));
  const drop = $('arte-soltar');
  ['dragenter', 'dragover'].forEach((name) => document.addEventListener(name, (event) => { event.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((name) => document.addEventListener(name, (event) => { if (name === 'drop' || !event.relatedTarget) drop.classList.remove('over'); }));
  document.addEventListener('drop', (event) => { event.preventDefault(); const [file] = event.dataTransfer.files; if (file) open(file); });
  document.addEventListener('paste', (event) => { const file = [...(event.clipboardData || {}).files || []][0]; if (file) open(file); });

  const share = $('arte-enviar');
  if (navigator.share || navigator.clipboard) {
    share.hidden = false;
    share.addEventListener('click', async () => {
      const url = document.querySelector('link[rel="canonical"]').href, text = 'Antes de mandar a arte, confira aqui o tamanho, a resolução e o fundo:';
      try {
        if (navigator.share) { await navigator.share({ title: document.title, text, url }); return; }
        await navigator.clipboard.writeText(`${text} ${url}`);
        share.textContent = 'Endereço copiado';
      } catch (error) {
        if (error && error.name === 'AbortError') return;
        share.textContent = url;
      }
    });
  }
})();
