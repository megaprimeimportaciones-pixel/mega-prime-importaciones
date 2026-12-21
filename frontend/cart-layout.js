// Reutilizar los campos originales conserva el estado del carrito, la verificación
// y los controles de impresión incluso cuando el usuario cambia de orientación.
(() => {
  'use strict';
  function prepareCart() {
    const modal = document.getElementById('cartModal');
    if (!modal || modal.classList.contains('mp-cart-ready')) return;
    const get = selector => modal.querySelector(selector);
    const body = get('.mpi80-content-grid');
    const summary = get('.mpi80-summary');
    const list = get('#cartList');
    const form = get('.mp-quote-contact');
    const actions = get('.mpi78-modal-actions');
    const send = get('#quoteInboxSend');
    const project = get('.mpi78-quote-fields');
    const paper = get('.mpi85-paper-choice');
    if (!body || !summary || !list || !form || !actions || !send || !project || !paper) return;

    const documentFields = document.createElement('div');
    documentFields.className = 'mp-cart-document';
    documentFields.append(project, paper);
    summary.append(documentFields);

    get('.mpi84-head-hint').textContent = 'Revisa las cantidades y elige cómo solicitar tu proforma.';
    get('.mpi78-cart-block h3').firstChild.textContent = 'Productos ';
    paper.querySelector('label').textContent = 'Papel del PDF';
    get('.mpi78-quote-note').textContent = 'Puedes guardar la cotización como PDF antes de salir.';
    body.append(get('.mpi78-quote-note'));
    form.querySelector('.mp-quote-help').textContent = 'Elige un solo canal de envío para evitar solicitudes duplicadas.';
    get('#quoteInboxHelp').textContent = 'Al enviar a la tienda, compartes el carrito y tus datos de contacto. Tu cédula o RUC solo se incluye por WhatsApp.';

    // Ambos canales conservan sus eventos y su comprobación de datos.
    actions.prepend(send);
    send.textContent = 'Enviar a la tienda';
    const whatsapp = get('#quoteWhatsAppLink');
    whatsapp.querySelector('span').textContent = 'Enviar por WhatsApp';
    // La validación del formulario puede retirar temporalmente el href.
    whatsapp.tabIndex = 0;
    whatsapp.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !whatsapp.hasAttribute('href')) {
        event.preventDefault();
        whatsapp.click();
      }
    });
    const print = get('.mpi78-action-secondary');
    print.textContent = 'Imprimir / PDF';
    print.setAttribute('aria-label', 'Imprimir o guardar como PDF');
    get('.mpi78-action-close').textContent = 'Cerrar';

    const feedback = document.createElement('div');
    feedback.className = 'mp-cart-feedback';
    feedback.append(get('#quoteSendStatus'), get('#quoteInboxStatus'));
    actions.before(feedback);

    // En pantallas pequeñas se alternan las dos secciones sin desmontar
    // el formulario, sus datos ni el widget de verificación.
    const compact = matchMedia('(max-width: 700px), (max-width: 919px) and (max-height: 820px)');
    const tabs = document.createElement('div');
    tabs.className = 'mp-cart-tabs';
    tabs.setAttribute('role', 'group');
    tabs.setAttribute('aria-label', 'Secciones de la cotización');
    body.before(tabs);
    function showSection(key) {
      modal.dataset.cartSection = key;
      for (const button of tabs.children) {
        button.setAttribute('aria-pressed', String(button.dataset.section === key));
      }
      body.scrollTop = 0;
    }
    for (const [key, label, panel] of [['items', 'Productos', summary], ['contact', 'Contacto', form]]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.section = key;
      button.textContent = label;
      panel.id ||= 'mp-cart-' + key;
      button.setAttribute('aria-controls', panel.id);
      button.addEventListener('click', () => showSection(key));
      tabs.append(button);
    }
    function selectForScreen() {
      if (!compact.matches) modal.removeAttribute('data-cart-section');
      else showSection(form.contains(document.activeElement) ? 'contact' : 'items');
    }
    selectForScreen();
    compact.addEventListener('change', selectForScreen);
    // El campo que requiere corrección debe estar visible antes de validarlo.
    actions.addEventListener('click', event => {
      if (!compact.matches || !event.target.closest('#quoteInboxSend,#quoteWhatsAppLink')) return;
      if (list.querySelector('.cart-item') && modal.dataset.cartSection !== 'contact') showSection('contact');
    }, true);

    // Los productos se vuelven a dibujar al cambiar una cantidad. Cada ficha
    // sigue mostrando sus datos originales y se expande con teclado o al tocar.
    function groupSpecs() {
      for (const specs of list.querySelectorAll('.cart-item > div > .cart-specs')) {
        if (specs.textContent.split('\n').length < 3) continue;
        const details = document.createElement('details');
        details.className = 'mp-cart-specs';
        const label = document.createElement('summary');
        label.textContent = 'Ver especificaciones';
        specs.replaceWith(details);
        details.append(label, specs);
      }
    }
    groupSpecs();
    new MutationObserver(groupSpecs).observe(list, { childList: true });
    let wasOpen = modal.classList.contains('open');
    new MutationObserver(() => {
      const open = modal.classList.contains('open');
      if (open && !wasOpen) {
        if (compact.matches) showSection('items');
        else body.scrollTop = 0;
      }
      wasOpen = open;
    }).observe(modal, { attributes: true, attributeFilter: ['class'] });
    modal.classList.add('mp-cart-ready');
  }

  // El selector de papel se monta en DOMContentLoaded, después de los scripts diferidos.
  if (document.readyState !== 'complete' && !document.getElementById('mpi85QuotePaper')) {
    document.addEventListener('DOMContentLoaded', prepareCart, { once: true });
  } else {
    prepareCart();
  }
})();
