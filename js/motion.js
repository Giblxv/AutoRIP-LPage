/* Movimento que segue o mouse, no mesmo vocabulário do painel do AutoRIP.
   - Fundo de tinta do topo e luzes do fundo: derivam sozinhos e têm paralaxe leve contra o ponteiro.
   - Captura do painel: inclina alguns graus na direção do ponteiro.
   - Grupos de recursos: a borda acende onde o ponteiro está.
   - Clique em botão: um anel abre do ponto clicado.
   Só com mouse e sem "reduzir movimento". Um único requestAnimationFrame, que para
   quando o movimento assenta e enquanto o topo está fora da tela. */
(function () {
  'use strict';
  var fine = matchMedia('(hover: hover) and (pointer: fine)');
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var root = document.documentElement;
  var hero = document.querySelector('.hero');
  var shot = document.querySelector('.panel-shot .sticker-tilt');
  var aurora = document.querySelector('.aurora');
  var heroVisible = true, frame = 0, lit = null, last = 0;
  var target = { x: 0, y: 0, tx: 0, ty: 0 }, now = { x: 0, y: 0, tx: 0, ty: 0 };
  // Amortecimento por tempo (não por quadro): o mesmo deslize a 60, 120 ou 144 Hz.
  // TAU = tempo para percorrer ~63% do caminho; ~0,6 s para assentar.
  var TAU = 140;

  function enabled() { return fine.matches && !calm.matches; }
  function schedule() { if (!frame && !document.hidden) frame = requestAnimationFrame(step); }
  function step(t) {
    frame = 0;
    var dt = last ? Math.min(t - last, 64) : 16;
    last = t;
    var k = 1 - Math.exp(-dt / TAU), moving = false;
    for (var key in now) {
      var d = target[key] - now[key];
      if (Math.abs(d) > 0.0005) { now[key] += d * k; moving = true; } else now[key] = target[key];
    }
    if (aurora) {
      aurora.style.setProperty('--ax', now.x.toFixed(3));
      aurora.style.setProperty('--ay', now.y.toFixed(3));
    }
    if (hero && heroVisible) {
      hero.style.setProperty('--px', now.x.toFixed(3));
      hero.style.setProperty('--py', now.y.toFixed(3));
    }
    if (shot) {
      shot.style.setProperty('--tx', (now.tx * 5).toFixed(2) + 'deg');
      shot.style.setProperty('--ty', (-now.ty * 4).toFixed(2) + 'deg');
    }
    if (moving) schedule(); else last = 0;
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
      // Medida da captura guardada: recalcula só depois de rolar ou redimensionar,
      // e não a cada movimento do mouse (evita recalcular o layout a todo instante).
      var r = shotRect || (shotRect = shot.getBoundingClientRect());
      var over = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      target.tx = over ? (e.clientX - r.left) / r.width * 2 - 1 : 0;
      target.ty = over ? (e.clientY - r.top) / r.height * 2 - 1 : 0;
    }
    light(e.target.closest ? e.target.closest('.group') : null, e);
    schedule();
  }
  var shotRect = null;
  function forgetRect() { shotRect = null; }
  addEventListener('scroll', forgetRect, { passive: true });
  addEventListener('resize', forgetRect);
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
  // Sem rolagem ligada à animação (Firefox): o mesmo 3D ao aparecer na tela, uma vez.
  if (!calm.matches && !(window.CSS && CSS.supports('animation-timeline: view()')) && 'IntersectionObserver' in window) {
    var cards = document.querySelectorAll('.panel .sticker, .feature-groups .group, .showcase .sticker, .mobile .phone, .releases .release, .faq-list details');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    Array.prototype.forEach.call(cards, function (el, i) {
      var r = el.getBoundingClientRect();
      if (r.top < innerHeight) return; // já na tela ao abrir: fica como está
      el.classList.add('reveal3d');
      el.style.transitionDelay = (i % 5) * 60 + 'ms';
      io.observe(el);
    });
  }
  sync();
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', onDown, { passive: true });
  root.addEventListener('pointerleave', onLeave);
  addEventListener('blur', onLeave);
  document.addEventListener('visibilitychange', function () { if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0; } });
  [fine, calm].forEach(function (q) { if (q.addEventListener) q.addEventListener('change', sync); else if (q.addListener) q.addListener(sync); });
})();
