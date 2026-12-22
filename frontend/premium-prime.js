/* Prime comparte el asistente, el consentimiento y la bandeja de la tienda. */
(() => {
  'use strict';
  if (!document.documentElement.classList.contains('mp-premium')) return;
  const id = key => document.getElementById(key);
  const config = () => window.MPI_CMS_ACTIVE || window.MPI_CMS_DEFAULTS || {};
  const clean = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const make = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  };
  const icons = {
    roof: 'M2 11 10 4h5l7 7H2Zm8-7-4 7m8-7-3 7m6-5-1 5M5 11v8h14v-8M10 19v-4h4v4',
    calculator: 'M6 2.5h12a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2ZM8 7h8M8 12h.3M12 12h.3M16 12h.3M8 16.5h.3M12 16.5h.3M16 16.5h.3',
    bag: 'M4 7h16l1 14H3L4 7Zm4 2V6a4 4 0 1 1 8 0v3',
    pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
    arrow: 'm9 6 6 6-6 6', back: 'M20 12H4m7-7-7 7 7 7',
    send: 'M21.5 2.5 14.4 21l-4-8-8-4 19.1-6.5ZM10.4 13 21 3',
    chat: 'M4 17a9.5 9.5 0 1 1 4 3L3 21l1-4ZM8 12h.1m3.9 0h.1m3.9 0h.1'
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('mp-prime-line');
    path.setAttribute('d', icons[name]);
    svg.append(path);
    return svg;
  }
  function action(text, run, cls = 'mp-prime-option', symbol) {
    const b = make('button', cls);
    b.type = 'button';
    if (symbol) b.append(icon(symbol));
    b.append(make('span', '', text));
    if (cls === 'mp-prime-option') b.append(icon('arrow'));
    b.addEventListener('click', run);
    return b;
  }

  // El panel no carga animated-chatbot.js. Usa el mismo dibujo local que la tienda.
 const robot=`<svg viewBox="0 0 180 180" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
 <defs><linearGradient id="mpRobotShell" x2=".8" y2="1"><stop stop-color="#fff9e9"/><stop offset="1" stop-color="#c6d4d9"/></linearGradient><linearGradient id="mpRobotGold" x2="1" y2="1"><stop stop-color="#ffe7a1"/><stop offset="1" stop-color="#c68c22"/></linearGradient></defs>
 <ellipse cx="88" cy="165" rx="45" ry="7" fill="#10222e" opacity=".18"/>
 <g class="mp-robot-body"><path d="M66 139l-5 17q7 6 16 0l4-17M99 139l5 17q9 6 16 0l-8-19" fill="url(#mpRobotGold)" stroke="#263d4a" stroke-width="3"/>
 <path d="M58 114q30-15 60 0l-7 29q-26 12-50-1z" fill="url(#mpRobotShell)" stroke="#263d4a" stroke-width="3"/>
 <rect x="65" y="119" width="44" height="18" rx="8" fill="#203643"/><text x="87" y="132" text-anchor="middle" fill="#f6d47c" font-size="12" font-family="Segoe UI,Arial" font-weight="800">MPI</text>
 <path d="M57 115q-20 3-22 18q3 8 12 4l16-14" fill="url(#mpRobotShell)" stroke="#263d4a" stroke-width="3"/>
 <path d="M43 68q-3-37 43-40q45-2 49 39" fill="none" stroke="#263d4a" stroke-width="9"/><path d="M44 65q0-32 42-34q40-2 47 31" fill="none" stroke="#e8b94e" stroke-width="3"/>
 <rect x="39" y="50" width="99" height="64" rx="28" fill="url(#mpRobotShell)" stroke="#263d4a" stroke-width="3"/>
 <rect x="49" y="61" width="78" height="40" rx="17" fill="#173d4c"/>
 <g class="mp-robot-eyes" fill="none" stroke="#f6d47c" stroke-width="4" stroke-linecap="round"><path d="M62 78q7-12 14 0M96 78q7-12 14 0"/></g>
 <path d="M79 87q9 9 19-1" fill="none" stroke="#d2f5f5" stroke-width="3" stroke-linecap="round"/>
 <rect x="31" y="68" width="15" height="28" rx="7" fill="url(#mpRobotGold)" stroke="#263d4a" stroke-width="3"/><rect x="132" y="68" width="15" height="28" rx="7" fill="url(#mpRobotGold)" stroke="#263d4a" stroke-width="3"/>
 <path d="M138 94q0 13-19 14" fill="none" stroke="#263d4a" stroke-width="4"/><rect x="109" y="104" width="15" height="7" rx="3" fill="#e8b94e"/>
 <g class="mp-robot-hand">
  <path d="M116 120 Q124 111 136 104 L148 110 Q139 125 126 132 Q117 134 116 120Z" fill="url(#mpRobotShell)" stroke="#527788" stroke-width="2"/>
  <path d="M137 111 C129 109 127 104 124 98 L120 91 Q118 87 121 85 Q124 83 127 87 L132 92 L129 70 Q128 65 132 64 Q136 63 137 68 L139 82 L138 62 Q138 57 142 57 Q146 57 146 62 L147 81 L149 64 Q150 59 154 61 Q157 62 156 67 L155 84 L159 72 Q160 68 164 70 Q167 71 165 76 L160 99 Q158 111 148 114 Q142 116 137 111Z" fill="#eff8fb" stroke="#789eaf" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M133 94 Q137 97 139 103 M140 86 L140 92 M148 85 L148 92 M155 87 L154 94" fill="none" stroke="#bdd4df" stroke-width="1.5" stroke-linecap="round"/>
 </g></g></svg>`;
  let serial = 0;
  function accent(bot) {
    return /^#[a-f0-9]{6}$/i.test(bot.color) && bot.color.toLowerCase() !== '#e8b94e' ? bot.color : 'var(--prime-gold)';
  }
  function avatar(holder, bot = {}) {
    holder.style.setProperty('--prime-avatar', accent(bot));
    holder.dataset.animation = bot.animation || 'bounce';
    holder.setAttribute('aria-hidden', 'true');
    if (bot.image) {
      try {
        const url = new URL(bot.image, location.href);
        if (url.protocol === 'https:' || (url.origin === location.origin && url.protocol === 'http:')) {
          if (holder.firstChild?.src === url.href) return;
          const img = make('img');
          img.alt = '';
          img.src = url.href;
          img.onerror = () => avatar(holder, {...bot, image: ''});
          holder.replaceChildren(img);
          return;
        }
      } catch { /* Utilizar el robot cuando no hay una imagen válida. */ }
    }
    if (holder.firstChild?.localName === 'svg') return;
    const local = (holder.hasAttribute('data-mp-prime-icon') ? robot.replace(/<text[^>]*>MPI<\/text>/, '') : robot).replaceAll('mpRobot', 'mpPrime' + (++serial));
    holder.replaceChildren(new DOMParser().parseFromString(local, 'image/svg+xml').documentElement);
  }
  const defaultGreeting = '¡Hola! Soy Prime. Puedo ayudarte con preguntas frecuentes sobre el catálogo.';
  const greeting = text => !text || text.trim() === defaultGreeting ? 'Elige un tema o escribe tu consulta.' : text;

  function admin(workspace) {
    // Los accesos del escritorio y del menú del teléfono se dibujan tras iniciar sesión.
    function fillIcons(node) {
      if (node.nodeType !== 1) return;
      if (node.matches('[data-mp-prime-icon]:empty')) avatar(node);
      node.querySelectorAll('[data-mp-prime-icon]:empty').forEach(n => avatar(n));
    }
    fillIcons(document.body);
    new MutationObserver(events => events.forEach(e => e.addedNodes.forEach(fillIcons)))
      .observe(document.body, {childList: true, subtree: true});
    const tab = id('faqTab'), rows = id('faqRows');
    if (!tab || !rows) return;
    const title = tab.querySelector('h1');
    title.textContent = 'Asistente de la tienda';
    const fields = make('div', 'mp-prime-fields');
    const preview = make('aside', 'mp-prime-preview');
    const head = make('div', 'mp-prime-preview-head');
    const face = make('span', 'mp-prime-face');
    const name = make('strong');
    const intro = make('p');
    const sample = make('div', 'mp-prime-sample');
    const sampleAnswer = make('p', 'mp-prime-preview-answer');
    sampleAnswer.setAttribute('role', 'status');
    const state = make('span', 'mp-prime-state');
    const link = action('Imagen, movimiento y visibilidad', () => {
      if (!window.MP_premiumSection?.('chatbot')) state.textContent = 'El editor de contenido no está disponible.';
    }, 'mp-prime-edit');
    head.append(face, name, make('small', '', 'Asistente de la tienda'));
    preview.append(make('h2', '', 'Vista previa'), head, intro, sample, sampleAnswer, state, link);
    // Conservar los controles y sus eventos de borrador, publicación y permisos.
    fields.append(...[...tab.children].filter(node => node !== title));
    rows.before(make('h2', '', 'Preguntas frecuentes'));
    tab.append(fields, preview);
    let selected = null;
    function sync() {
      if (workspace.hidden || tab.hidden || !window.MP_can?.('manage_chatbot')) {
        selected = null;
        sample.replaceChildren();
        face.replaceChildren();
        name.textContent = intro.textContent = state.textContent = sampleAnswer.textContent = '';
        link.hidden = true;
        return;
      }
      const current = typeof draft === 'object' && draft ? draft : {};
      const bot = current.chatbot || {};
      avatar(face, bot);
      name.textContent = id('faqName').value.trim() || 'Prime';
      intro.textContent = greeting(id('faqGreeting').value.trim());
      const list = [...rows.querySelectorAll('article')];
      const count = list.length;
      state.textContent = (bot.visible === false || current.visibility?.chatbot === false ? 'Asistente oculto · ' : '')
        + count + (count === 1 ? ' pregunta' : ' preguntas') + ' en el editor';
      link.hidden = !window.MP_can?.('edit_content') || !window.MP_premiumSection;
      if (selected !== 'fallback' && !list.includes(selected)) selected = null;
      const choices = list.filter(row => row.querySelector('input')?.value.trim()).slice(0, 3);
      if (selected && selected !== 'fallback' && !choices.includes(selected)) choices.splice(2, 1, selected);
      choices.push('fallback');
      sample.replaceChildren(...choices.map(row => {
        const label = row === 'fallback' ? 'Probar otra pregunta' : row.querySelector('input').value || 'Pregunta sin título';
        const b = action(label, () => {
          selected = selected === row ? null : row;
          sync();
          sample.children[choices.indexOf(row)]?.focus({preventScroll: true});
        }, 'mp-prime-preview-question');
        b.setAttribute('aria-expanded', String(selected === row));
        return b;
      }));
      sampleAnswer.textContent = selected === 'fallback' ? id('faqFallback').value : selected?.querySelector('textarea')?.value || '';
    }
    fields.addEventListener('input', e => {
      const row = e.target.closest('article');
      if (row) selected = row;
      if (e.target.id === 'faqFallback') selected = 'fallback';
      sync();
    });
    const observer = new MutationObserver(sync);
    observer.observe(tab, {attributes: true, attributeFilter: ['hidden']});
    observer.observe(workspace, {attributes: true, attributeFilter: ['hidden']});
    observer.observe(rows, {childList: true});
    for (const key of ['mp:draft-changed', 'mp:permissions', 'mp:session-locked']) window.addEventListener(key, sync);
    sync();
  }

  if (id('workspace')) {
    admin(id('workspace'));
    return;
  }
  if (new URLSearchParams(location.search).get('tool') === 'calculator') return;
  const mobile = window.matchMedia('(max-width:820px)');
  const hidden = '[data-mp-hidden=true],[data-mp-module-hidden=true]';
  const enabled = module => window.MPI_MODULES_ACTIVE?.[module] !== false;
  const visible = key => config().visibility?.sections?.[key] !== false && !id(key)?.matches(hidden);
  const canCalculate = () => enabled('calculators') && visible('calculadora') && typeof window.openCalculator === 'function';
  const canQuote = () => enabled('quotes_sales') && config().visibility?.cart !== false && typeof window.openCart === 'function';
  const hasLocation = () => visible('ubicacion') && config().location?.visible !== false && !!config().location;
  function available() {
    return !!config().chatbot?.visible && enabled('communication') && config().visibility?.chatbot !== false
      && ['mp-chat-toggle', 'mp-chat', 'mp-assistant-dock'].every(key => id(key) && !id(key).matches(hidden));
  }

  // Solicitar únicamente la lista pública de fichas cuando alguien pide medidas.
  // El caché se descarta al salir de la página. No se escribe en la base de datos.
  const pending = [{id: 'cresta1080', name: 'Cresta Alta 1080'}, {id: 't1130', name: 'Cresta Alta T1130'}];
  let profiles = [], lastRead = 0, reading, reserve = null;
  async function roofs() {
    if (!enabled('calculators') || !visible('calculadora')) return pending;
    if (Date.now() - lastRead < 300000) return profiles;
    if (!window.MP?.publicTable) return pending;
    if (!reading) reading = window.MP.publicTable('mpi_materiales_config', '?id=eq.1&select=profiles:config->profiles,reserve:config->params->roofReserve')
      .then(rows => {
        if (!Array.isArray(rows[0]?.profiles)) return pending;
        profiles = rows[0].profiles.filter(x => typeof x?.name === 'string' && x.name.trim());
        reserve = rows[0].reserve == null || !Number.isFinite(Number(rows[0].reserve)) ||
          +rows[0].reserve < 0 || +rows[0].reserve > 50 ? null : +rows[0].reserve;
        lastRead = Date.now();
        return profiles;
      }).catch(() => pending).finally(() => { reading = null; });
    return reading;
  }
  const roofName = window.MPPrimeRoof?.roofName || (roof => roof.name);
  const measurements = window.MPPrimeRoof?.measurements || (() => 'El equipo puede confirmar las medidas de tu cubierta.');

  function styleChat(box) {
    const bar = box.querySelector('.mp-chat-header');
    const layout = box.querySelector('.mp-chat-layout');
    const faq = box.querySelector('.mp-chat-faq');
    const questions = box.querySelector('.mp-chat-quick-questions');
    const answer = id('mp-chat-answer');
    const form = box.querySelector('form');
    const close = bar.querySelector('.mp-chat-close');
    const search = box.querySelector('.mp-chat-search');
    const ask = search.querySelector('input');
    const submit = form.querySelector('[type=submit]');
    const team = form.querySelector('[name=question]');
    const send = search.querySelector('button');
    const home = make('div', 'mp-prime-home');
    const topics = make('div', 'mp-prime-topics');
    const chat = make('div', 'mp-prime-thread');
    const user = make('p', 'mp-prime-user');
    const author = make('div', 'mp-prime-author');
    const next = make('div', 'mp-prime-next');
    const contact = make('div', 'mp-prime-contact');
    const extra = make('details', 'mp-prime-more');
    const share = make('details', 'mp-prime-share');
    const subtitle = bar.querySelector('small');
    const h3 = bar.querySelector('h3');
    const intro = faq.querySelector('p');
    const brand = make('span', 'mp-prime-face');
    const mascot = make('span', 'mp-prime-mascot');
    const iconSmall = make('span', 'mp-prime-face');
    const assistant = make('strong');
    let view = 'home', previous = 'home', latest = '', prefilling = '', revision = 0;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.dataset.premiumPrime = '';
    bar.prepend(brand);
    home.append(mascot, make('h2', '', '¿En qué puedo ayudarte?'), intro, topics);
    extra.append(make('summary', '', 'Más preguntas'), questions);
    author.append(iconSmall, assistant);
    chat.append(make('small', '', 'Tú'), user, author, answer, next);
    answer.setAttribute('role', 'status');
    const back = action('Volver', () => show(view === 'team' ? previous : 'home'), 'mp-prime-back', 'back');
    const leave = action('Dejar mi consulta', () => {
      if (!team.value.trim() || team.value === prefilling) {
        prefilling = handoff();
        team.value = prefilling;
      }
      previous = view;
      show('team');
    }, 'mp-prime-leave', 'send');
    const direct = make('a', 'mp-prime-direct');
    const directLabel = make('span');
    direct.target = '_blank';
    direct.rel = 'noopener noreferrer';
    direct.append(icon('chat'), directLabel);
    contact.append(leave, direct);
    share.append(make('summary', '', 'Compartir el historial por WhatsApp'));
    faq.replaceChildren(home, chat, contact, extra);
    // La selección y el resumen pertenecen a esta ventana. No se crea un registro por turno.
    const advisor = window.MPAdvisor?.create();
    const calculator = window.MPPrimeRoof?.create();
    const settings = () => config().chatbot?.advisor || {};
    const assisted = () => !!advisor && settings().enabled !== false;
    let modelId = '', contextText = '';
    function catalog() {
      const cfg = window.MPI_CMS_ACTIVE;
      if (!cfg || !enabled('catalog') || !visible('catalogo') ||
          cfg.sections?.some(s => s.key === 'catalogo' && s.visible === false)) return [];
      const categories = new Set((cfg.categories || []).filter(c => c.visible !== false).map(c => c.name));
      return (cfg.products || []).filter(p => p && p.name && p.published !== false && !p.mergedInto &&
        p.visible !== false && categories.has(p.category || 'Materiales'));
    }
    const selected = list => list.find(p => p.id === advisor?.snapshot().id);
    const history = make('details','mp-prime-history');
    const reset = action('Nueva consulta', () => {
      if (submit.disabled) return;
      clearConversation();
      ask.value = '';
      ask.setCustomValidity('');
      show('home');
    }, 'mp-prime-reset');
    const toolbar = make('div','mp-prime-toolbar');
    toolbar.append(back, reset);
    layout.prepend(toolbar);
    chat.prepend(history);
    function clearConversation() {
      revision++;
      advisor?.reset();
      calculator?.reset();
      if (team.value === prefilling) team.value = '';
      modelId = contextText = latest = prefilling = user.textContent = answer.textContent = '';
      updateContact();
      const historyLink = share.querySelector('.mp-chat-wa');
      if (historyLink && direct.hasAttribute('href')) historyLink.href = direct.href;
      window.MP_CHAT_LOG = [];
      previous = 'home';
      share.hidden = history.hidden = reset.hidden = true;
      history.replaceChildren();
      next.replaceChildren();
    }
    function olderMessages() {
      history.open = false;
      history.replaceChildren();
      const list = (window.MP_CHAT_LOG || []).slice(-12);
      history.hidden = !list.length;
      if (!list.length) return;
      history.append(make('summary', '', 'Ver mensajes anteriores'));
      for (const message of list) {
        const row = make('p', message.role === 'user' ? 'mp-from-client' : '');
        row.append(make('strong','',message.role === 'user' ? 'Tú' : assistant.textContent),
          document.createTextNode(String(message.text || '')));
        history.append(row);
      }
    }
    function handoff() {
      const question = ask.value.trim() || latest;
      return [contextText, question].filter(Boolean).join('\n').slice(0, 1900);
    }
    function card(product, data) {
      const item = make('div', 'mp-prime-product');
      const preset = product.presets?.[data?.preset];
      const colorImage = preset?.imageSets?.[data?.color]?.[0] || product.imageSets?.[data?.color]?.[0];
      const source = colorImage || preset?.image || product.image || product.gallery?.[0];
      if (source && typeof photo === 'function') {
        const image = make('img');
        image.alt = '';
        image.loading = 'lazy';
        image.referrerPolicy = 'no-referrer';
        image.onerror = () => image.remove();
        image.src = photo(source);
        item.append(image);
      }
      const title = make('div');
      title.append(make('small','', product.category), make('strong','', product.name));
      item.append(title);
      return item;
    }
    function sheet(product, data) {
      const family = config().catalogFamilies?.find(f => f.category === product.category && f.key === product.subcategory);
      const file = product.presets?.[data?.preset]?.technicalSheet || product.technicalSheet || family?.technicalSheet;
      if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/product-documents\/products\/\d+(?:-model-[a-z0-9_-]+)?\.pdf(?:\?.*)?$/i.test(file?.url || '')) return null;
      const link = make('a','mp-prime-map','Ver ficha técnica en PDF ↗');
      link.href = file.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      return link;
    }
    function renderOffer(result, controls) {
      const {product} = result;
      const data = result.actions?.find(a => a.kind === 'detail') ||
        (!result.calculation && product && product.id === advisor?.snapshot().id ? advisor.snapshot() : {});
      const prefs = settings();
      const videos = product && prefs.videos !== false && window.MPPrimeVideos?.matches(product).length;
      const pdf = product && prefs.specs !== false && sheet(product, data);
      const wantsVideo = /\b(video|videos|tutorial|instalar|instalacion)\b/.test(clean(latest));
      const wantsSheet = /\b(ficha|fichas|pdf|documentacion)\b/.test(clean(latest));
      if (product) {
        controls.push(card(product, data));
        contextText = [product.name, data.qty && 'Cantidad ' + data.qty,
          data.length && 'Largo ' + String(data.length).replace('.', ',') + ' m', data.color].filter(Boolean).join(' · ');
      } else if (!selected(catalog())) contextText = '';
      let hasCalc = false;
      for (const entry of result.actions || []) {
        const {kind,label} = entry;
        if (kind === 'ask') controls.push(action(label, () => respond(entry.question),undefined,'chat'));
        if (kind === 'choose') controls.push(action(label, () => respond(label,'choose',entry.id),undefined,'bag'));
        if (kind === 'calc' && canCalculate() && !hasCalc) {
          hasCalc = true;
          if (product?.category === 'Cubiertas' && !result.calculation) {
            controls.push(action('Calcular mi techo aquí', () => respond('Calcular mi techo'),undefined,'roof'));
          }
          controls.push(action('Abrir calculadora', () => go('calculate'),undefined,'calculator'));
        }
        if (kind === 'quote' && canQuote()) controls.push(action(label, () => go('quote'),undefined,'bag'));
        if (kind === 'detail' && product) {
          const review = action(canQuote() ? label : 'Ver producto', () => {
            if (!catalog().some(p => p.id === product.id)) {
              answer.textContent = 'Esta ficha ya no está publicada. El equipo puede revisar las alternativas.';
              next.replaceChildren();
              return;
            }
            if (window.MPPrimeProduct?.open(product,canQuote() ? entry : {})) { close.click(); return; }
            answer.textContent = 'Revisa las opciones vigentes de la ficha antes de cotizar. No se agregó nada a tu lista.';
            next.replaceChildren(action('Ver presentaciones', () => {
              if (!catalog().some(p => p.id === product.id)) return;
              close.click();
              window.openDetail(product.id);
            },undefined,'bag'));
          }, undefined,'bag');
          review.classList.add('mp-review-product');
          controls.push(review);
        }
      }
      if (pdf) controls.push(pdf);
      if (videos) controls.push(action('Ver videos de este producto', () => {
        const current = catalog().find(p => p.id === product.id);
        if (current && settings().videos !== false && window.MPPrimeVideos.open(current)) close.click();
        else answer.textContent = 'No hay un video vinculado disponible en este momento.';
      }, undefined, 'arrow'));
      let message = result.text;
      if (wantsVideo && product && !result.calculation && !result.technical) message = videos
        ? 'Puedes ver los videos de ' + product.name + ' aquí mismo, sin salir de la tienda.'
        : 'No encuentro un video publicado para ' + product.name + '. Puedes revisar las fotos de la ficha o consultar al equipo.';
      if (wantsSheet && product && !pdf && !result.technical) message = 'No tengo un PDF disponible para ' + product.name + '. Puedes revisar su ficha en la tienda o pedir los datos al equipo.';
      return message;
    }

    layout.append(share);
    box.append(search);
    search.querySelector('input').placeholder = 'Escribe tu pregunta…';
    send.replaceChildren(icon('send'));
    send.setAttribute('aria-label', 'Enviar pregunta');
    ask.setAttribute('enterkeyhint', 'send');
    form.querySelector('h4').textContent = 'Enviar una consulta al equipo';
    function updateContact(includeSelection = false) {
      const c = config();
      const phone = c.whatsapp?.visible === false ? '' : window.MP_getDepartmentPhone?.(c, 'general') || '';
      direct.hidden = !/^[1-9]\d{7,14}$/.test(phone);
      if (direct.hidden) { direct.removeAttribute('href'); return; }
      // La consulta solo se adjunta al elegir WhatsApp. El historial tiene su propia opción.
      const intro = window.MP_CONTACTS?.greeting?.(c) || '¡Hola, Mega Prime Importaciones! Quisiera información sobre sus productos.';
      const summary = includeSelection && contextText ? [contextText,latest].filter(Boolean).join('\n').slice(0,1900) : '';
      direct.href = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(summary ? intro + '\n' + summary : intro);
    }
    direct.addEventListener('click', () => updateContact(true));
    const refresh = () => {
      const c = config(), bot = c.chatbot || {};
      for (const n of [brand, mascot, iconSmall]) avatar(n, bot);
      h3.textContent = assistant.textContent = bot.name || 'Prime';
      box.setAttribute('aria-label', h3.textContent + ' · Asistente de la tienda');
      close.setAttribute('aria-label', 'Cerrar asistente ' + h3.textContent);
      intro.textContent = assisted() && (!bot.greeting || bot.greeting.trim() === defaultGreeting)
        ? 'Cuéntame qué producto buscas o dime las medidas de tu techo.' : greeting(bot.greeting);
      if (!assisted()) { advisor?.reset(); calculator?.reset(); modelId = contextText = ''; }
      topics.replaceChildren(action('Medidas de una cubierta', () => respond('Medidas de una cubierta', 'roof'), undefined, 'roof'));
      if (assisted() && canCalculate()) topics.append(action('Calcular mi techo aquí', () => respond('Calcular mi techo'), undefined,'roof'));
      if (canCalculate()) topics.append(action('Calcular materiales', () => go('calculate'), undefined, 'calculator'));
      if (canQuote()) topics.append(action('Cómo cotizar', () => respond('¿Cómo puedo cotizar?', 'quote'), undefined, 'bag'));
      if (hasLocation()) topics.append(action('Ubicación y horarios', () => respond('Ubicación y horarios', 'map'), undefined, 'pin'));
      extra.hidden = !questions.childElementCount;
      directLabel.textContent = bot.whatsappLabel && bot.whatsappLabel !== 'WhatsApp ↗'
        ? bot.whatsappLabel : 'Hablar por WhatsApp';
      updateContact();
      const wa = box.querySelector('.mp-chat-wa'), note = box.querySelector('.mp-chat-wa-note');
      if (wa && !share.contains(wa)) share.append(wa);
      if (note && !share.contains(note)) share.append(note);
      share.hidden = !wa || direct.hidden || view === 'home' || !window.MP_CHAT_LOG?.length;
    };
    function show(key, focus = true) {
      if (submit.disabled && key !== view) return;
      view = box.dataset.primeView = key;
      home.hidden = key !== 'home';
      chat.hidden = key !== 'answer';
      form.hidden = key !== 'team';
      faq.hidden = search.hidden = key === 'team';
      back.hidden = key === 'home';
      reset.hidden = key === 'team' || (!latest && !window.MP_CHAT_LOG?.length);
      toolbar.hidden = back.hidden && reset.hidden;
      share.hidden = key === 'home' || direct.hidden || !share.querySelector('.mp-chat-wa') || !window.MP_CHAT_LOG?.length;
      share.open = extra.open = false;
      subtitle.textContent = key === 'team' ? 'Contacto con el equipo' : 'Asistente de la tienda';
      layout.scrollTop = 0;
      if (focus && !box.hidden) (key === 'home' ? close : back).focus({preventScroll: true});
    }
    function go(key) {
      if (key === 'calculate' && canCalculate()) { close.click(); window.openCalculator(); }
      if (key === 'quote' && canQuote()) { close.click(); window.openCart(); }
      if (key === 'catalog' && enabled('catalog') && visible('catalogo')) {
        close.click();
        id('catalogo')?.scrollIntoView({block: 'start'});
      }
    }
    async function respond(question, kind, chosen) {
      if (!question || !available() || submit.disabled) return;
      const current = ++revision;
      const bot = config().chatbot || {};
      const normalized = clean(question);
      const code = normalized.match(/\b(?:t\s*)?(1080|1130)\b/)?.[1];
      const faqMatch = window.MP_matchFaq?.(bot.faq || [], question);
      const manual = faqMatch?.question && clean(faqMatch.question) === normalized;
      olderMessages();
      latest = question;
      user.textContent = question;
      next.replaceChildren();
      answer.textContent = '';
      show('answer');
      let text = '';
      const actions = [];
      const model = normalized.match(/\b(roma(?: 1050)?|espanola)\b/)?.[1];
      const roofQuery = code || model || /\b(teja|cubierta)s?\b/.test(normalized);
      const prices = /\b(cotizar|cotizacion|presupuesto)\b/.test(normalized)
        || (roofQuery && /\b(precios?|costos?|cuestan?|valen?|valor)\b/.test(normalized));
      const sizes = /\b(medidas?|ancho|largos?|traslape|espesor|espesores|ficha|dimensiones|mide|miden)\b/.test(normalized);
      const modelOnly = /^(?:cresta alta )?(?:t ?)?(?:1080|1130)$|^(?:teja )?(?:espanola|roma(?: 1050)?)$/.test(normalized);
      let result;
      const active = () => current === revision && box.isConnected && available() && view === 'answer';
      const isMap = hasLocation() && /\b(ubicacion|horarios?|direccion|como llegar|donde estan|donde quedan|donde queda|abren|atienden|cierran)\b/.test(normalized);
      const clear = /^(?:reiniciar(?: chat| conversacion)?|empezar de nuevo|nueva consulta|borrar seleccion|cancelar)$/.test(normalized);
      if (assisted() && !manual && !isMap && (!kind || kind === 'choose') && !clear) {
        const products = catalog();
        const ctx = {products,settings:settings(),selected:selected(products),model:modelId,profiles:roofs,reserve:()=>reserve};
        try {
          if (canCalculate() && !kind && calculator) {
            const pendingText = setTimeout(() => { if (active() && !answer.textContent) answer.textContent = 'Revisando las medidas…'; },350);
            try { result = await calculator.reply(question,ctx); } finally { clearTimeout(pendingText); }
            if (!active()) return;
            if (result) {
              result.calculation = true;
              if (result.product) {
                advisor.reset();
                advisor.reply(result.product.name,{products,settings:ctx.settings,chooseId:result.product.id});
                const detail = result.actions?.find(a => a.kind === 'detail');
                if (detail) advisor.reply('Quiero ' + detail.qty + ' planchas de ' + detail.length + ' m',{products,settings:ctx.settings});
                modelId = '';
              }
            }
          }
          if (!result && enabled('catalog') && visible('catalogo')) {
            const suggestion = advisor.reply(question, {...ctx, profiles, chooseId:kind === 'choose' ? chosen : undefined});
            if (advisor.snapshot().id !== (ctx.selected?.id ?? null)) { modelId = ''; calculator?.reset(); }
            if (!(code && (sizes || modelOnly) && !prices) && !(code && prices && !suggestion?.product)) result = suggestion;
            if (!kind && !code && !prices && !result?.unresolved && (sizes || /\bpdf\b/.test(normalized))) {
              const technical = await window.MPPrimeRoof?.details(question,{...ctx,model:modelId},advisor.snapshot());
              if (!active()) return;
              if (technical) result = technical;
            }
          }
        } catch {
          result = {text:'No pude comprobar esa opción. Puedes revisar el catálogo o dejar tu consulta al equipo.',actions:[]};
        }
      }
      if (!active()) return;
      if (clear && !kind && !manual) {
        clearConversation();
        show('home');
        return;
      } else if (result?.text) {
        text = renderOffer(result,actions);
        if (result.calculation && /m²/.test(text)) contextText = text.slice(0,500);
      } else if (manual && !kind) {
        text = faqMatch.answer;
      } else if (kind === 'roof' || (roofQuery && !prices && (sizes || modelOnly))) {
        answer.textContent = 'Consultando las fichas técnicas…';
        const list = chosen && kind === 'roof' ? [chosen] : await roofs();
        if (current !== revision || !box.isConnected || !available() || view !== 'answer') return;
        // Una variante puede compartir nombre con la ficha base y tener otros largos.
        const matches = list.filter(item => code
          ? item.id === (code === '1080' ? 'cresta1080' : 't1130') ||
            clean(item.name).split(' ').some(word => word === code || word === 't' + code)
          : model && clean(item.name).includes(model));
        const candidate = (kind === 'roof' && chosen) || (matches.length === 1 && matches[0]);
        if (candidate) {
          modelId = candidate.id;
          const match = catalog().filter(p => {
            const name = clean(p.name);
            return candidate.id === 'espanola' ? /\bespanola\b/.test(name)
              : candidate.id === 'roma1050' ? /\broma\b/.test(name) : name.includes(clean(candidate.name));
          });
          if (assisted()) {
            if (match.length !== 1 || match[0].id !== advisor.snapshot().id) {
              advisor.reset();
              if (match.length === 1) advisor.reply(match[0].name, {products:match,chooseId:match[0].id,settings:settings()});
            }
          }
          contextText = roofName(candidate);
          text = measurements(candidate);
          if (canCalculate() && candidate.verified === true && text.includes('Ancho total')) {
            if (assisted()) actions.push(action('Calcular mi techo aquí',() => respond('Calcular mi techo'),undefined,'roof'));
            actions.push(action('Calcular materiales', () => go('calculate'), undefined, 'calculator'));
          }
        } else {
          text = list.length ? '¿De qué modelo necesitas las medidas?' : 'El equipo puede confirmar las medidas de tu cubierta.';
          for (const item of matches.length ? matches : list) {
            const label = roofName(item);
            actions.push(action(label, () => respond('¿Qué medidas tiene ' + label + '?', 'roof', item), undefined, 'roof'));
          }
        }
      } else if (hasLocation() && !manual && (kind === 'map' || isMap)) {
        const location = window.MP_LOCATION?.resolve(config().location) || config().location;
        text = [location.address, location.hours].filter(Boolean).join('\n\n');
        if (location.openUrl && /^https:\/\//.test(location.openUrl)) {
          const link = make('a', 'mp-prime-map', 'Abrir en Google Maps ↗');
          link.href = location.openUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          actions.push(link);
        }
      } else if (canQuote() && (kind === 'quote' || prices)) {
        text = (roofQuery && prices ? '' : faqMatch?.answer) || 'Elige un producto, indica la cantidad y agrégalo a tu cotización. Revisa la lista y envíala al equipo para confirmar precios y disponibilidad.';
        if (enabled('catalog') && visible('catalogo') && id('catalogo')) actions.push(action('Ver productos', () => go('catalog'), undefined, 'bag'));
        actions.push(action('Revisar mi cotización', () => go('quote'), undefined, 'bag'));
      } else if (canCalculate() && /\b(calcular|calculadora)\b/.test(normalized)) {
        text = faqMatch?.answer || 'Abre la calculadora, elige el material e ingresa las medidas de tu proyecto.';
        actions.push(action('Abrir la calculadora', () => go('calculate'), undefined, 'calculator'));
      } else text = faqMatch?.answer;
      answer.textContent = text || bot.fallback || 'Puedes dejar tu consulta para que el equipo te ayude.';
      next.replaceChildren(...actions);
      layout.scrollTop = 0;
      if (!Array.isArray(window.MP_CHAT_LOG)) window.MP_CHAT_LOG = [];
      for (const [role, value] of [['user', question], ['assistant', answer.textContent]]) {
        window.MP_CHAT_LOG.push({role, text: value.slice(0, 2000), at: new Date().toISOString()});
      }
      window.MP_CHAT_LOG = window.MP_CHAT_LOG.slice(-40);
      share.hidden = direct.hidden || !share.querySelector('.mp-chat-wa');
    }
    // Un solo registro por turno. El formulario original protege y envía el historial
    // reciente únicamente si el visitante otorga su consentimiento.
    box.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || (b !== send && !questions.contains(b))) return;
      e.preventDefault();
      e.stopPropagation();
      const value = b === send ? ask.value.trim() : b.textContent.trim();
      if (!value) { ask.focus(); ask.setCustomValidity('Escribe tu pregunta para continuar.'); ask.reportValidity(); return; }
      if (b === send) ask.value = '';
      respond(value);
    }, true);
    ask.addEventListener('input', () => ask.setCustomValidity(''));
    team.addEventListener('input', () => { prefilling = null; });
    form.addEventListener('reset', () => {
      clearConversation();
    });
    box.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const nodes = [...box.querySelectorAll('a[href],button,input,textarea,summary,iframe')]
        .filter(n => !n.disabled && n.tabIndex >= 0 && n.getClientRects().length);
      const first = nodes[0], last = nodes.at(-1);
      if (e.shiftKey && e.target === first) { e.preventDefault(); last.focus(); }
      if (!e.shiftKey && e.target === last) { e.preventDefault(); first.focus(); }
    });
    show('home', false);
    return {refresh, suggest(value) {
      if (!value || submit.disabled) return;
      ask.setCustomValidity('');
      if (view === 'team') show(previous);
      if (!ask.value.trim()) ask.value = String(value).trim().slice(0, 240);
      ask.focus({preventScroll: true});
    }};
  }

  let controller, currentBox, currentDock, raf, desktopHero;
  const shade = make('div', 'mp-prime-shade');
  shade.hidden = true;
  shade.addEventListener('click', () => id('mp-chat')?.querySelector('.mp-chat-close')?.click());
  function place() {
    raf = 0;
    if (!currentDock?.isConnected || mobile.matches) return;
    const dock = currentDock;
    const target = document.querySelector('#inicio .hero-split') || id('inicio');
    if (target !== desktopHero) {
      size?.disconnect();
      desktopHero = target;
      if (target) size?.observe(target);
    }
    const rect = target?.getBoundingClientRect();
    // En la tienda el carril lateral deja libres las flechas y las tarjetas.
    const compact = document.documentElement.classList.contains('mp-store');
    const welcome = !compact && rect && rect.height > 160 && rect.bottom > 265 &&
      rect.top < innerHeight - 180 && !dock.style.left;
    dock.classList.toggle('mp-prime-rail', compact);
    dock.classList.toggle('mp-prime-welcome', !!welcome);
    if (welcome) {
      const height = dock.offsetHeight;
      const bottom = Math.min(innerHeight - 20, rect.bottom - 24);
      dock.style.setProperty('--prime-y', Math.round(Math.max(8, bottom - height)) + 'px');
      dock.style.setProperty('--prime-x', Math.max(24, Math.round(innerWidth - rect.right + 30)) + 'px');
    }
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(place); }
  const size = window.ResizeObserver ? new ResizeObserver(schedule) : null;

  function viewport() {
    const visual = window.visualViewport;
    if (!currentBox || !visual || currentBox.hidden) return;
    currentBox.style.setProperty('--prime-height', Math.round(visual.height) + 'px');
    currentBox.style.setProperty('--prime-offset', Math.round(visual.offsetTop) + 'px');
  }
  function display() {
    const opened = available() && !currentBox.hidden;
    shade.hidden = !opened;
    document.documentElement.classList.toggle('mp-prime-open', opened);
    if (opened) {
      viewport();
      if (!currentBox.contains(document.activeElement)) currentBox.querySelector('.mp-chat-close')?.focus({preventScroll: true});
    }
  }
  // También funciona en navegadores que todavía no admiten el selector :has().
  const overlayTargets = '.modal,dialog,.mpi-digital-viewer,#mpiBookPreview';
  const overlayOpen = '.modal.open,dialog[open],.mpi-digital-viewer.open,#mpiBookPreview.open';
  function overlays() {
    document.documentElement.classList.toggle('mp-overlay-open', !!document.querySelector(overlayOpen));
  }
  const tracksOverlay = node => node.nodeType === 1 && node.matches(overlayTargets);
  new MutationObserver(records => {
    for (const record of records) {
      const changed = record.type === 'attributes'
        ? tracksOverlay(record.target)
        : [...record.addedNodes, ...record.removedNodes].some(tracksOverlay);
      if (changed) { overlays(); return; }
    }
  }).observe(document.body, {attributes: true, attributeFilter: ['class', 'open'], childList: true, subtree: true});
  overlays();
  const watcher = new MutationObserver(display);
  function mount() {
    const dock = id('mp-assistant-dock'), toggle = id('mp-chat-toggle'), box = id('mp-chat');
    const slot = id('mp-mobile-prime');
    if (slot) slot.hidden = !available();
    document.documentElement.classList.toggle('mp-prime-wa', available() &&
      !!dock?.querySelector('.mp-assistant-whatsapp[href]:not([hidden])'));
    if (currentBox !== box) {
      watcher.disconnect();
      currentBox = box;
      controller = box && styleChat(box);
      if (box) {
        if (!shade.isConnected) document.body.append(shade);
        watcher.observe(box, {attributes: true, attributeFilter: ['hidden', 'data-mp-hidden', 'data-mp-module-hidden']});
      }
    }
    currentDock = dock;
    display();
    if (!dock || !toggle || !box) return;
    if (mobile.matches && slot) {
      if (dock.parentNode !== slot) slot.append(dock);
    } else if (dock.parentNode !== document.body) document.body.append(dock);
    dock.style.setProperty('--prime-avatar', accent(config().chatbot || {}));
    if (!toggle.querySelector('.mp-prime-label')) toggle.append(make('span', 'mp-prime-label', config().chatbot?.name || 'Prime'));
    if (!dock.hasAttribute('data-prime-ready')) {
      dock.dataset.primeReady = '';
      dock.addEventListener('pointerdown', e => { if (mobile.matches) e.stopPropagation(); }, true);
      const hint = dock.querySelector('.mp-assistant-greeting small');
      if (hint && hint.textContent === 'Haz clic para conversar conmigo.') hint.hidden = true;
      // Abrir el asistente no debe levantar el teclado ni desplazar la portada.
      if (toggle._mpAssistantToggleHandler) toggle.removeEventListener('click', toggle._mpAssistantToggleHandler);
    }
    controller.refresh();
    place();
    schedule();
  }
  window.MPPremiumPrime = {
    available,
    open(question) {
      if (!available()) return false;
      if (currentBox !== id('mp-chat')) mount();
      if (currentBox.hidden) id('mp-chat-toggle').click();
      if (currentBox.hidden) return false;
      controller.suggest(question);
      return true;
    }
  };
  // Al terminar el montaje del CMS ya existen tanto el formulario como su enlace autorizado.
  let queued = false;
  function defer() {
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; mount(); });
  }
  ['DOMContentLoaded','mp:assistant-mounted','mp:mobile-ready','mpi:cms-updated','mpi:modules-updated']
    .forEach(name => window.addEventListener(name, defer));
  mobile.addEventListener('change', defer);
  window.addEventListener('resize', schedule, {passive: true});
  window.addEventListener('scroll', schedule, {passive: true});
  window.visualViewport?.addEventListener('resize', viewport);
  window.visualViewport?.addEventListener('scroll', viewport);
  if (document.readyState !== 'loading') defer();
})();
