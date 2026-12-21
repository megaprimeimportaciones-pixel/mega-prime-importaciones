// Archivos temporales privados. El contenido identifica el objeto y el nombre
// original solo forma parte de los datos privados del borrador.
(()=>{
 'use strict';
 const MB=1024*1024;
 const sheets={csv:'text/csv',xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
 const images={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
 const formats=new Set([...Object.keys(images),...Object.values(sheets),'application/pdf',
  'video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg','audio/wav']);
 const prepared=new WeakMap(),copies=new WeakMap(),uploads=new Map();
 const validHash=hash=>typeof hash==='string'&&/^[0-9a-f]{64}$/.test(hash);
 async function digest(file){
  const bytes=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
  return Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
 }
 function validate({type,size},original=false){
  if(!formats.has(type))throw Error('El formato del archivo no es compatible con el borrador.');
  const limit=original&&type.startsWith('image/')?50:type==='application/pdf'?10:20;
  if(!Number.isSafeInteger(size)||size<1||size>limit*MB)
   throw Error('El archivo del borrador debe pesar entre 1 byte y '+limit+' MB.');
 }
 async function build(original){
  const ext=original.name.split('.').pop().toLowerCase();
  // En algunos teléfonos un Excel o CSV no tiene MIME, o llega como texto.
  const type=Object.hasOwn(sheets,ext)&&(!formats.has(original.type)||Object.values(sheets).includes(original.type))
   ?sheets[ext]:original.type;
  validate({type,size:original.size},true);
  const body=type.startsWith('image/')||type==='application/pdf'?await MP.optimizeDraftFile(original):original;
  const finalType=body===original?type:body.type;
  const name=finalType===type?original.name:original.name.replace(/\.[^./]*$/,'')+'.'+images[finalType];
  const file=body===original&&finalType===original.type?original:
   new File([body],name,{type:finalType,lastModified:original.lastModified});
  validate(file);
  const hash=await digest(file);
  copies.set(original,file);
  copies.set(file,file);
  return {file,hash};
 }
 function prepare(file){
  if(!prepared.has(file)){
   const task=build(file);
   prepared.set(file,task);
   task.then(result=>prepared.set(result.file,task),()=>prepared.delete(file));
  }
  return prepared.get(file);
 }
 function checkSession(account){
  if(!account||!/^[\w-]+$/.test(account)||account!==MP.session?.user?.id||!MP.session.access_token)
   throw Error('La sesión cambió. Vuelve a ingresar para sincronizar el archivo.');
 }
 async function transfer(account,hash,file){
  checkSession(account);
  if(!validHash(hash))throw Error('Referencia de archivo no válida.');
  const path='/storage/v1/object/'+(file?'':'authenticated/')+'panel-drafts/'+account+'/'+hash;
  const headers={apikey:MP_CONFIG.anonKey,Authorization:'Bearer '+MP.session.access_token};
  if(file)Object.assign(headers,{'Content-Type':file.type,'x-upsert':'false','cache-control':'no-store'});
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),120000);
  try{
   const response=await fetch(MP_CONFIG.url+path,{method:file?'POST':'GET',headers,body:file,
    credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
   checkSession(account);
   if(!response.ok){
    const detail=await response.json().catch(()=>({}));
    // Dos dispositivos pueden intentar subir los mismos bytes simultáneamente.
    if(file&&[400,409].includes(response.status)&&['Duplicate','ResourceAlreadyExists','KeyAlreadyExists']
       .includes(detail?.errorCode||detail?.code||detail?.error))return true;
    throw Error('No se pudo '+(file?'subir':'recuperar')+' el archivo del borrador ('+response.status+').');
   }
   return file?true:await response.blob();
  }finally{clearTimeout(timer)}
 }
 async function upload(account,{file,hash}){
  checkSession(account);
  validate(file);
  const cached=await prepared.get(file);
  if(!validHash(hash)||hash!==(cached?.file===file?cached.hash:await digest(file)))
   throw Error('El archivo cambió durante la sincronización.');
  const key=account+'/'+hash;
  if(!uploads.has(key))uploads.set(key,transfer(account,hash,file).finally(()=>uploads.delete(key)));
  await uploads.get(key);
  checkSession(account);
  return true;
 }
 async function download(account,meta){
  validate(meta);
  const {hash,type,size,name,lastModified}=meta;
  const blob=await transfer(account,hash);
  if(blob.size!==size||await digest(blob)!==hash)throw Error('La copia del archivo llegó incompleta o cambió. Vuelve a sincronizar.');
  if(type==='application/pdf'&&!(await blob.slice(0,1024).text()).includes('%PDF-'))throw Error('Ficha PDF no válida.');
  checkSession(account);
  const file=new File([blob],name,{type,lastModified});
  // La copia recibida ya pasó por el optimizador. Evitar una segunda conversión.
  copies.set(file,file);
  prepared.set(file,Promise.resolve({file,hash}));
  return file;
 }
 window.MPDraftFiles={prepare,upload,download,copy:file=>copies.get(file)};
})();
