// La ficha y la cotización reutilizan los campos, las validaciones y los envíos
// del catálogo. El cambio de paso no reconstruye el formulario ni envía datos.
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const compact = matchMedia('(max-width: 959px)');
  function node(tag, className, text) {
    const el = document.createElement(tag);
    el.className = className;
    if (text) el.textContent = text;
    return el;
  }
  function button(className, label, onClick) {
    const el = node('button', className, label);
    el.type = 'button';
    el.addEventListener('click', onClick);
    return el;
  }
  function progress(names) {
    const box = node('div', 'pq-progress');
    box.tabIndex = -1;
    box.setAttribute('role', 'status');
    const track = node('div', 'pq-track');
    track.setAttribute('aria-hidden', 'true');
    names.forEach(() => track.append(node('i', '')));
    const count = node('span', '');
    const title = node('strong', '');
    box.append(track, count, title);
    function update(step) {
      count.textContent = 'Paso ' + (step + 1) + ' de ' + names.length;
      title.textContent = names[step];
      Array.from(track.children).forEach((part, i) => part.classList.toggle('pq-done', step >= i));
    }
    return {box, update};
  }
  function onOpen(modal, open, close) {
    let active = false, previous;
    const sync = () => {
      const next = modal.classList.contains('open');
      if (active === next) return;
      active = next;
      if (active) {
        previous = document.activeElement;
        open();
      } else {
        close?.();
        if (!document.querySelector('.modal.open, dialog[open]') && previous?.isConnected) {
          previous.focus({preventScroll:true});
        }
      }
    };
    new MutationObserver(sync).observe(modal, {attributes:true, attributeFilter:['class']});
    sync();
    modal.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const items = Array.from(modal.querySelectorAll('button,a[href],input,select,textarea,summary,iframe,[tabindex="0"]'))
        .filter(el => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length);
      const first = items[0], last = items.at(-1);
      if (!first) return;
      if (event.shiftKey && (event.target === first || !items.includes(event.target))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && event.target === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  function detail() {
    const modal = byId('detailModal'), content = byId('detailContent');
    if (!modal || !content || modal.dataset.pqStep) return;
    modal.dataset.pqStep = '1';
    const meter = progress(['Presentación', 'Cantidad', 'Resumen']);
    content.before(meter.box);
    let step = 0, lastProduct, restore;
    function move(to, focus = true) {
      step = to;
      modal.dataset.pqStep = String(step + 1);
      meter.update(step);
      const next = modal.querySelector('.pq-next');
      if (next) next.textContent = step === 1 ? 'Ver resumen' : 'Continuar';
      if (focus) {
        content.scrollTop = 0;
        meter.box.focus({preventScroll:true});
      }
    }
    function advance() {
      if (step === 1) {
        const v = getDetailRequest();
        if (!v) return;
        const error = requestValidation(v);
        if (error) {
          byId('detailError').textContent = error;
          byId('dQty').focus();
          byId('detailError').scrollIntoView({block:'nearest'});
          return;
        }
      }
      move(Math.min(2, step + 1));
    }
    // Algunas fichas tienen varios largos comerciales en un único campo.
    // No interpretar una coma decimal suelta como separador de medidas.
    function publishedLengths(raw) {
      const entries = String(raw || '').trim().split(/,\s+|;|\n|,(?=\d+\.)/).map(part => part.trim());
      if (entries.length < 2 || entries.some(part => !/^\d+(?:[.,]\d+)?$/.test(part))) return [];
      return [...new Set(entries.map(part => part.replace(',', '.')))];
    }
    const catalogRequest = window.getDetailRequest;
    window.getDetailRequest = function() {
      const request = catalogRequest();
      if (!request) return request;
      const lengths = publishedLengths(request.length);
      if (lengths.length) {
        const selected = byId('pq-length')?.value || detailFormState.length;
        request.length = lengths.includes(selected) ? selected : lengths[0];
      }
      return request;
    };
    function lengthSelector(raw, fields) {
      const lengths = publishedLengths(raw);
      if (!lengths.length) return;
      const field = node('div', 'config-field');
      const label = node('label', '', 'Largo de la pieza (m)');
      const selector = node('select', '');
      selector.id = label.htmlFor = 'pq-length';
      for (const value of lengths) selector.add(new Option(value + ' m', value));
      if (lengths.includes(detailFormState.length)) selector.value = detailFormState.length;
      selector.addEventListener('change', updateDetailPreview);
      field.append(label, selector);
      fields.querySelector('.pq-quantity').before(field);
      updateDetailPreview();
    }
    function arrange() {
      const config = content.querySelector('.detail-config-column');
      const commercial = content.querySelector('.detail-commercial');
      const actions = modal.querySelector('.detail-dialog > .detail-action');
      if (!config || !commercial || !actions || config.contains(commercial)) return;
      config.prepend(commercial);
      commercial.removeAttribute('tabindex');
      const p = products.find(item => item.id === detailId);
      if (p) {
        const preset = getDetailPresets(p)[detailFormState.preset];
        const price = Number(preset?.price || p.price);
        commercial.querySelector('h3.gold').textContent = price > 0 ? money(price) : 'Precio a cotizar';
      }
      const info = node('details', 'pq-info');
      info.append(node('summary', '', 'Descripción y ficha técnica'));
      info.append(...commercial.querySelectorAll(':scope > :is(.detail-desc,.commercial-specs,.note,.detail-commercial-note)'));
      commercial.querySelector('.detail-colors').before(info);
      byId('dQty').closest('.config-field').classList.add('pq-quantity');
      byId('dNotes').closest('.config-field').classList.add('pq-notes');
      const fields = config.querySelector('.configurator > .config-fields');
      // Las medidas fijas siguen disponibles. Las opciones y avisos pendientes
      // permanecen visibles al elegir una presentación.
      const fixed = Array.from(fields?.querySelectorAll('.config-field') || [])
        .filter(field => field.querySelector('.config-static') && !field.querySelector('.pending'));
      if (fixed?.length && !config.querySelector('.mp-fixed-specs')) {
        const group = node('details', 'mp-fixed-specs');
        const values = node('div', 'config-fields');
        values.append(...fixed);
        group.append(node('summary', '', 'Medidas y unidad de venta'), values);
        fields.before(group);
      }
      if (p && fields) lengthSelector(getDetailPresets(p)[detailFormState.preset]?.length, fields);
      const [add, cartLink, legacyCalc] = actions.querySelectorAll('button');
      const calcLink = config.querySelector('.detail-calc-link');
      const enabled = (window.MPI_CMS_ACTIVE || window.MPI_CMS_DEFAULTS)?.visibility?.sections?.calculadora !== false
        && window.MPI_MODULES_ACTIVE?.calculators !== false && window.MP_CALC_ALLOWED !== false;
      const supported = legacyCalc || calcLink || p?.cat === 'Cubiertas';
      legacyCalc?.remove();
      calcLink?.remove();
      if (supported && enabled && typeof window.openCalculator === 'function') {
        const calc = button('pq-calculator', 'Calcular materiales', () => window.openCalculator());
        calc.dataset.quoteCategory = p.cat;
        calc.dataset.mpiModule = 'calculators';
        config.append(calc);
      }
      add.textContent = 'Agregar a cotización';
      cartLink.textContent = 'Ver mi cotización';
      actions.prepend(button('pq-back', 'Atrás', () => move(Math.max(0, step - 1))),
        button('pq-next', '', advance));
      let before;
      actions.addEventListener('click', event => {
        if (add.contains(event.target)) before = cart.reduce((sum, item) => sum + Number(item.qty), 0);
      }, true);
      add.addEventListener('click', () => {
        if (cart.reduce((sum, item) => sum + Number(item.qty), 0) <= before) return;
        if (compact.matches) cartLink.click();
        else {
          cartLink.textContent = '✓ Ver mi cotización';
          cartLink.focus();
        }
      });
      if (lastProduct !== detailId) {
        lastProduct = detailId;
        step = 0;
        content.scrollTop = 0;
      }
      move(step, false);
      if (restore) {
        content.scrollTop = restore.top;
        byId(restore.id)?.focus({preventScroll:true});
        restore = null;
      }
    }
    content.addEventListener('change', event => {
      if (event.target.matches('select[id^="catalog_"]')) restore = {id:event.target.id, top:content.scrollTop};
    }, true);
    new MutationObserver(arrange).observe(content, {childList:true});
    arrange();
    compact.addEventListener('change', () => {
      move(0, false);
      content.scrollTop = 0;
    });
    onOpen(modal, () => {
      move(0, false);
      content.scrollTop = 0;
      modal.querySelector('.detail-close')?.focus({preventScroll:true});
    });
  }

  function drawer() {
    const modal = byId('cartModal');
    if (!modal?.classList.contains('mp-cart-ready') || modal.dataset.pqCart) return;
    const get = selector => modal.querySelector(selector);
    const content = get('.mpi80-content-grid'), actions = get('.mpi78-modal-actions');
    const list = byId('cartList'), consent = byId('quoteConsent'), wa = byId('quoteWhatsAppLink');
    const store = byId('quoteInboxSend');
    const meter = progress(['Productos', 'Canal de envío', 'Tus datos']);
    get('.mpi69-cart-header h2').textContent = 'Mi cotización';
    get('.mpi84-eyebrow').textContent = 'Mega Prime Importaciones';
    content.before(meter.box);
    const channels = node('fieldset', 'pq-channels');
    channels.append(node('legend', '', '¿Cómo quieres solicitar tu proforma?'));
    for (const [key, title, text] of [
      ['store', 'Enviar a la tienda', 'Recibiremos tu solicitud y te contactaremos para confirmar precios y disponibilidad.'],
      ['wa', 'Continuar por WhatsApp', 'Revisa el mensaje y pulsa Enviar en WhatsApp. Necesitarás tu cédula o RUC.']
    ]) {
      const option = node('label', 'pq-channel');
      const radio = node('input', '');
      radio.type = 'radio';
      radio.name = 'pq-channel';
      radio.value = key;
      radio.checked = key === 'store';
      option.append(radio, node('strong', '', title), node('span', '', text));
      channels.append(option);
    }
    content.append(channels);
    const whatsapp = channels.querySelector('[value="wa"]');
    const back = button('pq-back', 'Atrás', () => move(step - 1));
    const next = button('pq-next', 'Continuar', () => {
      if (!list.querySelector('.cart-item')) {
        closeModal('cartModal');
        document.getElementById('catalogo')?.scrollIntoView();
        return;
      }
      move(step + 1);
    });
    const print = get('.mpi78-action-secondary');
    actions.prepend(back);
    actions.append(next);
    const accessories = button('pq-accessories', '+ Ver accesorios', () => {
      closeModal('cartModal');
      setCategory('Accesorios');
      document.getElementById('catalogo')?.scrollIntoView();
    });
    list.after(accessories);
    const identity = byId('quoteIdentification');
    identity.closest('label').classList.add('pq-identification');
    let step = 0;
    function resetConsent() {
      if (!consent.checked) return;
      consent.checked = false;
      consent.dispatchEvent(new Event('change', {bubbles:true}));
    }
    function syncChannels() {
      whatsapp.closest('label').hidden = wa.hidden;
      if (wa.hidden && whatsapp.checked) channels.querySelector('[value="store"]').checked = true;
      const channel = whatsapp.checked ? 'wa' : 'store';
      if (modal.dataset.pqChannel && modal.dataset.pqChannel !== channel) resetConsent();
      modal.dataset.pqChannel = channel;
      identity.required = channel === 'wa';
      get('.mp-quote-contact h3').textContent = channel === 'wa' ? 'Datos para WhatsApp' : 'Datos para la tienda';
    }
    // El verificador del buzón solo se necesita al elegir la tienda. WhatsApp
    // conserva la autorización y su propia validación al abrir el enlace.
    consent.addEventListener('change', event => {
      if (consent.checked && modal.dataset.pqChannel === 'wa') event.stopImmediatePropagation();
    }, true);
    channels.addEventListener('change', syncChannels);
    new MutationObserver(syncChannels).observe(wa, {attributes:true, attributeFilter:['hidden']});
    function move(to, focus = true) {
      step = Math.max(0, Math.min(to, 2));
      modal.dataset.pqCart = ['items','channel','contact'][step];
      meter.update(step);
      syncChannels();
      content.scrollTop = 0;
      if (focus) meter.box.focus({preventScroll:true});
    }
    function decorate() {
      const items = list.querySelectorAll('.cart-item');
      next.textContent = items.length ? 'Continuar' : 'Ver productos';
      print.hidden = !items.length;
      accessories.hidden = !items.length || !products.some(p => p.cat === 'Accesorios')
        || !Array.from(document.querySelectorAll('#filters button')).some(b => b.textContent.trim() === 'Accesorios');
      items.forEach((item, i) => {
        const row = cart[i];
        const product = row && products.find(p => p.id === row.id);
        if (!product || item.querySelector('.pq-thumb')) return;
        const image = node('img', 'pq-thumb');
        image.alt = '';
        image.loading = 'lazy';
        image.addEventListener('error', () => image.remove(), {once:true});
        const variant = product.presets?.find(p => p.label && p.label === row.configuration?.presetLabel);
        image.src = photo(variant?.image || product.img);
        item.firstElementChild.prepend(image);
      });
      if (!items.length && step) move(0);
    }
    new MutationObserver(decorate).observe(list, {childList:true});
    onOpen(modal, () => {
      move(0, false);
      decorate();
      get('.mpi78-cart-close-icon')?.focus({preventScroll:true});
    }, resetConsent);
    new MutationObserver(() => {
      back.disabled = store.disabled;
    }).observe(store, {attributes:true, attributeFilter:['disabled']});
    move(0, false);
  }

  function prepare() {
    if (!document.documentElement.classList.contains('mp-premium')) return;
    detail();
    drawer();
  }
  // Los organizadores originales mueven los botones y el selector de papel
  // después del análisis del HTML. Esperar a que terminen de montarse.
  if (document.readyState !== 'complete') {
    document.addEventListener('DOMContentLoaded', () => queueMicrotask(prepare), {once:true});
    window.addEventListener('load', prepare, {once:true});
  } else prepare();
})();
