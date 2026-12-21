// Galerías de registros guardados; seleccionar no publica ni vuelve a subir archivos.
(()=>{
 const make=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
 const safe=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
 // Guardar los controles del editor y el registro que se está modificando.
 // El buscador de la galería y los archivos ya subidos quedan fuera.
 window.MP_mediaDraft=(tab,label,options)=>{
  const {scope,permission,context,restore,uploaded,preview}=options;
  const fields=[...tab.querySelectorAll('input,textarea,select')].filter(field=>field.id&&!field.closest('.mp-video-admin-browser'));
  const read=field=>field.type==='file'?field.files[0]:field.type==='checkbox'?field.checked:field.value;
  const snapshot=()=>fields.map(read);
  let saved=snapshot(),restored=false,active=false;
  const attachments=new Map();
  const changed=()=>restored||fields.some((field,index)=>read(field)!==saved[index]);
  const allowed=()=>!!MP.session?.user?.id&&!!window.MP_can?.(permission);
  function discard(){
   attachments.clear();
   if(active&&allowed())window.MPDrafts?.clear(scope);
   active=false;
  }
  function persist(event){
   if(!window.MPDrafts||!allowed()||(event&&!fields.includes(event.target)))return;
   if(!changed()){discard();return}
   const values={},files={};
   for(const field of fields){
    const value=read(field);
    if(field.type!=='file'){values[field.id]=value;continue}
    // Conservar la referencia mientras se recupera el archivo. Al escribir
    // otro campo no se debe sustituir el archivo por una selección vacía.
    let item=attachments.get(field);
    if(item?.pending&&event?.target!==field){files[field.id]=item.ref;continue}
    const local=value&&!uploaded(value);
    if(item&&(!local||item.file!==value)){
     window.MPDrafts.file(scope,item.ref.key,null);
     attachments.delete(field);
     item=null;
    }
    if(!local)continue;
    if(!item){
     const ref={key:field.id+'-'+crypto.getRandomValues(new Uint32Array(3)).join('-')};
     item={file:value,ref};
     attachments.set(field,item);
     window.MPDrafts.file(scope,ref.key,value);
    }
    // El optimizador intercepta change hasta terminar la conversión local.
    if(event?.target===field&&value.type.startsWith('video/'))item.ref.preparing=event.type==='input';
    files[field.id]=item.ref;
   }
   active=true;
   window.MPDrafts.save(scope,{record:context(),values,files});
  }
  async function recoverFile(field,ref){
   const account=MP.session.user.id,item={pending:true,ref};
   attachments.set(field,item);
   const current=()=>account===MP.session?.user?.id&&allowed()&&attachments.get(field)===item&&!read(field);
   try{
    const file=await window.MPDrafts.readFile(scope,ref.key);
    if(!current())return;
    if(!file)throw Error();
    const transfer=new DataTransfer();
    transfer.items.add(file);
    field.files=transfer.files;
    if(!read(field))throw Error();
    item.file=read(field);
    item.pending=false;
    if(ref.preparing)field.dispatchEvent(new Event('change',{bubbles:true}));
    if(!tab.hidden)window.dispatchEvent(new Event(preview));
   }catch{
    if(!current())return;
    item.failed=true;
    say('Se recuperó el texto de '+label+'. Vuelve a seleccionar el archivo pendiente antes de guardar.');
   }
  }
  window.MPDrafts?.register(scope,{allowed,restore(data){
   if(!data?.values||!data.record)return;
   restored=active=true;
   attachments.clear();
   for(const field of fields){
    const value=data.values[field.id];
    if(field.type==='file'){
     const ref=data.files?.[field.id];
     if(ref?.key)recoverFile(field,ref);
    }else if(field.type==='checkbox')field.checked=value===true;
    else if(typeof value==='string')field.value=value;
   }
   restore(data.record);
   if(!tab.hidden)window.dispatchEvent(new Event(preview));
  }});
  tab.addEventListener('input',persist);
  tab.addEventListener('change',persist);
  window.addEventListener('mp:session-locked',()=>{active=restored=false;attachments.clear()});
  window.addEventListener('beforeunload',event=>{
   if(MP.session&&!document.getElementById('workspace').hidden&&changed()&&!window.MPDrafts?.safe(scope)){
    event.preventDefault();event.returnValue='';
   }
  });
  return {
   snapshot,changed,persist,
   checkFiles(){
    for(const item of attachments.values())if(item.pending)throw Error(item.failed?
     'Vuelve a seleccionar el archivo pendiente antes de guardar.':'Espera mientras se recupera el archivo del borrador.');
   },
   markSaved:(values=snapshot())=>{
    saved=values;restored=false;
    if(changed())persist();else discard();
   },
   canReplace:()=>!changed()||confirm('Hay cambios sin guardar en '+label+'. ¿Descartarlos para continuar?')
  };
 };
 window.MP_mediaState=(row,isStory,now=Date.now())=>!row.published?'Borrador':isStory&&row.expires_at&&Date.parse(row.expires_at)<=now?'Vencido':isStory?'Estado actual · Publicado':(row.media_kind==='image'?'Foto activa':'Video activo')+' · Permanente';
 window.MP_renderMediaGallery=({host,rows,story=false,headingText,edit,remove,refresh,selectedId})=>{
  const tab=document.getElementById(story?'postsTab':'videosTab');if(!tab)return;if(story){const oldHeading=document.getElementById('savedStatesHeading');if(oldHeading)oldHeading.hidden=true;}
  let panel=document.getElementById(story?'savedStoriesGallery':'savedVideosGallery');
  if(!panel){panel=make('div');panel.id=story?'savedStoriesGallery':'savedVideosGallery';panel.className='mp-saved-media-panel';const anchor=tab.querySelector('.mp-media-editor-layout')||(story?tab.querySelector('section'):document.getElementById('videoTitle')?.closest('label'));if(anchor)anchor.before(panel);else tab.prepend(panel)}
  const heading=make('h2',headingText||(story?'Estados actuales y guardados':'Videos activos y permanentes')),summary=make('p');
  const active=rows.filter(r=>r.published&&(!story||!r.expires_at||Date.parse(r.expires_at)>Date.now())).length;
  summary.textContent=active+' '+(story?'estados actuales':'publicaciones visibles')+' · '+rows.filter(r=>!r.published).length+' borradores'+(story?' · '+rows.filter(r=>r.published&&r.expires_at&&Date.parse(r.expires_at)<=Date.now()).length+' vencidos':'')+(story?'':' en esta página');
  const help=make('p','Pulsa una miniatura o «Abrir y editar» para cargar el archivo, el título y el texto en la vista previa y el editor.');
  const reload=make('button','Actualizar galería');reload.type='button';reload.onclick=refresh;
  panel.replaceChildren(heading,summary,help,reload,host);host.className='mp-saved-media-grid';host.replaceChildren();
  if(!rows.length){host.append(make('p',story?'Todavía no hay estados guardados.':'Todavía no hay videos guardados.'));return}
  for(const row of rows){
   const card=make('article');card.className='mp-saved-media-card';card.dataset.mediaId=row.id;
   if(row.id===selectedId)card.classList.add('mp-media-selected');
   const open=make('button');open.type='button';open.className='mp-saved-media-open';open.setAttribute('aria-label','Abrir y editar '+row.title);
   const thumb=make('div');thumb.className='mp-saved-media-thumbnail';const value=safe(story?row.media:row.url),poster=safe(row.poster),video=story?row.kind==='video':row.media_kind!=='image';
   // La galería administrativa usa portadas estáticas; nunca precarga archivos MP4 solo para dibujar miniaturas.
   if(poster||value&&row.source!=='external'&&!video){const media=make('img');media.src=poster||value;media.alt='';media.loading='lazy';media.decoding='async';media.addEventListener('error',()=>{thumb.replaceChildren(make('span',video?'▶ Video guardado':'Imagen guardada'))});thumb.append(media)}else thumb.append(make('span',row.source==='external'?'↗ Video externo':video?'▶ Video guardado':'Sin archivo multimedia'));
   if(video)thumb.append(make('span','▶'));
   open.append(thumb,make('strong',row.title));
   const state=make('p',MP_mediaState(row,story));state.className='mp-saved-media-state';
   const select=()=>{if(edit(row)===false)return;for(const node of host.children)node.classList.remove('mp-media-selected');card.classList.add('mp-media-selected');const editor=tab.querySelector('.mp-media-editor-layout');editor?.scrollIntoView({behavior:'smooth',block:'start'})};
   open.onclick=select;const editButton=make('button','Abrir y editar');editButton.type='button';editButton.onclick=select;
   const deleteButton=make('button',story?'Eliminar estado':'Eliminar publicación');deleteButton.type='button';deleteButton.onclick=()=>remove(row);
   card.append(open,state,make('p',story?row.body:row.description));if(story&&row.expires_at)card.append(make('p','Vencimiento: '+new Date(row.expires_at).toLocaleString('es-EC')));card.append(editButton,deleteButton);if(!story)card.append(make('p',(row.group_name||'Novedades')+' › '+(row.subgroup_name||'General')+(row.featured?' · Principal en portada':'')));host.append(card);
  }
 };
})();
