/*
 * Frases da página que dependem do que a versão LANÇADA do programa sabe fazer.
 *
 * Cada troca tem o texto de antes e o de depois. A sincronização olha o código da versão lançada
 * e deixa na página o texto certo; se a versão for retirada do ar, o texto volta.
 * Assim a página não promete o que ninguém recebe, nem nega o que já existe.
 */
'use strict';

const SWAPS = [
  // O programa passou a tirar fundo de uma cor só.
  { file: 'autorip/art_tools.py', page: 'index.html',
    before: '<li>Não remove o fundo da arte</li>',
    after: '<li>Não recorta foto nem fundo com desenho: tira só fundo de uma cor</li>' },
  { file: 'autorip/art_tools.py', page: 'index.html',
    before: '<p>Não. O branco é montado pela transparência do arquivo: uma arte com fundo opaco sai com o fundo. Use PNG ou TIFF com fundo transparente de verdade. Na dúvida, <a href="conferir-arte.html">confira a sua arte aqui</a>.</p>',
    after: '<p>Tira quando ele é de uma cor só, como o branco de um JPEG: ao enviar, ou no botão Ajustar do painel. Foto e fundo com desenho precisam ser recortados antes. Na dúvida, <a href="conferir-arte.html">confira a sua arte aqui</a>.</p>' },
  { file: 'autorip/art_tools.py', page: 'guia.html',
    before: 'com o fundo removido: o AutoRIP não tira fundo.',
    after: 'com o fundo removido, ou use o botão Ajustar do painel, que tira fundo de uma cor só.' },
  { file: 'autorip/art_tools.py', page: 'index.html',
    before: 'Arte em pé é deitada para usar a largura da folha, quando cabe.</li>\n',
    after: 'Arte em pé é deitada para usar a largura da folha, quando cabe.</li>\n            <li><strong>Ajuste no painel.</strong> Tira fundo de uma cor só, corta a sobra vazia e tira o preto para camiseta preta.</li>\n' },
  // A folha planejada passou a virar um arquivo só, direto na fila de RIP.
  { file: 'autorip/sheet_compose.py', page: 'index.html',
    before: 'O AutoRIP encaixa até 100 peças numa folha de até 58 cm, mostra o aproveitamento e exporta a prévia em SVG e o plano em JSON.</p>',
    after: 'O AutoRIP encaixa até 300 peças numa folha de até 58 cm, mostra o aproveitamento e manda a folha pronta para o RIP, num arquivo só.</p>' },
  { file: 'autorip/sheet_compose.py', page: 'index.html',
    before: '<p class="quiet">As artes continuam na pasta. O planejamento não manda nada para a impressora.</p>',
    after: '<p class="quiet">Depois de montada a folha, as artes usadas vão para Concluídos, se você quiser. A impressão continua no PrintExp.</p>' },
  // Clientes, valores e rolo.
  { file: 'autorip/config.py', has: 'sale_minimum', page: 'index.html',
    before: 'reimprima e baixe o relatório do dia em CSV.</li>\n',
    after: 'reimprima e baixe o relatório do dia em CSV.</li>\n            <li><strong>Cliente e valor em cada trabalho.</strong> Busque por cliente, veja quanto cobrar e quantos metros restam no rolo.</li>\n' },
  { file: 'autorip/backup.py', page: 'index.html',
    before: 'confere o instalador e só instala quando você mandar.</li>\n',
    after: 'confere o instalador e só instala quando você mandar.</li>\n            <li><strong>Cópia de segurança.</strong> Configurações e relatórios guardados toda semana, prontos para outro computador.</li>\n' },
];

/** Deixa em cada página o texto que vale para a versão lançada. `read(file)` devolve o conteúdo ou null. */
async function adapt(pages, read) {
  const known = new Map();
  for (const swap of SWAPS) {
    if (!known.has(swap.file)) known.set(swap.file, await read(swap.file));
    const source = known.get(swap.file), ready = source !== null && (!swap.has || source.includes(swap.has));
    const html = pages[swap.page], done = html.includes(swap.after);
    if (!done && !html.includes(swap.before)) {            // reescrito à mão: vale o texto de quem escreveu
      console.warn(`Aviso: em ${swap.page}, este texto foi reescrito e não troca mais sozinho: ${swap.before.slice(0, 60)}`);
      continue;
    }
    if (ready !== done) pages[swap.page] = ready ? html.replace(swap.before, () => swap.after) : html.replace(swap.after, () => swap.before);
  }
  return pages;
}

module.exports = { SWAPS, adapt };
