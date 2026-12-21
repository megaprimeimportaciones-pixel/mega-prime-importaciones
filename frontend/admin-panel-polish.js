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

    // Recuperar la última sección sincronizada sin interrumpir una navegación explícita.
    const key = button => button.dataset.tab || button.id || button.dataset.videoView || button.textContent.trim();
    let pendingSection;
    function resume(saved) {
      if (!saved?.account || saved.account !== MP.session?.user?.id) return;
      if (pendingSection) { pendingSection = saved; return }
      pendingSection = saved;
      window.MP_adminNavigated = true;
      const cancel = () => { pendingSection = null };
      nav.addEventListener('click', cancel, { once:true, capture:true });
      document.getElementById('workspace').addEventListener('input', cancel, { once:true, capture:true });
      window.addEventListener('mpi:admin-modules-updated', () => {
        const selected = pendingSection;
        pendingSection = null;
        if (!selected || selected.account !== MP.session?.user?.id) return;
        const target = [...nav.querySelectorAll('button:not([hidden]):not(:disabled)')]
          .find(item => key(item) === selected.key && !item.dataset.panelAction &&
            !['logout','changePassword'].includes(item.id));
        target?.click();
      }, { once:true });
    }
    const previous = history.state?.mpSection;
    // Al recargar, la URL aún puede contener el enlace que abrió esta pestaña.
    // La elección posterior de la misma cuenta debe prevalecer sobre ese enlace.
    if(previous?.account===MP.session?.user?.id) resume(previous);
    window.MPDrafts?.register('section-view',{
      allowed:()=>!!MP.session?.user?.id,
      restore(saved){
        const query=new URLSearchParams(location.search);
        if(!pendingSection&&(query.has('seccion')||query.has('tab')||window.MP_adminNavigated))return;
        resume(saved);
      }
    });
    function highlight(button, remember = true) {
      if (!button || !nav.contains(button) || button.hidden ||
          button.dataset.panelAction || ['logout','changePassword'].includes(button.id)) return;
      nav.querySelectorAll('button.is-current').forEach(item => {
        item.classList.remove('is-current');
        item.removeAttribute('aria-current');
      });
      button.classList.add('is-current');
      button.setAttribute('aria-current','page');
      const account = MP.session?.user?.id;
      if (remember && account) {
        window.MPDrafts?.save('section-view',{account,key:key(button)});
        try { history.replaceState({...history.state,mpSection:{account,key:key(button)}},'') } catch {}
      }
    }
    nav.addEventListener('click', event => highlight(event.target.closest('button')));
    window.addEventListener('mp:video-view', event => {
      if (document.getElementById('videosTab')?.hidden === false)
        highlight(nav.querySelector('[data-video-view="' + (event.detail === 'more' ? 'more' : 'all') + '"]'));
    });
    highlight(nav.querySelector('button[data-tab="contentTab"]'), false);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrange, { once: true });
  } else {
    arrange();
  }
})();
