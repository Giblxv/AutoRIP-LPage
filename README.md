# AutoRIP — landing page

Página de vendas do [AutoRIP](https://github.com/Giblxv/Autorip), o RIP automático para DTF e DTF UV.
Publicada em <https://giblxv.github.io/AutoRIP-LPage/>.

A identidade visual é a do próprio painel do programa (tema *Looney Psychedelic*):
roxo tinta `#0d071a`, ciano `#00f5d4`, magenta `#ff2a85`, amarelo `#ffe600`, botões
"adesivo" com contorno preto e sombra dura, os anéis CMY da marca e o fundo de tinta
do instalador. Títulos em Bricolage Grotesque e texto em Inter (fontes OFL, servidas
pelo próprio site, sem Google Fonts).

## Cenas em 3D

`js/scene3d.js` e o fim de `styles.css` desenham duas cenas em CSS 3D, sem biblioteca:

- **Topo:** como numa DTF têxtil, o trilho fica parado e o filme sai do rolo e avança a
  cada passada do cabeçote, que imprime as folhas faixa por faixa. Roda em loop, para fora da tela e tem o botão "Pausar animação".
- **O que acontece com cada arte:** uma arte de exemplo em camadas fica presa ao lado
  das etapas e muda conforme a etapa lida (arte, perfil ICC, retícula, branco e os
  canais do PRT).

Com "reduzir movimento" ligado no sistema, a folha já aparece impressa e as camadas
trocam sem animação. A arte de exemplo está no `<svg class="defs">` do `index.html`.

## Privacidade

`privacidade.html` diz o que a página faz com os dados de quem visita. Se um dia entrar
formulário, estatística, pixel de anúncio ou cookie, atualize essa página antes.

## Contatos (WhatsApp, Instagram, Facebook)

Edite `js/config.js`:

```js
whatsapp: '5511953336229',
instagram: 'https://www.instagram.com/seu_perfil',
facebook: 'https://www.facebook.com/sua_pagina',
```

O número também está escrito nas páginas e no `styles.css`, para o contato funcionar sem
JavaScript. Depois de trocar em `js/config.js`, rode `npm run lint`: ele aponta cada
lugar que ainda tem o número antigo.

Um perfil vazio esconde o botão. Os botões aparecem no topo, no fim da página e no
botão flutuante "Falar com a gente". O WhatsApp abre com mensagem pronta (comprar ou
pedir demonstração), também editável no mesmo arquivo.

## Como o site acompanha o programa

São três camadas, da mais rápida para a mais completa:

A página só anuncia versão **lançada** (com release publicada no GitHub). O README do `main`
do programa pode já falar da próxima, que ninguém consegue instalar ainda.

1. **No navegador do visitante** (`script.js`): ao abrir a página, ela pergunta ao GitHub qual
   é a última release do `Giblxv/Autorip`. Se for mais nova que a do último build, lê o README
   dessa release e troca a versão, a data e a lista de novidades na hora.
2. **A cada 6 horas** (`.github/workflows/pages.yml`): o GitHub Actions baixa a
   última versão lançada, roda `tools/sync-program.cjs` (versão, data e novidades no `index.html`
   e em `data/program.json`), sobe o painel real com artes de exemplo e tira capturas
   novas (`tools/capture/`), grava no `main` e publica no Pages.
3. **Na hora de uma release (opcional)**: no repositório do AutoRIP, um passo que
   dispara o evento `autorip-atualizado` publica o site sem esperar as 6 horas:

   ```yaml
   - name: Avisar a landing page
     run: |
       curl -fsS -X POST \
         -H "Authorization: Bearer ${{ secrets.LANDING_DISPATCH_TOKEN }}" \
         -H "Accept: application/vnd.github+json" \
         https://api.github.com/repos/Giblxv/AutoRIP-LPage/dispatches \
         -d '{"event_type":"autorip-atualizado"}'
   ```

   `LANDING_DISPATCH_TOKEN` é um token fino com permissão *Contents: write* só neste
   repositório.

A lista de novidades vem da seção **Histórico recente** do README do programa
(linhas `- **0.8.x:** Título: detalhes [Notas](...)`). Mantenha esse formato. A página mostra
uma frase por versão: a de `FOR_BUYERS`, em `js/program.js`, escrita para quem compra, ou,
se não houver, o título da linha (o trecho antes dos dois-pontos).
Os testes desse leitor (`npm test`) rodam antes de cada publicação.

## Imagens e desempenho

- As capturas têm uma versão menor (`-720`, `-560`, `-400`) usada no celular
  (`srcset`). `tools/capture/optimize.py` gera as duas; `tools/capture/dims.py`
  acerta `width`/`height` no HTML depois de cada captura.
- O fundo do topo é `images/backdrop.avif` (com `backdrop.webp` de reserva).
- As fontes já vêm recortadas: Bricolage só no peso 800 e Inter de 400 a 800,
  ambas com Latin-1. Se for usar outro peso, gere a fonte de novo.

## Testes da página

`npm run test:site` roda `tools/e2e/site-test.cjs` 5 vezes. Cada rodada confere os arquivos
(HTML, SEO, dados estruturados, links, build, peso) e abre a página num Chromium em 6 larguras
de tela, com e sem "reduzir movimento": rolagem lateral, animações, teclado, contraste, área de
toque, imagens e erros no console. Precisa do Playwright (`npm i --no-save playwright@1` e
`npx playwright install chromium`); `CHROMIUM_PATH` aponta outro Chromium. O histórico das
rodadas de melhoria está em `docs/melhorias.md`.

## Busca e compartilhamento

- `index.html` tem dados estruturados do programa (versão, data, requisitos e recursos) e das
  dúvidas. A sincronização atualiza a versão, a data e as dúvidas sozinha.
- `sitemap.xml` lista as duas páginas e as capturas do painel.

## Estrutura

- `index.html`, `privacidade.html`, `404.html`: as páginas.
- `styles.css`: todo o visual, incluindo as cenas 3D (feitas só com CSS).
- `script.js`: menu, botão flutuante do WhatsApp, pedido pronto, dúvidas e capturas ampliadas.
- `js/config.js`: número do WhatsApp, perfis e mensagens prontas. É o único arquivo para editar contatos.
- `js/program.js`: lê a última release e o README dela (versão, data e novidades). Roda no navegador e no Node.
- `js/scene3d.js`: impressão do topo e camadas da arte. `js/motion.js`: movimentos leves ao rolar.
- `tools/`: sincronização com o programa, capturas, testes da página e checagem do código.

## Comandos

```bash
npm test              # testes do leitor de novidades
npm run sync          # lê a última versão lançada no GitHub
npm run sync:local    # lê ../Autorip, que precisa estar na última versão lançada
npm run capture       # tira capturas do painel de ../Autorip (requer Python + Playwright)
npm run lint     # checagem do código (sintaxe, 'use strict', variáveis CSS)
npm run check    # lint, testes de unidade e as 5 rodadas no navegador
npm run build         # gera dist/
npm run dev           # build + servidor em http://localhost:3000
```

A raiz do repositório também é publicável como está (modo "deploy from branch").
Hoje o Pages está publicando a raiz do `main`. Para publicar só a pasta `dist/`
(sem README, ferramentas e testes), troque em *Settings → Pages → Source* para
**GitHub Actions**: o workflow já faz o build e a publicação.
