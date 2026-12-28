/*
 * Contatos da landing page. Os perfis e as mensagens ficam só aqui.
 * O número também está escrito nas páginas e no styles.css, para funcionar sem JavaScript:
 * depois de trocar aqui, rode `npm run lint`, que aponta cada lugar com o número antigo.
 * Um perfil vazio ('') esconde o botão correspondente.
 */
window.AUTORIP_SITE = {
  whatsapp: '5511953336229',
  instagram: '', // ex.: 'https://www.instagram.com/seu_perfil'
  facebook: '', // ex.: 'https://www.facebook.com/sua_pagina'
  messages: {
    buy: 'Olá! Quero comprar o AutoRIP. Minha impressora é: ',
    demo: 'Olá! Quero ver uma demonstração do AutoRIP na minha operação DTF/DTF UV.',
    question: 'Olá! Tenho uma dúvida sobre o AutoRIP: ',
    price: 'Olá! Quero saber o preço do AutoRIP. Minha impressora é: ',
    proof: 'Olá! Quero fazer uma prova do AutoRIP na minha impressora. Ela é: ',
  },
  // De onde a página lê versão e novidades do programa ao abrir.
  liveUpdates: true,
};
