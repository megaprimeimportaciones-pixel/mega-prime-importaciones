(()=>{
 const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
 const galleryStyle=document.createElement('style');
 // El administrador controla mainVideosLimit (1–4) y el indicador Videos principales de cada publicación.
 galleryStyle.id='mpi-video-four-up-v1';
 galleryStyle.textContent=`
 #videos.mp-video-library{display:block!important;width:min(calc(100% - 48px),1600px)!important;max-width:1600px!important;margin:32px auto!important;box-sizing:border-box!important}
 #videos .mp-video-grouped,#videos .mp-video-stage{display:block!important;width:100%!important;max-width:none!important}
 #videos .mp-video-main-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:16px!important;align-items:stretch!important;width:100%!important;max-width:none!important}
 #videos .mp-video-card{display:flex!important;flex-direction:column!important;min-width:0!important;width:100%!important;max-width:none!important;box-sizing:border-box!important}
 #videos .mp-video-card video,#videos .mp-video-card>img,#videos .mp-video-card .mp-library-photo{display:block!important;width:100%!important;max-width:100%!important;aspect-ratio:16/9!important;object-fit:cover!important;border-radius:10px!important}
 #videos .mp-video-card .mp-video-deferred{position:relative!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:8px!important;width:100%!important;aspect-ratio:16/9!important;min-height:110px!important;overflow:hidden!important;border:1px solid rgba(232,185,78,.35)!important;border-radius:10px!important;background:radial-gradient(circle at 50% 35%,#263f4b,#101b22 72%)!important;color:#f5d78f!important;font-weight:800!important;cursor:pointer!important}
 #videos .mp-video-card .mp-video-deferred .mp-video-deferred-play{display:grid;place-items:center;width:48px;height:48px;border:1px solid rgba(232,185,78,.7);border-radius:50%;background:rgba(232,185,78,.16);font-size:22px}
 #videos .mp-video-card .mp-video-deferred img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.55}
 #videos .mp-video-card .mp-video-deferred span{position:relative;z-index:1;text-shadow:0 2px 8px #000}
 #videos .mp-video-card h3{font-size:clamp(13px,1.1vw,17px)!important;line-height:1.25!important;margin:10px 0 4px!important}
 #videos .mp-video-card p{font-size:12px!important;line-height:1.35!important;margin:0 0 8px!important}
 #videos .mp-video-more-actions{display:flex!important;justify-content:flex-end!important;margin-top:12px!important}
 @media(max-width:1050px){#videos .mp-video-main-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:14px!important}}
 @media(max-width:600px){#videos.mp-video-library{width:calc(100% - 30px)!important;margin:24px auto!important}#videos .mp-video-main-grid{grid-template-columns:1fr!important;gap:12px!important}}
 `;
 if(!document.getElementById(galleryStyle.id))document.head.append(galleryStyle);
 const url=value=>{const local=/^uploads\/videos\/[a-z0-9._-]+\.(?:mp4|webm)$/i.test(value||'');const u=local?new URL(value,location.href):new URL(value);if((u.protocol!=='https:'&&!(local&&u.protocol==='http:'&&u.origin===location.origin))||u.username||u.password)throw Error('Usa un enlace HTTPS válido');return u.href};
 const types=['image/jpeg','image/png','image/webp','video/mp4','video/webm'];
 let photoDialog;
 function externalLink(text,href,css='btn'){
  const link=make('a',text,css);link.href=url(href);link.target='_blank';link.rel='noopener noreferrer';return link;
 }
 function sheetLink(v){
  if(!v.sheet_url)return null;
  try{return externalLink('Ver ficha técnica ↗',v.sheet_url,'mp-library-sheet')}catch{return null}
 }
 function photoPreview(v){
  if(!photoDialog){photoDialog=make('dialog',null,'mp-material-dialog');document.body.append(photoDialog)}
  const close=make('button','Cerrar','mp-material-close');close.type='button';close.onclick=()=>photoDialog.close();
  const photo=make('img',null,'mp-photo');photo.src=url(v.url);photo.alt=v.title;
  photoDialog.setAttribute('aria-label',v.title);
  photoDialog.replaceChildren(close,make('h2',v.title),photo,caption(v.description));
  const sheet=sheetLink(v);if(sheet)photoDialog.append(sheet);
  photoDialog.showModal();
 }
 function media(container,v){
  if(v.media_kind==='image'&&v.source!=='external'){
   const open=make('button',null,'mp-library-photo');open.type='button';open.setAttribute('aria-label','Ver foto: '+v.title);open.setAttribute('aria-haspopup','dialog');
   const img=make('img');img.src=url(v.url);img.alt='';img.loading='lazy';open.append(img);open.onclick=()=>photoPreview(v);container.append(open);
  }else{
   const launch=make('button',undefined,'mp-video-deferred');launch.type='button';launch.setAttribute('aria-label','Cargar video: '+v.title);
   const preview=v.poster||window.MPPremiumMedia?.cover(v);
   if(preview)try{const poster=make('img');poster.src=url(preview);poster.alt='';poster.loading='lazy';poster.onerror=()=>poster.remove();launch.append(poster)}catch{}
   const play=make('span','▶︎','mp-video-deferred-play'),label=make('span','CARGAR VIDEO');launch.append(play,label);
   launch.addEventListener('click',()=>{
    if(v.source==='external'){
     const embedded=make('div',null,'mp-media-embed');
     if(window.MP_SOCIAL?.renderEmbed(embedded,v.url)){launch.replaceWith(embedded);embedded.querySelector('button')?.focus()}
     else {container.querySelector('.mp-library-sheet')?.focus();launch.remove()}
     return;
    }
    const player=make('video');player.preload='none';player.src=url(v.url);player.controls=true;player.playsInline=true;player.disablePictureInPicture=true;if(v.poster)try{player.poster=url(v.poster)}catch{}player.setAttribute('aria-label',v.title);container.replaceChild(player,launch);player.load();const attempt=player.play();if(attempt?.catch)attempt.catch(()=>{player.controls=true})},{once:true});
   container.append(launch);
   if(v.source==='external')container.append(externalLink('Abrir video original ↗',v.url,'mp-library-sheet'));
  }
 }
 const caption=value=>{const p=make('p');const text=String(value??'').trim();p.textContent=/^(?:Novedades, llegadas de materiales y proyectos en video\. Esta biblioteca es independiente de los estados\.|Explora nuestros videos por categor\u00eda y subcategor\u00eda\.)$/.test(text)?'':text;p.hidden=!p.textContent;return p};
 const settings=()=>({moreIcon:'▶',moreTitle:'Nuestros videos',moreDescription:'Explora nuestros videos por categoría y subcategoría.',moreButton:'Más videos →',guideEnabled:true,guideTitle:'Video tutorial: llegada de materiales',guideDescription:'Tutorial para orientar a los clientes sobre el uso de la tienda y sus herramientas.',guideUrl:'',guideCategory:'Guía de visualización',guideSubcategory:'Video de ejemplo',...window.MPI_CMS_DEFAULTS?.videoLibrary,...window.MPI_CMS_ACTIVE?.videoLibrary});
 const guide=()=>{const a=settings();if(a.guideEnabled===false||!a.guideUrl)return [];try{url(a.guideUrl);return [{id:'mp-guide-video',guide:true,title:a.guideTitle??'',description:a.guideDescription??'',url:a.guideUrl,source:'upload',group_name:a.guideCategory||'Guía',subgroup_name:a.guideSubcategory||'General'}]}catch{return []}};
 const groupKey=v=>String(v.group_name||'Novedades').trim()||'Novedades';
 function grouped(rows){const map=new Map();for(const v of rows){const name=groupKey(v),key=name.toLocaleLowerCase('es');if(!map.has(key))map.set(key,{name,rows:[]});map.get(key).rows.push(v)}return [...map.values()]}
 window.MP_VIDEO_GROUPS=grouped;
 let host,grid,signature='',refreshing=false,dialog;
 const pause=container=>container?.querySelectorAll('video,audio').forEach(p=>p.pause());
 function openGroup(group){if(!dialog){dialog=make('dialog',undefined,'mp-video-group-dialog');document.body.append(dialog);dialog.addEventListener('close',()=>{pause(dialog);dialog.replaceChildren()})}pause(dialog);dialog.replaceChildren();const close=make('button','Cerrar y volver a la página','btn'),title=make('h2',group.name),search=make('input'),category=make('select'),sub=make('select'),filters=make('div',undefined,'mp-video-dialog-filters'),cards=make('div',undefined,'mp-video-grid'),pages=make('div',undefined,'mp-video-pages');close.type='button';close.onclick=()=>dialog.close();search.type='search';search.placeholder='Buscar video';search.setAttribute('aria-label','Buscar video');category.setAttribute('aria-label','Categoría de otros videos');sub.setAttribute('aria-label','Subcategoría de videos');for(const label of ['Todas las categorías',...new Set(group.rows.map(groupKey))]){const o=make('option',label);o.value=label;category.append(o)}let page=0;
  const categoryRows=()=>group.rows.filter(v=>category.value==='Todas las categorías'||groupKey(v)===category.value);
  const updateSub=()=>{sub.replaceChildren();for(const label of ['Todas las subcategorías',...new Set(categoryRows().map(v=>v.subgroup_name||'General'))]){const o=make('option',label);o.value=label;sub.append(o)}};
  const draw=()=>{pause(cards);const term=search.value.trim().toLowerCase(),rows=categoryRows().filter(v=>(sub.value==='Todas las subcategorías'||(v.subgroup_name||'General')===sub.value)&&(!term||(v.title+' '+v.description).toLowerCase().includes(term))),count=Math.max(1,Math.ceil(rows.length/6));page=Math.min(page,count-1);cards.replaceChildren();for(const v of rows.slice(page*6,page*6+6)){const card=libraryCard(v);card.append(make('small',(v.guide?'Guía de visualización · ':'')+groupKey(v)+' › '+(v.subgroup_name||'General')));cards.append(card)}if(!rows.length)cards.append(make('p','No hay fotos ni videos para esta búsqueda.'));const prev=make('button','← Anterior','btn'),next=make('button','Siguiente →','btn');prev.type=next.type='button';prev.disabled=page===0;next.disabled=page===count-1;prev.onclick=()=>{page--;draw()};next.onclick=()=>{page++;draw()};pages.replaceChildren(prev,make('span','Página '+(page+1)+' de '+count+' · '+rows.length+' publicaciones'),next)};
  category.onchange=()=>{page=0;updateSub();draw()};search.oninput=sub.onchange=()=>{page=0;draw()};updateSub();filters.append(category,sub,search);dialog.append(close,title,caption(group.description),filters,cards,pages);draw();if(!dialog.open)dialog.showModal();}

 // Solo se reutilizan metadatos públicos, en memoria y durante dos minutos.
 let videoRows=null, loadedAt=0, videoRequest=null, videoGeneration=0, layoutKey='';
 // Prime utiliza la lista pública ya cargada. La reproducción sigue siendo manual.
 if(document.getElementById('catalogo'))window.MPPrimeVideos={
  matches(product){
   if(!product||!host?.isConnected||host.hidden||host.matches('[data-mp-hidden=true],[data-mp-module-hidden=true],.mpi-cms-hidden')
     ||settings().visible===false||!Array.isArray(videoRows))return [];
   const norm=value=>String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
     .replace(/[^a-z0-9]+/g,' ').trim().split(' ').map(w=>w.length>4?w.replace(/s$/,''):w).join(' ');
   const base=norm(product.name).replace(/(?: (?:pvc|upvc|asa|uv|wpc|spc|acp))+$/,'');
   if(base.length<4||['otros','otras cubiertas','otras maquinaria','servicios'].includes(base))return [];
   return videoRows.filter(row=>row.published===true&&row.media_kind!=='image'&&row.url&&
    (' '+norm([row.title,row.group_name,row.subgroup_name,row.description].join(' '))+' ').includes(' '+base+' '));
  },
  open(product){
   const rows=this.matches(product);
   if(!rows.length)return false;
   openGroup({name:product.name,description:'Videos relacionados con este producto',rows});
   return true;
  }
 };
 function readVideos(){
  if(videoRows&&Date.now()-loadedAt<120000)return Promise.resolve(videoRows);
  if(videoRequest)return videoRequest;
  const generation=videoGeneration;
  const pending=(async()=>{
   const rows=[];
   for(let offset=0;;offset+=100){
    const chunk=await MP.publicTable('videos','?published=eq.true&order=sort_order.asc,created_at.desc,id.asc&limit=100&offset='+offset);
    if(generation!==videoGeneration)return null;
    rows.push(...chunk);
    if(chunk.length<100)break;
   }
   videoRows=rows;loadedAt=Date.now();
   return rows;
  })().finally(()=>{if(videoRequest===pending)videoRequest=null});
  videoRequest=pending;
  return pending;
 }
 async function refresh(){
  if(document.hidden||!host||refreshing)return;
  refreshing=true;
  const target=host,generation=videoGeneration;
  try{
   const rows=await readVideos();
   if(!rows||target!==host||generation!==videoGeneration)return;
   const current=JSON.stringify(rows);if(current===signature)return;signature=current;pause(grid);grid.replaceChildren();
   const mainLimit=Math.max(1,Math.min(4,Math.round(Number(settings().mainVideosLimit)||4)));const main=rows.filter(v=>v.featured===true).slice(0,mainLimit);
   // El video de guía es independiente de los videos publicados: debe añadirse siempre a Más videos, aunque ya existan publicaciones permanentes.
   const publishedLibrary=rows.filter(v=>!main.includes(v));
   const guideItems=guide().filter(g=>!rows.some(v=>String(v.url||'')===String(g.url||'')));
   const library=[...publishedLibrary,...guideItems];
   const stage=make('div',undefined,'mp-video-stage');
   if(main.length){
    const principals=make('div',undefined,'mp-video-main-grid');
    for(const v of main)principals.append(libraryCard(v));
    stage.append(principals);
   }
   if(library.length){
    const a=settings();
    const actions=make('div',undefined,'mp-video-more-actions');
    const hasPhotos=library.some(v=>v.media_kind==='image');
    const defaultLabel='Más videos →';
    const label=hasPhotos&&(!a.moreButton||a.moreButton===defaultLabel)?'Más fotos y videos →':a.moreButton||defaultLabel;
    const open=make('button',label,'btn mp-video-more');
    open.type='button';
    open.setAttribute('aria-haspopup','dialog');
    open.onclick=()=>openGroup({
     name:a.moreTitle??'Nuestros videos',
     description:String(a.moreDescription??'').replaceAll('{total}',String(library.length)),
     rows:library
    });
    actions.append(open);
    stage.append(actions);
   }
   host.hidden=!stage.childElementCount;
   if(!host.hidden){
    grid.append(stage);
    window.MPPremiumMedia?.videoSection(host);
   }


  }catch{if(target===host&&generation===videoGeneration){signature='';host.hidden=false;grid.replaceChildren(make('p','No se pudo actualizar la videoteca. Recarga para volver a intentarlo.','mp-video-empty'))}}finally{refreshing=false;if((target!==host||generation!==videoGeneration)&&host)Promise.resolve().then(refresh)}}
 function libraryCard(v){
  const card=make('article',undefined,'mp-video-card');
  media(card,v);
  card.append(make('h3',v.title),caption(v.description));
  const sheet=sheetLink(v);if(sheet)card.append(sheet);
  window.MPPremiumMedia?.videoCard(card,v);
  return card;
 }
 function mount(){if(!document.getElementById('catalogo'))return;const c=window.MPI_CMS_ACTIVE||MPI_CMS_DEFAULTS,a=c.videoLibrary||MPI_CMS_DEFAULTS.videoLibrary;const key=JSON.stringify(settings());
  if(host?.isConnected&&key===layoutKey){refresh();return}
  layoutKey=key;
  pause(host);host?.remove();host=null;if(a?.visible===false){dialog?.close();return}signature='';host=make('section',undefined,'mp-section mp-video-library');host.id='videos';host.append(make('span',a?.eyebrow??'CONOCE NUESTRO TRABAJO','mp-eyebrow'),make('h2',a?.title??'Videos de cargas, estructuras y materiales'),caption(a?.description??''));grid=make('div',undefined,'mp-video-grouped');host.append(grid);host.hidden=true;document.getElementById('catalogo').after(host);window.MPSections?.apply(c);refresh()}
 if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',mount);else mount();window.addEventListener('mpi:cms-updated',mount);setInterval(refresh,900000);window.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 window.addEventListener('storage',event=>{
  if(event.key!=='mp_videos_published')return;
  videoGeneration++;videoRows=null;videoRequest=null;refresh();
 });
 if(!document.getElementById('workspace'))return;
 function notifyVideoChange(){try{localStorage.setItem('mp_videos_published',String(Date.now()))}catch{}}
 window.MP_notifyVideoChange=notifyVideoChange;
 const nav=document.querySelector('#workspace nav'),tab=make('section');tab.id='videosTab';tab.className='tab';tab.hidden=true;
 tab.innerHTML='<h1 id="videoAdminHeading">Fotos y videos permanentes</h1><p>Publica fotos y videos debajo del catálogo. También puedes añadir el enlace a una ficha técnica.</p><p id="videoStatus" role="status" aria-live="polite" style="white-space:pre-wrap"></p><p>Fotos JPG, PNG o WEBP: se optimizan automáticamente cuando es posible y no pueden superar 20 MB después de optimizar. Videos MP4 o WEBM hasta 200 MB. Optimización local hasta 720p para clips de hasta 3 minutos en navegadores compatibles. Objetivo de 5 MB y máximo final de 20 MB. Revisa la imagen y el audio antes de publicar.</p><div class="mp-video-admin-modes"><button type="button" id="videoViewMain">Videos principales</button><button type="button" id="videoViewMore">Más videos</button><button type="button" id="videoViewAll">Toda la videoteca</button></div><section class="mp-video-admin-browser"><h2>Videos guardados y publicados</h2><label>Mostrar<select id="videoSavedState"><option value="all">Publicados y borradores</option><option value="published">Solo publicados</option><option value="draft">Solo borradores</option></select></label><label>Grupo / categoría<input id="videoSavedGroup" placeholder="Todos los grupos (opcional)"></label><label>Buscar por nombre<input id="videoSavedSearch" placeholder="Nombre del video"></label><button type="button" id="videoSavedRefresh">Buscar / actualizar lista</button><p id="videoPageSummary" role="status"></p></section><label>Título de la foto o video<input id="videoTitle" maxlength="199"></label><label>Descripción<textarea id="videoDescription"></textarea></label><label>Grupo / categoría de videos<input id="videoGroup" maxlength="90" placeholder="Ejemplo: Cargas y entregas" value="Novedades"></label><label>Subcategoría<input id="videoSubgroup" maxlength="90" placeholder="Ejemplo: Llegada de tejas"></label><label><input id="videoFeatured" type="checkbox">Mostrar en Página principal (hasta el límite configurado en el CMS). Desmarcado: guardar dentro de Más videos.</label><label>Tipo de archivo<select id="videoKind"><option value="video">Video</option><option value="image">Foto</option></select></label><label>Origen<select id="videoSource"><option value="upload">Archivo o URL directa</option><option value="external">Video público de YouTube, TikTok u otra red</option></select></label><label>Archivo de foto o video<input id="videoFile" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"></label><button type="button" id="videoUpload">Subir / reemplazar archivo</button><label>URL directa o enlace del video<input id="videoURL" type="url"></label><label>Portada HTTPS (opcional)<input id="videoPoster" type="url"></label><label>Enlace HTTPS de ficha técnica o PDF (opcional)<input id="videoSheet" type="url" maxlength="2000"></label><label>Orden<input id="videoOrder" type="number" value="0"></label><label><input id="videoPublished" type="checkbox">Publicado en la página</label><button id="videoPreview">Previsualizar</button><button id="videoSave">Guardar publicación</button><button id="videoNew">Nueva publicación</button><div id="videoPreviewArea"></div><div id="videoRows"></div><button id="videosPrevious">← Anterior</button><button id="videosNext">Más videos →</button>';
 $('workspace').append(tab);const entry=button('Fotos y videos permanentes',()=>openAdmin('all')),moreEntry=button('▶ Más videos',()=>openAdmin('more'));entry.setAttribute('data-permission','manage_videos');moreEntry.setAttribute('data-permission','manage_videos');nav.insertBefore(entry,nav.children[2]);nav.insertBefore(moreEntry,nav.children[3]);
 entry.dataset.videoView='all';
 moreEntry.dataset.videoView='more';
 let id=null,offset=0,uploadedFile=null,schemaReady=false,view='all',loadToken=0;
 $('videoPublished').checked=true;
 const editor=window.MP_mediaDraft?.(tab,'la publicación',{
  scope:'videos',permission:'manage_videos',preview:'mp:video-preview',
  context:()=>({id}),uploaded:f=>f===uploadedFile,
  restore:record=>{
   id=record.id;uploadedFile=null;
   syncType();
   $('videoStatus').textContent=id?'Cambios recuperados. Al guardar se actualizará esta publicación.':'Se recuperó tu publicación sin guardar.';
  }
 });
 async function openAdmin(mode){
  if(window.MP_can&&!MP_can('manage_videos')){say('No tienes permiso para gestionar videos.');return}
  // Las tres vistas filtran la misma biblioteca. Cambiar de lista nunca
  // sustituye la publicación que se está editando ni cancela una subida.
  if(view!==mode){
   view=mode;offset=0;
   if(!id&&editor&&!editor.changed()){
    $('videoFeatured').checked=mode==='main';
    editor.markSaved();
   }
  }
  $('videoAdminHeading').textContent=mode==='more'?'▶ Más videos':mode==='main'?'▶ Videos principales':'Fotos y videos permanentes';
  $('videoNew').textContent=mode==='more'?'＋ Añadir en Más fotos y videos':'Nueva publicación';
  for(const [key,value]of [['videoViewMain','main'],['videoViewMore','more'],['videoViewAll','all']])$(key).setAttribute('aria-pressed',String(mode===value));
  tab.dataset.videoView=mode;
  document.querySelectorAll('#workspace .tab').forEach(t=>t.hidden=t!==tab);
  window.dispatchEvent(new CustomEvent('mp:video-view',{detail:mode}));
  await list();
 }
 async function ensureGroups(){if(schemaReady)return;try{await MP.table('videos','?select=group_name,subgroup_name,featured,media_kind,sheet_url&limit=0');schemaReady=true}catch{throw Error('Falta activar en Supabase la actualización de fotos y fichas técnicas.')}}
 const status=(text,error=false)=>{const box=$('videoStatus');box.textContent=text;box.style.color=error?'#ffb4ab':'#f4dba3';say(text)};
 const describe=e=>{const message=e.message||String(e);if(/row.level|policy|permission|unauthorized|jwt|session/i.test(message))return 'Supabase rechazó el acceso. Vuelve a iniciar sesión. Si continúa, revisa el rol activo y las políticas del bucket media. Detalle: '+message;if(/bucket.*not.*found/i.test(message))return 'No se encuentra el bucket media en Supabase Storage. Detalle: '+message;return message};
 const action=fn=>async()=>{if(tab.getAttribute('aria-busy')==='true')return;tab.setAttribute('aria-busy','true');for(const key of ['videoUpload','videoSave','videoPreview','videoNew'])$(key).disabled=true;try{await fn()}catch(e){status(describe(e),true)}finally{tab.setAttribute('aria-busy','false');for(const key of ['videoUpload','videoSave','videoPreview','videoNew'])$(key).disabled=false}};
 async function uploadSelected(){window.MP_checkVideo($('videoFile'));
  const file=$('videoFile').files[0];
  if(!file)throw Error('Selecciona primero una foto o un video.');
  if(!types.includes(file.type))throw Error('Elige una foto JPG, PNG, WEBP o un video MP4 o WEBM.');
  const link=$('videoURL').value,source=$('videoSource').value,kind=$('videoKind').value;
  const checkSelection=()=>{
   if(file!==$('videoFile').files[0]||link!==$('videoURL').value||source!==$('videoSource').value||kind!==$('videoKind').value)
    throw Error('Cambiaste el archivo o el enlace. Revisa la selección antes de guardar.');
  };
  let report=null;
  if(file.type.startsWith('video/'))report=await MP.inspectVideoUpload(file);
  checkSelection();
  if(file.type.startsWith('image/')&&file.size>52428800)throw Error('La imagen supera 50 MB. Reduce sus dimensiones antes de subirla.');
  if(file===uploadedFile&&$('videoURL').value)return;
  status('Subiendo '+file.name+' ('+(file.size/1048576).toFixed(1)+' MB). Espera y no cierres esta pestaña…');
  const uploaded=await MP.upload(file);
  window.MPPremiumMedia?.resetUsage();
  checkSelection();
  $('videoURL').value=uploaded;uploadedFile=file;
  $('videoKind').value=file.type.startsWith('image/')?'image':'video';$('videoSource').value='upload';syncType();
  editor?.persist();
  const quality=report?'Resolución '+report.width+' × '+report.height+' px. Recomendado: MP4 H.264/AAC, 1280 × 720, 24–30 fps y máximo 12 MB; límite absoluto 20 MB. '+(report.warnings.join(' ')||'Resolución y duración dentro de los parámetros recomendados.'):'Imagen optimizada automáticamente cuando conviene.';
  status('Archivo subido al borrador. '+quality+' Pulsa Guardar publicación para aplicarlo.',!!report?.warnings.length);
 }
 function syncType(){const photo=$('videoKind').value==='image';const external=$('videoSource').querySelector('[value=external]');external.disabled=photo;if(photo&&$('videoSource').value==='external')$('videoSource').value='upload';$('videoPoster').closest('label').hidden=photo;}
 $('videoKind').onchange=syncType;
 $('videoFile').onchange=async()=>{uploadedFile=null;const f=$('videoFile').files[0];if(!f)return;if(!types.includes(f.type)){status('Formato no admitido. Usa JPG, PNG, WEBP, MP4 o WEBM.',true);return}if(f.type.startsWith('video/')){try{const report=await MP.inspectVideoUpload(f);if($('videoFile').files[0]!==f)return;$('videoKind').value='video';$('videoSource').value='upload';syncType();editor?.persist();const quality=report.width?report.width+' × '+report.height+' px':'resolución no disponible';status('Video compatible: '+f.name+' · '+quality+' · '+(f.size/1048576).toFixed(1)+' MB. '+(report.warnings.join(' ')||'Calidad dentro de los parámetros recomendados.'),report.warnings.length>0)}catch(e){status(e.message,true);return}}else{$('videoKind').value='image';$('videoSource').value='upload';syncType();status('Imagen seleccionada: '+f.name+'. Se optimizará automáticamente si conviene.')} };
 const data=()=>{const title=$('videoTitle').value.trim();if(!title)throw Error('Escribe el título de la foto o video.');if(!$('videoURL').value.trim())throw Error('Selecciona un archivo o introduce un enlace HTTPS.');return {title,description:$('videoDescription').value,url:url($('videoURL').value),poster:$('videoKind').value==='video'&&$('videoPoster').value?url($('videoPoster').value):null,source:$('videoSource').value,media_kind:$('videoKind').value,sheet_url:$('videoSheet').value.trim()?url($('videoSheet').value.trim()):null,published:$('videoPublished').checked,sort_order:Number($('videoOrder').value)||0,group_name:$('videoGroup').value.trim()||'Novedades',subgroup_name:$('videoSubgroup').value.trim(),featured:$('videoFeatured').checked}};
 function clear(){id=null;$('videoRows').querySelector('.mp-media-selected')?.classList.remove('mp-media-selected');$('videoSubgroup').value='';$('videoFeatured').checked=view==='main';for(const name of ['videoTitle','videoDescription','videoURL','videoPoster','videoSheet'])$(name).value='';$('videoPublished').checked=true;$('videoKind').value='video';$('videoSource').value='upload';$('videoOrder').value='0';syncType();$('videoFile').value='';window.MP_resetVideo?.($('videoFile'));uploadedFile=null;$('videoPreviewArea').replaceChildren();editor?.markSaved();window.dispatchEvent(new Event('mp:video-preview'))}
 function editVideo(v){
  if(tab.getAttribute('aria-busy')==='true')return false;
  if(id===v.id&&editor?.changed())return true;
  if(editor&&!editor.canReplace())return false;
  id=v.id;$('videoGroup').value=v.group_name||'Novedades';$('videoSubgroup').value=v.subgroup_name||'';$('videoFeatured').checked=!!v.featured;$('videoFile').value='';window.MP_resetVideo?.($('videoFile'));uploadedFile=null;$('videoTitle').value=v.title;$('videoDescription').value=v.description||'';$('videoURL').value=v.url;$('videoPoster').value=v.poster||'';$('videoSource').value=v.source;$('videoKind').value=v.media_kind||'video';$('videoSheet').value=v.sheet_url||'';syncType();$('videoOrder').value=v.sort_order;$('videoPublished').checked=v.published;$('videoPreviewArea').replaceChildren();if(!window.MP_LIVE_PREVIEW)media($('videoPreviewArea'),v);editor?.markSaved();status('Editando: '+v.title+' · Destino: '+(v.featured?'Página principal':'Más videos')+'. Guarda para aplicar los cambios a este video. Para añadir otro, pulsa Nuevo video.');window.dispatchEvent(new Event('mp:video-preview'))}
 async function deleteVideo(v){if(confirm('¿Retirar este video de la biblioteca?')){await MP.remove('videos',v.id);notifyVideoChange();if(id===v.id)clear();await list()}}
 async function list(){const token=++loadToken;let query='?order=sort_order.asc,created_at.desc,id.asc&limit=50&offset='+offset;if(view==='main')query+='&featured=eq.true';if(view==='more')query+='&featured=eq.false';const state=$('videoSavedState').value;if(state==='published'||state==='draft')query+='&published=eq.'+(state==='published');const group=$('videoSavedGroup').value.trim();if(group)query+='&group_name=eq.'+encodeURIComponent(group);const name=$('videoSavedSearch').value.trim().replace(/[%*(),]/g,' ');if(name)query+='&title=ilike.'+encodeURIComponent('*'+name+'*');const rows=await MP.table('videos',query);if(token!==loadToken)return;$('videoRows').replaceChildren();$('videosPrevious').disabled=offset===0;$('videosNext').disabled=rows.length<50;$('videoPageSummary').textContent=(view==='more'?'Más videos':view==='main'?'Videos principales':'Toda la videoteca')+' · Página '+(Math.floor(offset/50)+1)+' · '+rows.length+' registros. Puedes seguir añadiendo videos; usa Anterior / Más videos para revisar todas las páginas.';
 if(window.MP_renderMediaGallery){MP_renderMediaGallery({host:$('videoRows'),rows,selectedId:id,headingText:view==='more'?'Más videos: publicados y borradores':view==='main'?'Principales: publicados y borradores':'Todos los videos guardados',edit:editVideo,remove:v=>run(()=>deleteVideo(v))(),refresh:run(list)});
  window.MPPremiumMedia?.decorate($('videoRows'),rows);
 }else for(const v of rows){const a=card('videoRows',v.title,(v.published?'Publicado':'Borrador')+' · '+groupKey(v)+' › '+(v.subgroup_name||'General')+' · '+v.description);a.append(button('Editar / reemplazar',()=>editVideo(v)),button('Eliminar video',()=>deleteVideo(v)))}}
 $('videoViewMain').onclick=run(()=>openAdmin('main'));$('videoViewMore').onclick=run(()=>openAdmin('more'));$('videoViewAll').onclick=run(()=>openAdmin('all'));$('videoSavedRefresh').onclick=run(async()=>{offset=0;await list()});$('videoSavedState').onchange=$('videoSavedRefresh').onclick;
 window.addEventListener('mp:permissions',()=>{if(window.MP_can&&!MP_can('manage_videos')){tab.hidden=true;pause(tab)}});

 window.addEventListener('mp:session-locked',()=>{
  ++loadToken;
  $('videoGroup').value='Novedades';$('videoSavedGroup').value=$('videoSavedSearch').value='';
  $('videoSavedState').value='all';offset=0;
  clear();$('videoStatus').textContent='';$('videoRows').replaceChildren();
 });
 $('videoUpload').onclick=action(uploadSelected);
 $('videoSave').onclick=action(async()=>{
  const account=MP.session?.user?.id;
  editor?.checkFiles();
  if(!$('videoTitle').value.trim())throw Error('Escribe el título de la foto o video.');await ensureGroups();
  if(!account||account!==MP.session?.user?.id)return;
  if($('videoFile').files[0]&&$('videoSource').value==='upload')await uploadSelected();
  if(account!==MP.session?.user?.id)return;
  const v=data(),sent=editor?.snapshot();status('Guardando publicación…');
  const rows=id?await MP.update('videos',id,v):await MP.insert('videos',v);
  if(account!==MP.session?.user?.id)return;
  if(!id)id=rows?.[0]?.id||null;
  editor?.markSaved(sent);
  notifyVideoChange();
  status(editor?.changed()?'Publicación guardada. Hay cambios posteriores sin guardar.':v.published?'Publicación guardada y visible en '+(v.featured?'Página principal':'Más videos')+'. Los otros videos conservan su destino. Recarga la página para ver el cambio de inmediato.':'Publicación guardada como borrador. Marca Publicado en la página y guarda para mostrarlo.');
  try{await list()}catch(e){status('Video guardado; no se pudo actualizar la lista: '+e.message,true)}
 });
 $('videoPreview').onclick=action(async()=>{if(window.MP_LIVE_PREVIEW){window.dispatchEvent(new Event('mp:video-preview'));status('Vista previa local. Guarda el video para publicarlo.');return}if($('videoFile').files[0]&&$('videoSource').value==='upload')await uploadSelected();$('videoPreviewArea').replaceChildren();media($('videoPreviewArea'),data());status('Vista previa lista. Guarda el video para conservarlo en la biblioteca.');});$('videoNew').onclick=()=>{if(editor&&!editor.canReplace())return;clear();status('Nuevo video. Completa los datos y selecciona el archivo.');};
 $('videosPrevious').onclick=run(async()=>{offset=Math.max(0,offset-50);await list()});$('videosNext').onclick=run(async()=>{offset+=50;await list()});
})();
