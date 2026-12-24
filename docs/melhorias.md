# Rodadas de melhorias da landing page

Cada rodada traz 15 melhorias. Depois de aplicar, a bateria `npm run test:site`
(`tools/e2e/site-test.cjs`) roda 5 vezes seguidas e precisa passar em todas, sem
nenhuma falha. A bateria testa arquivos (HTML, SEO, JSON-LD, links, build) e a página
num navegador de verdade em 5 larguras de tela, com e sem "reduzir movimento".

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
