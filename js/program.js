/* Lê o README do AutoRIP e extrai versão e novidades. Usado no build (Node) e no navegador. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AutoRIPProgram = api;
}(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const REPO = 'Giblxv/Autorip';
  const BLOB = `https://github.com/${REPO}/blob/main/`;
  const README_URL = `https://raw.githubusercontent.com/${REPO}/main/README.md`;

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

  const HISTORY_URL = `https://github.com/${REPO}#hist%C3%B3rico-recente`;

  /* Primeira frase da nota: o resto fica no link de detalhes. */
  function firstSentence(markdown) {
    const parts = String(markdown).split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ*🖨📡⚠💧])/);
    // Referências internas de desenvolvimento, como "(ciclos 11–191, PR #153)", não dizem nada a quem compra.
    let lead = parts[0].replace(/\s*\([^()]*(?:PR\s*#\d+|#\d{2,}|ciclos?\s+\d)[^()]*\)/gi, '');
    // "Incorpora a evolução do Manus: robustez..." -> "Robustez..." (o nome da ferramenta de desenvolvimento sai).
    const intro = lead.match(/^[^:]*\bManus\b[^:]*:\s*(.+)$/s);
    if (intro) lead = intro[1].charAt(0).toUpperCase() + intro[1].slice(1);
    return lead;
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
        const lead = firstSentence(body);
        changes.push({ version: match[1], html: inline(lead), text: plain(body), notesUrl: notesUrl || HISTORY_URL });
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
      `<p class="release-text">${change.html}</p>`,
      change.notesUrl ? `<a class="release-notes" href="${escapeHtml(change.notesUrl)}" target="_blank" rel="noopener noreferrer">Detalhes da v${escapeHtml(change.version)}</a>` : '',
      `</li>`,
    ].join('')).join('\n');
  }

  return { REPO, README_URL, parseReadme, renderChanges, compareVersions, escapeHtml };
}));
