(() => {
  'use strict';

  const nav = document.querySelector('#workspace > nav');
  if (!nav || nav.dataset.mpAdminOrganized === 'true') return;

  const normalize = value => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('es');

  const definitions = [
    {
      key: 'content',
      title: 'Contenido y diseño',
      icon: '✦',
      match: text => /(^|\b)contenido\b|vista previa de tienda|editar chatbot|productos y categorias|activar\s*\/\s*desactivar apartados|visibilidad/.test(text)
    },
    {
      key: 'media',
      title: 'Publicaciones y multimedia',
      icon: '▣',
      match: text => /publicaciones y estados|fotos y videos permanentes|videos permanentes|mas videos|comentarios de estados/.test(text)
    },
    {
      key: 'communication',
      title: 'Atención y contactos',
      icon: '✉',
      match: text => /mensajes y cotizaciones|consultas|contactos/.test(text)
    },
    {
      key: 'calculators',
      title: 'Calculadoras',
      icon: '∑',
      match: text => /calculadora interna|administrar calculadora|calculadora preliquidacion|crear contrasena calculadora/.test(text)
    },
    {
      key: 'administration',
      title: 'Administración y seguridad',
      icon: '⚙',
      match: text => /usuarios y sesiones|historial|cambiar mi contrasena|seguridad y recuperacion|cerrar sesion/.test(text)
    },
    {
      key: 'other',
      title: 'Otras herramientas',
      icon: '⋯',
      match: () => true
    }
  ];

  const groupNodes = new Map();

  function createGroup(definition) {
    const group = document.createElement('div');
    group.className = 'mp-admin-nav-group';
    group.dataset.group = definition.key;

    const heading = document.createElement('div');
    heading.className = 'mp-admin-nav-group-heading';

    const title = document.createElement('div');
    title.className = 'mp-admin-nav-group-title';

    const icon = document.createElement('span');
    icon.className = 'mp-admin-nav-group-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = definition.icon;

    const text = document.createElement('span');
    text.textContent = definition.title;
    title.append(icon, text);

    const count = document.createElement('span');
    count.className = 'mp-admin-nav-count';
    count.textContent = '0 herramientas';

    const items = document.createElement('div');
    items.className = 'mp-admin-nav-items';

    heading.append(title, count);
    group.append(heading, items);
    nav.append(group);
    groupNodes.set(definition.key, { group, items, count });
    return groupNodes.get(definition.key);
  }

  definitions.forEach(createGroup);

  function addButton(button) {
    if (!(button instanceof HTMLElement) || button.tagName !== 'BUTTON') return;
    if (button.dataset.mpAdminGroup) return;

    const text = normalize(button.textContent);
    const definition = definitions.find(item => item.key !== 'other' && item.match(text))
      || definitions[definitions.length - 1];
    const target = groupNodes.get(definition.key);
    if (!target) return;

    button.dataset.mpAdminGroup = definition.key;
    target.items.append(button);
  }

  const initialButtons = Array.from(nav.querySelectorAll(':scope > button'));
  nav.replaceChildren();
  initialButtons.forEach(addButton);
  nav.replaceChildren(...definitions.map(definition => groupNodes.get(definition.key).group));

  nav.classList.add('mp-admin-nav');
  nav.setAttribute('aria-label', 'Herramientas del panel administrativo');
  nav.dataset.mpAdminOrganized = 'true';

  const tools = document.createElement('div');
  tools.id = 'mpAdminNavTools';

  const label = document.createElement('label');
  label.className = 'mp-admin-search';

  const caption = document.createElement('span');
  caption.textContent = 'Buscar una herramienta';

  const input = document.createElement('input');
  input.type = 'search';
  input.id = 'mpAdminNavSearch';
  input.placeholder = 'Ej.: catálogo, usuarios, calculadora…';
  input.setAttribute('aria-label', 'Buscar herramientas del panel');

  const status = document.createElement('span');
  status.id = 'mpAdminNavStatus';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  label.append(caption, input);
  tools.append(label, status);
  nav.before(tools);

  function refresh() {
    const query = normalize(input.value);
    let total = 0;

    for (const definition of definitions) {
      const target = groupNodes.get(definition.key);
      const buttons = Array.from(target.items.querySelectorAll('button'));
      let visible = 0;

      for (const button of buttons) {
        const searchable = normalize([
          button.textContent,
          button.getAttribute('aria-label'),
          button.dataset.tab
        ].filter(Boolean).join(' '));
        const matches = !query || searchable.includes(query);
        button.classList.toggle('mp-admin-filtered', !matches);
        if (!button.hidden && matches) visible++;
      }

      target.count.textContent = visible + (visible === 1 ? ' herramienta' : ' herramientas');
      target.group.hidden = visible === 0;
      total += visible;
    }

    status.textContent = query
      ? total + (total === 1 ? ' resultado' : ' resultados')
      : total + (total === 1 ? ' herramienta disponible' : ' herramientas disponibles');
    tools.hidden = total === 0;
  }

  input.addEventListener('input', refresh);
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      input.value = '';
      refresh();
      input.blur();
    }
  });

  nav.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !nav.contains(button) || button.hidden) return;

    nav.querySelectorAll('button.mp-admin-active').forEach(item => {
      item.classList.remove('mp-admin-active');
    });

    if (!/^cerrar sesion$/.test(normalize(button.textContent))) {
      button.classList.add('mp-admin-active');
    }
  });

  window.addEventListener('mp:permissions', refresh);
  window.addEventListener('mp:draft-changed', refresh);

  // Observe only inserted nodes. Watching "hidden" here creates a feedback loop:
  // refresh() changes group.hidden, which triggers this observer and calls refresh again.
  // Permission changes already emit mp:permissions / mp:draft-changed.
  const observer = new MutationObserver(records => {
    let addedButton = false;
    for (const record of records) {
      if (record.type !== 'childList') continue;
      for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        if (node.matches('button') && !node.dataset.mpAdminGroup) {
          addButton(node);
          addedButton = true;
        }
        for (const button of node.querySelectorAll?.('button') || []) {
          if (!button.dataset.mpAdminGroup) {
            addButton(button);
            addedButton = true;
          }
        }
      }
    }
    if (addedButton) refresh();
  });

  observer.observe(nav, {
    childList: true,
    subtree: true
  });

  refresh();
})();