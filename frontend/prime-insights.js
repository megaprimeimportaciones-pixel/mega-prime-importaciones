/* Solo usa los estados de la bandeja ya autorizada. No lee contactos, notas ni conversaciones. */
(() => {
  'use strict';
  function setup() {
    const get = id => document.getElementById(id);
    const work = get('workspace'), tab = get('inquiriesTab'), inbox = get('inquiries');
    if (!work || !tab || !inbox || get('primeInsights')) return;
    const layout = tab.querySelector('.pa-inbox');
    const filter = layout?.querySelector('.pa-thread-list select');
    const search = layout?.querySelector('.pa-thread-list input[type=search]');
    const node = (tag, text, name) => {
      const el = document.createElement(tag);
      if (text) el.textContent = text;
      if (name) el.className = name;
      return el;
    };
    const button = (label, run) => {
      const el = node('button', label);
      el.type = 'button';
      el.addEventListener('click', run);
      return el;
    };
    const user = () => window.MP?.session?.user?.id;
    const allowed = () => !work.hidden && !work.inert && !tab.hidden && tab.dataset.moduleDisabled !== 'true'
      && !!user() && typeof member !== 'undefined' && member?.id === user() && window.MP_can?.('manage_inbox');
    const canPrepare = () => allowed() && window.MP_can?.('manage_chatbot')
      && typeof window.MPPrimeNewFAQ === 'function' && get('faqTab')?.dataset.moduleDisabled !== 'true';
    const rows = () => [...inbox.querySelectorAll(':scope > article[data-inquiry-status]')];
    const referred = row => row.dataset.primeReferred === 'true';
    const box = node('section');
    box.id = 'primeInsights';
    box.hidden = true;
    box.setAttribute('aria-label', 'Resumen de las consultas recientes');
    const stats = node('div', '', 'pi-stats');
    const labels = ['Recibidas', 'Sin revisar', 'En proceso', 'Resueltas'];
    const states = ['', 'pendiente', 'en proceso', 'resuelta'];
    function applyStatus(index) {
      if (!allowed() || !filter) return;
      if (search) search.value = '';
      filter.selectedIndex = index;
      filter.dispatchEvent(new Event('change', {bubbles: true}));
      layout.classList.remove('pa-reading');
    }
    function markFilter() {
      [...stats.children].forEach((el, i) => el.setAttribute('aria-pressed', String(i === filter?.selectedIndex)));
    }
    const counts = labels.map((label, i) => {
      const item = button('', () => applyStatus(i));
      item.disabled = !filter;
      const n = node('strong', '0');
      item.append(n, node('span', label));
      stats.append(item);
      return n;
    });
    filter?.addEventListener('change', markFilter);
    const note = node('small');
    const next = button('', () => {
      if (!allowed() || !filter) return;
      const all = rows();
      const selected = all.findIndex(row => !row.hidden);
      let index = all.findIndex((row, i) => i > selected && referred(row));
      if (index === -1) index = all.findIndex(referred);
      if (index === -1) return;
      // Sin filtros, la lista lateral y el detalle mantienen el mismo orden.
      applyStatus(0);
      const threads = layout.querySelectorAll('.pa-threads .pa-thread');
      if (threads.length !== all.length) return;
      threads[index].click();
      all[index].scrollIntoView({block: 'nearest'});
    });
    next.title = 'Ver las conversaciones con la respuesta alternativa actual de Prime';
    const footer = node('div', '', 'pi-foot');
    footer.append(note, next);
    box.append(stats, footer);
    (layout || inbox).before(box);

    // Independiente de las notas internas. Ningún dato del mensaje se precarga.
    let editor, editorUser;
    function clearEditor() {
      if (!editor) return;
      editor.close();
      editor.remove();
      editor = editorUser = null;
    }
    function prepare() {
      if (editor || !canPrepare()) return;
      const dialog = editor = node('dialog');
      editorUser = user();
      dialog.id = 'primeFaqReview';
      dialog.setAttribute('aria-labelledby', 'pi-title');
      const title = node('h2', 'Preparar una pregunta para Prime');
      title.id = 'pi-title';
      const intro = node('p', 'Reformula la consulta de manera general. Omite nombres, contactos, direcciones y datos del pedido.');
      const q = node('input'), answer = node('textarea'), check = node('input');
      q.type = 'text';
      q.maxLength = 180;
      q.placeholder = '¿Cómo puedo solicitar una cotización?';
      answer.maxLength = 1200;
      answer.rows = 4;
      answer.placeholder = 'Escribe una respuesta útil para cualquier cliente.';
      check.type = 'checkbox';
      for (const field of [q, answer, check]) field.autocomplete = 'off';
      function field(text, input) {
        const label = node('label', text);
        label.append(input);
        return label;
      }
      const consent = node('label', 'Revisé ambos textos y eliminé los datos personales.', 'pi-confirm');
      consent.prepend(check);
      const feedback = node('p');
      feedback.setAttribute('role', 'alert');
      const save = button('Añadir al borrador', () => {
        if (editor !== dialog || editorUser !== user() || !canPrepare()) return clearEditor();
        const question = q.value.trim(), reply = answer.value.trim();
        if (!question || !reply) {
          feedback.textContent = 'Completa la pregunta y la respuesta antes de continuar.';
          return;
        }
        // Filtro adicional para datos de contacto. La revisión manual sigue siendo necesaria.
        if (/@|(?:\d[\s.()+-]*){7}|(?:wa\.me|t\.me)\//i.test(question + '\n' + reply)) {
          feedback.textContent = 'Retira los números de contacto, identificaciones y correos antes de continuar.';
          return;
        }
        if (!check.checked) {
          feedback.textContent = 'Confirma que has revisado los dos textos.';
          return;
        }
        if (!window.MPPrimeNewFAQ(question, reply)) {
          feedback.textContent = 'Revisa si la pregunta ya existe o si el editor de Prime está disponible.';
          return;
        }
        clearEditor();
        get('faqRows')?.querySelector('article:last-child textarea')?.focus();
      });
      const cancel = button('Cancelar', clearEditor);
      const actions = node('div', '', 'pi-actions');
      actions.append(cancel, save);
      const onEdit = () => { check.checked = false; feedback.textContent = ''; };
      q.addEventListener('input', onEdit);
      answer.addEventListener('input', onEdit);
      dialog.append(title, intro, field('Pregunta', q), field('Respuesta', answer), consent,
        node('small', 'El borrador quedará en Asistente Prime para su revisión. Solo se mostrará en la tienda cuando lo publiques.'),
        feedback, actions);
      dialog.addEventListener('close', () => { if (editor === dialog) clearEditor(); });
      document.body.append(dialog);
      dialog.showModal();
      q.focus();
    }

    function clear() {
      clearEditor();
      box.hidden = true;
      counts.forEach(n => n.textContent = '0');
      note.textContent = next.textContent = '';
      inbox.querySelectorAll('.pi-coach').forEach(el => el.remove());
    }
    function refresh() {
      if (!allowed()) return clear();
      const canWrite = canPrepare();
      if (editor && (editorUser !== user() || !canWrite)) clearEditor();
      const data = rows();
      box.hidden = !data.length;
      counts.forEach((n, i) => {
        n.textContent = String(i ? data.filter(row => row.dataset.inquiryStatus === states[i]).length : data.length);
      });
      markFilter();
      const quotes = data.filter(row => row.dataset.inquiryKind === 'cotizacion').length;
      const chats = data.length - quotes;
      note.textContent = (data.length === 100 ? 'Últimas 100 solicitudes' : 'Solicitudes recibidas')
        + ' · ' + chats + ' por chat y ' + quotes + (quotes === 1 ? ' cotización' : ' cotizaciones');
      const referrals = data.filter(referred).length;
      next.hidden = !referrals || !filter;
      next.textContent = 'Ver derivaciones de Prime (' + referrals + ')';
      for (const row of data) {
        const current = row.querySelector('.pi-coach');
        if (!canWrite && !referred(row)) { current?.remove(); continue; }
        if (current && !!current.querySelector('button') === !!canWrite) continue;
        const prompt = node('div', '', 'pi-coach');
        if (referred(row)) prompt.append(node('small', 'Prime usó su respuesta alternativa en esta conversación.'));
        if (canWrite) prompt.append(button('Preparar pregunta frecuente', prepare));
        current?.remove();
        row.append(prompt);
      }
    }
    const observer = new MutationObserver(refresh);
    observer.observe(inbox, {childList:true});
    for (const host of [tab, work]) observer.observe(host, {attributes:true, attributeFilter:['hidden','inert','data-module-disabled']});
    for (const type of ['mp:permissions','mpi:admin-modules-updated','pageshow']) window.addEventListener(type, refresh);
    for (const type of ['mp:session-locked','pagehide']) window.addEventListener(type, clear);
    refresh();
  }
  // El panel organiza las columnas de la bandeja al terminar de cargar el menú.
  if (document.readyState !== 'complete' && !document.querySelector('#inquiriesTab .pa-inbox'))
    document.addEventListener('DOMContentLoaded', setup, {once:true});
  else setup();
})();
