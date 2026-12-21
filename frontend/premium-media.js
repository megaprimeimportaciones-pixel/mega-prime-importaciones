(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const admin = !!byId('workspace');
  const config = () => admin ? current : window.MPI_CMS_ACTIVE || window.MPI_CMS_DEFAULTS || {};
  const hidden = '[hidden],.mpi-cms-hidden,[data-mp-hidden="true"],[data-mp-module-hidden="true"]';
  const visible = id => !!byId(id) && !byId(id).matches(hidden)
    && config().visibility?.sections?.[id] !== false
    && !config().sections?.some(section => section.key === id && section.visible === false);
  function node(tag, text, name) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (name) el.className = name;
    return el;
  }
  function button(text, fn, name) {
    const el = node('button', text, name);
    el.type = 'button';
    el.onclick = fn;
    return el;
  }
  function secure(value) {
    try {
      const u = new URL(value);
      if (u.protocol === 'https:' && !u.username && !u.password) return u.href;
    } catch {}
    return '';
  }
  function productsAvailable() {
    const c = config();
    if ((!admin && !visible('catalogo')) || c.visibility?.sections?.catalogo === false
      || c.sections?.some(s => s.key === 'catalogo' && s.visible === false)) return [];
    const categories = new Set((c.categories || []).filter(k => k.visible !== false).map(k => k.name));
    return (c.products || []).filter(p => p.published !== false && categories.has(p.category)
      && Number.isSafeInteger(Number(p.id)) && !!p.name);
  }
  function storeLink(value) {
    if (!value) return '';
    try {
      const target = new URL(value);
      const home = new URL('.', location.href);
      if (target.origin === home.origin && target.pathname === home.pathname
        && /^#(producto-\d+|catalogo|prime)$/.test(target.hash)) return target.hash.slice(1);
    } catch {}
    return '';
  }
  const normal = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function related(item, choices = productsAvailable()) {
    const direct = storeLink(item.external_url);
    if (direct) return choices.find(p => 'producto-' + p.id === direct);
    // Solo sugerir un producto inequívoco. Por ejemplo, el nombre comercial
    // «Teja española» puede aparecer sin la sigla del material.
    const title = ' ' + normal(item.title) + ' ';
    const matches = choices.filter(p => {
      const name = normal(p.name);
      const base = name.replace(/(?: (?:pvc|upvc|asa|wpc|spc|acp))+$/, '');
      return title === ' ' + name + ' ' || (base.includes(' ') && title.includes(' ' + base + ' '));
    });
    return matches.length === 1 ? matches[0] : null;
  }
  const cover = item => secure(related(item)?.image);
  const canAsk = () => !!window.MPPremiumPrime?.available?.() && config().visibility?.chatbot !== false;

  function leaveViewer(host) {
    const dialog = host.closest('dialog[open]');
    if (dialog) {
      dialog.dataset.navigating = '1';
      dialog.close();
    }
    host.closest('.mp-video-card')?.querySelector('video')?.pause();
  }
  function actions(host, item, story = false) {
    const group = node('div', '', 'mp-media-actions');
    const product = related(item);
    const target = storeLink(item.external_url);
    if (visible('catalogo') && (target !== 'prime' || !canAsk())) {
      const view = button(product ? 'Ver producto' : 'Ver catálogo', () => {
        if (!visible('catalogo')) return;
        leaveViewer(host);
        if (product && productsAvailable().some(p => +p.id === +product.id) && window.openDetail) window.openDetail(+product.id);
        else byId('catalogo').scrollIntoView({block:'start'});
      }, 'mp-media-primary');
      view.dataset.mpiModule = 'catalog';
      if (product) view.setAttribute('aria-label', 'Ver producto · ' + product.name);
      group.append(view);
    }
    if (canAsk()) {
      const ask = button('Consultar a Prime', () => {
        if (!canAsk()) return;
        leaveViewer(host);
        window.MPPremiumPrime.open('Me interesa ' + (product?.name || '«' + item.title + '»') + '. ¿Puedes orientarme?');
      }, group.childElementCount ? 'mp-media-secondary' : 'mp-media-primary');
      ask.dataset.mpiModule = 'communication';
      group.append(ask);
    }
    if (group.childElementCount) {
      if (story) host.querySelector('h2').after(group);
      else host.append(group);
    }
  }

  function storyBar(items, open) {
    const home = byId('inicio'), c = config(), first = items[0];
    if (!home) return;
    let bar = byId('mp-home-stories');
    // Al volver con la portada en caché, los estados pueden llegar antes del
    // montaje final. El título de la portada debe sobrevivir al cambio de fila.
    const originalTitle = bar?.querySelector('h1.mp-home-stories-heading');
    if (originalTitle) {
      originalTitle.classList.remove('mp-home-stories-heading');
      bar.before(originalTitle);
    }
    if (!first || c.updates?.showStories === false) {
      bar?.remove();
      return;
    }
    if (bar && !bar.classList.contains('mp-news-bar')) {bar.remove();bar = null;}
    if (!bar) {
      bar = button('', () => open(), 'mp-news-bar');
      bar.id = 'mp-home-stories';
      bar.setAttribute('aria-haspopup', 'dialog');
      home.append(bar);
    }
    const label = c.updates?.storyLabel;
    const heading = !label || label === 'Nuestros estados' ? 'Novedades' : label;
    const picture = (first.kind === 'image' && secure(first.media)) || cover(first)
      || c.branding?.logoEmblem || 'mpi_emblema_leon_cubierta.webp';
    const signature = JSON.stringify([picture,items.length,first.title,heading,c.updates?.storySubtitle,c.updates?.showStorySubtitle]);
    if (bar.dataset.signature === signature) return;
    bar.dataset.signature = signature;
    const icon = node('span', '', 'mp-story-circle has-stories');
    const img = node('img');
    img.src = picture;
    img.alt = '';
    img.onerror = () => {img.onerror = null;img.src = 'mpi_emblema_leon_cubierta.webp';};
    icon.append(img, node('span', String(items.length), 'mp-story-count'));
    const copy = node('span', '', 'mp-news-copy');
    copy.append(node('small', heading),node('strong', first.title));
    if (c.updates?.showStorySubtitle && c.updates.storySubtitle) copy.append(node('span',c.updates.storySubtitle));
    bar.replaceChildren(icon, copy, node('span', items.length > 1 ? 'Ver estados' : 'Ver estado', 'mp-news-link'), node('span', '→', 'mp-news-arrow'));
    bar.setAttribute('aria-label', heading + ' · ' + first.title + ' · ' + (items.length > 1 ? 'Ver ' + items.length + ' estados' : 'Ver estado'));
  }

  function storyCard(card, item) {
    const tile = card.querySelector('.mp-story-tile');
    const picture = cover(item);
    if (!tile.querySelector('img') && picture) {
      const img = node('img');
      img.src = picture;
      img.loading = 'lazy';
      img.alt = '';
      tile.prepend(img);
    }
    if (!tile.querySelector('img') && item.kind !== 'video' && !item.external_url) {
      tile.remove();
      card.classList.add('mp-news-note');
    }
    card.append(node('span', 'Ver estado →', 'mp-news-read'));
  }
  function videoCard(card, item) {
    const description = node('div', '', 'mp-media-copy');
    const label = [item.group_name, item.subgroup_name].filter(Boolean).join('  /  ');
    if (label) description.append(node('span', label, 'mp-media-category'));
    for (const el of card.querySelectorAll('h3,p,.mp-library-sheet')) description.append(el);
    actions(description,item);
    card.append(description);
  }
  function videoSection(host) {
    host.querySelector('.mp-media-calculator')?.remove();
    if (typeof window.openCalculator !== 'function' || config().visibility?.sections?.calculadora === false
      || config().sections?.some(s => s.key === 'calculadora' && s.visible === false)
      || byId('calcModal')?.dataset.mpModuleHidden === 'true') return;
    const calc = button('Calcular materiales ↗', () => {
      host.querySelectorAll('video').forEach(video => video.pause());
      window.openCalculator();
    }, 'mp-media-calculator');
    calc.dataset.mpiModule = 'calculators';
    host.append(calc);
  }

  // Los enlaces de los estados también sirven al abrirlos en otra pestaña.
  if (!admin) {
    let last = '';
    function deepLink() {
      const target = storeLink(location.href);
      if (!window.MPI_CMS_ACTIVE || last === target || !target) return;
      if (target === 'prime' && canAsk()) {
        last = target;
        window.MPPremiumPrime.open('');
      } else if (target.startsWith('producto-') && window.openDetail) {
        const product = productsAvailable().find(p => 'producto-' + p.id === target);
        if (!product) return;
        last = target;
        window.openDetail(+product.id);
      }
    }
    window.addEventListener('hashchange', () => {last = '';deepLink();});
    for (const event of ['mpi:cms-updated','DOMContentLoaded','load']) {
      window.addEventListener(event, () => requestAnimationFrame(deepLink));
    }
  }

  const allowed = key => !!window.MP_can?.(key);
  const account = () => window.MP?.session?.user?.id;
  const canShare = () => !!account() && allowed('manage_videos') && allowed('manage_posts');
  const mediaRoot = '/storage/v1/object/public/media/';
  function mediaPath(value) {
    try {
      const u = new URL(value);
      if (u.origin !== new URL(window.MP_CONFIG.url).origin || !u.pathname.startsWith(mediaRoot)) return '';
      return decodeURIComponent(u.pathname.slice(mediaRoot.length));
    } catch { return ''; }
  }
  // La limpieza es posterior a la publicación y solo se permite tras comprobar
  // las referencias vigentes, incluso borradores, estados vencidos y guía oculta.
  async function unusedMedia(candidates) {
    const owner = account();
    // Solo la cuenta propietaria puede verificar la copia de emergencia.
    const canCheck = () => owner && owner === account() && typeof member !== 'undefined'
      && member?.role === 'owner' && member.id === owner
      && allowed('manage_posts') && allowed('manage_videos') && allowed('upload_media') && allowed('edit_content');
    if (!canCheck()) return new Set();
    const paths = new Set([...candidates].filter(path => path.startsWith(owner + '/')));
    if (!paths.size) return paths;
    function check(value) {
      if (typeof value === 'string') {
        const path = mediaPath(value);
        if (path) paths.delete(path);
      } else if (value && typeof value === 'object') Object.values(value).forEach(check);
    }
    const [content] = await MP.table('content','?id=eq.1&select=config');
    if (!content?.config || !canCheck()) return new Set();
    check(content.config);
    if (!paths.size) return paths;
    // Al retirar la guía, publish_content conserva su URL en la versión anterior.
    // Si falta la copia o no se puede leer, no hay certeza de que el archivo esté libre.
    const backups = await MP.table('versions','?select=config&order=id.desc&limit=1').catch(() => null);
    const previous = backups?.[0]?.config;
    if (!canCheck() || !previous || typeof previous !== 'object' || Array.isArray(previous)) return new Set();
    check(previous);
    if (typeof draft !== 'undefined' && typeof current !== 'undefined' && draft !== current) {
      for (const key of Object.keys(draft)) {
        if (JSON.stringify(draft[key]) !== JSON.stringify(current[key])) check(draft[key]);
      }
    }
    for (const field of ['videoURL','videoPoster','postMedia','postExternal','statePreviewAudioURL']) {
      const input = byId(field);
      // Los editores de video y de estados siguen abiertos al cambiar de apartado.
      if (input) check(input.value);
    }
    for (const [table,fields] of [['videos','url,poster,sheet_url'],['posts','media,external_url,audio_url,sheet_url']]) {
      for (let offset = 0; paths.size; offset += 100) {
        const rows = await MP.table(table,'?select=' + fields + '&order=id.asc&limit=100&offset=' + offset);
        if (!canCheck()) return new Set();
        check(rows);
        if (rows.length < 100) break;
      }
    }
    return paths;
  }

  const mb = bytes => (bytes / 1000000).toLocaleString('es-EC',{minimumFractionDigits:2,maximumFractionDigits:2}) + ' MB';
  let usage, usageSequence = 0;
  async function videoUsage() {
    const owner = account();
    if (!owner || !allowed('manage_videos') || !allowed('upload_media')) return null;
    if (usage?.owner === owner && Date.now() - usage.start < 60000) return usage.promise;
    const promise = (async () => {
      const files = new Map();
      for (let offset = 0;;offset += 100) {
        const rows = await MP.request('/storage/v1/object/list/media', {method:'POST',
          body:{prefix:owner + '/',limit:100,offset,sortBy:{column:'name',order:'asc'}}});
        if (owner !== account() || !Array.isArray(rows)) return null;
        for (const row of rows) {
          if (!/\.(mp4|webm)$/i.test(row.name) && !row.metadata?.mimetype?.startsWith('video/')) continue;
          if (row.metadata?.size == null || !Number.isFinite(+row.metadata.size)) return null;
          files.set(owner + '/' + row.name, +row.metadata.size);
        }
        if (rows.length < 100) break;
      }
      return {count:files.size, bytes:[...files.values()].reduce((n,bytes) => n + bytes, 0), files};
    })().catch(() => null);
    usage = {owner, start:Date.now(), promise};
    return promise;
  }
  function resetUsage() {
    usage = null;
    if (byId('videosTab') && !byId('videosTab').hidden) showUsage();
  }
  async function showUsage() {
    const tab = byId('videosTab');
    if (!tab || !account() || !allowed('manage_videos')) return;
    const owner = account();
    const sequence = ++usageSequence;
    let summary = byId('mp-video-storage');
    if (!summary) {
      summary = node('section');
      summary.id = 'mp-video-storage';
      byId('videoAdminHeading').after(summary);
    }
    summary.replaceChildren();
    const guide = config().videoLibrary;
    let detail;
    if (allowed('edit_content') && guide?.guideUrl) {
      const row = node('div', '', 'mp-guide-info');
      detail = node('span', guide.guideEnabled === false ? 'Guía oculta' : 'Guía activa');
      row.append(node('strong', guide.guideTitle || 'Video de guía'), detail);
      summary.append(row);
    }
    const total = await videoUsage();
    if (sequence !== usageSequence || owner !== account() || !total || !allowed('manage_videos') || !allowed('upload_media')) return;
    if (detail && total.files.has(mediaPath(guide.guideUrl))) {
      detail.textContent += ' · ' + mb(total.files.get(mediaPath(guide.guideUrl)));
    }
    const row = node('div', '', 'mp-storage-info');
    row.append(node('strong', 'Videos de tu carpeta'),node('span', total.count + (total.count === 1 ? ' archivo · ' : ' archivos · ') + mb(total.bytes)));
    summary.append(row);
    for (const el of document.querySelectorAll('#videoRows [data-media-id]')) {
      const path = el.dataset.mediaPath;
      if (total.files.has(path)) {
        el.querySelector('.mp-media-size')?.remove();
        el.querySelector('.mp-saved-media-state')?.append(node('span',' · ' + mb(total.files.get(path)), 'mp-media-size'));
      }
    }
  }

  function notifyStories() {
    try { localStorage.setItem('mp_stories_published', String(Date.now())); } catch {}
  }
  let shareDialog;
  function share(row) {
    if (!row.published || !canShare() || shareDialog?.open) return;
    const owner = account(), external = row.source === 'external';
    const link = secure(row.url);
    if (!link) return;
    const choices = productsAvailable();
    const product = related(row, choices);
    const dialog = shareDialog = node('dialog', '', 'mp-use-story');
    dialog.setAttribute('aria-labelledby','mp-share-title');
    const heading = node('h2','Usar como estado');
    heading.id = 'mp-share-title';
    const title = node('strong',row.title);
    const duration = node('fieldset');
    duration.append(node('legend','Duración'));
    const publish = button('',save,'mp-publish-story');
    let days;
    const select = value => {
      days = String(value);
      for (const el of duration.querySelectorAll('button')) el.setAttribute('aria-pressed', String(el.value === days));
      publish.textContent = 'Publicar por ' + (days === '1' ? '24 horas' : days + ' días');
    };
    for (const [value,name] of [[1,'24 horas'],[3,'3 días'],[7,'7 días']]) {
      const btn = button(name,() => select(value));
      btn.value = value;
      duration.append(btn);
    }
    select('1');
    dialog.append(heading,title,duration);
    const label = node('label','Acción del cliente');
    const action = node('select');
    if (!external) {
      action.add(new Option('Ver catálogo','catalogo'));
      if (choices.length) action.add(new Option('Ver producto','producto'));
      if (config().visibility?.chatbot !== false && config().chatbot?.visible !== false) action.add(new Option('Consultar a Prime','prime'));
      if (product) action.value = 'producto';
    } else action.add(new Option('Ver publicación original','externo'));
    label.append(action);
    const pick = node('label','Producto');
    const chosen = node('select');
    for (const p of choices) chosen.add(new Option(p.name,String(p.id)));
    if (product) chosen.value = product.id;
    pick.append(chosen);
    action.onchange = () => {pick.hidden = action.value !== 'producto';};
    action.onchange();
    const note = node('p', external ? 'Se compartirá el enlace original. Al vencer, el video seguirá en la videoteca.'
      : 'El estado usará el archivo original. Al vencer, la videoteca conservará la publicación.', 'mp-share-note');
    const result = node('p');
    result.setAttribute('role','status');
    const cancel = button('Cancelar', () => dialog.close(), 'mp-share-cancel');
    dialog.append(label, pick, note, result, publish, cancel);
    document.body.append(dialog);
    dialog.addEventListener('cancel', event => { if (publish.disabled) event.preventDefault(); });
    dialog.addEventListener('close', () => dialog.remove());
    dialog.showModal();

    async function save() {
      if (publish.disabled || !canShare() || owner !== account()) return;
      const destination = action.value === 'producto' ? 'producto-' + chosen.value : action.value;
      const externalUrl = external ? link : secure(new URL('./#' + destination, location.href).href);
      if (!externalUrl) {
        result.textContent = 'Ingresa al panel por HTTPS para publicar enlaces de la tienda.';
        return;
      }
      dialog.querySelectorAll('select,button').forEach(el => el.disabled = true);
      result.textContent = 'Verificando la publicación…';
      try {
        const [saved, active] = await Promise.all([
          MP.table('videos', '?id=eq.' + encodeURIComponent(row.id) + '&limit=1'),
          MP.table('posts','?select=id&published=eq.true&or=(expires_at.is.null,expires_at.gt.now)&'
            + (external ? 'external_url' : 'media') + '=eq.' + encodeURIComponent(link) + '&limit=1')
        ]);
        if (!canShare() || owner !== account() || !dialog.open) return;
        if (active.length) throw Error('Este archivo ya tiene un estado vigente. Puedes editarlo en Estados.');
        if (!saved.length || ['url','title','description','source','media_kind','sheet_url','published'].some(k => saved[0][k] !== row[k])) {
          throw Error('Esta publicación cambió. Actualiza la galería antes de compartirla.');
        }
        const expires = MP_stateExpiry(days);
        result.textContent = 'Publicando…';
        await MP.insert('posts',{title:row.title,body:row.description || '',media:external ? null : link,
          kind:row.media_kind === 'image' ? 'image' : 'video',published:true,expires_at:expires,
          external_url:externalUrl,platform:'web',pinned:false,sheet_url:secure(row.sheet_url) || null});
        if (owner !== account()) return;
        notifyStories();
        dialog.close();
        byId('videoStatus').textContent = 'Estado publicado hasta el ' + new Date(expires).toLocaleString('es-EC') + '. Se conserva el archivo original.';
        window.MP_renderStates?.().catch(() => {});
      } catch (error) {
        result.textContent = error.message || 'No se pudo publicar el estado. Vuelve a intentarlo.';
        dialog.querySelectorAll('select,button').forEach(el => el.disabled = false);
      }
    }
  }

  function decorate(host, rows) {
    const list = new Map(rows.map(row => [String(row.id), row]));
    for (const el of host.querySelectorAll('[data-media-id]')) {
      const row = list.get(el.dataset.mediaId);
      if (!row) continue;
      el.dataset.mediaPath = mediaPath(row.url);
      if (!row.published || !canShare() || !secure(row.url)) continue;
      const publish = button('Usar como estado', () => share(row), 'mp-use-story-button');
      publish.setAttribute('aria-haspopup','dialog');
      publish.dataset.permission = 'manage_posts';
      el.querySelector('.mp-saved-media-state')?.after(publish);
    }
    showUsage();
  }

  if (admin) {
    window.MP_videoUsage = videoUsage;
    window.MP_unusedMedia = unusedMedia;
    window.addEventListener('mp:permissions', () => {
      if (!canShare()) shareDialog?.close();
      if (!allowed('manage_videos') || !allowed('upload_media')) byId('mp-video-storage')?.remove();
    });
    window.addEventListener('mp:session-locked', () => {
      shareDialog?.close();
      usage = null;
      byId('mp-video-storage')?.remove();
    });
  }
  window.MPPremiumMedia = Object.freeze({storyBar,storyCard,storeLink,cover,actions,videoCard,videoSection,decorate,notifyStories,resetUsage});
})();
