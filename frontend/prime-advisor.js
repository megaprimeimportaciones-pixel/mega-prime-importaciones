/* Asesor local. La selección dura únicamente mientras exista la conversación.
   Ningún dato del visitante se persiste ni se envía desde este módulo. */
(() => {
  'use strict';
  const fold = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const clean = value => fold(value).replace(/[^a-z0-9]+/g, ' ').trim();
  const unique = entries => [...new Set(entries.filter(Boolean))];
  const aliases = new Map(Object.entries({
    tejas:'teja', tejaas:'teja', tejja:'teja', tejaespanola:'teja espanola',
    espanolas:'espanola', espanolaas:'espanola', espaniola:'espanola', espanla:'espanola',
    romana:'roma', romanas:'roma', tumbado:'cielo raso', cieloraso:'cielo raso',
    cielorraso:'cielo raso', tumbados:'cielo raso', policarbonatos:'policarbonato',
    policarvonato:'policarbonato', poliacarbonato:'policarbonato', policarbon:'policarbonato',
    policarbonatoo:'policarbonato', wasap:'whatsapp', guasap:'whatsapp', wsp:'whatsapp',
    cotisar:'cotizar', cotisacion:'cotizacion', presio:'precio', presios:'precios',
    pvp:'precio', pcio:'precio', cotizame:'cotizar', cotiza:'cotizar', xfa:'por favor',
    concretera:'mezcladora', concreteras:'mezcladora', hormigonera:'mezcladora',
    cumbreras:'cumbrera', tejaspanolas:'teja espanola', tejado:'cubierta', tejaspanola:'teja espanola',
    't1130':'1130'
  }));
  const tokens = value => clean(value).split(' ').map(s => aliases.get(s) || s).join(' ');
  const words = value => unique(tokens(value).split(' ').filter(s => s.length >= 3 && !/^(para|con|por|del|una|los|las|sin|otro|otra|otros|otras|que|como|mas|tipo)$/.test(s))
    .map(s => s.length > 4 && s.endsWith('s') ? s.slice(0, -1) : s));
  const fmt = n => String(n).replace('.', ',');
  const same = (a,b) => a != null && b != null && String(a) === String(b);
  const isRoof = p => /\b(cubierta|cubiertas|teja|tejas)\b/.test(clean([p.category || p.cat, p.name].join(' ')));
  const colorKey = s => clean(s).replace(/\b(roja|negra|blanca|amarilla|morada|dorada|plateada|rosada)s?\b/g, word => word.replace(/as?$/, 'o'))
    .replace(/\b(azul|gris)es\b/g, '$1').replace(/\b(verde|rojo|negro|blanco|terracota)s\b/g, '$1');
  const commonColors = 'negro rojo verde blanco azul gris cafe marron naranja amarillo morado dorado plateado rosado rosa marfil beige terracota bronce transparente celeste violeta turquesa fucsia'.split(' ');
  const team = {kind:'team',label:'Consultar con un asesor'};
  const calc = {kind:'calc',label:'Calcular materiales'};
  const ask = question => ({kind:'ask',label:question,question});
  const byId = (products,id) => products.find(p => same(p.id,id));

  // Solo se proponen artículos existentes. Una consulta genérica o dos modelos
  // con igual coincidencia deben resolverse con el cliente, no por el orden de carga.
  function matches(products, query, names) {
    const aliases = products.filter(p => Array.isArray(names?.[p.id]) && names[p.id].some(name =>
      tokens(name) && (' '+query+' ').includes(' '+tokens(name)+' ')));
    if (aliases.length) return aliases;
    const wanted = words(query);
    let best = 0, rows = [];
    for (const p of products) {
      const name = words([p.name,p.subcategory || p.sub,p.code].join(' '));
      const category = words(p.category || p.cat);
      let score = 0;
      for (const word of wanted) {
        if (name.includes(word)) score += /^(teja|pvc|panel|piso|electrica|electrico)$/.test(word) ? 2 : 5;
        else if (category.includes(word)) score += 1;
      }
      if (score > best) { rows = []; best = score; }
      if (score && score === best) rows.push(p);
    }
    return rows;
  }

  // Usa el mismo criterio de decimales y separadores que el selector de la ficha.
  function lengths(value) {
    const list = String(value ?? '').trim().split(/,\s+|;|\n|,(?=\d+\.)/).map(s => s.trim().replace(',', '.'));
    return list.every(s => /^\d+(?:\.\d+)?$/.test(s) && Number(s) > 0) ? unique(list) : [];
  }
  function options(product) {
    const presets = Array.isArray(product.presets) && product.presets.length ? product.presets : [{}];
    return presets.map((v,index) => {
      const colors = Array.isArray(v.colors) && v.colors.length ? v.colors : product.colors;
      return {v,index,lengths:lengths(v.length),colors:Array.isArray(colors)
        ? colors.filter(s => typeof s === 'string' && s.trim() && !/^(no aplica|por definir)$/i.test(s)) : []};
    }).filter(row => row.v.published !== false && row.v.visible !== false);
  }
  function amount(raw, expectingLength) {
    const unit = raw.match(/(?:^|\s)(-?\d+(?:[.,]\d+)?)\s*(?:planchas?|tejas?|laminas?|panel(?:es)?|unidades?|cajas?|piezas?|lamas?|uds?|u)\b/);
    const bare = raw.match(/^(-?\d{1,6})$/);
    const phrase = raw.match(/(?:^| )(?:son|quiero|necesito|serian|mejor|dame|para|por|cotizar|cotizame|cotisar) (-?\d{1,6})(?=\s+de\b|$|\s+por favor$)/)
      || raw.match(/^(-?\d{1,6}) de \d/);
    if (unit) return Number(unit[1].replace(',', '.'));
    if (phrase && !/^(1050|1080|1130)$/.test(phrase[1])) return Number(phrase[1]);
    if (bare && !expectingLength && !/^(1050|1080|1130)$/.test(bare[1])) return Number(bare[1]);
    return null;
  }
  function measure(raw, expectingLength) {
    const explicit = raw.match(/(?:^|\s)(\d+(?:[.,]\d+)?)\s*(?:m|mts?|metros?)\b(?!\s*(?:de )?(?:ancho|alto|espesor))/);
    const decimal = raw.match(/(?:^|\s)(\d+[.,]\d+)(?!\d)(?!\s*(?:mm|cm|m2|m²|planchas?|tejas?|de ancho|de espesor|dolares|usd)\b)/);
    const bare = expectingLength && raw.match(/^(?:de )?(\d{1,2})$/);
    const value = explicit || decimal || bare;
    return value ? Number(value[1].replace(',', '.')) : null;
  }
  function money(price) {
    return '$' + price.toFixed(2).replace('.', ',');
  }
  function priceText(settings,p,rows,qty,ready) {
    // El permiso es optativo. No se consulta el tarifario privado del administrador.
    const shown = item => item.showPrice !== false && item.priceVisible !== false && item.hidePrice !== true;
    if (settings.allowPrices === true && p.published === true && shown(p) && ready && rows.length === 1 && shown(rows[0].v)) {
      const v = rows[0].v;
      const value = v.price ?? p.price;
      const price = Number(value);
      if (/^\d+(?:\.\d{1,2})?$/.test(String(value)) && price > 0 && price <= 1000000) {
        const subtotal = qty > 1 ? ' Subtotal de referencia para ' + qty + ' unidades: ' + money(Math.round(price * 100) * qty / 100) + '.' : '';
        return 'Precio publicado por ' + (v.unit || p.unit || 'unidad') + ': ' + money(price) + '.' + subtotal;
      }
    }
    return settings.tone === 'brief' ? 'Precio por confirmar.' : 'El equipo confirmará el precio y la disponibilidad.';
  }

  function create() {
    let state, expecting, choices, pendingLength;
    function reset() {
      state = {id:null, qty:null, length:'', color:''};
      expecting = '';
      choices = [];
      pendingLength = null;
    }
    reset();
    const snapshot = () => ({...state});

    function reply(question,ctx = {}) {
      const settings = ctx.settings || {};
      if (settings.enabled === false) {reset(); return null;}
      const say = (friendly,brief,formal) => settings.tone === 'formal' ? formal : settings.tone === 'brief' ? brief : friendly;
      const need = say('¿Qué producto necesitas?', '¿Qué producto?', '¿Qué producto necesita?');
      const sizeQuestion = say('¿Qué largo necesitas?', '¿Qué largo?', '¿Qué largo necesita?');
      const products = (ctx.products || []).filter(p => p && p.id != null && p.name && p.published !== false && p.visible !== false && !p.mergedInto);
      const raw = fold(question).slice(0,500).replace(/[¿?¡!]/g,'').trim().replace(/\s+/g,' ');
      const q = tokens(raw);
      if (/^(?:reiniciar(?: chat| conversacion)?|empezar de nuevo|nueva consulta|otro producto|borrar seleccion|cancelar)$/.test(q)) {
        reset();
        return {text:'Empecemos de nuevo. '+need,actions:[]};
      }
      const greeting = /^(hola|buenas|buenos dias|buenas tardes|buenas noches|hola prime)$/.test(q);
      if (greeting && ctx.chooseId == null) {
        return {text:say('¡Hola! Dime qué material buscas y te ayudo a cotizarlo.', '¡Hola! ¿Qué material buscas?',
          'Bienvenido a Mega Prime. ¿Qué material desea cotizar?'),actions:[calc,team]};
      }
      const current = byId(products,state.id);
      if (state.id != null && !current) reset();
      if (!q && ctx.chooseId == null) return null;
      const location = /\b(ubicacion|direccion|horarios?|como llegar|donde estan|abren|cierran)\b/.test(q);
      const technical = /\b(medidas?|ancho|espesor|traslape|dimensiones|miden?|milimetros?)\b/.test(q);
      const code = q.match(/\b(?:t )?(1080|1130)\b/)?.[1];
      const prices = /\b(precios?|cuestan?|cuanto|valor|vale[n]?|costo|presupuesto|cotizar|cotizacion|proforma|sale|salen|subtotal)\b/.test(q);
      const lengthsWanted = /\b(largos?|longitudes?|longitud)\b/.test(q);
      const variants = /\b(colores?|color|tonos?|acabados disponibles)\b/.test(q);
      const info = /\b(fotos?|imagenes?|imagen|ver|modelos?|opciones|informacion|catalogo)\b/.test(q);
      const videos = /\b(videos?|instalacion|instalar|tutorial(?:es)?|montaje)\b/.test(q);
      const specs = /\b(fichas?|pdf|documentacion|especificaciones)\b/.test(q);
      const delivery = /\b(envios?|envian|mandan|llevan|despach[oa]s?|despachan|entregas?|entregan|flete|transporte)\b/.test(q);
      const destination = delivery && /\b(?:a|hacia|hasta|en) (?!domicilio\b|casa\b|mi\b|la obra\b)[a-z]{3,}/.test(q);
      const shipping = destination
        ? 'El equipo puede verificar la cobertura y el costo del envío a ese destino.'
        : 'Para confirmar el envío y su costo, indica la ciudad de destino al equipo.';
      const contact = delivery || /\b(garantias?|descuentos?|mayoristas?|promocion(?:es)?|pagos?|stock|disponibilidad|asesor|persona|whatsapp)\b/.test(q);
      if (location || /^(como (puedo )?cotizar|ver mi cotizacion|mi carrito)$/.test(q)) return null;
      if (/\d\s*(?:m\s*)?(?:x|por|×)\s*\d|\bm(?:2|²)|metros cuadrados/.test(raw)) return null;
      const qty = amount(raw, expecting === 'length');
      const length = measure(raw, expecting === 'length') ?? pendingLength;
      const selected = ctx.chooseId ?? (/^[1-6]$/.test(q) ? choices[Number(q)-1] : null);
      let found = selected != null ? [byId(products,selected)].filter(Boolean) : matches(products,q,settings.aliases);
      if (selected != null && !found.length) {
        reset();
        return {text:'La ficha cambió. '+need,actions:[team],unresolved:true};
      }
      // Las cifras de ingeniería se resuelven en el lector de fichas confirmadas.
      // Nunca se tratan como cantidades ni se sustituyen por otra referencia.
      if (code && selected == null) {
        found = found.filter(p=>tokens(p.name).split(' ').includes(code));
        if (!found.length) {reset(); return null;}
      }
      if (selected == null && (code || /\b(roma|espanola|cresta)\b/.test(q)) &&
          (technical || ((!prices && !videos && !contact && !variants) && (code || (specs && !info) || (lengthsWanted && /\broma\b/.test(q)))))) {
        if (found.length === 1 && !same(found[0].id,state.id)) {reset(); state.id=found[0].id;}
        return null;
      }
      const followUp = found.includes(current) && (/\b(esta|estas|ese|esas|esa|estos)\b/.test(q) ||
        (/\bteja\b/.test(q) && !/\b(espanola|roma|cresta|trapezoidal|otros|otras|modelos|tipos)\b/.test(q)
          && (prices || lengthsWanted || variants || qty != null)));
      if (found.length > 1 && !followUp) {
        reset();
        pendingLength = length;
        if (qty && Number.isSafeInteger(qty) && qty > 0 && qty <= 100000) state.qty = qty;
        choices = found.slice(0,6).map(p => p.id);
        return {text:say('¿Cuál de estos productos te interesa?', '¿Cuál prefieres?', '¿Qué producto desea consultar?') +
          (found.length > 6 ? ' Para ver otro modelo, basta con escribir su nombre.' : ''),
          actions:found.slice(0,6).map(p => ({kind:'choose',id:p.id,label:p.name}))};
      }
      // Si cambia el tema no cotizar por accidente el último producto elegido.
      const noun = q.match(/\b(?:busco|precio de|cuanto cuestan?|quiero|venden|necesito) (?:la |el |un |una |los |las )?([a-z]{3,})\b/)?.[1];
      const newTopic = noun && !/^(est[aeo]s?|es[aeo]s?|cotizar|calcular|comprar|saber|precio|presupuesto|cotizacion|planchas?|unidades?|cajas?|piezas?|paneles|laminas?|metro|por|para|del|otra|mas|todo|cada|solo|cambiar)$/.test(noun);
      if (!found.length && current && newTopic && !contact && !videos && !info && !variants && !technical && !lengthsWanted && !specs &&
          !commonColors.some(c=>(' '+colorKey(q)+' ').includes(' '+c+' '))) {
        reset();
        return {text:'No identifiqué el producto con seguridad. ¿Cuál es el nombre o modelo?',actions:[team],unresolved:true};
      }
      const product = found.length === 1 ? found[0] : current;
      if (!product) {
        if (contact) return {text:(delivery ? shipping : 'El equipo puede confirmar ese detalle.')+' '+need,actions:[team],unresolved:true};
        if (prices || qty != null || variants || videos || lengthsWanted || specs) {
          reset();
          pendingLength = length;
          if (Number.isSafeInteger(qty) && qty > 0 && qty <= 100000) state.qty = qty;
          return {text:need+' Basta con indicar el nombre o el modelo.',actions:[team]};
        }
        return null;
      }
      if (!same(state.id, product.id)) {
        const savedQty = state.id == null ? state.qty : null;
        reset(); state.id = product.id; state.qty = savedQty;
      }
      choices = [];
      pendingLength = null;
      const all = options(product);
      const sizes = unique(all.flatMap(o=>o.lengths));
      const palette = unique(all.flatMap(o=>o.colors));
      const name = product.name;
      const colorQuery = ' ' + colorKey(raw) + ' ';
      const requestedColor = [...palette,...commonColors].sort((a,b)=>b.length-a.length)
        .find(s=>colorQuery.includes(' '+colorKey(s)+' '));
      const answer = (text,actions,unresolved=false) => ({text,product,unresolved,
        actions:actions.filter(a=>(a.kind!=='video' || settings.videos!==false) && (a.kind!=='specs' || settings.specs!==false))});
      const sizeList = 'Largos del catálogo: ' + sizes.map(fmt).join(' · ') + ' m.';
      const colorList = 'Colores del catálogo: ' + palette.join(', ') + '.';
      delete state.preset;
      if (qty != null && selected == null) {
        if (!Number.isSafeInteger(qty) || qty < 1 || qty > 100000) {
          state.qty = null; expecting='qty';
          return answer('La cantidad debe ser un número entero entre 1 y 100 000.',[team]);
        }
        state.qty = qty;
      }
      if (length != null || state.length) {
        const target = length ?? Number(state.length);
        state.length = sizes.find(s => Number(s) === target) || '';
        if (!state.length) {
          expecting='length';
          return answer('No encuentro el largo de '+fmt(target)+' m en la ficha comercial de '+name+'.'+
            (sizes.length ? '\n'+sizeList+' '+sizeQuestion : ' El equipo puede verificarlo.'),[team],true);
        }
      }
      if (requestedColor || state.color) {
        state.color = palette.find(c => colorKey(c) === colorKey(requestedColor || state.color)) || '';
        if (!state.color) return answer('Ese color no figura en la ficha de '+name+'. '+(palette.length ? colorList : 'El equipo puede verificarlo.'),[team],true);
      }
      const rows = all.filter(o => (!state.length || o.lengths.includes(state.length)) && (!state.color || o.colors.includes(state.color)));
      if (rows.length === 1) state.preset = rows[0].index;
      if (!rows.length) {
        state.color='';
        return answer('No encuentro esa combinación de largo y color para '+name+'. El equipo puede revisar las alternativas.',[team],true);
      }
      const detail = {kind:'detail',label:state.qty ? 'Revisar y cotizar' : 'Ver producto y fotos',...snapshot()};
      const video = {kind:'video',label:'Ver videos relacionados'};
      const sheet = {kind:'specs',label:'Ver ficha técnica'};
      const unit = rows[0].v.unit || product.unit || 'unidad';
      const units = ({plancha:'planchas',unidad:'unidades',pieza:'piezas',caja:'cajas',lama:'lamas',panel:'paneles'})[unit] || unit;
      const summary = [name, state.qty && (state.qty + ' ' + (state.qty === 1 ? unit : units)), state.length && fmt(state.length)+' m',state.color].filter(Boolean).join(' · ');
      if (contact) return answer(summary+'.\n'+(delivery ? shipping : 'El equipo debe confirmar ese detalle.'),[team,detail],true);
      if (videos) return answer(name+'. El equipo puede orientar sobre la instalación y confirmar si hay una guía en video.',[video,detail,team]);
      if (specs || technical) {
        if (isRoof(product) && found.length && technical) return null;
        return answer(name+'. El equipo puede confirmar las características que falten en el catálogo.',[sheet,detail,team]);
      }
      if (variants) return answer(name+'.\n'+(palette.length ? colorList+' El equipo confirma la disponibilidad.' : 'El equipo debe confirmar los colores.'),[detail,team],!palette.length);
      if (lengthsWanted && !prices && length == null) {
        expecting='length';
        return answer(name+'.\n'+(sizes.length ? sizeList+' '+sizeQuestion : 'Aún no hay largos publicados en el catálogo para este modelo.'),[detail,team],!sizes.length);
      }
      if (/\b(calcular|calculadora|cuantas planchas|cuantas teja)\b/.test(q)) return answer('La calculadora permite estimar los materiales según las medidas del proyecto.',[calc,detail]);
      if (!found.length && qty == null && length == null && !requestedColor && !prices && !info) return null;
      if (info && !prices && !state.qty) return answer('En la ficha de '+name+' se muestran las fotos y las presentaciones publicadas.',[detail,sheet,video]);
      const message = [summary+'.'];
      if (prices || state.qty) message.push(priceText(settings,product,rows,state.qty,!!state.length || sizes.length < 2));
      if (sizes.length > 1 && !state.length) {
        const repeat = expecting === 'length' && qty != null && !lengthsWanted;
        expecting='length';
        message.push(repeat ? sizeQuestion : sizeQuestion+' '+sizeList);
      } else if (!state.qty) {
        expecting='qty';
        const countLabel = ['planchas','unidades','piezas','cajas','lamas'].includes(units) ? units : 'unidades';
        message.push('¿Cuántas '+countLabel+say(' necesitas?', '?', ' necesita?'));
      } else {
        expecting='';
        message.push(say('Revisa la presentación en la ficha antes de agregarla a tu cotización.', 'Falta revisar la ficha.',
          'Revise la presentación en la ficha antes de agregarla a su cotización.'));
      }
      const actions = [detail];
      if (!state.color && palette.length) actions.push(ask('¿Qué colores hay?'));
      if (isRoof(product)) actions.push(calc);
      if (prices || state.qty) actions.push(team);
      else actions.push(video);
      return answer(message.join('\n'),actions);
    }
    return Object.freeze({reply,reset,snapshot});
  }
  window.MPAdvisor = Object.freeze({create,lengths});
})();
