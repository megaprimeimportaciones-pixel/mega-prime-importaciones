// Enlace entre el guardado inmediato del navegador y la copia privada por cuenta.
// Cada apartado conserva un token confirmado y, si hay cambios, otro pendiente.
// La versión se compara dentro de una transacción en el servidor.
(()=>{
 'use strict';
 const day=86400000;
 function ids(scope,data){
  if(!data)return [];
  if(scope==='posts'||scope==='videos')return Object.values(data.files||{}).map(f=>{
   if(f.preparing)throw Error('Espera a que termine la preparación del video.');
   return f.key;
  });
  if(scope==='content-files')return data.files.map(f=>JSON.stringify(f.path));
  if(scope==='catalog')return data.files.flatMap(f=>f.ids);
  if(scope==='trade'&&data.fileId)return [data.fileId];
  return [];
 }
 const el=id=>document.getElementById(id);
 const names={content:'Contenido',catalog:'Productos y categorías',posts:'Estados',videos:'Fotos y videos',
  seo:'Tejas y SEO',social:'Redes',company:'Misión y visión',chatbot:'Chatbot',notes:'Notas',
  materials:'Calculadora',visibility:'Visibilidad',campaign:'Campaña',trade:'TLC',list:'Lista',
  location:'Ubicación',contact:'Contacto','content-files':'Archivos de contenido'};

 window.MPCreateDraftSync=({account,prefix,cache,scopes,active,allowed,paint,apply,readLocal,blocked})=>{
  const meta=new Map(),remote=new Map(),busyFiles=new Map();
  const syncButton=el('mpSyncDrafts'),useOther=el('mpLoadCloud'),useLocal=el('mpKeepLocal');
  const view=scope=>scope.endsWith('-view');
  const metaKey=scope=>prefix+'sync:'+scope;
  let timer,running,again=false,checkAgain=false,error='',received=false,checked=false,loading=true,stopped=false;
  const live=()=>!stopped&&active();
  const dirty=()=>scopes.filter(k=>allowed(k)&&meta.get(k)?.dirty);
  const same=scope=>localStorage.getItem(prefix+scope)===(cache.get(scope)??null);
  const clashes=()=>[...remote.keys()].filter(scope=>meta.get(scope)?.dirty&&!view(scope));
  const labels=list=>list.map(k=>names[k]||k).join(', ');
  const warn=()=>[...meta].filter(([k,m])=>cache.get(k)&&!view(k)&&!m.dirty&&
    m.expires&&Date.parse(m.expires)<Date.now()+3*day).map(([k])=>k);
  const fileKey=(scope,id)=>JSON.stringify([scope,String(id)]);
  function put(scope,value){
   localStorage.setItem(metaKey(scope),JSON.stringify(value));
   meta.set(scope,value);
  }
  function plan(ms=10000){
   clearTimeout(timer);
   if(!live()||!navigator.onLine||loading)return;
   timer=setTimeout(()=>sync(),ms);
  }
  function mark(scope,deleted=false){
   if(!live()||!allowed(scope))return;
   const m=meta.get(scope)||{};
   put(scope,{...m,dirty:crypto.randomUUID(),files:deleted?[]:m.files||[]});
   received=false;
   paint();plan(deleted?0:10000);
  }
  function attachment(scope,id){
   if(!live())return;
   const m=meta.get(scope)||{};
   put(scope,{...m,files:(m.files||[]).filter(f=>f.id!==String(id))});
   if(cache.get(scope))mark(scope);
  }
  async function rpc(action,payload){
   if(!live()||!navigator.onLine)throw Error('Sin conexión');
   const result=await MP.request('/rest/v1/rpc/panel_drafts',{method:'POST',body:{p_action:action,p_payload:payload}});
   if(!live())throw Error('Sesión cerrada');
   return result;
  }
  async function incoming(scope,row){
   const data=row.empty?null:row.data;
   if(!same(scope)||!live()||!allowed(scope)||data===undefined)return false;
   const next=data===null?null:JSON.stringify(data);
   if(!apply(scope,next,row.files||[]))return false;
   put(scope,{base:row.token,expires:row.expires,files:row.files||[]});
   remote.delete(scope);
   if(data&&!view(scope))received=true;
   return true;
  }
  async function inspect(initial=false){
   const known={};
   for(const [k,m] of meta)if(m.base)known[k]=m.base;
   // Durante el trabajo solo consultar las versiones, sin descargar los textos.
   const result=await rpc('read',{known,summary:!initial});
   if(initial&&!loading)return;
   if(!Array.isArray(result?.rows))throw Error('No se pudo consultar el borrador.');
   const rows=new Map(result.rows.map(row=>[row.scope,row]));
   for(const scope of scopes){
    if((initial&&!loading)||!live()||!allowed(scope)||!same(scope))continue;
    const m=meta.get(scope)||{},row=rows.get(scope);
    if(!row&&!m.base)continue;
    const version=row||{token:null,empty:true,files:[],data:null};
    if(version.token===m.base){remote.delete(scope);continue}
    if(m.dirty&&version.token===m.dirty){
     // La respuesta pudo perderse después de confirmar el servidor.
     put(scope,{base:version.token,expires:version.expires,files:version.files||m.files||[]});
     remote.delete(scope);continue;
    }
    if(view(scope)&&(!initial||m.dirty)){
     // Sin cambiar de pestaña mientras se edita, recuperar la vista nueva al reabrir.
     if(m.dirty)put(scope,{...m,base:version.token});
     continue;
    }
    if(initial&&!m.dirty){await incoming(scope,version);continue}
    if(m.dirty&&!cache.get(scope)&&version.empty){
     put(scope,{base:version.token,files:[]});remote.delete(scope);continue;
    }
    remote.set(scope,version);
   }
   checked=true;
  }
  async function start(){
   try{
    for(const scope of scopes){
     const stored=localStorage.getItem(metaKey(scope));
     const m=stored?JSON.parse(stored):{};
     // Los borradores de la versión local se incorporan sin pisar un trabajo remoto.
     if(!stored&&cache.get(scope)&&allowed(scope))m.dirty=crypto.randomUUID();
     if(m.dirty&&!stored)put(scope,m);else meta.set(scope,m);
    }
    if(navigator.onLine){
     let limit;
     try{
      const timeout=new Promise((_,reject)=>{limit=setTimeout(()=>reject(Error('Tiempo de espera agotado')),8500)});
      await Promise.race([inspect(true),timeout]);
     }finally{clearTimeout(limit)}
    }
   }catch{error='Sin sincronizar. Se conserva la copia de este dispositivo.'}
   finally{
    loading=false;
    if(live()){paint();if(dirty().length||error)plan()}
   }
  }
  function describe(hasDraft){
   const pending=dirty(),conflicts=clashes(),near=warn();
   syncButton.hidden=false;syncButton.disabled=useOther.disabled=useLocal.disabled=!!running||loading||!navigator.onLine;
   useOther.hidden=!remote.size;useLocal.hidden=!conflicts.length;
   useOther.textContent=conflicts.length?'Usar la otra edición':'Recuperar cambios';
   if(!navigator.onLine)return ['Sin conexión. Los cambios quedan en este dispositivo.',true];
   if(conflicts.length)return ['Hay dos ediciones de '+labels(conflicts)+'. Elige cuál conservar.',true];
   if(remote.size)return ['Hay cambios de otro dispositivo en '+labels([...remote.keys()])+'.',true];
   if(loading||running)return ['Sincronizando…',false];
   if(error)return [error,true];
   if(pending.length)return ['Guardado en este dispositivo. Sincronización pendiente.',false];
   if(near.length)return ['Por vencer en 3 días o menos: '+labels(near)+'. Edita o guarda para conservarlo.',true];
   if(hasDraft)return [received?'Borrador recuperado de otro dispositivo':'Borrador sincronizado. Puedes continuar en otro dispositivo.',false];
   return ['Sincronización activa en tus dispositivos',false];
  }
  async function prepare(scope,m,data){
   const files=[];
   for(const id of ids(scope,data)){
    const stored=m.files?.find(f=>f.id===String(id));
    if(stored){files.push(stored);continue}
    const file=await readLocal(scope,id);
    if(!file)throw Error('Vuelve a seleccionar el archivo pendiente.');
    const prepared=await MPDraftFiles.prepare(file);
    const {name,size,type,lastModified}=prepared.file,hash=prepared.hash;
    if(!live()||!allowed(scope)||meta.get(scope)!==m)throw Error('La edición cambió.');
    const reservation=await rpc('reserve',{scope,size,hash});
    if(!reservation?.exists)await MPDraftFiles.upload(account,prepared);
    files.push({id:String(id),hash,name,type,size,lastModified});
   }
   return {scope,base:m.base||null,token:m.dirty,data,files};
  }
  function describeError(e){
   const message=String(e?.message||'');
   if(/límite|espacio|mayor a|debe pesar|formato del archivo|seleccionar el archivo|preparación del video/i.test(message))
    return message.substring(0,165)+' Solo se conserva aquí lo que falta por sincronizar.';
   return 'No se completó la sincronización. Tus cambios siguen en este dispositivo.';
  }
  async function flush(force){
   if(!live()||loading||!navigator.onLine)return false;
   error='';
   try{
    if(!checked||force)await inspect();
    const changes=[];
    for(const scope of dirty()){
     if(!live()||!same(scope)||remote.has(scope)||blocked(scope))continue;
     const m=meta.get(scope);
     try{
      const change=await prepare(scope,m,JSON.parse(cache.get(scope)||'null'));
      if(meta.get(scope)===m&&same(scope))changes.push(change);
     }catch(e){if(meta.get(scope)===m)error=describeError(e)}
    }
    if(!live())return false;
    const valid=changes.filter(c=>c.token===meta.get(c.scope)?.dirty&&same(c.scope)&&allowed(c.scope));
    if(valid.length){
     const result=await rpc('write',{changes:valid});
     if(result?.conflicts?.length){
      await inspect();
      if(dirty().some(k=>!remote.has(k)))plan(800);
      return false;
     }
     if(!result?.ok)throw Error();
     for(const c of valid){
      const m=meta.get(c.scope);
      if(!same(c.scope)||!allowed(c.scope))continue;
      // Si se escribió durante la transferencia, conservar el token nuevo.
      const next=m.dirty===c.token?{files:c.files}:{...m};
      put(c.scope,{...next,base:c.token,expires:new Date(Date.now()+30*day).toISOString()});
     }
    }
    return !dirty().length&&!remote.size&&!error;
   }catch(e){error=describeError(e);checked=false;return false}
   finally{if(live()&&dirty().length&&!remote.size)plan(error?60000:10000)}
  }
  function sync(force=false){
   if(!live()||loading)return Promise.resolve(false);
   if(running){again=true;checkAgain||=force;return running.then(()=>running||false)}
   clearTimeout(timer);
   running=flush(force).finally(()=>{
    running=null;
    if(live()){
     paint();
     if(again){const verify=checkAgain;again=checkAgain=false;sync(verify)}
    }
   });
   paint();return running;
  }
  // Los adjuntos se descargan una vez al solicitarlos los editores autorizados.
  async function retrieve(scope,id){
   const m=meta.get(scope),item=m?.files?.find(f=>f.id===String(id));
   if(!item||!live()||!allowed(scope))return null;
   const k=fileKey(scope,id);
   if(!busyFiles.has(k))busyFiles.set(k,MPDraftFiles.download(account,item).finally(()=>busyFiles.delete(k)));
   const file=await busyFiles.get(k);
   return live()&&allowed(scope)&&meta.get(scope)?.files?.includes(item)?file:null;
  }
  syncButton.onclick=()=>sync(true);
  useOther.onclick=()=>{
   if(!live()||running||!navigator.onLine)return;
   const clashing=clashes();
   if(clashing.length&&!confirm('¿Reemplazar la edición de este equipo en '+labels(clashing)+' por la del otro dispositivo?'))return;
   for(const scope of clashing){
    if(!same(scope))return;
    const m=meta.get(scope);
    put(scope,{...m,dirty:null,base:'recuperar'});
   }
   location.reload();
  };
  useLocal.onclick=async()=>{
   if(!live()||running||!navigator.onLine)return;
   const clashing=clashes();
   if(!clashing.length||!clashing.every(same)||!confirm('¿Conservar la edición de este equipo y sustituir la otra copia de '+labels(clashing)+'?'))return;
   for(const scope of clashing){
    const m=meta.get(scope);
    put(scope,{...m,base:remote.get(scope).token,dirty:crypto.randomUUID()});
    remote.delete(scope);
   }
   await sync();
  };
  return {start,mark,attachment,retrieve,describe,sync,
   get pending(){return dirty().length>0},
   get hasConflict(){return remote.size>0},
   get loading(){return loading},
   stop(){stopped=true;clearTimeout(timer)}};
 };
})();
