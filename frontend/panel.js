const $=id=>document.getElementById(id);
const requestedEntry=new URLSearchParams(location.search).get('entry');$('entry').value=requestedEntry==='editor'?'editor':'owner';
let current={},draft={},revision=0,member,postId=null;
const say=s=>$('message').textContent=s;
const run=fn=>async()=>{try{await fn()}catch(e){say(e.message)}};
function setDefaultPostExpiry(){
 const input=$('postExpiry'),preset=$('postExpiryPreset');
 if(!input||postId)return;
 if(preset)preset.value='7';
 input.value=new Date(Date.now()+7*24*60*60*1000-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
}
function applyPostExpiryPreset(){
 const preset=$('postExpiryPreset')?.value,input=$('postExpiry');
 if(!input)return;
 if(preset==='permanent'){input.value='';return}
 if(['1','3','7'].includes(preset)){
  const days=Number(preset);
  input.value=new Date(Date.now()+days*24*60*60*1000-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16);
 }
}
$('postExpiryPreset').onchange=applyPostExpiryPreset;
$('postExpiry').onchange=()=>{if($('postExpiryPreset').value!=='permanent')$('postExpiryPreset').value='custom'};
setDefaultPostExpiry();

const button=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=run(fn);return b};
function card(host,title,body){const a=document.createElement('article'),h=document.createElement('strong'),p=document.createElement('p');h.textContent=title;p.textContent=body;a.append(h,p);$(host).append(a);return a}
function download(name,data,type='application/json'){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function leaves(obj,prefix='',out=[]){for(const [k,v]of Object.entries(obj)){const path=prefix?prefix+'.'+k:k;if(v!==null&&typeof v==='object')leaves(v,path,out);else out.push(path)}return out}
function value(obj,path){return path.split('.').reduce((a,k)=>a?.[k],obj)}
function set(obj,path,v){const a=path.split('.'),last=a.pop();a.reduce((o,k)=>o[k],obj)[last]=v}
// Conservar solo los apartados que difieren de lo publicado. Las plantillas
// añaden valores predeterminados que por sí solos no son ediciones.
const editableConfig=()=>!!window.MP_can?.('edit_content');
const withDefaults=data=>window.MP_contentDefaults?.(data)??data;
let contentBase,baseSignatures;
// Una recarga repetida no implica que el editor haya revisado una publicación ajena.
const conflictingBases=new Map();
function storeContent(){
 if(!window.MPDrafts?.ready||!editableConfig())return;
 if(contentBase!==current){
  contentBase=current;
  baseSignatures=new Map(Object.entries(withDefaults(current)).map(([k,v])=>[k,configSignature(v)]));
 }
 const changes=[];
 for(const [key,v] of Object.entries(draft)){
  const base=baseSignatures.get(key);
  if(configSignature(v)===base){conflictingBases.delete(key);continue}
  changes.push({key,base:conflictingBases.has(key)?conflictingBases.get(key):base,value:v});
 }
 if(changes.length)window.MPDrafts.save('content',{revision,changes});
 else window.MPDrafts.clear('content');
}
window.MPDrafts?.register('content',{allowed:editableConfig,restore(saved){
 if(!Array.isArray(saved?.changes)||!Number.isSafeInteger(saved.revision))return;
 const next=withDefaults(structuredClone(current));
 let conflict=false,changed=false;
 for(const {key,base,value} of saved.changes){
  if(!Object.hasOwn(next,key)&&!['catalogFamilies','catalogColors'].includes(key))continue;
  if(['__proto__','constructor','prototype'].includes(key))continue;
  if((key==='visibility'||key==='sections')&&!MP_can('manage_visibility'))continue;
  if(key==='chatbot'&&!MP_can('manage_chatbot'))continue;
  const live=configSignature(next[key]);
  if(live===configSignature(value))continue;
  if(revision!==saved.revision&&live!==base){
   conflict=true;conflictingBases.set(key,base);
  }
  next[key]=value;changed=true;
 }
 if(!changed){window.MPDrafts.clear('content');return}
 restorePanelDraft({draft:next,revision:conflict?saved.revision:revision});
 if(conflict)$('revision').textContent='Otra sesión publicó cambios en el mismo apartado. Revisa tu borrador antes de publicar.';
}});
function remember(){
 storeContent();
 $('json').value=JSON.stringify(draft,null,2);
 window.dispatchEvent(new Event('mp:draft-changed'));
}
function fields(){const previous=$('field').value;$('field').replaceChildren();for(const p of leaves(draft)){const o=document.createElement('option');o.value=p;o.textContent=p;$('field').append(o)}if(value(draft,previous)!==undefined)$('field').value=previous;showField();remember()}
function showField(){const path=$('field').value;$('before').value=JSON.stringify(value(current,path))??'(nuevo)';const v=value(draft,path);$('replacement').value=typeof v==='string'?v:JSON.stringify(v)}
function preview(){
 if(!MP.session||$('workspace').hidden)return;
 remember();
 const frame=$('previewFrame');
 // No descargar la tienda ni consultar la videoteca en la pantalla de acceso.
 if(!frame.hasAttribute('src')){frame.src=frame.dataset.src;return}
 frame.contentWindow.postMessage({type:'MPI_CMS_PREVIEW',config:draft},location.origin);
}
window.addEventListener('mp:session-locked',()=>$('previewFrame').removeAttribute('src'));
// Algunos formularios mantienen su propia edición hasta pulsar Guardar.
// Vigilar los controles, sin copiar archivos, contraseñas ni datos de clientes.
window.MP_pendingContent=new Set();
const hasPendingContent=()=>[...window.MP_pendingContent].some(check=>check());
for(const type of ['input','change'])$('workspace').addEventListener(type,()=>{window.MP_adminNavigated=true},true);
function canRefreshContent(){
 return !document.activeElement?.closest('#workspace input,#workspace textarea,#workspace select,[contenteditable=true]')
  &&!hasPendingContent()&&configSignature(draft)===configSignature(withDefaults(current));
}
window.addEventListener('beforeunload',event=>{
 if(MP.session&&!$('workspace').hidden&&hasPendingContent()&&!window.MPDrafts?.safe()){
  event.preventDefault();event.returnValue='';
 }
});
async function load(keep=false,background=false){
 const account=MP.session?.user?.id,base=revision;
 const rows=await MP.table('content','?id=eq.1');
 if(!account||MP.session?.user?.id!==account)return;
 // También se puede empezar a escribir o publicar mientras se espera la red.
 if(background&&(revision!==base||!canRefreshContent()))return;
 current=rows[0]?.config||MPI_CMS_DEFAULTS;
 revision=rows[0]?.revision||0;
 if(!keep){conflictingBases.clear();draft=structuredClone(current)}
 $('revision').textContent='Tienda publicada y actualizada';
 fields();preview();
}
$('field').onchange=showField;
$('applyField').onclick=run(()=>{const p=$('field').value,v=value(draft,p);let next=$('replacement').value;if(typeof v!=='string')next=JSON.parse(next);set(draft,p,next);fields();preview();say('Borrador actualizado. Revisa antes de publicar.')});
$('applyJson').onclick=run(()=>{const next=JSON.parse($('json').value);MPI_cleanConfig(next);draft=next;fields();preview();say('Estructura cargada al borrador.')});
function mergePublishedDraft(base,local,published){
 if(JSON.stringify(base)===JSON.stringify(local))return structuredClone(published);
 if(!local||typeof local!=='object'||Array.isArray(local))return structuredClone(local);
 const next=published&&typeof published==='object'&&!Array.isArray(published)?structuredClone(published):{};
 for(const key of Object.keys(local))next[key]=mergePublishedDraft(base?.[key],local[key],published?.[key]);
 return next;
}
// PostgreSQL puede devolver las propiedades de un objeto en otro orden.
function configSignature(value){
 return JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
}
function restorePanelDraft(saved){
 if(!saved?.draft)return;
 if(saved.revision!==revision){
  // Un borrador antiguo nunca debe volver a poner el teléfono de otra publicación.
  const restored=structuredClone(saved.draft);
  restored.whatsapp=structuredClone(current.whatsapp);
  if(restored.footer&&current.footer)restored.footer.phone=current.footer.phone;
  if(configSignature(restored)===configSignature(draft))return;
  draft=restored;
  // Mantener el control de conflictos si hay cambios en otros apartados.
  revision=saved.revision;
 }else draft=saved.draft;
 fields();
 preview();
}
async function publishConfig(payload,description,expectedRevision=revision){
 const nextRevision=await MP.request('/rest/v1/rpc/publish_content',{method:'POST',body:{payload,expected_revision:expectedRevision,description}});
 if(!Number.isInteger(nextRevision))throw Error('El servidor no confirmó la publicación.');
 revision=nextRevision;
 current=structuredClone(payload);
 $('revision').textContent='Tienda publicada y actualizada';
 try{localStorage.setItem('mp_catalog_published',JSON.stringify({revision,time:Date.now()}))}catch{}
}
$('publish').onclick=run(async()=>{
 const contacts=window.MP_publishPendingContacts?.();
 if(contacts){await contacts;return}
 const submitted=structuredClone(draft);
 const published=MPI_cleanConfig(structuredClone(submitted));
 await publishConfig(published);
 draft=mergePublishedDraft(submitted,draft,published);
 remember();
 say(configSignature(draft)===configSignature(current)
  ?'Publicado. La tienda se actualiza cada dos minutos mientras está visible.'
  :'Publicado. Los cambios que hiciste durante el envío siguen en el borrador.');
});
$('previewFrame').onload=()=>{if(!$('previewFrame').hasAttribute('src')||!MP.session)return;preview();const doc=$('previewFrame').contentDocument;doc.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const text=e.target.textContent.trim();const p=leaves(draft).find(p=>typeof value(draft,p)==='string'&&value(draft,p).trim()===text);if(p){$('field').value=p;showField()}},true)};
$('upload').onclick=run(async()=>{const f=$('file').files[0];if(!f)throw Error('Selecciona un archivo');const url=await MP.upload(f);$('mediaUrl').textContent=url;const el=document.createElement(f.type.startsWith('video/')?'video':'img');el.src=url;if(el.tagName==='VIDEO')el.controls=true;$('media').replaceChildren(el,button('Eliminar archivo',async()=>{const path=url.split('/object/public/media/')[1];await MP.request('/storage/v1/object/media',{method:'DELETE',body:{prefixes:[path]}});$('media').replaceChildren();$('mediaUrl').textContent='Archivo eliminado';}));say('Archivo guardado. Puedes usar esta URL en el elemento seleccionado o en una publicación.')});
async function posts(){if(window.MP_renderStates)return MP_renderStates();
 const rows=await MP.table('posts','?order=pinned.desc,created_at.desc');$('posts').replaceChildren();
 for(const p of rows){
  const a=card('posts',(p.pinned?'📌 ':'')+p.title,p.body+' · '+(p.published?'Publicado':'Borrador')+' · '+p.platform);
  if(p.media){const m=document.createElement(p.kind==='video'?'video':'img');m.src=p.media;if(p.kind==='video')m.controls=true;a.append(m)}
  if(p.external_url){const link=document.createElement('a');link.href=MP_SOCIAL.url(p.external_url);link.textContent='Abrir publicación original';link.target='_blank';link.rel='noopener noreferrer';a.append(link)}
  a.append(button('Editar',()=>{postId=p.id;$('postTitle').value=p.title;$('postBody').value=p.body;$('postMedia').value=p.media||'';$('postKind').value=p.kind||'image';$('postPublished').checked=p.published;$('postExpiry').value=p.expires_at?new Date(new Date(p.expires_at).getTime()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16):'';$('postExpiryPreset').value=p.expires_at?'custom':'permanent';$('postExternal').value=p.external_url||'';$('postPlatform').value=p.platform||'web';$('postPinned').checked=p.pinned}),button(p.pinned?'Desanclar':'Anclar estado',async()=>{await MP.update('posts',p.id,{pinned:!p.pinned});await posts()}),button('Eliminar',async()=>{if(confirm('¿Eliminar esta publicación?')){await MP.remove('posts',p.id);await posts()}}));
 }
}
$('savePost').onclick=run(async()=>{
 const media=$('postMedia').value;if(media&&!/^https:\/\//.test(media))throw Error('La URL debe usar HTTPS');
 const data={title:$('postTitle').value,body:$('postBody').value,media:media||null,kind:$('postKind').value,published:$('postPublished').checked,expires_at:$('postExpiry').value?new Date($('postExpiry').value).toISOString():null,external_url:MP_SOCIAL.url($('postExternal').value)||null,platform:$('postPlatform').value,pinned:$('postPinned').checked};
 if(!data.title.trim())throw Error('Falta el título');if(data.published&&data.expires_at&&Date.parse(data.expires_at)<=Date.now())data.expires_at=new Date(Date.now()+7*24*60*60*1000).toISOString();postId?await MP.update('posts',postId,data):await MP.insert('posts',data);postId=null;$('cancelPost').click();await posts();say('Publicación guardada')
});
$('cancelPost').onclick=()=>{postId=null;for(const id of ['postTitle','postBody','postMedia','postExpiry','postExternal'])$(id).value='';$('postPlatform').value='web';$('postPinned').checked=false;$('postSocialPreview').replaceChildren();setDefaultPostExpiry()};
async function inquiries(){if(window.MP_renderInbox)return MP_renderInbox();const rows=await MP.table('inquiries','?order=created_at.desc');$('inquiries').replaceChildren();for(const p of rows){const a=card('inquiries',p.name+' · '+p.status,p.contact+' · '+p.question);for(const s of ['pendiente','en proceso','resuelta'])a.append(button(s,async()=>{await MP.update('inquiries',p.id,{status:s});await inquiries()}))}}
async function users(){if(window.MP_renderUsers)return MP_renderUsers();const rows=await MP.table('members','?order=created_at');$('users').replaceChildren();for(const u of rows){const a=card('users',(u.display_name?u.display_name+' · ':'')+u.email,u.role+' · '+(u.active?'Activo':'Suspendido'));if(u.role==='owner')continue;const act=async(action,extra={})=>{await MP.manage({action,id:u.id,...extra});await users();say('Cuenta actualizada')};a.append(button('Cambiar nombre',async()=>{const name=prompt('Nombre del integrante (conserva mayúsculas y minúsculas)',u.display_name||'');if(name!==null)await act('update',{display_name:name})}),button(u.active?'Suspender':'Activar',()=>act('update',{active:!u.active})),button('Modificar correo',async()=>{const email=prompt('Correo nuevo',u.email);if(email)await act('update',{email})}),button('Revocar accesos',()=>act('revoke')),button('Enviar recuperación',()=>act('reset')),button('Eliminar usuario',async()=>{if(confirm('¿Eliminar definitivamente '+u.email+'?'))await act('delete')}))}}
$('invite').onclick=run(async()=>{await MP.manage({action:'invite',email:$('inviteEmail').value,display_name:$('inviteName').value});await users();say('Invitación enviada. El editor establece su propia contraseña.')});
$('getSessions').onclick=run(async()=>{const rows=await MP.manage({action:'sessions'});$('sessions').replaceChildren();for(const s of rows){const a=card('sessions',s.user_id,s.created_at);a.append(button('Cerrar esta sesión',async()=>{await MP.manage({action:'revoke-session',id:s.id});a.remove()}))}});
async function loadHistory(){
 const host=$('history');
 host.replaceChildren();
 if(member?.role!=='owner')return;
 const [backup]=await MP.table('versions','?select=id,created_at&order=id.desc&limit=1');
 if(member?.role!=='owner'||!MP.session)return;
 host.replaceChildren();
 if(!backup){
  host.textContent='El respaldo se creará automáticamente cuando publiques el próximo cambio.';
  return;
 }
 const date=new Date(backup.created_at).toLocaleString('es-EC',{dateStyle:'long',timeStyle:'short',timeZone:'America/Guayaquil'});
 const row=card('history','Configuración anterior','Respaldo guardado el '+date+' (hora de Ecuador continental).');
 const restore=button('Restaurar respaldo',async()=>{
  if(restore.disabled||member?.role!=='owner'||!MP.session)return;
  if(!confirm('¿Restaurar la configuración anterior? La configuración publicada ahora será el nuevo respaldo. Se descartarán los cambios sin publicar de este panel.'))return;
  restore.disabled=true;
  let restored=false;
  try{
   const next=await MP.request('/rest/v1/rpc/publish_content',{method:'POST',body:{
    payload:{},expected_revision:revision,description:'Restauración del respaldo de emergencia',restore_id:backup.id
   }});
   if(!Number.isInteger(next))throw Error('El servidor no confirmó la restauración.');
   restored=true;
   try{localStorage.setItem('mp_catalog_published',JSON.stringify({revision:next,time:Date.now()}))}catch{}
   await load();
   await loadHistory();
   say('Respaldo restaurado. Se guardó la configuración que estaba publicada.');
  }catch(error){
   if(restored)say('El respaldo se restauró. Recarga el panel para ver la configuración actual.');
   else if(/CONFLICT/i.test(error.message))say('Otra sesión publicó cambios. Revisa la tienda y vuelve a abrir el respaldo antes de restaurarlo.');
   else say(error.message);
  }finally{restore.disabled=restored}
 });
 row.append(restore);
}
function updateBackupAccess(){
 const allowed=member?.role==='owner'&&MP.session&&$('historyTab').dataset.moduleDisabled!=='true';
 document.querySelector('[data-tab="historyTab"]').hidden=!allowed;
 if(!allowed){$('historyTab').hidden=true;$('history').replaceChildren()}
}
window.addEventListener('mp:permissions',updateBackupAccess);
window.addEventListener('mpi:admin-modules-updated',updateBackupAccess);
function normalize(){const parts=$('phones').value.split(/[\n;,]+/),valid=[],invalid=[];for(const raw of parts){const n=raw.trim().replace(/[\s().-]/g,'').replace(/^00/,'+');if(!n)continue;if(/^\+[1-9]\d{7,14}$/.test(n))valid.push(n);else invalid.push(raw)}$('phones').value=[...new Set(valid)].join('\n');say(invalid.length?'Revisa estos números rechazados: '+invalid.join(', '):'Números normalizados sin duplicados.');return {valid:[...new Set(valid)],invalid}}
$('normalize').onclick=normalize;
let listRequest=0;
async function lists(){
 const request=++listRequest,account=MP.session?.user?.id;
 const rows=await MP.table('contact_lists','?order=created_at.desc');
 if(request!==listRequest||!account||account!==MP.session?.user?.id||member?.role!=='owner')return;
 $('lists').replaceChildren();for(const l of rows){const a=card('lists',l.name,l.contacts.length+' contactos');a.append(button('Cargar',()=>{
 if(($('phones').value.trim()||$('listName').value.trim())&&!confirm('¿Reemplazar los datos del formulario por esta lista?'))return;
 $('phones').value=l.contacts.join('\n');$('listName').value=l.name;window.MPDrafts?.clear('list')}),button('Eliminar',async()=>{if(confirm('¿Eliminar lista?')){await MP.remove('contact_lists',l.id);await lists()}}))}}
$('saveContacts').onclick=run(async()=>{const {valid,invalid}=normalize();if(invalid.length||!valid.length||!$('consent').checked||!$('listName').value)throw Error('Revisa lista, nombre y autorización');const name=$('listName').value;await MP.insert('contact_lists',{name,contacts:valid,consent_at:new Date().toISOString()});if(name===$('listName').value)window.MPDrafts?.clear('list');await lists()});
$('exportContacts').onclick=()=>{const {valid}=normalize();download('contactos.csv','telefono\r\n'+valid.join('\r\n'),'text/csv')};
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=run(async()=>{for(const t of document.querySelectorAll('.tab'))t.hidden=t.id!==b.dataset.tab;const fn={postsTab:posts,inquiriesTab:inquiries,usersTab:users,historyTab:loadHistory,contactsTab:lists}[b.dataset.tab];if(fn)await fn()});
$('loginForm').onsubmit=async e=>{e.preventDefault();const password=$('password').value;$('password').value='';$('password').type='password';window.dispatchEvent(new Event('mp:login-password-captured'));await run(async()=>{await MP.login($('email').value,password);await enter();if(member.role!==$('entry').value&&$('entry').value==='owner'){await MP.logout();throw Error('Esta cuenta no es administradora')}})()};
$('recover').onclick=run(async()=>{if($('entry').value!=='owner')throw Error('Solicita al administrador que cambie tu contraseña');if(!$('email').value)throw Error('Introduce tu correo');const alternate=document.querySelector('#login details');if(!alternate)throw Error('No está disponible la recuperación alternativa. Recarga la página e inténtalo nuevamente.');alternate.open=true;alternate.scrollIntoView({behavior:'smooth',block:'center'});say('Para recuperar el acceso, utiliza el correo alternativo verificado y completa la comprobación de seguridad.');});
$('changePassword').onclick=()=>{if(member?.role!=='owner'){say('Solo el administrador principal puede cambiar esta contraseña.');return}$('workspace').hidden=true;$('recovery').hidden=false;$('recovery').querySelector('h2').textContent='Cambiar contraseña';$('setPassword').textContent='Guardar nueva contraseña';$('cancelPassword').hidden=false;$('newPassword').value='';$('newPassword').focus();};
$('cancelPassword').onclick=run(async()=>{
 const account=MP.session?.user?.id;
 if(!account||member?.id!==account||$('cancelPassword').hidden)return;
 $('newPassword').value='';
 const role=await MP.request('/rest/v1/rpc/staff_role',{method:'POST',body:{}});
 if(MP.session?.user?.id!==account)return;
 if(role!=='owner'){await MP.logout();return}
 $('cancelPassword').hidden=true;
 $('recovery').hidden=true;
 $('workspace').hidden=false;
 $('changePassword').focus();
});
$('setPassword').onclick=run(async()=>{const role=await MP.request('/rest/v1/rpc/staff_role',{method:'POST',body:{}});if(role!=='owner')throw Error('Solo el administrador puede cambiar contraseñas desde el panel');const password=$('newPassword').value;if(password.length<16)throw Error('Usa al menos 16 caracteres');await MP.request('/auth/v1/user',{method:'PUT',body:{password}});await MP.logout()});
$('logout').onclick=run(()=>MP.logout());
async function enter(){
 const account=MP.session.user.id;
 const rows=await MP.table('members','?id=eq.'+account);
 const role=await MP.request('/rest/v1/rpc/staff_role',{method:'POST',body:{}});
 if(!rows[0]||rows[0].id!==account||!role||role!==rows[0].role||MP.session?.user?.id!==account)
  throw Error('Tu cuenta está suspendida o tu acceso fue revocado');
 // Esperar a los scripts del final de la página cuando la sesión sigue abierta.
 if(document.readyState==='loading')await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
 if(MP.session?.user?.id!==account)return;
 member=rows[0];
 window.MPDrafts?.pause();
 $('login').hidden=true;$('workspace').hidden=false;$('headerLogout').hidden=false;
 for(const el of document.querySelectorAll('.owner'))el.hidden=role!=='owner';
 $('workspace').inert=true;
 try{
  await load();
  if(MP.session?.user?.id!==account)return;
  say('');
  const notify=()=>window.dispatchEvent(new Event('mp:permissions'));
  if(window.MPDrafts)await window.MPDrafts.start(notify);
  else {notify();say('No se cargó el autoguardado. Recarga el panel antes de editar.')}
  if(MP.session?.user?.id!==account)return;
  // Migrar una sola vez el borrador de la versión anterior de esta pestaña.
  let saved;
  try{
   saved=JSON.parse(sessionStorage.getItem('mp_draft_restore')||sessionStorage.getItem('mp_draft')||'null');
   if(saved?.account===account&&editableConfig()&&!window.MPDrafts?.safe('content')){
    restorePanelDraft(saved);
   }
   if(!saved||saved.account!==account||window.MPDrafts?.safe('content')||configSignature(draft)===configSignature(withDefaults(current))){
    sessionStorage.removeItem('mp_draft_restore');sessionStorage.removeItem('mp_draft');
   }
  }catch{say('No se pudo recuperar el borrador anterior de esta pestaña.')}
 }finally{$('workspace').inert=false}
}
(async()=>{try{const hash=new URLSearchParams(location.hash.slice(1));if(hash.get('access_token')){const access_token=hash.get('access_token'),refresh_token=hash.get('refresh_token');MP.acceptRecovery({access_token,refresh_token});const user=await MP.request('/auth/v1/user');MP.store({access_token,refresh_token,user});window.history.replaceState(null,'',location.pathname);const recoveryRole=await MP.request('/rest/v1/rpc/staff_role',{method:'POST',body:{}});$('recovery').hidden=recoveryRole!=='owner';if(recoveryRole!=='owner')say('Solicita al administrador que cambie tu contraseña')}
if(MP.session){try{await MP.refresh();await enter()}catch(sessionError){MP.store(null);$('workspace').hidden=true;$('login').hidden=false;$('headerLogout').hidden=true;say('Tu sesión anterior venció. Ingresa nuevamente para continuar.')}}
 // El permiso se comprueba en el servidor aunque el token aún sea válido.
 let checking=false,lastCheck=0,lastDraftCheck=Date.now();
 async function syncPanel(){
  if(checking||document.hidden||!MP.session||$('workspace').hidden)return;
  const account=MP.session.user.id;
  checking=true;
  try{
   const expiry=Number(MP.session.expires_at);
   if(!Number.isFinite(expiry)||expiry*1000<=Date.now()+120000)await MP.refresh();
   if(MP.session?.user?.id!==account)return;
   const role=await MP.request('/rest/v1/rpc/staff_role',{method:'POST',body:{}});
   if(MP.session?.user?.id!==account)return;
   if(!role){MP.store(null);location.reload();return}
   const own=await MP.table('members','?id=eq.'+account);
   if(MP.session?.user?.id!==account)return;
   if(!own[0]){MP.store(null);location.reload();return}
   member=own[0];
   window.dispatchEvent(new Event('mp:permissions'));
   const rows=await MP.table('content','?id=eq.1&select=revision');
   if(MP.session?.user?.id!==account)return;
   if(rows[0]&&rows[0].revision!==revision){
    if(canRefreshContent())await load(false,true);
    if(rows[0].revision>revision)$('revision').textContent='Hay una publicación más reciente. Se mantiene tu edición local. Revisa los cambios antes de recargar.';
   }
   if(Date.now()-lastDraftCheck>=120000){
    lastDraftCheck=Date.now();
    void window.MPDrafts?.sync(true);
   }
   lastCheck=Date.now();
  }catch(e){say(e.message)}finally{checking=false}
 }
 setInterval(syncPanel,45000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastCheck>=45000)syncPanel()});
 }catch(e){say(e.message)}})();
