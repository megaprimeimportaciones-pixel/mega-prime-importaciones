(()=> {
 const $=id=>document.getElementById(id),make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const state={rows:[],selected:new Set(),busy:false};
 const tab=make('section');tab.id='videoManagementTab';tab.className='tab';tab.hidden=true;
 const heading=make('h1','Administración central de videos');
 const intro=make('p','Consulta y administra los videos permanentes, estados y video tutorial desde un solo lugar. Las fotografías y fichas PDF no se incluyen en estas acciones.');
 const status=make('p');status.id='videoManagementStatus';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const summary=make('div');summary.className='mp-video-management-summary';
 const toolbar=make('div');toolbar.className='mp-video-management-toolbar';
 const refresh=make('button','Actualizar lista');refresh.type='button';
 const selectAll=make('button','Seleccionar todos');selectAll.type='button';
 const removeSelected=make('button','Eliminar seleccionados');removeSelected.type='button';
 const removeAll=make('button','Eliminar todos los videos');removeAll.type='button';removeAll.className='danger';
 const list=make('div');list.className='mp-video-management-list';
 toolbar.append(refresh,selectAll,removeSelected,removeAll);tab.append(heading,intro,status,summary,toolbar,list);
 document.getElementById('workspace')?.append(tab);
 const nav=document.querySelector('#workspace nav');
 const managerButton=nav?.querySelector('[data-tab="videoManagementTab"]');managerButton?.addEventListener('click',()=>{if(window.MP_can&&!MP_can('manage_videos'))return;for(const t of document.querySelectorAll('#workspace .tab'))t.hidden=t.id!=='videoManagementTab';window.MP_videoManagementLoad?.()});
 const setStatus=(s,bad=false)=>{status.textContent=s;status.style.color=bad?'#ff9b91':''};
 const pathFrom=url=>{try{const u=new URL(url);if(u.origin!==new URL(window.MP_CONFIG.url).origin)return '';const marker='/storage/v1/object/public/media/';const i=u.pathname.indexOf(marker);return i!==0||!/(?:\.mp4|\.webm)$/i.test(u.pathname)?'':decodeURIComponent(u.pathname.slice(marker.length))}catch{return ''}};
 const add=(type,row,url,title,when)=>{if(!url||!/^https:\/\//i.test(url))return;state.rows.push({key:type+':'+row.id,type,id:row.id,url,title:title||'Video sin título',when:when||'',path:pathFrom(url)})};
 function updateSelection(){
  summary.textContent=state.rows.length+' registros de video detectados · '+state.selected.size+' seleccionados.';
  removeSelected.disabled=!state.selected.size;
 }
 function draw(){
  list.replaceChildren();
  list.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;width:100%;max-width:100%;min-width:0;align-items:stretch';
  updateSelection();
  for(const r of state.rows){
   const card=make('div');card.className='mp-video-management-item';
   card.style.cssText='display:flex;align-items:center;gap:12px;width:100%;min-width:0;max-width:100%;padding:14px;border:1px solid #485861;border-radius:10px;background:#14232b;box-sizing:border-box;overflow:hidden';
   const check=make('input');check.type='checkbox';check.setAttribute('aria-label','Seleccionar '+r.title);check.checked=state.selected.has(r.key);check.style.cssText='flex:0 0 20px;width:20px;height:20px;margin:0';check.onchange=()=>{check.checked?state.selected.add(r.key):state.selected.delete(r.key);updateSelection()};
   const details=make('div');details.className='mp-video-management-details';details.style.cssText='display:flex;flex-direction:column;gap:5px;flex:1 1 auto;width:0;min-width:0;overflow:hidden';
   const title=make('strong',r.title);title.style.cssText='display:block;font-size:15px;line-height:1.35;overflow-wrap:anywhere;word-break:break-word';
   details.append(title);
   const preview=make('video');preview.preload='none';preview.src=r.url;preview.controls=true;preview.playsInline=true;preview.setAttribute('aria-label','Vista previa de '+r.title);
   preview.style.cssText='display:block;width:400px;height:200px;max-width:100%;aspect-ratio:2/1;object-fit:contain;background:#050b0f;border:1px solid #35454e;border-radius:8px;margin-top:10px';
   details.style.width='100%';details.style.flex='1 1 100%';
   card.style.flexDirection='column';card.style.alignItems='stretch';
   const head=make('div');head.style.cssText='display:flex;align-items:center;gap:10px;min-width:0';head.append(check,title);
   details.replaceChildren(preview);
   card.append(head,details);list.append(card);
  }
  if(!state.rows.length)list.append(make('p','No se encontraron videos en los registros consultados.'));
  removeAll.disabled=!state.rows.length;
  if(window.matchMedia('(max-width:760px)').matches)list.style.gridTemplateColumns='minmax(0,1fr)';
 }
 async function load(){
  if(state.busy||!window.MP_can?.('manage_videos'))return;const owner=MP.session?.user?.id;if(!owner)return;state.busy=true;setStatus('Consultando videos…');
  try{
   const [videos,posts,content]=await Promise.all([
    MP.table('videos','?select=id,title,url,created_at,media_kind&media_kind=eq.video&order=created_at.desc&limit=500'),
    window.MP_can('manage_posts')?MP.table('posts','?select=id,title,media,kind,created_at&kind=eq.video&order=created_at.desc&limit=500'):[],
    window.MP_can('edit_content')?MP.table('content','?id=eq.1&select=config'):[]
   ]);
   if(owner!==MP.session?.user?.id||!window.MP_can?.('manage_videos'))return;
   // No dar por seleccionado un archivo distinto que reemplazó al anterior.
   const selected=new Map(state.rows.filter(row=>state.selected.has(row.key)).map(row=>[row.key,row.url]));
   state.rows=[];
   for(const r of videos)add('videos',r,r.url,r.title,r.created_at);
   if(window.MP_can?.('manage_posts'))for(const r of posts)add('posts',r,r.media,r.title,r.created_at);
   const cfg=content?.[0]?.config||{},guide=cfg.videoLibrary||{};
   if(window.MP_can?.('edit_content')&&guide.guideUrl)add('guide',{id:'guide'},guide.guideUrl,guide.guideTitle||'Video tutorial','Configuración de la tienda');
   state.selected=new Set(state.rows.filter(row=>selected.get(row.key)===row.url).map(row=>row.key));
   draw();setStatus('Lista actualizada. La eliminación de registros y archivos se procesa por separado para evitar borrar documentos ajenos.');return true;
  }catch(e){setStatus('No se pudo cargar la administración de videos: '+e.message,true)}
  finally{state.busy=false}
 }
 async function deleteRows(rows){
  const account=MP.session?.user?.id;
  for(const r of rows){
   const permission=r.type==='guide'?'edit_content':r.type==='posts'?'manage_posts':'manage_videos';
   if(!account||account!==MP.session?.user?.id||!window.MP_can?.(permission))throw Error('Cambió la sesión o el permiso de edición.');
   if(r.type==='videos'||r.type==='posts'){
    const field=r.type==='videos'?'url':'media';
    const kind=r.type==='videos'?'media_kind':'kind';
    const endpoint='/rest/v1/'+r.type+'?id=eq.'+encodeURIComponent(r.id)+'&'+kind+'=eq.video&'+field+'=eq.'+encodeURIComponent(r.url);
    const deleted=await MP.request(endpoint,{method:'DELETE',headers:{Prefer:'return=representation'}});
    if(!Array.isArray(deleted)||deleted.length!==1)throw Error('La publicación cambió. Actualiza la lista antes de eliminar.');
    if(r.type==='videos')state.changedVideos=true;
    else state.changedPosts=true;
   }
   else if(r.type==='guide'){
    const rows=await MP.table('content','?id=eq.1&select=config,revision');
    const current=rows[0];if(!current)throw Error('No se encontró la configuración publicada.');
    if(account!==MP.session?.user?.id||r.url!==current.config?.videoLibrary?.guideUrl)throw Error('La guía cambió. Actualiza la lista antes de eliminar.');
    const config=structuredClone(current.config);config.videoLibrary={...(config.videoLibrary||{}),guideEnabled:false,guideUrl:''};
    await MP.request('/rest/v1/rpc/publish_content',{method:'POST',body:{payload:config,expected_revision:current.revision,description:'Retirar video tutorial desde administración multimedia'}});
   }
  }
  // Se evalúan todos los usos tras el último cambio. Nunca borrar un objeto si
  // sigue en otra publicación, en la guía o si no se pudieron leer las referencias.
  const candidates=new Set(rows.map(r=>r.path).filter(Boolean));
  if(!candidates.size)return 0;
  const safe=await window.MP_unusedMedia?.(candidates);
  let kept=candidates.size;
  for(const path of safe||[]){
   if(account!==MP.session?.user?.id||!window.MP_can?.('upload_media'))break;
   try{await MP.removeMediaObject(path);kept--}catch{}
  }
  window.MPPremiumMedia?.resetUsage();
  return kept;
 }
 async function removeBatch(rows,all=false){
  if(state.busy||!rows.length)return;
  const label=all?'todos los videos detectados':rows.length+' videos seleccionados';
  if(!confirm('¿Eliminar '+label+'? Esta acción retira las publicaciones y puede eliminar los archivos multimedia asociados. No afecta fotografías ni fichas PDF.'))return;
  state.busy=true;setStatus('Eliminando videos…');
  let error,kept;
  try{kept=await deleteRows(rows)}catch(e){error=e}
  finally{
   state.busy=false;
   if(state.changedPosts){state.changedPosts=false;window.MPPremiumMedia?.notifyStories()}
   if(state.changedVideos){state.changedVideos=false;window.MP_notifyVideoChange?.()}
  }
  // Volver a consultar después de soltar el bloqueo, incluso si hubo un fallo parcial.
  const updated=await load();
  if(error)setStatus('La operación se detuvo. '+error.message,true);
  else if(updated)setStatus('Publicaciones retiradas.'+(kept?' Archivos conservados por referencias compartidas o permisos de acceso: '+kept+'.':''));
 }
 refresh.onclick=()=>load();selectAll.onclick=()=>{state.selected=new Set(state.rows.map(r=>r.key));draw()};
 removeSelected.onclick=()=>removeBatch(state.rows.filter(r=>state.selected.has(r.key)));
 removeAll.onclick=()=>removeBatch([...state.rows],true);
 window.MP_videoManagementLoad=load;
 window.addEventListener('mp:session-locked',()=>{state.selected.clear();state.rows=[];list.replaceChildren();updateSelection()});
 window.addEventListener('mp:permissions',()=>{if(window.MP_can&&!MP_can('manage_videos')){tab.hidden=true;return}const b=nav?.querySelector('[data-tab="videoManagementTab"]');if(b)b.hidden=false});
 const style=make('style');style.textContent=`
#videoManagementTab{width:100%;max-width:100%;min-width:0;overflow:hidden}
#videoManagementTab .mp-video-management-summary{margin:12px 0;padding:12px;border:1px solid #59666d;border-radius:9px}
#videoManagementTab .mp-video-management-toolbar{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}
#videoManagementTab .mp-video-management-toolbar button,#videoManagementTab .mp-video-management-item a{padding:9px 12px;border-radius:8px;border:1px solid #65757e;background:#20313a;color:#fff;text-decoration:none;white-space:normal}
#videoManagementTab .mp-video-management-toolbar .danger{background:#702f2b;border-color:#b65b54}
#videoManagementTab .mp-video-management-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;width:100%;min-width:0}
#videoManagementTab .mp-video-management-item{display:grid;grid-template-columns:22px minmax(0,1fr) auto;align-items:center;gap:12px;min-width:0;width:100%;padding:14px;border:1px solid #485861;border-radius:10px;background:#14232b;box-sizing:border-box}
#videoManagementTab .mp-video-management-details{display:grid;gap:5px;min-width:0;overflow:hidden}
#videoManagementTab .mp-video-management-details strong{font-size:15px;line-height:1.35;overflow-wrap:anywhere}
#videoManagementTab .mp-video-management-details small{display:block;color:#bdc9ce;font-size:12px;line-height:1.4;overflow-wrap:anywhere;word-break:break-word}
#videoManagementTab .mp-video-management-item input{width:20px;height:20px;margin:0}
#videoManagementTab .mp-video-management-item a{font-size:13px;font-weight:700;justify-self:end}
@media(max-width:760px){#videoManagementTab .mp-video-management-list{grid-template-columns:minmax(0,1fr)}#videoManagementTab .mp-video-management-item{grid-template-columns:22px minmax(0,1fr) auto;gap:9px;padding:11px}#videoManagementTab .mp-video-management-item a{font-size:12px;padding:8px}}
`;document.head.append(style);
})();
