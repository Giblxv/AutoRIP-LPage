# Rodadas de melhorias da landing page

Cada rodada traz 15 melhorias. Depois de aplicar, a bateria `npm run test:site`
(`tools/e2e/site-test.cjs`) roda 5 vezes seguidas e precisa passar em todas, sem
nenhuma falha. A bateria testa arquivos (HTML, SEO, JSON-LD, links, build) e a página
num navegador de verdade em 6 larguras de tela (320 a 1440 px), com e sem "reduzir movimento".

## Resumo

| Rodada | Tema | Testes |
| --- | --- | --- |
| 1 | Base de testes, acessibilidade e SEO | 5 de 5 |
| 2 | Topo | 5 de 5 |
| 3 | Camadas e etapas | 5 de 5 |
| 4 | Painel, recursos, planejador e celular | 1 falha na primeira série, corrigida; depois 10 de 10 |
| 5 | Novidades, aviso e dúvidas | 5 de 5 |
| 6 | Privacidade, 404 e cabeçalho | 5 de 5 |
| 7 | Desempenho e bateria | 5 de 5 |
| 8 | Acessibilidade a fundo | 5 de 5 |
| 9 | Busca, compartilhamento e documentação | 5 de 5 |
| 10 | Acabamento do 3D e do movimento | 5 de 5 |
| 11 | Celular e telas pequenas | 5 de 5 |
| 12 | Qualidade do código e checagem automática | 5 de 5 |
| 13 | Textos e clareza para quem compra | 5 de 5 |
| 14 | Robustez (sem JavaScript, rede ruim, navegadores antigos) | 5 de 5 |
| 15 | Revisão final | 5 de 5 |

## O que depende do dono do AutoRIP

Itens do checklist de publicação que só o Gabriel pode decidir ou fornecer:

- Termos de uso e política de reembolso.
- Dados da empresa para o rodapé (razão social, CNPJ e contato).
- Confirmar a frase da página de privacidade: "Usamos o seu número e a sua mensagem só para responder sobre o AutoRIP."
- Perfis de Instagram e Facebook, se quiser os botões (vazios hoje; o texto da página não cita esses canais).

## Rodada 1: base de testes, acessibilidade e SEO

1. Bateria de testes de ponta a ponta no repositório (`npm run test:site`).
2. Perguntas das Dúvidas com área de toque de pelo menos 44 px no celular.
3. Página de privacidade no sitemap.
4. Página de privacidade com prévia própria ao ser compartilhada (Open Graph).
5. Etapa da vez marcada para leitores de tela (`aria-current="step"`).
6. Cena do topo só escreve no estilo o que mudou a cada quadro.
7. Leitura das novidades no GitHub desiste depois de 8 s em rede lenta.
8. Cenas 3D funcionam no Safari antigo (troca de "reduzir movimento").
9. Movimento do mouse também com o mesmo cuidado no Safari antigo.
10. Modo de alto contraste do Windows: bordas visíveis e cenas decorativas escondidas.
11. Versão para imprimir: fundo branco, sem animação nem botões flutuantes, WhatsApp por escrito.
12. Pré-resolução do endereço do GitHub, para as novidades chegarem mais rápido.
13. Título e descrição próprios para o card do X/Twitter.
14. Dados estruturados do programa com endereço, imagem e captura do painel.
15. Captura ampliada mostra a legenda do que aparece nela.

Testes: 5 de 5 passaram, 54 testes cada, sem falhas. Antes delas, a primeira passada achou
as perguntas das Dúvidas com menos de 44 px no celular (corrigido no item 2) e três ajustes
na própria bateria (imagem da janela de ampliar sem `src`, cena fora da tela no celular
estreito e tempo do link "Ir para o conteúdo").

## Rodada 2: topo da página

1. Botão de pausa com ícone de pausar e de continuar, além do texto.
2. Névoa de tinta sob o cabeçote, na faixa que está sendo impressa.
3. Quem pediu economia de dados (ou está em rede 2G) começa com a animação pausada.
4. Frase abaixo dos botões: quem responde no WhatsApp é quem faz o AutoRIP.
5. Selo de versão diz aos leitores de tela que leva às novidades.
6. Cor de fundo de reserva se a imagem de tinta do topo não carregar.
7. No celular, camada mais escura atrás do texto do topo, para ler melhor sobre o fundo colorido.
8. Ícone do WhatsApp no botão "Comprar pelo WhatsApp".
9. Títulos sem negrito ou itálico falso enquanto a fonte carrega.
10. Tela de 320 px entra nos testes; botões mais compactos abaixo de 360 px.
11. Estação de limpeza no fim do trilho, como nas impressoras de verdade.
12. Rolo de filme gira junto com o avanço do filme.
13. Data da versão marcada como data (`<time datetime>`), para buscadores e leitores de tela.
14. A sincronização com o programa atualiza essa data sozinha.
15. Névoa de tinta enfraquece quando a animação está pausada.

Testes: 5 de 5 passaram, 63 testes cada, sem falhas. Nesta rodada a bateria ganhou um teste de
aspas e de `preload`, que achou um erro deixado na rodada 1 (aspas faltando no `preload` do fundo
do topo, o navegador ignorava esse pré-carregamento). Corrigido antes das 5 passadas, e agora
qualquer aviso do navegador no console também reprova a página.

## Rodada 3: "O que acontece com cada arte"

1. Selo "Etapa N de 5" na legenda das camadas.
2. Etiqueta "ICC" na faixa do perfil de cor que atravessa a arte.
3. Na etapa 1, a arte chega de cima, como um arquivo caindo na pasta.
4. Na etapa 4, a borda da arte em ciano mostra o recuo da base branca.
5. Números e unidades não quebram de linha ("720 × 2400 dpi", "0,3 mm", "16 bits" e outros).
6. Listas sem marcador continuam sendo listas para o VoiceOver (`role="list"`).
7. Número da etapa não é lido duas vezes por leitores de tela.
8. Camadas cabem em telas baixas (altura limitada pela janela).
9. Etapa da vez ganha a borda na cor da tinta dela.
10. No celular, cartões das etapas mais compactos, com menos rolagem.
11. Camadas saem mais rápido do que entram.
12. Cena das camadas isolada do resto da página para redesenhar menos.
13. Camadas sem tremor ao girar (verso escondido).
14. Menos espaço vazio depois da última etapa no computador.
15. Introdução da seção avisa que a arte de exemplo acompanha a rolagem.

Testes: 5 de 5 passaram, 63 testes cada, sem falhas.

## Rodada 4: painel, recursos, planejador e celular

1. Destaques dos recursos marcados como ênfase de verdade (`<strong>`), não só negrito.
2. O "✓" das listas não é lido em voz alta pelos leitores de tela.
3. Os três botões "Ampliar" dizem qual captura abrem.
4. Captura do celular baixa no tamanho certo para a tela.
5. Recursos em duas colunas já a partir de 700 px (tablets em pé).
6. Legenda "Captura real do Planejar folha".
7. Legenda "Captura real da fila no celular".
8. Captura ampliada decodifica sem travar a página.
9. Com a captura ampliada aberta, a página de trás não rola.
10. Marca do rodapé e do contato decodificam sem travar a página.
11. Fundo de espera enquanto a captura ampliada carrega.
12. Moldura do celular com a fenda do alto-falante.
13. No celular, o destaque de cada recurso fica numa linha só, mais fácil de passar o olho.
14. Nota de velocidade com linhas equilibradas e mais estreita.
15. Menos espaço entre as seções no celular.

Testes: a primeira série de 5 teve 1 falha (na largura de 1440 px, as camadas ficaram na
etapa 2 quando a etapa 3 já estava na linha de leitura). A causa: a troca de etapa dependia
de um observador que, com a página ocupada, às vezes não disparava a tempo, e numa rolagem
rápida podia pular uma etapa. Corrigido: a etapa da vez agora é calculada na própria rolagem,
uma vez por quadro, pela etapa mais perto da linha de leitura. Depois da correção, 10 de 10
passaram, 63 testes cada, sem falhas.

## Rodada 5: novidades, aviso e dúvidas

1. Nova dúvida: "O que preciso para usar?" (computador com Windows 10 ou 11 e o PrintExp).
2. Nova dúvida: "O AutoRIP substitui o PrintExp?" (não; o PrintExp continua imprimindo).
3. Resposta de "Como faço para comprar?" com o link do WhatsApp.
4. Respostas das dúvidas abrem deslizando nos navegadores novos.
5. No aviso "Antes da primeira produção", "A gente ajuda nesse teste" leva ao WhatsApp.
6. Rodapé com "Voltar ao topo".
7. Rodapé com "Notas das versões".
8. "Ver o histórico completo no GitHub" diz para onde o link leva.
9. Links que abrem outra aba avisam isso aos leitores de tela.
10. Contorno de foco das perguntas fica dentro da caixa, sem ser cortado.
11. Cada pergunta tem endereço próprio (#duvida-uv, por exemplo) e abre sozinha ao ser aberta por link.
12. Botão "Falar com a gente" sai da frente quando o rodapé aparece.
13. No celular, palavras longas das novidades e das respostas quebram com hífen.
14. Ao imprimir a página, todas as respostas saem abertas.
15. O "+" das perguntas não é lido em voz alta.

Testes: 5 de 5 passaram, 64 testes cada (um novo: link direto para uma dúvida), sem falhas.

## Rodada 6: página de privacidade, página 404 e cabeçalho

1. Privacidade: prévia própria no X/Twitter e descrição da imagem de prévia.
2. Privacidade: link "Página principal" no topo.
3. Privacidade: rodapé com Como funciona, Dúvidas e WhatsApp.
4. Privacidade: fontes pré-carregadas, sem troca visível de letra.
5. Privacidade: data de atualização marcada como data.
6. Privacidade: dados estruturados de página com a data da última mudança.
7. Página 404: links para Como funciona, Recursos, Dúvidas e Privacidade.
8. Página 404: descrição para quem chega por busca.
9. Página 404: botão para falar no WhatsApp.
10. Nome do app ("AutoRIP") ao salvar a página na tela inicial do celular.
11. Manifesto do app com nome, cores e ícone.
12. Nome do site nas prévias de compartilhamento (`og:site_name`).
13. Buscadores podem mostrar a imagem de prévia grande.
14. Servidor local de testes manda o tipo certo para imagens, fontes e manifesto.
15. Dois testes novos: a página 404 só usa arquivos que existem e o manifesto é válido.

Testes: 5 de 5 passaram, 66 testes cada, sem falhas.

## Rodada 7: desempenho e economia de bateria

1. Novidades e Contato só são desenhados quando chegam perto da tela.
2. Com economia de dados ligada, o fundo do topo e as luzes ficam paradas.
3. As camadas só acompanham a rolagem enquanto a seção está perto da tela.
4. A inclinação da captura com o mouse não recalcula o layout a cada movimento.
5. O arquivo de contatos (`config.js`) não segura mais o carregamento da página.
6. No celular, o fundo de tinta do topo fica parado (menos bateria).
7. A cena do topo deixa de ser desenhada quando sai da tela.
8. O arquivo `capturas.json`, que só serve ao GitHub Actions, não vai mais ao ar.
9. No celular, uma luz de fundo a menos.
10. Com economia de dados, a página não baixa o README para conferir novidades.
11. Ao passar o mouse sobre "Ampliar", a captura grande já começa a baixar.
12. No celular, cabeçalho sem desfoque de fundo (pesa na bateria), com fundo quase opaco.
13. Novo teste de peso: HTML, CSS e JS até 200 KB e imagens até 1,5 MB.
14. A cena do topo só redesenha quando o movimento passa de 0,05 em.
15. Imagens do meio e do fim da página baixam com prioridade baixa.

Testes: 5 de 5 passaram, 67 testes cada, sem falhas.

## Rodada 8: acessibilidade a fundo

1. Novo teste: com o espaçamento de texto aumentado (critério 1.4.12 da WCAG), nada é cortado nem passa da tela.
2. Quem pede mais contraste no sistema vê texto secundário mais claro e bordas mais fortes.
3. Quem pede menos transparência vê cabeçalho e fundos sólidos.
4. O contorno de foco dos botões "Ampliar" fica por dentro da moldura (antes a moldura cortava).
5. "Ir para o conteúdo" leva o foco de verdade para o conteúdo (Safari incluso).
6. O topo vira uma região com nome (o próprio título) para leitores de tela.
7. Links do rodapé com 44 px de altura no celular.
8. "Detalhes da v..." e "Ver o histórico completo" com 44 px de altura no celular.
9. Botão de pausa diz o estado só pelo texto (antes dizia duas vezes para leitores de tela).
10. Botão da captura ampliada diz "Fechar captura".
11. O teste de área de toque passa a cobrir rodapé e novidades.
12. DTF e ICC com a explicação da sigla na primeira vez que aparecem.
13. Com um contato só, o botão flutuante diz que abre o WhatsApp em outra aba.
14. Novo teste: o contorno de foco tem contraste de pelo menos 3:1 com o fundo.
15. "Voltar ao topo" também leva o foco de teclado para o topo.

Testes: 5 de 5 passaram, 68 testes cada, sem falhas.

## Rodada 9: busca, compartilhamento e documentação

1. Dados estruturados com a lista de recursos do programa.
2. Dados estruturados com os requisitos (Windows 10 ou 11 e o PrintExp).
3. Prévia de compartilhamento informa o tipo da imagem.
4. Card do X/Twitter com descrição da imagem.
5. Página marcada como versão em português do Brasil (`hreflang`).
6. `robots.txt` pede aos buscadores para ignorar pastas que não são do site.
7. Cada versão nas Novidades tem endereço próprio (#v0-8-115, por exemplo).
8. Teste de unidade cobre esse endereço.
9. Sitemap lista as capturas do painel, do Planejar folha e do celular.
10. Dados estruturados com a data da versão.
11. A sincronização com o programa atualiza essa data sozinha.
12. Etapa "Grava o PRT" leva direto para a dúvida "O AutoRIP substitui o PrintExp?".
13. Ícone do site declara o tamanho, para os buscadores escolherem melhor.
14. Teste de SEO confere recursos, requisitos, data e as prévias de compartilhamento.
15. README explica os testes da página e o que a página entrega para busca.

Testes: 5 de 5 passaram, 68 testes cada (o de SEO ficou mais rigoroso), sem falhas.

## Rodada 10: acabamento do 3D e do movimento

1. Sombra do trilho sobre o filme.
2. Esteira de cabos que acompanha o carro, como nas impressoras de verdade.
3. O filme escurece de leve onde sai do rolo.
4. Borda chanfrada na mesa da impressora.
5. Luz no cabeçote: verde imprimindo, âmbar parado.
6. Ao pausar, o cabeçote vai descansar na estação de limpeza.
7. Ao continuar, ele volta suave para a faixa.
8. Na etapa da retícula, os pontos aparecem aos poucos sobre a cor cheia.
9. Na separação, cada camada ganha a borda da cor da tinta.
10. Marcas de corte no filme das camadas, como no filme do topo.
11. Etiqueta ICC de frente para quem lê.
12. Selo "Etapa N de 5" pisca de leve ao trocar.
13. Com mouse, a pilha de camadas gira alguns graus seguindo o ponteiro.
14. Em telas pequenas a esteira some e a luz não brilha; com "reduzir movimento", nada disso se mexe.
15. Teste novo: pausar manda o cabeçote para a estação e continuar tira ele de lá.

Testes: 5 de 5 passaram, sem falhas.

## Rodada 11: celular e telas pequenas

1. Correção: no celular, o painel ficava espremido ao lado do texto. Agora vem embaixo, em largura cheia.
2. Legenda do painel alinhada à esquerda no celular.
3. O celular não aumenta o texto sozinho ao girar a tela.
4. Toque sem atraso e sem o retângulo azul do navegador.
5. Botões afundam um pouco ao serem tocados.
6. Botão flutuante do WhatsApp respeita a área segura do iPhone.
7. Topo respeita a área segura nas laterais (`viewport-fit=cover`).
8. No celular, links internos param logo abaixo do topo, sem sobra.
9. Menu aberto não deixa a rolagem vazar para a página de trás.
10. Na captura ampliada, dá para dar zoom com os dedos.
11. Celular deitado: a impressora do topo cabe na tela.
12. Em telas de 320px, o título do topo fica um pouco menor.
13. Página declara tema escuro e não transforma números em links de telefone sozinha.
14. Tocar fora do menu do celular fecha o menu; alargar a janela também.
15. Testes novos: painel em largura cheia no celular e menu fechando ao tocar fora.

Testes: 5 de 5 passaram, sem falhas.

## Rodada 12: qualidade do código e checagem automática

1. `.editorconfig`: mesmo jeito de escrever em qualquer editor.
2. `.gitattributes`: fim de linha padrão e imagens tratadas como binário.
3. Checagem automática no GitHub em cada pull request (`testes.yml`). Não publica nada.
4. `npm run lint`: checagem do código sem dependências.
5. `script.js` em modo estrito.
6. `js/program.js` em modo estrito.
7. O lint confere se toda variável CSS usada existe.
8. O lint barra tabulação e espaço sobrando no fim da linha.
9. Servidor local devolve a página 404 de verdade, com status 404.
10. Servidor local recusa métodos que não são de leitura (405).
11. Servidor local responde HEAD e informa o tamanho do arquivo.
12. Servidor pode ser testado sem subir uma porta fixa.
13. Teste de unidade do servidor (página, 404, HEAD, 405, caminho fora da pasta).
14. README com a estrutura dos arquivos e os comandos novos.
15. Scripts `npm run check` (tudo) e `npm run test:site:1` (uma rodada rápida).

Testes: 5 de 5 passaram, sem falhas; lint e testes de unidade também.

## Rodada 13: textos e clareza para quem compra

1. Topo: "com a fila na palma da mão" virou "e você acompanha a fila pelo celular".
2. Resumo do topo: "Offline por padrão" virou "Funciona sem internet".
3. Etapa "Converte a cor": "Se o perfil for inválido, o RIP para em vez de imprimir com a cor errada."
4. Painel: "segurados" virou "em espera".
5. Hot folder: "Se o arquivo ainda está sendo copiado, ele espera terminar."
6. Sem internet: "Integrações só funcionam se você ligar."
7. Lista do celular com pontuação completa.
8. Aviso antes da primeira produção com a lista do que conferir escrita por inteiro.
9. Correção: "Como faço para comprar?" citava Instagram e Facebook, que ainda não estão configurados. Agora cita só o WhatsApp.
10. Mesma correção nos dados estruturados das dúvidas.
11. Introdução das etapas não diz mais "ao lado" (no celular a arte fica em cima).
12. Introdução das dúvidas não repete a frase do topo.
13. Página 404 explica melhor o que aconteceu.
14. Teste novo: as respostas das dúvidas na página e nos dados estruturados são iguais.
15. Teste novo: o texto não cita Instagram ou Facebook enquanto eles não estiverem configurados.

Testes: 5 de 5 passaram, sem falhas.

## Rodada 14: robustez (sem JavaScript, rede ruim, navegadores antigos)

1. Sem JavaScript, o menu do celular vira uma linha de links visível (antes o botão "Menu" não abria nada).
2. Sem JavaScript, somem os botões que dependem de script (contato flutuante, pausar, "ver mais"); o contato continua no fim da página.
3. Imagem que não carrega mostra o texto alternativo legível, no tom da página.
4. Captura ampliada que não carrega mostra um aviso e um link para tentar abrir direto.
5. Ao abrir outra captura, o aviso anterior some.
6. A busca de novidades no GitHub roda uma vez só por visita.
7. Resposta estranha do GitHub (página de erro, arquivo enorme) é ignorada.
8. Só aceita versão no formato 0.0.0 vinda do README.
9. Navegador antigo sem `fetch` fica com o conteúdo do build, sem erro.
10. Teste de unidade: README estranho não quebra a leitura.
11. Teste novo: sem JavaScript, em 390 e 1440px, os links do menu aparecem e as dúvidas abrem.
12. Teste novo: README fora do ar, com página de erro ou com versão inválida não muda a página nem gera erro.
13. Teste novo: sem o arquivo de configuração, o botão de comprar ainda leva ao WhatsApp.
14. Teste novo: captura ampliada que não carrega mostra o aviso.
15. A bateria de testes ganhou opções para simular página sem JavaScript, arquivo bloqueado e README diferente.

Testes: 5 de 5 passaram, sem falhas. Durante a rodada, o teste sem JavaScript falhou uma vez porque clicava na dúvida enquanto o cartão ainda se movia com a rolagem; o teste passou a rolar antes de clicar (a página em si funcionava).

## Rodada 15: revisão final

1. Páginas de privacidade e 404 respeitam a área segura do iPhone, como a principal.
2. Privacidade e 404 também não transformam números em links de telefone sozinhas.
3. Ícone do site com tamanho declarado nas três páginas.
4. Teste novo: as três páginas têm o mesmo cabeçalho básico (idioma, tema, área segura, ícone).
5. A pausa da animação do topo é lembrada ao recarregar a página (enquanto a aba estiver aberta).
6. Teste novo: pausar, recarregar e continuar pausado; continuar, recarregar e continuar animando.
7. Se o navegador bloquear o armazenamento, a pausa funciona normalmente, só não é lembrada.
8. Em tablet, o texto do painel usa a largura disponível.
9. Comentários do CSS nomeados pelo assunto, com a rodada de origem.
10. Resumo das 15 rodadas no topo deste arquivo.
11. Lista do que depende do dono do AutoRIP antes de publicar.
12. Revisão visual em 320, 390, 768, 1024 e 1440 px, com JavaScript e sem.
13. Revisão de classes CSS sem uso (nenhuma sobrando).
14. Lint, testes de unidade e build conferidos junto com a bateria.
15. Última bateria completa: 5 rodadas seguidas.

Testes: 5 de 5 passaram, sem falhas (84 testes em cada rodada, contra 54 na rodada 1).

## Passada com as skills novas (unslop, copywriting e motion-design), 24 dez

Diagnóstico: a página já tinha direção própria (adesivos, CMYK, a impressora 3D). O excesso estava no fundo e no movimento genérico, então foi um ajuste fino, sem mudar seções, textos principais nem a ordem.

Direção:
- Produto: RIP que pega as artes da pasta e entrega o PRT pronto para o PrintExp, para oficinas de DTF e DTF UV.
- Caráter: direto, de oficina, colorido só onde tem tinta.
- Mundo: filme PET, tinta CMYK e branco, bancada de impressão.
- Momentos: a impressora do topo e as camadas de tinta. Só ali a cor é forte.
- Assinatura: a faixa de controle de cor das folhas impressas (um bloco por tinta).

O que mudou:
1. Fundo em tons de tinta preta (neutros levemente frios) no lugar do roxo. A cor ficou só nas tintas, na imagem do topo e nas cenas 3D.
2. Saíram as três luzes coloridas que flutuavam atrás da página e seguiam o mouse.
3. Saiu o brilho roxo no canto da página.
4. A imagem de fundo do topo parou de girar e crescer sozinha.
5. Os cartões não giram mais em 3D ao rolar: o 3D ficou concentrado na impressora e nas camadas.
6. A captura do painel não inclina mais com o mouse.
7. A borda dos grupos de recursos não acende mais com o mouse.
8. Saiu o anel que abria ao clicar nos botões.
9. A linha do topo virou uma faixa de controle de cor (C, M, Y, K e branco em blocos), sem degradê.
10. O "K" das etapas e dos recursos é cinza-tinta, não violeta.
11. Negrito do texto corrido mais leve (600).
12. Legendas curtas sem ponto final.
13. `js/motion.js` ficou só com o giro leve da impressora seguindo o mouse.
14. Cor do tema do navegador e do app atualizada para o fundo novo.

Testes: 5 de 5 passaram, sem falhas.

## Rodapé, privacidade, termos e reembolso, 24 dez

1. Rodapé das páginas com "Vendido por Gabriel Araújo Da Silva, São Paulo, SP".
2. Privacidade: o número do WhatsApp é o contato pessoal do Gabriel, para qualquer dúvida; nova seção "Quem cuida dos seus dados".
3. Página nova `termos.html` (rascunho para revisão).
4. Página nova `reembolso.html`: desistência em até 7 dias (art. 49 do CDC) e dinheiro de volta em até 7 dias úteis, rascunho para revisão.
7. Termos com licença para 1 computador e atualizações grátis, como o Gabriel definiu.
5. Links para Termos de uso e Reembolso no rodapé de todas as páginas, na 404 e no sitemap.
6. Testes novos: as duas páginas abrem sem erro e sem rolagem lateral no celular.

Testes: 5 de 5 passaram, sem falhas.

## Ciclo de 28 dez: só o que já foi lançado, e o que confere antes de comprar

1. A versão mostrada é a última lançada, não a que ainda está em preparo no repositório.
2. A lista de novidades não cita versão que ninguém consegue instalar.
3. A data é a do lançamento, no fuso de São Paulo.
4. Quem abre a página depois de um lançamento vê a versão nova com a data certa (antes dizia "hoje").
5. Uma frase simples por versão, no lugar das notas técnicas.
6. As capturas da publicação automática saem da versão lançada.
7. App Android descrito como versão de teste; o navegador é o caminho principal no celular.
8. Corrigido: os aparelhos entram na conta que está em uso no computador, não cada um com a sua.
9. As atualizações automáticas pedem o modo offline desligado, e agora a página diz isso.
10. Dúvida sobre internet sem prometer o que o modo offline desliga.
11. Seção "Serve para a sua oficina?": o que é preciso ter e o que o programa não faz.
12. Dúvida nova: ele não tira o fundo da arte.
13. Dúvida nova: PDF, PSD e CorelDRAW.
14. Dúvida nova: em quantos computadores a licença vale.
15. Dúvida nova: desistência da compra, com o caminho.
16. Pedido pronto: impressora, tipo e volume viram a mensagem do WhatsApp, sem enviar nada pela página.
17. Botão para copiar o número, para quem está no computador e chama pelo celular.
18. Links do WhatsApp com a mensagem pronta mesmo sem JavaScript.
19. Pedido de reembolso com a mensagem pronta.
20. Página 404 com a mensagem pronta.
21. Privacidade corrigida: diz o que fica guardado na aba e quais endereços do GitHub são consultados.
22. Dados estruturados com o autor do programa.
23. Se o GitHub falhar ou a cópia do programa não for a lançada, a sincronização não mexe na página.

Testes: lint e 13 testes de unidade; bateria no navegador; 20 promessas da página conferidas no código da
versão lançada; ensaio da publicação com a v0.8.112; e axe-core sem problemas em 5 páginas e 2 larguras.

## Ciclo 2 (28/12/2026)

17 melhorias que valem a pena, na branch `claude/melhorias-continuas`. Não completei 25 só para fechar o número.

1. Conta "Quanto filme esse pedido gasta?": tamanho da arte, quantidade e largura do filme.
2. A conta escolhe a posição que gasta menos e diz quando compensa girar a arte.
3. Desenho do filme com as cópias encaixadas.
4. Custo do filme, total e por cópia, quando a pessoa informa o preço do metro.
5. Botão para mandar a conta pronta no WhatsApp: o Gabriel já recebe o tamanho e a quantidade.
6. Seção "Como é a compra", em 5 passos, só com o que já está nos termos e no reembolso.
7. Botão "Perguntar o preço", com a mensagem pronta.
8. Dúvida nova: "Quanto custa?".
9. O botão das dúvidas mandava "quero ver uma demonstração"; agora manda "tenho uma dúvida".
10. O link do teste de impressão manda "quero fazer uma prova", com espaço para a impressora.
11. Dúvidas em dois grupos: antes de comprar e no dia a dia. Saiu a que repetia os requisitos.
12. Link no topo para "Veja se serve para a sua oficina".
13. Botão para mandar a página para alguém (menu do celular, ou copia o endereço).
14. Capturas refeitas na 0.8.112: as antigas mostravam a 0.8.115, que não foi lançada.
15. Teste que impede publicar captura de versão ainda não lançada.
16. "Como comprar" no rodapé.
17. A bateria no navegador testa três larguras ao mesmo tempo, com a mesma cobertura.

### Os 5 testes
1. 250 pedidos sorteados: a conta da página contra o Planejar folha do programa.
2. As mensagens do WhatsApp, com e sem JavaScript, e nada saindo da página antes do clique.
3. Acessibilidade em 5 páginas e 2 larguras: nenhum problema.
4. Velocidade no celular com 4G lento: continua em cerca de 1,1 s, 254 KB.
5. Ensaio completo da publicação com a versão lançada.

Os testes acharam três coisas, já corrigidas: o botão da conta aparecia quando a conta não fechava, a conta pesava na abertura da página, e o próprio Planejar folha do programa perdia um encaixe óbvio (virou a primeira melhoria do ciclo 3 do Autorip).
