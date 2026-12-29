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

  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  /** Grava o DPI num PNG recém-gerado: sem isso a arte recortada abriria no RIP com outro tamanho. */
  function writeDpi(png, dpi) {
    const chunk = new Uint8Array(21), view = new DataView(chunk.buffer), perMeter = Math.round(dpi / 0.0254);
    view.setUint32(0, 9);
    chunk.set([0x70, 0x48, 0x59, 0x73], 4);
    view.setUint32(8, perMeter);
    view.setUint32(12, perMeter);
    chunk[16] = 1;
    let crc = 0xffffffff;
    for (let i = 4; i < 17; i++) crc = crcTable[(crc ^ chunk[i]) & 255] ^ (crc >>> 8);
    view.setUint32(17, (crc ^ 0xffffffff) >>> 0);
    const out = new Uint8Array(png.length + 21);
    out.set(png.subarray(0, 33));
    out.set(chunk, 33);
    out.set(png.subarray(33), 54);
    return out;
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

  /** WhatsApp só com números e DDI; vazio quando não dá para ser um telefone. */
  function phone(text) {
    const digits = String(text || '').replace(/\D/g, '').replace(/^0+/, '');
    if (digits.length === 10 || digits.length === 11) return `55${digits}`;
    return digits.length >= 12 && digits.length <= 15 ? digits : '';
  }

  /** Loja do endereço (#loja=&zap=&preco=&filme=); null sem nome ou telefone que sirvam. */
  function shopFrom(search) {
    const query = new URLSearchParams(search), name = (query.get('loja') || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40), zap = phone(query.get('zap'));
    if (!name || !zap) return null;
    const amount = (key, max) => { const text = (query.get(key) || '').trim(); return /^\d{1,5}([.,]\d{1,2})?$/.test(text) && Number(text.replace(',', '.')) > 0 && Number(text.replace(',', '.')) <= max ? text.replace('.', ',') : ''; };
    const shop = { name, zap, price: amount('preco', 99999), roll: amount('filme', 200) }, least = amount('minimo', 99999);
    return least ? { ...shop, least } : shop;
  }

  /** Endereço para a loja mandar aos clientes. */
  function shopLink(page, { name, zap, price, roll, least }) {
    const query = new URLSearchParams({ loja: name.trim().slice(0, 40), zap: phone(zap) });
    if (price) query.set('preco', price.trim());
    if (roll) query.set('filme', roll.trim());
    if (least) query.set('minimo', least.trim());
    return `${page}#${query}`;                         // depois do #, nem o servidor da página recebe
  }

  return { readDpi, readAlpha, writeDpi, review, refuse, cm, phone, shopFrom, shopLink };
});

if (typeof document !== 'undefined') (() => {
  const { readDpi, readAlpha, writeDpi, review, refuse, cm, phone, shopFrom, shopLink } = window.AutoRIPArte;
  const $ = (id) => document.getElementById(id);
  const tool = $('ferramenta');
  if (!tool || !window.createImageBitmap || !window.Blob || !Blob.prototype.arrayBuffer) return;
  const number = (window.AUTORIP_SITE || {}).whatsapp || '5511953336229';
  // Link de uma loja: o pedido do cliente vai para o WhatsApp dela, com o preço e o filme que ela usa.
  const shop = shopFrom(location.hash.includes('loja=') ? location.hash.slice(1) : location.search);
  window.addEventListener('hashchange', () => { if (location.hash.includes('loja=')) location.reload(); });
  let art = null, turn = 0, batch = [], orderText = '';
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
    const entry = batch.find(({ file }) => file === art.file);
    if (entry) { Object.assign(entry, describe(result), { width: $('arte-largura').value }); entry.show(); showOrder(); }
    $('arte-fundo-caixa').hidden = !(art.plain && art.alpha.opaque);
    $('arte-fundo-baixar').hidden = !(entry && entry.cleared);
    $('arte-recortar').hidden = !result.answers.some(({ title }) => title === 'Tem sobra vazia em volta');
    $('arte-exportar').hidden = !result.answers.some(({ title }) => /^Resolução (baixa|no limite)|não tem fundo|não diz o tamanho/.test(title));
    const summary = result.answers.map(({ title }) => title).join('; ');
    $('arte-whatsapp').href = `https://wa.me/${shop ? shop.zap : number}?text=${encodeURIComponent(`Olá! Conferi uma arte no site do AutoRIP: ${size}. ${summary}. Pode me ajudar?`)}`;
    $('arte-filme').href = `./?largura=${result.used[0].toFixed(1)}&altura=${result.used[1].toFixed(1)}#filme`;
    $('arte-resultado').hidden = false;
  }

  // Várias artes de uma vez (o pedido inteiro do cliente): uma linha por arquivo, a pior primeiro.
  async function openMany(files, kept = []) {
    const mine = ++turn, list = $('arte-varias');
    art = null;
    $('arte-resultado').hidden = true;
    if (!kept.length) list.replaceChildren();
    batch = [...kept];
    for (const [index, file] of files.entries()) {
      status(`Conferindo ${index + 1} de ${files.length}…`);
      let line = refuse(file.name, file.type), level = 'erro', size = null, thumb = null;
      if (!line) {
        try {
          const read = await readArt(file);
          if (mine !== turn) return;
          ({ level, size, line } = describe(review(read, 0)));
          thumb = shrink(read);
        } catch (error) { line = 'Não consegui abrir essa imagem.'; }
      }
      if (mine !== turn) return;
      batch.push({ file, line, level, size, thumb, copies: 1, width: '' });
    }
    const order = { erro: 0, aviso: 1, ok: 2 };
    batch.sort((a, b) => order[a.level] - order[b.level]);
    renderBatch();
    showOrder();
    if (batch.length === 1) { open(files[0]); return; }
    sayBatch();
  }

  function sayBatch() {
    const files = batch;
    const good = batch.filter(({ level }) => level === 'ok').length, bad = batch.filter(({ level }) => level === 'erro').length;
    status(`${files.length} artes: ${good} ${good === 1 ? 'pronta' : 'prontas'}, ${files.length - good - bad} com atenção e ${bad} com problema. Toque no nome para ver os detalhes.`);
  }

  const MARK = { ok: '✓', aviso: '!', erro: '✕' };
  function describe(result) {
    const found = result.answers.filter((answer) => answer.level !== 'ok');
    return { level: found.some((answer) => answer.level === 'erro') ? 'erro' : found.length ? 'aviso' : 'ok', size: result.used,
      line: `${cm(result.width)} × ${cm(result.height)} cm. ${found.map(({ title }) => title).join('; ') || 'Pronta para imprimir'}.` };
  }

  function renderBatch() {
    $('arte-acoes').hidden = !batch.length;
    $('arte-todas').hidden = batch.filter(({ size }) => size).length < 2;
    $('arte-varias').replaceChildren(...batch.map((entry) => {
      const { file, line, level } = entry;
      const item = document.createElement('li'), button = document.createElement('button'), span = document.createElement('span');
      item.className = `arte-${level}`;
      button.type = 'button';
      button.textContent = `${MARK[level]} ${file.name}`;
      button.disabled = Boolean(refuse(file.name, file.type));
      button.addEventListener('click', () => open(file));
      span.textContent = line;
      item.append(button, span);
      if (entry.size) item.append(copiesField(entry));
      if (batch.length > 1) {
        const drop = document.createElement('button');
        drop.type = 'button';
        drop.className = 'arte-tirar';
        drop.textContent = 'Tirar da lista';
        drop.setAttribute('aria-label', `Tirar da lista: ${file.name}`);
        drop.addEventListener('click', () => {
          const at = batch.indexOf(entry);
          batch.splice(at, 1);
          if (art && art.file === entry.file) { art = null; $('arte-resultado').hidden = true; }
          renderBatch();
          showOrder();
          sayBatch();
          (document.querySelectorAll('.arte-tirar')[Math.min(at, batch.length - 1)] || $('arte-mais')).focus();
        });
        item.append(drop);
      }
      entry.show = () => { item.className = `arte-${entry.level}`; button.textContent = `${MARK[entry.level]} ${file.name}`; span.textContent = entry.line; };
      return item;
    }));
  }

  function shrink({ canvas, alpha }) {
    const [l, t, r, b] = alpha.box || [0, 0, 1, 1], w = (r - l) * canvas.width, h = (b - t) * canvas.height, k = Math.min(1, 240 / Math.max(w, h));
    const small = document.createElement('canvas');
    small.width = Math.max(1, Math.round(w * k)); small.height = Math.max(1, Math.round(h * k));
    small.getContext('2d').drawImage(canvas, l * canvas.width, t * canvas.height, w, h, 0, 0, small.width, small.height);
    return small;
  }

  function copiesField(entry) {
    const label = document.createElement('label'), input = document.createElement('input');
    label.className = 'arte-copias';
    label.append('Quantidade ', input);
    Object.assign(input, { type: 'text', inputMode: 'numeric', maxLength: 3, value: String(entry.copies), autocomplete: 'off' });
    input.setAttribute('aria-label', `Quantidade de ${entry.file.name}`);
    input.addEventListener('input', () => {
      const good = /^\d+$/.test(input.value.trim());
      input.toggleAttribute('aria-invalid', !good);
      entry.copies = good ? Number(input.value) : 0;
      showOrder();
    });
    return label;
  }

  // O pedido inteiro encaixado no rolo, com as artes de verdade no desenho.
  function showOrder() {
    const film = window.AutoRIPFilm, box = $('arte-pedido'), ready = batch.filter(({ size }) => size);
    box.hidden = !film || !ready.length;
    if (box.hidden) return;
    const roll = film.number($('pedido-filme').value), typed = $('pedido-preco').value.trim(), price = typed ? film.number(typed) : 0;
    $('pedido-filme').toggleAttribute('aria-invalid', !(roll > 0 && roll <= 200));
    $('pedido-preco').toggleAttribute('aria-invalid', Number.isNaN(price));
    const result = roll > 0 && roll <= 200 ? film.pack({ film: roll, items: ready.map(({ size, copies }) => ({ width: size[0], height: size[1], copies })), price: price || 0 }) : null;
    const good = Boolean(result && result.cm), canvas = $('pedido-desenho'), answer = $('pedido-resposta');
    canvas.hidden = $('pedido-enviar').hidden = $('pedido-dados').hidden = !good;
    $('pedido-baixar').hidden = !good;
    if (!good) $('pedido-nomes').hidden = true;
    $('pedido-copiar').hidden = !good || !navigator.clipboard;
    if (!good) {
      answer.textContent = !(roll > 0 && roll <= 200) ? 'Digite a largura do filme em centímetros. Exemplo: 58.'
        : result && result.tooWide !== undefined ? `${ready[result.tooWide].file.name} é mais larga que o filme. Diminua a arte ou use um rolo maior.`
          : result && result.tooMany ? `A conta vai até ${film.MAX_PIECES} peças. Divida o pedido.` : 'Coloque a quantidade de pelo menos uma arte.';
      return;
    }
    const meters = (result.cm / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    // Dois arquivos diferentes com o mesmo nome: na pasta da loja, um ficaria no lugar do outro.
    const names = ready.map(({ file }) => file.name.toLowerCase()), twin = ready.find(({ file }, at) => names.indexOf(file.name.toLowerCase()) !== at);
    $('pedido-nomes').hidden = !twin;
    if (twin) $('pedido-nomes').textContent = `Há mais de uma arte chamada ${twin.file.name}. Mude o nome de uma delas antes de mandar, para a loja não trocar as duas.`;
    const least = shop && shop.least ? film.number(shop.least) : 0, small = result.cost > 0 && result.cost < least;
    const reais = (value) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), money = result.cost ? reais(Math.max(result.cost, least)) : '';
    answer.textContent = `${result.pieces} ${result.pieces === 1 ? 'peça gasta' : 'peças gastam'} ${meters} m de filme${money && !small ? `, ${money}` : ''}. ${Math.round(result.used * 100)}% do filme fica com arte.${small ? ` Daria ${reais(result.cost)}, mas o pedido mínimo da loja é ${money}.` : ''}`;
    const scale = Math.min(720 / roll, 12000 / result.cm);
    canvas.width = Math.round(roll * scale); canvas.height = Math.round(result.cm * scale);
    canvas.setAttribute('aria-label', `Desenho do pedido no rolo: ${result.pieces} peças em ${meters} metros`);
    const context = canvas.getContext('2d');
    context.fillStyle = '#e9ebf0';
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (const { id, x, y, width, height, rotated } of result.spots) {
      context.save();
      context.translate((x + width / 2) * scale, (y + height / 2) * scale);
      if (rotated) context.rotate(Math.PI / 2);
      const w = (rotated ? height : width) * scale, h = (rotated ? width : height) * scale;
      context.fillStyle = '#c3c8d4';
      context.fillRect(-w / 2, -h / 2, w, h);
      context.drawImage(ready[id].thumb, -w / 2, -h / 2, w, h);
      context.restore();
    }
    const lines = ready.filter(({ copies }) => copies).map(({ file, size, copies, level, line }) => `${copies} × ${file.name}: ${cm(size[0])} × ${cm(size[1])} cm${level === 'ok' ? '' : ` (${line.replace(/^.*? cm\. /, '').replace(/\.$/, '')})`}`);
    const shown = lines.slice(0, 30);
    if (lines.length > shown.length) shown.push(`e mais ${lines.length - shown.length} artes`);
    const said = (id) => $(id).value.replace(/\s+/g, ' ').trim(), who = said('pedido-nome'), note = said('pedido-obs');
    orderText = `Pedido de DTF${shop ? ` para ${shop.name}` : ''}${who ? `\nCliente: ${who}` : ''}\n${shown.join('\n')}\n\nFilme: ${meters} m em rolo de ${roll.toLocaleString('pt-BR')} cm${money ? `\nTotal: ${money}${small ? ' (pedido mínimo)' : ''}` : ''}${note ? `\nObservação: ${note}` : ''}`;
    $('pedido-enviar').href = `https://wa.me/${shop ? shop.zap : ''}?text=${encodeURIComponent(orderText)}`;
  }

  const pick = (files, more) => {
    // O mesmo arquivo escolhido duas vezes entra uma vez só.
    const key = ({ name, size, lastModified }) => `${name}|${size}|${lastModified}`, kept = more ? batch : [], have = new Set(kept.map(({ file, from }) => key(from || file)));
    const fresh = [...files].filter((file) => !have.has(key(file)) && have.add(key(file))), chosen = fresh.slice(0, 50 - kept.length);
    if (chosen.length) openMany(chosen, kept);
    else if (kept.length && !fresh.length && files.length) status(files.length === 1 ? 'Essa arte já está na lista. Mude a quantidade dela.' : 'Essas artes já estão na lista. Mude as quantidades.');
    else if (kept.length >= 50) status('A lista vai até 50 artes. Tire alguma ou faça outro pedido.');
  };

  // Mede uma cópia reduzida; a prévia reaproveita o mesmo desenho.
  async function readArt(file, canvas = document.createElement('canvas')) {
    const dpi = readDpi(await file.slice(0, 262144).arrayBuffer()), image = await createImageBitmap(file);
    try {
      const { width, height } = image, scale = Math.min(1, 1200 / Math.max(width, height));
      const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
      canvas.width = w; canvas.height = h;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0, w, h);
      const pixels = context.getImageData(0, 0, w, h).data, alpha = new Uint8Array(w * h);
      for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3];
      const plain = Boolean(window.AutoRIPFundo && width * height <= window.AutoRIPFundo.MAX_PIXELS && window.AutoRIPFundo.background(pixels, w, h));
      return { file, width, height, dpi, canvas, plain, alpha: readAlpha(alpha, w, h) };
    } finally {
      image.close();
    }
  }

  // Recorta a sobra na resolução original e mantém o tamanho em centímetros.
  async function crop() {
    const button = $('arte-recortar'), label = button.textContent, mine = art;
    button.disabled = true;
    button.textContent = 'Recortando…';
    try {
      const image = await createImageBitmap(mine.file), [l, t, r, b] = mine.alpha.box, edge = Math.ceil(Math.max(mine.width, mine.height) / 1200);
      const x = Math.max(0, Math.floor(l * mine.width) - edge), y = Math.max(0, Math.floor(t * mine.height) - edge);
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(mine.width, Math.ceil(r * mine.width) + edge) - x;
      canvas.height = Math.min(mine.height, Math.ceil(b * mine.height) + edge) - y;
      canvas.getContext('2d').drawImage(image, -x, -y);
      image.close();
      const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
      if (!blob) throw new Error('sem memória');
      const typed = Number($('arte-largura').value.trim().replace(',', '.'));
      const dpi = typed > 0 && typed <= 300 ? mine.width * 2.54 / typed : mine.dpi >= 30 && mine.dpi <= 2400 ? mine.dpi : 300;
      save(new Blob([writeDpi(new Uint8Array(await blob.arrayBuffer()), dpi)], { type: 'image/png' }), `${mine.file.name.replace(/\.[a-z0-9]+$/i, '')}-recortada.png`);
    } catch (error) {
      status('Este aparelho não deu conta de recortar uma arte tão grande. Recorte no programa de desenho.');
    }
    button.disabled = false;
    button.textContent = label;
  }

  // Troca a arte da lista por uma versão sem o fundo; o pedido, a prévia e os avisos seguem com ela.
  async function clearBackground() {
    const button = $('arte-fundo-tirar'), label = button.textContent, mine = art, entry = batch.find(({ file }) => file === mine.file);
    button.disabled = true;
    button.textContent = 'Tirando o fundo…';
    await new Promise((done) => setTimeout(done, 30));
    try {
      const image = await createImageBitmap(mine.file), canvas = document.createElement('canvas');
      canvas.width = mine.width; canvas.height = mine.height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context.drawImage(image, 0, 0);
      image.close();
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      if (!window.AutoRIPFundo.remove(pixels.data, canvas.width, canvas.height, $('arte-fundo-dentro').checked)) throw new Error('sem fundo');
      context.putImageData(pixels, 0, 0);
      const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
      const dpi = mine.dpi >= 30 && mine.dpi <= 2400 ? mine.dpi : 300, bytes = writeDpi(new Uint8Array(await blob.arrayBuffer()), dpi);
      if (art !== mine) return;
      const file = new File([bytes], `${mine.file.name.replace(/\.[a-z0-9]+$/i, '')}-sem-fundo.png`, { type: 'image/png' }), read = await readArt(file);
      Object.assign(entry, { file, from: entry.from || entry.file, cleared: true, thumb: shrink(read) }, describe(review(read, Number(entry.width.replace(',', '.')) || 0)));
      renderBatch();
      showOrder();
      await open(file);
    } catch (error) {
      status('Não consegui tirar o fundo desta arte. Tire no programa de desenho.');
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  }

  function save(blob, name) {
    const url = URL.createObjectURL(blob), link = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function open(file) {
    const mine = ++turn, reason = refuse(file.name, file.type);
    art = null;
    $('arte-resultado').hidden = true;
    if (reason) { status(reason); return; }
    status('Conferindo a arte…');
    try {
      const fresh = document.createElement('canvas'), read = await readArt(file, fresh);
      if (mine !== turn) return;
      const canvas = $('arte-desenho');
      canvas.width = fresh.width; canvas.height = fresh.height;
      canvas.getContext('2d').drawImage(fresh, 0, 0);
      art = read;
      $('arte-largura').value = (batch.find((entry) => entry.file === file) || {}).width || '';
      $('arte-nome').textContent = file.name;
      canvas.setAttribute('aria-label', `Prévia de ${file.name}`);
      show();
    } catch (error) {
      if (mine === turn) status('Não consegui abrir essa imagem. Ela pode estar incompleta ou ser grande demais para este aparelho.');
    }
  }

  $('arte-arquivo').addEventListener('change', (event) => { pick(event.target.files); event.target.value = ''; });
  $('arte-mais-arquivo').addEventListener('change', (event) => { pick([...event.target.files], true); event.target.value = ''; });
  $('arte-mais').addEventListener('click', () => $('arte-mais-arquivo').click());
  $('arte-todas-aplicar').addEventListener('click', () => {
    const text = $('arte-todas-campo').value.trim(), good = /^\d{1,3}$/.test(text) && Number(text) > 0;
    $('arte-todas-campo').toggleAttribute('aria-invalid', !good);
    if (!good) { status('Digite a quantidade para todas, de 1 a 999.'); return; }
    batch.forEach((entry) => { if (entry.size) entry.copies = Number(text); });
    renderBatch();
    showOrder();
    sayBatch();
  });
  $('arte-recortar').addEventListener('click', crop);
  $('arte-fundo-tirar').addEventListener('click', clearBackground);
  $('arte-fundo-baixar').addEventListener('click', () => save(art.file, art.file.name));
  for (const id of ['pedido-filme', 'pedido-preco', 'pedido-nome', 'pedido-obs']) $(id).addEventListener('input', showOrder);
  $('arte-largura').addEventListener('input', show);
  $('pedido-baixar').addEventListener('click', () => $('pedido-desenho').toBlob((blob) => { if (blob) save(blob, 'pedido-no-rolo.png'); }, 'image/png'));
  $('pedido-copiar').addEventListener('click', async () => {
    const button = $('pedido-copiar');
    try { await navigator.clipboard.writeText(orderText); button.textContent = 'Pedido copiado'; } catch (error) { button.textContent = 'Não deu para copiar'; }
    setTimeout(() => { button.textContent = 'Copiar o pedido'; }, 2500);
  });
  document.querySelectorAll('[name="tecido"]').forEach((radio) => radio.addEventListener('change', () => { $('arte-fundo').dataset.tecido = radio.value; }));
  const drop = $('arte-soltar');
  ['dragenter', 'dragover'].forEach((name) => document.addEventListener(name, (event) => { event.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((name) => document.addEventListener(name, (event) => { if (name === 'drop' || !event.relatedTarget) drop.classList.remove('over'); }));
  document.addEventListener('drop', (event) => { event.preventDefault(); pick(event.dataTransfer.files); });
  document.addEventListener('paste', (event) => { pick((event.clipboardData || {}).files || []); });

  if (shop) {
    $('loja-nome').textContent = shop.name;
    $('loja-numero').textContent = `+${shop.zap}`;
    $('loja-aviso').hidden = false;
    $('pedido-enviar').textContent = `Mandar o pedido para ${shop.name}`;
    $('arte-whatsapp').textContent = `Tirar uma dúvida com ${shop.name}`;
    if (shop.price) $('pedido-preco').value = shop.price;
    if (shop.roll) $('pedido-filme').value = shop.roll;
  }

  // Cartaz A4 com o QR do link: a prévia e o arquivo saem do mesmo desenho.
  let poster = null;
  function drawPoster(canvas, width) {
    canvas.width = width; canvas.height = Math.ceil(width * 297 / 210);
    const context = canvas.getContext('2d'), u = width / 210, middle = width / 2;
    const write = (text, y, size, weight, color, room = 180) => {
      context.fillStyle = color;
      do { context.font = `${weight} ${size * u}px "Bricolage Grotesque", Inter, sans-serif`; size -= .5; } while (size > 5 && context.measureText(text).width > room * u);
      context.fillText(text, middle, y * u);
    };
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.textAlign = 'center';
    write(poster.name, 38, 17, 800, '#0b0d14');
    write('Mande sua arte por aqui', 58, 12, 600, '#0b0d14');
    const used = window.AutoRIPQr.draw(context, poster.link, middle - 75 * u, 68 * u, 150 * u);
    if (!used) return false;
    write('Aponte a câmera do celular', 233, 10, 700, '#0b0d14');
    write('Confira o tamanho e a resolução, veja quanto filme gasta', 247, 6.5, 500, '#3a3f4d');
    write('e mande o pedido pronto no WhatsApp da loja.', 256, 6.5, 500, '#3a3f4d');
    write('giblxv.github.io/AutoRIP-LPage', 284, 4.5, 500, '#6a7080');
    return true;
  }
  $('loja-baixar').addEventListener('click', () => {
    const canvas = document.createElement('canvas');
    drawPoster(canvas, 2480);
    canvas.toBlob(async (blob) => {
      if (!blob) { $('loja-pronto').textContent = 'Este aparelho não conseguiu montar o cartaz. Tente no computador.'; return; }
      save(new Blob([writeDpi(new Uint8Array(await blob.arrayBuffer()), 300)], { type: 'image/png' }), 'cartaz-da-loja.png');
    }, 'image/png');
  });

  // A loja monta o link dela aqui mesmo; nada é enviado nem guardado.
  $('loja-montar').hidden = false;
  // Preço que veio da conta "Quanto cobrar": já entra no campo.
  const quoted = /^#preco=(\d{1,5}%2C\d{2})$/.exec(location.hash);
  if (quoted) { $('loja-campo-preco').value = decodeURIComponent(quoted[1]); $('loja-campo-nome').scrollIntoView({ block: 'center' }); }
  $('loja-montar').addEventListener('submit', async (event) => {
    event.preventDefault();
    const field = (id) => $(id).value.trim(), said = $('loja-pronto'), good = { 'loja-campo-nome': field('loja-campo-nome'), 'loja-campo-zap': phone(field('loja-campo-zap')) };
    for (const [id, value] of Object.entries(good)) $(id).toggleAttribute('aria-invalid', !value);
    const missing = Object.keys(good).find((id) => !good[id]);
    if (missing) { said.textContent = missing === 'loja-campo-nome' ? 'Escreva o nome da loja.' : 'Confira o WhatsApp: DDD e número, só do Brasil sem o 55 ou com o código do país.'; $(missing).focus(); return; }
    const link = shopLink(document.querySelector('link[rel="canonical"]').href, { name: field('loja-campo-nome'), zap: field('loja-campo-zap'), price: field('loja-campo-preco'), roll: field('loja-campo-filme'), least: field('loja-campo-minimo') });
    const read = shopFrom(new URL(link).hash.slice(1));
    if (field('loja-campo-preco') && !read.price) { said.textContent = 'Confira o preço do metro. Exemplo: 60,00.'; $('loja-campo-preco').focus(); return; }
    if (field('loja-campo-filme') && !read.roll) { said.textContent = 'Confira a largura do filme em centímetros. Exemplo: 58.'; $('loja-campo-filme').focus(); return; }
    if (field('loja-campo-minimo') && !read.least) { said.textContent = 'Confira o pedido mínimo, em reais. Exemplo: 25,00.'; $('loja-campo-minimo').focus(); return; }
    const out = $('loja-link');
    out.href = link; out.textContent = link; out.hidden = false;
    poster = { name: read.name, link };
    $('loja-cartaz').hidden = !(window.AutoRIPQr && drawPoster($('loja-desenho'), 620));
    try { await navigator.clipboard.writeText(link); said.textContent = 'Link copiado. Mande para os clientes ou ponha na bio da loja.'; } catch (error) { said.textContent = 'Seu link está pronto. Copie o endereço abaixo.'; }
  });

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
