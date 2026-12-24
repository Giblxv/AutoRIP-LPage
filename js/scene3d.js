/* Cenas 3D da proposta do AutoRIP (o estilo está no fim de styles.css).
   1. Topo: o cabeçote anda no trilho e imprime a folha no filme, faixa por faixa,
      indo e voltando como uma impressora de verdade. Roda uma vez ao abrir; o botão
      "Imprimir de novo" repete. Com "reduzir movimento" a folha já aparece impressa.
   2. Fluxo: a pilha de camadas acompanha a etapa que está no meio da tela.
   Só mexe em variáveis CSS (transform e clip-path); um requestAnimationFrame por vez. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. Impressão no topo ----------
     Como numa DTF têxtil: o trilho fica parado e o filme sai do rolo e avança para a frente.
     A cada faixa o cabeçote vai (ou volta) de um lado ao outro; entre as faixas o filme anda
     uma faixa. A tinta começa pela ponta do filme que sai primeiro. */
  var press = document.querySelector('[data-press]');
  var world = press && press.querySelector('.press-world');
  var replay = press && press.querySelector('.replay');
  var BANDS = 7, FILM_H = 31, FILM_W = 24, BAND = FILM_H / BANDS;
  var HEAD = 5;            // linha do cabeçote, medida do topo do filme parado (--gy no CSS)
  var PASS = 560, STEP = 170, frame = 0, start = 0;
  // Avanço do filme para a faixa n ficar embaixo do cabeçote (no fim, n = BANDS: filme todo à frente).
  function feedFor(n) { return HEAD - FILM_H + (n + .5) * BAND - BAND / 2 + BAND / 2; }
  var REST = feedFor(BANDS) - BAND / 2;

  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function em(n) { return n.toFixed(2) + 'em'; }
  function set(x, feed, clip) {
    world.style.setProperty('--x', x.toFixed(4));
    world.style.setProperty('--feed', em(feed));
    world.style.setProperty('--printed', clip);
  }
  // Parte já impressa: as faixas da ponta inteiras e a faixa da vez até o cabeçote.
  function clipFor(n, edge, right) {
    var bot = FILM_H - n * BAND, top = bot - BAND, e = Math.max(0, Math.min(FILM_W, edge));
    var pts = right
      ? [[0, FILM_H], [FILM_W, FILM_H], [FILM_W, bot], [e, bot], [e, top], [0, top]]
      : [[0, FILM_H], [FILM_W, FILM_H], [FILM_W, top], [e, top], [e, bot], [0, bot]];
    return 'polygon(' + pts.map(function (p) { return em(p[0]) + ' ' + em(p[1]); }).join(', ') + ')';
  }
  function tick(t) {
    frame = 0;
    if (!start) start = t;
    var el = t - start, per = PASS + STEP, n = Math.floor(el / per);
    if (n >= BANDS) { // terminou: folha inteira impressa à frente do trilho
      set(1, REST, 'none');
      press.classList.remove('printing');
      if (replay) replay.hidden = false;
      return;
    }
    var within = el - n * per, right = n % 2 === 0, feed = feedFor(n), x, clip;
    if (within < PASS) {
      var k = ease(within / PASS);
      x = right ? k : 1 - k;
      clip = clipFor(n, 0.5 + 23 * x, right); // borda da tinta = centro do cabeçote no filme
    } else { // entre faixas: o filme anda uma faixa para a frente
      x = right ? 1 : 0;
      var to = n === BANDS - 1 ? REST : feedFor(n + 1);
      feed += (to - feed) * ease((within - PASS) / STEP);
      clip = clipFor(n, right ? FILM_W : 0, right);
    }
    set(x, feed, clip);
    frame = requestAnimationFrame(tick);
  }
  function print() {
    if (!world || calm.matches) return;
    cancelAnimationFrame(frame);
    start = 0;
    press.classList.add('printing');
    if (replay) replay.hidden = true;
    set(0, feedFor(0), clipFor(0, 0, true));
    frame = requestAnimationFrame(tick);
  }
  if (world) {
    if (replay) replay.addEventListener('click', function () { print(); press.querySelector('.press-stage').scrollIntoView({ block: 'nearest' }); });
    if (calm.matches) { if (replay) replay.hidden = true; }
    else {
      // Começa depois da primeira pintura, para não disputar com o título.
      var go = function () { setTimeout(print, 450); };
      if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
    }
    calm.addEventListener('change', function () {
      if (calm.matches) { cancelAnimationFrame(frame); frame = 0; world.removeAttribute('style'); press.classList.remove('printing'); if (replay) replay.hidden = true; }
      else if (replay) replay.hidden = false;
    });
  }

  /* ---------- 2. Camadas do fluxo ---------- */
  var layers = document.querySelector('[data-layers]');
  var steps = Array.prototype.slice.call(document.querySelectorAll('.flow .step[data-stage]'));
  if (layers && steps.length && 'IntersectionObserver' in window) {
    var current = null, label = document.querySelector('[data-layers-label]');
    // Legenda de cada etapa (texto fixo desta página; a do fim já vem no HTML).
    var labels = {
      1: 'A arte chega na pasta de entrada, do jeito que foi salva.',
      2: 'O perfil ICC da impressora converte as cores da arte.',
      3: 'A arte vira pontos de tinta: a retícula.',
      4: 'A base branca entra por baixo, um pouco menor que a arte.',
      5: label ? label.innerHTML : ''
    };
    var activate = function (step) {
      if (step === current) return;
      if (current) current.classList.remove('is-active');
      current = step;
      step.classList.add('is-active');
      var n = step.getAttribute('data-stage');
      layers.setAttribute('data-stage', n);
      if (label) label.innerHTML = labels[n];
    };
    activate(steps[0]);
    // A etapa que cruza a faixa de leitura é a da vez. No celular as camadas ficam presas
    // no alto, então a faixa fica mais para baixo, logo abaixo delas.
    var narrow = matchMedia('(max-width: 900px)').matches;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { if (entry.isIntersecting) activate(entry.target); });
    }, { rootMargin: narrow ? '-62% 0px -30% 0px' : '-46% 0px -46% 0px' });
    steps.forEach(function (s) { io.observe(s); });
  }
})();
