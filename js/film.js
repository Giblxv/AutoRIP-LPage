/*
 * Conta de filme: quantas cópias da mesma arte cabem lado a lado e quanto filme elas gastam.
 * Só retângulos iguais, com as folgas que o Planejar folha do AutoRIP usa por padrão (0,2 cm).
 * Funciona no navegador (window.AutoRIPFilm) e nos testes (module.exports).
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AutoRIPFilm = api;
}(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const GAP = 0.2;
  const EPS = 1e-9;
  const MAX_PIECES = 500;

  /** Aceita "12,5", "12.5" e "12,5 cm"; devolve NaN para o resto. */
  function number(text) {
    const clean = String(text ?? '').trim().replace(/\s*(cm|r\$)\s*/gi, '').replace(',', '.');
    return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : NaN;
  }

  function lay(film, width, height, rotated) {
    const across = Math.floor((film - 2 * GAP + GAP) / (width + GAP) + EPS);
    return { across, width, height, rotated };
  }

  /** Melhor posição para `copies` cópias: a que gasta menos filme (empate: sem girar). */
  function plan({ film, width, height, copies = 1, price = 0 }) {
    if (![film, width, height, copies].every((v) => Number.isFinite(v) && v > 0) || copies !== Math.floor(copies)) return null;
    const options = [lay(film, width, height, false), lay(film, height, width, true)].filter((o) => o.across > 0);
    if (!options.length) return null;
    const length = (o) => { const rows = Math.ceil(copies / o.across - EPS); return 2 * GAP + rows * o.height + (rows - 1) * GAP; };
    const best = options.reduce((a, b) => (length(b) < length(a) - EPS ? b : a));
    const cm = length(best);
    // Por metro corrido: quantas fileiras inteiras cabem em 100 cm de filme.
    const perMeter = best.across * Math.floor(100 / (best.height + GAP) + EPS);
    const squareMeters = film * cm / 10000;
    const cost = Number.isFinite(price) && price > 0 ? cm / 100 * price : 0;
    return { ...best, rows: Math.ceil(copies / best.across - EPS), copies, cm, perMeter, squareMeters, cost, each: cost / copies };
  }

  /** Encaixa `pieces` na ordem dada, cada uma no ponto mais perto do começo do rolo (contorno por degraus). */
  function drop(film, pieces, turn) {
    let line = [{ x: 0, w: film - GAP, y: 0 }], end = 0;
    const spots = [];
    for (const piece of pieces) {
      let best = null;
      for (const rotated of turn && piece.width !== piece.height ? [false, true] : [false]) {
        const w = (rotated ? piece.height : piece.width) + GAP, h = (rotated ? piece.width : piece.height) + GAP;
        for (let i = 0; i < line.length; i++) {
          const x = line[i].x;
          if (x + w > film - GAP + EPS) break;
          let y = 0;
          for (let k = i; k < line.length && line[k].x < x + w - EPS; k++) y = Math.max(y, line[k].y);
          if (!best || y + h < best.y + best.h - EPS || (Math.abs(y + h - best.y - best.h) <= EPS && x < best.x)) best = { x, y, w, h, rotated };
        }
      }
      if (!best) return null;
      const next = [];
      for (const step of line) {
        const from = step.x, to = step.x + step.w;
        if (to <= best.x + EPS || from >= best.x + best.w - EPS) { next.push(step); continue; }
        if (from < best.x - EPS) next.push({ x: from, w: best.x - from, y: step.y });
        if (to > best.x + best.w + EPS) next.push({ x: best.x + best.w, w: to - best.x - best.w, y: step.y });
      }
      next.push({ x: best.x, w: best.w, y: best.y + best.h });
      line = next.sort((a, b) => a.x - b.x);
      end = Math.max(end, best.y + best.h);
      spots.push({ id: piece.id, x: best.x + GAP, y: best.y + GAP, width: best.w - GAP, height: best.h - GAP, rotated: best.rotated });
    }
    return { cm: end + GAP, spots };
  }

  /** Pedido com artes diferentes: tenta várias ordens e fica com a que gasta menos filme. */
  function pack({ film, items, price = 0 }) {
    const pieces = [];
    for (const [id, { width, height, copies }] of items.entries()) {
      if (![film, width, height].every((v) => Number.isFinite(v) && v > 0) || !Number.isInteger(copies) || copies < 0) return null;
      if (copies && Math.min(width, height) + 2 * GAP > film + EPS) return { tooWide: id };
      if (pieces.length + copies > MAX_PIECES) return { tooMany: true };
      for (let n = 0; n < copies; n++) pieces.push({ id, width, height });
    }
    if (!pieces.length) return null;
    const long = (p) => Math.max(p.width, p.height), short = (p) => Math.min(p.width, p.height);
    const orders = [(a, b) => long(b) - long(a) || short(b) - short(a), (a, b) => b.width * b.height - a.width * a.height, (a, b) => b.height - a.height || b.width - a.width, (a, b) => short(b) - short(a) || long(b) - long(a)];
    let best = null;
    for (const order of orders) for (const turn of [true, false]) {
      const result = drop(film, [...pieces].sort((a, b) => order(a, b) || a.id - b.id), turn);
      if (result && (!best || result.cm < best.cm - EPS)) best = result;
    }
    // Cada arte em fileiras separadas às vezes ganha do encaixe misturado; nunca responda mais do que isso.
    let y = 0; const rows = [];
    for (const [id, { width, height, copies }] of items.entries()) {
      if (!copies) continue;
      const one = plan({ film, width, height, copies });
      for (let n = 0; n < copies; n++) rows.push({ id, x: GAP + (n % one.across) * (one.width + GAP), y: y + GAP + Math.floor(n / one.across) * (one.height + GAP), width: one.width, height: one.height, rotated: one.rotated });
      y += one.cm - GAP;
    }
    if (!best || y + GAP < best.cm - EPS) best = { cm: y + GAP, spots: rows };
    const used = pieces.reduce((sum, p) => sum + p.width * p.height, 0);
    return { ...best, pieces: pieces.length, used: used / (film * best.cm), cost: price > 0 ? best.cm / 100 * price : 0 };
  }

  return { GAP, MAX_PIECES, number, plan, pack };
}));
