(() => {
  'use strict';
  const site = window.AUTORIP_SITE || {};

  /* Contatos: WhatsApp com mensagem pronta, Instagram e Facebook só se configurados. */
  function contactUrl(kind, message) {
    if (kind === 'whatsapp') {
      const number = String(site.whatsapp || '').replace(/\D/g, '');
      if (!number) return null;
      const text = (site.messages || {})[message || 'buy'];
      return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
    }
    const url = String(site[kind] || '').trim();
    return /^https:\/\/(www\.|m\.)?(instagram\.com|facebook\.com|fb\.com)\//i.test(url) ? url : null;
  }

  document.querySelectorAll('[data-contact]').forEach((link) => {
    const url = contactUrl(link.dataset.contact, link.dataset.message);
    if (url) {
      link.href = url;
      link.hidden = false;
    } else {
      link.hidden = true;
    }
  });
  document.querySelectorAll('[data-contact-label]').forEach((label) => {
    const url = contactUrl(label.dataset.contactLabel);
    const handle = url && url.replace(/\/+$/, '').split('/').pop();
    if (handle && label.dataset.contactLabel === 'instagram') label.textContent = `@${handle}`;
  });

  /* Pedido: monta a mensagem do WhatsApp no próprio aparelho, sem enviar nada pela página. */
  const ask = document.querySelector('.ask');
  if (ask && contactUrl('whatsapp')) {
    ask.hidden = false;
    ask.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = (name) => String(ask.elements[name].value || '').trim();
      const lines = [
        'Olá! Quero saber mais sobre o AutoRIP.',
        value('printer') && `Impressora: ${value('printer')}`,
        `Imprimo: ${value('kind')}`,
        value('volume') && `Volume: ${value('volume')} por dia`,
      ].filter(Boolean);
      window.open(`${contactUrl('whatsapp').split('?')[0]}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank', 'noopener');
    });
  }

  /* Copiar o número: para quem está no computador e vai chamar pelo celular. */
  const copyNumber = document.querySelector('[data-copy-number]');
  if (copyNumber && navigator.clipboard && site.whatsapp) {
    copyNumber.hidden = false;
    copyNumber.addEventListener('click', async () => {
      const number = `+${site.whatsapp}`;
      try { await navigator.clipboard.writeText(number); copyNumber.textContent = 'Número copiado'; }
      catch { copyNumber.textContent = number; }
      setTimeout(() => { copyNumber.textContent = 'Copiar o número'; }, 4000);
    });
  }

  /* Mandar a página: abre o menu do aparelho; no computador, copia o endereço. */
  const share = document.querySelector('[data-share]');
  if (share && (navigator.share || navigator.clipboard)) {
    const label = share.textContent;
    const url = document.querySelector('link[rel="canonical"]')?.href || location.href;
    share.hidden = false;
    share.addEventListener('click', async () => {
      try {
        if (navigator.share) { await navigator.share({ title: document.title, url }); return; }
        await navigator.clipboard.writeText(url);
        share.textContent = 'Endereço copiado';
      } catch (error) {
        if (error?.name === 'AbortError') return;
        share.textContent = url;
      }
      setTimeout(() => { share.textContent = label; }, 4000);
    });
  }

  /* Conta de filme: refaz a cada tecla, sem enviar nada. */
  const filmForm = document.querySelector('.film-form');
  const filmTools = window.AutoRIPFilm;
  if (filmForm && filmTools) {
    const answer = document.querySelector('.film-answer');
    const strip = document.querySelector('.film-strip');
    const send = document.querySelector('.film-send');
    const text = (value, digits) => value.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    const money = (value) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    const measure = (value) => value.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
    const names = { film: 'a largura do filme', width: 'a largura da arte', height: 'a altura da arte', copies: 'a quantidade' };
    const drawStrip = (plan, film) => {
      // Mostra no máximo 6 fileiras: o desenho explica o encaixe, não o rolo inteiro.
      const rows = Math.min(plan.rows, 6);
      const gap = filmTools.GAP;
      const tall = 2 * gap + rows * plan.height + (rows - 1) * gap;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      // O filme corre na horizontal, como sai do rolo.
      svg.setAttribute('viewBox', `0 0 ${tall} ${film}`);
      const add = (y, x, h, w, name) => {
        const rect = document.createElementNS(svg.namespaceURI, 'rect');
        Object.entries({ x, y, width: w, height: h, class: name }).forEach(([key, value]) => rect.setAttribute(key, value));
        svg.append(rect);
      };
      add(0, 0, film, tall, 'film-base');
      for (let i = 0; i < Math.min(plan.copies, rows * plan.across); i += 1) {
        add(gap + (i % plan.across) * (plan.width + gap), gap + Math.floor(i / plan.across) * (plan.height + gap), plan.width, plan.height, 'film-art');
      }
      strip.replaceChildren(svg);
      if (plan.rows > rows) {
        const more = document.createElement('p');
        more.textContent = `Desenho com as primeiras ${rows} de ${plan.rows} fileiras.`;
        strip.append(more);
      }
    };
    const update = () => {
      const value = Object.fromEntries(['film', 'width', 'height', 'copies', 'price'].map((key) => [key, filmTools.number(filmForm.elements[key].value)]));
      const priceText = filmForm.elements.price.value.trim();
      const bad = Object.keys(names).find((key) => !(value[key] > 0) || (key === 'copies' && value[key] !== Math.floor(value[key])));
      Object.keys(names).forEach((key) => filmForm.elements[key].toggleAttribute('aria-invalid', key === bad));
      filmForm.elements.price.toggleAttribute('aria-invalid', Boolean(priceText) && !(value.price > 0));
      const plan = bad ? null : filmTools.plan({ ...value, price: value.price || 0 });
      send.hidden = !plan;
      if (!plan) {
        strip.replaceChildren();
        answer.textContent = bad ? `Confira ${names[bad]}: use só números, como 12,5.` : 'Essa arte é mais larga do que o filme, mesmo girada.';
        return;
      }
      drawStrip(plan, value.film);
      const side = `${plan.across} ${plan.across === 1 ? 'por fileira' : 'lado a lado'}${plan.rotated ? ', com a arte girada' : ''}`;
      const total = plan.cm >= 100 ? `${text(plan.cm / 100, 2)} m` : `${text(plan.cm, 1)} cm`;
      const parts = [`${plan.copies} ${plan.copies === 1 ? 'cópia gasta' : 'cópias gastam'} ${total} de filme: ${side}.`];
      if (plan.perMeter > 0) parts.push(`Em cada metro ${plan.perMeter === 1 ? 'cabe 1' : `cabem ${plan.perMeter}`}.`);
      if (plan.cost > 0) parts.push(`Só de filme são ${money(plan.cost)}, ou ${money(plan.each)} por cópia.`);
      answer.textContent = parts.join(' ');
      const message = `Olá! Quero saber mais sobre o AutoRIP. Tenho uma arte de ${measure(value.width)} × ${measure(value.height)} cm e preciso de ${plan.copies} ${plan.copies === 1 ? 'cópia' : 'cópias'} num filme de ${measure(value.film)} cm. A conta da página deu ${total}.`;
      const number = String(site.whatsapp || '').replace(/\D/g, '');
      send.hidden = !number;
      send.href = `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
    };
    // Quem vem de "Conferir uma arte" já chega com o tamanho preenchido.
    const asked = new URLSearchParams(location.search);
    [['largura', 'width'], ['altura', 'height']].forEach(([key, field]) => {
      const value = filmTools.number(asked.get(key) || '');
      if (value > 0 && value <= 1000) filmForm.elements[field].value = measure(value);
    });
    document.getElementById('filme').hidden = false;
    if (asked.has('largura') && location.hash === '#filme') document.getElementById('filme').scrollIntoView();
    filmForm.addEventListener('input', update);
    filmForm.addEventListener('submit', (event) => event.preventDefault());
    // A primeira conta espera a seção chegar perto da tela, para não pesar na abertura da página.
    if ('IntersectionObserver' in window) {
      const near = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        near.disconnect();
        update();
      }, { rootMargin: '800px' });
      near.observe(filmForm);
    } else update();
  }

  /* Menu do topo no celular. */
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.getElementById('site-nav');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Fechar' : 'Menu';
    document.querySelector('.contact-dock')?.classList.toggle('menu-open', open);
  }
  toggle?.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));

  /* Menu do topo marca a seção que está na tela. */
  const navLinks = [...(nav?.querySelectorAll('a[href^="#"]') || [])];
  const sections = navLinks.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);
  if (sections.length && 'IntersectionObserver' in window) {
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) => {
          if (a.getAttribute('href') === `#${entry.target.id}`) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((section) => spy.observe(section));
  }

  /* Botão flutuante de contato. */
  const dockToggle = document.querySelector('.dock-toggle');
  const dockMenu = document.getElementById('dock-menu');
  function setDock(open) {
    dockMenu.hidden = !open;
    dockToggle.setAttribute('aria-expanded', String(open));
    if (open) dockMenu.querySelector('a:not([hidden])')?.focus();
  }
  dockToggle?.addEventListener('click', () => {
    // Com um contato só (o WhatsApp), o botão abre direto, sem menu de uma opção.
    const links = [...dockMenu.querySelectorAll('a:not([hidden])')];
    if (links.length === 1) links[0].click();
    else setDock(dockMenu.hidden);
  });
  const singleContact = dockMenu && dockMenu.querySelectorAll('a:not([hidden])').length === 1;
  if (singleContact) {
    dockToggle.removeAttribute('aria-expanded'); dockToggle.removeAttribute('aria-controls');
    // Com um contato só, o botão já abre o WhatsApp: o nome diz isso.
    const only = dockMenu.querySelector('a:not([hidden])');
    dockToggle.setAttribute('aria-label', `Falar com a gente no ${only.textContent.trim()} (abre em outra aba)`);
  }

  /* Esconde o botão flutuante quando o topo (com os botões de compra), o contato ou o rodapé estão visíveis. */
  const dock = document.querySelector('.contact-dock');
  const watched = [document.querySelector('.hero-actions'), document.getElementById('contato'), document.querySelector('.footer')].filter(Boolean);
  if (dock && watched.length && 'IntersectionObserver' in window) {
    const visible = new Set();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target)));
      const away = visible.size > 0;
      if (away && dockMenu && !dockMenu.hidden) setDock(false);
      dock.classList.toggle('away', away);
    });
    watched.forEach((el) => observer.observe(el));
  }
  /* Lendo (rolando para baixo): o botão flutuante sai da frente do texto.
     Volta ao subir a página ou ao parar de rolar. Nunca some com o foco nele. */
  if (dock) {
    let lastY = scrollY, idle = 0, ticking = false;
    const show = () => dock.classList.remove('reading');
    addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const y = scrollY, down = y > lastY + 4, up = y < lastY - 4;
        if (down && !dock.contains(document.activeElement) && !(dockMenu && !dockMenu.hidden)) dock.classList.add('reading');
        else if (up) show();
        if (down || up) lastY = y;
        clearTimeout(idle);
        idle = setTimeout(show, 900);
      });
    }, { passive: true });
  }
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (nav?.classList.contains('open')) { setMenu(false); toggle.focus(); }
    if (dockMenu && !dockMenu.hidden) { setDock(false); dockToggle.focus(); }
  });
  document.addEventListener('click', (event) => {
    if (dockMenu && !dockMenu.hidden && !event.target.closest('.contact-dock')) setDock(false);
    // Tocar fora do menu do celular fecha o menu.
    if (nav?.classList.contains('open') && !event.target.closest('#site-nav, .menu-toggle')) setMenu(false);
  });
  // Virar o celular ou alargar a janela com o menu aberto: fecha o menu.
  matchMedia('(min-width: 901px)').addEventListener?.('change', (e) => { if (e.matches && nav?.classList.contains('open')) setMenu(false); });

  /* Capturas: abrem em tamanho real numa janela por cima da página. */
  /* Demonstração: o vídeo só baixa quando a pessoa pede e entra no lugar da captura do painel. */
  const demo = document.querySelector('[data-demo]');
  if (demo && document.createElement('video').canPlayType('video/mp4')) {
    demo.setAttribute('role', 'button');
    demo.addEventListener('keydown', (event) => { if (event.key === ' ') { event.preventDefault(); demo.click(); } });
    demo.addEventListener('click', (event) => {
      event.preventDefault();
      const still = demo.closest('figure').querySelector('.zoom');
      const video = document.createElement('video');
      Object.assign(video, { controls: true, muted: true, playsInline: true, src: demo.href, poster: still.querySelector('img').currentSrc });
      video.width = 1280; video.height = 800;
      video.setAttribute('aria-label', 'Gravação do painel do AutoRIP, sem som: três artes caem na pasta de entrada, passam pelo RIP uma a uma e aparecem prontas na fila de impressão.');
      // Sem o vídeo (rede caiu, arquivo sumiu), a captura volta e o link abre o arquivo direto.
      video.addEventListener('error', () => { video.replaceWith(still); demo.hidden = false; demo.textContent = 'O vídeo não abriu. Tentar de novo'; });
      still.parentElement.classList.remove('sticker-tilt');
      still.replaceWith(video);
      demo.hidden = true;
      video.focus({ preventScroll: true });
      video.play().catch(() => {});
    });
    // O atalho do topo já chega com a gravação tocando.
    document.querySelectorAll('a[href="#demonstracao"]').forEach((link) => link.addEventListener('click', () => { if (!demo.hidden) demo.click(); }));
  }

  const lightbox = document.querySelector('.lightbox');
  if (lightbox && typeof lightbox.showModal === 'function') {
    const big = lightbox.querySelector('img');
    const caption = lightbox.querySelector('.lightbox-caption');
    document.querySelectorAll('a.zoom').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        lightbox.classList.remove('failed');
        lightbox.querySelector('.lightbox-error')?.remove();
        big.src = link.getAttribute('href');
        big.alt = link.querySelector('img')?.alt || '';
        if (caption) caption.textContent = big.alt;
        lightbox.showModal();
        document.documentElement.classList.add('lightbox-open');
        lightbox.scrollTop = 0;
      });
    });
    // Ao passar o mouse sobre "Ampliar", a captura grande já começa a baixar.
    document.querySelectorAll('a.zoom').forEach((link) => link.addEventListener('pointerenter', () => {
      if (link.dataset.pre || navigator.connection?.saveData) return;
      link.dataset.pre = '1';
      const pre = document.createElement('link');
      pre.rel = 'prefetch'; pre.as = 'image'; pre.href = link.getAttribute('href');
      document.head.appendChild(pre);
    }, { passive: true }));
    // A captura grande não carregou (rede caiu, arquivo sumiu): avisa e oferece abrir direto.
    big.addEventListener('error', () => {
      if (!lightbox.open || !big.getAttribute('src')) return;
      lightbox.classList.add('failed');
      const note = document.createElement('p');
      note.className = 'lightbox-error';
      note.setAttribute('role', 'alert');
      note.append('Não consegui abrir a captura agora. ');
      const direct = document.createElement('a');
      direct.href = big.getAttribute('src'); direct.textContent = 'Tentar abrir direto';
      note.append(direct, '.');
      big.after(note);
    });
    lightbox.addEventListener('close', () => document.documentElement.classList.remove('lightbox-open'));
    lightbox.querySelector('.lightbox-close').addEventListener('click', () => lightbox.close());
    lightbox.addEventListener('click', (event) => { if (event.target === lightbox) lightbox.close(); });
  }

  /* Novidades no celular: começa com 3 e um botão mostra o resto. */
  const moreNews = document.querySelector('.more-news');
  const releases = document.getElementById('lista-novidades');
  const narrow = window.matchMedia('(max-width: 560px)');
  function setupNews() {
    if (!moreNews || !releases) return;
    const extra = releases.children.length - 3;
    const collapse = narrow.matches && extra > 0 && moreNews.getAttribute('aria-expanded') !== 'true';
    releases.classList.toggle('collapsed', collapse);
    moreNews.hidden = !collapse;
    moreNews.textContent = `Ver mais ${extra} novidade${extra === 1 ? '' : 's'}`;
  }
  moreNews?.addEventListener('click', () => {
    moreNews.setAttribute('aria-expanded', 'true');
    releases.classList.remove('collapsed');
    moreNews.hidden = true;
    releases.children[3]?.querySelector('a')?.focus();
  });
  narrow.addEventListener?.('change', setupNews);
  setupNews();

  /* Novidades: a página já sai com a versão do último build; aqui conferimos se foi
     lançada uma mais nova e, só nesse caso, lemos as notas dela e trocamos o conteúdo. */
  const program = window.AutoRIPProgram;
  const list = document.querySelector('[data-program="changes"]');
  const status = document.querySelector('[data-program="status"]');
  const currentVersion = () => document.querySelector('[data-program="version"]')?.textContent.trim() || '0';

  function applyVersion(release, changes) {
    document.querySelectorAll('[data-program="version"]').forEach((el) => { el.textContent = release.version; });
    document.querySelectorAll('[data-program="date"]').forEach((el) => { el.textContent = program.longDate(release.date); el.setAttribute('datetime', program.isoDay(release.date)); });
    if (list && changes.length) list.innerHTML = program.renderChanges(changes, 6);
    setupNews();
  }

  let refreshed = false;
  async function refreshFromProgram() {
    // Roda uma vez só, mesmo que dois avisos de "página pronta" cheguem.
    if (refreshed) return;
    refreshed = true;
    // Economia de dados ligada: fica a lista do último build, sem consultar o GitHub.
    if (navigator.connection?.saveData) return;
    // Navegador muito antigo, sem fetch: fica o conteúdo do build.
    if (!('fetch' in window)) return;
    if (!program || site.liveUpdates === false || !list) return;
    try {
      // Rede lenta não segura nada: depois de 8 s desiste e fica o conteúdo do último build.
      const controller = 'AbortController' in window ? new AbortController() : null;
      const timer = controller && setTimeout(() => controller.abort(), 8000);
      const read = async (url, kind) => {
        const response = await fetch(url, { cache: 'no-cache', signal: controller?.signal });
        return response.ok ? response[kind]() : null;
      };
      const release = program.parseRelease(await read(program.RELEASE_URL, 'json'));
      if (!release || program.compareVersions(release.version, currentVersion()) <= 0) { clearTimeout(timer); return; }
      const text = await read(program.readmeUrl(release.tag), 'text');
      clearTimeout(timer);
      if (!text) return;
      // Resposta estranha (página de erro, arquivo gigante): ignora e fica o conteúdo do build.
      if (text.length > 1_000_000 || /^\s*</.test(text)) return;
      const parsed = program.parseReadme(text);
      const changes = parsed.changes.filter((change) => program.compareVersions(change.version, release.version) <= 0);
      if (parsed.version !== release.version || !changes.length) return;
      applyVersion(release, changes);
      if (status) status.textContent = `A versão ${release.version} acabou de sair e já está na lista.`;
    } catch {
      /* Sem rede: fica valendo o conteúdo do último build. */
    }
  }

  // Confere as novidades só depois que a página terminou de carregar, sem disputar rede com o topo.
  const whenIdle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 4000 }) : setTimeout(fn, 1500));
  if (document.readyState === 'complete') whenIdle(refreshFromProgram);
  else window.addEventListener('load', () => whenIdle(refreshFromProgram), { once: true });

  /* Links que abrem outra aba avisam isso aos leitores de tela. */
  const markExternal = (scope) => scope.querySelectorAll('a[target="_blank"]:not([data-ext])').forEach((a) => {
    a.dataset.ext = '';
    const note = document.createElement('span');
    note.className = 'sr-only';
    note.textContent = ' (abre em outra aba)';
    a.appendChild(note);
  });
  markExternal(document);
  if (list && 'MutationObserver' in window) new MutationObserver(() => markExternal(list)).observe(list, { childList: true });

  /* Dúvidas: um endereço com #duvida-... abre a pergunta certa. */
  const openFromHash = () => {
    const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target && target.tagName === 'DETAILS') { target.open = true; target.scrollIntoView({ block: 'center' }); target.querySelector('summary')?.focus(); }
  };
  addEventListener('hashchange', openFromHash);
  openFromHash();

  /* Ao imprimir, todas as respostas das dúvidas saem abertas; depois voltam como estavam. */
  let closedForPrint = [];
  addEventListener('beforeprint', () => { closedForPrint = [...document.querySelectorAll('.faq details:not([open])')]; closedForPrint.forEach((d) => { d.open = true; }); });
  addEventListener('afterprint', () => { closedForPrint.forEach((d) => { d.open = false; }); closedForPrint = []; });
})();
