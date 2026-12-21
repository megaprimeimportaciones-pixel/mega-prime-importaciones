// Las cotas se conservan solo durante la conversación. No se suben planos ni datos.
(() => {
  'use strict';
  const clean = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
  const num = text => Number(String(text).replace(',', '.'));
  const fmt = value => String(+Number(value).toFixed(3)).replace('.', ',');
  const area = data => fmt(data.base * data.length * data.count) + ' m²';
  const ask = (label, question = label) => ({kind:'ask', label, question});
  const calc = {kind:'calc', label:'Abrir la calculadora'};
  const team = {kind:'team', label:'Consultar al equipo'};
  const restart = ask('Cambiar medidas', 'Volver a medir el techo');
  const message = (text,...actions) => ({text,actions});
  const family = text => {
    const name = clean(text);
    if (/\b(?:t ?)?1130\b/.test(name)) return 't1130';
    if (/\b(?:cresta ?)?1080\b/.test(name)) return 'cresta1080';
    if (/\broma(?: ?1050)?\b/.test(name)) return 'roma1050';
    if (/\bespanola\b/.test(name)) return 'espanola';
    return '';
  };
  function roofName(roof) {
    const thickness = roof.verified === true && Number(roof.thickness) > 0
      ? String(roof.thickness).replace('.', ',') + ' mm' : '';
    return [roof.name, thickness, roof.code, roof.verified === true ? '' : 'Ficha pendiente']
      .filter(Boolean).join(' · ');
  }
  function measurements(roof) {
    const lengths = String(roof.lengths || '').split(/[;,\n]/).map(s => s.trim()).filter(Boolean).map(Number);
    const lap = Number(roof.lap);
    const total = Number(roof.totalWidth), usable = Number(roof.usefulWidth);
    if (roof.verified !== true || !lengths.length || !String(roof.lap ?? '').trim() || !Number.isFinite(lap)
        || lap < 0 || lengths.some(n => !Number.isFinite(n) || n <= lap) || !Number.isFinite(total) || !(usable > 0 && usable <= total)) {
      return roofName(roof) + '\n\nAún no tengo confirmados los largos y el traslape de este modelo. Puedes dejar tu consulta para que el equipo revise la ficha técnica con el proveedor.';
    }
    const number = n => String(n).replace('.', ',');
    return roofName(roof) + '\n\nAncho total de ' + number(total) + ' m y ancho útil de ' + number(usable) +
      ' m.\nLargos de la ficha técnica en metros\n' + lengths.map(number).join(' · ') + '\nTraslape de ' + number(lap) + ' m.';
  }

  // Una pregunta breve sobre el modelo elegido no debe borrar el pedido.
  async function details(question, ctx, selection) {
    const q = clean(question);
    if (!/\b(?:medidas?|anchos?|ancho util|espesores?|espesor|traslape|dimensiones|miden?|ficha|pdf)\b/.test(q)
        || /\b(?:precios?|cotizar|cotizacion|costos?|cuestan?|valen?|valor|presupuesto)\b/.test(q)) return null;
    const product = ctx.products.find(p => p.id === selection?.id);
    const model = ctx.model;
    const target = family(product?.name);
    if (!target && !model || family(q) && family(q) !== target) return null;
    if (/\b(?:piso|pared|cielo|tumbado|gypsum|habitacion|muro)s?\b/.test(q)) return null;
    const list = await ctx.profiles();
    const matches = list.filter(p => model ? p.id === model : p.id === target || family(p.name) === target);
    if (matches.length !== 1) return null;
    const profile = matches[0];
    let text = measurements(profile);
    const verified = text.includes('Ancho total');
    if (verified && !/\b(?:medidas?|dimensiones|miden?|largos?|ficha|pdf)\b/.test(q)) {
      const facts = [];
      if (/\banchos?\b/.test(q)) {
        if (!/\butil(?:es)?\b/.test(q) || /\btotal(?:es)?\b/.test(q)) facts.push('ancho total de ' + fmt(profile.totalWidth) + ' m');
        if (!/\btotal(?:es)?\b/.test(q) || /\butil(?:es)?\b/.test(q)) facts.push('ancho útil de ' + fmt(profile.usefulWidth) + ' m');
      }
      if (/\bespesor(?:es)?\b/.test(q) && Number(profile.thickness) > 0) facts.push('espesor de ' + fmt(profile.thickness) + ' mm');
      if (/\btraslape\b/.test(q)) facts.push('traslape de ' + fmt(profile.lap) + ' m');
      if (facts.length) text = [profile.name,profile.code].filter(Boolean).join(' · ') + '\nTiene un ' + facts.join(' y un ') + '.';
      if (/\bespesor(?:es)?\b/.test(q) && !(Number(profile.thickness) > 0)) {
        text = (facts.length ? text : profile.name) + '\nEl equipo debe confirmar el espesor de esta presentación.';
      }
    }
    const actions = [];
    if (product && !profile.code) actions.push({kind:'detail',label:selection.qty ? 'Revisar y cotizar' : 'Ver producto y fotos',...selection});
    if (verified) actions.push(calc);
    return {text,product,actions,technical:true};
  }
  let loading;
  function geometry() {
    if (window.MPPrimeGeometry?.calculate) return Promise.resolve(window.MPPrimeGeometry);
    if (typeof document === 'undefined') return Promise.resolve(null);
    if (!loading) loading = new Promise(resolve => {
      const script = document.createElement('script');
      const done = () => {
        clearTimeout(timeout);
        script.remove();
        resolve(window.MPPrimeGeometry);
      };
      const timeout = setTimeout(done, 6000);
      script.onload = script.onerror = done;
      script.src = 'prime-geometry.js?v=20261221-1';
      document.head.append(script);
    }).finally(() => { loading = null; });
    return loading;
  }

  function matchingProduct(profile, products, selected) {
    const matches = products.filter(p => p.published !== false &&
      (family(profile.name) ? family(p.name) === family(profile.name) : clean(p.name) === clean(profile.name)));
    return matches.find(p => p.id === selected?.id) || (matches.length === 1 ? matches[0] : null);
  }

  async function estimate(data, profile, ctx) {
    const name = [profile.name, profile.verified === true && Number(profile.thickness)>0 && fmt(profile.thickness) + ' mm',
      profile.code].filter(Boolean).join(' · ');
    const intro = 'Superficie de ' + area(data) + '. ';
    if (profile.verified !== true || !String(profile.lap ?? '').trim() || !String(profile.lengths || '').trim())
      return message(intro + 'La ficha de ' + name + ' todavía está pendiente. El equipo debe confirmar las medidas antes de calcular las planchas.', team, restart);
    const lengths = String(profile.lengths).split(';').map(num);
    const engine = await geometry();
    if (!engine?.calculate) return message(intro + 'No pude cargar el cálculo de planchas. Puedes continuar en la calculadora.', calc, team);
    const reserve = typeof ctx.reserve === 'function' ? ctx.reserve() : ctx.reserve;
    const plane = {shape:'rectangle', base:data.base, run:data.length, name:'Caída', unit:'rise', slope:0};
    // El cliente midió la cara inclinada directamente. No volver a corregir su largo por pendiente.
    let result;
    try {
      result = engine.calculate({width:profile.usefulWidth, totalWidth:profile.totalWidth,
        lap:profile.lap, lengths, joints:false, reserve:reserve ?? 0, planes:Array(data.count).fill(plane)});
    } catch {
      return message(intro + 'No pude determinar una cantidad sin empalmes. Revisemos los largos y la ficha con el equipo.', team, calc, restart);
    }
    const qty = result.count + result.reserveCount;
    const length = Number(Object.keys(result.totals)[0]);
    const product = matchingProduct(profile, ctx.products || [], ctx.selected);
    const preset = product?.presets?.length === 1 && product.presets[0];
    const option = preset && window.MPAdvisor?.lengths?.(preset.length).find(s => Number(s) === length);
    // Solo vincular una presentación si coincide exactamente, nunca por redondeo.
    const compatible = option && Object.keys(result.totals).length === 1 && /^planchas?$/i.test(preset.unit) &&
      num(preset.width) === Number(profile.totalWidth) && num(preset.usefulWidth) === Number(profile.usefulWidth) &&
      (!profile.thickness || num(preset.thickness) === num(profile.thickness)) && !profile.code;
    const title = name + ' · ' + area(data) + '\n';
    const summary = qty + (qty === 1 ? ' plancha de ' : ' planchas de ') + fmt(length) + ' m' +
      (result.reserveCount ? ', con ' + result.reserveCount + ' de reserva (' + fmt(reserve) + ' %)' : ', sin reserva') + '.';
    const description = '\n' + (data.count === 2 ? 'Dos caídas iguales' : 'Una caída') + ' de ' + fmt(data.base) + ' × ' + fmt(data.length) +
      ' m. Estimación sin empalmes ni accesorios.';
    const end = compatible ? 'Confirma disponibilidad antes de comprar.' :
      'El equipo debe confirmar la presentación comercial antes de cotizar.';
    const first = compatible ? {kind:'detail', label:'Revisar para cotizar', qty, length:option} : team;
    const response = message(title + summary + description + '\n' + end, first, calc, restart);
    if (product) response.product = product;
    return response;
  }

  function create() {
    let data, revision = 0;
    function reset() { data = null; revision++; }
    async function reply(question, ctx = {}) {
      const text = clean(question).slice(0, 500);
      if (/^(?:reiniciar(?: chat| conversacion)?|empezar de nuevo|nueva consulta|otro producto|borrar seleccion|cancelar)[.!]*$/.test(text)) {
        reset();
        return null;
      }
      const pair = /(?:^|[^\d.,])(-?\d+(?:[.,]\d+)?)\s*(?:m|mts?|metros?)?\s*(?:x|×|por)\s*(-?\d+(?:[.,]\d+)?)(?![\d.,]\d)/.exec(text);
      const mentioned = family(text);
      const roof = /\b(?:techo|tejado|cubierta|teja|caida|agua|alero)s?\b/.test(text) || mentioned;
      const start = /\b(?:calcular|calcula|calculo|medir|medidas para|cuantas (?:planchas|tejas) necesito)\b/.test(text);
      const falls = /\b(un|una|1|dos|2|tres|cuatro|\d+) (?:caida|agua)s?\b/.exec(text)
        || (data?.base && !data.count && /^(una|1|dos|2)[.!]*$/.exec(text));
      const slanted = /\b(?:inclinad[oa]s?|en pendiente|sobre la pendiente)\b/.test(text);
      const flat = /\b(?:horizontal(?:es)?|planta|no (?:es |son |estan? )?inclinad[oa]s?)\b/.test(text);
      const perSide = /\b(?:cada (?:caida|agua|lado|faldon)|por (?:caida|agua|lado|faldon))\b/.test(text);
      const other = /\b(?:piso|pared|cielo|tumbado|gypsum|habitacion|muro)s?\b/.test(text);
      const externalModel = ctx.model?.id || ctx.model;
      const activeRoof = ctx.selected?.category === 'Cubiertas' || externalModel || family(ctx.selected?.name);
      const confirmation = data?.confirm && /^(?:si|correcto|exacto|asi es|afirmativo)[!. ]*$/.test(text);
      const affirmative = confirmation && !data.slanted;
      const both = confirmation && data.count === 2 && !data.perSide;
      if (other && !mentioned && !/\b(?:techo|tejado|cubierta)s?\b/.test(text)) { reset(); return null; }
      if (/^(?:volver a medir el techo|calcular mi techo)$/.test(text)) reset();
      if (!data && !(roof || activeRoof)) return null;
      const surfaceOnly = /(\d+(?:[.,]\d+)?)\s*(?:m(?:2|²)|metros cuadrados)/.exec(text);
      if (!(pair || ((roof || activeRoof) && (start || surfaceOnly || falls)) || affirmative || both ||
        (data && (falls || slanted || flat || perSide || (data.choosing && (mentioned || /^calcular con /.test(text))))))) return null;
      if (/\b(?:triangular|trapecio|trapezoid[ae]l?|distintas|desiguales|tres aguas|cuatro aguas)\b/.test(text) ||
          (pair && /(?:x|×|por)\s*\d/.test(text.slice(pair.index + pair[0].length)))) {
        reset();
        return message('Esta forma necesita un cálculo por secciones. Puedes ingresar cada parte en la calculadora.', calc, team);
      }
      if (surfaceOnly && !pair) {
        reset();
        data = {family:mentioned || (!externalModel && family(ctx.selected?.name)), model:externalModel, surface:num(surfaceOnly[1])};
        return message('Con el área sola no puedo elegir el largo de las planchas. ¿Cuánto mide el ancho del alero y cuánto el largo inclinado, en metros? Escribe, por ejemplo, 10 × 6.', calc);
      }
      if (pair && (/\b(?:cm|mm|pies|pulgadas|centimetros|milimetros)\b|\d(?:cm|mm)\b/.test(text) ||
          [num(pair[1]),num(pair[2])].some(n => !(n >= .01 && n <= 200)))) {
        reset();
        data = {};
        return message('Revisa las dos medidas. Escribe el ancho del alero y el largo inclinado en metros, por ejemplo, 10 × 6.', calc);
      }
      const token = ++revision;
      if (!data || pair && data.base) data = {};
      data.confirm = false;
      if (externalModel && externalModel !== data.model) {
        data.model = externalModel;
        data.family = '';
      }
      if (!data.model && !data.family) data.family = family(ctx.selected?.name);
      if (pair) { data.base = num(pair[1]); data.length = num(pair[2]); }
      if (mentioned) data.family = mentioned;
      if (falls) {
        const count = /^(un|una|1)$/.test(falls[1]) ? 1 : /^(dos|2)$/.test(falls[1]) ? 2 : 0;
        if (!count) { reset(); return message('Para más de dos caídas, ingresa cada sección en la calculadora.', calc, team); }
        if (count !== data.count) data.perSide = false;
        data.count = count;
      }
      if (perSide || both) data.perSide = true;
      if (/\b(?:no se|no estoy segur[ao]|desconozco|no conozco)\b/.test(text) || (slanted && /(?:que (?:es|significa)|como (?:se )?mide|es el largo inclinado\?)/.test(text))) {
        data.slanted = false;
        return message('El largo inclinado se mide sobre la cubierta, desde la parte alta hasta el alero. Si solo conoces la medida horizontal, usa la calculadora con la pendiente o el desnivel.', calc, team);
      }
      if (flat) {
        data.slanted = false;
        return message('Para convertir una medida horizontal necesito la pendiente o el desnivel. Puedes ingresarlos en la calculadora o darme las dos medidas sobre el techo.', calc, restart);
      }
      if (slanted && data.base && data.base !== data.length) {
        const stated = /(\d+(?:[.,]\d+)?)\s*(?:metros?|mts?|m)?\s*(?:(?:son|es|de) )?(?:largo )?inclinad[oa]s?/.exec(text);
        if (stated && num(stated[1]) !== data.length) {
          if (num(stated[1]) === data.base) [data.base,data.length] = [data.length,data.base];
          else {
            reset();
            data = {};
            return message('El largo inclinado es distinto al anterior. Vuelve a escribir ancho del alero × largo inclinado en metros.', calc);
          }
        }
      }
      if (slanted || affirmative) data.slanted = true;
      if (!data.base) return message('Escribe el ancho del alero y el largo inclinado de una caída rectangular en metros, incluidos los aleros. Por ejemplo, 10 × 6.', calc);
      if (!data.count) return message('¿Tu techo tiene una o dos caídas? ¿Los ' + fmt(data.length) + ' m corresponden al largo inclinado de cada caída desde la parte alta hasta el alero?',
        ask('Una caída', 'Una caída'), ask('Dos caídas', 'Dos caídas'), calc);
      if (data.count === 2 && !data.perSide) {
        data.confirm = true;
        return message('¿Cada una de las dos caídas rectangulares mide ' + fmt(data.base) + ' m de ancho por ' + fmt(data.length) + ' m de largo inclinado?',
          ask('Sí, cada caída', 'Sí, cada caída tiene ese largo inclinado'), calc);
      }
      if (!data.slanted) {
        data.confirm = true;
        return message('¿Los ' + fmt(data.length) + ' m corresponden al largo inclinado medido hasta el alero?',
          ask('Sí, largo inclinado', 'Sí, es el largo inclinado'), ask('Es horizontal', 'Es horizontal'));
      }
      if (data.surface && Math.abs(data.surface - data.base * data.length * data.count) > .01) {
        const diff = 'Con estas medidas obtengo ' + area(data) + ' y antes indicaste ' + fmt(data.surface) + ' m². Revisemos el ancho y el largo inclinado de cada caída antes de calcular.';
        reset();
        data = {};
        return message(diff, restart, calc);
      }
      let profiles;
      try { profiles = await (typeof ctx.profiles === 'function' ? ctx.profiles() : ctx.profiles); } catch {}
      if (token !== revision) return null;
      profiles = (Array.isArray(profiles) ? profiles : []).filter(p => p?.name && p.id);
      const model = data.model;
      const preferred = data.family || (!model && family(ctx.selected?.name));
      const exact = profiles.find(p => clean('Calcular con ' + p.name + (p.code ? ' · ' + p.code : '')) === text);
      const choices = profiles.filter(p => preferred ? family(p.name) === preferred || p.id === preferred : p.id === model);
      const specified = choices.find(p => p.id === model);
      const chosen = exact || specified || (choices.length === 1 ? choices[0] : null);
      if (!chosen) {
        data.choosing = true;
        const buttons = (choices.length ? choices : profiles).filter(p=>p.verified === true).slice(0,6)
          .map(p=>{const label = p.name + (p.code ? ' · ' + p.code : ''); return ask(label,'Calcular con ' + label);});
        const next = buttons.length ? '¿Qué modelo deseas calcular?' : 'El equipo puede confirmar la ficha técnica antes de calcular las planchas.';
        return message('La superficie es de ' + area(data) + '. ' + next, ...buttons, calc, team);
      }
      const response = await estimate(data,chosen,ctx);
      if (token !== revision) return null;
      reset();
      return response;
    }
    return {reset,reply};
  }
  window.MPPrimeRoof = Object.freeze({create,roofName,measurements,details});
})();
