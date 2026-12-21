/* Cliente REST: credenciales de sesión en sessionStorage, nunca en el repositorio. */
window.MP = (()=>{
 const cfg=window.MP_CONFIG;
 const key=document.documentElement.dataset.mpSession==='preliquidacion'?'mp_preliq_session_v1':'mp_session_v1';
 const storeEmail='megaprimeimportaciones@gmail.com';
 const calculatorEmail='megaprimeimportaciones+calculadora@gmail.com';
 let closing=false;let session=null;try{session=JSON.parse(sessionStorage.getItem(key)||'null')}catch{try{sessionStorage.removeItem(key)}catch{}}
 let publicContentCache=null,publicContentCacheAt=0,publicContentPromise=null,publicContentGeneration=0;
 const PUBLIC_CONTENT_TTL=120000;
 async function animatedImage(file){
  if(file.type==='image/jpeg')return false;
  const bytes=new Uint8Array(await file.slice(0,65536).arrayBuffer());
  const tag=i=>String.fromCharCode(...bytes.subarray(i,i+4));
  if(file.type==='image/webp')return tag(12)==='VP8X' && !!(bytes[20]&2);
  // El control de animación de APNG aparece antes del primer bloque de píxeles.
  const view=new DataView(bytes.buffer);
  for(let i=8;i+12<=bytes.length;i+=12+view.getUint32(i)){
   const type=tag(i+4);
   if(type==='acTL')return true;
   if(type==='IDAT'||type==='IEND')return false;
  }
  return true;
 }
 async function decodeImage(file){
  if(typeof createImageBitmap==='function'){
   try{return await createImageBitmap(file)}catch{/* Intentar con el decodificador del navegador. */}
  }
  const url=URL.createObjectURL(file);
  try{
   const img=new Image();
   await new Promise((resolve,reject)=>{
    img.onload=resolve;
    img.onerror=()=>reject(Error('No se pudo abrir la imagen. Revisa que el archivo sea válido.'));
    img.src=url;
   });
   return img;
  }finally{URL.revokeObjectURL(url)}
 }
 // Compare both decodes at identical dimensions. Ignore invisible RGB values.
 function validImageCopy(before,after){
  if(!before.length||before.length!==after.length)return false;
  let weight=0,error=0,lit=0,lost=0;
  for(let i=0;i<before.length;i+=4){
   const alpha=before[i+3];
   if(Math.abs(alpha-after[i+3])>3)return false;
   if(!alpha)continue;
   weight+=alpha;
   error+=alpha*(Math.abs(before[i]-after[i])+Math.abs(before[i+1]-after[i+1])+Math.abs(before[i+2]-after[i+2]));
   if(Math.max(before[i],before[i+1],before[i+2])>40){
    lit+=alpha;
    if(Math.max(after[i],after[i+1],after[i+2])<8)lost+=alpha;
   }
  }
  return weight>0 && error<=weight*3*12 && (!lit||lost<=lit*.05);
 }
 async function optimizeImageUpload(file){
  if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))return file;
  if(typeof document==='undefined'||!document.createElement)return file;
  if(await animatedImage(file))return file;
  const bitmap=await decodeImage(file);
  const canvas=document.createElement('canvas');
  try{
   const w=bitmap.naturalWidth||bitmap.width,h=bitmap.naturalHeight||bitmap.height;
   if(!w||!h)throw Error('No se pudieron leer las dimensiones de la imagen.');
   const maxSide=1920,target=320*1024,side=Math.max(w,h);
   if(file.type==='image/webp'&&file.size<=target&&side<=maxSide)return file;
   let best=file,previous=0,bestWidth,bestHeight;
   function remember(blob){
    best=blob;bestWidth=canvas.width;bestHeight=canvas.height;
   }
   for(const limit of [maxSide,1600,1280]){
    const scale=Math.min(1,limit/side);
    if(scale===previous)continue;
    previous=scale;
    canvas.width=Math.max(1,Math.round(w*scale));
    canvas.height=Math.max(1,Math.round(h*scale));
    const context=canvas.getContext('2d',{alpha:true});
    if(!context)throw Error('No se pudo preparar la imagen para la carga.');
    context.imageSmoothingQuality='high';
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    for(const quality of (limit===maxSide?[0.84,0.77]:[0.78])){
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
     if(!blob||blob.type!=='image/webp'){
      // En navegadores sin codificador WebP se conserva la transparencia.
      if(file.type==='image/jpeg'){
       const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.83));
       if(jpeg?.type==='image/jpeg'&&jpeg.size<best.size)remember(jpeg);
      }else if(blob?.type==='image/png'&&blob.size<best.size)remember(blob);
      break;
     }
     if(blob.size&&blob.size<best.size)remember(blob);
     if(best.size<=target)break;
    }
    if(best.size<=target)break;
   }
   if(best===file)return file;
   let decoded;
   try{
    decoded=await decodeImage(best);
    if((decoded.naturalWidth||decoded.width)!==bestWidth||(decoded.naturalHeight||decoded.height)!==bestHeight)return file;
    canvas.width=bestWidth;canvas.height=bestHeight;
    const ctx=canvas.getContext('2d',{alpha:true});
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(bitmap,0,0,bestWidth,bestHeight);
    const before=ctx.getImageData(0,0,bestWidth,bestHeight).data;
    ctx.clearRect(0,0,bestWidth,bestHeight);
    ctx.drawImage(decoded,0,0);
    return validImageCopy(before,ctx.getImageData(0,0,bestWidth,bestHeight).data)?best:file;
   }catch{return file}finally{decoded?.close?.()}
  }finally{bitmap.close?.();canvas.width=canvas.height=0}
 }
 async function optimizePdf(file){
  if(!(await file.slice(0,1024).text()).includes('%PDF-'))throw Error('El contenido del archivo no corresponde a un PDF.');
  if(file.size<32*1024||typeof Worker==='undefined')return file;
  // El archivo se procesa en el dispositivo. Si algo falla se mantiene el original.
  let worker,timer;
  try{
   const bytes=await file.arrayBuffer();
   worker=new Worker('./pdf-optimize-worker.js?v=1');
   const result=await new Promise(resolve=>{
    timer=setTimeout(()=>resolve(null),12000);
    worker.onmessage=event=>resolve(event.data);
    worker.onerror=worker.onmessageerror=()=>resolve(null);
    worker.postMessage(bytes,[bytes]);
   });
   if(result instanceof ArrayBuffer&&result.byteLength>0&&result.byteLength<file.size){
    return new Blob([result],{type:'application/pdf'});
   }
  }catch{/* No impedir la carga de un PDF válido si falta el optimizador. */}
  finally{clearTimeout(timer);worker?.terminate()}
  return file;
 }
 function reportSize(original,uploaded){
  const status=document.getElementById?.('mpUploadSize');
  if(!status)return;
  const size=n=>n>=1048576?(n/1048576).toFixed(2)+' MB':Math.ceil(n/1024)+' KB';
  status.textContent=uploaded.size<original.size
   ?'Última carga optimizada de '+size(original.size)+' a '+size(uploaded.size)+' (ahorro del '+Math.floor((1-uploaded.size/original.size)*100)+' %).'
   :'Última carga de '+size(uploaded.size)+'. Se conservó el archivo original.';
 }
 const documentUploads=new Map();
 // El panel prepara los videos antes de validar el archivo final.
 async function inspectVideoUpload(file){
  const allowed={'video/mp4':['.mp4'],'video/webm':['.webm']};
  if(!file||!allowed[file.type])throw Error('Formato no admitido. Sube un video MP4 o WEBM.');
  const name=String(file.name||'').toLowerCase();
  if(!allowed[file.type].some(ext=>name.endsWith(ext)))throw Error('La extensión del archivo no coincide con su formato. Usa MP4 con .mp4 o WEBM con .webm.');
  if(file.size>20*1024*1024)throw Error('El video supera el máximo de 20 MB. No se subió. Comprímelo en tu computadora y vuelve a seleccionarlo. Formato recomendado: MP4 H.264 + AAC, 1280 × 720, 24–30 fps y tasa de 1.5–2.5 Mbps.');
  if(file.size===0)throw Error('El archivo está vacío.');
  if(typeof document==='undefined'||typeof URL==='undefined'||!URL.createObjectURL)return {ok:true,warnings:['No se pudo inspeccionar la resolución en este navegador.']};
  const src=URL.createObjectURL(file);
  try{
   const info=await new Promise((resolve,reject)=>{
    const video=document.createElement('video');video.preload='metadata';
    const done=()=>{const data={width:video.videoWidth,height:video.videoHeight,duration:video.duration};video.removeAttribute('src');video.load();resolve(data)};
    video.onloadedmetadata=done;video.onerror=()=>reject(Error('El navegador no puede leer este video. Comprueba que sea MP4 H.264 o WEBM VP8/VP9 y que el archivo no esté dañado.'));
    video.src=src;
   });
   const warnings=[];
   if(file.size>12*1024*1024)warnings.push('El video pesa '+(file.size/1048576).toFixed(1)+' MB. Se recomienda reducirlo a 12 MB o menos antes de subirlo.');
   if(!info.width||!info.height)throw Error('No se pudo identificar la resolución del video.');
   if(info.width<640||info.height<360)warnings.push('La resolución es inferior a 640 × 360; la imagen puede verse poco nítida.');
   if(info.width>1920||info.height>1080)warnings.push('El video supera Full HD. Para ahorrar almacenamiento, conviértelo a 1280 × 720 o 1920 × 1080.');
   if(info.duration>180)warnings.push('El video dura más de 3 minutos; considera recortarlo para la tienda.');
   if(Number.isFinite(info.duration)&&info.duration>0){
    const mbps=(file.size*8/info.duration)/1000000;
    if(mbps>3)warnings.push('La tasa estimada es '+mbps.toFixed(1)+' Mbps. Para reducir espacio, exporta MP4 H.264 a 720p y 1.5–2.5 Mbps.');
   }
   return {ok:true,width:info.width,height:info.height,duration:info.duration,estimatedMbps:Number.isFinite(info.duration)&&info.duration>0?file.size*8/info.duration/1000000:null,warnings};
  }finally{URL.revokeObjectURL(src)}
 }
 async function request(path,{method='GET',body,auth=true,headers={}}={}){
  if(!cfg.url||!cfg.anonKey)throw Error('Configura frontend/config.js con URL y clave pública de Supabase.');
  const authorization=auth&&session?{Authorization:'Bearer '+session.access_token}:cfg.anonKey.startsWith('eyJ')?{Authorization:'Bearer '+cfg.anonKey}:{};
  const keepalive=path==='/rest/v1/rpc/panel_drafts'&&body?.p_action==='write'&&new Blob([JSON.stringify(body)]).size<60000;
  const r=await fetch(cfg.url+path,{method,keepalive,cache:'no-store',headers:{apikey:cfg.anonKey,...authorization,...(body instanceof Blob?{}:{'Content-Type':'application/json'}),...headers},body:body===undefined?undefined:body instanceof Blob?body:JSON.stringify(body)});
  const data=await r.text(); let v;try{v=JSON.parse(data)}catch{v=data}
  if(!r.ok){const detail=v?.message||v?.error_description||v?.error||'Error '+r.status;
   if(path.startsWith('/auth/v1/token')&&v?.error_code==='invalid_credentials')throw Error('Usuario o contraseña incorrectos');
   throw Error(detail);
  }
  if(path==='/rest/v1/rpc/publish_content'&&method==='POST'){
   publicContentGeneration++;publicContentCache=null;publicContentCacheAt=0;publicContentPromise=null;
  }
  return v;
 }
 function store(s){if(closing&&s)return;session=s; s?sessionStorage.setItem(key,JSON.stringify(s)):sessionStorage.removeItem(key)}
 function endSession(){const previous=session;closing=true;store(null);if(!previous)return Promise.resolve();return fetch(cfg.url+'/auth/v1/logout?scope=local',{method:'POST',keepalive:true,headers:{apikey:cfg.anonKey,Authorization:'Bearer '+previous.access_token}}).then(()=>undefined).catch(()=>undefined)}
 return {request,endSession,inspectVideoUpload,acceptRecovery(s){closing=false;store(s)},get session(){return session},store,
  // El borrador privado y la publicación comparten la preparación del archivo.
  optimizeDraftFile(file){
   return file.type==='application/pdf'?optimizePdf(file):optimizeImageUpload(file);
  },
  // La calculadora conserva una cuenta de Auth propia con entrega al mismo buzón.
  preliquidationAuthEmail(value){const email=value.trim().toLowerCase();return email===storeEmail?calculatorEmail:email},
  preliquidationDisplayEmail(email){return email===calculatorEmail?storeEmail:email},
  async login(email,password){closing=false;const s=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email:email.trim().toLowerCase(),password},auth:false});store(s);return s},
  async refresh(){if(!session||closing)return;const previous=session;const s=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:previous.refresh_token},auth:false});if(session===previous&&!closing)store(s)},
  async logout(){const pending=endSession();location.reload();await pending},
  async recovery(email){return request('/auth/v1/recover?redirect_to='+encodeURIComponent(cfg.siteUrl+'/panel.html'),{method:'POST',body:{email},auth:false})},
  async table(name,query=''){const rows=await request('/rest/v1/'+name+query);if(!Array.isArray(rows))throw Error('No se pudo cargar la lista de '+name+'. La respuesta del servidor no es válida.');return rows},
  async publicTable(name,query=''){const rows=await request('/rest/v1/'+name+query,{auth:false});if(!Array.isArray(rows))throw Error('No se pudo cargar la lista pública de '+name+'. La respuesta del servidor no es válida.');return rows},
  async publicContent({force=false}={}){
   if(force){
    publicContentGeneration++;
    publicContentCache=null;
    publicContentCacheAt=0;
    publicContentPromise=null;
   }else{
    if(publicContentCache&&Date.now()-publicContentCacheAt<PUBLIC_CONTENT_TTL)return publicContentCache;
    if(publicContentPromise)return publicContentPromise;
   }
   const generation=publicContentGeneration;
   const pending=request('/rest/v1/rpc/public_content',{method:'POST',body:{},auth:false}).then(data=>{
    if(!data?.config)throw Error('Supabase no devolvió una publicación válida.');
    if(generation===publicContentGeneration){publicContentCache=data;publicContentCacheAt=Date.now();}
    return data;
   }).finally(()=>{if(publicContentPromise===pending)publicContentPromise=null});
   publicContentPromise=pending;
   return pending;
  },
  async insert(name,body){return request('/rest/v1/'+name,{method:'POST',body,headers:{Prefer:'return=representation'}})},
  async update(name,id,body){return request('/rest/v1/'+name+'?id=eq.'+encodeURIComponent(id),{method:'PATCH',body})},
  async remove(name,id){return request('/rest/v1/'+name+'?id=eq.'+encodeURIComponent(id),{method:'DELETE'})},
  async manage(body){try{const result=await request('/functions/v1/manage-users',{method:'POST',body});if(body.action==='sessions'){if(!Array.isArray(result))throw Error('La función manage-users contiene un código incorrecto. Reemplaza el ejemplo en Supabase y vuelve a publicarla.');return result}if(!result||result.ok!==true)throw Error('La función manage-users no confirmó la operación. Reemplaza el código de ejemplo en Supabase; no se confirmó ningún cambio de usuario.');return result}catch(e){if(/failed to fetch|networkerror|load failed|function.*not found|requested function does not exist/i.test(e.message))throw Error('No se pudo conectar al servicio de usuarios de Supabase. Revisa el despliegue de manage-users.');throw e}},
  async uploadTechnicalDocument(file,objectPath){
   if(!file||file.type!=='application/pdf'||!/\.pdf$/i.test(String(file.name||'')))throw Error('Selecciona una ficha PDF válida.');
   if(file.size<=0||file.size>10*1024*1024)throw Error('La ficha técnica debe pesar entre 1 byte y 10 MB.');
   if(!session?.user?.id)throw Error('La sesión administrativa ha caducado. Vuelve a ingresar.');
   const path=String(objectPath||'');
   if(!/^products\/\d+(?:-model-[a-z0-9_-]+)?\.pdf$/i.test(path)&&!/^sections\/(supplier|company)\.pdf$/.test(path))throw Error('La ruta de la ficha técnica no es válida.');
   const owner=session.user.id,key=owner+'/'+path;
   const pending=documentUploads.get(key);
   if(pending){
    if(pending.file===file)return pending.task;
    throw Error('Ya hay una carga en curso para esta ficha. Espera a que finalice.');
   }
   const task=(async()=>{
    const body=window.MPDraftFiles?.copy?.(file)??await optimizePdf(file);
    if(session?.user?.id!==owner)throw Error('La sesión ha cambiado. Vuelve a seleccionar la ficha.');
    await request('/storage/v1/object/product-documents/'+path,{method:'POST',body,headers:{'Content-Type':'application/pdf','x-upsert':'true','cache-control':'max-age=60'}});
    reportSize(file,body);
    return {path,url:cfg.url+'/storage/v1/object/public/product-documents/'+path,name:String(file.name).slice(0,180),size:body.size,updatedAt:new Date().toISOString()};
   })();
   documentUploads.set(key,{file,task});
   try{return await task}finally{documentUploads.delete(key)}
  },
  async removeTechnicalDocument(objectPath){const path=String(objectPath||'');if(!/^products\/\d+(?:-model-[a-z0-9_-]+)?\.pdf$/i.test(path)&&!/^sections\/(supplier|company)\.pdf$/.test(path))throw Error('La ruta del PDF que se desea retirar no es válida.');if(!session?.user?.id)throw Error('La sesión administrativa ha caducado. Vuelve a ingresar.');return request('/storage/v1/object/product-documents/'+path,{method:'DELETE'});},
  async upload(file){
   const allowed=['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg','audio/wav'];
   if(!file||!allowed.includes(file.type))throw Error('Admite JPG, PNG, WEBP, MP4, WEBM o audio MP3, M4A, OGG, WAV.');
   if(file.size===0)throw Error('El archivo está vacío.');
   const owner=session?.user?.id;
   if(!owner)throw Error('La sesión administrativa ha caducado. Vuelve a ingresar.');
   const isVideo=file.type.startsWith('video/');
   if(isVideo){
    const report=await inspectVideoUpload(file);
    if(report.warnings?.length){
     const advice='\n\nRecomendación Mega Prime: MP4 H.264 + AAC, hasta 1280 × 720, 24–30 FPS constantes y tamaño preferido de 12 MB o menos.\n\nPulsa Aceptar para continuar con la carga de este archivo o Cancelar para comprimirlo en tu computadora.';
     if(typeof window==='undefined'||typeof window.confirm!=='function')throw Error('El video necesita revisión antes de subirlo: '+report.warnings.join(' '));
     if(!window.confirm('AVISO DE OPTIMIZACIÓN\n\n'+report.warnings.join('\n')+advice))throw Error('Carga cancelada. Comprime el video y vuelve a seleccionarlo.');
    }
   }
   if(file.size>50*1024*1024)throw Error('El archivo supera el límite de 50 MB.');
   const uploadFile=window.MPDraftFiles?.copy?.(file)??await optimizeImageUpload(file);
   if(uploadFile.size>20*1024*1024)throw Error('El archivo supera el límite de 20 MB después de la optimización automática. Reduce sus dimensiones o comprímelo en tu computadora y vuelve a intentarlo.');
   const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','audio/mpeg':'mp3','audio/mp4':'m4a','audio/ogg':'ogg','audio/wav':'wav'}[uploadFile.type];
   if(session?.user?.id!==owner)throw Error('La sesión ha cambiado. Vuelve a seleccionar el archivo.');
   const path=owner+'/'+crypto.randomUUID()+'.'+ext;
   // Cada carga usa una ruta UUID nueva: permite caché del navegador de un año sin servir versiones obsoletas.
   await request('/storage/v1/object/media/'+path,{method:'POST',body:uploadFile,headers:{'Content-Type':uploadFile.type,'cache-control':'max-age=31536000'}});
   reportSize(file,uploadFile);
   return cfg.url+'/storage/v1/object/public/media/'+path;
  },
  async removeMediaObject(objectPath){const path=String(objectPath||'');const owner=String(session?.user?.id||'');if(!/^[0-9a-f-]{36}$/i.test(owner)||!new RegExp('^'+owner+'/[0-9a-f-]{36}\\.(?:webp|jpe?g|png|mp4|webm|mp3|m4a|ogg|wav)$','i').test(path))throw Error('La ruta del archivo no pertenece a esta sesión administrativa.');return request('/storage/v1/object/media/'+path,{method:'DELETE'});}
 };
})();
