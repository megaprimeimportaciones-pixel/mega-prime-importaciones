/* Presentación de la calculadora. Los datos, permisos, validación, borradores y
   acciones pertenecen exclusivamente al formulario original. */
(() => {
  'use strict';
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  // El diálogo nativo permite volver a la ficha sin reconstruir la cantidad,
  // presentación o comentarios que el cliente ya estaba editando.
  if (root.matches('.mp-premium.mp-store') && !root.classList.contains('mp-private-calculator')) {
    const watchDialog = () => {
      const dialog = byId('mp-client-calculator');
      if (!dialog) return;
      added.disconnect();
      const button = dialog.querySelector('button');
      const update = () => {
        if (dialog.open && button) {
          button.textContent = document.querySelector('#detailModal.open, #cartModal.open')
            ? '← Volver a la cotización'
            : '← Volver a la tienda';
        }
      };
      // El cierre global de la tienda también escucha Escape en el documento.
      dialog.addEventListener('keydown', event => {
        if (event.key === 'Escape') event.stopPropagation();
      });
      new MutationObserver(update).observe(dialog, {attributes: true, attributeFilter: ['open']});
      update();
    };
    const added = new MutationObserver(watchDialog);
    added.observe(document.body, {childList: true});
    watchDialog();
    return;
  }
  const types = document.querySelector('.workspace .tipos-grid');
  if (!root.classList.contains('mp-premium') || !types || !byId('mpiManager') ||
      !byId('mpi46RoofPanel') || root.classList.contains('mp-materials')) return;
  root.classList.add('mp-materials');

  function element(tag, className, text) {
    const node = document.createElement(tag);
    node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  // Mantén la variante y las medidas a la vista al elegir una instalación.
  function setupTypes() {
    const button = element('button', 'mp-type-switch');
    const label = element('strong', '');
    const action = element('span', '');
    button.type = 'button';
    button.hidden = true;
    types.id ||= 'mp-installations';
    button.setAttribute('aria-controls', types.id);
    button.append(label, action);
    types.before(button);

    function showTypes(expanded) {
      types.hidden = !expanded;
      button.setAttribute('aria-expanded', String(expanded));
      action.textContent = expanded ? 'Ocultar opciones' : 'Cambiar instalación';
    }
    function sync() {
      for (const item of types.querySelectorAll('.tipo-card')) {
        item.setAttribute('aria-pressed', String(item.classList.contains('active')));
      }
    }
    sync();
    new MutationObserver(sync).observe(types, {childList: true});
    types.addEventListener('click', event => {
      const item = event.target.closest('.tipo-card.active');
      if (!item) return;
      sync();
      button.hidden = false;
      label.textContent = item.querySelector('.tipo-name')?.textContent || item.textContent;
      const compact = matchMedia('(max-width:930px)').matches || item.dataset.tipo === 'cubiertas';
      showTypes(!compact);
      if (compact) {
        button.focus({preventScroll: true});
        button.scrollIntoView({block: 'nearest'});
      }
    });
    button.addEventListener('click', () => {
      showTypes(types.hidden);
      if (!types.hidden) types.querySelector('.tipo-card.active')?.focus({preventScroll: true});
    });
  }

  // El esquema muestra la geometría del faldón activo. La línea inferior
  // representa la proyección horizontal, nunca el largo de una plancha.
  function setupDiagram() {
    const planes = byId('r45Planes');
    const figure = element('figure', 'mp-roof-view');
    const caption = element('figcaption', '');
    const name = element('strong', '');
    const mode = element('span', '');
    caption.append(name, mode);
    figure.append(caption);
    figure.insertAdjacentHTML('beforeend', `
      <svg viewBox="0 0 440 246" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="mp-tile-glaze">
            <stop stop-color="#a0522f"/><stop offset=".16" stop-color="#e4934f"/>
            <stop offset=".42" stop-color="#f2b668"/><stop offset=".75" stop-color="#dc8746"/>
            <stop offset=".95" stop-color="#99462c"/>
          </linearGradient>
          <pattern id="mp-tile" width="23" height="19" patternUnits="userSpaceOnUse">
            <rect width="23" height="19" fill="url(#mp-tile-glaze)"/>
            <path d="M0 18Q10 16 23 18" stroke="#8e4027" stroke-width="2" fill="none"/>
            <path d="M2 1H20" stroke="#ffce84" stroke-width="1.5"/>
          </pattern>
        </defs>
        <g fill="none" stroke="#b2c3cb" stroke-width="1.1">
          <path data-line="projection" stroke-dasharray="4 4"/>
          <path data-line="rise"/>
          <path d="M179 212 393 156M175 206l8 12M389 150l8 12"/>
          <path data-line="run"/>
        </g>
        <g transform="matrix(.93 -.243 -.835 -.58 169 191)">
          <path data-layer="edge" transform="translate(-7 -8)" fill="#843820"/>
          <path data-layer="tiles" fill="url(#mp-tile)" stroke="#f6bc75" stroke-width="1.5"/>
        </g>
        <g fill="#fff" font-size="16" font-weight="600" text-anchor="middle">
          <text x="290" y="210" transform="rotate(-14.65 290 210)" data-label="base"/>
          <text data-label="run"/>
        </g>
      </svg>`);
    figure.append(element('small', '', 'Esquema sin escala. El recorrido se mide en horizontal, con el alero.'));
    planes.before(figure);
    planes.parentElement.classList.add('mp-geometry');
    const view = selector => figure.querySelector(selector);
    const line = (key, d) => view('[data-line="' + key + '"]').setAttribute('d', d);
    let current;
    function draw(event) {
      const active = event?.target?.closest('.mpi45-item');
      if (active) current = active;
      if (!current || !planes.contains(current)) current = planes.firstElementChild;
      figure.hidden = !current;
      if (!current) return;
      const field = key => current.querySelector('[data-k="' + key + '"]')?.value || '';
      const value = key => field(key).replace('.', ',');
      const shape = field('shape');
      const apex = shape === 'triangle';
      const offset = apex ? 115 : shape === 'trapezoid' ? 50 : 0;
      const d = 'M0 0H230L' + (230 - offset) + ' 152H' + offset + 'Z';
      for (const part of figure.querySelectorAll('[data-layer]')) part.setAttribute('d', d);

      line('projection', 'M169 191 42 155V103l' + (.93 * offset) + ' ' + (-.243 * offset));
      line('rise', 'M37 103h10m-10 52h10');
      line('run', 'M39 167l127 36M41 160l-4 14M168 196l-4 14');
      const run = view('[data-label="run"]');
      run.setAttribute('transform', 'translate(96 208) rotate(15.8)');
      run.textContent = value('run') ? value('run') + ' m' : 'Recorrido';
      view('[data-label="base"]').textContent = value('base') ? value('base') + ' m' : 'Ancho del alero';
      name.textContent = field('name') || current.querySelector('strong').textContent;
      const units = {pct: ' %', deg: '°', rise: ' m'};
      mode.textContent = (field('unit') === 'rise' ? 'Desnivel' : 'Pendiente') +
        (value('slope') ? ' · ' + value('slope') + units[field('unit')] : '');
    }
    for (const event of ['focusin', 'input', 'change']) planes.addEventListener(event, draw);
    new MutationObserver(() => draw()).observe(planes, {childList: true});
    draw();
  }

  // Los controles de navegación no generan eventos de edición ni forman
  // parte de la información que se guarda al publicar o crear un borrador.
  function setupProfiles() {
    const fields = byId('mpiFields');
    let selectedId;
    function refresh() {
      const profiles = Array.from(fields.querySelectorAll('[data-roof-profile]'));
      fields.classList.toggle('mp-has-profiles', profiles.length > 0);
      if (!profiles.length || fields.querySelector('.mp-profiles')) return;
      const picker = element('div', 'mp-profiles');
      const summary = element('button', '');
      summary.type = 'button';
      summary.setAttribute('aria-controls', 'mp-profile-list');
      summary.setAttribute('aria-expanded', 'false');
      summary.addEventListener('click', () => {
        summary.setAttribute('aria-expanded', String(summary.getAttribute('aria-expanded') === 'false'));
      });
      const buttons = element('div', '');
      buttons.id = 'mp-profile-list';
      const entries = new Map();
      picker.append(summary, buttons);
      profiles[0].before(picker);
      const desktop = () => matchMedia('(min-width: 801px)').matches;
      function show(profile) {
        selectedId = profile.dataset.roofProfile;
        for (const [box, button] of entries) {
          box.hidden = box !== profile;
          button.setAttribute('aria-pressed', String(box === profile));
        }
        summary.textContent = profile.querySelector('legend').textContent;
      }
      for (const box of profiles) {
        const button = element('button', '');
        const title = element('strong', '');
        const status = element('span', '');
        button.type = 'button';
        button.append(title, status);
        buttons.append(button);
        entries.set(box, button);
        const legend = box.querySelector('legend');
        const verified = box.querySelector('[data-field="verified"]');
        verified.closest('label').classList.add('mp-verify-option');
        const update = () => {
          title.textContent = legend.textContent;
          status.textContent = verified.checked ? 'Confirmada' : 'Ficha pendiente';
          box.classList.toggle('mp-verified', verified.checked);
          status.classList.toggle('mp-confirmed', verified.checked);
          if (!box.hidden) summary.textContent = title.textContent;
        };
        box.addEventListener('input', update);
        box.addEventListener('invalid', () => show(box), true);
        button.addEventListener('click', () => {
          show(box);
          if (desktop()) box.scrollIntoView({block: 'nearest'});
          else {
            summary.setAttribute('aria-expanded', 'false');
            summary.focus({preventScroll: true});
            picker.scrollIntoView({block: 'start'});
          }
        });
        update();
      }
      // El editor original enfoca la ficha nueva al crear un modelo o una variante.
      const focused = profiles.find(box => box.contains(document.activeElement));
      const selected = focused || profiles.find(box => box.dataset.roofProfile === selectedId) || profiles[0];
      show(selected);
      if (focused) focused.scrollIntoView({block: 'nearest'});
      if (desktop()) {
        const entry = entries.get(selected);
        buttons.scrollTop = entry.offsetTop - buttons.offsetTop;
      }
    }
    new MutationObserver(refresh).observe(fields, {childList: true});
    refresh();
  }

  function chooseProductFamily() {
    const frame = window.frameElement;
    if (!frame?.closest('#mp-client-calculator')) return;
    const link = frame.ownerDocument.querySelector('#detailModal.open .pq-calculator');
    if (link?.dataset.quoteCategory !== 'Cubiertas') return;
    // Solo se selecciona la familia. El modelo y las medidas los elige el cliente.
    const choose = () => {
      if (!types.querySelector('.tipo-card.active')) types.querySelector('[data-tipo=cubiertas]')?.click();
    };
    if (types.closest('.container')?.inert) {
      window.addEventListener('mpi:cms-updated', () => queueMicrotask(choose), {once: true});
    } else choose();
  }

  setupTypes();
  setupDiagram();
  setupProfiles();
  chooseProductFamily();
})();
