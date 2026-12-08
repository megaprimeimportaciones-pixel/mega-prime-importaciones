/* Cliente REST: credenciales de sesión en sessionStorage, nunca en el repositorio. */
window.MP = (()=>{
 const cfg=window.MP_CONFIG;
 const key=document.documentElement.dataset.mpSession==='preliquidacion'?'mp_preliq_session_v1':'mp_session_v1';
 const storeEmail='megaprimeimportaciones@gmail.com';
 const calculatorEmail='megaprimeimportaciones+calculadora@gmail.com';
 let closing=false;let session=null;try{session=JSON.parse(sessionStorage.getItem(key)||'null')}catch{try{sessionStorage.removeItem(key)}catch{}}
 async function optimizeImageUpload(file){
  if(!file || !file.type.startsWith('image/') || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size<500*1024 || typeof createImageBitmap!=='function') return file;
  let bitmap;
  try{
   bitmap=await createImageBitmap(file);
   const maxSide=1920,scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height));
   const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
   const needsResize=width!==bitmap.width||height!==bitmap.height;
   const shouldReencode=file.type!=='image/webp'||file.size>1024*1024||needsResize;
   if(!shouldReencode)return file;
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   const context=canvas.getContext('2d',{alpha:true});if(!context)return file;
   context.drawImage(bitmap,0,0,width,height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.84));
   if(!blob || blob.size>=file.size)return file;
   const base=String(file.name||'imagen').replace(/\\.[^.]+$/,'')||'imagen';
   return new File([blob],base+'.webp',{type:'image/webp',lastModified:Date.now()});
  }catch(error){console.warn('No se pudo optimizar la imagen; se subirá el original.',error);return file;}
  finally{bitmap?.close?.();}
 }
 // Los videos se validan y suben sin transcodificación en el navegador; requieren un procesador dedicado para compresión segura.
 async function request(path,{method='GET',body,auth=true,headers={}}={}){
  if(!cfg.url||!cfg.anonKey)throw Error('Configura frontend/config.js con URL y clave pública de Supabase.');
  const authorization=auth&&session?{Authorization:'Bearer '+session.access_token}:cfg.anonKey.startsWith('eyJ')?{Authorization:'Bearer '+cfg.anonKey}:{};
  const r=await fetch(cfg.url+path,{method,cache:'no-store',headers:{apikey:cfg.anonKey,...authorization,...(body instanceof Blob?{}:{'Content-Type':'application/json'}),...headers},body:body===undefined?undefined:body instanceof Blob?body:JSON.stringify(body)});
  const data=await r.text(); let v;try{v=JSON.parse(data)}catch{v=data}
  if(!r.ok){const detail=v?.message||v?.error_description||v?.error||'Error '+r.status;
   if(path.startsWith('/auth/v1/token')&&v?.error_code==='invalid_credentials')throw Error('Usuario o contraseña incorrectos');
   throw Error(detail);
  }
  return v;
 }
 function store(s){if(closing&&s)return;session=s; s?sessionStorage.setItem(key,JSON.stringify(s)):sessionStorage.removeItem(key)}
 function endSession(){const previous=session;closing=true;store(null);if(!previous)return Promise.resolve();return fetch(cfg.url+'/auth/v1/logout?scope=local',{method:'POST',keepalive:true,headers:{apikey:cfg.anonKey,Authorization:'Bearer '+previous.access_token}}).then(()=>undefined).catch(()=>undefined)}
 return {request,endSession,acceptRecovery(s){closing=false;store(s)},get session(){return session},store,
  // La calculadora conserva una cuenta de Auth propia con entrega al mismo buzón.
  preliquidationAuthEmail(value){const email=value.trim().toLowerCase();return email===storeEmail?calculatorEmail:email},
  preliquidationDisplayEmail(email){return email===calculatorEmail?storeEmail:email},
  async login(email,password){closing=false;const s=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email:email.trim().toLowerCase(),password},auth:false});store(s);return s},
  async refresh(){if(!session||closing)return;const previous=session;const s=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:previous.refresh_token},auth:false});if(session===previous&&!closing)store(s)},
  async logout(){const pending=endSession();location.reload();await pending},
  async recovery(email){return request('/auth/v1/recover?redirect_to='+encodeURIComponent(cfg.siteUrl+'/panel.html'),{method:'POST',body:{email},auth:false})},
  async table(name,query=''){const rows=await request('/rest/v1/'+name+query);if(!Array.isArray(rows))throw Error('No se pudo cargar la lista de '+name+'. La respuesta del servidor no es válida.');return rows},
  async publicTable(name,query=''){const rows=await request('/rest/v1/'+name+query,{auth:false});if(!Array.isArray(rows))throw Error('No se pudo cargar la lista pública de '+name+'. La respuesta del servidor no es válida.');return rows},
  async insert(name,body){return request('/rest/v1/'+name,{method:'POST',body,headers:{Prefer:'return=representation'}})},
  async update(name,id,body){return request('/rest/v1/'+name+'?id=eq.'+encodeURIComponent(id),{method:'PATCH',body})},
  async remove(name,id){return request('/rest/v1/'+name+'?id=eq.'+encodeURIComponent(id),{method:'DELETE'})},
  async manage(body){try{const result=await request('/functions/v1/manage-users',{method:'POST',body});if(body.action==='sessions'){if(!Array.isArray(result))throw Error('La función manage-users contiene un código incorrecto. Reemplaza el ejemplo en Supabase y vuelve a publicarla.');return result}if(!result||result.ok!==true)throw Error('La función manage-users no confirmó la operación. Reemplaza el código de ejemplo en Supabase; no se confirmó ningún cambio de usuario.');return result}catch(e){if(/failed to fetch|networkerror|load failed|function.*not found|requested function does not exist/i.test(e.message))throw Error('No se pudo conectar al servicio de usuarios de Supabase. Revisa el despliegue de manage-users.');throw e}},
  async upload(file){
   const allowed=['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg','audio/wav'];
   if(!file||!allowed.includes(file.type))throw Error('Admite JPG, PNG, WEBP, MP4, WEBM o audio MP3, M4A, OGG, WAV.');
   const isVideo=file.type.startsWith('video/');
   if(isVideo&&file.size>25*1024*1024)throw Error('El video supera 25 MB. Exporta MP4 H.264 a 720p, 24–30 fps y 1.5–2.5 Mbps para reducirlo antes de subirlo.');
   if(file.size>50*1024*1024)throw Error('El archivo supera el límite de 50 MB.');
   const uploadFile=await optimizeImageUpload(file);
   const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','audio/mpeg':'mp3','audio/mp4':'m4a','audio/ogg':'ogg','audio/wav':'wav'}[uploadFile.type];
   const path=session.user.id+'/'+crypto.randomUUID()+'.'+ext;
   await request('/storage/v1/object/media/'+path,{method:'POST',body:uploadFile,headers:{'Content-Type':uploadFile.type}});
   return cfg.url+'/storage/v1/object/public/media/'+path;
  }
 };
})();
