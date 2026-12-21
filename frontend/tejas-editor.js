/* Una edición de Tejas nunca debe publicar los borradores de las demás secciones. */
(() => {
  'use strict';
  const api=window.MP_Tejas;
  const byId=id=>document.getElementById(id);
  const tab=byId('roofingTab'), button=byId('roofingButton'), frame=byId('roofFrame');
  const form=byId('roofInputs'), submit=byId('roofPublish'), reset=byId('roofReset');
  const status=byId('roofStatus');
  const allowed=()=>window.MP_can?.('edit_content')===true && !byId('workspace').hidden;
  const product=config=>config.products?.find(row=>Number(row.id)===100);
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=value;return n};
  let fallback, initial, model, source, loadedRevision, dirty=false, busy=false, ticket=0, started=false;
  let recovered=null;
  window.MPDrafts?.register('seo',{
    allowed,
    // La plantilla de la página se carga al entrar en esta sección.
    restore(data){if(data?.initial?.page&&Array.isArray(data.model?.page?.faq))recovered=data}
  });
  window.MP_pendingContent?.add(()=>dirty||busy);
  const message=(value,err=false)=>{status.textContent=value;status.classList.toggle('rt-error',err)};
  const state=config=>({
    page:api.normalize(config.seo?.roofingPage,fallback),
    homeTitle:config.seo?.title||'', homeDesc:config.seo?.description||'',
    productText:product(config)?.description||''
  });

  function controls(){
    form.disabled=busy||!allowed();
    submit.disabled=!dirty||busy||!allowed();
    reset.disabled=busy||!allowed();
  }
  function showPreview(){
    if(!model || !fallback)return;
    byId('roofSnippetTitle').textContent=model.page.title;
    byId('roofSnippetDescription').textContent=model.page.description;
    if(!frame.contentDocument?.getElementById('mp-roof-page'))return;
    const config={...source,seo:{...source.seo,roofingPage:model.page}};
    api.render(frame.contentDocument,config,fallback);
  }
  function changed(){
    dirty=!equal(model,initial);
    if(dirty)window.MPDrafts?.save('seo',{initial,model});
    else window.MPDrafts?.clear('seo');
    controls();
    message(dirty?'Cambios sin publicar':'Sin cambios pendientes');
    showPreview();
  }
  function field(parent,object,key,caption,max){
    const label=el('label',caption);
    const input=el(max>180?'textarea':'input');
    if (input.tagName==='TEXTAREA') input.rows=max>=750?4:3;
    input.value=object[key] || '';input.maxLength=max;input.required=true;
    input.dataset.roofField=key;
    const count=el('small');
    const update=()=>{count.textContent=input.value.length+' / '+max};
    input.oninput=()=>{object[key]=input.value;update();changed()};
    update();label.append(input,count);parent.append(label);
  }
  function group(title,open=false){
    const box=el('details');box.open=open;box.append(el('summary',title));form.append(box);return box;
  }
  function questions(box){
    const list=el('div'), add=el('button','Añadir pregunta');
    add.type='button';
    function paint(){
      list.replaceChildren();
      model.page.faq.forEach((row,i)=>{
        const card=el('div');card.className='rt-question';
        field(card,row,'question','Pregunta '+(i+1),200);
        field(card,row,'answer','Respuesta',1400);
        const remove=el('button','Quitar pregunta '+(i+1));remove.type='button';
        remove.onclick=()=>{model.page.faq.splice(i,1);paint();changed()};
        card.append(remove);list.append(card);
      });
      add.disabled=model.page.faq.length>=api.limit;
    }
    add.onclick=()=>{
      if(model.page.faq.length>=api.limit)return;
      model.page.faq.push({question:'',answer:''});paint();changed();
      list.lastElementChild.querySelector('textarea').focus();
    };
    paint();box.append(list,add);
  }
  function draw(config,saved=null){
    source=config;initial=state(config);model=structuredClone(initial);dirty=false;
    if(saved){
      // Conservar la base de cada edición para detectar conflictos al publicar.
      // Las partes que no tocó el editor se leen de la versión más reciente.
      function recover(base,target,before,after,keys){
        for(const key of keys){
          if(!Object.hasOwn(before,key)||!Object.hasOwn(after,key)||
             equal(before[key],after[key])||equal(target[key],after[key]))continue;
          base[key]=before[key];
          target[key]=after[key];
          dirty=true;
        }
      }
      recover(initial.page,model.page,saved.initial.page,saved.model.page,Object.keys(initial.page));
      recover(initial,model,saved.initial,saved.model,['homeTitle','homeDesc','productText']);
    }
    form.replaceChildren(el('legend','Contenido de la página'));
    for(const [name,rows] of api.groups){
      const key=rows[0][0],box=group(name,key==='title'||key==='crumb');
      for(const [id,caption,max] of rows)field(box,model.page,id,caption,max);
      if(key==='title'){
        const snippet=el('div');snippet.className='rt-snippet';
        const title=el('strong'), desc=el('p');
        title.id='roofSnippetTitle';desc.id='roofSnippetDescription';
        snippet.append(el('small','Ejemplo de resultado de búsqueda'),el('div','megaprimeimportaciones.com'),title,desc);
        box.append(snippet);
      }
      if(key==='models'){
        const label=el('label'),flag=el('input');
        flag.type='checkbox';flag.checked=model.page.catalogPhotos;
        flag.onchange=()=>{model.page.catalogPhotos=flag.checked;changed()};
        label.append(flag,document.createTextNode(' Usar las fotos del catálogo en estas tarjetas'));
        box.append(label,el('p','El nombre, la visibilidad y el PDF se actualizan desde Productos y categorías. El teléfono se configura en WhatsApp y teléfonos.'));
      }
      if(key==='faqHeading') questions(box);
    }
    if(product(config)){
      const box=group('Ficha del catálogo · Teja española');
      box.append(el('p','Este texto se comparte con la tienda y el catálogo digital.'));
      field(box,model,'productText','Descripción del producto',3000);
    }
    const home=group('Página principal · título y descripción');
    home.append(el('p','Estos dos campos también se usan en la portada de Mega Prime.'));
    field(home,model,'homeTitle','Título de la página principal',150);
    field(home,model,'homeDesc','Descripción de la página principal',400);
    controls();showPreview();
  }
  const fetchLatest=async()=>{
    const [record]=await MP.table('content','?id=eq.1&select=config,revision');
    if(!record?.config?.seo || !Number.isInteger(record.revision)) throw Error('No se pudo leer la edición publicada.');
    return record;
  };
  function loadPreview(token) {
    const note=byId('roofPreviewNote');
    note.textContent='Cargando la vista previa…';
    return new Promise(resolve=>{
      const failed=()=>{
        if(token===ticket)note.textContent='Vista previa no disponible. Puedes editar los textos y volver a cargar la sección.';
        resolve(false);
      };
      const timer=setTimeout(failed,15000);
      frame.onload=()=>{
        clearTimeout(timer);
        const doc=frame.contentDocument;
        if(token!==ticket || !doc?.getElementById('mp-roof-page'))return failed();
        try {
          doc.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault()},true);
          fallback=api.template(doc);
          showPreview();
          note.textContent='Así se verá la página al guardar. Los enlaces están desactivados en esta vista.';
          resolve(true);
        } catch { failed() }
      };
      frame.src='tejas-y-cubiertas-ecuador.html?v=editor-1';
    });
  }
  async function open(reload=false){
    if(!allowed() || busy)return;
    tab.hidden=false;
    // Volver al editor no debe reiniciar los desplegables ni perder el campo abierto.
    if(!reload&&(dirty||(model&&loadedRevision===revision)))return;
    const token=++ticket;
    busy=true;controls();message('Cargando la versión publicada…');
    try{
      const previewReady=frame.contentDocument?.getElementById('mp-roof-page') && fallback
        ? Promise.resolve(true) : loadPreview(token);
      const row=await fetchLatest();
      if(token!==ticket||!allowed())return;
      // La carga de fotos no debe retrasar los campos en redes móviles.
      if(!fallback && row.config.seo.roofingPage){
        try {fallback=api.normalize(row.config.seo.roofingPage,{},true)}catch{}
      }
      if(!fallback && !(await previewReady))throw Error('No se pudo abrir la plantilla. Vuelve a cargar la sección.');
      if(token!==ticket||!allowed())return;
      draw(row.config,reload?null:recovered);loadedRevision=row.revision;
      if(reload||(recovered&&!dirty))window.MPDrafts?.clear('seo');
      recovered=null;
      message(dirty?'Borrador de Tejas y SEO recuperado en este dispositivo.':'Tienda publicada y actualizada');
    }catch(e){if(token===ticket)message(e.message,true)}
    finally{if(token===ticket){busy=false;controls()}}
  }
  // Solo se combinan los campos modificados. Si otra sesión tocó el mismo campo,
  // se conserva el borrador para que la persona lo revise antes de reintentar.
  function prepare(latest) {
    const next=structuredClone(latest), remote=state(latest);
    const clean=api.normalize(model.page,fallback,true);
    const roof={...remote.page};
    const inDraft=state(draft), published=state(current);
    const collision=()=>{throw Error('Otro borrador o publicación cambió el mismo campo. Copia tu texto y revisa la versión publicada antes de continuar.')};
    for(const key of Object.keys(clean)){
      if(equal(clean[key],initial.page[key]))continue;
      if(!equal(remote.page[key],initial.page[key])&&!equal(remote.page[key],clean[key]))collision();
      roof[key]=clean[key];
    }
    next.seo.roofingPage={...next.seo.roofingPage,...api.normalize(roof,fallback,true)};
    for(const [key,attr] of [['homeTitle','title'],['homeDesc','description'],['productText','description']]){
      if(initial[key]===model[key])continue;
      const value=model[key].trim();
      if(!value)throw Error('Completa la descripción o el título que estás modificando.');
      if((initial[key]!==remote[key]&&value!==remote[key]) ||
         (inDraft[key]!==published[key]&&inDraft[key]!==value))collision();
      const target=key==='productText'?product(next):next.seo;
      if(!target)collision();
      target[attr]=value;
    }
    return next;
  }
  async function save(){
    if(!allowed()||busy||!dirty)return;
    const invalid=[...form.querySelectorAll('[required]')].find(n=>!n.value.trim()||n.value.length>n.maxLength);
    if(invalid){
      invalid.closest('details').open=true;invalid.focus();
      message('Completa el campo seleccionado antes de publicar.',true);return;
    }
    const token=ticket;
    busy=true;controls();message('Guardando…');
    try{
      const record=await fetchLatest();
      if(token!==ticket||!allowed())return;
      const payload=prepare(record.config), previous=current;
      if(!equal(payload,record.config)){
        if(record.revision===revision){
          await publishConfig(payload,'Tejas españolas y SEO',record.revision);
          if(token!==ticket||!allowed())return;
          const copy=mergePublishedDraft(previous,draft,payload);
          copy.seo.roofingPage=structuredClone(payload.seo.roofingPage);
          if(model.productText!==initial.productText && product(copy))
            product(copy).description=product(payload).description;
          draft=copy;
          fields();preview();
        }else{
          // El panel podría tener un borrador general antiguo. No se le otorga
          // la revisión nueva, para que no sobrescriba datos de otra sesión.
          const saved=await MP.request('/rest/v1/rpc/publish_content',{method:'POST',body:{
            payload,expected_revision:record.revision,description:'Tejas españolas y SEO'
          }});
          if(token!==ticket||!allowed())return;
          if(!Number.isInteger(saved))throw Error('Falta la confirmación del servidor. Revisa la versión publicada.');
          try{localStorage.setItem('mp_catalog_published',JSON.stringify({revision:saved,time:Date.now()}))}catch{}
        }
      }
      window.MPDrafts?.clear('seo');
      draw(payload);loadedRevision=equal(payload,current)?revision:null;message('Tienda publicada y actualizada');
    }catch(e){
      if(token!==ticket)return;
      message(/CONFLICT/i.test(e.message)?'Se publicó otra versión. Tu texto sigue aquí. Revisa los cambios y vuelve a guardar.':e.message,true);
    }finally{if(token===ticket){busy=false;controls()}}
  }
  const scroll=n=>n.scrollIntoView({behavior:'smooth',block:'start'});
  submit.onclick=save;
  reset.onclick=()=>{if(!dirty||confirm('¿Descartar los cambios de esta sección y cargar lo publicado?'))open(true)};
  byId('roofPreviewButton').onclick=()=>scroll(byId('roofPreview'));
  byId('roofBack').onclick=()=>scroll(tab);
  button.addEventListener('click',()=>{if(!allowed()){tab.hidden=true;return}open();scroll(tab)});
  const close=()=>{
    ++ticket;button.hidden=true;tab.hidden=true;form.replaceChildren();
    initial=model=source=recovered=null;loadedRevision=null;busy=dirty=started=false;status.textContent='';
    frame.removeAttribute('src');fallback=null;
  };
  window.addEventListener('mp:session-locked',close);
  window.addEventListener('mp:permissions',()=>{
    if(!allowed()){close();return}
    button.hidden=false;
    if(started)return;
    started=true;
    if(new URLSearchParams(location.search).get('seccion')==='tejas')
      setTimeout(()=>{if(!window.MP_adminNavigated&&allowed())button.click()},0);
  });
  window.addEventListener('beforeunload',event=>{
    if(dirty&&MP.session&&allowed()&&(busy||!window.MPDrafts?.safe('seo'))){event.preventDefault();event.returnValue=''}
  });
})();
