(()=> {
  'use strict';
  const labels = [
    ['content', 'Gestión de contenido'],
    ['media', 'Multimedia'],
    ['service', 'Atención al cliente'],
    ['tools', 'Herramientas'],
    ['security', 'Administración y seguridad'],
    ['account', 'Sesión']
  ];
  const normalize = value => String(value || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

  function groupFor(button) {
    const id = button.dataset.tab || '';
    const text = normalize(button.textContent);
    if (button.id === 'logout' || text.includes('cerrar sesion')) return 'account';
    if (['usersTab','historyTab','recoverySettingsTab'].includes(id) ||
        button.id === 'changePassword' ||
        /usuarios y sesiones|historial|seguridad y recuperacion|cambiar mi contrasena/.test(text)) return 'security';
    if (['inquiriesTab','contactsTab'].includes(id) ||
        /mensajes y cotizaciones|consultas|contactos|editar chatbot/.test(text)) return 'service';
    if (/calculadora|crear contrasena calculadora|administrar calculadora/.test(text)) return 'tools';
    if (/fotos y videos permanentes|mas videos|comentarios de estados/.test(text)) return 'media';
    return 'content';
  }

  function arrange() {
    const nav = document.querySelector('#workspace > nav');
    if (!nav || nav.dataset.mpiPolished === 'true') return;
    const buttons = [...nav.children].filter(node => node instanceof HTMLButtonElement);
    if (!buttons.length) return;
    const groups = new Map(labels.map(([key]) => [key, []]));
    for (const button of buttons) groups.get(groupFor(button)).push(button);

    const fragment = document.createDocumentFragment();
    for (const [key, title] of labels) {
      const items = groups.get(key);
      if (!items.length) continue;
      const group = document.createElement('div');
      group.className = 'mpi-admin-nav-group';
      group.dataset.group = key;
      const heading = document.createElement('span');
      heading.className = 'mpi-admin-nav-title';
      heading.textContent = title;
      group.append(heading, ...items);
      fragment.append(group);
    }
    nav.replaceChildren(fragment);
    nav.setAttribute('aria-label', 'Navegación del panel administrativo');
    nav.dataset.mpiPolished = 'true';

    nav.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button || !nav.contains(button)) return;
      nav.querySelectorAll('button.is-current').forEach(item => item.classList.remove('is-current'));
      button.classList.add('is-current');
    });
    nav.querySelector('button[data-tab="contentTab"]')?.classList.add('is-current');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrange, { once: true });
  } else {
    arrange();
  }
})();