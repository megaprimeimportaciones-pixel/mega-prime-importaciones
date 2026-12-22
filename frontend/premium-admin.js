// El panel conserva sus botones, los controladores de permisos y el autoguardado originales.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  };
  const shapes = {
    home:'M2 11 12 3l10 8M5 9v12h14V9M10 21v-8h4v8',
    cube:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
    calc:'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h.01M16 19h.01',
    layers:'M12 2 2 7l10 5 10-5ZM2 12l10 5 10-5M2 17l10 5 10-5',
    order:'M4 7h10M4 12h8M4 17h6M18 3v18M15 6l3-3 3 3M15 18l3 3 3-3',
    video:'M6 3v18l15-9Z',
    status:'M12 2a10 10 0 1 1-9.8 12M3 8l1-2M7 4l1-1M12 7v5l3 2',
    chat:'M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7 8h10M7 12h6',
    users:'M6 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M2 21a8 7 0 0 1 16 0M17 4a4 4 0 0 1 0 8M19 15q3 2 3 6',
    bell:'M4 17h16l-2-4V9a6 6 0 1 0-12 0v4Zm5 3q3 4 6 0',
    cloud:'M6 18a5 5 0 0 1-1-10 7 7 0 0 1 13 0 5 5 0 0 1 1 10M8 16l3 3 5-6',
    more:'M3 6h18M3 12h18M3 18h18', close:'M5 5l14 14M5 19 19 5',
    arrow:'M3 12h18M14 5l7 7-7 7', right:'M9 5l7 7-7 7',
    link:'M5 19 19 5M6 5h13v13',
    edit:'M4 16 16 4l4 4L8 20l-5 1ZM13 7l4 4',
    back:'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2',
    key:'M5 10h14v11H5ZM7 10V8a5 5 0 0 1 10 0v2M12 14v3',
    exit:'M10 3H4v18h6M10 12h11M16 7l5 5-5 5',
    doc:'M5 2h9l5 5v15H5ZM14 2v6h5M9 12h6M9 16h6',
    eye:'M2 12Q12-4 22 12 12 28 2 12ZM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
    star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z'
  };
  const icon = key => {
    if (key === 'prime') {
      const mascot = el('span','pa-icon');
      mascot.dataset.mpPrimeIcon = '';
      mascot.setAttribute('aria-hidden','true');
      return mascot;
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','pa-icon');
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',shapes[key] || shapes.doc);
    svg.append(path);
    return svg;
  };
  function button(label, click, className = '', symbol) {
    const b = el('button', className, label);
    b.type = 'button';
    if (symbol) b.prepend(icon(symbol));
    b.addEventListener('click', click);
    return b;
  }
  function storeLink(label='Ver tienda') {
    const link = el('a','pa-store', label);
    link.href = 'index.html';
    link.target = '_blank';
    link.rel = 'noopener';
    link.prepend(icon('link'));
    return link;
  }
  function brand() {
    const mark = el('a','pa-brand');
    mark.href = 'index.html';
    mark.innerHTML = '<img width="46" height="44" src="mpi_emblema_leon_cubierta.webp" alt=""><span>Mega Prime <b>Importaciones</b></span>';
    return mark;
  }

  function init() {
    const work = byId('workspace'), nav = one('#workspace > nav'), header = one('body > header');
    if (!work || !nav || !header || byId('paHome')) return;
    const mobile = matchMedia('(max-width: 900px)');
    const identity = byId('currentEditor'), logout = byId('headerLogout');
    const draftBar = byId('mpDraftBar'), draftStatus = byId('mpDraftStatus');
    const home = el('section','tab');
    home.id = 'paHome';
    home.hidden = true;
    draftBar.after(home);
    const account = () => {
      if (work.hidden || work.inert || !window.MP?.session?.user?.id) return null;
      return typeof member !== 'undefined' && member?.id === MP.session.user.id ? member : null;
    };
    const byText = text => all('button', nav).find(b => b.textContent.includes(text));
    const homeButton = button('Inicio', () => showHome());
    // Reservar data-tab a los apartados originales. Al retirar permisos, el registro elige el primer editor autorizado.
    homeButton.id = 'paHomeButton';
    const target = {
      home: homeButton, products: byText('Productos y categorías'), calc: byText('Administrar calculadora de materiales'),
      prime: byText('Editar chatbot'), videos: one('[data-video-view="all"]', nav),
      moreVideos: one('[data-video-view="more"]', nav), comments: byText('Comentarios de estados'),
      tools: byText('Abrir Calculadora Premium'), trade: byText('Plantillas y actualizaciones'),
      security: byText('Seguridad y recuperación'), visibility: byText('desactivar apartados')
    };
    for (const b of all('button',nav)) {
      if (b.dataset.tab) target[b.dataset.tab] = b;
      if (b.id) target[b.id] = b;
    }
    const groups = [
      ['', [
        ['home','Inicio','home'],['products','Productos','cube'],['calc','Calculadora de materiales','calc'],
        ['contentTab','Contenido','layers'],['mp-open-section-order','Orden de la portada','order'],
        ['videos','Fotos y videos','video'],['postsTab','Publicaciones y estados','status']
      ]],
      ['Atención', [
        ['inquiriesTab','Consultas','chat'],['prime','Asistente Prime','prime'],['contactsTab','Contactos','users'],
        ['comments','Comentarios de estados','chat'],['customerReviewsNav','Reseñas de clientes','star']
      ]],
      ['Tienda', [
        ['roofingTab','Tejas españolas y SEO','home'],['visibility','Visibilidad de la tienda','eye'],
        ['moreVideos','Más videos','video'],['videoManagementTab','Administrar videos','video'],
        ['tools','Calculadora Premium','link'],['trade','Plantillas y acuerdos TLC','doc']
      ]],
      ['Sistema', [
        ['modulesTab','Módulos','layers'],['historyTab','Respaldo','back'],['usersTab','Usuarios y sesiones','users'],
        ['security','Seguridad y recuperación','key'],['changePassword','Cambiar mi contraseña','key'],['logout','Cerrar sesión','exit']
      ]]
    ];
    // Los botones sin ID se restauran por textContent. El texto compacto solo se pinta mediante CSS.
    const menu = el('div','pa-menu');
    const remaining = new Set(all('button',nav));
    for (const [title, items] of groups) {
      const group = el('div','mpi-admin-nav-group');
      if (title) group.append(el('span','mpi-admin-nav-title',title));
      for (const [key,label,symbol] of items) {
        const b = target[key];
        if (!b) continue;
        remaining.delete(b);
        const original = el('span','pa-sr');
        for (const node of [...b.childNodes]) {
          if (node.nodeType === Node.TEXT_NODE) original.append(node);
        }
        b.title = original.textContent.trim();
        b.dataset.caption = label;
        b.setAttribute('aria-label',label);
        b.prepend(icon(symbol),original);
        group.append(b);
      }
      menu.append(group);
    }
    if (remaining.size) {
      const extra = el('div','mpi-admin-nav-group');
      extra.append(...remaining);
      menu.append(extra);
    }
    nav.id = nav.id || 'paMenu';
    nav.setAttribute('aria-label','Administración');
    const closer = button('', () => toggleMenu(false,true), 'pa-close', 'close');
    closer.setAttribute('aria-label','Cerrar menú');
    closer.dataset.panelAction = 'true';
    const navHead = el('div','pa-navhead');
    navHead.append(brand(),closer);
    nav.replaceChildren(navHead,menu);
    if (identity) nav.append(identity);

    const opener = button('', () => toggleMenu(true),'pa-open','more');
    opener.setAttribute('aria-label','Abrir menú');
    const crumb = el('strong','pa-crumb','Resumen');
    const trail = el('div','pa-trail','Administración');
    trail.append(icon('right'),crumb);
    const shade = el('div','pa-shade');
    shade.hidden = true;
    shade.addEventListener('click', () => toggleMenu(false,true));
    nav.before(shade);
    const badge = one('.mp-unread-badge',nav);
    const bell = button('',() => go('inquiriesTab'),'pa-bell','bell');
    bell.setAttribute('aria-label','Abrir consultas');
    const syncText = el('span');
    const cloud = button('', () => {
      if (!account()) return;
      if (home.hidden) work.classList.add('pa-sync-open');
      else work.classList.toggle('pa-sync-open');
      if (!home.hidden && !work.classList.contains('pa-sync-open') && !work.classList.contains('pa-warning')) return;
      draftBar.scrollIntoView({block:'center'});
      draftBar.focus({preventScroll:true});
    },'pa-cloud','cloud');
    draftBar.tabIndex = -1;
    cloud.append(syncText);
    const profile = el('details','pa-account');
    const profileButton = el('summary','','MP');
    profileButton.setAttribute('aria-label','Mi cuenta');
    const accountInfo = el('div'), person = el('strong'), role = el('small');
    accountInfo.append(person,role,logout);
    profile.append(profileButton,accountInfo);
    header.replaceChildren(opener,brand(),trail,cloud,bell,storeLink(),profile);

    const bottom = el('div','pa-bottom');
    bottom.setAttribute('role','navigation');
    bottom.setAttribute('aria-label','Accesos rápidos');
    const shortcuts = new Map();
    for (const [key,label,symbol] of [['home','Inicio','home'],['calc','Cálculo','calc'],['inquiriesTab','Consultas','chat'],['prime','Prime','prime'],['menu','Más','more']]) {
      const control = button(label, () => key === 'menu' ? toggleMenu(true) : go(key),'',symbol);
      shortcuts.set(key,control);
      bottom.append(control);
    }
    work.append(bottom);
    const menuButtons = [opener,shortcuts.get('menu')];
    for (const b of menuButtons) {
      b.setAttribute('aria-controls',nav.id);
      b.setAttribute('aria-expanded','false');
    }
    function toggleMenu(open, focus = false) {
      const visible = open && mobile.matches && !!account();
      work.classList.toggle('pa-open-menu',visible);
      document.documentElement.classList.toggle('pa-modal',visible);
      shade.hidden = !visible;
      menuButtons.forEach(b => b.setAttribute('aria-expanded',String(visible)));
      if (visible) {
        profile.open = false;
        closer.focus({preventScroll:true});
      } else if (focus && mobile.matches) opener.focus({preventScroll:true});
    }
    mobile.addEventListener('change', () => toggleMenu(false));
    document.addEventListener('click', event => {
      if (profile.open && !profile.contains(event.target)) profile.open = false;
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        if (!shade.hidden) toggleMenu(false,true);
        if (profile.open) {profile.open = false; profileButton.focus();}
      }
      if (event.key !== 'Tab' || shade.hidden) return;
      const nodes = all('a,button:not([hidden]):not(:disabled)',nav).filter(n => n.getClientRects().length);
      const first = nodes[0], last = nodes.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    });

    function available(key) {
      const b = target[key], user = account();
      if (key === 'menu') return !!user;
      if (!user || !b || b.hidden || b.disabled || !b.isConnected || b.getAttribute('aria-disabled') === 'true') return false;
      if ((b.classList.contains('owner') || key === 'calc') && user.role !== 'owner') return false;
      const permission = b.dataset.permission || ({inquiriesTab:'manage_inbox',prime:'manage_chatbot',contentTab:'edit_content',postsTab:'manage_posts'})[key];
      if (permission && !window.MP_can?.(permission)) return false;
      return !b.dataset.moduleKey || window.MP_enabledModules?.has(b.dataset.moduleKey) !== false;
    }
    function go(key) {
      if (!available(key)) return false;
      target[key].click();
      return true;
    }
    function showHome() {
      for (const tab of all('.tab',work)) tab.hidden = tab !== home;
      all('button.is-current',nav).forEach(b => { b.classList.remove('is-current'); b.removeAttribute('aria-current'); });
      homeButton.classList.add('is-current');
      homeButton.setAttribute('aria-current','page');
      refresh();
    }
    // Abrir por el selector existente activa también la restauración del apartado y su vista previa.
    window.MP_premiumSection = key => {
      const select = one('#contentForms > select');
      if (!select || !available('contentTab') || ![...select.options].some(opt => opt.value === key)) return false;
      if (!go('contentTab')) return false;
      select.value = key;
      select.dispatchEvent(new Event('change',{bubbles:true}));
      select.scrollIntoView({block:'start'});
      return true;
    };
    nav.addEventListener('click',event => {
      const control = event.target.closest('button');
      if (!control || control === closer) return;
      work.classList.toggle('pa-order',!!byId('mp-section-order'));
      toggleMenu(false);
      if (!control.dataset.panelAction && control.id !== 'mp-open-section-order' && control !== target.visibility && control !== target.changePassword && control !== target.logout) {
        window.scrollTo({top:0,behavior:'instant'});
      }
      work.classList.remove('pa-sync-open');
      schedule();
    });

    const heading = el('div','pa-heading');
    const revisionBadge = el('span','pa-revision');
    heading.append(el('h1','','Panel de la tienda'),revisionBadge);
    const stats = el('div','pa-stats');
    const columns = el('div','pa-columns');
    const main = el('div','pa-column'), aside = el('div','pa-column');
    const attention = el('div','pa-card pa-attention');
    const coverLink = button('',() => window.MP_premiumSection('hero'),'pa-card pa-cover');
    coverLink.innerHTML = '<img src="premium-portada.webp" alt="" loading="lazy"><strong>Portada de la tienda</strong><span>Editar contenido</span>';
    one('span',coverLink).append(icon('arrow'));
    aside.append(coverLink,attention,storeLink());
    columns.append(main,aside);
    home.append(heading,el('p','pa-lede','Revisa los cambios pendientes y continúa donde te quedaste.'),stats,columns);
    const draftTypes = [
      ['materials','Calculadora de materiales','calc'],['catalog','Productos y categorías','products'],
      ['posts','Publicaciones y estados','postsTab'],['videos','Fotos y videos','videos'],
      ['chatbot','Asistente Prime','prime'],['notes','Notas de consultas','inquiriesTab'],
      ['seo','Tejas españolas y SEO','roofingTab'],['trade','Plantillas y acuerdos TLC','trade'],
      ['visibility','Visibilidad de la tienda','visibility'],['contact','Contacto de WhatsApp','contentTab'],
      ['location','Dirección del local','contentTab'],['social','Redes sociales','contentTab'],
      ['company','Misión y visión','contentTab'],['content','Contenido de la tienda','contentTab'],
      ['content-files','Archivos de contenido','contentTab'],['campaign','Campaña','contactsTab'],['list','Lista de contactos','contactsTab']
    ];
    function getDrafts() {
      const records = [];
      if (!window.MPDrafts?.ready) return records;
      for (const [scope,label,key] of draftTypes) {
        if (!available(key) || !window.MPDrafts.safe(scope)) continue;
        let title = label;
        if (scope === 'catalog') title = one('#catalogManagerTab .mp-catalog-editor .mp-media-preview-card h3')?.textContent || label;
        if (scope === 'posts') title = byId('postTitle')?.value || label;
        if (scope === 'videos') title = byId('videoTitle')?.value || label;
        const active = one('button.is-current', nav) === target[key];
        records.push({key,scope,label,title,active});
      }
      // Al salir de una sección el borrador de ese editor tiene preferencia.
      return records.sort((a,b) => Number(b.scope === lastScope || b.active) - Number(a.scope === lastScope || a.active));
    }
    let lastScope;
    nav.addEventListener('click',event => {
      const control = event.target.closest('button');
      const last = draftTypes.find(([scope,,key]) => target[key] === control && window.MPDrafts?.safe?.(scope));
      if (last) lastScope = last[0];
      else if (control === homeButton) {
        const prev = draftTypes.find(([scope,,key]) => target[key]?.classList.contains('is-current') && window.MPDrafts?.safe?.(scope));
        if (prev) lastScope = prev[0];
      }
    },true);
    function resume(record) {
      if (!record || !window.MPDrafts?.safe(record.scope) || !go(record.key)) return;
      const actions = {contact:window.MP_openContacts,social:window.MP_openSocialEditor,location:window.MP_openLocationEditor};
      if (actions[record.scope]) actions[record.scope]();
      const selector = {
        catalog:'.mp-catalog-editor', content:'#contentForms', 'content-files':'#contentForms',
        company:'#companyMission', posts:'#postTitle', videos:'#videoTitle', chatbot:'#faqTab'
      }[record.scope];
      if (selector) {
        const field = one(selector);
        if (field?.closest('details')) field.closest('details').open = true;
        field?.scrollIntoView({block:'start'});
      }
    }
    const startAction = () => ['products','contentTab','inquiriesTab','postsTab','prime','videos','calc'].find(available);
    function stat(symbol,value,name,hint,click) {
      const b = button('',click,'pa-stat pa-card pa-'+symbol);
      const disc = el('span','pa-disc'), body = el('span','pa-data');
      disc.append(icon(symbol));
      body.append(el('strong','',value),el('span','',name),el('small','',hint));
      b.append(disc,body,icon('right'));
      return b;
    }
    function feature(record,key) {
      const card = el('div','pa-feature');
      const title = record?.title || target[key]?.dataset.caption || 'Tu cuenta';
      card.append(el('span','pa-kicker',record ? 'Continuar editando' : 'Acceso rápido'),el('strong','',title));
      card.append(el('span','pa-caption',record ? (record.title === record.label ? 'Borrador de tu cuenta' : record.label) : 'Administra tu tienda'));
      const cta = button(record ? 'Retomar borrador' : 'Abrir apartado',() => record ? resume(record) : go(key),'pa-gold');
      cta.append(icon('arrow'));
      card.append(cta);
      const roof = el('div','pa-sketch');
      roof.setAttribute('aria-hidden','true');
      // Perspectiva de una cubierta metálica. El SVG decorativo no requiere archivos de producto.
      roof.innerHTML = '<svg viewBox="0 0 260 126" fill="#294b58" stroke-linejoin="round"><g stroke="#b1935c" stroke-width="1"><path d="M5 73 102 7l8 2 5 15 14 5 11-10 8 2 5 15 14 5 11-10 8 2 5 15 14 5 11-10 8 2 5 15 22 7-96 56-22-7-6-16-8-2-11 10-14-4-5-15-8-3-11 11-14-5-5-15-8-2-11 10-14-5-5-15Z"/><path d="M5 73 102 7M13 65 110 9M18 80l97-56M32 85l97-56M43 75l97-56M51 77l97-56M56 92l97-56M70 97l97-56M81 86l97-55M89 89l97-56M94 104l97-56M108 108l97-55M119 98l97-55M127 100l97-55M133 116l96-56"/></g><path d="m3 73 10-8 5 15 14 5 11-10 8 2 5 15 14 5 11-11 8 3 5 15 14 4 11-10 8 2 6 16 22 7" fill="none" stroke="#f3ca70" stroke-width="2.5"/></svg>';
      card.append(roof);
      return card;
    }
    function listBox(title,action) {
      const box = el('div','pa-card pa-list');
      const head = el('div','pa-list-head');
      head.append(el('strong','',title));
      if (action) {
        const link = button('Ver todas',action);
        link.append(icon('arrow'));
        head.append(link);
      }
      box.append(head);
      return box;
    }
    function row(symbol,title,label,click,tone='',caption) {
      const b = button('',click,'pa-row');
      const text = el('span','pa-rowtext');
      text.append(el('strong','',title));
      if (caption) text.append(el('small','',caption));
      b.append(icon(symbol),text);
      if (label) b.append(el('span','pa-chip '+tone,label));
      b.append(icon('right'));
      return b;
    }
    function openProduct(item) {
      if (!available('products')) return;
      if (window.MPDrafts?.safe('catalog')) { go('products'); return; }
      window.MP_openCatalog?.('products');
      const options = all('#catalogManagerTab .mp-saved-media-open').filter(card => one('strong',card)?.textContent === item.name);
      // No alterar los filtros ni sustituir una ficha de nombre ambiguo.
      if (options.length === 1) options[0].click();
      else one('#catalogManagerTab .mp-catalog-toolbar')?.scrollIntoView({block:'start'});
    }
    function renderHome(records,pending) {
      const products = available('products') && Array.isArray(draft?.products) ? draft.products.filter(p => p && !p.mergedInto) : [];
      const roofs = products.filter(p => /^cubiertas?$/i.test(p.category?.trim?.()));
      const cards = [];
      if (available('products')) cards.push(stat('home',roofs.length || products.length,roofs.length ? 'Cubiertas' : 'Productos','Abrir catálogo',() => go('products')));
      if (available('inquiriesTab')) cards.push(stat('chat',pending || '—',pending === '1' ? 'Consulta' : 'Consultas','Sin revisar',() => go('inquiriesTab')));
      const list = listBox('Borradores');
      for (const record of records) list.append(row('edit',record.title,'Retomar',() => resume(record),'',record.label !== record.title ? record.label : ''));
      cards.push(stat('edit',String(records.length),records.length === 1 ? 'Borrador' : 'Borradores',records.length ? 'Continuar edición' : 'Ver autoguardado',() => {
        if (!records.length) {cloud.click();return;}
        if (records.length === 1) resume(records[0]);
        else {list.scrollIntoView({block:'center'});one('button',list)?.focus({preventScroll:true});}
      }));
      stats.replaceChildren(...cards);
      const blocks = [], key = startAction();
      if (records.length || key) blocks.push(feature(records[0],key));
      if (records.length > 1) blocks.push(list);
      if (products.length) {
        const box = listBox(roofs.length ? 'Fichas de cubiertas' : 'Fichas de productos',() => go('products'));
        const rows = roofs.length ? roofs : products;
        for (const item of rows.slice(0,3)) {
          const published = current?.products?.find(p => p.id === item.id);
          const status = !published || JSON.stringify(item) !== JSON.stringify(published) ? 'Borrador' : published.published === false ? 'Oculta' : 'Publicada';
          box.append(row('doc',item.name,status,() => openProduct(item), status === 'Publicada' ? '' : 'pa-amber'));
        }
        blocks.push(box);
      }
      if (!blocks.length) blocks.push(el('p','pa-card','Abre el menú para ver los apartados disponibles para tu cuenta.'));
      main.replaceChildren(...blocks);
      coverLink.hidden = !available('contentTab') || !one('#contentForms > select option[value="hero"]');
      attention.replaceChildren();
      if (available('prime')) {
        const enabled = current?.chatbot?.visible !== false && current?.visibility?.sections?.chatbot !== false;
        attention.append(row('prime',current?.chatbot?.name || 'Asistente Prime','',() => go('prime'),'',enabled ? 'Configurar asistente' : 'Oculto en la tienda'));
      }
      if (available('inquiriesTab')) attention.append(row('chat','Consultas pendientes',pending,() => go('inquiriesTab'),'pa-amber'));
      attention.hidden = !attention.childElementCount;
    }

    const historyTab = byId('historyTab');
    const historyBox = byId('history');
    const backupMain = el('div','pa-card pa-backup-main'), backupSide = el('div','pa-column');
    const backupDraft = el('div','pa-card pa-saved');
    const storage = el('div','pa-card pa-storage'), total = el('strong'), files = el('p');
    const backupLayout = el('div','pa-columns');
    const live = el('div','pa-live');
    live.innerHTML = '<img src="premium-portada.webp" alt="" loading="lazy"><div><span class="pa-kicker">En línea</span><strong>Versión actual</strong></div>';
    one('div',live).append(storeLink());
    if (historyTab && historyBox) {
      one('h1',historyTab).textContent = 'Publicación y respaldo';
      backupMain.append(el('h3','','Versiones de la tienda'),live,historyBox,...all(':scope > p',historyTab));
      storage.append(el('h3','','Espacio de mis videos'),total,files,button('Revisar archivos',() => go('videos'),'','video'));
      backupSide.append(backupDraft,storage);
      backupLayout.append(backupMain,backupSide);
      historyTab.append(backupLayout);
    }
    // Una sola tarjeta para Inicio y Respaldo. No sondea en segundo plano
    // ni guarda mediciones en el borrador o en el almacenamiento del navegador.
    const usageCard = el('div','pa-card pa-usage');
    const meters = el('div'), measured = el('small');
    const refreshUsage = button('Actualizar',loadUsage);
    refreshUsage.setAttribute('aria-label','Actualizar el espacio utilizado en Supabase');
    const usageFooter = el('div','pa-usage-footer');
    measured.setAttribute('role','status');
    usageFooter.append(measured,refreshUsage);
    usageCard.append(el('h3','','Espacio en Supabase'),el('small','','Este proyecto · Plan gratuito'),meters,usageFooter);
    let usageRequest = 0, usageOwner = '';
    function clearUsage() {
      ++usageRequest;
      usageOwner = '';
      usageCard.remove();
      meters.replaceChildren();
      measured.textContent = '';
    }
    function showUsage(user,host) {
      if (usageOwner && (user?.role !== 'owner' || user.id !== usageOwner || !host)) clearUsage();
      if (!host || user?.role !== 'owner' || usageCard.parentElement === host) return;
      if (host === aside) host.append(usageCard);
      else host.prepend(usageCard);
      if (!usageOwner) {
        usageOwner = user.id;
        loadUsage();
      }
    }
    function usageMeter(label,bytes,limit,capacity) {
      if (!Number.isFinite(bytes) || bytes < 0) throw Error('Medición incompleta');
      const format = value => value.toLocaleString('es-EC',{maximumFractionDigits:1});
      const percent = 100 * bytes / limit;
      const amount = bytes > 0 && bytes < 100000 ? '<0,1' : format(bytes / 1e6);
      const value = percent > 0 && percent < 0.1 ? '<0,1' : format(percent);
      const row = el('div','pa-usage-row');
      const line = el('div'), bar = el('progress');
      line.append(el('strong','',label),el('span','',value+' %'));
      bar.max = limit;
      bar.value = Math.min(limit,bytes);
      bar.setAttribute('aria-label',label);
      bar.setAttribute('aria-valuetext',amount+' MB de '+capacity);
      if (percent >= 80) row.classList.add('pa-usage-high');
      row.append(line,bar,el('small','',amount+' MB de '+capacity));
      return row;
    }
    async function loadUsage() {
      const user = account();
      if (user?.role !== 'owner' || user.id !== usageOwner) return;
      const request = ++usageRequest;
      refreshUsage.disabled = true;
      measured.textContent = 'Consultando el uso…';
      try {
        const data = await MP.request('/rest/v1/rpc/owner_project_usage',{method:'POST',body:{}});
        if (request !== usageRequest || user.id !== account()?.id || account()?.role !== 'owner') return;
        const time = new Date(data.measured_at);
        if (!Number.isFinite(time.getTime())) throw Error('Fecha inválida');
        meters.replaceChildren(
          usageMeter('Base de datos',data.database_bytes,500e6,'500 MB'),
          usageMeter('Archivos',data.storage_bytes,1e9,'1 GB')
        );
        measured.textContent = 'Actualizado a las '+time.toLocaleTimeString('es-EC',{hour:'2-digit',minute:'2-digit',hour12:false});
      } catch {
        if (request !== usageRequest) return;
        meters.replaceChildren();
        measured.textContent = 'No se pudo consultar el uso. Intenta de nuevo.';
      } finally {
        if (request === usageRequest) refreshUsage.disabled = false;
      }
    }
    let storageRequest = 0;
    function checkStorage() {
      const user = account(), request = ++storageRequest;
      if (!user || user.role !== 'owner' || !available('videos') || !window.MP_can?.('upload_media') || !window.MP_videoUsage) {
        storage.hidden = true; return;
      }
      storage.hidden = false;
      total.textContent = '…';
      files.textContent = 'Consultando tus archivos';
      Promise.resolve().then(() => window.MP_videoUsage()).catch(() => null).then(usage => {
        if (storageRequest !== request || user.id !== account()?.id || historyTab.hidden) return;
        const valid = Number.isFinite(usage?.bytes) && Number.isFinite(usage?.count);
        total.textContent = valid ? (usage.bytes / 1e6).toLocaleString('es-EC',{maximumFractionDigits:2})+' MB' : '—';
        files.textContent = valid ? usage.count + (usage.count === 1 ? ' archivo guardado' : ' archivos guardados') : 'No se pudo confirmar el espacio utilizado.';
      });
    }
    function renderBackup(records) {
      backupDraft.replaceChildren(el('h3','','Autoguardado'),el('p','',draftStatus.textContent));
      if (records.length) {
        const rec = records[0];
        backupDraft.append(el('strong','',rec.title),button('Retomar borrador',() => resume(rec),'pa-gold','edit'));
      }
    }

    // El detalle sigue siendo el artículo original. Filtrar nunca reemplaza una nota, un adjunto o un botón de respuesta.
    const inbox = byId('inquiries'), inquiriesTab = byId('inquiriesTab');
    const sidebar = el('div','pa-card pa-thread-list'), threads = el('div','pa-threads');
    const search = el('input'), filter = el('select');
    search.type = 'search';
    search.placeholder = 'Buscar consulta';
    search.setAttribute('aria-label',search.placeholder);
    filter.setAttribute('aria-label','Filtrar consultas por estado');
    for (const text of ['Todas las consultas','Sin revisar','En proceso','Resueltas']) filter.append(new Option(text));
    const threadHead = el('div','pa-list-head'), count = el('span','pa-chip pa-amber');
    threadHead.append(el('strong','','Bandeja'),count);
    sidebar.append(threadHead,search,filter,threads);
    const inboxLayout = el('div','pa-inbox');
    const details = el('div','pa-card pa-detail');
    const back = button('Volver a la bandeja',() => {
      inboxLayout.classList.remove('pa-reading');
      search.focus({preventScroll:true});sidebar.scrollIntoView({block:'start'});
    },'pa-back');
    let selectedId = '';
    const normalize = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    function updateThreads() {
      const canRead = available('inquiriesTab');
      if (!canRead) {
        threads.replaceChildren();
        count.textContent = search.value = selectedId = '';
        filter.selectedIndex = 0;
        inboxLayout.classList.remove('pa-reading');
        return;
      }
      const searchText = normalize(search.value.trim());
      const articles = all(':scope > article',inbox);
      const pending = articles.filter(a => /No revisado$/i.test(one('strong',a)?.textContent || '')).length;
      count.textContent = pending + (pending === 1 ? ' pendiente' : ' pendientes');
      const matches = [];
      for (const article of articles) {
        const field = one('textarea[data-inquiry]',article);
        if (!field) continue;
        if (!field.placeholder) field.placeholder = 'Escribe una nota o prepara tu respuesta';
        const title = one('strong',article)?.textContent || '';
        const body = one('p',article)?.textContent || '';
        const level = /No revisado$/i.test(title) ? 1 : /en proceso$/i.test(title) ? 2 : 3;
        const id = field.dataset.inquiry;
        const match = (!filter.selectedIndex || filter.selectedIndex === level) && normalize(title+' '+body).includes(searchText);
        if (!match && document.activeElement !== field) {article.hidden = true;continue;}
        if (document.activeElement === field) selectedId = id;
        matches.push({article,id,title,body,level});
      }
      const previous = selectedId;
      if (!matches.some(m => m.id === selectedId)) selectedId = matches[0]?.id || '';
      if (selectedId !== previous) inboxLayout.classList.remove('pa-reading');
      const buttons = [];
      for (const item of matches) {
        const card = button('',() => {
          selectedId = item.id;
          for (const entry of matches) {
            entry.article.hidden = entry !== item;
            entry.button.setAttribute('aria-pressed',String(entry === item));
          }
          inboxLayout.classList.add('pa-reading');
          if (mobile.matches) {
            back.focus({preventScroll:true});
            details.scrollIntoView({block:'start'});
          }
        },'pa-thread');
        item.button = card;
        card.setAttribute('aria-pressed',String(selectedId === item.id));
        const name = item.title.replace(/^(📋|💬) /,'').replace(/ · (🔴 No revisado|en proceso|resuelta)$/i,'');
        const question = item.body.split(' · ').slice(1).join(' · ') || item.body;
        card.append(el('strong','',name),el('span','',question),el('small','',filter.options[item.level].text));
        item.article.hidden = selectedId !== item.id;
        buttons.push(card);
      }
      if (!buttons.length) buttons.push(el('p','',articles.length ? 'No hay coincidencias.' : 'No hay consultas para mostrar.'));
      const scroll = threads.scrollTop;
      threads.replaceChildren(...buttons);
      threads.scrollTop = scroll;
      details.hidden = !matches.length && !articles.some(a => !one('textarea[data-inquiry]',a));
      inboxLayout.classList.toggle('pa-empty',details.hidden);
    }
    if (inbox && inquiriesTab) {
      const title = one('h1',inquiriesTab);
      title.textContent = 'Consultas';
      const help = el('p','pa-lede','Las consultas y cotizaciones se eliminan después de 90 días seguidos como resueltas. Las pendientes y en proceso se conservan.');
      inquiriesTab.prepend(title,help,inboxLayout);
      details.append(back,inbox);
      inboxLayout.append(sidebar,details);
      search.addEventListener('input',updateThreads);
      filter.addEventListener('change',updateThreads);
      new MutationObserver(updateThreads).observe(inbox,{childList:true});
    }

    // El selector de apartados siempre queda a la vista. Los atajos originales se pueden desplegar.
    const quick = one('#contentForms .mp-content-shortcuts');
    if (quick) {
      const disclosure = el('details','pa-quick');
      disclosure.dataset.permission = 'edit_content';
      disclosure.append(el('summary','','Accesos directos del editor'));
      quick.before(disclosure);
      disclosure.append(quick);
    }
    const editorSelect = one('#contentForms > select');
    const preview = byId('previewFrame');
    const previewAction = button('Vista previa',() => preview?.scrollIntoView({block:'start'}),'pa-preview','eye');
    const editAction = button('Volver al editor',() => editorSelect?.scrollIntoView({block:'start'}),'pa-edit','edit');
    if (editorSelect && preview) {
      editorSelect.before(previewAction);
      preview.before(editAction);
    }

    function setText(node,value) { if (node && node.textContent !== value) node.textContent = value; }
    let frame, opened, historyOpen = false, signature = '';
    function schedule() {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; refresh(); });
    }
    function refresh() {
      const user = account();
      document.documentElement.classList.toggle('pa-active',!!user);
      if (!user) {
        if (usageOwner) clearUsage();
        toggleMenu(false);
        profile.open = false;
        person.textContent = role.textContent = '';
        return;
      }
      const identityKey = user.id+'|'+user.role;
      if (opened !== identityKey) {
        const first = !opened;
        opened = identityKey;
        signature = '';
        const params = new URLSearchParams(location.search);
        if (first && !window.MP_adminNavigated && !params.has('tab') && !params.has('seccion') &&
            history.state?.mpSection?.account !== user.id && !byId('contentTab')?.hidden) {
          showHome();
          return;
        }
      }
      setText(person,user.display_name || user.email || 'Mi cuenta');
      setText(role,user.role === 'owner' ? 'Propietario' : 'Editor');
      setText(profileButton,person.textContent.trim().split(/\s+/).slice(0,2).map(word => word[0]).join('').toUpperCase() || 'MP');
      const selected = one('button.is-current',nav);
      const isHome = !home.hidden;
      setText(crumb,isHome ? 'Resumen' : selected?.dataset.caption || selected?.textContent?.trim() || 'Tienda');
      work.classList.toggle('pa-at-home',isHome);
      work.classList.toggle('pa-order',!!byId('mp-section-order'));
      const warning = draftStatus.dataset.warning === 'true';
      const text = draftStatus.textContent;
      const synced = /^(Borrador sincronizado|Borrador recuperado de otro|Sincronización activa)/i.test(text);
      work.classList.toggle('pa-warning',warning);
      cloud.classList.toggle('pa-caution',warning);
      cloud.title = text || 'Estado del borrador';
      cloud.setAttribute('aria-label',cloud.title);
      setText(syncText,warning ? 'Revisar borrador' : synced ? 'Sincronizado' : /sincronizando/i.test(text) ? 'Sincronizando…' : /pendiente/i.test(text) ? 'Pendiente' : 'Autoguardado');
      const pending = badge?.textContent.trim() || '';
      bell.hidden = !available('inquiriesTab');
      bell.classList.toggle('pa-dot',Number(pending) > 0);
      if (badge) badge.classList.toggle('pa-zero',!(Number(pending) > 0));
      for (const group of menu.children) group.hidden = !one('button:not([hidden])',group);
      for (const [key,b] of shortcuts) {
        b.hidden = !available(key);
        const current = key === 'home' ? isHome : key !== 'menu' && target[key] === selected;
        if (current) b.setAttribute('aria-current','page');
        else b.removeAttribute('aria-current');
        if (key === 'inquiriesTab') b.classList.toggle('pa-dot',Number(pending)>0);
      }
      const revision = byId('revision')?.textContent.trim() || '';
      setText(revisionBadge,revision);
      revisionBadge.hidden = !revision;
      revisionBadge.classList.toggle('pa-caution',!/^Tienda publicada/.test(revision));
      if (!available('inquiriesTab') && threads.childElementCount) updateThreads();
      if (historyTab && historyOpen !== !historyTab.hidden) {
        historyOpen = !historyTab.hidden;
        if (historyOpen) checkStorage();
      }
      if (historyOpen && (!available('videos') || !window.MP_can?.('upload_media'))) storage.hidden = true;
      showUsage(user,isHome ? aside : historyOpen ? backupSide : null);
      if (!isHome && !historyOpen) {signature = '';return;}
      const records = getDrafts();
      const next = JSON.stringify([isHome,historyOpen,pending,records,historyOpen && text,
        Object.keys(target).filter(available),draft.products?.map(p => [p?.name,p?.published,p?.category,p?.mergedInto]),
        current?.chatbot?.name,current?.chatbot?.visible,revision]);
      if (signature === next) return;
      signature = next;
      if (isHome) renderHome(records,pending);
      if (historyOpen) renderBackup(records);
    }
    const observer = new MutationObserver(schedule);
    if (editorSelect) editorSelect.addEventListener('change',schedule);
    observer.observe(work,{attributes:true,attributeFilter:['hidden','inert']});
    for (const tab of all(':scope > .tab',work)) observer.observe(tab,{attributes:true,attributeFilter:['hidden']});
    for (const b of all('button',nav)) observer.observe(b,{attributes:true,attributeFilter:['hidden','disabled','class']});
    for (const node of [draftStatus,byId('revision'),badge]) {
      if (node) observer.observe(node,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['data-warning']});
    }
    for (const type of ['mp:permissions','mp:draft-changed','mpi:admin-modules-updated','mp:video-view','pageshow']) window.addEventListener(type,schedule);
    window.addEventListener('mp:session-locked',() => {
      opened = signature = selectedId = lastScope = '';
      clearUsage();
      ++storageRequest;
      historyOpen = false;
      main.replaceChildren();
      stats.replaceChildren();
      attention.replaceChildren();
      threads.replaceChildren();
      backupDraft.replaceChildren();
      toggleMenu(false);
      schedule();
    });

    document.documentElement.classList.add('mp-premium','pa-ready');
    schedule();
  }

  if (document.readyState !== 'complete' && !one('#workspace > nav[data-mpi-polished]')) document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();
