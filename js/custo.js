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

  // Quantas peças inteiras cabem num metro de rolo, e quanto cada uma precisa render.
  function showPiece(perMeter) {
    $('custo-peca').hidden = !perMeter;
    const [width, height, roll] = ['peca-largura', 'peca-altura', 'peca-filme'].map((id) => {
      const text = $(id).value.trim(), value = film.number(text);
      $(id).toggleAttribute('aria-invalid', text !== '' && !(value > 0 && value <= 300));
      return value;
    });
    const typed = $('peca-largura').value.trim() && $('peca-altura').value.trim(), plan = typed ? film.plan({ film: roll, width, height, copies: 200 }) : null;
    if (!typed) { $('peca-resposta').textContent = 'Digite o tamanho da peça.'; return; }
    if (!plan) { $('peca-resposta').textContent = 'Confira as medidas: a peça precisa caber na largura do filme.'; return; }
    // Peça mais comprida que um metro ocupa a fileira dela; as outras dividem o metro.
    const each = plan.perMeter ? perMeter / plan.perMeter : perMeter * (plan.height + film.GAP) / 100 / plan.across;
    $('peca-resposta').textContent = plan.perMeter ? `Cabem ${plan.perMeter} por metro${plan.rotated ? ', com a arte girada' : ''}: cobre pelo menos ${reais(each)} por peça.` : `Cada uma gasta ${(plan.height / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} m: cobre pelo menos ${reais(each)} por peça.`;
  }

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
    showPiece(ready ? result.price : 0);
    $('custo-loja').hidden = !ready;
    if (ready) $('custo-loja').href = `conferir-arte.html#preco=${encodeURIComponent(result.price.toFixed(2).replace('.', ','))}`;
  }
  box.hidden = false;
  [...Object.values(fields), 'peca-largura', 'peca-altura', 'peca-filme'].forEach((id) => $(id).addEventListener('input', show));
  show();
})();
