/* Cliente REST: credenciales de sesión en sessionStorage, nunca en el repositorio. */
window.MP = (()=>{
 const cfg=window.MP_CONFIG, key='mp_session_v1';
 const storeEmail='megaprimeimportaciones@gmail.com';
 const calculatorEmail='megaprimeimportaciones+calculadora@gmail.com';
 let closing=false;let session=null;try{session=JSON.parse(sessionStorage.getItem(key)||'null')}catch{try{sessionStorage.removeItem(key)}catch{}}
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
  preliquidationAuthEmail(value){const email=String(value||'').trim().toLowerCase();return email===storeEmail?calculatorEmail:email},
  preliquidationDisplayEmail(email){return email===calculatorEmail?storeEmail:email},
  async login(email,password){closing=false;const s=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email:email.trim().toLowerCase(),password},auth:false});store(s);return s},
  async refresh(){if(!session||closing)return;const previous=session;const s=await request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:previous.refresh_token},auth:false});if(session===previous&&!closing)store(s)},
  async logout(){const pending=endSession();location.reload();await pending},
  async recovery(email){return request('/auth/v1/recover?redirect_to='+encodeURIComponent(cfg.siteUrl+'/panel.html'),{method:'POST',body:{email},auth:false})},
  async table(name,query=''){const rows=await request('/rest/v1/'+name+query);if(!Array.isArray(rows))throw Error('No se pudo cargar la lista de '+name+'. La respuesta del servidor no es válida.');return rows},
  async insert(name,body){return request('/rest/v1/'+name,{method:'POST',body,headers:{Prefer:'return=representation'}})},
  async update(name,id,body){return request('/rest/v1/'+name+'?id=eq.'+encodeURIComponent(id),{method:'PATCH',body})},
  async remove(name,id){return request('/rest/v1/'+name+'?id=eq.'+encodeURIComponent(id),{method:'DELETE'})},
  async manage(body){try{const result=await request('/functions/v1/manage-users',{method:'POST',body});if(body.action==='sessions'){if(!Array.isArray(result))throw Error('La función manage-users contiene un código incorrecto. Reemplaza el ejemplo en Supabase y vuelve a publicarla.');return result}if(!result||result.ok!==true)throw Error('La función manage-users no confirmó la operación. Reemplaza el código de ejemplo en Supabase; no se confirmó ningún cambio de usuario.');return result}catch(e){if(/failed to fetch|networkerror|load failed|function.*not found|requested function does not exist/i.test(e.message))throw Error('No se pudo conectar al servicio de usuarios de Supabase. Revisa el despliegue de manage-users.');throw e}},
  async optimizeImage(file){
   if(!file.type.startsWith('image/'))return file;
   try{
    let bitmap;
    if('createImageBitmap' in window) bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
    else {
     const source=URL.createObjectURL(file),img=new Image();
     try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=source});bitmap=img}
     finally{URL.revokeObjectURL(source)}
    }
    const width=bitmap.width||bitmap.naturalWidth,height=bitmap.height||bitmap.naturalHeight;
    if(!width||!height)throw Error('No se pudieron leer las dimensiones de la imagen.');
    const scale=Math.min(1,1920/Math.max(width,height)),w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)throw Error('El navegador no permite optimizar esta imagen.');
    ctx.drawImage(bitmap,0,0,w,h);if(bitmap.close)bitmap.close();
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.82));
    if(!blob)throw Error('No se pudo convertir la imagen a WebP.');
    if(blob.size>=file.size&&scale===1)return file;
    return new File([blob],file.name.replace(/\\.[^.]+$/,'')+'.webp',{type:'image/webp',lastModified:Date.now()});
   }catch(error){console.warn('[MEGA PRIME] No se pudo optimizar la imagen; se conserva el original.',error);return file}
  },
  async upload(file){
   if(!['image/jpeg','image/png','image/webp','video/mp4','video/webm','audio/mpeg','audio/mp4','audio/ogg','audio/wav'].includes(file.type)||file.size>52428800)throw Error('Admite JPG, PNG, WEBP, MP4, WEBM o audio MP3, M4A, OGG, WAV hasta 50 MB.');
   const originalSize=file.size;file=await this.optimizeImage(file);
   if(file.size>52428800)throw Error('El archivo supera el límite de 50 MB.');
   const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','audio/mpeg':'mp3','audio/mp4':'m4a','audio/ogg':'ogg','audio/wav':'wav'}[file.type];
   const path=session.user.id+'/'+crypto.randomUUID()+'.'+ext;
   await request('/storage/v1/object/media/'+path,{method:'POST',body:file,headers:{'Content-Type':file.type,'x-upsert':'false'}});
   const saved=cfg.url+'/storage/v1/object/public/media/'+path;
   if(file.type==='image/webp'&&file.size<originalSize)console.info('[MEGA PRIME] Imagen optimizada:',Math.round((1-file.size/originalSize)*100)+'% menos peso.');
   return saved
  }
 };
})();
