/*
 * Tira o fundo de uma cor só (o branco de um JPEG) e limpa a cor dele na borda do desenho.
 * A mesma conta do botão Ajustar do AutoRIP. Navegador (window.AutoRIPFundo) e testes (module.exports).
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AutoRIPFundo = api;
}(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const LIMIT = 28, LOOSE = 52, EDGE = 3, MAX_PIXELS = 36e6;

  /** Cor do fundo pela borda da arte; null quando não é de uma cor só ou já é transparente. */
  function background(data, width, height) {
    const counts = [0, 1, 2].map(() => new Uint32Array(256)), spots = [];
    for (let x = 0; x < width; x++) spots.push(x, (height - 1) * width + x);
    for (let y = 0; y < height; y++) spots.push(y * width, y * width + width - 1);
    const solid = spots.filter((i) => data[i * 4 + 3] >= 200);
    if (solid.length * 4 < spots.length) return null;
    for (const i of solid) for (let c = 0; c < 3; c++) counts[c][data[i * 4 + c]]++;
    const color = counts.map((count) => { let sum = 0, v = 0; while (sum + count[v] <= solid.length / 2) sum += count[v++]; return v; });
    const close = solid.filter((i) => Math.max(...color.map((v, c) => Math.abs(data[i * 4 + c] - v))) <= LOOSE).length;
    return close * 2 >= solid.length ? color : null;
  }

  /** Muda `data` (RGBA) no lugar. Devolve false quando não há o que tirar ou não sobraria desenho. */
  function remove(data, width, height, inside = false) {
    const color = background(data, width, height), size = width * height;
    if (!color || size > MAX_PIXELS) return false;
    const [r, g, b] = color, distance = new Uint8Array(size), state = new Uint8Array(size); // 1 = fundo; 2, 3, 4 = borda
    for (let i = 0, p = 0; i < size; i++, p += 4) distance[i] = Math.max(Math.abs(data[p] - r), Math.abs(data[p + 1] - g), Math.abs(data[p + 2] - b));
    const near = (i) => distance[i] <= LIMIT || data[i * 4 + 3] < 8;
    let gone = 0;
    if (inside) { for (let i = 0; i < size; i++) if (near(i)) { state[i] = 1; gone++; } } else {
      const queue = new Uint32Array(size);
      let end = 0;
      const add = (i) => { if (!state[i] && near(i)) { state[i] = 1; queue[end++] = i; } };
      for (let x = 0; x < width; x++) { add(x); add(size - width + x); }
      for (let y = 0; y < height; y++) { add(y * width); add(y * width + width - 1); }
      for (let start = 0; start < end; start++) {
        const i = queue[start], x = i % width;
        if (x > 0) add(i - 1);
        if (x < width - 1) add(i + 1);
        if (i >= width) add(i - width);
        if (i < size - width) add(i + width);
      }
      gone = end;
    }
    if (gone > size * 0.995) return false;
    let line = [];
    for (let level = 1; level <= EDGE; level++) {
      const next = [], mark = (i) => { if (!state[i]) { state[i] = level + 1; next.push(i); } };
      const grow = (i) => { const x = i % width; if (x > 0) mark(i - 1); if (x < width - 1) mark(i + 1); if (i >= width) mark(i - width); if (i < size - width) mark(i + width); };
      if (level === 1) { for (let i = 0; i < size; i++) if (state[i] === 1) grow(i); } else line.forEach(grow);
      line = next;
    }
    for (let i = 0; i < size; i++) {
      if (state[i] < 2) continue;
      const x = i % width, y = (i - x) / width;
      let strongest = 0;
      for (let v = Math.max(0, y - EDGE); v <= Math.min(height - 1, y + EDGE); v++) for (let u = Math.max(0, x - EDGE); u <= Math.min(width - 1, x + EDGE); u++) strongest = Math.max(strongest, distance[v * width + u]);
      const share = strongest <= LIMIT ? 1 : distance[i] / strongest;
      if (share >= 1) continue;
      for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.max(0, Math.min(255, Math.round(color[c] + (data[i * 4 + c] - color[c]) / Math.max(share, 0.05))));
      data[i * 4 + 3] = Math.round(data[i * 4 + 3] * share);
    }
    for (let i = 0; i < size; i++) if (state[i] === 1) data.fill(0, i * 4, i * 4 + 4);
    return true;
  }

  return { MAX_PIXELS, background, remove };
}));
