/* A cena do topo gira alguns graus seguindo o mouse, como se a mesa estivesse na sua frente.
   É o único movimento ligado ao ponteiro na página: o resto fica parado, para a atenção ir para
   a impressão e as camadas. Só com mouse e sem "reduzir movimento". Um único
   requestAnimationFrame, que para quando o movimento assenta e enquanto o topo está fora da tela. */
(function () {
  'use strict';
  var fine = matchMedia('(hover: hover) and (pointer: fine)');
  var calm = matchMedia('(prefers-reduced-motion: reduce)');
  var hero = document.querySelector('.hero');
  if (!hero) return;
  var heroVisible = true, frame = 0, last = 0;
  var target = { x: 0, y: 0 }, now = { x: 0, y: 0 };
  // Amortecimento por tempo (não por quadro): o mesmo deslize a 60, 120 ou 144 Hz.
  var TAU = 140;

  function enabled() { return fine.matches && !calm.matches; }
  function schedule() { if (!frame && !document.hidden && heroVisible) frame = requestAnimationFrame(step); }
  function step(t) {
    frame = 0;
    var dt = last ? Math.min(t - last, 64) : 16;
    last = t;
    var k = 1 - Math.exp(-dt / TAU), moving = false;
    for (var key in now) {
      var d = target[key] - now[key];
      if (Math.abs(d) > 0.0005) { now[key] += d * k; moving = true; } else now[key] = target[key];
    }
    hero.style.setProperty('--px', now.x.toFixed(3));
    hero.style.setProperty('--py', now.y.toFixed(3));
    if (moving) schedule(); else last = 0;
  }
  function onMove(e) {
    if (!enabled()) return;
    target.x = e.clientX / innerWidth * 2 - 1;
    target.y = e.clientY / innerHeight * 2 - 1;
    schedule();
  }
  function onLeave() { target.x = target.y = 0; schedule(); }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      heroVisible = entries[0].isIntersecting;
      if (heroVisible) schedule();
    }).observe(hero);
  }
  addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  addEventListener('blur', onLeave);
  document.addEventListener('visibilitychange', function () { if (document.hidden && frame) { cancelAnimationFrame(frame); frame = 0; } });
  [fine, calm].forEach(function (q) { var f = function () { if (!enabled()) onLeave(); }; if (q.addEventListener) q.addEventListener('change', f); else if (q.addListener) q.addListener(f); });
})();
