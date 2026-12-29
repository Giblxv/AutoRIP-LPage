/*
 * "Quanto cobrar pelo metro de DTF?": soma o que cada metro gasta e devolve o preço com a margem escolhida.
 * A conta é uma função pura, testada em tests/custo.test.cjs.
 */
'use strict';
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.AutoRIPCusto = api;
})(typeof self !== 'undefined' ? self : this, () => {
  /**
   * Por metro de rolo: filme (R$), tinta (mL e R$ por litro), pó (g e R$ por kg), trabalho (R$/hora e metros/hora) e outros.
   * `waste` é a parte do rolo que se perde; `margin` é quanto do preço sobra depois do custo. Ambos em %.
   */
  function price({ film = 0, inkMl = 0, inkLiter = 0, powderG = 0, powderKg = 0, hour = 0, speed = 0, other = 0, waste = 0, margin = 0 }) {
    const values = [film, inkMl, inkLiter, powderG, powderKg, hour, speed, other, waste, margin];
    if (!values.every((value) => Number.isFinite(value) && value >= 0) || waste > 90 || margin > 95) return null;
    const parts = { film, ink: inkMl * inkLiter / 1000, powder: powderG * powderKg / 1000, work: speed > 0 ? hour / speed : 0, other };
    const good = Object.values(parts).reduce((sum, value) => sum + value, 0);
    const cost = good / (1 - waste / 100), total = cost / (1 - margin / 100);
    return { parts: { ...parts, waste: cost - good }, cost, price: total, profit: total - cost };
  }
  return { price };
});

if (typeof document !== 'undefined') (() => {
  const $ = (id) => document.getElementById(id), box = $('custo'), film = window.AutoRIPFilm;
  if (!box || !film) return;
  const reais = (value) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const fields = { film: 'custo-filme', inkMl: 'custo-tinta-ml', inkLiter: 'custo-tinta-litro', powderG: 'custo-po-g', powderKg: 'custo-po-kg', hour: 'custo-hora', speed: 'custo-metros', other: 'custo-outros', waste: 'custo-perda', margin: 'custo-margem' };
  const NAMES = { film: 'Filme', ink: 'Tinta', powder: 'Pó', work: 'Trabalho', other: 'Outros', waste: 'Perda' };

  function show() {
    const values = {};
    let bad = false;
    for (const [key, id] of Object.entries(fields)) {
      const text = $(id).value.trim(), value = text ? film.number(text) : 0, wrong = !(value >= 0) || (key === 'waste' && value > 90) || (key === 'margin' && value > 95);
      $(id).toggleAttribute('aria-invalid', wrong);
      bad = bad || wrong;
      values[key] = value;
    }
    const half = values.hour > 0 && !(values.speed > 0), result = bad ? null : window.AutoRIPCusto.price(values), ready = Boolean(result && result.cost > 0);
    $('custo-partes').replaceChildren(...(ready ? Object.entries(result.parts).filter(([, value]) => value >= .005) : []).map(([key, value]) => {
      const item = document.createElement('li'), name = document.createElement('span'), money = document.createElement('b');
      name.textContent = NAMES[key];
      money.textContent = reais(value);
      item.append(name, ' ', money);
      return item;
    }));
    $('custo-resposta').textContent = bad ? 'Confira o campo marcado: só números. Perda até 90% e margem até 95%.'
      : !ready ? 'Preencha pelo menos o preço do filme para ver o resultado.'
        : `Cobre ${reais(result.price)} por metro. Ele custa ${reais(result.cost)} e sobram ${reais(result.profit)}.${half ? ' O trabalho ficou de fora: falta dizer quantos metros por hora.' : ''}`;
    $('custo-loja').hidden = !ready;
    if (ready) $('custo-loja').href = `conferir-arte.html#preco=${encodeURIComponent(result.price.toFixed(2).replace('.', ','))}`;
  }
  box.hidden = false;
  Object.values(fields).forEach((id) => $(id).addEventListener('input', show));
  show();
})();
