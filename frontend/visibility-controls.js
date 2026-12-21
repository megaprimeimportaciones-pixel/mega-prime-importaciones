(()=>{
 const enabled=(c,key)=>c?.visibility?.[key]!==false;
 const navAllowed=(n,c)=>n.visible!==false&&!(n.action==='calculator'&&c.visibility?.sections?.calculadora===false)&&!(n.action==='cart'&&!enabled(c,'cart'))&&!(n.action==='digital-catalog'&&!enabled(c,'digitalCatalog'))&&!(n.action==='section'&&c.visibility?.sections?.[n.target]===false)&&!(n.action==='category'&&Array.isArray(c.categories)&&!c.categories.some(k=>k.name===n.target&&k.visible!==false));
 window.MP_isVisible=key=>new URLSearchParams(location.search).get('tool')==='calculator'||enabled(window.MPI_CMS_ACTIVE||window.MPI_CMS_DEFAULTS,key);
 window.MP_visibility={enabled,navAllowed};
 // Registro central de módulos: solo expone al sitio público los módulos habilitados.
 // Si la consulta falla, se conserva el comportamiento actual y no se oculta nada.
 const moduleStyle=document.createElement('style');moduleStyle.textContent='[data-mp-module-hidden="true"]{display:none!important}';document.head.append(moduleStyle);
 let moduleRefreshBusy=false,moduleRegistryCache=null,moduleRegistryCacheAt=0;
 const MODULE_REGISTRY_TTL=5*60*1000;
 const moduleMap={
  brand_content:['.mpi-header-brand','.mpi-footer-brand','.mpi-header-name','.mpi-header-tagline','[data-mpi-module="brand_content"]'],
  catalog:['#catalogo','#categories','#heroFeature','#heroProductImage','#heroProductName','#heroCategory','#subcategories','#products','#filters','[data-mpi-module="catalog"]'],
  quotes_sales:['#cartModal','.mpi93-cart-button','.cartnav','.detail-action','[data-mpi-module="quotes_sales"]'],
  calculators:['#calculadora','#calcModal','.mpi-calculator-nav','[data-mpi-module="calculators"]'],
  communication:['#videos','#mp-home-stories','[data-mpi-module="communication"]','#mp-assistant-dock','#mp-chat','#mp-chat-toggle','.mp-assistant-dock'],
  custom_sections:['[data-mpi-module="custom_sections"]','[data-mpi-custom-block]','.mpi-custom-block']
 };
 function applyModuleVisibility(root=document){
  if(!moduleRegistryCache)return;
  const active=moduleRegistryCache;
  for(const [key,selectors] of Object.entries(moduleMap)){
   const disabled=!active.has(key);
   for(const selector of selectors){
    let nodes=[];
    try{
     if(root.nodeType===1&&root.matches(selector))nodes.push(root);
     if(root.querySelectorAll)nodes.push(...root.querySelectorAll(selector));
    }catch{}
    nodes.forEach(node=>{
     if(disabled)node.setAttribute('data-mp-module-hidden','true');
     else node.removeAttribute('data-mp-module-hidden');
    });
   }
  }
  // Mantiene también los enlaces del menú alineados con el estado del módulo.
  const moduleForAction={calculator:'calculators',cart:'quotes_sales',category:'catalog'};
  for(const anchor of document.querySelectorAll('.nav .wrap a,#mpiNavMoreMenu a')){
   const item=(window.MPI_CMS_ACTIVE?.header?.nav||window.MPI_CMS_DEFAULTS?.header?.nav||[]).find(n=>n.label===anchor.textContent.trim());
   const key=item&&moduleForAction[item.action];
   if(key&&!active.has(key))anchor.setAttribute('data-mp-module-hidden','true');
   else if(key)anchor.removeAttribute('data-mp-module-hidden');
  }
  document.querySelectorAll('[data-mp-module-hidden]').forEach(node=>{
   const key=Object.keys(moduleMap).find(k=>moduleMap[k].some(selector=>{try{return node.matches(selector)}catch{return false}}));
   if(key&&active.has(key))node.removeAttribute('data-mp-module-hidden');
  });
 }
 async function refreshModuleRegistry(force=false){
  if(moduleRefreshBusy||!window.MP?.publicTable)return;
  if(!force&&moduleRegistryCache&&Date.now()-moduleRegistryCacheAt<MODULE_REGISTRY_TTL){applyModuleVisibility();return}
  moduleRefreshBusy=true;
  try{
   const rows=await MP.publicTable('module_registry','?select=module_key&enabled=eq.true');
   if(!Array.isArray(rows))return;
   moduleRegistryCache=new Set(rows.map(row=>row.module_key));
   moduleRegistryCacheAt=Date.now();
   window.MPI_MODULES_ACTIVE=Object.fromEntries(Object.keys(moduleMap).map(key=>[key,moduleRegistryCache.has(key)]));
   applyModuleVisibility();
   window.dispatchEvent(new CustomEvent('mpi:modules-updated',{detail:{active:[...moduleRegistryCache]}}));
  }catch(error){console.warn('No se pudo sincronizar el registro público de módulos; se conserva la configuración existente.',error)}
  finally{moduleRefreshBusy=false}
 }

 function apply(){const c=window.MPI_CMS_ACTIVE||window.MPI_CMS_DEFAULTS;if(!c||new URLSearchParams(location.search).get('tool')==='calculator')return;document.querySelectorAll('[data-mp-hidden]').forEach(e=>e.removeAttribute('data-mp-hidden'));
  const hide=selector=>document.querySelectorAll(selector).forEach(e=>e.setAttribute('data-mp-hidden','true'));
  if(!enabled(c,'search'))hide('.search');
  if(!enabled(c,'cart')){hide('[onclick*="openCart"],[onclick*="sendQuote"],[onclick*="addToCart"],.cartnav,.detail-action');if(document.getElementById('cartModal')?.classList.contains('open'))window.closeModal?.('cartModal')}
  if(!enabled(c,'digitalCatalog')){hide('.mpi-digital-nav,[href="#catalogo-digital"]');window.closeDigitalCatalog?.()}
  if(!enabled(c,'chatbot')||c.chatbot?.visible===false)hide('#mp-assistant-dock,#mp-chat,#mp-chat-toggle,.mp-assistant-dock');
  for(const [id,on]of Object.entries(c.visibility?.sections||{}))if(on===false)hide('#'+id);
  const nav=document.querySelector('.nav .wrap');if(nav){const allowed=(c.header?.nav||[]).filter(n=>navAllowed(n,c));for(const a of document.querySelectorAll('.nav .wrap a,#mpiNavMoreMenu a')){const text=a.textContent.trim();const source=(c.header?.nav||[]).find(n=>n.label===text);if(source&&!navAllowed(source,c))a.setAttribute('data-mp-hidden','true');const id=a.getAttribute('href')?.replace(/^#/,'');if(id&&c.visibility?.sections?.[id]===false)a.setAttribute('data-mp-hidden','true')}}
  if(c.visibility?.sections?.mision===false&&c.visibility?.sections?.vision===false)hide('#mision-vision');
 }
 if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',apply);else apply();window.addEventListener('mpi:cms-updated',apply);window.addEventListener('mpi:products-updated',apply);
 // La página principal ya actualiza e invalida su publicación. El panel y sus
 // vistas previas solo deben recibir las reglas del registro de módulos.
 window.addEventListener('storage',event=>{if(event.key==='mp_modules_published')refreshModuleRegistry(true)});
 window.addEventListener('focus',()=>refreshModuleRegistry());
 window.addEventListener('mpi:cms-updated',()=>refreshModuleRegistry());
 window.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshModuleRegistry()});
 if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',()=>refreshModuleRegistry(),{once:true});else refreshModuleRegistry();
 setInterval(()=>{if(!document.hidden)refreshModuleRegistry()},300000);
 // Los elementos dinámicos heredan la última configuración de módulos en memoria.
 // El observador ya no consulta Supabase: solo aplica localmente el estado almacenado.
 if('MutationObserver' in window&&document.body){
  let moduleFrame=0,addedRoots=[];
  const moduleObserver=new MutationObserver(records=>{
   for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1)addedRoots.push(node);
   if(!addedRoots.length||moduleFrame)return;
   moduleFrame=requestAnimationFrame(()=>{
    moduleFrame=0;
    const roots=addedRoots;addedRoots=[];
    roots.forEach(root=>applyModuleVisibility(root));
   });
  });
  moduleObserver.observe(document.body,{childList:true,subtree:true});
  window.addEventListener('pagehide',()=>moduleObserver.disconnect(),{once:true});
 }

 if(!document.getElementById('contentTab'))return;
 const box=document.createElement('details');box.open=false;box.dataset.permission='manage_visibility';box.hidden=!window.MP_can?.('manage_visibility');box.style.cssText='margin:14px 0;padding:14px;border:1px solid #e8b94e;border-radius:10px';const summary=document.createElement('summary');summary.textContent='👁 Visibilidad del contenido público';const content=document.createElement('div');box.append(summary,content);const visibilityTab=document.createElement('section');visibilityTab.id='publicVisibilityTab';visibilityTab.className='tab';visibilityTab.hidden=true;const visibilityTitle=document.createElement('h1');visibilityTitle.textContent='Activar / desactivar apartados públicos';const visibilityHelp=document.createElement('p');visibilityHelp.textContent='Solo el administrador puede decidir qué apartados ven los clientes. Activa o desactiva cada opción y después guarda la visibilidad.';visibilityTab.append(visibilityTitle,visibilityHelp,box);document.getElementById('workspace').append(visibilityTab);
 const pending=new Map();let grid,rendered,session=0;
 window.MP_pendingContent?.add(()=>pending.size>0);
 const canEdit=()=>!!window.MP_can?.('manage_visibility');
 // El borrador general conserva los valores y el de visibilidad indica
 // qué opciones debe publicar su botón, incluso tras reordenar la lista.
 function validPath(path){
  if(!Array.isArray(path)||path.some(k=>['__proto__','constructor','prototype'].includes(k)))return false;
  const [root,key,index,last]=path;
  if(root==='visibility'){
   if(path.length===2)return ['search','cart','digitalCatalog','chatbot'].includes(key);
   return path.length===3&&key==='sections'&&typeof index==='string'&&
    (sections.some(([id])=>id===index)||draft.header?.nav?.some(n=>n.action==='section'&&n.target===index));
  }
  if(root==='chatbot')return path.length===2&&key==='visible';
  if(root==='categories')return path.length===3&&Number.isSafeInteger(key)&&key>=0&&index==='visible';
  return root==='header'&&path.length===4&&key==='nav'&&Number.isSafeInteger(index)&&index>=0&&last==='visible';
 }
 function identity(config,path){
  if(path[0]==='categories')return config.categories?.[path[1]]?.name;
  if(path[0]==='header'){
   const row=config.header?.nav?.[path[2]];
   if(row)return JSON.stringify([row.action,row.target]);
  }
 }
 function pathFor(config,item){
  const path=[...item.path];
  if(item.target===undefined||identity(config,path)===item.target)return path;
  const index=path[0]==='categories'?1:2;
  const list=index===1?config.categories:config.header?.nav;
  if(!Array.isArray(list))return null;
  for(let i=0;i<list.length;i++){
   path[index]=i;
   if(identity(config,path)===item.target)return path;
  }
  return null;
 }
 const read=(config,path)=>path?.reduce((node,k)=>node?.[k],config);
 function pendingChanges(changes){
  pending.clear();
  for(const item of changes){
   if(!validPath(item?.path)||typeof item.value!=='boolean')continue;
   const path=pathFor(draft,item);
   if(!path||read(draft,path)!==item.value)continue;
   const change={path,value:item.value,target:identity(draft,path)};
   if(read(current,pathFor(current,change))!==item.value)pending.set(JSON.stringify(path),change);
  }
 }
 function rememberVisibility(){
  if(!window.MPDrafts)return;
  pendingChanges([...pending.values()]);
  if(pending.size)MPDrafts.save('visibility',{changes:[...pending.values()]});
  else MPDrafts.clear('visibility');
 }
 window.MPDrafts?.register('visibility',{allowed:canEdit,restore({changes}){
  pendingChanges(changes);
  if(!pending.size)MPDrafts.clear('visibility');
  if(box.open)render();
 },discard(){pending.clear();rendered=undefined;localStatus.textContent=''}});
 window.addEventListener('mp:draft-changed',()=>{if(canEdit()&&pending.size)rememberVisibility()});
 const localStatus=document.createElement('p');localStatus.setAttribute('role','status');localStatus.setAttribute('aria-live','polite');localStatus.style.whiteSpace='pre-wrap';visibilityTab.append(localStatus);const put=(root,path,value)=>{let node=root;for(const key of path.slice(0,-1)){if(!node[key]||typeof node[key]!=='object')node[key]={};node=node[key]}node[path[path.length-1]]=value};const change=(path,value)=>{put(draft,path,value);pending.set(JSON.stringify(path),{path,value,target:identity(draft,path)});localStatus.textContent='Cambio preparado. Pulsa Guardar visibilidad y publicar.'};const sections=[['inicio','Inicio'],['categorias','Explorar categorías'],['catalogo','Catálogo de productos'],['calculadora','Calculadora pública'],['experiencia','Experiencia'],['distribuidores','Distribuidores'],['resenas','Opiniones'],['empresa','Empresa'],['mision','Misión'],['vision','Visión'],['contacto','Contacto'],['ubicacion','Mapa'],['videos','Videos permanentes'],['novedades','Novedades y estados'],['mp-home-stories','Círculo de estados']];
 function checkbox(label,checked,change){const l=document.createElement('label'),input=document.createElement('input'),text=document.createElement('span'),toggle=document.createElement('button');l.className='mp-visibility-switch';input.type='checkbox';input.checked=checked;text.className='mp-visibility-label';text.textContent=label;toggle.type='button';const sync=()=>{toggle.textContent=input.checked?'Activo · Desactivar':'Oculto · Activar';toggle.setAttribute('aria-pressed',String(input.checked));toggle.className=input.checked?'mp-switch-on':'mp-switch-off'};input.onchange=()=>{
  if(!canEdit())return;
  const index=[...grid.querySelectorAll('label')].indexOf(l);
  const active=document.activeElement;
  sync();change(input.checked);remember();render();
  // Las opciones vinculadas cambian de forma simultánea sin perder el foco.
  if(active===input||active===toggle)grid.querySelectorAll('label')[index]?.querySelector(active===input?'input':'button')?.focus({preventScroll:true});
 };toggle.onclick=()=>{input.checked=!input.checked;input.onchange()};sync();l.append(input,text,toggle);grid.append(l)}
 function render(){
  if(!canEdit())return;
  draft.visibility||={};draft.visibility.sections||={};
  // Abrir el mismo apartado y el evento toggle no deben reconstruirlo dos veces.
  const signature=JSON.stringify([draft.visibility,draft.chatbot?.visible,
   draft.categories?.map(c=>[c.name,c.visible]),draft.header?.nav]);
  if(rendered===signature)return;
  rendered=signature;content.replaceChildren();const help=document.createElement('p');help.className='mp-visibility-help';help.textContent='Estos controles determinan lo que ve el público, no los permisos de los editores. Activado: visible para los visitantes. Desactivado: oculto. Guarda y publica para aplicar los cambios.';grid=document.createElement('div');grid.className='mp-visibility-grid';content.append(help,grid);
  for(const [key,label]of [['search','Buscador del encabezado'],['cart','Carrito y cotización'],['digitalCatalog','Catálogo digital'],['chatbot','Chatbot animado']])checkbox(label,key==='chatbot'?enabled(draft,key)&&draft.chatbot?.visible!==false:enabled(draft,key),v=>{change(['visibility',key],v);if(key==='chatbot')change(['chatbot','visible'],v)});
  for(const [id,label]of sections)checkbox(label,draft.visibility.sections[id]!==false,v=>{change(['visibility','sections',id],v);for(const [i,item]of (draft.header?.nav||[]).entries())if(item.action==='section'&&item.target===id)change(['header','nav',i,'visible'],v)});
  const h=document.createElement('h3');h.className='mp-visibility-heading';h.textContent='Categorías';grid.append(h);for(const [i,category]of (draft.categories||[]).entries())checkbox(category.name,category.visible!==false,v=>{change(['categories',i,'visible'],v);for(const [j,item]of (draft.header?.nav||[]).entries())if(item.action==='category'&&item.target===category.name)change(['header','nav',j,'visible'],v)});
  const menu=document.createElement('h3');menu.className='mp-visibility-heading';menu.textContent='Enlaces del menú';grid.append(menu);for(const [i,item]of (draft.header?.nav||[]).entries()){checkbox(item.label,navAllowed(item,draft),v=>{change(['header','nav',i,'visible'],v);if(item.action==='category'){const j=(draft.categories||[]).findIndex(c=>c.name===item.target);if(j>=0)change(['categories',j,'visible'],v)}if(item.action==='section')change(['visibility','sections',item.target],v)})}
 }
 const entry=button('👁 Activar / desactivar apartados',()=>{if(!window.MP_can?.('manage_visibility')){say('Solo el administrador puede cambiar la visibilidad pública.');return}if(!visibilityTab.hidden&&box.open)return;document.querySelectorAll('#workspace .tab').forEach(t=>t.hidden=t!==visibilityTab);box.open=true;render();box.scrollIntoView({behavior:'smooth',block:'center'})});entry.classList.add('owner');entry.dataset.permission='manage_visibility';entry.hidden=!window.MP_can?.('manage_visibility');document.querySelector('#workspace nav').append(entry);
 box.addEventListener('toggle',()=>{if(box.open)render()});const save=document.createElement('button');save.type='button';save.textContent='Guardar visibilidad y publicar';save.onclick=async()=>{
 if(save.disabled)return;if(!window.MP_can?.('manage_visibility')){localStatus.textContent='Solo el administrador puede publicar la visibilidad.';return}
 if(!pending.size){localStatus.textContent='No hay cambios nuevos. Activa o desactiva una opción antes de guardar.';return}
 const token=session;
 const changes=[...pending.values()].map(x=>({path:[...x.path],value:x.value}));save.disabled=true;save.textContent='Guardando…';localStatus.textContent='Guardando y publicando la visibilidad…';
 try{
  const latest=(await MP.table('content','?id=eq.1'))[0];if(token!==session||!canEdit())return;if(!latest?.config)throw Error('No se encontró la versión publicada.');const payload=structuredClone(latest.config);
  for(const item of changes){const path=[...item.path];if(path[0]==='categories'){const name=draft.categories?.[path[1]]?.name;const index=(payload.categories||[]).findIndex(c=>c.name===name);if(index<0)throw Error('La categoría cambió en otra sesión. Recarga los apartados.');path[1]=index}if(path[0]==='header'&&path[1]==='nav'){const original=draft.header?.nav?.[path[2]];const index=(payload.header?.nav||[]).findIndex(n=>n.action===original?.action&&n.target===original?.target);if(index<0)throw Error('El menú cambió en otra sesión. Recarga los apartados.');path[2]=index}put(payload,path,item.value)}
  const publishedRevision=await MP.request('/rest/v1/rpc/publish_content',{method:'POST',body:{payload,expected_revision:latest.revision,description:'Visibilidad de la página'}});if(token!==session||!canEdit())return;if(!Number.isInteger(publishedRevision))throw Error('El servidor no confirmó la publicación.');
  draft=mergePublishedDraft(current,draft,payload);revision=publishedRevision;current=structuredClone(payload);for(const item of changes){const key=JSON.stringify(item.path);if(pending.get(key)?.value===item.value)pending.delete(key)}rememberVisibility();fields();preview();const indicator=document.getElementById('revision');if(indicator)indicator.textContent='Tienda publicada y actualizada';
  localStatus.textContent=pending.size?'✓ Cambios enviados publicados. Hay otras opciones nuevas pendientes de guardar.':'✓ Visibilidad guardada y publicada correctamente.';say('Visibilidad guardada y publicada correctamente.');try{localStorage.setItem('mp_visibility_published',JSON.stringify({revision,time:Date.now()}))}catch{}
 }catch(e){if(token!==session)return;localStatus.textContent='No se pudo publicar: '+e.message;say(localStatus.textContent)}finally{save.disabled=false;save.textContent='Guardar visibilidad y publicar'}
 };box.append(save);

 function closeVisibility(){
  ++session;pending.clear();rendered=undefined;
  visibilityTab.hidden=true;box.open=false;content.replaceChildren();localStatus.textContent='';
 }
 window.addEventListener('mp:permissions',()=>{if(!canEdit())closeVisibility()});
 window.addEventListener('mp:session-locked',closeVisibility);
 window.MP_applyPermissions?.();
})();
