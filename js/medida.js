/* "Quantos pixels a arte precisa ter?": centímetros viram pixels a 300 dpi. */
'use strict';
(() => {
  const $ = (id) => document.getElementById(id), film = window.AutoRIPFilm, box = $('medida');
  if (!box || !film) return;
  const width = $('medida-largura'), height = $('medida-altura');
  const pixels = (cm, dpi) => Math.round(cm / 2.54 * dpi).toLocaleString('pt-BR');
  function show() {
    const sides = [width, height].map((field) => {
      const value = film.number(field.value), good = value > 0 && value <= 300;
      field.toggleAttribute('aria-invalid', !good);
      return good ? value : 0;
    });
    $('medida-resposta').textContent = sides.every(Boolean)
      ? `${sides.map((side) => pixels(side, 300)).join(' × ')} pixels a 300 dpi. Abaixo de ${sides.map((side) => pixels(side, 150)).join(' × ')}, a borda serrilha.`
      : 'Digite a largura e a altura em centímetros, de 1 a 300. Exemplo: 28,5.';
  }
  box.hidden = false;
  [width, height].forEach((field) => field.addEventListener('input', show));
  box.querySelectorAll('[data-largura]').forEach((button) => button.addEventListener('click', () => {
    width.value = button.dataset.largura;
    height.value = button.dataset.altura;
    show();
  }));
  show();
})();
