/* Registro central de módulos Mega Prime · panel publicado */
(()=> {
 const tab=document.getElementById('modulesTab');
 if(!tab)return;
 const host=document.getElementById('moduleRegistryList');
 const status=document.getElementById('moduleRegistryStatus');
 const say=(message,error=false)=>{status.textContent=message;status.className=error?'error':'note'};
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const action=(label,fn,disabled=false)=>{const b=el('button','',label);b.type='button';b.disabled=disabled;b.addEventListener('click',async()=>{b.disabled=true;try{await fn()}catch(e){say(e.message||'No se pudo guardar el módulo.',true)}finally{b.disabled=false}});return b};
 async function patch(key,values){await MP.request('/rest/v1/module_registry?module_key=eq.'+encodeURIComponent(key),{method:'PATCH',body:values,headers:{Prefer:'return=minimal'}});try{localStorage.setItem('mp_modules_published',String(Date.now()))}catch{}}

 const adminTabs={
  brand_content:['contentTab'],
  catalog:['contentTab'],
  quotes_sales:['inquiriesTab'],
  calculators:['calculatorSettingsTab','preliquidationAccessTab','tradeAgreementsTab'],
  communication:['postsTab'],
  custom_sections:['contentTab'],
  team_access:['usersTab','contactsTab'],
  history_backups:['historyTab']
 };
 const navigation=document.querySelector('#workspace > nav');
 let loadNumber=0,lastRegistry='';
 window.MP_adminNavigated=false;
 navigation?.addEventListener('click',event=>{
  if(event.target.closest('button'))window.MP_adminNavigated=true;
 },true);
 const permissions={postsTab:'manage_posts',inquiriesTab:'manage_inbox',tradeAgreementsTab:'manage_visibility'};
 function applyAdminTabs(rows){
  const enabled=new Set(rows.filter(row=>row.enabled).map(row=>row.module_key));
  window.MP_enabledModules=enabled;
  for(const [key,tabIds] of Object.entries(adminTabs)){
   const active=enabled.has(key);
   for(const id of tabIds){
    if(id==='contentTab')continue;
    const tab=document.getElementById(id);
    const nav=document.querySelector('[data-tab="'+id+'"]');
    const allowed=active&&(!nav?.classList.contains('owner')||member?.role==='owner')
     &&(!permissions[id]||!!window.MP_can?.(permissions[id]));
    if(tab){
     tab.dataset.moduleDisabled=active?'false':'true';
     // La actualización de permisos solo puede cerrar un apartado que perdió
     // acceso. Habilitar su botón nunca debe abrirlo ni desplazar al actual.
     if(!allowed)tab.hidden=true;
    }
    if(nav)nav.hidden=!allowed;
   }
  }
  document.querySelectorAll('[data-module-key]').forEach(control=>{
   const active=enabled.has(control.dataset.moduleKey)
    &&(!control.dataset.permission||!!window.MP_can?.(control.dataset.permission));
   control.hidden=!active;
   control.disabled=!active;
   control.setAttribute('aria-disabled',active?'false':'true');
  });
  // Consultar la selección al recibir los datos, por si cambió durante la espera.
  if(!document.querySelector('#workspace .tab:not([hidden])')){
   navigation?.querySelector('button[data-tab]:not([hidden]):not(:disabled)')?.click();
  }
  window.dispatchEvent(new CustomEvent('mpi:admin-modules-updated',{detail:{enabled:[...enabled],hasNavigated:window.MP_adminNavigated}}));
 }
 async function load(){
  if(!MP.session)throw Error('Inicia sesión como propietario para administrar los módulos.');
  const request=++loadNumber,account=MP.session.user.id;
  const rows=await MP.table('module_registry','?select=module_key,title,description,category,enabled,sort_order,config,is_core&order=sort_order.asc,module_key.asc');
  if(request!==loadNumber||MP.session?.user?.id!==account)return;
  if(!rows.length){say('El registro está vacío. No se modificó ningún módulo.',true);return}
  applyAdminTabs(rows);
  const signature=JSON.stringify(rows);
  if(lastRegistry===signature)return;
  lastRegistry=signature;
  host.replaceChildren();
  rows.forEach((item,index)=>{
   const card=el('article','module-registry-card'),head=el('div','module-registry-head');
   head.append(el('h3','',item.title),el('span',item.enabled?'module-state is-on':'module-state is-off',item.enabled?'Habilitado':'Deshabilitado'));
   const desc=el('p','',item.description);
   const source=item.config?.source||'Sin fuente central asignada';
   const keys=Array.isArray(item.config?.keys)?item.config.keys.join(', '):'';
   const central=el('p','module-registry-meta','Fuente: '+source+(keys?' · Gestiona: '+keys:''));
   const meta=el('p','module-registry-meta','Clave: '+item.module_key+' · Categoría: '+item.category+' · Orden: '+item.sort_order+(item.is_core?' · Esencial':''));
   const controls=el('div','module-registry-actions');
   controls.append(action(item.enabled?'Desactivar':'Activar',async()=>{if(item.is_core)throw Error('Este módulo es esencial y no se puede desactivar.');await patch(item.module_key,{enabled:!item.enabled,updated_at:new Date().toISOString()});await load();say('Estado guardado en el registro central.')},item.is_core));
   controls.append(action('Subir',async()=>{if(index===0)return;const other=rows[index-1],a=item.sort_order,b=other.sort_order;await patch(item.module_key,{sort_order:1000000});await patch(other.module_key,{sort_order:a});await patch(item.module_key,{sort_order:b});await load();say('Orden actualizado.')},index===0));
   controls.append(action('Bajar',async()=>{if(index===rows.length-1)return;const other=rows[index+1],a=item.sort_order,b=other.sort_order;await patch(item.module_key,{sort_order:1000000});await patch(other.module_key,{sort_order:a});await patch(item.module_key,{sort_order:b});await load();say('Orden actualizado.')},index===rows.length-1));
   controls.append(action('Editar configuración',async()=>{const raw=prompt('Configuración JSON del módulo '+item.title,JSON.stringify(item.config||{},null,2));if(raw===null)return;let config;try{config=JSON.parse(raw)}catch{throw Error('El JSON no es válido. No se guardó ningún cambio.')}if(!config||Array.isArray(config)||typeof config!=='object')throw Error('La configuración debe ser un objeto JSON.');await patch(item.module_key,{config,updated_at:new Date().toISOString()});await load();say('Configuración guardada.')}));
   card.append(head,desc,central,meta,controls);host.append(card);
  });
  say(rows.length+' módulos registrados. Los estados controlan los accesos y componentes conectados.');
 }
 document.querySelector('[data-tab="modulesTab"]')?.addEventListener('click',()=>{load().catch(e=>say(e.message,true))});
 window.addEventListener('mp:permissions',()=>{if(MP.session)load().catch(e=>say(e.message,true))});
 window.MPI_renderModuleRegistry=load;
 const style=document.createElement('style');
 style.textContent='#modulesTab .module-registry-card{background:#111a20;border:1px solid #334048;border-radius:10px;padding:16px;margin:12px 0}#modulesTab .module-registry-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}#modulesTab .module-registry-head h3{margin:0;color:#f6f6f2}#modulesTab .module-state{font-size:11px;font-weight:800;padding:5px 9px;border-radius:20px}#modulesTab .module-state.is-on{color:#b8e5c5;background:#163c2b}#modulesTab .module-state.is-off{color:#f1c2bd;background:#49201f}#modulesTab .module-registry-meta{font-size:12px;color:#aab8bf}#modulesTab .module-registry-actions{display:flex;flex-wrap:wrap;gap:8px}#modulesTab .module-registry-actions button{font-size:12px;padding:8px 10px}#modulesTab button:disabled{opacity:.45;cursor:not-allowed}';
 document.head.append(style);
})();
