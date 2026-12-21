/* Portada de la tienda. Conserva el catálogo, el buscador y las acciones del CMS. */
(() => {
  'use strict';
  if (!document.documentElement.matches('.mp-premium.mp-store') ||
      new URLSearchParams(location.search).get('tool') === 'calculator') return;

  const $ = selector => document.querySelector(selector);
  const header = $('#mpi85StickyHeader');
  const form = $('#searchForm');
  const hero = $('#inicio');
  const categories = $('#categories');
  if (!header || !form || !hero || !categories || $('#mp-premium-mobile')) return;

  const getConfig = () => window.MPI_CMS_ACTIVE || window.MPI_CMS_DEFAULTS || {};
  const phoneLink = () => {
    const source = $('#whatsappFloat');
    if (!source || source.hidden || source.classList.contains('mpi-cms-hidden') ||
        !/^https:\/\/wa\.me\/\d+/.test(source.href)) return '';
    return source.href;
  };
  const enabled = key => {
    const config = getConfig();
    return config.visibility?.[key] !== false && config.visibility?.sections?.[key] !== false &&
      !config.sections?.some(item => item.key === key && item.visible === false);
  };
  const create = (kind, cls, label) => {
    const item = document.createElement(kind);
    if (cls) item.className = cls;
    if (label) item.textContent = label;
    if (kind === 'button') item.type = 'button';
    return item;
  };
  const link = (label, href, cls) => {
    const item = create('a', cls, label);
    item.href = href;
    return item;
  };
  const icons = {
    menu: 'M3 5h18M3 12h18M3 19h18',
    down: 'm5 9 7 7 7-7',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    bag: 'M4 7h16l1.5 14h-19L4 7Zm4 2V6a4 4 0 0 1 8 0v3',
    home: 'M2 11 12 3l10 8m-17 0v10h14V11m-9 10v-7h4v7',
    catalog: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
    calc: 'M6 2h12a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM8 7h8M8 12h.2M12 12h.2M16 12h.2M8 17h.2M12 17h.2M16 17h.2',
    forward: 'M3 12h18m-7-7 7 7-7 7',
    expand: 'M5 19 19 5M6 5h13v13',
    chat: 'M4 17a9.2 9.2 0 1 1 3 3l-5 1 2-4Zm4-5h.3M12 12h.3M16 12h.3',
    star: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('mp-home-icon', 'mp-icon-' + name);
    path.setAttribute('d', icons[name]);
    svg.append(path);
    return svg;
  }
  const calcButton = (label, cls) => {
    const b = create('button', cls, label);
    b.dataset.mpiModule = 'calculators';
    b.addEventListener('click', () => window.openCalculator?.());
    return b;
  };
  function describeExpansion(button, target, open) {
    button.setAttribute('aria-controls', target.id);
    button.setAttribute('aria-expanded', String(open));
  }
  function toSentence(label) {
    const text = String(label || '').trim();
    return text && text === text.toLocaleUpperCase('es') ?
      text[0] + text.slice(1).toLocaleLowerCase('es').replace(/\b(pvc|wpc|spc|asa|uv|upvc)\b/g, t => t.toUpperCase()) : text;
  }

  // El contador y los eventos existentes de envío y de apertura permanecen en sus nodos.
  const cart = header.querySelector('.mpi93-cart-button');
  const count = $('#count');
  if (cart && count) {
    cart.replaceChildren(icon('bag'), create('span', 'mpi93-cart-label', 'Mi cotización'), count);
    const countLabel = () => cart.setAttribute('aria-label', 'Abrir mi cotización, productos ' + count.textContent);
    countLabel();
    new MutationObserver(countLabel).observe(count, {childList:true, characterData:true, subtree:true});
  }
  const input = $('#searchInput');
  input.type = 'search';
  input.enterKeyHint = 'search';
  form.setAttribute('role', 'search');
  form.dataset.mpiModule = 'catalog';
  form.querySelector('button').replaceChildren(icon('search'));
  form.addEventListener('submit', () => {
    if (typeof subcategory !== 'undefined') subcategory = 'Todos';
    document.querySelectorAll('#filters .on').forEach(b => b.classList.remove('on'));
    input.blur();
    requestAnimationFrame(() => $('#catalogo')?.scrollIntoView({block:'start'}));
  }, true);
  function clearQuery() {
    if (typeof query !== 'undefined') query = '';
    input.value = '';
  }
  input.addEventListener('search', () => {
    if (!input.value && typeof query !== 'undefined' && query) form.requestSubmit();
  });
  document.addEventListener('click', event => {
    if (event.target.closest('#categories .category,#filters button,.nav a[href="#catalogo"],#mpiNavMoreMenu a[href="#catalogo"],.corp-list a[href="#catalogo"]')) clearQuery();
  }, true);

  const tools = create('div', 'mp-home-tools');
  const toggle = create('button', 'mp-home-toggle');
  toggle.setAttribute('aria-label', 'Menú de productos y servicios');
  toggle.append(icon('menu'), create('span', '', 'Productos'), icon('down'));
  const menu = create('nav', 'mp-home-menu');
  menu.id = 'mp-home-menu';
  menu.setAttribute('aria-label', 'Productos y servicios');
  const projectsUrl = 'catalogo-digital.html#proyectos';
  const projects = link('Proyectos', projectsUrl, 'mp-home-projects');
  projects.dataset.mpiModule = 'catalog';
  const calc = calcButton('Calculadoras', 'mp-home-calculators');
  tools.append(toggle, menu, projects, calc);
  form.before(tools);
  const close = () => {
    menu.hidden = true;
    describeExpansion(toggle, menu, false);
  };
  close();
  function showMenu() {
    menu.replaceChildren();
    const add = node => menu.append(node);
    if (enabled('catalogo') && window.MPI_MODULES_ACTIVE?.catalog !== false) add(link('Ver catálogo', '#catalogo', 'mp-home-all'));
    // Reutilizar las rutas del CMS, incluidas las trasladadas por el menú adaptable.
    for (const source of document.querySelectorAll('#mpi85StickyHeader .nav .wrap > a,#mpiNavMoreMenu a')) {
      const href = source.getAttribute('href');
      if (!href || source.matches('[hidden],[data-mp-hidden="true"],[data-mp-module-hidden="true"]') ||
          (!enabled('catalogo') && href === '#catalogo') ||
          (!enabled('calculadora') && href === '#calculadora')) continue;
      const item = link(toSentence(source.textContent), href);
      item.addEventListener('click', e => { e.preventDefault(); source.click(); });
      add(item);
    }
    // Los enlaces internos secundarios pueden no llegar al menú heredado al actualizar el CMS.
    for (const entry of getConfig().header?.nav || []) {
      if (entry.action !== 'section' || entry.visible === false || !enabled(entry.target) ||
          !document.getElementById(entry.target) || [...menu.querySelectorAll('a')].some(a => a.hash === '#' + entry.target)) continue;
      add(link(toSentence(entry.label), '#' + entry.target));
    }
    if (!projects.hidden && window.MPI_MODULES_ACTIVE?.catalog !== false) add(link('Proyectos', projectsUrl, 'mp-menu-projects'));
    if ($('#videos')?.getClientRects().length && enabled('videos') && getConfig().videoLibrary?.visible !== false &&
        window.MPI_MODULES_ACTIVE?.communication !== false) add(link('Videoteca', '#videos'));
    if (phoneLink()) add(helpLink());
    // El menú adicional conserva la misión, la visión y las fichas informativas publicadas.
    const extra = header.querySelector('.nav .mpi-more-trigger');
    if (extra) {
      const extraButton = create('button','mpi-more-options','Más información');
      extraButton.addEventListener('click', () => {
        extra.click();
        const panel = $('.mpi-more-panel:not([hidden])');
        if (!panel) return;
        const rect = toggle.getBoundingClientRect();
        panel.style.width = Math.min(360, document.documentElement.clientWidth - 24) + 'px';
        panel.style.top = (rect.bottom + 8) + 'px';
        panel.style.left = Math.max(12, Math.min(rect.left, document.documentElement.clientWidth - panel.offsetWidth - 12)) + 'px';
        panel.style.maxHeight = 'calc(100vh - ' + (rect.bottom + 20) + 'px)';
        panel.querySelector('a')?.focus();
      });
      add(extraButton);
    }
    menu.hidden = false;
    describeExpansion(toggle, menu, true);
  }
  toggle.addEventListener('click', () => menu.hidden ? showMenu() : close());
  // Mantener la búsqueda y la cotización. El enlace sigue siendo compartible.
  tools.addEventListener('click', event => {
    const source = event.target.closest('a.mp-home-projects,a.mp-menu-projects');
    if (!source || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.altKey || event.shiftKey || typeof window.openDigitalCatalog !== 'function') return;
    event.preventDefault();
    (menu.contains(source) ? toggle : source).focus({preventScroll:true});
    window.openDigitalCatalog('proyectos');
  });
  menu.addEventListener('click', event => {
    if (event.target.closest('a,button')) close();
  });
  document.addEventListener('pointerdown', event => {
    if (!menu.hidden && !menu.contains(event.target) && !toggle.contains(event.target)) close();
  });
  document.addEventListener('focusin', event => {
    if (!menu.hidden && !menu.contains(event.target) && event.target !== toggle) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && (!menu.hidden || event.target.closest('.mpi-more-panel'))) {
      close();
      toggle.focus();
    }
  });

  const mobile = create('nav');
  mobile.id = 'mp-premium-mobile';
  mobile.setAttribute('aria-label', 'Navegación rápida');
  const home = link('Inicio', '#inicio', 'mp-mobile-item');
  const catalog = link('Catálogo', '#catalogo', 'mp-mobile-item');
  catalog.dataset.mpiModule = 'catalog';
  const calculate = calcButton('Calcular', 'mp-mobile-item');
  const prime = create('div', 'mp-mobile-item');
  prime.id = 'mp-mobile-prime';
  home.prepend(icon('home'));
  catalog.prepend(icon('catalog'));
  calculate.prepend(icon('calc'));
  mobile.append(home, catalog, calculate, prime);
  document.body.append(mobile);
  window.dispatchEvent(new Event('mp:mobile-ready'));
  function currentSection() {
    const offset = header.getBoundingClientRect().bottom;
    for (const [item, section] of [[home, hero], [catalog, $('#catalogo')]]) {
      const rect = section.getBoundingClientRect();
      if (rect.top <= offset + 24 && rect.bottom > offset) item.setAttribute('aria-current', 'location');
      else item.removeAttribute('aria-current');
    }
  }
  if ('IntersectionObserver' in window) {
    const tracker = new IntersectionObserver(currentSection, {threshold:[0, .1, .25, .5, .75, 1]});
    [hero, $('#catalogo')].forEach(el => tracker.observe(el));
  }
  currentSection();

  const actions = $('#inicio .hero-actions');
  const primary = actions.querySelector('.btn');
  primary.dataset.mpiModule = 'catalog';
  const heroCalc = calcButton('', 'mp-hero-calc');
  const featureButton = create('button','mp-feature-button','Destacados');
  featureButton.prepend(icon('star'));
  featureButton.append(icon('down'));
  featureButton.dataset.mpiModule = 'catalog';
  actions.append(heroCalc);
  const split = $('#inicio .hero-split');
  split.append(featureButton);
  const feature = $('#heroFeature');
  const details = create('div', 'mp-home-feature');
  details.id = 'mp-home-feature';
  details.dataset.mpiModule = 'catalog';
  details.append(feature);
  const summary = create('div', 'mp-hero-summary');
  const lead = create('span', 'mp-hero-lead');
  const more = create('button', 'mp-feature-more');
  summary.append(lead, more);
  actions.before(summary);
  const detailsCopy = create('div', 'mp-home-intro');
  detailsCopy.id = 'mp-feature-info';
  split.after(details, detailsCopy);
  function showInfo(open) {
    detailsCopy.hidden = !open;
    hero.classList.toggle('mp-info-closed', !open && !more.hidden && enabled('inicio'));
    more.textContent = open ? 'Ver menos' : 'Ver más';
    describeExpansion(more, detailsCopy, open);
  }
  showInfo(false);
  more.addEventListener('click', () => showInfo(detailsCopy.hidden));
  more.addEventListener('keydown', event => {
    if (event.key === 'Escape') showInfo(false);
  });
  const viewProduct = $('#heroOpen');
  viewProduct.replaceChildren('Ver producto', icon('forward'));
  for (const id of ['#heroPrev', '#heroNext']) $(id).replaceChildren(icon('down'));
  const name = $('#heroProductName');
  function labelProduct() {
    name.title = name.textContent;
    viewProduct.setAttribute('aria-label', 'Ver producto ' + name.textContent);
  }
  new MutationObserver(labelProduct).observe(name, {childList:true});
  labelProduct();
  const pause = $('#heroPause');
  // La preferencia se conserva durante las actualizaciones, solo en esta visita.
  let minimized = false;
  let autoPaused = false;
  function syncFeatured() {
    featureButton.hidden = !enabled('inicio') || !enabled('catalogo') ||
      window.MPI_MODULES_ACTIVE?.catalog === false || feature.style.display === 'none';
    const open = !featureButton.hidden && !minimized;
    details.hidden = !open;
    describeExpansion(featureButton, details, open);
    featureButton.title = open ? 'Minimizar destacados' : 'Mostrar destacados';
    featureButton.setAttribute('aria-label', featureButton.title);
    if (!open && pause?.onclick && pause.textContent.trim() !== '▶') {
      pause.click();
      autoPaused = true;
    } else if (open && autoPaused) {
      pause.click();
      autoPaused = false;
    }
  }
  function minimizeFeatured() {
    minimized = true;
    syncFeatured();
    featureButton.focus({preventScroll:true});
  }
  featureButton.addEventListener('click', () => {
    minimized = !minimized;
    syncFeatured();
  });
  details.addEventListener('keydown', event => {
    if (event.key === 'Escape') minimizeFeatured();
  });

  const benefits = $('.benefits');
  const benefitsToggle = create('button','mp-home-benefits','Cómo elegir tus materiales');
  benefitsToggle.append(icon('down'));
  benefits.id = 'mp-home-benefits';
  benefits.before(benefitsToggle);
  describeExpansion(benefitsToggle, benefits, false);
  benefitsToggle.addEventListener('click', () =>
    describeExpansion(benefitsToggle, benefits, benefitsToggle.getAttribute('aria-expanded') !== 'true'));

  const categorySection = categories.closest('section');
  categorySection.classList.add('mp-home-categories');
  categorySection.dataset.mpiModule = 'catalog';
  const categoryToggle = create('button', 'mp-home-category-toggle');
  const categoryTitle = categorySection.querySelector('h2');
  categoryTitle.after(categoryToggle);
  function expandCategories(open) {
    categorySection.classList.toggle('mp-view-all',open);
    categoryToggle.replaceChildren(open ? 'Ver menos' : 'Ver todas', icon(open ? 'down' : 'forward'));
    describeExpansion(categoryToggle, categories, open);
    if (!open) categories.scrollLeft = 0;
  }
  expandCategories(false);
  categoryToggle.addEventListener('click', () => {
    expandCategories(!categorySection.classList.contains('mp-view-all'));
    window.MPI_SET_CATEGORY_OPTIONS?.(window.MPI_CATEGORY_OPTIONS);
  });

  // Las ilustraciones sustituibles son las de la publicación inicial. Las cargas posteriores tienen prioridad.
  const categoryImages = new Map([
    ['cubiertas', '01-teja-espanola-pvc.webp'], ['acabados', '03-cielo-raso-pvc.webp'],
    ['herramientas', '05-herramientas-instalacion.webp'], ['maquinarias', '06-mezcladora-concreto.webp'],
    ['accesorios', '20-perfiles-uniones.webp'], ['materiales', '23-estructuras-soportes.webp'],
    ['servicios', '']
  ]);
  function updateCategories(config) {
    const entries = (config.categories || []).filter(entry => entry.visible !== false);
    categories.querySelectorAll('.category').forEach((card, index) => {
      const model = entries[index];
      if (!model) return;
      const key = model.name.trim().toLocaleLowerCase('es');
      const initial = categoryImages.get(key);
      if (initial !== undefined && (!model.image || model.image.endsWith('/media/' + initial) ||
          model.image.includes('/aaaaaaaaaaaaaaaaaaaaa'))) {
        card.querySelector('.photo').style.backgroundImage = 'url("premium-' + key + '.webp")';
      }
      const label = card.querySelector('strong');
      label.textContent = model.name;
      if (!card.querySelector('.mp-icon-expand')) card.append(icon('expand'));
      card.title = model.description || model.name;
      card.setAttribute('aria-label', model.name + (model.description ? '. ' + model.description : ''));
    });
    categorySection.classList.toggle('mp-few-categories', entries.length <= 4);
    categorySection.classList.toggle('mp-small-categories', entries.length <= (config.categoryCarousel?.desktopCards || 3));
    categorySection.classList.toggle('mp-empty', entries.length === 0);
  }

  const digital = create('button', 'mp-home-digital mpi-digital-nav', 'Catálogo digital');
  digital.append(icon('expand'));
  digital.addEventListener('click', () => window.openDigitalCatalog?.());
  $('#catalogo h2').after(digital);
  const groupHost = $('#mp-family-directory');
  function updateGroups(){
    if (!groupHost) return;
    const list = groupHost.querySelector('.mp-family-directory-grid');
    const controls = groupHost.querySelector('.mp-family-directory-controls');
    if (!list || !controls) return;
    list.classList.toggle('mp-single-row', list.children.length < 3);
    list.classList.toggle('mp-no-matches', !list.querySelector('article'));
    list.querySelectorAll('article').forEach(article => {
      const button = article.querySelector('button');
      if (button) button.setAttribute('aria-label', 'Ver productos de ' + article.querySelector('h3')?.textContent);
    });
    controls.hidden = list.scrollWidth <= list.clientWidth + 2;
    if (typeof category !== 'undefined') {
      document.querySelectorAll('#filters button').forEach(button => {
        const current = button.textContent === category;
        button.classList.toggle('on', current);
        button.setAttribute('aria-pressed',String(current));
      });
    }
  }
  if (groupHost) new MutationObserver(updateGroups).observe(groupHost, {childList:true});
  window.addEventListener('resize', updateGroups, {passive:true});

  function helpLink() {
    const anchor = link('Atención por WhatsApp', phoneLink(), 'mp-home-help');
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.dataset.mpiModule = 'communication';
    anchor.prepend(icon('chat'));
    return anchor;
  }
  const partnerActions = create('div', 'mp-partner-actions');
  const partnerCart = create('button', 'mp-partner-cart');
  partnerCart.dataset.mpiModule = 'quotes_sales';
  partnerCart.addEventListener('click', () => window.openCart?.());
  $('#distribuidores .project').append(partnerActions);

  // Los textos y las preferencias se vuelven a aplicar cuando cambia la publicación.
  function refresh() {
    close();
    const cfg = getConfig();
    const settings = cfg.hero || {};
    benefitsToggle.hidden = !benefits.children.length;
    const hasCatalog = enabled('catalogo');
    const hasCalc = enabled('calculadora');
    calc.hidden = calculate.hidden = heroCalc.hidden = !hasCalc;
    catalog.hidden = primary.hidden = categorySection.hidden = form.hidden = !hasCatalog;
    digital.hidden = projects.hidden = !enabled('digitalCatalog') || !hasCatalog;
    home.hidden = !enabled('inicio');
    heroCalc.replaceChildren(icon('calc'), toSentence(settings.secondary) || 'Calcular materiales');
    const cta = toSentence(settings.primary || primary.textContent).replace(/\s*→$/, '');
    primary.replaceChildren(cta, icon('forward'));
    const heading = hero.querySelector('.hero-copy h1');
    if (heading && settings.first === 'IDEAS PARA' && settings.accent === 'CONSTRUIR.' && settings.last === 'CUBIERTAS Y ACABADOS.') {
      heading.replaceChildren('Ideas para construir.', create('br'), 'Cubiertas y acabados.');
    }
    // Solo se resume la descripción inicial. Los textos propios del panel se conservan.
    const description = settings.description?.trim() || '';
    const initial = description && description === window.MPI_CMS_DEFAULTS?.hero?.description;
    lead.textContent = initial ? 'Descubre tejas, cubiertas y acabados para tu proyecto.\nCompara medidas y prepara tu cotización.' : description;
    const paragraphs = [
      ['mp-feature-lead', description],
      ['mp-feature-guide', settings.featuredText ?? window.MPI_CMS_DEFAULTS?.hero?.featuredText],
      ['mp-feature-note', settings.note]
    ].filter(([, text]) => text?.trim());
    more.hidden = !paragraphs.length;
    detailsCopy.classList.toggle('mp-has-guide', paragraphs.some(([cls]) => cls !== 'mp-feature-lead'));
    detailsCopy.replaceChildren(...paragraphs.map(([cls, text]) => create('p', cls, text)));
    showInfo(!more.hidden && !detailsCopy.hidden);
    syncFeatured();
    if (cfg.categorySection) categoryTitle.textContent = toSentence([cfg.categorySection.title,cfg.categorySection.accent].filter(Boolean).join(' '));
    if (cfg.catalog) $('#catalogo h2').textContent = toSentence([cfg.catalog.title,cfg.catalog.accent].filter(Boolean).join(' '));
    updateCategories(cfg);
    updateGroups();
    const experience = cfg.experience;
    if (experience?.title) $('#experiencia h2').textContent = toSentence([experience.title,experience.accent].filter(Boolean).join(' '));
    const buttons = $('#experiencia .feature-grid').querySelectorAll('[data-mp-experience-action]');
    for (const button of buttons) {
      button.textContent = toSentence(button.textContent);
      const action = button.dataset.mpExperienceAction;
      if (action === 'calculator') {
        button.dataset.mpiModule = 'calculators';
        button.hidden = !hasCalc;
      } else if (action === 'cart') {
        button.dataset.mpiModule = 'quotes_sales';
        button.hidden = !enabled('cart');
      } else if (action === 'digital-catalog') {
        button.dataset.mpiModule = 'catalog';
        button.hidden = digital.hidden;
      }
    }
    const title = $('#distribuidores .project h2');
    if (cfg.distributors?.title) {
      const accent = cfg.distributors.accent || '';
      const label = accent === accent.toUpperCase() ? accent.toLocaleLowerCase('es') : accent;
      title.replaceChildren(toSentence(cfg.distributors.title), ' ', create('span','gold',label));
    }
    partnerCart.hidden = !enabled('cart');
    partnerCart.textContent = toSentence(cfg.distributors?.button) || 'Preparar cotización →';
    partnerActions.replaceChildren(partnerCart);
    if (phoneLink()) partnerActions.append(helpLink());
    currentSection();
  }
  window.addEventListener('mpi:cms-updated', refresh);
  window.addEventListener('mpi:modules-updated', close);
  window.addEventListener('mpi:modules-updated', syncFeatured);
  window.addEventListener('load', updateGroups, {once:true});
  refresh();
})();
