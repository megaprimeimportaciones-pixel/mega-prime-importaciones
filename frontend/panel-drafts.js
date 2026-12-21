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
  if(s.cloud&&!unsafe(s)){
   const [cloudText,warning]=s.cloud.describe(hasDraft(s));
   message=cloudText;status.dataset.warning=String(warning);
  }else status.dataset.warning=String(!!(s.errors.size||s.conflicts.size));
  if(status.textContent!==message)status.textContent=message;
  discard.hidden=!hasDraft(s)&&!s.errors.size;
  discard.disabled=!!s.conflicts.size;
 }

 function register(scope,handler){registry.set(scope,handler)}
 async function start(onReady){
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
  if(window.MPCreateDraftSync&&MP_CONFIG.url&&MP.session?.access_token){
   s.cloud=window.MPCreateDraftSync({
    account,prefix:s.prefix,cache:s.cache,scopes:[...registry.keys()],
    active:()=>active(s),allowed:scope=>allowed(s,scope),paint:()=>paint(s),
    readLocal:(scope,id)=>readFile(scope,id),
    blocked:scope=>s.conflicts.has(scope)||s.errors.has(scope)||(!!s.cache.get(scope)&&[...s.pending.values()].includes(scope)),
    apply(scope,text){
     if(!s.restoring||!owns(s,scope))return false;
     const old=s.cache.get(scope);
     if(text===null){registry.get(scope).discard?.();localStorage.removeItem(key(s,scope))}
     else localStorage.setItem(key(s,scope),text);
     s.cache.set(scope,text);
     // Retirar archivos de la edición local anterior antes de colocar la nueva.
     if(fileScopes.has(scope)&&old)
      void transfer(s,scope,'*','readwrite',store=>store.delete(range(s,scope)));
     return true;
    }
   });
   await s.cloud.start();
  }
  if(!active(s))return;
  onReady?.();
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
  session?.cloud?.stop();session=null;status.textContent='';discard.hidden=true;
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
   s.cloud?.mark(scope,text===null);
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
   s.cloud?.attachment(scope,id);
   const k=[s.prefix,scope,String(id)];
   return transfer(s,scope,id,'readwrite',store=>value?store.put(value,k):store.delete(k));
  }catch{if(active(s)){s.errors.add(scope);paint(s)}return Promise.resolve(null)}
 }
 async function readFile(scope,id){
  const s=session;
  if(!allowed(s,scope))return Promise.resolve(null);
  const k=[s.prefix,scope,String(id)];
  if(!s.cloud)return transfer(s,scope,id,'readonly',store=>store.get(k));
  const token=Symbol(),issue=JSON.stringify([scope,id]);
  s.pending.set(token,scope);paint(s);
  try{
   const db=await database();
   let value=await transact(db,'readonly',store=>store.get(k));
   if(!(value instanceof File)){
    value=await s.cloud.retrieve(scope,id);
    if(!(value instanceof File)||!allowed(s,scope)||s.discarding)throw Error();
    await transact(db,'readwrite',store=>store.put(value,k));
   }
   s.errors.delete(issue);
   return allowed(s,scope)?value:null;
  }catch{s.errors.add(issue);return null}
  finally{s.pending.delete(token);paint(s)}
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
  if(!active(s)||s.discarding||!confirm(s.cloud?
   '¿Descartar tus borradores y adjuntos pendientes en todos los dispositivos al sincronizar? La tienda publicada seguirá igual.':
   '¿Descartar todos tus borradores y archivos pendientes de este navegador? Se recargará el panel. La tienda publicada seguirá igual.'))return;
  const scopes=[...registry.keys()].filter(scope=>!isView(scope)&&allowed(s,scope));
  try{
   if(scopes.some(scope=>!owns(s,scope)))return;
   if(s.cloud?.hasConflict){status.textContent='Revisa los cambios del otro dispositivo antes de descartar.';return}
   const hadFiles=scopes.some(scope=>fileScopes.has(scope)&&s.cache.get(scope));
   s.discarding=true;workspace.inert=true;
   for(const scope of scopes){
    registry.get(scope).discard?.();
    localStorage.removeItem(key(s,scope));
    if(s.cache.get(scope)){
     s.cache.set(scope,null);
     s.cloud?.mark(scope,true);
    }
   }
   for(const name of ['mp_draft','mp_draft_restore'])sessionStorage.removeItem(name);
   if(opening||hadFiles){
    const db=await database();
    await Promise.all(scopes.filter(scope=>fileScopes.has(scope)).map(scope=>
     transact(db,'readwrite',store=>store.delete(range(s,scope)))));
   }
   if(s.cloud)await s.cloud.sync();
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
 function sync(force=false){return session?.cloud?.sync(force)??Promise.resolve(false)}
 window.addEventListener('online',()=>sync(true));
 window.addEventListener('offline',()=>paint(session));
 window.addEventListener('pagehide',()=>{if(session?.cloud?.pending)void sync()});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(session?.cloud?.pending)void sync()}
  else if(session?.cloud)void sync(true);
 });
 window.MPDrafts={sync,register,start,pause,save:write,clear,file,readFile,safe,
  get ready(){return active(session)&&!session.restoring&&!session.discarding}};
})();
