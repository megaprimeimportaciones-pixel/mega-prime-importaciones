/* El asesor usa el mismo permiso y el mismo borrador que las respuestas de Prime. */
(() => {
  'use strict';
  const byId = key => document.getElementById(key);
  const workspace = byId('workspace'), tab = byId('faqTab');
  const fields = tab?.querySelector('.mp-prime-fields'), preview = tab?.querySelector('.mp-prime-preview');
  if (!fields || !preview || !workspace || window.MPPrimeControl) return;

  const node = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  function button(label, run) {
    const el = node('button', label);
    el.type = 'button';
    el.addEventListener('click', run);
    return el;
  }
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const account = () => window.MP?.session?.user?.id;
  const access = () => account() && typeof member !== 'undefined' && member?.id === account()
    && !!window.MP_can?.('manage_chatbot');
  const active = () => access() && !workspace.hidden && !tab.hidden && tab.dataset.moduleDisabled !== 'true';
  const live = () => typeof current === 'object' && current ? current : {};
  const products = () => {
    const data = live();
    if (data.visibility?.sections?.catalogo === false || data.sections?.some(x => x.key === 'catalogo' && x.visible === false)
        || window.MP_enabledModules?.has('catalog') === false) return [];
    const categories = new Set((data.categories || []).filter(x => x.visible !== false).map(x => x.name));
    return (data.products || []).filter(p => p && p.published !== false && p.visible !== false && !p.mergedInto
      && /^\d+$/.test(String(p.id)) && p.name && categories.has(p.category || 'Materiales'));
  };

  const tones = {friendly:'Cercano', brief:'Breve y directo', formal:'Formal'};
  const split = text => [...new Set(String(text).split(/[;,\n]/).map(s => s.trim()).filter(Boolean))];
  function sanitize(source) {
    const aliases = {};
    for (const [id, words] of Object.entries(source?.aliases || {}).sort()) {
      if (!/^\d+$/.test(id) || !Array.isArray(words)) continue;
      const valid = split(words.filter(w => typeof w === 'string').join(',').slice(0, 300));
      if (valid.length) aliases[id] = valid;
    }
    return {
      enabled:source?.enabled !== false, tone:Object.hasOwn(tones, source?.tone) ? source.tone : 'friendly',
      allowPrices:source?.allowPrices === true, videos:source?.videos !== false, specs:source?.specs !== false, aliases
    };
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let owner, baseline, settings, optionsKey, profiles, reserve, fetchedAt = 0, request, generation = 0;
  const defaults = () => sanitize(live().chatbot?.advisor);
  const panel = node('section', '', 'pc-advisor');
  const heading = node('h2', 'Asesor comercial');
  heading.id = 'pc-title';
  panel.setAttribute('aria-labelledby', heading.id);
  const status = node('span', '', 'pc-status');
  const header = node('div', '', 'pc-header');
  header.append(heading, status);
  panel.append(header);
  fields.prepend(panel);

  function checkbox(key, label, host = panel) {
    const field = node('input'), row = node('label', '', 'pc-switch');
    field.type = 'checkbox';
    field.id = 'pc-' + key;
    field.addEventListener('input', () => {
      if (!active()) return;
      settings[key] = field.checked;
      edit();
    });
    row.append(field, node('span', label));
    host.append(row);
    return field;
  }
  const enabled = checkbox('enabled', 'Activar la ayuda del catálogo y recordar el producto durante el chat');
  const group = node('fieldset');
  group.append(node('legend', 'Preferencias del asesor'));
  const tone = node('select');
  tone.id = 'pc-tone';
  for (const [value, label] of Object.entries(tones)) tone.add(new Option(label, value));
  const toneLabel = node('label', 'Estilo de las respuestas');
  toneLabel.append(tone);
  group.append(toneLabel);
  tone.addEventListener('input', () => {
    if (!active()) return;
    settings.tone = tone.value;
    edit();
  });
  const prices = checkbox('allowPrices', 'Mostrar solo precios públicos y confirmados', group);
  group.append(node('small', 'Si falta un precio, Prime ofrece preparar la cotización. Revisa por separado los precios que escribas en tus respuestas.'));
  const videos = checkbox('videos', 'Sugerir videos de la videoteca', group);
  const specs = checkbox('specs', 'Ofrecer acceso a fichas técnicas', group);
  const names = node('details');
  names.append(node('summary', 'Otros nombres de cada producto'));
  const picker = node('select'), alias = node('textarea');
  picker.id = 'pc-product';
  alias.id = 'pc-aliases';
  alias.maxLength = 300;
  alias.rows = 2;
  alias.placeholder = 'Ej. teja tipo colonial, teja estilo español';
  const pickerLabel = node('label', 'Producto publicado'), aliasLabel = node('label', 'Nombres que usan tus clientes');
  pickerLabel.append(picker);
  aliasLabel.append(alias);
  names.append(pickerLabel, aliasLabel, node('small', 'Separa cada nombre con una coma. Los nombres son públicos. Evita datos de clientes.'));
  group.append(names);
  panel.append(group);
  const comparison = node('details', '', 'pc-measures'), title = node('summary', 'Revisar largos comerciales');
  const results = node('div', '', 'pc-results');
  results.setAttribute('aria-live', 'polite');
  comparison.append(title, results);
  panel.append(comparison);
  const note = node('small', 'Las respuestas se preparan en el dispositivo. La integración futura con IA externa está desactivada.');
  const jump = button('Probar conversación', () => {
    test.open = true;
    test.scrollIntoView({block:'center'});
    query.focus({preventScroll:true});
  });
  jump.className = 'pc-jump';
  panel.append(note, jump);

  const test = node('details', '', 'pc-test');
  const form = node('form'), query = node('input');
  query.id = 'pc-question';
  query.maxLength = 240;
  query.type = 'text';
  query.autocomplete = 'off';
  query.placeholder = 'Busco teja española';
  const label = node('label', 'Pregunta de prueba');
  label.append(query);
  const output = node('div', '', 'pc-log');
  output.setAttribute('role','log');
  const submit = node('button','Probar');
  submit.type = 'submit';
  const actions = node('div', '', 'pc-actions');
  const reset = button('Reiniciar', () => { resetExample(); query.focus(); });
  actions.append(submit, reset);
  form.append(label, actions);
  test.append(node('summary', 'Probar conversación'), node('small', 'Prueba tus respuestas y el catálogo sin enviar consultas ni guardar el chat.'), output, form);
  const sample = preview.querySelector('.mp-prime-sample');
  if (sample) sample.before(test);
  else preview.append(test);
  test.addEventListener('input', event => event.stopPropagation());
  let advisor, roof, testVersion = 0;
  function resetExample() {
    advisor = roof = null;
    testVersion++;
    output.replaceChildren();
    query.value = '';
    submit.disabled = false;
  }
  function showStatus() {
    group.disabled = !settings.enabled;
    status.textContent = !same(baseline, settings) ? 'Sin publicar' : settings.enabled ? 'Activo' : 'En pausa';
  }
  function edit() {
    showStatus();
    resetExample();
    // El evento input sigue hasta faqTab y su guardado automático habitual.
  }
  function selected() {
    alias.disabled = !picker.value;
    alias.value = (settings?.aliases[picker.value] || []).join(', ');
  }
  picker.addEventListener('change', selected);
  picker.addEventListener('input', e => e.stopPropagation());
  alias.addEventListener('input', () => {
    if (!active() || !picker.value) return;
    const words = split(alias.value);
    if (words.length) settings.aliases[picker.value] = words;
    else delete settings.aliases[picker.value];
    edit();
  });
  function render() {
    if (!active() || !settings) return;
    enabled.checked = settings.enabled;
    tone.value = settings.tone;
    prices.checked = settings.allowPrices;
    videos.checked = settings.videos;
    specs.checked = settings.specs;
    const choices = products().map(p => [String(p.id), p.name]);
    const key = JSON.stringify(choices);
    if (key !== optionsKey) {
      const previous = picker.value;
      optionsKey = key;
      picker.replaceChildren(...choices.map(([id, name]) => new Option(name, id)));
      if (!choices.length) picker.add(new Option('Sin productos publicados', ''));
      if (choices.some(([id]) => id === previous)) picker.value = previous;
    }
    if (document.activeElement !== alias) selected();
    showStatus();
  }

  // Los valores de ingeniería se muestran con su propia precisión. No se redondean ni se copian al catálogo.
  const format = n => n.toLocaleString('es-EC', {maximumFractionDigits:5});
  function measureRows() {
    if (!active() || !comparison.open) return;
    results.replaceChildren();
    if (!profiles) {
      results.append(node('p', request ? 'Consultando las fichas…' : 'No se pudieron consultar las fichas públicas.'));
      if (!request) results.append(button('Volver a consultar', loadProfiles));
      return;
    }
    const entries = products();
    for (const profile of profiles) {
      const matches = entries.filter(p => {
        const name = normalize(p.name);
        if (profile.id === 'espanola') return /\bteja espanola\b/.test(name);
        if (profile.id === 'roma1050') return /\broma\b/.test(name);
        if (profile.id === 'cresta1080') return /\b1080\b/.test(name);
        if (profile.id === 't1130') return /\bt?1130\b/.test(name);
        return name === normalize(profile.name);
      });
      const product = matches.length === 1 ? matches[0] : null;
      const item = node('section');
      item.append(node('strong', [profile.name,profile.code].filter(Boolean).join(' · ')));
      if (profile.verified !== true) item.append(node('p', 'Ficha pendiente de confirmación.'));
      else if (!product) item.append(node('p', 'Sin producto asociado de forma inequívoca.'));
      else {
        const commercial = new Set((product.presets || []).filter(p => p.published !== false && p.visible !== false)
          .flatMap(p => window.MPAdvisor?.lengths?.(p.length) || []).map(Number));
        const technical = new Set(String(profile.lengths || '').split(';').map(Number).filter(n => n > 0));
        if (!commercial.size || !technical.size) item.append(node('p', 'Faltan largos para comparar la ficha con el catálogo.'));
        else {
          for (const [name, source, other] of [['Solo en el catálogo', commercial, technical],['Solo en la ficha', technical, commercial]]) {
            const different = [...source].filter(n => !other.has(n));
            if (different.length) item.append(node('p', name + ' · ' + different.map(format).join(' · ') + ' m'));
          }
          if (item.children.length === 1) item.append(node('p', 'Los largos coinciden.'));
        }
      }
      results.append(item);
    }
    if (!profiles.length) results.append(node('p', 'No hay fichas públicas para comparar.'));
    else results.append(node('small', 'Una diferencia puede deberse al redondeo. Confirma las equivalencias con el proveedor antes de editar.'));
  }
  function loadProfiles() {
    if (!active() || !window.MP?.publicTable) return Promise.resolve();
    if (request) return request;
    if (profiles && Date.now()-fetchedAt < 300000) {measureRows();return Promise.resolve();}
    const token = generation;
    request = MP.publicTable('mpi_materiales_config','?id=eq.1&select=profiles:config->profiles,reserve:config->params->roofReserve')
      .then(rows => {
        if (token !== generation || !access()) return;
        profiles = Array.isArray(rows?.[0]?.profiles) ? rows[0].profiles.filter(x => x?.name) : [];
        const raw = rows?.[0]?.reserve;
        reserve = raw != null && +raw >= 0 && +raw <= 50 ? +raw : null;
        fetchedAt = Date.now();
      }).catch(() => { if (token === generation) profiles = reserve = null; })
      .finally(() => { if (token === generation) {request = null;measureRows();} });
    measureRows();
    return request;
  }
  comparison.addEventListener('toggle', () => {if (comparison.open) loadProfiles();});

  async function simulate(question, chooseId) {
    if (!active() || !question || submit.disabled) return;
    const token = testVersion;
    submit.disabled = true;
    try {
      output.querySelectorAll('button').forEach(b => b.remove());
      output.append(node('p', question, 'pc-visitor'));
      const faq = [...byId('faqRows').querySelectorAll('article')].find(row =>
        normalize(row.querySelector('input').value) === normalize(question));
      let reply;
      if (faq) reply = {text:faq.querySelector('textarea').value.trim()};
      else if (settings.enabled) {
        advisor ??= window.MPAdvisor?.create();
        roof ??= window.MPPrimeRoof?.create();
        const list = products();
        const ctx = {products:list, settings, profiles:async () => {await loadProfiles();return profiles || [];},
          reserve:()=>reserve, chooseId, selected:list.find(p => p.id === advisor?.snapshot().id)};
        if (chooseId == null && window.MP_enabledModules?.has('calculators') !== false &&
            live().visibility?.sections?.calculadora !== false) reply = await roof?.reply(question,ctx);
        if (!active() || token !== testVersion) return;
        if (!reply) {
          reply = advisor?.reply(question,{...ctx,profiles:profiles || []});
          if (advisor?.snapshot().id !== (ctx.selected?.id ?? null)) roof?.reset();
          if (chooseId == null && !reply?.unresolved && window.MP_enabledModules?.has('calculators') !== false &&
              live().visibility?.sections?.calculadora !== false) {
            reply = await window.MPPrimeRoof?.details(question,ctx,advisor?.snapshot()) || reply;
          }
        } else if (reply.product) {
          advisor?.reset();
          advisor?.reply(reply.product.name, {...ctx,chooseId:reply.product.id});
          const detail = reply.actions?.find(a => a.kind === 'detail');
          if (detail) advisor?.reply('Quiero ' + detail.qty + ' planchas de ' + detail.length + ' m',{products:list,settings});
        }
      }
      if (!active() || token !== testVersion) return;
      output.append(node('p', reply?.text || byId('faqFallback').value.trim() || 'Puedes dejar tu consulta para que el equipo te ayude.'));
      for (const action of reply?.actions || []) {
        if (action.kind === 'choose') output.append(button(action.label, () => simulate(action.label,action.id)));
        else if (action.kind === 'ask') output.append(button(action.label, () => simulate(action.question)));
        else if (!(action.kind === 'video' && !settings.videos || action.kind === 'specs' && !settings.specs)) output.append(node('span', action.label));
      }
      while (output.childElementCount > 24) output.firstElementChild.remove();
      output.scrollTop = output.scrollHeight;
    } catch {
      if (active() && token === testVersion) output.append(node('p', 'No se pudo completar esta prueba. Comprueba los datos publicados.'));
    } finally {
      if (token === testVersion) submit.disabled = false;
    }
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    const text = query.value.trim();
    if (text && !submit.disabled) {query.value = '';simulate(text);}
  });

  function clear() {
    generation++;
    owner = settings = baseline = profiles = reserve = request = optionsKey = null;
    panel.hidden = test.hidden = true;
    alias.value = '';
    picker.replaceChildren();
    results.replaceChildren();
    comparison.open = names.open = test.open = false;
    resetExample();
  }
  function refresh() {
    if (!access()) {clear();return;}
    if (owner !== account()) {clear();owner = account();}
    if (!active()) return;
    panel.hidden = test.hidden = false;
    if (!settings || same(settings, baseline)) baseline = settings = defaults();
    if (settings === baseline) settings = structuredClone(baseline);
    render();
    if (comparison.open) measureRows();
  }
  window.MPPrimeControl = Object.freeze({
    pending() {
      if (!access() || owner !== account() || !settings) return null;
      const next = sanitize(settings);
      return same(baseline, next) ? null : next;
    },
    restore(saved) {
      if (!access()) return;
      owner = account();
      baseline = defaults();
      settings = sanitize(saved);
      render();
    },
    published(saved) {
      if (!access() || owner !== account()) return;
      baseline = sanitize(saved);
      render();
    }
  });
  const observer = new MutationObserver(refresh);
  for (const element of [workspace, tab]) observer.observe(element, {attributes:true, attributeFilter:['hidden']});
  for (const event of ['mp:permissions','mp:draft-changed','mpi:admin-modules-updated']) window.addEventListener(event, refresh);
  window.addEventListener('mp:session-locked', clear);
  refresh();
})();
