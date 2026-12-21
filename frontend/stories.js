(() => {
  const pageSize = 5;
  let items = [], listPage = 0, index = 0, loadPromise, failed = false, loadedAt = 0;
  const STORIES_CACHE_TTL = 5 * 60 * 1000;
  let dialog, body, stage, details, status, player, pauseButton, soundButton, progress, timer, returnFocus;

  function make(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function url(value) {
    try {
      const candidate = new URL(value);
      if (candidate.protocol === 'https:' && !candidate.username && !candidate.password) return candidate.href;
    } catch {}
    return '';
  }

  function button(text, action, label) {
    const control = make('button', text);
    control.type = 'button';
    if (label) control.setAttribute('aria-label', label);
    control.onclick = action;
    return control;
  }

  // Si se deja la tienda abierta, retirar el estado al vencer sin volver a
  // consultar el servidor. Verificar de nuevo al volver de una pestaña inactiva.
  let expiryTimer;
  function prune() {
    clearTimeout(expiryTimer);
    const now = Date.now();
    const current = items[index];
    items = items.filter(post => !post.expires_at || Date.parse(post.expires_at) > now);
    if (dialog?.open && current) {
      index = items.indexOf(current);
      if (index < 0) dialog.close();
      else {
        status.textContent = (index + 1) + ' / ' + items.length;
        dialog.querySelector('.mp-story-previous').disabled = index === 0;
      }
    }
    const nextTime = Math.min(...items.filter(post => post.expires_at).map(post => Date.parse(post.expires_at)));
    if (Number.isFinite(nextTime)) expiryTimer = setTimeout(renderGrid, Math.min(2147483647, nextTime - now + 1));
  }

  function renderGrid() {
    prune();
    window.MPPremiumMedia?.storyBar(items, open);
    const badge = document.querySelector('.mp-story-count');
    if (badge) badge.textContent = items.length ? String(items.length) : '+';
    document.querySelector('.mp-story-circle')?.classList.toggle('has-stories', items.length > 0);
    const host = document.getElementById('novedades');
    if (!host) return;
    host.setAttribute('data-mpi-module', 'communication');
    host.hidden = !items.length && !failed;
    const lastPage = Math.max(0, Math.ceil(items.length / pageSize) - 1);
    listPage = Math.min(listPage, lastPage);
    const offset = listPage * pageSize;
    const rows = items.slice(offset, offset + pageSize);
    const signature = JSON.stringify([failed, listPage, items.length, rows]);
    if (host.dataset.postsSignature === signature) return;
    host.dataset.postsSignature = signature;
    host.querySelector('.mp-story-list')?.remove();
    if (host.hidden) return;
    const list = make('div', null, 'mp-story-list');
    host.append(list);
    if (!rows.length) {
      list.append(make('p', 'No se pudieron cargar las novedades. Vuelve a intentarlo en un momento.'));
      return;
    }
    const grid = make('div', null, 'mp-story-grid');
    list.append(grid);
    for (const post of rows) {
      const card = button('', () => open(post.id), 'Ver estado: ' + post.title);
      card.className = 'mp-story-card';
      const tile = make('span', null, 'mp-story-tile');
      const src = url(post.media);
      // Las miniaturas de video no descargan metadatos ni fragmentos del MP4.
      // El archivo solo se solicita cuando el visitante abre el estado.
      if (src && post.kind !== 'video') {
        const media = make('img');
        media.src = src;
        media.alt = '';
        media.loading = 'lazy';
        tile.append(media);
      }
      if (!src || post.kind === 'video') {
        const symbol = make('span', post.kind === 'video' || url(post.external_url) ? '▶' : '◆', 'mp-story-tile-icon');
        symbol.setAttribute('aria-hidden', 'true');
        tile.append(symbol);
      }
      const title = make('strong', post.title);
      if (post.pinned) title.prepend('📌 ');
      card.append(tile, title);
      if (post.body) card.append(make('span', post.body, 'mp-story-excerpt'));
      window.MPPremiumMedia?.storyCard(card, post);
      grid.append(card);
    }
    if (lastPage > 0) {
      const controls = make('nav', null, 'mp-story-pages');
      controls.setAttribute('aria-label', 'Páginas de novedades y estados');
      function move(step) {
        listPage += step;
        renderGrid();
        const buttons = host.querySelectorAll('.mp-story-pages button:not(:disabled)');
        buttons[step > 0 ? buttons.length - 1 : 0]?.focus({preventScroll:true});
      }
      const previous = button('←', () => move(-1), 'Ver estados anteriores');
      const next = button('→', () => move(1), 'Ver más estados');
      const range = make('span', (offset + 1) + '–' + (offset + rows.length) + ' de ' + items.length);
      range.setAttribute('aria-live', 'polite');
      previous.disabled = listPage === 0;
      next.disabled = listPage === lastPage;
      controls.append(previous, range, next);
      list.append(controls);
    }
  }

  function refresh(force = false) {
    if (!document.getElementById('inicio') || dialog?.open) return;
    if (loadPromise) return loadPromise;
    if (!force && loadedAt && Date.now() - loadedAt < STORIES_CACHE_TTL) {
      renderGrid();
      return Promise.resolve(items);
    }
    loadPromise = (async () => {
      try {
        const rows = await MP.publicTable('posts', '?published=eq.true&or=(expires_at.is.null,expires_at.gt.now)&order=pinned.desc,created_at.desc,id.asc&limit=40');
        items = rows.filter(post => !post.expires_at || Date.parse(post.expires_at) > Date.now());
        failed = false;
        loadedAt = Date.now();
      } catch { failed = true; }
      finally { loadPromise = null; }
      renderGrid();
      return items;
    })();
    return loadPromise;
  }
  window.MP_refreshStories = refresh;

  function updateControls() {
    pauseButton.textContent = player.paused ? '▶ Continuar' : 'Ⅱ Pausar';
    soundButton.hidden = !player.media;
    soundButton.textContent = player.media?.muted ? 'Activar sonido' : 'Sonido activado';
  }

  function next() {
    if (index + 1 < items.length) {
      index++;
      show();
    } else dialog.close();
  }

  function show() {
    player.stop();
    stage.replaceChildren();
    details.replaceChildren();
    details.scrollTop = 0;
    progress.value = 0;
    status.textContent = items.length ? (index + 1) + ' / ' + items.length : 'Estados';
    pauseButton.hidden = !items.length;
    soundButton.hidden = true;
    dialog.querySelector('.mp-story-previous').disabled = index === 0;
    dialog.querySelector('.mp-story-next').disabled = !items.length;
    const post = items[index];
    if (!post) {
      details.append(make('h2', 'Estados de Mega Prime Importaciones'), make('p', failed ? 'No se pudieron cargar los estados.' : 'Todavía no hay estados publicados.'));
      body.classList.add('mp-story-text-only');
      return;
    }
    details.append(make('h2', post.title));
    if (post.body) details.append(make('p', post.body, 'mp-story-description'));
    let playback = null;
    const src = url(post.media);
    if (src) {
      const media = make(post.kind === 'video' ? 'video' : 'img', null, 'mp-story-media');
      media.src = src;
      if (media.tagName === 'VIDEO') {
        media.controls = true;
        media.playsInline = true;
        media.disablePictureInPicture = true;
        media.preload = 'none';
        playback = media;
      } else media.alt = post.title;
      stage.append(media);
    }
    const source = window.MPPremiumMedia?.storeLink(post.external_url) ? '' : url(post.external_url);
    if (source) {
      const link = make('a', 'Ver publicación original ↗', 'mp-story-sheet');
      link.href = source;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      details.append(link);
      if (!src) {
        const embed = make('div', null, 'mp-story-embed');
        if (window.MP_SOCIAL?.renderEmbed(embed, source)) stage.append(embed);
      }
    }
    const audioUrl = url(post.audio_url);
    if (post.kind === 'image' && audioUrl) {
      const audio = make('audio');
      audio.src = audioUrl;
      audio.controls = true;
      audio.preload = 'auto';
      audio.setAttribute('aria-label', 'Audio de este estado');
      details.append(audio);
      playback = audio;
    }
    const sheet = url(post.sheet_url);
    if (sheet) {
      const link = make('a', 'Ver ficha técnica ↗', 'mp-story-sheet');
      link.href = sheet;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      details.append(link);
    }
    body.classList.toggle('mp-story-text-only', !stage.childElementCount);
    window.MPPremiumMedia?.actions(details, post, true);
    window.MP_storyReactions?.(details, post.id);
    window.MP_storyComments?.(details, post.id);
    player.start(playback, source ? 15000 : 12000);
    if (document.hidden) player.pause();
  }

  function createDialog() {
    if (dialog) return;
    dialog = make('dialog', null, 'mp-stories-dialog');
    dialog.setAttribute('aria-label', 'Visor de estados');
    const top = make('header', null, 'mp-stories-top');
    status = make('span', null, 'mp-stories-position');
    status.setAttribute('aria-live', 'polite');
    progress = make('progress');
    progress.max = 1;
    progress.setAttribute('aria-label', 'Avance del estado');
    top.append(status, progress, button('×', () => dialog.close(), 'Cerrar estados'));
    body = make('div', null, 'mp-stories-body');
    stage = make('div', null, 'mp-stories-stage');
    details = make('div', null, 'mp-stories-details');
    details.setAttribute('role', 'region');
    details.setAttribute('aria-label', 'Detalles y comentarios del estado');
    details.tabIndex = 0;
    details.addEventListener('focusin', event => {
      if (event.target.matches('input, textarea, form button')) player.pause();
    });
    details.addEventListener('scroll', () => { if (!player.media) player.pause(); });
    body.append(stage, details);
    const nav = make('nav', null, 'mp-stories-nav');
    nav.setAttribute('aria-label', 'Navegación del visor');
    pauseButton = button('Ⅱ Pausar', () => player.paused ? player.resume() : player.pause());
    soundButton = button('Activar sonido', () => player.sound());
    const previous = button('← Anterior', () => { if (index > 0) { index--; show(); } });
    previous.className = 'mp-story-previous';
    const following = button('Siguiente →', next);
    following.className = 'mp-story-next';
    nav.append(previous, pauseButton, soundButton, following);
    player = new MPStoryPlayback(next, updateControls);
    dialog.append(top, body, nav);
    dialog.addEventListener('close', () => {
      player.stop();
      clearInterval(timer);
      stage.replaceChildren();
      details.replaceChildren();
      if (!dialog.dataset.navigating) returnFocus?.focus({preventScroll:true});
      delete dialog.dataset.navigating;
      refresh();
    });
    document.body.append(dialog);
  }

  async function open(id) {
    await refresh();
    if (dialog?.open || !items.length) return;
    returnFocus = document.activeElement;
    createDialog();
    index = Math.max(0, items.findIndex(post => post.id === id));
    dialog.showModal();
    show();
    timer = setInterval(() => { progress.value = player.progress; }, 200);
  }

  function mount() {
    const config = window.MPI_CMS_ACTIVE || window.MPI_CMS_DEFAULTS;
    const host = document.querySelector('#inicio .hero-copy') || document.getElementById('inicio');
    const previousRow = document.getElementById('mp-home-stories');
    // El título principal vive visualmente dentro de la fila de estados. Antes se
    // eliminaba esa fila en cada mpi:cms-updated y con ella también el propio h1.
    // Recuperarlo ANTES de retirar el contenedor hace que el montaje sea idempotente.
    const previousHeading = previousRow?.querySelector('h1.mp-home-stories-heading');
    if (previousHeading && host) {
      previousHeading.classList.remove('mp-home-stories-heading');
      host.insertBefore(previousHeading, previousRow);
    }
    if (window.MPPremiumMedia && document.getElementById('inicio')) {
      previousRow?.remove();
      renderGrid();
      refresh();
      return;
    }
    previousRow?.remove();
    if (!host || config.updates?.showStories === false) return;
    host.querySelector('.mpi-hero-kicker')?.remove();
    const row = make('div', null, 'mp-home-stories');
    row.id = 'mp-home-stories';
    const side = make('div', null, 'mp-home-stories-side');
    side.append(make('strong', config.updates?.storyLabel ?? 'Nuestros estados'));
    if (config.updates?.showStorySubtitle && config.updates?.storySubtitle) side.append(make('small', config.updates.storySubtitle));
    const trigger = button('', () => open(), 'Ver estados, fotos y videos');
    trigger.className = 'mp-story-circle';
    const logo = make('img');
    logo.src = config.branding?.logoEmblem || 'mpi_emblema_leon_cubierta.webp';
    logo.alt = '';
    trigger.append(logo, make('span', '+', 'mp-story-count'));
    side.append(trigger);
    const copy = make('div', null, 'mp-home-stories-copy');
    const heading = host.querySelector('h1:not(.mp-home-stories-heading)');
    if (heading) {
      copy.append(heading);
      heading.classList.add('mp-home-stories-heading');
    }
    row.append(side, copy);
    host.prepend(row);
    renderGrid();
    refresh();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && dialog?.open) player.pause();
    if (!document.hidden && document.getElementById('inicio')) {
      if (dialog?.open) renderGrid();
      else refresh();
    }
  });
  window.addEventListener('storage', event => {
    if (event.key !== 'mp_stories_published') return;
    loadedAt = 0;
    refresh(true);
  });
  if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', mount); else mount();
  window.addEventListener('mpi:cms-updated', mount);
  if (document.getElementById('postsTab')) {
    let opened = false;
    window.addEventListener('mp:draft-changed', () => {
      if (!opened && !window.MP_adminNavigated && new URLSearchParams(location.search).get('section') === 'posts' && !$('workspace').hidden) {
        opened = true;
        document.querySelector('[data-tab="postsTab"]').click();
      }
    });
  }
})();
