(()=>{
 const days=[1,3,7];
 window.MP_stateExpiry=(choice,custom,original,now=Date.now())=>{if(choice==='keep')return original||null;if(choice==='permanent')return null;if(choice==='custom'){const date=new Date(custom);if(!Number.isFinite(+date)||+date<=now)throw Error('Elige una fecha futura para el vencimiento');return date.toISOString()}const n=Number(choice);if(!days.includes(n))throw Error('Elige una duración válida');return new Date(now+n*86400000).toISOString()};
 if(!document.getElementById('postsTab'))return;
 const make=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
 const tab=$('postsTab'),controls={};for(const id of ['postTitle','postBody','postMedia','postKind','postExpiry','postPublished','postPlatform','postExternal','postPinned','postSocialPreview','savePost','cancelPost','posts'])controls[id]=$(id);
 const status=make('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const file=make('input');file.id='statePreviewFile';file.type='file';file.accept='image/jpeg,image/png,image/webp,video/mp4,video/webm';file.setAttribute('aria-label','Seleccionar foto o video del estado');
 const audioFile=make('input');audioFile.id='statePreviewAudioFile';audioFile.type='file';audioFile.accept='audio/mpeg,audio/mp4,audio/ogg,audio/wav';audioFile.setAttribute('aria-label','Seleccionar audio para la foto');
 const audioURL=make('input');audioURL.id='statePreviewAudioURL';audioURL.type='url';audioURL.placeholder='https://…';const duration=make('select');duration.setAttribute('aria-label','Cuánto tiempo estará publicado');for(const [v,label]of [...days.map(n=>[String(n),n+(n===1?' día':' días')]),['permanent','Sin vencimiento'],['custom','Elegir fecha y hora'],['keep','Conservar vencimiento actual']]){const o=make('option',label);o.value=v;duration.append(o)}duration.value='7';
 const sheet=make('input');sheet.id='stateSheetURL';sheet.type='url';sheet.maxLength=2000;sheet.placeholder='https://…';
 const preview=make('div'),audioStep=make('section'),expires=make('p');preview.id='stateLegacyPreview';let id=null,originalExpiry=null,uploadedFile=null,uploadedAudio=null,busy=false;
 const field=(host,label,node)=>{const l=make('label',label);l.append(node);host.append(l)};
 tab.replaceChildren(make('h1','Crear y administrar estados'),make('p','Sube una foto o un video, escribe el texto y elige cuántos días estará publicado. Los videos permanentes se administran en Videos permanentes.'),status);
 const first=make('section');first.append(make('h2','1. Foto o video'));field(first,'Foto hasta 50 MB o video MP4/WEBM hasta 200 MB para optimizar. Objetivo de 3 MB, máximo final de 20 MB.',file);field(first,'Tipo de estado',controls.postKind);field(first,'Enlace del archivo (se completa al subirlo)',controls.postMedia);const upload=make('button','Subir foto o video');upload.type='button';first.append(upload,preview);
 const second=make('section');second.append(make('h2','2. Título y detalles del estado'));field(second,'Título de la foto o video',controls.postTitle);field(second,'Descripción o información técnica',controls.postBody);field(second,'Enlace HTTPS de ficha técnica o PDF (opcional)',sheet);controls.postBody.placeholder='Escribe la descripción, las medidas o las novedades de tu estado…';
 audioStep.append(make('h2','3. Audio para una foto (opcional)'),make('p','El audio se escucha con el reproductor al abrir la foto. No se integra dentro del archivo de imagen.'));field(audioStep,'Archivo de audio MP3, M4A, OGG o WAV',audioFile);field(audioStep,'Enlace del audio',audioURL);const removeAudio=make('button','Quitar audio');removeAudio.type='button';audioStep.append(removeAudio);
 const fourth=make('section');fourth.append(make('h2','4. Duración y publicación'));field(fourth,'¿Cuánto tiempo estará publicado?',duration);field(fourth,'Fecha y hora de vencimiento',controls.postExpiry);fourth.append(expires);field(fourth,'Publicado en la página',controls.postPublished);field(fourth,'Anclar este estado al principio',controls.postPinned);
 const external=make('details');external.append(make('summary','Opcional: enlazar una publicación de otra red'));field(external,'Procedencia',controls.postPlatform);field(external,'Enlace público externo',controls.postExternal);external.append(controls.postSocialPreview);
 const savedHeading=make('h2','Mis estados');savedHeading.id='savedStatesHeading';controls.savePost.textContent='Guardar estado';controls.cancelPost.textContent='Nuevo estado';tab.append(first,second,audioStep,fourth,external,controls.savePost,controls.cancelPost,savedHeading,controls.posts);
 duration.id='stateDuration';
 const editor=window.MP_mediaDraft?.(tab,'el estado',{
  scope:'posts',permission:'manage_posts',preview:'mp:state-preview',
  context:()=>({id,originalExpiry}),
  uploaded:f=>f===uploadedFile||f===uploadedAudio,
  restore:record=>{
   id=record.id;originalExpiry=record.originalExpiry;
   uploadedFile=uploadedAudio=null;
   kind();timing();
   status.textContent=id?'Cambios recuperados. Al guardar se actualizará este estado.':'Se recuperó tu estado sin guardar.';
  }
 });
 let loadToken=0;
 const sayLocal=(text,error=false)=>{status.textContent=text;status.style.color=error?'#ffb4ab':'#f4dba3';say(text)};
 function timing(){controls.postExpiry.parentElement.hidden=duration.value!=='custom';try{const d=MP_stateExpiry(duration.value,controls.postExpiry.value,originalExpiry);expires.textContent=d?'Vence: '+new Date(d).toLocaleString('es-EC'):'Permanecerá publicado hasta que lo retires.'}catch(e){expires.textContent=e.message}}
 duration.onchange=timing;controls.postExpiry.onchange=timing;
 function kind(){audioStep.hidden=controls.postKind.value!=='image'}controls.postKind.onchange=kind;
 file.onchange=()=>{uploadedFile=null;if(file.files[0]){controls.postKind.value=file.files[0].type.startsWith('video/')?'video':'image';kind();sayLocal('Archivo seleccionado. Completa el texto y pulsa Guardar estado.')}};
 audioFile.onchange=()=>{uploadedAudio=null};removeAudio.onclick=()=>{audioFile.value='';audioURL.value='';uploadedAudio=null;audioFile.dispatchEvent(new Event('change',{bubbles:true}));sayLocal('Audio retirado del borrador. Guarda el estado para aplicar el cambio.')};
 const safe=u=>{if(!u)return null;const v=new URL(u);if(v.protocol!=='https:'||v.username||v.password)throw Error('Los enlaces deben usar HTTPS');return v.href};
 async function mediaUpload(){window.MP_checkVideo(file);const f=file.files[0];if(f&&f!==uploadedFile){if(!['image/jpeg','image/png','image/webp','video/mp4','video/webm'].includes(f.type))throw Error('Selecciona una foto JPG, PNG, WEBP o video MP4, WEBM');sayLocal('Subiendo archivo… Espera sin cerrar esta pestaña.');const link=controls.postMedia.value,type=controls.postKind.value;
  const uploaded=await MP.upload(f);
  window.MPPremiumMedia?.resetUsage();
  if(f!==file.files[0]||link!==controls.postMedia.value||type!==controls.postKind.value)throw Error('Cambiaste la foto, el video o el enlace. Revisa la selección antes de guardar.');
  controls.postMedia.value=uploaded;uploadedFile=f;controls.postKind.value=f.type.startsWith('video/')?'video':'image';kind();editor?.persist()}preview.replaceChildren();if(controls.postMedia.value){const m=make(controls.postKind.value==='video'?'video':'img');m.src=safe(controls.postMedia.value);if(m.tagName==='VIDEO')m.controls=true;else m.alt=controls.postTitle.value;preview.append(m)}}
 const action=fn=>async()=>{if(busy)return;busy=true;controls.savePost.disabled=upload.disabled=true;try{await fn()}catch(e){sayLocal(e.message,true)}finally{busy=false;controls.savePost.disabled=upload.disabled=false}};
 upload.onclick=action(async()=>{if(!file.files[0])throw Error('Selecciona una foto o video');await mediaUpload();sayLocal('Archivo subido. Escribe el título y texto; después pulsa Guardar estado.')});
 function reset(){id=null;controls.posts.querySelector('.mp-media-selected')?.classList.remove('mp-media-selected');originalExpiry=null;uploadedFile=uploadedAudio=null;for(const k of ['postTitle','postBody','postMedia','postExpiry','postExternal'])controls[k].value='';file.value=audioFile.value=audioURL.value=sheet.value='';window.MP_resetVideo?.(file);controls.postKind.value='image';controls.postPlatform.value='web';controls.postPinned.checked=false;controls.postPublished.checked=true;duration.value='7';preview.replaceChildren();kind();timing();editor?.markSaved();window.dispatchEvent(new Event('mp:state-preview'))}
 controls.cancelPost.onclick=()=>{if(!busy&&(!editor||editor.canReplace())){reset();sayLocal('Nuevo estado: completa los cuatro pasos.')}};
 controls.savePost.onclick=action(async()=>{
  const account=MP.session?.user?.id;
  editor?.checkFiles();
  if(!controls.postTitle.value.trim())throw Error('Escribe el título del estado');
  // Verificar antes de subir y leer nuevamente al terminar por si el usuario
  // ha seguido completando el formulario durante la transferencia.
  MP_stateExpiry(duration.value,controls.postExpiry.value,originalExpiry);safe(sheet.value.trim());
  await mediaUpload();if(controls.postKind.value==='image'&&audioFile.files[0]&&audioFile.files[0]!==uploadedAudio){if(!audioFile.files[0].type.startsWith('audio/'))throw Error('Selecciona un archivo de audio');sayLocal('Subiendo audio…');const sound=audioFile.files[0],link=audioURL.value;
   const uploaded=await MP.upload(sound);
   if(sound!==audioFile.files[0]||link!==audioURL.value||controls.postKind.value!=='image')throw Error('Cambiaste el audio o el tipo de estado. Revisa la selección antes de guardar.');
   audioURL.value=uploaded;uploadedAudio=sound;editor?.persist();
  }
  if(!controls.postTitle.value.trim())throw Error('Escribe el título del estado');
  const expiration=MP_stateExpiry(duration.value,controls.postExpiry.value,originalExpiry),sheetUrl=safe(sheet.value.trim());
  const sent=editor?.snapshot();
  const data={title:controls.postTitle.value.trim(),body:controls.postBody.value,media:safe(controls.postMedia.value),kind:controls.postKind.value,published:controls.postPublished.checked,expires_at:expiration,external_url:safe(controls.postExternal.value),platform:controls.postPlatform.value,pinned:controls.postPinned.checked,audio_url:controls.postKind.value==='image'?safe(audioURL.value):null,sheet_url:sheetUrl};
  if(!account||account!==MP.session?.user?.id)return;
  const rows=id?await MP.update('posts',id,data):await MP.insert('posts',data);
  if(account!==MP.session?.user?.id)return;
  if(!id)id=rows?.[0]?.id||null;
  window.MPPremiumMedia?.notifyStories();
  originalExpiry=expiration;editor?.markSaved(sent);
  if(!editor?.changed()){duration.value='keep';editor?.markSaved()}
  timing();sayLocal(editor?.changed()?'Estado guardado. Hay cambios posteriores sin guardar.':data.published?'Estado publicado. '+expires.textContent:'Estado guardado como borrador.');await window.MP_renderStates();
 });
 function editState(p){
  if(busy)return false;
  if(id===p.id&&editor?.changed())return true;
  if(editor&&!editor.canReplace())return false;
  id=p.id;originalExpiry=p.expires_at;uploadedFile=uploadedAudio=null;file.value=audioFile.value='';window.MP_resetVideo?.(file);controls.postTitle.value=p.title;controls.postBody.value=p.body||'';controls.postMedia.value=p.media||'';controls.postKind.value=p.kind||'image';controls.postPublished.checked=p.published;controls.postPinned.checked=p.pinned;controls.postPlatform.value=p.platform||'web';controls.postExternal.value=p.external_url||'';audioURL.value=p.audio_url||'';sheet.value=p.sheet_url||'';duration.value='keep';kind();timing();editor?.markSaved();sayLocal('Editando estado guardado: '+p.title+'. Guarda para aplicar los cambios.');window.dispatchEvent(new Event('mp:state-preview'))}
 async function deleteState(p){if(!busy&&confirm('¿Eliminar este estado y sus comentarios?')){await MP.remove('posts',p.id);window.MPPremiumMedia?.notifyStories();if(id===p.id)reset();await MP_renderStates()}}
 window.MP_renderStates=async()=>{
  const token=++loadToken;
  const rows=await MP.table('posts','?order=pinned.desc,created_at.desc');
  if(token!==loadToken)return;
  controls.posts.replaceChildren();if(window.MP_renderMediaGallery){MP_renderMediaGallery({host:controls.posts,rows,selectedId:id,story:true,edit:editState,remove:p=>run(()=>deleteState(p))(),refresh:run(()=>MP_renderStates())})}else for(const p of rows){const a=make('article');a.append(make('h3',p.title),make('p',p.body),make('p',(p.published?'Publicado':'Borrador')+' · '+(p.expires_at?(Date.parse(p.expires_at)<=Date.now()?'Vencido: ':'Vence: ')+new Date(p.expires_at).toLocaleString('es-EC'):'Sin vencimiento')));a.append(button('Editar texto, archivo o duración',()=>editState(p)),button('Eliminar estado',()=>deleteState(p)));controls.posts.append(a)}};

 window.addEventListener('mp:session-locked',()=>{
  ++loadToken;
  reset();status.textContent='';controls.posts.replaceChildren();
 });
 reset();
})();
