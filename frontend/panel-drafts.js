// Un registro por cuenta y editor. Los textos se escriben al editar, incluso
// cuando el navegador del móvil cierra la página sin emitir beforeunload.
(()=>{
 'use strict';
 const registry=new Map();
 const status=document.getElementById('mpDraftStatus');
 const discard=document.getElementById('mpDiscardDrafts');
 const workspace=document.getElementById('workspace');
 const isView=scope=>scope.endsWith('-view');
 let session=null,opening;
 const active=s=>!!s&&s===session&&s.account===MP.session?.user?.id&&
   s.account===member?.id&&s.role===member?.role;
 const allowed=(s,scope)=>active(s)&&registry.has(scope)&&registry.get(scope).allowed();
 const key=(s,scope)=>s.prefix+scope;
 const hasDraft=s=>[...s.cache].some(([scope,text])=>text&&!isView(scope)&&allowed(s,scope));
 const unsafe=s=>s.errors.size||s.pending.size||s.conflicts.size;

 function paint(s){
  if(!active(s))return;
  let message='Autoguardado en este navegador';
  if(s.conflicts.size)message='Otra pestaña modificó el borrador. Copia tus cambios antes de recargar.';
  else if(s.errors.size)message='No se pudo guardar o recuperar todo el borrador. Revisa el espacio y los permisos del navegador.';
  else if(s.pending.size)message='Guardando archivos en este dispositivo…';
  else if(hasDraft(s))message=s.restored?'Borrador recuperado en este dispositivo':'Borrador guardado en este dispositivo';
  if(status.textContent!==message)status.textContent=message;
  status.dataset.warning=String(!!(s.errors.size||s.conflicts.size));
  discard.hidden=!hasDraft(s)&&!s.errors.size;
  discard.disabled=!!s.conflicts.size;
 }

 function register(scope,handler){registry.set(scope,handler)}
 function start(){
  const account=MP.session?.user?.id;
  if(!account||account!==member?.id)return;
  const role=member.role;
  const s=session={account,role,prefix:'mpi:panel:v1:'+JSON.stringify([MP_CONFIG.url,account,role])+':',
   cache:new Map(),errors:new Set(),conflicts:new Set(),pending:new Map(),restored:true,restoring:true};
  // Leer antes de dibujar cualquier editor. Dibujar también genera eventos.
  for(const [scope] of registry){
   try{s.cache.set(scope,localStorage.getItem(key(s,scope)))}
   catch{if(!isView(scope))s.errors.add(scope)}
  }
  for(const [scope,handler] of registry){
   const raw=s.cache.get(scope);
   if(!raw)continue;
   try{if(allowed(s,scope))handler.restore(JSON.parse(raw))}
   catch{s.errors.add(scope)}
  }
  s.restoring=false;
  paint(s);
 }
 function pause(){
  session=null;status.textContent='';discard.hidden=true;
 }
 // Una pestaña antigua no puede borrar lo guardado desde otra.
 function owns(s,scope){
  if(!allowed(s,scope))return false;
  if(isView(scope))return true;
  if(localStorage.getItem(key(s,scope))===(s.cache.get(scope)??null))return true;
  s.conflicts.add(scope);paint(s);return false;
 }
 function write(scope,value){
  const s=session;
  if(!active(s)||s.discarding||(s.restoring&&value!==null))return false;
  try{
   if(!owns(s,scope))return false;
   const text=value===null?null:JSON.stringify(value);
   if(text===s.cache.get(scope)&&!s.errors.has(scope))return true;
   if(text===null)localStorage.removeItem(key(s,scope));
   else localStorage.setItem(key(s,scope),text);
   s.cache.set(scope,text);
   s.errors.delete(scope);
   if(!isView(scope)){s.restored=false;paint(s)}
   return true;
  }catch{
   if(!isView(scope)){s.errors.add(scope);paint(s)}
   return false;
  }
 }

 // IndexedDB guarda File directamente, sin base64 ni subidas a la tienda.
 function database(){
  if(!opening)opening=new Promise((resolve,reject)=>{
   const request=indexedDB.open('mpi-panel-files',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('files');
   request.onerror=()=>reject(request.error);
   request.onsuccess=()=>{
    const db=request.result;
    db.onversionchange=()=>{db.close();opening=null};
    resolve(db);
   };
  }).catch(error=>{opening=null;throw error});
  return opening;
 }
 function transact(db,mode,operation){
  return new Promise((resolve,reject)=>{
   const tx=db.transaction('files',mode);
   const request=operation(tx.objectStore('files'));
   tx.oncomplete=()=>resolve(request.result);
   tx.onabort=()=>reject(tx.error);
  });
 }
 const range=(s,scope)=>IDBKeyRange.bound([s.prefix,scope],[s.prefix,scope,[]],false,true);
 async function transfer(s,scope,id,mode,operation){
  const token=Symbol(),issue=JSON.stringify([scope,id]);
  s.pending.set(token,scope);paint(s);
  try{
   const db=await database();
   const result=await transact(db,mode,operation);
   if(mode==='readonly'&&!(result instanceof File))throw Error();
   s.errors.delete(issue);
   return mode==='readonly'?(allowed(s,scope)?result:null):true;
  }catch{
   s.errors.add(issue);return null;
  }finally{s.pending.delete(token);paint(s)}
 }
 function file(scope,id,value){
  const s=session;
  try{
   if(!owns(s,scope)||s.discarding)return Promise.resolve(null);
   const k=[s.prefix,scope,String(id)];
   return transfer(s,scope,id,'readwrite',store=>value?store.put(value,k):store.delete(k));
  }catch{if(active(s)){s.errors.add(scope);paint(s)}return Promise.resolve(null)}
 }
 function readFile(scope,id){
  const s=session;
  if(!allowed(s,scope))return Promise.resolve(null);
  return transfer(s,scope,id,'readonly',store=>store.get([s.prefix,scope,String(id)]));
 }
 const fileScopes=new Set(['posts','videos','content-files','catalog','trade']);
 function clear(scope){
  const s=session;
  const existed=s?.cache.get(scope);
  if(!write(scope,null))return false;
  if(fileScopes.has(scope)&&(existed||[...s.pending.values()].includes(scope))){
   for(const issue of s.errors)if(issue.startsWith('["'+scope+'",'))s.errors.delete(issue);
   void transfer(s,scope,'*','readwrite',store=>store.delete(range(s,scope)));
  }
  return true;
 }
 function safe(scope){
  const s=session;
  if(s?.discarding)return true;
  if(!active(s))return false;
  if(!scope)return !unsafe(s)&&hasDraft(s);
  return !!s.cache.get(scope)&&!s.conflicts.has(scope)&&!s.errors.has(scope)&&
   ![...s.errors].some(k=>k.startsWith('["'+scope+'",'))&&![...s.pending.values()].includes(scope);
 }
 discard.onclick=async()=>{
  const s=session;
  if(!active(s)||s.discarding||!confirm('¿Descartar todos tus borradores y archivos pendientes de este navegador? Se recargará el panel. La tienda publicada seguirá igual.'))return;
  const scopes=[...registry.keys()].filter(scope=>!isView(scope)&&allowed(s,scope));
  try{
   if(scopes.some(scope=>!owns(s,scope)))return;
   const hadFiles=scopes.some(scope=>fileScopes.has(scope)&&s.cache.get(scope));
   s.discarding=true;workspace.inert=true;
   for(const scope of scopes){
    registry.get(scope).discard?.();
    localStorage.removeItem(key(s,scope));
    s.cache.set(scope,null);
   }
   for(const name of ['mp_draft','mp_draft_restore'])sessionStorage.removeItem(name);
   if(opening||hadFiles){
    const db=await database();
    await Promise.all(scopes.filter(scope=>fileScopes.has(scope)).map(scope=>
     transact(db,'readwrite',store=>store.delete(range(s,scope)))));
   }
   if(active(s))location.reload();
  }catch{
   s.discarding=false;workspace.inert=false;s.errors.add('discard');
   status.textContent='No se pudo completar el descarte. Revisa el almacenamiento del navegador.';
  }
 };
 window.addEventListener('mp:session-locked',pause);
 window.addEventListener('mp:permissions',()=>paint(session));
 window.addEventListener('beforeunload',event=>{
  if(active(session)&&!session.discarding&&unsafe(session)){event.preventDefault();event.returnValue=''}
 });
 window.MPDrafts={register,start,pause,save:write,clear,file,readFile,safe,
  get ready(){return active(session)&&!session.restoring&&!session.discarding}};
})();
