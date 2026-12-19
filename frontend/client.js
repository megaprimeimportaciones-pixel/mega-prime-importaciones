/* Cliente REST: credenciales de sesión en sessionStorage, nunca en el repositorio. */
window.MP = (()=>{
 const cfg=window.MP_CONFIG;
 const key=document.documentElement.dataset.mpSession==='preliquidacion'?'mp_preliq_session_v1':'mp_session_v1';
 const storeEmail='megaprimeimportaciones@gmail.com';
 const calculatorEmail='megaprimeimportaciones+calculadora@gmail.com';
 let closing=false;let session=null;try{session=JSON.parse(sessionStorage.getItem(key)||'null')}catch{try{sessionStorage.removeItem(key)}catch{}}
 let publicContentCache=null,publicContentCacheAt=0,publicContentPromise=null,publicContentGeneration=0;
 const PUBLIC_CONTENT_TTL=120000;
 async function optimizeImageUpload(file){
  if(!file || !['image/jpeg','image/png','image/webp'].includes(file.type))return file;
  // En Node (pruebas automatizadas) no hay canvas del navegador; la conversión se ejecuta en navegadores reales.
  if(typeof document==='undefined'||typeof createImageBitmap!=='function')return file;
  let bitmap;
  try{
   bitmap=await createImageBitmap(file);
   const maxSide=1920,scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height));
   const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
   const needsResize=width!==bitmap.width||height!==bitmap.height;
   // Las imágenes ya WebP y pequeñas no necesitan otra compresión; todas las demás pasan por conversión.
   if(file.type==='image/webp'&&!needsResize&&file.size<=100*1024)return file;
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   const context=canvas.getContext('2d',{alpha:true});
   if(!context)throw Error('No se pudo preparar la imagen para convertirla a WebP.');
   context.drawImage(bitmap,0,0,width,height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.82));
   if(!blob||blob.type!=='image/webp')throw Error('El navegador no pudo generar el archivo WebP. No se subió la imagen original.');
   // Nunca se reemplaza una imagen por otra más pesada si no hubo reducción de dimensiones.
   if(!needsResize&&blob.size>=file.size)return file;
   const base=String(file.name||'imagen').replace(/\\.[^.]+$/,'')||'imagen';
   const optimized=new File([blob],base+'.webp',{type:'image/webp',lastModified:Date.now()});
   console.info('[MEGA PRIME] Imagen optimizada:',file.name,'→',optimized.name,Math.round(file.size/1024)+' KB → '+Math.round(optimized.size/1024)+' KB');
   return optimized;
  }catch(error){
   console.error('Falló la conversión automática a WebP.',error);
   throw error;
  }finally{bitmap?.close?.();}
 }
 // Los videos se validan y suben sin transcodificación en el navegador; requieren un procesador dedicado para compresión segura.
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
  const r=await fetch(cfg.url+path,{method,cache:'no-store',headers:{apikey:cfg.anonKey,...authorization,...(body instanceof Blob?{}:{'Content-Type':'application/json'}),...headers},body:body===undefined?undefined:body instanceof Blob?body:JSON.stringify(body)});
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
   await request('/storage/v1/object/product-documents/'+path,{method:'POST',body:file,headers:{'Content-Type':'application/pdf','x-upsert':'true','cache-control':'max-age=60'}});
   return {path,url:cfg.url+'/storage/v1/object/public/product-documents/'+path,name:String(file.name).slice(0,180),size:file.size,updatedAt:new Date().toISOString()};
  },
  async removeTechnicalDocument(objectPath){const path=String(objectPath||'');if(!/^products\/\d+(?:-model-[a-z0-9_-]+)?\.pdf$/i.test(path)&&!/^sections\/(supplier|company)\.pdf$/.test(path))throw Error('La ruta del PDF que se desea retirar no es válida.');if(!session?.user?.id)throw Error('La sesión administrativa ha caducado. Vuelve a ingresar.');return request('/storage/v1/object/product-documents/'+path,{method:'DELETE'});},
  async upload(file){
   const allowed=['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg','audio/wav'];
   if(!file||!allowed.includes(file.type))throw Error('Admite JPG, PNG, WEBP, MP4, WEBM o audio MP3, M4A, OGG, WAV.');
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
   const uploadFile=await optimizeImageUpload(file);
   if(uploadFile.size>20*1024*1024)throw Error('El archivo supera el límite de 20 MB después de la optimización automática. Reduce sus dimensiones o comprímelo en tu computadora y vuelve a intentarlo.');
   const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','audio/mpeg':'mp3','audio/mp4':'m4a','audio/ogg':'ogg','audio/wav':'wav'}[uploadFile.type];
   const path=session.user.id+'/'+crypto.randomUUID()+'.'+ext;
   // Cada carga usa una ruta UUID nueva: permite caché del navegador de un año sin servir versiones obsoletas.
   await request('/storage/v1/object/media/'+path,{method:'POST',body:uploadFile,headers:{'Content-Type':uploadFile.type,'cache-control':'max-age=31536000'}});
   return cfg.url+'/storage/v1/object/public/media/'+path;
  },
  async removeMediaObject(objectPath){const path=String(objectPath||'');const owner=String(session?.user?.id||'');if(!/^[0-9a-f-]{36}$/i.test(owner)||!new RegExp('^'+owner+'/[0-9a-f-]{36}\\.(?:webp|jpe?g|png|mp4|webm|mp3|m4a|ogg|wav)$','i').test(path))throw Error('La ruta del archivo no pertenece a esta sesión administrativa.');return request('/storage/v1/object/media/'+path,{method:'DELETE'});}
 };
})();
