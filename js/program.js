/* Versão publicada e novidades do AutoRIP, lidas do GitHub. Usado no build (Node) e no navegador. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AutoRIPProgram = api;
}(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const REPO = 'Giblxv/Autorip';
  const BLOB = `https://github.com/${REPO}/blob/main/`;
  // Só vale o que já foi lançado: o README do main pode falar de uma versão que ninguém consegue instalar ainda.
  const RELEASE_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
  const readmeUrl = (tag) => `https://raw.githubusercontent.com/${REPO}/${tag}/README.md`;

  /* Versões lançadas com defeito e retiradas: a página nunca oferece nem conta como novidade. */
  const WITHDRAWN = new Set(['0.8.116']);

  /* Resposta do GitHub → { version, tag, date } ou null se não for uma versão publicada do programa. */
  function parseRelease(release) {
    const tag = release && typeof release.tag_name === 'string' ? release.tag_name : '';
    const date = release && typeof release.published_at === 'string' ? release.published_at : '';
    if (!/^v\d+\.\d+\.\d+$/.test(tag) || release.draft || release.prerelease || Number.isNaN(Date.parse(date))) return null;
    if (WITHDRAWN.has(tag.slice(1))) return null;
    return { version: tag.slice(1), tag, date };
  }

  const ZONE = { timeZone: 'America/Sao_Paulo' };
  const longDate = (date) => new Date(date).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', ...ZONE });
  const isoDay = (date) => new Date(date).toLocaleDateString('en-CA', ZONE);

  const escapeHtml = (text) => String(text)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function absoluteUrl(href) {
    const value = String(href || '').trim();
    if (/^https:\/\/(github\.com|raw\.githubusercontent\.com)\//.test(value)) return value;
    if (/^[\w./-]+(#[\w-]*)?$/.test(value) && !value.includes('..')) return BLOB + value.replace(/^\.\//, '');
    return null;
  }

  /* Markdown de uma linha → HTML seguro (só negrito, código e links do GitHub). */
  function inline(markdown) {
    let html = escapeHtml(markdown);
    html = html.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, text, href) => {
      const url = absoluteUrl(href.replace(/&amp;/g, '&'));
      return url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${text}</a>` : text;
    });
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    return html;
  }

  /* O que cada versão muda para quem usa, em uma frase. O README é escrito para quem desenvolve;
     versão sem frase aqui mostra o título da nota dela (o trecho antes dos dois-pontos). */
  const FOR_BUYERS = {
    '0.8.117': 'Contas mais seguras, com senha opcional no próprio computador, e o campo de senha não se apaga mais sozinho.',
    '0.8.115': 'Painel mais claro, com a observação do pedido em destaque e busca que ignora acentos.',
    '0.8.114': 'Arte corrompida ou cortada agora mostra o que fazer, em português.',
    '0.8.113': 'O programa não reenvia ao PrintExp um trabalho que já foi, sem você confirmar.',
    '0.8.112': 'Painel mais fácil de ler e de tocar no celular.',
    '0.8.111': 'Mais estável: a pasta de entrada se recupera sozinha e cada PRT é conferido antes de sair.',
    '0.8.110': 'Aviso no painel quando sai versão nova. Só instala quando você clicar.',
    '0.8.109': 'Painel mais organizado, com os botões principais em destaque.',
    '0.8.108': 'Contas mais protegidas, e o celular não perde a conexão quando o Wi-Fi oscila.',
    '0.8.107': 'Mostra quantos aparelhos estão conectados agora.',
    '0.8.106': 'Perdeu o celular? Desconecte os outros aparelhos com um toque.',
    '0.8.105': 'O histórico mostra quem enviou cada impressão.',
    '0.8.104': 'Troque a sua senha ou redefina uma senha esquecida.',
    '0.8.103': 'Resumo do dia por pessoa: quantos RIPs e quantas impressões.',
    '0.8.102': 'O relatório mostra quem enviou e quem marcou como impresso.',
    '0.8.101': 'Cada operador com a sua conta, e o nome impresso na margem da folha.',
    '0.8.100': 'Observação em cada trabalho, como o nome do cliente ou o número do pedido.',
  };

  const HISTORY_URL = `https://github.com/${REPO}#hist%C3%B3rico-recente`;

  /* Primeira frase da nota: o resto fica no link de detalhes. */
  function firstSentence(markdown) {
    const note = String(markdown), end = note.search(/[.!?]\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ*🖨📡⚠💧])/);
    // Referências internas de desenvolvimento, como "(ciclos 11–191, PR #153)", não dizem nada a quem compra.
    let lead = (end < 0 ? note : note.slice(0, end + 1)).replace(/\s*\([^()]*(?:PR\s*#\d+|#\d{2,}|ciclos?\s+\d)[^()]*\)/gi, '');
    // "Incorpora a evolução do Manus: robustez..." -> "Robustez..." (o nome da ferramenta de desenvolvimento sai).
    const intro = lead.match(/^[^:]*\bManus\b[^:]*:\s*(.+)$/s);
    if (intro) lead = intro[1].charAt(0).toUpperCase() + intro[1].slice(1);
    return lead;
  }

  /* Título da nota ("Fila no controle: reordenar, pausar…" → "Fila no controle"), com no máximo 140 letras. */
  function headline(lead) {
    const title = (lead.match(/^([^:]{12,110}):\s/) || [])[1];
    const text = plain(title || lead).replace(/[.;,\s]+$/, '');
    const short = text.length <= 140 ? text : `${text.slice(0, 140).replace(/\s+\S*$/, '').replace(/[.;,\s]+$/, '')}…`;
    return /[.!?…]$/.test(short) ? short : `${short}.`;
  }

  const plain = (markdown) => String(markdown)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|`/g, '').replace(/\s+/g, ' ').trim();

  function compareVersions(a, b) {
    const pa = String(a).split('.').map(Number);
    const pb = String(b).split('.').map(Number);
    for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
      const d = (pa[i] || 0) - (pb[i] || 0);
      if (d) return d > 0 ? 1 : -1;
    }
    return 0;
  }

  function parseReadme(readme, limit = 30) {
    const text = String(readme || '');
    const title = text.match(/^#\s+AutoRIP\s+(\d+\.\d+\.\d+)/m);
    const start = text.search(/^##\s+Hist[oó]rico recente/m);
    const changes = [];
    if (start >= 0) {
      const section = text.slice(start).split(/\n##\s/)[0];
      const re = /^-\s+\*\*(\d+\.\d+\.\d+):\*\*\s+(.+)$/gm;
      let match;
      while ((match = re.exec(section)) && changes.length < limit) {
        let body = match[2].trim();
        const notes = body.match(/\[Notas[^\]]*\]\(([^)]+)\)\.?\s*$/);
        const notesUrl = notes ? absoluteUrl(notes[1]) : null;
        if (notes) body = body.slice(0, notes.index).trim();
        if (WITHDRAWN.has(match[1])) continue;
        const lead = firstSentence(body);
        changes.push({ version: match[1], short: FOR_BUYERS[match[1]] || headline(lead), html: inline(lead), text: plain(body), notesUrl: notesUrl || HISTORY_URL });
      }
    }
    changes.sort((x, y) => compareVersions(y.version, x.version));
    const version = title ? title[1] : (changes[0] && changes[0].version) || null;
    return { version, changes };
  }

  function renderChanges(changes, count = 6) {
    return changes.slice(0, count).map((change) => [
      `<li class="release" id="v${escapeHtml(String(change.version).replace(/\./g, '-'))}">`,
      `<p class="release-version">v${escapeHtml(change.version)}</p>`,
      `<p class="release-text">${escapeHtml(change.short || '') || change.html}</p>`,
      change.notesUrl ? `<a class="release-notes" href="${escapeHtml(change.notesUrl)}" target="_blank" rel="noopener noreferrer">Detalhes da v${escapeHtml(change.version)}</a>` : '',
      `</li>`,
    ].join('')).join('\n');
  }

  return { REPO, RELEASE_URL, WITHDRAWN, readmeUrl, parseRelease, parseReadme, renderChanges, compareVersions, escapeHtml, longDate, isoDay };
}));
