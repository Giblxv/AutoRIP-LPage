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

  return { GAP, number, plan };
}));
