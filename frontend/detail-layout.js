// Separar el área que se desplaza de los controles de la propia ficha.
// Se trasladan los nodos existentes para conservar escuchas, permisos y enlaces.
(() => {
  'use strict';
  const modal = document.getElementById('detailModal');
  const content = modal?.querySelector('#detailContent');
  if (content) {
    const dialog = content.closest('.detail-dialog');
    function arrange() {
      const panel = content.querySelector('.detail-config-column');
      const actions = panel?.querySelector('.detail-action');
      if (!actions) return;
      const previous = dialog.querySelector(':scope > .detail-action');
      if (window.MP_isVisible?.('cart') === false) actions.dataset.mpHidden = 'true';
      if (window.MPI_MODULES_ACTIVE?.quotes_sales === false) actions.dataset.mpModuleHidden = 'true';
      if (previous) previous.replaceWith(actions);
      else dialog.append(actions);

      // Las instrucciones se pueden consultar sin alejar la cantidad y los
      // comentarios de los selectores. Las advertencias siguen siempre visibles.
      const lead = panel.querySelector('.configurator-lead');
      if (lead) {
        const help = document.createElement('details');
        help.className = 'mp-size-help';
        const summary = document.createElement('summary');
        summary.textContent = 'Cómo elegir la presentación';
        lead.before(help);
        help.append(summary, lead);
        const instructions = panel.querySelector('.config-subhead + .config-hint-lock');
        if (instructions) help.append(instructions);
      }
      // Una presentación fija ya figura en la ficha. Mantener las opciones
      // elegibles y los avisos pendientes siempre a la vista.
      const fields = panel.querySelector('.config-fields');
      if (fields && !fields.querySelector('select,.pending,.config-hint-lock')) {
        const fixed = [...fields.querySelectorAll('.config-field')].filter(field => field.querySelector('.config-static'));
        if (fixed.length) {
          const details = document.createElement('details');
          details.className = 'mp-fixed-specs';
          const title = document.createElement('summary');
          title.textContent = 'Medidas de esta presentación';
          const values = document.createElement('div');
          values.className = 'config-fields';
          values.append(...fixed);
          details.append(title, values);
          fields.querySelector('.config-subhead')?.remove();
          fields.before(details);
        }
      }
    }
    // Cada cambio de presentación vuelve a dibujar solo el contenido central.
    new MutationObserver(arrange).observe(content, {childList:true});
    arrange();
  }
  const sheet = document.querySelector('#modal .sheet');
  const links = sheet?.querySelector('.sheet-actions');
  if (links) {
    sheet.append(links);
    const root = sheet.closest('#modal');
    root.setAttribute('role','dialog');
    root.setAttribute('aria-modal','true');
    root.setAttribute('aria-labelledby','modalTitle');
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && root.classList.contains('open') && !document.querySelector('dialog[open]')) {
        window.closeModal();
      }
    });
  }

  for (const [root, body] of [[modal, content], [document.getElementById('modal'), sheet?.querySelector('.sheet-body')]]) {
    if (!root || !body) continue;
    // Una ficha recién abierta empieza por la fotografía. Cambiar una medida
    // dentro de la ficha mantiene la posición que guardó el configurador.
    new MutationObserver(() => {
      if (root.classList.contains('open')) body.scrollTop = 0;
    }).observe(root, {attributes:true, attributeFilter:['class']});
  }
})();
