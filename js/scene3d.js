/* Cenas 3D da proposta do AutoRIP (o estilo está no fim de styles.css).
   1. Topo: como numa DTF têxtil, o filme sai do rolo e avança enquanto o cabeçote imprime
      as folhas faixa por faixa, indo e voltando. Roda em loop, com botão para pausar.
      Com "reduzir movimento" a folha já aparece impressa e parada.
   2. Fluxo: a pilha de camadas acompanha a etapa que está no meio da tela.
   Só mexe em variáveis CSS (transform e clip-path); um requestAnimationFrame por vez. */
(function () {
  'use strict';
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  // Safari antigo (até o 13) só tem addListener nas media queries.
  function onChange(q, fn) { if (q.addEventListener) q.addEventListener('change', fn); else if (q.addListener) q.addListener(fn); }

  /* ---------- 1. Impressão no topo ----------
     Como numa DTF têxtil: o trilho fica parado e o filme sai do rolo e avança sem parar.
     A cada faixa o cabeçote vai (ou volta) de um lado ao outro; entre as faixas o filme anda
     uma faixa. O filme tem duas folhas iguais em sequência: quando a de trás fica pronta, ela
     está exatamente onde a da frente estava, e o ciclo recomeça sem emenda.
     Roda em loop; para fora da tela, com a aba escondida e no botão "Pausar animação". */
  var press = document.querySelector('[data-press]');
  var world = press && press.querySelector('.press-world');
  var toggle = press && press.querySelector('.replay');
  var BANDS = 7, FILM_H = 31, FILM_W = 24, BAND = FILM_H / BANDS;
  var HEAD = 5;            // linha do cabeçote, medida do topo do filme parado (--gy no CSS)
  var PASS = 560, STEP = 170, PER = PASS + STEP, CYCLE = BANDS * PER;
  var frame = 0, last = 0, clock = 0, paused = false, visible = true, unpark = 0;
  // Avanço do filme para a faixa n (contada a partir da ponta da folha) ficar sob o cabeçote.
  function feedFor(n) { return HEAD - FILM_H + (n + .5) * BAND; }

  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  // Arredonda para 0,05 em: mudança menor que isso não aparece e não vale redesenhar.
  function em(n) { return (Math.round(n * 20) / 20).toFixed(2) + 'em'; }
  // Só escreve no estilo o que mudou: menos trabalho para o navegador a cada quadro.
  var prev = {};
  function put(name, value) { if (prev[name] !== value) { prev[name] = value; world.style.setProperty(name, value); } }
  function set(x, feed, clip) {
    put('--x', x.toFixed(4));
    put('--feed', em(feed));
    put('--printed', clip);
  }
  // Parte já impressa da folha de trás: as faixas da ponta inteiras e a da vez até o cabeçote.
  function clipFor(n, edge, right) {
    var bot = FILM_H - n * BAND, top = bot - BAND, e = Math.max(0, Math.min(FILM_W, edge));
    var pts = right
      ? [[0, FILM_H], [FILM_W, FILM_H], [FILM_W, bot], [e, bot], [e, top], [0, top]]
      : [[0, FILM_H], [FILM_W, FILM_H], [FILM_W, top], [e, top], [e, bot], [0, bot]];
    return 'polygon(' + pts.map(function (p) { return em(p[0]) + ' ' + em(p[1]); }).join(', ') + ')';
  }
  function draw(time) {
    var el = time % CYCLE, n = Math.floor(el / PER), within = el - n * PER;
    var right = n % 2 === 0, feed = feedFor(n), x, clip;
    if (within < PASS) {
      var k = ease(within / PASS);
      x = right ? k : 1 - k;
      clip = clipFor(n, 0.5 + 23 * x, right); // borda da tinta = centro do cabeçote no filme
    } else { // entre faixas: o filme anda uma faixa para a frente
      x = right ? 1 : 0;
      feed += BAND * ease((within - PASS) / STEP);
      clip = clipFor(n, right ? FILM_W : 0, right);
    }
    set(x, feed, clip);
  }
  function running() { return !paused && visible && !document.hidden && !calm.matches; }
  function tick(t) {
    frame = 0;
    clock += last ? Math.min(t - last, 64) : 0;
    last = t;
    draw(clock);
    if (running()) frame = requestAnimationFrame(tick);
  }
  function resume() {
    if (frame || !world || !running()) return;
    last = 0;
    press.classList.add('is-printing');
    frame = requestAnimationFrame(tick);
  }
  function stop() { if (frame) cancelAnimationFrame(frame); frame = 0; if (press) press.classList.remove('is-printing'); }
  function setPaused(p) {
    paused = p;
    // O texto do botão diz o que ele faz agora (sem aria-pressed, para não dizer duas vezes).
    toggle.dataset.state = p ? 'pausado' : 'rodando';
    toggle.querySelector('.replay-label').textContent = p ? 'Continuar animação' : 'Pausar animação';
    // Pausado, o cabeçote vai descansar na estação de limpeza; ao continuar, volta suave.
    clearTimeout(unpark);
    press.classList.toggle('is-parked', p);
    if (!p && !calm.matches) { press.classList.add('is-unparking'); unpark = setTimeout(function () { press.classList.remove('is-unparking'); }, 520); }
    if (p) stop(); else resume();
    // Lembra a escolha enquanto a aba estiver aberta (recarregar não volta a animar).
    try { sessionStorage.setItem('autorip-anim', p ? 'pausado' : 'rodando'); } catch (e) { /* armazenamento bloqueado */ }
  }

  if (world && toggle) {
    toggle.addEventListener('click', function () { setPaused(!paused); });
    // Quem pediu economia de dados ou está em rede 2G começa com a animação pausada.
    var conn = navigator.connection || {};
    if (conn.saveData || /2g/.test(conn.effectiveType || '')) { setPaused(true); document.documentElement.classList.add('save-data'); }
    else {
      var saved = null;
      try { saved = sessionStorage.getItem('autorip-anim'); } catch (e) { /* armazenamento bloqueado */ }
      if (saved === 'pausado') setPaused(true);
    }
    if (!calm.matches) {
      toggle.hidden = false;
      draw(0);
      // Começa depois da primeira pintura, para não disputar com o título.
      var go = function () { setTimeout(resume, 450); };
      if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) resume(); else stop();
      }).observe(press);
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else resume(); });
    onChange(calm, function () {
      if (calm.matches) { stop(); world.removeAttribute('style'); prev = {}; toggle.hidden = true; }
      else { toggle.hidden = false; resume(); }
    });
  }

  /* ---------- 2. Camadas do fluxo ---------- */
  var layers = document.querySelector('[data-layers]');
  var steps = Array.prototype.slice.call(document.querySelectorAll('.flow .step[data-stage]'));
  if (layers && steps.length) {
    var current = null, label = document.querySelector('[data-layers-label]'), stepChip = document.querySelector('[data-layers-step]');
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
      if (current) { current.classList.remove('is-active'); current.removeAttribute('aria-current'); }
      current = step;
      step.classList.add('is-active');
      step.setAttribute('aria-current', 'step');
      var n = step.getAttribute('data-stage');
      layers.setAttribute('data-stage', n);
      if (label) label.innerHTML = labels[n];
      if (stepChip) {
        stepChip.textContent = 'Etapa ' + n + ' de ' + steps.length;
        stepChip.classList.remove('pop'); void stepChip.offsetWidth; stepChip.classList.add('pop');
      }
    };
    activate(steps[0]);
    // A etapa da vez é a que está na linha de leitura (meio da tela; no celular, logo
    // abaixo das camadas presas no alto). Conta na rolagem, uma vez por quadro, para não
    // pular etapa quando a página desce rápido.
    var pending = 0;
    function pick() {
      pending = 0;
      var line = innerHeight * (innerWidth <= 900 ? 0.66 : 0.5), best = null, dist = Infinity;
      for (var i = 0; i < steps.length; i++) {
        var r = steps[i].getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        var d = r.top > line ? r.top - line : (r.bottom < line ? line - r.bottom : 0);
        if (d < dist) { dist = d; best = steps[i]; }
      }
      if (best) activate(best);
    }
    function schedulePick() { if (!pending) pending = requestAnimationFrame(pick); }
    // Só acompanha a rolagem enquanto a seção está perto da tela.
    var listening = false;
    function listen(on) {
      if (on === listening) return;
      listening = on;
      if (on) { addEventListener('scroll', schedulePick, { passive: true }); addEventListener('resize', schedulePick); schedulePick(); }
      else { removeEventListener('scroll', schedulePick); removeEventListener('resize', schedulePick); }
    }
    var flow = layers.closest('section') || document.body;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { listen(entries[0].isIntersecting); }, { rootMargin: '200px 0px' }).observe(flow);
    } else listen(true);
    pick();

    // Com mouse, a pilha de camadas gira alguns graus seguindo o ponteiro; ao sair, volta.
    var fine = matchMedia('(hover: hover) and (pointer: fine)');
    var lx = 0, lxTarget = 0, lxFrame = 0;
    function lxStep() {
      lxFrame = 0;
      lx += (lxTarget - lx) * 0.18;
      if (Math.abs(lxTarget - lx) < 0.002) lx = lxTarget;
      layers.style.setProperty('--lx', lx.toFixed(3));
      if (lx !== lxTarget) lxFrame = requestAnimationFrame(lxStep);
    }
    function lxTo(v) { lxTarget = v; if (!lxFrame) lxFrame = requestAnimationFrame(lxStep); }
    layers.addEventListener('pointermove', function (e) {
      if (!fine.matches || calm.matches) return;
      var r = layers.getBoundingClientRect();
      lxTo(Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1)));
    }, { passive: true });
    layers.addEventListener('pointerleave', function () { lxTo(0); });
  }
})();
