// Las fichas se leen de la publicación que usa la tienda. Solo se descarga el PDF elegido.
(() => {
 'use strict';
 const create=(tag,cls,text)=>{
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
 };
 function button(cls,text,action){
  const node=create('button',cls,text);
  node.type='button';
  node.onclick=action;
  return node;
 }
 const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 function allowedUrl(raw,section=false){
  try{
   const url=new URL(raw);
   if(url.protocol!=='https:'||url.username||url.password)return null;
   if(section&&/\.pdf$/i.test(url.pathname))return url;
   if(url.origin!==new URL(window.MP_CONFIG.url).origin)return null;
   return /^\/storage\/v1\/object\/public\/product-documents\/products\/\d+(?:-model-[a-z0-9_-]+)?\.pdf$/i.test(url.pathname)?url:null;
  }catch{return null}
 }
 function documents(config){
  const byPath=new Map();
  function add(sheet,name,category,variant='',section=false,thickness=null){
   const url=allowedUrl(sheet?.url,section);
   if(!url)return;
   const key=url.origin+url.pathname;
   if(!byPath.has(key)){
    // En el panel, reemplazar una ficha conserva su ruta.
    if(sheet.updatedAt&&url.origin===new URL(window.MP_CONFIG.url).origin)url.searchParams.set('v',sheet.updatedAt);
    byPath.set(key,{name,category,url:url.href,filename:sheet.name,thickness,variants:new Set(),products:new Set()});
   }
   const entry=byPath.get(key);
   if(section&&entry.products.size)return;
   entry.products.add(name);
   if(variant&&normalize(String(variant))!=='presentacion por confirmar')entry.variants.add(variant);
  }
  const catalogVisible=config.visibility?.sections?.catalogo!==false&&
   !config.sections?.some(s=>s.key==='catalogo'&&s.visible===false)&&window.MPI_MODULES_ACTIVE?.catalog!==false;
  const visible=new Set((config.categories||[]).filter(c=>c.visible!==false).map(c=>c.name));
  if(catalogVisible)for(const p of config.products||[]){
   if(!p||p.published===false||p.mergedInto||!visible.has(p.category))continue;
   const family=config.catalogFamilies?.find(f=>f.category===p.category&&f.key===p.subcategory&&f.visible!==false);
   const common=allowedUrl(p.technicalSheet?.url)?p.technicalSheet:family?.technicalSheet;
   const models=(p.presets||[]).filter(v=>v&&v.published!==false&&v.visible!==false);
   const soleModel=models.length===1?models[0]:null;
   add(common,p.name,p.category,soleModel?.label,false,soleModel?.thickness);
   for(const model of models){
    add(model.technicalSheet,p.name,p.category,model.label||model.model||model.format);
   }
  }
  if(config.supplier?.visible!==false){
   add({url:config.supplier?.technicalUrl},config.supplier?.title||'Respaldo técnico','Documento general','',true);
  }
  return [...byPath.values()].map(entry=>{
   const names=[...entry.products].join(' · ');
   const caption=/^MPI_Ficha_T[eé]cnica_(.+)\.pdf$/i.exec(entry.filename||'');
   const variant=[...entry.variants].join(' · ')||
    (caption?caption[1].replace(/_/g,' ').replace(/(\d)mm\b/gi,'$1 mm'):'');
   return {...entry,name:names,variant,search:normalize([names,variant,entry.filename,entry.category].join(' '))};
  });
 }

 async function pdfEngine(){
  if(window.pdfjsLib?.getDocument)return window.pdfjsLib;
  const engine=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/pdf.mjs');
  engine.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/pdf.worker.mjs';
  return engine;
 }

 // Una página por vez, también en Android y en navegadores sin visor PDF nativo.
 function reader(host,item,back){
  const viewer=create('section','mp-tech-viewer');
  const bar=create('div','mp-tech-row');
  const goBack=button('mp-tech-back','← Volver a las fichas',back);
  const download=create('a','mp-tech-save','Descargar PDF');
  download.hidden=true;
  bar.append(goBack,download);
  const title=create('h3','',item.name);
  const controls=create('div','mp-tech-controls');
  controls.hidden=true;
  const counter=create('span','mp-tech-page');
  counter.setAttribute('aria-live','polite');
  const prev=button('mp-tech-prev','‹',()=>change(-1));
  const next=button('mp-tech-next','›',()=>change(1));
  const minus=button('mp-tech-minus','−',()=>zoomBy(-.25));
  const plus=button('mp-tech-plus','+',()=>zoomBy(.25));
  const scale=create('span','mp-tech-scale','100 %');
  for(const [node,label] of [[prev,'Página anterior'],[next,'Página siguiente'],[minus,'Reducir'],[plus,'Ampliar']]){
   node.setAttribute('aria-label',label);
   node.title=label;
  }
  controls.append(prev,counter,next,minus,scale,plus);
  const paper=create('div','mp-tech-paper');
  paper.tabIndex=0;
  paper.setAttribute('aria-label','Ficha técnica de '+item.name);
  const message=create('p','mp-tech-message','Cargando ficha…');
  message.setAttribute('role','status');
  paper.append(message);
  viewer.append(bar,title);
  if(item.variant)viewer.append(create('div','mp-tech-model',item.variant));
  viewer.append(controls,paper);
  host.replaceChildren(viewer);
  goBack.focus({preventScroll:true});
  const controller=new AbortController();
  let pdf,job,painting,resource,number=1,zoom=1,generation=0,resizeTimer,closed=false;
  function change(delta){
   if(!pdf||number+delta<1||number+delta>pdf.numPages)return;
   number+=delta;
   draw();
  }
  function zoomBy(delta){
   zoom=Math.max(1,Math.min(3,zoom+delta));
   draw();
  }
  function fallback(){
   if(closed)return;
   controls.hidden=true;
   if(resource&&navigator.pdfViewerEnabled){
    const frame=create('iframe','mp-tech-native');
    frame.title='Ficha técnica de '+item.name;
    frame.src=resource;
    paper.replaceChildren(frame);
   }else{
    message.textContent=resource?'La vista previa no está disponible. Puedes descargar el PDF.':
     'No se pudo cargar la ficha. Vuelve a intentarlo desde el listado.';
    paper.replaceChildren(message);
   }
  }
  async function draw(){
   const token=++generation;
   painting?.cancel?.();
   prev.disabled=number===1;
   next.disabled=number===pdf.numPages;
   minus.disabled=zoom<=1;
   plus.disabled=zoom>=3;
   counter.textContent=number+' / '+pdf.numPages;
   scale.textContent=Math.round(zoom*100)+' %';
   try{
    const page=await pdf.getPage(number);
    if(closed||token!==generation)return;
    const natural=page.getViewport({scale:1});
    const width=Math.max(paper.clientWidth-4,1)*zoom;
    const density=Math.min(window.devicePixelRatio||1,2,Math.sqrt(6000000/(width*width*natural.height/natural.width)));
    const viewport=page.getViewport({scale:width*density/natural.width});
    const canvas=create('canvas');
    canvas.width=Math.ceil(viewport.width);
    canvas.height=Math.ceil(viewport.height);
    canvas.style.width=width+'px';
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',item.name+' · Página '+number+' de '+pdf.numPages);
    painting=page.render({canvasContext:canvas.getContext('2d'),viewport});
    await painting.promise;
    if(closed||token!==generation)return;
    paper.replaceChildren(canvas);
    paper.scrollTop=paper.scrollLeft=0;
   }catch(error){if(!closed&&token===generation)fallback()}
  }
  function resize(){
   clearTimeout(resizeTimer);
   if(pdf&&!controls.hidden)resizeTimer=setTimeout(draw,160);
  }
  window.addEventListener('resize',resize);
  (async()=>{
   const timer=setTimeout(()=>controller.abort(),30000);
   try{
    const response=await fetch(item.url,{signal:controller.signal,credentials:'omit'});
    if(!response.ok)throw Error('PDF no disponible');
    const bytes=new Uint8Array(await response.arrayBuffer());
    if(closed)return;
    if(!new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-'))throw Error('Archivo inválido');
    resource=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
    download.href=resource;
    download.download=(item.filename||item.name+'.pdf').replace(/[/\\:*?"<>|]/g,'-');
    download.hidden=false;
    const engine=await pdfEngine();
    if(closed)return;
    job=engine.getDocument({data:bytes,isEvalSupported:false});
    pdf=await job.promise;
    if(closed)return;
    controls.hidden=false;
    await draw();
   }catch(error){fallback()}finally{clearTimeout(timer)}
  })();
  return ()=>{
   closed=true;
   controller.abort();
   clearTimeout(resizeTimer);
   window.removeEventListener('resize',resize);
   painting?.cancel?.();
   job?.destroy?.();
   if(resource)URL.revokeObjectURL(resource);
  };
 }

 function mount(host,initial){
  let config=initial,query='',selected='',cleanup,closed=false,pages=1;
  let redraw,columns;
  const columnCount=()=>parseInt(getComputedStyle(host).getPropertyValue('--mp-tech-columns'),10)||1;
  const standalone=host.id==='mp-tech-directory';
  function show(item){
   const offset=host.scrollTop,scrollY=window.scrollY;
   selected=item.url;
   host.classList.add('mp-tech-reading');
   cleanup=reader(host,item,()=>{
    list(item.url);
    host.scrollTop=offset;
    if(standalone)window.scrollTo(0,scrollY);
    const active=host.querySelector('[data-return-to]');
    if(active){
     active.focus({preventScroll:true});
     active.scrollIntoView({block:'nearest',behavior:'instant'});
    }
   });
   host.scrollTop=0;
   if(standalone)host.scrollIntoView({block:'start',behavior:'instant'});
  }
  function cardDetail({variant,name,thickness}){
   if(!variant||variant===name)return '';
   // Evitar repetir el nombre cuando la única diferencia es el espesor.
   const measure=variant.match(/^(.*)\s+(\d+(?:[,.]\d+)?)\s*mm$/i);
   const words=value=>normalize(value).split(/[^a-z0-9]+/).filter(Boolean).sort().join(' ');
   if(measure&&Number(measure[2].replace(',','.'))===Number(thickness)&&words(measure[1])===words(name))return 'Espesor de '+measure[2]+' mm';
   return variant;
  }
  function card(item){
   const row=button('mp-tech-item','',()=>show(item));
   const top=create('span','mp-tech-meta');
   const tag=create('span','mp-tech-badge','PDF');
   tag.setAttribute('aria-hidden','true');
   top.append(create('small','mp-tech-group',item.category),tag);
   const text=create('span','mp-tech-copy');
   text.append(create('strong','',item.name));
   const detail=cardDetail(item);
   if(detail)text.append(create('span','mp-tech-model',detail));
   const action=create('span','mp-tech-open','Ver ficha');
   row.append(top,text,action);
   return row;
  }
  function list(returnTo=''){
   cleanup?.();
   cleanup=null;
   selected='';
   const entries=documents(config);
   host.classList.remove('mp-tech-reading');
   host.parentElement.classList.toggle('mp-tech-many',entries.length>2);
   const content=create('div','mp-tech-list');
   const count=create('span','mp-tech-count');
   count.setAttribute('role','status');
   const more=button('mp-tech-more','Ver más fichas',()=>{
    const first=content.childElementCount;
    pages++;
    redraw();
    content.children[first]?.focus();
   });
   let search;
   if(entries.length>=5){
    const bar=create('div','mp-tech-tools');
    const field=create('div','mp-tech-field');
    search=create('input','mp-tech-search');
    search.type='search';
    search.setAttribute('aria-label','Buscar por producto, categoría o modelo');
    search.value=query;
    search.oninput=()=>{
     query=search.value;
     pages=1;
     redraw();
     host.scrollTop=0;
    };
    field.append(search);
    bar.append(field,count);
    host.replaceChildren(bar,content,more);
   }else{
    query='';
    const intro=create('p','mp-tech-intro',entries.length?
     'Elige una ficha para consultar sus especificaciones y medidas.':
     'Por el momento no hay fichas técnicas publicadas.');
    host.replaceChildren(intro,content,more);
   }
   // Usar las mismas columnas que marca el diseño para mostrar tres filas por bloque.
   redraw=(restore='')=>{
    columns=columnCount();
    if(search)search.placeholder=columns===1?'Producto, categoría o modelo':search.getAttribute('aria-label');
    const perPage=columns*3;
    const keyword=normalize(query);
    const matches=entries.filter(item=>item.search.includes(keyword));
    const index=restore?matches.findIndex(item=>item.url===restore):-1;
    if(index>=0)pages=Math.max(pages,Math.floor(index/perPage)+1);
    const rows=matches.slice(0,pages*perPage).map(card);
    if(index>=0)rows[index].dataset.returnTo='true';
    content.style.setProperty('--mp-tech-visible',Math.min(columns,rows.length||1));
    content.replaceChildren(...rows);
    more.hidden=rows.length===matches.length;
    count.textContent=matches.length===1?'1 ficha':('Mostrando '+rows.length+' de '+matches.length+' fichas');
    if(!rows.length&&entries.length)content.append(create('p','mp-tech-message','No hay fichas que coincidan con tu búsqueda.'));
   };
   redraw(returnTo);
  }
  function resize(){
   if(selected||!redraw||columns===columnCount())return;
   const focused=host.querySelector('.mp-tech-item:focus');
   const index=focused?[...focused.parentElement.children].indexOf(focused):-1;
   if(index>=0)pages=Math.max(pages,Math.floor(index/(columnCount()*3))+1);
   redraw();
   if(index>=0)host.querySelectorAll('.mp-tech-item')[index]?.focus();
  }
  function sync(){
   if(!window.MPI_CMS_ACTIVE||closed)return;
   config=window.MPI_CMS_ACTIVE;
   if(selected&&documents(config).some(item=>item.url===selected))return;
   list();
  }
  async function load(){
   host.replaceChildren(create('p','mp-tech-message','Consultando las fichas publicadas…'));
   try{
    config=config||(await MP.publicContent()).config;
    if(!closed)list();
   }catch{
    if(!closed)host.replaceChildren(create('p','mp-tech-message','No se pudo consultar el catálogo.'),button('mp-tech-back','Volver a intentar',load));
   }
  }
  window.addEventListener('resize',resize);
  window.addEventListener('mpi:cms-updated',sync);
  load();
  return ()=>{
   closed=true;
   cleanup?.();
   window.removeEventListener('resize',resize);
   window.removeEventListener('mpi:cms-updated',sync);
  };
 }
 function open(supplier){
  const dialog=create('dialog','mp-material-dialog mp-tech-dialog');
  dialog.setAttribute('aria-labelledby','mp-tech-title');
  const top=create('div','mp-tech-top');
  const title=create('h2','',supplier.title||'Materiales y respaldo técnico');
  title.id='mp-tech-title';
  const close=button('mp-material-close','Cerrar',()=>dialog.close());
  top.append(title,close);
  const host=create('div','mp-tech-host');
  dialog.append(top,host);
  document.body.append(dialog);
  dialog.showModal();
  const unmount=mount(host,window.MPI_CMS_ACTIVE);
  dialog.addEventListener('close',()=>{unmount();dialog.remove()},{once:true});
 }
 window.MPTechnicalLibrary={open,documents};
 const standalone=document.getElementById('mp-tech-directory');
 if(standalone)mount(standalone);
})();
