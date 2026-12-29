/*
 * QR code para o link da loja, feito no próprio aparelho: nenhum serviço de fora vê o endereço.
 * Só o necessário: texto em bytes, correção média (M), versões 1 a 40. Conferido contra outro gerador nos testes.
 */
'use strict';
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.AutoRIPQr = api;
})(typeof self !== 'undefined' ? self : this, () => {
  // Nível M, por versão: bytes de correção de cada bloco e número de blocos.
  const EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28];
  const BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];

  const positions = (version) => {
    if (version === 1) return [];
    const count = Math.floor(version / 7) + 2, step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2, out = [6];
    for (let at = version * 4 + 10; out.length < count; at -= step) out.splice(1, 0, at);
    return out;
  };
  const rawModules = (version) => {
    let bits = (16 * version + 128) * version + 64;
    if (version >= 2) {
      const align = Math.floor(version / 7) + 2;
      bits -= (25 * align - 10) * align - 55;
      if (version >= 7) bits -= 36;
    }
    return bits;
  };
  const capacity = (version) => Math.floor(rawModules(version) / 8) - EC[version] * BLOCKS[version];

  const multiply = (x, y) => {
    let z = 0;
    for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; }
    return z & 255;
  };
  function correction(data, degree) {
    const divisor = new Uint8Array(degree), rest = new Uint8Array(degree);
    divisor[degree - 1] = 1;
    for (let i = 0, root = 1; i < degree; i++, root = multiply(root, 2)) {
      for (let j = 0; j < degree; j++) divisor[j] = multiply(divisor[j], root) ^ (j + 1 < degree ? divisor[j + 1] : 0);
    }
    for (const byte of data) {
      const factor = byte ^ rest[0];
      rest.copyWithin(0, 1);
      rest[degree - 1] = 0;
      for (let i = 0; i < degree; i++) rest[i] ^= multiply(divisor[i], factor);
    }
    return rest;
  }

  function codewords(bytes, version) {
    const total = capacity(version), bits = [], put = (value, length) => { for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1); };
    put(4, 4);
    put(bytes.length, version < 10 ? 8 : 16);
    for (const byte of bytes) put(byte, 8);
    put(0, Math.min(4, total * 8 - bits.length));
    put(0, (8 - bits.length % 8) % 8);
    for (let pad = 0xec; bits.length < total * 8; pad ^= 0xec ^ 0x11) put(pad, 8);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    // Divide em blocos, corrige cada um e intercala.
    const count = BLOCKS[version], raw = Math.floor(rawModules(version) / 8), short = count - raw % count, size = Math.floor(raw / count) - EC[version], blocks = [];
    for (let i = 0, at = 0; i < count; i++) {
      const part = data.slice(at, at += size + (i < short ? 0 : 1));
      blocks.push({ part, fix: correction(part, EC[version]) });
    }
    const out = [];
    for (let i = 0; i <= size; i++) for (const { part } of blocks) if (i < part.length) out.push(part[i]);
    for (let i = 0; i < EC[version]; i++) for (const { fix } of blocks) out.push(fix[i]);
    return out;
  }

  const MASKS = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];

  function penalty(grid) {
    const size = grid.length;
    let score = 0, dark = 0;
    for (let turn = 0; turn < 2; turn++) for (let a = 0; a < size; a++) {
      const line = Array.from({ length: size }, (_, b) => (turn ? grid[b][a] : grid[a][b]) ? 1 : 0), text = line.join('');
      for (const run of text.match(/0+|1+/g)) if (run.length >= 5) score += run.length - 2;
      for (let at = 0; at + 11 <= size; at++) { const piece = text.slice(at, at + 11); if (piece === '10111010000' || piece === '00001011101') score += 40; }
      if (!turn) dark += line.reduce((sum, bit) => sum + bit, 0);
    }
    for (let y = 0; y + 1 < size; y++) for (let x = 0; x + 1 < size; x++) if (grid[y][x] === grid[y][x + 1] && grid[y][x] === grid[y + 1][x] && grid[y][x] === grid[y + 1][x + 1]) score += 3;
    return score + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
  }

  /** Matriz de verdadeiro (escuro) e falso; null quando o texto não cabe. */
  function make(text, wantedMask) {
    const bytes = new TextEncoder().encode(text);
    let version = 1;
    while (version <= 40 && 4 + (version < 10 ? 8 : 16) + bytes.length * 8 > capacity(version) * 8) version++;
    if (version > 40) return null;
    const size = version * 4 + 17, grid = Array.from({ length: size }, () => Array(size).fill(false)), fixed = Array.from({ length: size }, () => Array(size).fill(false));
    const set = (x, y, dark) => { if (x >= 0 && y >= 0 && x < size && y < size) { grid[y][x] = Boolean(dark); fixed[y][x] = true; } };
    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const ring = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, ring !== 2 && ring !== 4); }
    const align = positions(version), last = align.length - 1;
    align.forEach((cx, i) => align.forEach((cy, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    const format = (mask) => {
      let rest = mask;                                    // nível M vale 00 nos dois primeiros bits
      for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
      const bits = ((mask << 10) | rest) ^ 0x5412, bit = (i) => (bits >>> i) & 1;
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
      set(8, size - 8, 1);
    };
    format(0);
    if (version >= 7) {
      let rest = version;
      for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25);
      const bits = (version << 12) | rest;
      for (let i = 0; i < 18; i++) { const a = size - 11 + i % 3, b = Math.floor(i / 3); set(a, b, (bits >>> i) & 1); set(b, a, (bits >>> i) & 1); }
    }
    const words = codewords(bytes, version);
    for (let right = size - 1, i = 0; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < size; step++) for (let j = 0; j < 2; j++) {
        const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - step : step;
        if (!fixed[y][x] && i < words.length * 8) { grid[y][x] = ((words[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
      }
    }
    const flip = (mask) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[mask](x, y)) grid[y][x] = !grid[y][x]; };
    let best = wantedMask, least = Infinity;
    if (best === undefined) for (let mask = 0; mask < 8; mask++) {
      flip(mask); format(mask);
      const score = penalty(grid);
      if (score < least) { best = mask; least = score; }
      flip(mask);
    }
    flip(best); format(best);
    return grid;
  }

  /** Desenha o QR com a borda branca de 4 módulos que os leitores pedem; devolve o lado usado. */
  function draw(context, text, left, top, side) {
    const grid = make(text);
    if (!grid) return 0;
    const cell = Math.floor(side / (grid.length + 8)), used = cell * (grid.length + 8), x0 = left + Math.floor((side - used) / 2), y0 = top + Math.floor((side - used) / 2);
    context.fillStyle = '#fff';
    context.fillRect(x0, y0, used, used);
    context.fillStyle = '#000';
    grid.forEach((row, y) => row.forEach((dark, x) => { if (dark) context.fillRect(x0 + (x + 4) * cell, y0 + (y + 4) * cell, cell, cell); }));
    return used;
  }

  return { make, draw };
});
