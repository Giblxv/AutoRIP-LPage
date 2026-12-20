/* Movimento que segue o mouse, no mesmo vocabulário do painel do AutoRIP.
   - Fundo de tinta do topo: deriva sozinho e tem paralaxe leve contra o ponteiro.
   - Captura do painel: inclina alguns graus na direção do ponteiro.
   - Etapas e grupos de recursos: a borda acende onde o ponteiro está.
   - Clique em botão: um anel abre do ponto clicado.
   Só com mouse e sem "reduzir movimento". Um único requestAnimationFrame, que para
   quando o movimento assenta e enquanto o topo está fora da tela. */
(function () {
  'use strict';
  var fine = matchMedia('(hover: hover) and (pointer: fine)');
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var root = document.documentElement;
  var hero = document.querySelector('.hero');
  var shot = document.querySelector('.hero-shot .sticker-tilt');
  var heroVisible = true, frame = 0, lit = null;
  var target = { x: 0, y: 0, tx: 0, ty: 0 }, now = { x: 0, y: 0, tx: 0, ty: 0 };
  var EASE = 0.1;

  function enabled() { return fine.matches && !calm.matches; }
  function schedule() { if (!frame && heroVisible && !document.hidden) frame = requestAnimationFrame(step); }
  function step() {
    frame = 0;
    var moving = false;
    for (var k in now) {
      var d = target[k] - now[k];
      if (Math.abs(d) > 0.001) { now[k] += d * EASE; moving = true; } else now[k] = target[k];
    }
    if (hero) {
      hero.style.setProperty('--px', now.x.toFixed(3));
      hero.style.setProperty('--py', now.y.toFixed(3));
    }
    if (shot) {
      shot.style.setProperty('--tx', (now.tx * 5).toFixed(2) + 'deg');
      shot.style.setProperty('--ty', (-now.ty * 4).toFixed(2) + 'deg');
    }
    if (moving) schedule();
  }

  function light(el, e) {
    if (el !== lit) { if (lit) lit.classList.remove('lit'); lit = el; if (el) el.classList.add('lit'); }
    if (el && e) {
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', Math.round(e.clientX - r.left) + 'px');
      el.style.setProperty('--my', Math.round(e.clientY - r.top) + 'px');
    }
  }

  function onMove(e) {
    if (!enabled()) return;
    target.x = e.clientX / innerWidth * 2 - 1;
    target.y = e.clientY / innerHeight * 2 - 1;
    // A captura só inclina com o ponteiro sobre ela; fora, volta a ficar reta.
    if (shot) {
      var r = shot.getBoundingClientRect();
      var over = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      target.tx = over ? (e.clientX - r.left) / r.width * 2 - 1 : 0;
      target.ty = over ? (e.clientY - r.top) / r.height * 2 - 1 : 0;
    }
    light(e.target.closest ? e.target.closest('.step, .group') : null, e);
    schedule();
  }
  function onLeave() { target.x = target.y = target.tx = target.ty = 0; light(null); schedule(); }

  function onDown(e) {
    if (!enabled() || e.button !== 0) return;
    var b = e.target.closest ? e.target.closest('.btn, button, .dock-toggle, .nav-buy') : null;
    if (!b || b.disabled) return;
    var ring = document.createElement('i');
    ring.className = 'tap-ring';
    ring.setAttribute('aria-hidden', 'true');
    ring.style.left = e.clientX + 'px';
    ring.style.top = e.clientY + 'px';
    ring.addEventListener('animationend', function () { ring.remove(); }, { once: true });
    setTimeout(function () { ring.remove(); }, 800);
    document.body.appendChild(ring);
  }

  function sync() {
    root.classList.toggle('motion-on', enabled());
    if (!enabled()) { onLeave(); }
  }

  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      heroVisible = entries[0].isIntersecting;
      if (heroVisible) schedule();
    }).observe(hero);
  }
  sync();
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', onDown, { passive: true });
  root.addEventListener('pointerleave', onLeave);
  addEventListener('blur', onLeave);
  document.addEventListener('visibilitychange', function () { if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0; } });
  [fine, calm].forEach(function (q) { q.addEventListener('change', sync); });
})();
