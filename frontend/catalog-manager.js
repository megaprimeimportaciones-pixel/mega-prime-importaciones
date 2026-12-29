(()=>{
 const slug=text=>String(text||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-|-$/g,'').slice(0,90)||'otros';
 const blank=category=>({id:null,name:'',category,subcategory:'otros',subtitle:'',description:'',image:'',colors:[],gallery:[],imageSets:{},price:0,published:true,featured:false,presets:[]});
 const normalize=(p,all)=>{const next=structuredClone(p);if(!String(next.name||'').trim())throw Error('Escribe el nombre del producto');if(!String(next.category||'').trim())throw Error('Selecciona una categoría');next.name=next.name.trim();if(!next.image)next.image=(next.presets||[]).find(v=>v.image)?.image||'';next.subcategory=slug(next.subcategory);next.price=String(next.price??'').trim()===''?0:Number(String(next.price).replace(',','.'));if(!Number.isFinite(next.price)||next.price<0)throw Error('El precio no puede ser negativo');next.colors=[...new Set((next.colors||[]).map(x=>String(x).trim()).filter(Boolean))];if(next.colors.some(x=>!/^[\p{L}0-9 ._-]{1,45}$/u.test(x)))throw Error('Los colores deben ser nombres de hasta 45 caracteres, separados por líneas');if(next.technicalSheet?.url){let u;try{u=new URL(next.technicalSheet.url)}catch{throw Error('La ficha técnica debe tener una URL válida')}if(u.protocol!=='https:'||!u.pathname.toLowerCase().endsWith('.pdf'))throw Error('La ficha técnica debe ser un PDF HTTPS')}if(next.id===null)next.id=Math.max(0,...all.map(x=>Number(x.id)||0))+1;return next};
 window.MP_CATALOG_MODEL={slug,blank,normalize};
 if(!document.getElementById('workspace'))return;
 const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n},get=id=>document.getElementById(id);
 const tab=make('section');tab.id='catalogManagerTab';tab.className='tab';tab.hidden=true;
 const message=make('p');message.setAttribute('role','status');message.setAttribute('aria-live','polite');const auditPanel=make('section');auditPanel.className='mp-catalog-audit';auditPanel.setAttribute('aria-label','Auditoría de fotografías y fichas publicadas');const toolbar=make('div');toolbar.className='mp-catalog-toolbar';const gallery=make('div');gallery.className='mp-saved-media-grid';const editor=make('section');editor.className='mp-catalog-editor';
 const mode=make('select');for(const [v,t]of [['products','Productos y modelos'],['categories','Categorías de Explora y del catálogo'],['families','Grupos / categorías internas: tornillos, perfiles, tejas y accesorios']]){const o=make('option',t);o.value=v;mode.append(o)}
 const filter=make('select'),groupFilter=make('select'),search=make('input');groupFilter.setAttribute('aria-label','Filtrar por grupo: tornillos, perfiles o canaletas');search.placeholder='Buscar producto, modelo, medida o texto';search.setAttribute('aria-label','Buscar productos guardados');const add=make('button','＋ Añadir producto'),addCategory=make('button','＋ Añadir categoría'),addFamily=make('button','＋ Añadir tipo / subcategoría');
 const examples=make('button','＋ Cargar 4 ejemplos ficticios');const paletteButton=make('button','🎨 Bandeja de colores');const palette=make('details');palette.className='mp-catalog-palette';palette.append(make('summary','Bandeja de colores disponibles'));const paletteContent=make('div');palette.append(paletteContent);const publish=make('button','Guardar y publicar catálogo'),reload=make('button','Cargar catálogo publicado');toolbar.append(mode,filter,groupFilter,search,add,addCategory,addFamily,paletteButton,publish,reload);
 tab.append(make('h1','Productos, modelos y categorías'),make('p','Aquí puedes añadir cubiertas, acabados, herramientas, maquinaria, accesorios, materiales, vehículos y servicios. Selecciona una tarjeta para editar fotos, colores y medidas. El catálogo digital usa estos mismos datos al publicar.'),message,auditPanel,toolbar,palette,gallery,editor);get('workspace').append(tab);
 let selected=null,type='product',dirty=false,busy=false,session=0;
 const pendingImages=new Map();
 const attachments=new Set();
 window.MP_CALCULATOR_ACCESSORIES=window.MP_CALCULATOR_ACCESSORIES||[];
 window.MP?.publicTable?.('mpi_materiales_config','?id=eq.1&select=config').then(rows=>{
  const items=rows?.[0]?.config?.accessories;
  if(Array.isArray(items)){
   window.MP_CALCULATOR_ACCESSORIES=items.filter(a=>a&&a.active!==false&&/^MPI[0-9]{5,9}$/.test(a.code)).map(a=>({id:a.id,code:a.code,name:a.name}));
   if(selected&&!dirty&&type==='product')drawEditor();
  }
 }).catch(()=>{});
 let olderRevision=null;
 window.MP_pendingContent?.add(()=>dirty||pendingImages.size>0||attachments.size>0);
 const pendingImage=(record,key='image')=>pendingImages.get(record)?.get(key);
 function clearPendingImages(discard=true){
  for(const entries of pendingImages.values())for(const item of entries.values())URL.revokeObjectURL(item.url);
  pendingImages.clear();
  if(discard&&(dirty||attachments.size))window.MPDrafts?.clear('catalog');
  attachments.clear();olderRevision=null;
 }
 function forgetImage(record,key,replacement){
  const entries=pendingImages.get(record),item=entries?.get(key);
  if(item){URL.revokeObjectURL(item.url);if(item.control!==replacement)item.control.value=''}
  entries?.delete(key);
  if(!entries?.size)pendingImages.delete(record);
  removeAttachment(record,key);
 }
 async function uploadPendingImages(token){
  if(pendingImages.size)tell('Subiendo las imágenes seleccionadas…');
  for(const [record,entries]of [...pendingImages])for(const [key,item]of [...entries]){
   const url=await MP.upload(item.file);
   if(token!==session||!allowed())return;
   item.set(url);item.input.value=url;item.img.src=url;
   forgetImage(record,key);storeSelection();
  }
  updateCard();
 }

 const allowed=()=>!!window.MP_can?.('edit_content');
 // La ficha abierta es una copia separada del catálogo hasta pulsar Guardar.
 // Los archivos se vinculan al objeto que los usa, incluso al mover un modelo.
 function pathTo(record,root=selected){
  if(record===root)return [];
  for(const [key,value] of Object.entries(root)){
   if(!value||typeof value!=='object')continue;
   const path=pathTo(record,value);
   if(path)return [key,...path];
  }
 }
 function storeSelection(){
  if(!selected||!allowed()||!window.MPDrafts||(!dirty&&!attachments.size))return;
  const files=[];
  for(const {record,key,ids} of attachments){
   const path=pathTo(record);
   if(!path){forgetImage(record,key);continue}
   files.push({path,key,ids});
  }
  window.MPDrafts.save('catalog',{type,mode:mode.value,selected,files,revision:olderRevision??revision});
 }
 function removeAttachment(record,key){
  for(const item of attachments)if(item.record===record&&item.key===key){
   attachments.delete(item);
   for(const id of item.ids)window.MPDrafts?.file('catalog',id,null);
  }
 }
 function bindFiles(input,record,key,onImage){
  input.onchange=()=>{
   const files=[...input.files];
   if(!allowed())return;
   if(onImage&&files.length&&!/^image\/(jpeg|png|webp)$/.test(files[0].type)){
    tell('Selecciona una imagen JPG, PNG o WEBP.');input.value='';return;
   }
   forgetImage(record,key,input);
   if(files.length){
    const ids=files.map(file=>{
     const id=crypto.randomUUID?.()||Date.now()+'-'+Math.random();
     window.MPDrafts?.file('catalog',id,file);return id;
    });
    attachments.add({record,key,files,ids});
    onImage?.(files[0]);
   }
   dirty=true;updateCard();
  };
  const item=[...attachments].find(row=>row.record===record&&row.key===key);
  if(!item)return;
  item.assign=()=>{
   const list=new DataTransfer();
   for(const file of item.files)list.items.add(file);
   input.files=list.files;
   onImage?.(item.files[0]);
  };
  if(item.files){
   try{item.assign()}
   catch{tell('El navegador no pudo volver a colocar el archivo. Vuelve a seleccionarlo.')}
  }
 }
 window.MPDrafts?.register('catalog',{allowed,restore(data){
  if(dirty||!data.selected||!['product','category','family'].includes(data.type))return;
  selected=data.selected;type=data.type;dirty=true;
  mode.value=data.mode;
  if(data.revision!==revision)olderRevision=data.revision;
  for(const {path,key,ids} of data.files){
   const record=path.reduce((o,k)=>Object.hasOwn(o??{},k)?o[k]:null,selected);
   if(!record||!ids.length)continue;
   const item={record,key,ids};
   attachments.add(item);
   Promise.all(ids.map(id=>window.MPDrafts.readFile('catalog',id))).then(files=>{
    if(!attachments.has(item)||!allowed())return;
    if(files.some(file=>!file))throw Error();
    item.files=files;item.assign?.();updateCard();
   }).catch(()=>{
    if(!attachments.delete(item))return;
    tell('Un archivo local del catálogo no se pudo recuperar. Vuelve a seleccionarlo.');
   });
  }
  drawEditor();
  if(olderRevision!==null)tell('Hay una publicación más reciente. Revisa la ficha recuperada antes de guardar.');
 }});
 const feedback=new Set(),saveButtons=new Set();
 const tell=text=>{message.textContent=text;for(const node of feedback)node.textContent=text;say(text)};
 const errorText=e=>{const text=e?.message||'No se pudo completar la operación';if(/CONFLICT/i.test(text))return 'No se publicó: otra persona guardó una versión nueva. Tu borrador está conservado. Pulsa Cargar catálogo publicado solo después de guardar una copia de tus cambios.';if(/failed to fetch|networkerror|load failed/i.test(text))return 'No se pudo conectar. Revisa tu conexión y vuelve a guardar; tus campos siguen aquí.';return text};
 function setBusy(value){
  busy=value;
  for(const part of [auditPanel,toolbar,palette,gallery,editor])part.inert=value;
  publish.disabled=value;
  for(const b of saveButtons)b.disabled=value;
 }
 const guarded=fn=>async()=>{
  if(!allowed()){tell('No tienes permiso para editar el catálogo');return}
  if(busy)return;
  const token=session;
  setBusy(true);tell('Procesando… espera la confirmación de guardado.');
  try{await fn(token)}
  catch(e){if(token===session)tell(errorText(e))}
  finally{setBusy(false)}
 };
 // Los accesos directos pueden elegir un modo. El menú lateral conserva el
 // que ya estaba abierto, junto con sus filtros, archivos y campos.
 const nav=button('▦ Productos y categorías',()=>{
  if(!allowed()||(!tab.hidden&&gallery.children.length))return;
  document.querySelectorAll('#workspace .tab').forEach(t=>t.hidden=t!==tab);
  render();
 });
 nav.dataset.permission='edit_content';nav.hidden=!allowed();document.querySelector('#workspace nav').append(nav);
 window.MP_openCatalog=kind=>{
  if(!allowed())return;
  const previous=mode.value;
  if(['categories','products','families'].includes(kind))mode.value=kind;
  if(!tab.hidden&&previous!==mode.value)render();
  nav.click();
 };
 const field=(host,label,value,set,multiline=false)=>{const l=make('label',label),input=make(multiline?'textarea':'input');input.value=value??'';input.oninput=()=>{set(input.value);dirty=true;updateCard()};l.append(input);host.append(l);return input};
 const choose=(host,label,value,values,set)=>{const l=make('label',label),input=make('select');for(const [v,text]of values){const o=make('option',text);o.value=v;input.append(o)}input.value=value;input.onchange=()=>{set(input.value);dirty=true;updateCard()};l.append(input);host.append(l);return input};
 const check=(host,label,value,set)=>{const l=make('label',label),input=make('input');input.type='checkbox';input.checked=value;input.onchange=()=>{set(input.checked);dirty=true;updateCard()};l.append(input);host.append(l)};
 const safe=value=>{if(!value)return '';if(/^photo-[a-z0-9-]+$/i.test(value))return 'https://images.unsplash.com/'+value+'?auto=format&fit=crop&w=900&q=80';return window.MPI_safeImage(value)||''};
 const picture=(value,name,record,key='image')=>{const img=make('img');const url=pendingImage(record,key)?.url||safe(value);if(url)img.src=url;else img.hidden=true;img.alt=name||'Selecciona una imagen';img.className='mp-content-image-preview';img.loading='lazy';return img};
 async function downloadImage(value){const r=await fetch(new URL(safe(value),location.href),{credentials:'omit'});if(!r.ok)throw Error('No se pudo descargar la foto');const blob=await r.blob();if(!blob.type.startsWith('image/'))throw Error('No se recibió una imagen');const url=URL.createObjectURL(blob),a=make('a');a.href=url;a.download='mega-prime-imagen.'+({'image/jpeg':'jpg','image/webp':'webp','image/png':'png'}[blob.type]||'img');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
 function imageField(host,label,value,set,record=selected,key='image'){const box=make('div');box.className='mp-catalog-image-field';const img=picture(value,label,record,key);box.append(make('h3',label),img);const input=field(box,'Enlace de la imagen',value,v=>{forgetImage(record,key);set(v);img.src=safe(v);img.hidden=!img.src});const file=make('input');file.type='file';file.accept='image/jpeg,image/png,image/webp';file.setAttribute('aria-label','Seleccionar '+label);const status=make('p');status.setAttribute('role','status');
  bindFiles(file,record,key,chosen=>{
   const old=pendingImage(record,key);
   if(old)URL.revokeObjectURL(old.url);
   const url=URL.createObjectURL(chosen);
   if(!pendingImages.has(record))pendingImages.set(record,new Map());
   pendingImages.get(record).set(key,{file:chosen,url,set,input,img,control:file});
   img.src=url;img.hidden=false;
   status.textContent='Imagen seleccionada. Se subirá al guardar.';
  });
  const upload=button('Subir y reemplazar esta imagen',guarded(async()=>{if(!file.files[0])throw Error('Selecciona una imagen');const u=await MP.upload(file.files[0]);set(u);forgetImage(record,key);input.value=u;img.src=u;img.hidden=false;dirty=true;updateCard();status.textContent='Imagen subida. Guarda y publica el producto para mostrarla.';tell('Foto en el borrador del producto. Guarda para conservarla.')}));box.append(file,status,upload,button('Descargar imagen',guarded(()=>downloadImage(input.value))));host.append(box)}

 function collection(host,title,values){const box=make('details');box.append(make('summary',title+' ('+values.length+')'));for(const [i,image]of values.entries()){imageField(box,'Foto '+(i+1),image,v=>values[i]=v,values,i);box.append(button('Retirar foto '+(i+1),()=>{forgetImage(values,i);
    for(const entry of attachments)if(entry.record===values&&typeof entry.key==='number'&&entry.key>i){
     const images=pendingImages.get(values),old=images?.get(entry.key);
     if(old){images.delete(entry.key);URL.revokeObjectURL(old.url)}
     entry.key--;
    }
    values.splice(i,1);dirty=true;drawEditor()}))}const addImage=make('input');addImage.type='file';addImage.multiple=true;addImage.accept='image/jpeg,image/png,image/webp';bindFiles(addImage,values,'append');box.append(addImage,button('Añadir fotos a esta galería',guarded(async()=>{if(!addImage.files.length)throw Error('Selecciona fotos');if(values.length+addImage.files.length>12)throw Error('Cada galería admite hasta 12 fotos');for(const f of addImage.files)values.push(await MP.upload(f));removeAttachment(values,'append');dirty=true;drawEditor();tell('Fotos añadidas al borrador. Guarda y publica para mostrarlas.')})));host.append(box)}
 let liveCard=null;
 function updateCard(){storeSelection();if(!liveCard||!selected)return;liveCard.replaceChildren(picture(selected.image,selected.name,selected),make('h3',selected.name||'Nombre del producto'),make('p',selected.subtitle||''),make('p',selected.description||''));if(type==='product'){liveCard.append(make('p',(selected.colors||[]).join(' · ')));for(const v of selected.presets||[]){if(v.image||pendingImage(v))liveCard.append(picture(v.image,v.label||v.model,v));if(v.description)liveCard.append(make('p',v.description));liveCard.append(make('p',[v.label,v.model,v.format,v.thickness&&'Espesor: '+v.thickness,v.width&&'Ancho: '+v.width,v.usefulWidth&&'Ancho útil: '+v.usefulWidth,v.length&&'Largo: '+v.length,v.unit].filter(Boolean).join(' · ')))}}if(type==='product'&&(draft.products||[]).some(p=>p.id!==selected.id&&p.category===selected.category&&p.name.trim().toLowerCase()===String(selected.name||'').trim().toLowerCase()))liveCard.append(make('p','Revisa un posible duplicado: ya existe un producto con ese nombre en esta categoría.'));if(selected.technicalSheet?.url)liveCard.append(make('p','Ficha técnica PDF: '+(selected.technicalSheet.name||'Documento disponible')));liveCard.append(make('p','Vista previa del borrador; publica para mostrar los cambios.'))}
 function modelSignature(model={},fallback=''){
  const text=[model.label,model.model,model.format,fallback].join(' ');
  const thickness=String(model.thickness||text.match(/(\\d+(?:[.,]\\d+)?)\\s*mm/i)?.[1]||'').replace(',','.').trim();
  const formatText=String(model.format||model.model||model.label||fallback);
  const format=slug(formatText.replace(/\\d+(?:[.,]\\d+)?\\s*mm/ig,'').replace(/PVC|ASA|WPC|teja|espanola|española|terracota|negro|verde|azul|rojo|cafe|blanco|gris|madera/ig,''));
  return {thickness,format,width:String(model.width||'').trim(),usefulWidth:String(model.usefulWidth||'').trim(),length:String(model.length||'').trim(),unit:String(model.unit||'').trim()};
 }
 function sameModel(a,b){
  const x=modelSignature(a),y=modelSignature(b),keys=['thickness','format','width','usefulWidth','length','unit'];
  const compared=keys.filter(k=>x[k]&&y[k]);return compared.length>0&&compared.every(k=>x[k]===y[k]);
 }
 const knownColors=['Terracota','Negro','Verde','Azul','Rojo','Café','Blanco','Gris','Madera','Beige','Marfil','Transparente'];
 function detectedColors(text){const value=String(text||'').normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();return knownColors.filter(c=>value.includes(c.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase()))}
 function mergeProductRecord(target,source){
  target.colors=[...new Set([...(target.colors||[]),...(source.colors||[]),...detectedColors([source.name,source.subtitle].join(' '))])];
  target.gallery=[...new Set([...(target.gallery||[]),...(source.gallery||[])])];
  target.imageSets||={};for(const [color,photos]of Object.entries(source.imageSets||{}))target.imageSets[color]=[...new Set([...(target.imageSets[color]||[]),...(photos||[])])];
  target.colorDescriptions={...(target.colorDescriptions||{}),...(source.colorDescriptions||{})};
  const incoming=source.presets?.length?source.presets:[{label:source.subtitle||source.name,model:source.name,format:source.name,thickness:source.name?.match(/\\d+(?:[.,]\\d+)?\\s*mm/i)?.[0]?.replace(/\\s*mm/i,'').trim()||'',image:source.image||'',gallery:[],description:source.description||'',unit:source.unit||'',colors:detectedColors([source.subtitle,source.name].join(' ')),technicalSheet:source.technicalSheet||null}];
  for(const candidate of incoming){
   let existing=(target.presets||[]).find(v=>sameModel(v,candidate));
   if(!existing){target.presets||=[];existing={...candidate,gallery:[...(candidate.gallery||[])]};target.presets.push(existing)}
   else{existing.gallery=[...new Set([...(existing.gallery||[]),...(candidate.gallery||[])])];if(!existing.image&&candidate.image)existing.image=candidate.image;existing.colors=[...new Set([...(existing.colors||[]),...(candidate.colors||[])])];if(!existing.description&&candidate.description)existing.description=candidate.description;if(!existing.technicalSheet&&candidate.technicalSheet)existing.technicalSheet=candidate.technicalSheet}
   const colors=detectedColors([source.subtitle,source.name,source.description].join(' '));
   if(source.image&&colors.length){const primary=colors.find(c=>c==='Verde'&&/verde/i.test(source.description||''))||colors[0];target.imageSets[primary]=[...new Set([...(target.imageSets[primary]||[]),source.image])]}
   else if(source.image&&!existing.image)existing.image=source.image;
   const describedColors=detectedColors(source.description);if(source.description&&describedColors.length){for(const color of describedColors)target.colorDescriptions[color]=target.colorDescriptions[color]||source.description}
  }
  if(!target.technicalSheet&&source.technicalSheet)target.technicalSheet=source.technicalSheet;
  if(!target.subtitle&&source.subtitle)target.subtitle=source.subtitle;
  source.published=false;source.mergedInto=target.id;source.mergedAt=new Date().toISOString();
 }
 function consolidationPanel(host){
  const candidates=(draft.products||[]).filter(p=>p.id!==selected.id&&p.category===selected.category&&p.subcategory===selected.subcategory&&p.published!==false&&!p.mergedInto);
  const box=make('details');box.className='mp-catalog-consolidation';box.append(make('summary','Unificar registros duplicados de este producto ('+candidates.length+')'),make('p','Selecciona solo registros del mismo producto. Se integrarán modelos, medidas, colores, fotos y fichas. El registro de origen se conservará archivado y dejará de mostrarse al público.'));
  const ids=new Set();
  for(const p of candidates){const label=make('label'),input=make('input');input.type='checkbox';const derived=p.presets?.length?p.presets:[{label:p.subtitle||p.name,format:p.name,thickness:p.name?.match(/\\d+(?:[.,]\\d+)?\\s*mm/i)?.[0]?.replace(/\\s*mm/i,'').trim()||''}];input.checked=(selected.presets||[]).some(a=>derived.some(b=>sameModel(a,b)));if(input.checked)ids.add(p.id);input.onchange=()=>input.checked?ids.add(p.id):ids.delete(p.id);label.append(input,document.createTextNode(' '+p.name+' · '+(p.subtitle||p.presets?.map(v=>v.label).filter(Boolean).join(', ')||'Sin modelo')+(input.checked?' · Coincidencia de modelo':'') ));box.append(label)}
  if(!candidates.length)box.append(make('p','No hay otros registros activos en este grupo.'));
  if(candidates.length)box.append(button('Unificar seleccionados en este producto',()=>{const sources=(draft.products||[]).filter(p=>ids.has(p.id));if(!sources.length){tell('Selecciona al menos un registro.');return}if(!confirm('Se integrarán '+sources.length+' registros en «'+selected.name+'». Los originales quedarán archivados y ocultos al público. ¿Continuar?'))return;for(const source of sources)mergeProductRecord(selected,source);remember();dirty=true;drawEditor();tell('Registros integrados. Revisa modelos, colores y fotos; después guarda y publica.')}));
  host.append(box);
 }
 function models(host){
  const section=make('section');section.append(make('h2','Modelos, medidas y presentaciones'),make('p','Registra cada combinación comercial de espesor, ancho y longitud como una opción de catálogo. El cliente podrá elegir únicamente las medidas que publiques aquí; si hay varias longitudes compatibles, aparecerán como selector al cotizar.'));selected.presets||=[];
  for(const [i,v]of selected.presets.entries()){
   const row=make('details');row.open=true;row.append(make('summary','Modelo '+(i+1)+': '+(v.label||v.model||'Nuevo modelo')));
   imageField(row,'Foto principal de este modelo',v.image||'',x=>v.image=x,v);field(row,'Descripción de este modelo',v.description||'',x=>v.description=x,true);field(row,'Características destacadas (una por línea)',(v.benefits||[]).join('\\n'),x=>v.benefits=x.split('\\n').map(s=>s.trim()).filter(Boolean),true);
   v.gallery||=[];collection(row,'Más fotos de este modelo',v.gallery);
   if(String(selected.category||'').toLocaleLowerCase('es')==='cubiertas'){
    v.calculator||={managed:false,enabled:false,verified:false,totalWidth:'',lap:'',lengths:'',accessoryCodes:[]};
    v.calculator.accessoryCodes||=[];
   }
   for(const [key,label]of [['label','Nombre del modelo / presentación'],['model','Código o modelo del fabricante'],['format','Formato / acabado'],['thickness','Espesor (con unidad)'],['width','Ancho comercial (m)'],['usefulWidth','Ancho útil instalado (m)'],['length','Longitud disponible para cotizar (m)'],['yield','Rendimiento'],['unit','Unidad de venta'],['source','Observaciones de la ficha']])field(row,label,v[key],x=>{v[key]=x;if(['thickness','width','usefulWidth','length'].includes(key)&&v.calculator?.enabled)v.calculator.verified=false});
   if(String(selected.category||'').toLocaleLowerCase('es')==='cubiertas'){
    v.calculator||={enabled:false,verified:false,totalWidth:v.width||'',lap:'',lengths:v.length||'',accessoryCodes:[]};
    const calcBox=make('section');calcBox.className='mp-model-calculator-settings';
    calcBox.append(make('h3','Integración con la calculadora de materiales'),make('p','Activa este modelo para que sus medidas y accesorios compatibles se incorporen a la calculadora pública. El ancho útil, espesor y largo comercial se toman de esta ficha. El ancho total, traslape y accesorios se configuran aquí. Confirma la ficha técnica únicamente cuando el proveedor haya validado los datos.'));
    check(calcBox,'Incluir este modelo en la calculadora de materiales',v.calculator.enabled===true,x=>{v.calculator.managed=true;v.calculator.enabled=x;if(x)v.calculator.verified=false});
    field(calcBox,'Ancho total de cubierta (m)',v.calculator.totalWidth||v.width,x=>{v.calculator.totalWidth=x;v.calculator.verified=false});
    field(calcBox,'Traslape longitudinal confirmado (m)',v.calculator.lap,x=>{v.calculator.lap=x;v.calculator.verified=false});
    field(calcBox,'Largos comerciales para cálculo (m; separar con punto y coma)',v.calculator.lengths||v.length,x=>{v.calculator.lengths=x;v.calculator.verified=false});
    check(calcBox,'Ficha técnica y medidas confirmadas por el proveedor',v.calculator.verified===true,x=>v.calculator.verified=x);
    const accessoryPanel=make('details');accessoryPanel.append(make('summary','Accesorios compatibles de la calculadora'));
    const options=window.MP_CALCULATOR_ACCESSORIES||[];
    if(options.length){
     const selectedCodes=new Set(v.calculator.accessoryCodes||[]);
     for(const item of options){
      const label=make('label'),input=make('input');input.type='checkbox';input.checked=selectedCodes.has(item.code);
      input.onchange=()=>{v.calculator.accessoryCodes=input.checked?[...new Set([...v.calculator.accessoryCodes,item.code])]:(v.calculator.accessoryCodes||[]).filter(code=>code!==item.code);dirty=true;updateCard()};
      label.append(input,document.createTextNode(' '+item.name+' · '+item.code));accessoryPanel.append(label);
     }
    }else{
     field(accessoryPanel,'Códigos MPI de accesorios compatibles (uno por línea)',(v.calculator.accessoryCodes||[]).join('\\n'),value=>v.calculator.accessoryCodes=value.split(/[\\n,;]+/).map(x=>x.trim().toUpperCase()).filter(Boolean),true);
     accessoryPanel.append(make('p','No se pudo cargar la lista maestra de accesorios. Puedes indicar códigos MPI existentes en el administrador de la calculadora.'));
    }
    calcBox.append(accessoryPanel);
    row.append(calcBox);
   }
   field(row,'Colores disponibles en este modelo (uno por línea)',(v.colors||[]).join('\\n'),x=>v.colors=x.split('\\n').map(x=>x.trim()).filter(Boolean),true);v.imageSets||={};for(const color of v.colors?.length?v.colors:selected.colors||[]){v.imageSets[color]||=[];collection(row,'Fotografías '+color+' de este modelo',v.imageSets[color])}
   const sheet=make('section');sheet.className='mp-model-technical-sheet';sheet.append(make('h3','Ficha técnica PDF de este modelo'));
   if(v.technicalSheet?.url){const a=make('a','Abrir ficha técnica del modelo ↗');a.href=v.technicalSheet.url;a.target='_blank';a.rel='noopener noreferrer';sheet.append(a,make('p',v.technicalSheet.name||'PDF del fabricante'))}else sheet.append(make('p','Adjunta aquí el PDF si este modelo tiene especificaciones diferentes. Si comparte ficha con el grupo, no necesitas cargar otro.'));
   const pdf=make('input');pdf.type='file';pdf.accept='application/pdf,.pdf';bindFiles(pdf,v,'pdf');const pdfStatus=make('p');pdfStatus.setAttribute('role','status');
   sheet.append(pdf,button(v.technicalSheet?'Reemplazar PDF de este modelo':'Adjuntar PDF de este modelo',guarded(async()=>{const chosen=pdf.files?.[0];if(!chosen)throw Error('Selecciona un PDF.');if(chosen.type!=='application/pdf'||!chosen.name.toLowerCase().endsWith('.pdf'))throw Error('Solo se admiten archivos PDF.');if(chosen.size<=0||chosen.size>10*1024*1024)throw Error('El PDF debe pesar entre 1 byte y 10 MB.');if(!selected.id){validateSelection();commit()}if(!Number.isInteger(Number(selected.id)))throw Error('Guarda primero el producto.');v.documentKey||=(crypto.randomUUID?.()||('m'+Date.now().toString(36)+Math.random().toString(36).slice(2,9))).replace(/[^a-z0-9_-]/gi,'');pdfStatus.textContent='Subiendo ficha del modelo…';v.technicalSheet=await MP.uploadTechnicalDocument(chosen,'products/'+selected.id+'-model-'+v.documentKey+'.pdf');removeAttachment(v,'pdf');dirty=true;pdfStatus.textContent='PDF asociado al modelo. Guarda y publica para mostrarlo.';drawEditor()})));
   if(v.technicalSheet?.path)sheet.append(button('Retirar PDF de este modelo',()=>{if(!confirm('¿Retirar el PDF de este modelo?'))return;v.technicalSheet=null;dirty=true;drawEditor()}));
   row.append(sheet,button('Eliminar este modelo',()=>{if(!confirm('¿Eliminar el modelo y sus datos del borrador?'))return;selected.presets.splice(i,1);dirty=true;drawEditor()}));section.append(row);
  }
  section.append(button('＋ Añadir modelo / medida',()=>{if(selected.presets.length>=60){tell('Cada producto admite hasta 60 modelos o presentaciones.');return}selected.presets.push({label:'',image:'',description:'',gallery:[],model:'',format:'',thickness:'',width:'',usefulWidth:'',length:'',yield:'',unit:'unidad',source:'',colors:[],documentKey:''});dirty=true;drawEditor()}));host.append(section);
 }

 const baseColors={Terracota:'#c7562d',Negro:'#191919',Verde:'#299760',Azul:'#2367bc',Rojo:'#a52d1c',Café:'#76574b',Blanco:'#f4f4f0',Gris:'#858b90',Madera:'#b18857'};
 function drawPalette(){paletteContent.replaceChildren();const colors={...baseColors,...draft.catalogColors};for(const [name,value]of Object.entries(colors)){const row=make('label',name+' '),picker=make('input');picker.type='color';picker.value=/^#[0-9a-f]{6}$/i.test(value)?value:'#808080';picker.onchange=()=>{draft.catalogColors={...draft.catalogColors,[name]:picker.value};remember();tell('Tono guardado en el borrador. Publica el catálogo para aplicarlo.')};row.append(picker);paletteContent.append(row)}const name=make('input');name.placeholder='Nombre del color nuevo';const tone=make('input');tone.type='color';tone.value='#c7562d';paletteContent.append(name,tone,button('＋ Añadir color a la bandeja',()=>{const label=name.value.trim();if(!/^[\p{L}0-9 ._-]{1,45}$/u.test(label)||['__proto__','constructor','prototype'].includes(label)){tell('Escribe un nombre de color válido de hasta 45 caracteres.');return}draft.catalogColors={...draft.catalogColors,[label]:tone.value};remember();drawPalette();if(selected&&type==='product')drawEditor();tell('Color añadido a la bandeja. Asígnalo al producto y publica.')}))}
 paletteButton.onclick=()=>{drawPalette();palette.open=true;palette.scrollIntoView({behavior:'smooth',block:'center'})};
 function validateSelection(){
  if(!selected||!dirty)return;
  if([...attachments].some(item=>!item.files))throw Error('Espera a que se recuperen los archivos de la ficha.');
  if(olderRevision!==null){
   if(!confirm('La tienda cambió desde que editaste esta ficha. ¿Quieres conservar tus cambios sobre la versión actual?'))throw Error('La ficha sigue en el borrador local.');
   olderRevision=null;
  }
  if(type==='product')normalize(selected,draft.products||[]);else if(!String(selected.name||'').trim())throw Error(type==='family'?'Escribe el nombre del grupo':'Escribe el nombre de la categoría')}
 async function saveDraft(token){validateSelection();await uploadPendingImages(token);if(token!==session||!allowed())return;commit();render();tell('Guardado en el borrador. Pulsa Guardar y publicar para mostrarlo en la página.')}
 function mayReplace(){
  return allowed()&&!busy&&(!dirty||confirm('¿Descartar los cambios de esta ficha que aún no has guardado en el borrador?'));
 }
 function clearSelection(discard=true){
  clearPendingImages(discard);selected=null;dirty=false;liveCard=null;
  feedback.clear();saveButtons.clear();editor.replaceChildren();
 }
 function actionBar(){const box=make('div');box.className='mp-catalog-actions';const local=make('p');local.className='mp-catalog-action-status';local.setAttribute('role','status');local.setAttribute('aria-live','polite');feedback.add(local);for(const [label,fn]of [['Guardar en el borrador',saveDraft],['Guardar y publicar',publishAll]]){const b=button(label,guarded(fn));saveButtons.add(b);box.append(b)}box.append(button('Cerrar edición',()=>{if(mayReplace())clearSelection()}),local);return box}
 function exampleSet(category,group,label){const key=slug(group+' '+label);const sets={remate:['Cumbrera principal','Remate lateral','Tapa de cumbrera','Cumbrera de tres vías'],tornillo:['Tornillo hexagonal para madera','Tornillo autoperforante','Tornillo con arandela','Tornillo para perfil metálico'],perfil:['Perfil angular','Perfil principal','Perfil omega','Perfil de unión'],canaleta:['Canaleta semicircular','Canaleta rectangular','Canal recolector','Canaleta con salida'],cubierta:['Teja española','Teja Roma','Teja trapezoidal','Cubierta translúcida'],acabado:['Panel de pared','Piso SPC','Cielo raso','Cornisa'],herramienta:['Taladro','Destornillador','Llave','Cinta métrica'],maquinaria:['Mezcladora','Compactadora','Cortadora','Equipo de elevación'],material:['Perfil estructural','Soporte','Plancha','Unión'],vehiculo:['Vehículo de carga','Camioneta','Remolque','Vehículo utilitario'],servicio:['Asesoría','Instalación','Transporte','Mantenimiento']};const kind=/tornill|fijacion|capuch/.test(key)?'tornillo':/cumbr|remate|limat/.test(key)?'remate':/canal|recolect/.test(key)?'canaleta':/perfil|omega|angular|union/.test(key)?'perfil':({'Cubiertas':'cubierta','Acabados':'acabado','Herramientas':'herramienta','Maquinarias':'maquinaria','Vehículos':'vehiculo','Servicios':'servicio','Materiales':'material'}[category]||'tornillo');return sets[kind].map((name,i)=>({name,image:'uploads/products/guia-'+kind+'-'+(i+1)+'.png',description:'Ejemplo ficticio de '+name.toLowerCase()+'. Presentación '+(i+1)+' para practicar la edición de fotos, características y medidas. Reemplaza estos datos por la ficha real.',length:(50+i*25)+' mm (ficticio)',width:(6+i*2)+' mm (ficticio)',color:['Gris','Blanco','Negro','Terracota'][i]}))}
 window.MP_CATALOG_EXAMPLES=exampleSet;
 function addExamples(){if(!allowed())return;if(dirty){tell('Guarda el borrador de este producto antes de cargar ejemplos. Los botones de guardar están arriba.');return}const category=selected?.category||(filter.value!=='Todas las categorías'?filter.value:'')||draft.categories?.[0]?.name;if(!category)return;const group=selected?.subcategory||groupFilter.value||'';const family=families(draft).find(f=>f.category===category&&f.key===group);const label=family?.label||selected?.name||group;if(!confirm('¿Añadir cuatro ejemplos FICTICIOS en '+(label||category)+'? Se guardarán como borradores, sin publicarse.'))return;const samples=exampleSet(category,group,label);draft.products||=[];if(draft.products.length+4>500){tell('No hay espacio para cuatro ejemplos en el catálogo.');return}const targetGroup=group||slug(category==='Accesorios'?'tornillos-y-fijaciones':category);for(let i=0;i<samples.length;i++){const sample=samples[i],marker='[EJEMPLO FICTICIO] '+sample.name;if(draft.products.some(p=>p.category===category&&p.subcategory===targetGroup&&p.name===marker))continue;const p=blank(category);p.id=Math.max(0,...draft.products.map(p=>Number(p.id)||0))+1;p.name=marker;p.subcategory=targetGroup;p.published=false;p.image=sample.image;p.description=sample.description;p.colors=[sample.color];p.presets=[{label:sample.name+' · guía '+(i+1),image:p.image,description:p.description,width:sample.width,length:sample.length,unit:'unidad',colors:p.colors,source:'EJEMPLO FICTICIO: medidas sin validez comercial'}];draft.products.push(p)}remember();mode.value='products';filter.value=category;render();groupFilter.value=targetGroup;render();tell('Cuatro ejemplos disponibles en este grupo, con imágenes diferentes. Son borradores; puedes abrirlos y editarlos.');}

 examples.onclick=addExamples;
 function publishedContext(){const section=make('section');section.className='mp-published-category';const category=type==='category'?selected.name:selected.category;const group=type==='product'?selected.subcategory:type==='family'?selected.key:'';const family=families(draft).find(f=>f.category===category&&f.key===group);section.append(make('h2','Publicado en '+(family?.label||group||category||'esta categoría')),make('p','Categoría: '+(category||'')),button('Ver todos los productos de esta categoría',()=>{groupFilter.value='';filter.value=category;mode.value='products';render();gallery.scrollIntoView({behavior:'smooth',block:'start'})}));const rows=(current.products||[]).filter(p=>p.category===category&&(!group||p.subcategory===group)&&p.published!==false&&(current.categories||[]).some(c=>c.name===category&&c.visible!==false));const grid=make('div');grid.className='mp-saved-media-grid';for(const p of rows){for(const model of p.presets?.length?p.presets:[{}]){const card=make('article');card.className='mp-saved-media-card';card.append(picture(model.image||p.image,model.label||p.name),make('strong',p.name),make('p',model.label||model.model||''),make('p',[model.width&&'Ancho: '+model.width,model.length&&'Largo: '+model.length,model.thickness&&'Espesor: '+model.thickness].filter(Boolean).join(' · ')),make('p','Colores: '+(model.colors?.length?model.colors:p.colors||[]).join(', ')),make('p','Publicado en la página'),button('Editar este producto',()=>open((draft.products||[]).find(x=>x.id===p.id)||p,'product')));grid.append(card)}}section.append(make('p',rows.length+' productos publicados · '+grid.children.length+' modelos. Todos se muestran aquí; desplázate para verlos.'),grid);if(!rows.length)section.append(make('p','Todavía no hay productos publicados en este grupo. El nuevo producto aparecerá después de guardar y publicar.'));const sampleRows=(draft.products||[]).filter(p=>p.category===category&&(!group||p.subcategory===group)&&p.name.startsWith('[EJEMPLO FICTICIO]')&&p.published===false);const exampleGrid=make('div');exampleGrid.className='mp-saved-media-grid';for(const p of sampleRows){const card=make('article');card.className='mp-saved-media-card';card.append(picture(p.image,p.name),make('strong',p.name),make('p',p.description),button('Editar ejemplo',()=>open(p,'product')));exampleGrid.append(card)}section.append(make('h3','Ejemplos de guía · sin publicar'),button('＋ Cargar 4 ejemplos ficticios',addExamples));if(sampleRows.length)section.append(exampleGrid);return section}
 function drawEditor(){editor.replaceChildren();feedback.clear();saveButtons.clear();if(!selected)return;const form=make('div'),aside=make('aside');form.className='mp-media-editor-fields';aside.className='mp-media-editor-preview';const layout=make('div');layout.className='mp-media-editor-layout';liveCard=make('article');liveCard.className='mp-media-preview-card';aside.append(make('h2','Vista previa del nuevo producto o de tus cambios'),liveCard);form.append(make('h2',type==='product'?'Editar producto y sus modelos':type==='family'?'Editar grupo':'Editar categoría'),make('p','Editando: '+(selected.name||'Producto nuevo')+' · '+(selected.category||'Categoría')));
  const existing=type==='category'&&(draft.categories||[]).some(c=>c.name===selected._originalName);const name=field(form,'Nombre',selected.name,v=>selected.name=v);if(existing&&member?.role!=='owner'){name.readOnly=true;form.append(make('p','El administrador puede renombrar categorías existentes. Puedes editar sus fotos y descripción.'))}
  if(type==='product')field(form,'Subtítulo del producto',selected.subtitle,v=>selected.subtitle=v);field(form,'Descripción / texto visible',selected.description,v=>selected.description=v,true);form.append(actionBar());const publishedRecord=type==='product'?(current.products||[]).find(p=>p.id===selected.id):(current.categories||[]).find(c=>c.name===selected._originalName);if(publishedRecord?.image){const publishedBox=make('details');publishedBox.append(make('summary','Ver foto actualmente publicada'),picture(publishedRecord.image,publishedRecord.name),button('Descargar foto publicada',guarded(()=>downloadImage(publishedRecord.image))));form.append(publishedBox)}imageField(form,'Foto principal',selected.image,v=>selected.image=v);
  if(type==='product'){
   const familyRecord=families(draft).find(f=>f.category===selected.category&&f.key===selected.subcategory);
   const sharedDoc=familyRecord?.technicalSheet||null;
   const docs=make('section');docs.className='mp-product-technical-sheet';
   docs.append(make('h2','Ficha técnica compartida del grupo'),make('p','Una ficha puede servir para todos los colores, modelos y variantes de este grupo cuando comparten las mismas especificaciones. Adminístrala una sola vez desde el grupo; los productos heredan el documento automáticamente.'));
   if(sharedDoc?.url){const link=make('a','Abrir ficha técnica compartida ↗');link.href=sharedDoc.url;link.target='_blank';link.rel='noopener noreferrer';docs.append(link,make('p',(sharedDoc.name||'Ficha PDF')+' · Se comparte con los productos y variantes de '+(familyRecord?.label||selected.subcategory)+'.'));}
   else docs.append(make('p','Este grupo todavía no tiene una ficha técnica compartida. Abre la configuración del grupo para cargarla una sola vez.'));
   if(familyRecord)docs.append(button('Administrar ficha del grupo',()=>open(familyRecord,'family')));
   const currentDoc=selected.technicalSheet||null;
   if(currentDoc?.url){docs.append(make('h3','Documento exclusivo de este producto'));const link=make('a','Abrir ficha exclusiva ↗');link.href=currentDoc.url;link.target='_blank';link.rel='noopener noreferrer';docs.append(link,make('p','Esta ficha solo se aplica a este producto y prevalece sobre la compartida.'));}
   if(!sharedDoc?.url){docs.append(make('p','Si todos los modelos y colores comparten las mismas características, utiliza la ficha compartida del grupo para evitar cargar el mismo PDF repetidamente.'));}
   if(!familyRecord)docs.append(make('p','No existe un grupo configurado para esta subcategoría. Crea o administra el grupo antes de asignar una ficha compartida.'));
   if(currentDoc?.url)docs.append(button('Retirar ficha exclusiva',()=>{if(!confirm('¿Retirar la ficha exclusiva? El producto volverá a utilizar la ficha compartida del grupo, si existe.'))return;selected.technicalSheet=null;dirty=true;drawEditor()}));   if(!currentDoc?.url){const unique=make('details');unique.append(make('summary','Ficha exclusiva de este producto (solo si sus especificaciones son diferentes)'));const file=make('input');file.type='file';file.accept='application/pdf,.pdf';bindFiles(file,selected,'pdf');const status=make('p');status.setAttribute('role','status');const upload=button('Cargar ficha exclusiva',guarded(async()=>{const chosen=file.files?.[0];if(!chosen)throw Error('Selecciona un PDF.');if(chosen.type!=='application/pdf'||!chosen.name.toLowerCase().endsWith('.pdf'))throw Error('Solo se admiten archivos PDF.');if(chosen.size<=0||chosen.size>10*1024*1024)throw Error('El PDF debe pesar entre 1 byte y 10 MB.');if(!selected.id){validateSelection();commit()}if(!Number.isInteger(Number(selected.id)))throw Error('Guarda primero el producto para asignarle un identificador.');status.textContent='Subiendo PDF exclusivo…';const saved=await MP.uploadTechnicalDocument(chosen,'products/'+selected.id+'.pdf');selected.technicalSheet=saved;removeAttachment(selected,'pdf');dirty=true;status.textContent='Ficha exclusiva cargada. Guarda y publica para mostrarla.';drawEditor()}));unique.append(make('p','Utiliza esta opción únicamente cuando el producto tenga medidas o composición diferentes a la ficha compartida del grupo.'),file,upload,status);docs.append(unique)}
   form.append(docs);
  }
  if(type==='family'){
   const docs=make('section');docs.className='mp-product-technical-sheet';
   docs.append(make('h2','Ficha técnica compartida del grupo'),make('p','Carga aquí una sola ficha del fabricante. Se utilizará automáticamente en todos los productos, colores y modelos que pertenezcan a este grupo, salvo que un producto tenga una ficha exclusiva.'));
   const currentDoc=selected.technicalSheet||null;
   const groupProducts=(draft.products||[]).filter(p=>p.category===selected.category&&p.subcategory===(selected.key||slug(selected.name)));
   if(currentDoc?.url){const link=make('a','Abrir ficha técnica publicada ↗');link.href=currentDoc.url;link.target='_blank';link.rel='noopener noreferrer';docs.append(link,make('p',(currentDoc.name||'Ficha PDF')+' · Compartida con '+groupProducts.length+' productos.'));}
   else docs.append(make('p','Todavía no hay ficha compartida. Puedes cargarla una sola vez para todo el grupo.'));
   const file=make('input');file.type='file';file.accept='application/pdf,.pdf';bindFiles(file,selected,'pdf');file.setAttribute('aria-label','Seleccionar ficha técnica PDF del grupo');const status=make('p');status.setAttribute('role','status');
   const upload=button(currentDoc?'Reemplazar ficha compartida':'Cargar ficha técnica compartida',guarded(async()=>{
    const chosen=file.files?.[0];if(!chosen)throw Error('Selecciona un archivo PDF.');
    if(chosen.type!=='application/pdf'||!chosen.name.toLowerCase().endsWith('.pdf'))throw Error('Solo se admiten archivos PDF.');
    if(chosen.size<=0||chosen.size>10*1024*1024)throw Error('El PDF debe pesar entre 1 byte y 10 MB.');
    if(!groupProducts.length)throw Error('Añade primero al menos un producto al grupo para asignar una ruta segura a la ficha.');
    const stableKey=String(selected.category)+'::'+String(selected.key||slug(selected.name));let hash=2166136261;for(const ch of stableKey){hash^=ch.codePointAt(0);hash=Math.imul(hash,16777619)}const anchorId=1000000000+(hash>>>0)%900000000;
    status.textContent='Subiendo la ficha compartida…';
    const saved=await MP.uploadTechnicalDocument(chosen,'products/'+anchorId+'.pdf');
    selected.technicalSheet=saved;removeAttachment(selected,'pdf');dirty=true;status.textContent='Ficha compartida cargada para este grupo. Se reutilizará para todos sus productos, modelos y colores. Guarda y publica el catálogo para aplicarla.';
    tell('Ficha técnica compartida cargada. Guarda y publica el catálogo para que todos los modelos y colores la utilicen.');
    drawEditor();
   }));
   docs.append(file,upload,status);
   if(currentDoc?.url)docs.append(button('Retirar ficha compartida',()=>{if(!confirm('¿Retirar la ficha compartida? Los productos sin ficha exclusiva dejarán de mostrar el PDF.'))return;selected.technicalSheet=null;dirty=true;drawEditor()}));
   docs.append(make('p','Productos incluidos: '+groupProducts.length+'. Los colores y variantes heredan esta ficha sin duplicar archivos.'));
   form.append(docs);
  }
  if(type==='family'){form.append(button('＋ Añadir producto / subcategoría en este grupo',()=>{if(dirty){tell('Primero guarda el grupo para añadir productos dentro.');return}const category=selected.category,key=selected.key;clearPendingImages();type='product';selected=blank(category);selected.subcategory=key;dirty=true;drawEditor()}));const groupItems=make('details');groupItems.open=true;groupItems.append(make('summary','Productos / subcategorías de este grupo'));for(const p of (draft.products||[]).filter(p=>p.category===selected.category&&p.subcategory===(selected.key||slug(selected.name)))){const row=make('article');row.className='mp-saved-media-card';row.append(picture(p.image,p.name),make('strong',p.name),make('p',p.published!==false?'Marcado para publicar':'Borrador'),button('Editar producto / subcategoría',()=>open(p,'product')),button('Eliminar producto de este grupo',()=>{if(!confirm('¿Eliminar '+p.name+' del borrador?'))return;draft.products=draft.products.filter(x=>x.id!==p.id);remember();drawEditor();render()}));groupItems.append(row)}form.append(groupItems);choose(form,'Categoría del grupo',selected.category,(draft.categories||[]).map(c=>[c.name,c.name]),v=>selected.category=v);form.append(make('p','Este grupo reúne productos del mismo tipo. Usa Añadir producto y selecciona esta categoría y su tipo: '+(selected.key||slug(selected.name))));}if(type==='product'){field(form,'Características destacadas del producto (una por línea)',(selected.catalogBenefits||[]).join('\n'),v=>selected.catalogBenefits=v.split('\n').map(s=>s.trim()).filter(Boolean),true);choose(form,'Categoría',selected.category,(draft.categories||[]).map(c=>[c.name,c.name]),v=>{selected.category=v;drawEditor()});const types=families(draft).filter(f=>f.category===selected.category).map(f=>[f.key,f.label]);if(!types.some(f=>f[0]===selected.subcategory))types.unshift([selected.subcategory,selected.subcategory]);choose(form,'Seleccionar grupo existente',selected.subcategory,types,v=>{selected.subcategory=v;drawEditor()});form.append(button('＋ Crear otro producto en este mismo tipo',()=>{if(!mayReplace())return;const previous=selected;clearPendingImages();selected=blank(previous.category);selected.subcategory=previous.subcategory;dirty=true;drawEditor()}));const groupAdvanced=make('details');groupAdvanced.append(make('summary','Cambiar la clave del grupo manualmente (opcional)'));field(groupAdvanced,'Tipo / subcategoría (ejemplo: española, Roma, ACP, perfiles)',selected.subcategory,v=>selected.subcategory=v);form.append(make('p','Este producto y sus modelos se muestran DENTRO del grupo seleccionado, no como otra categoría en la portada.'),groupAdvanced);const swatches=make('div');swatches.className='mp-catalog-colors';for(const [name,hex]of Object.entries({...baseColors,...draft.catalogColors})){const l=make('label'),dot=make('span'),input=make('input');input.type='checkbox';input.checked=(selected.colors||[]).includes(name);dot.style.backgroundColor=/^#[0-9a-f]{6}$/i.test(hex)?hex:'#808080';input.onchange=()=>{selected.colors=input.checked?[...new Set([...(selected.colors||[]),name])]:(selected.colors||[]).filter(c=>c!==name);dirty=true;drawEditor()};l.append(input,dot,document.createTextNode(name));swatches.append(l)}form.append(make('h3','Seleccionar colores de la bandeja'),swatches,button('Crear un color nuevo',()=>paletteButton.onclick()));field(form,'Colores disponibles (uno por línea)',(selected.colors||[]).join('\n'),v=>selected.colors=v.split('\n').map(x=>x.trim()).filter(Boolean),true);form.append(button('Editar las fotos de estos colores',()=>drawEditor()));consolidationPanel(form);field(form,'Precio (0 = precio a cotizar)',selected.price,v=>selected.price=v);check(form,'Disponible y visible al público',selected.published!==false,v=>selected.published=v);check(form,'Producto destacado',selected.featured===true,v=>selected.featured=v);collection(form,'Más fotos del producto',selected.gallery||=[]);selected.imageSets||={};for(const color of selected.colors||[])collection(form,'Fotos del color '+color,selected.imageSets[color]||=[]);models(form)}else if(type==='category'){if(member?.role==='owner')check(form,'Mostrar esta categoría al público',selected.visible!==false,v=>selected.visible=v);else form.append(make('p','La visibilidad de categorías la controla el administrador principal. Puedes editar el contenido de esta ficha.'));form.append(make('p','Al ocultar una categoría, también se ocultan del público todos sus productos, sin eliminarlos. Al volver a mostrarla, se recuperan los productos que sigan marcados como disponibles.'));}
  layout.append(form,aside);const top=actionBar();top.className+=' mp-catalog-actions-sticky';editor.append(top,publishedContext(),layout);updateCard();

 }
 function commit(){if(pendingImages.size)throw Error('Guarda las imágenes seleccionadas antes de continuar');if(!selected||!dirty)return;draft.products||=[];draft.categories||=[];if(type==='family'){draft.catalogFamilies||=[];const label=String(selected.name||'').trim();if(!label)throw Error('Escribe el nombre del grupo');const key=selected._originalKey||slug(selected.key||label);const i=draft.catalogFamilies.findIndex(f=>f.category===(selected._originalCategory||selected.category)&&f.key===key);const item={...(i>=0?draft.catalogFamilies[i]:{}),category:selected.category,key,label,description:selected.description||'',image:selected.image||'',technicalSheet:selected.technicalSheet||null};if(i<0)draft.catalogFamilies.push(item);else draft.catalogFamilies[i]=item;if(selected._originalCategory&&selected._originalCategory!==selected.category)draft.products=draft.products.map(p=>p.category===selected._originalCategory&&p.subcategory===key?{...p,category:selected.category}:p);selected.key=key;selected._originalKey=key;selected._originalCategory=selected.category;}else if(type==='product'){const p=normalize(selected,draft.products);if(!draft.categories.some(c=>c.name===p.category))throw Error('La categoría no existe');const i=draft.products.findIndex(x=>x.id===p.id);if(i<0){if(draft.products.length>=500)throw Error('El catálogo admite hasta 500 productos.');draft.products.push(p);}else draft.products[i]=p;selected.id=p.id;selected.name=p.name;selected.subcategory=p.subcategory;selected.price=p.price}else{const name=String(selected.name||'').trim();if(!name)throw Error('Escribe el nombre de la categoría');const index=draft.categories.findIndex(c=>c.name===selected._originalName);if(draft.categories.some((c,i)=>c.name===name&&i!==index))throw Error('Ya existe una categoría con ese nombre');const old=selected._originalName;if(index>=0&&name!==old&&member?.role!=='owner')throw Error('Solo el administrador puede renombrar una categoría existente');const item={...selected,name};delete item._originalName;if(index<0){if(draft.categories.length>=80)throw Error('El catálogo admite hasta 80 categorías.');draft.categories.push({...item,visible:true});}else{draft.categories[index]=item;if(name!==old){draft.products=draft.products.map(p=>p.category===old?{...p,category:name}:p);for(const n of draft.header?.nav||[])if(n.action==='category'&&n.target===old){n.target=name;n.label=name.toUpperCase()}}}selected={...item,_originalName:name}}dirty=false;remember();
  if(attachments.size){dirty=true;storeSelection()}
  else window.MPDrafts?.clear('catalog');
 }
 function collectMediaPaths(config){
  const paths=new Set(),seen=new Set(),visit=value=>{
   if(!value||typeof value!=='object'){if(typeof value==='string'&&value.includes('/storage/v1/object/public/media/')){try{const u=new URL(value),marker='/storage/v1/object/public/media/',i=u.pathname.indexOf(marker);if(i===0&&u.origin===new URL(window.MP_CONFIG.url).origin){const path=decodeURIComponent(u.pathname.slice(i+marker.length));if(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(?:webp|jpe?g|png|mp4|webm|mp3|m4a|ogg|wav)$/i.test(path))paths.add(path)}}catch{}}return}
   if(seen.has(value))return;seen.add(value);
   if(Array.isArray(value)){for(const item of value)visit(item)}else for(const item of Object.values(value))visit(item);
  };visit(config);return paths;
 }
 function collectTechnicalDocPaths(config){
  const paths=new Set(),add=doc=>{if(!doc)return;let path=String(doc.path||'');if(!path&&doc.url){try{const u=new URL(doc.url);const marker='/storage/v1/object/public/product-documents/';const i=u.pathname.indexOf(marker);if(i>=0)path=decodeURIComponent(u.pathname.slice(i+marker.length))}catch{}}if(/^products\/\d+(?:-model-[a-z0-9_-]+)?\.pdf$/i.test(path))paths.add(path)};
  for(const p of config?.products||[]){add(p.technicalSheet);for(const v of p.presets||[])add(v.technicalSheet)}
  for(const f of config?.catalogFamilies||[])add(f.technicalSheet);
  return paths;
 }
 async function publishAll(token){
  validateSelection();await uploadPendingImages(token);
  if(token!==session||!allowed())return;
  commit();
  const oldDocuments=collectTechnicalDocPaths(current),oldMedia=collectMediaPaths(current);
  tell('Guardando y publicando en Supabase…');
  const submitted=structuredClone(draft),payload=MPI_cleanConfig(structuredClone(submitted));
  const next=await MP.request('/rest/v1/rpc/publish_content',{method:'POST',body:{payload,expected_revision:revision,description:'Catálogo de productos, modelos, colores y fichas técnicas'}});
  if(token!==session||!allowed())return;
  if(!Number.isInteger(next))throw Error('El servidor no confirmó la publicación');
  const newDocuments=collectTechnicalDocPaths(payload),newMedia=collectMediaPaths(payload);
  // Quien publica puede haber seguido escribiendo en otra sección durante el envío.
  draft=mergePublishedDraft(submitted,draft,payload);current=structuredClone(payload);revision=next;remember();
  render();if(selected)drawEditor();
  let cleanupFailures=0,mediaCleanupFailures=0;
  for(const path of oldDocuments){if(newDocuments.has(path))continue;try{await MP.removeTechnicalDocument(path)}catch(e){cleanupFailures++;console.warn('No se pudo retirar el PDF reemplazado',path,e)}}
  const candidates=[...oldMedia].filter(path=>!newMedia.has(path));
  if(candidates.length){
   // Una foto retirada del catálogo aún puede estar en un estado o ser portada de un video.
   try{
    const safe=await window.MP_unusedMedia(candidates);
    for(const path of safe){
     if(token!==session||!allowed())return;
     try{await MP.removeMediaObject(path)}catch(e){mediaCleanupFailures++;console.warn('No se pudo retirar el archivo multimedia',path,e)}
    }
   }catch(e){mediaCleanupFailures+=candidates.length;console.warn('Se conservan los archivos porque no se pudieron verificar las referencias',e)}
  }
  if(token!==session||!allowed())return;
  tell('Tienda publicada y actualizada. '+(cleanupFailures?'PDF pendientes de limpieza: '+cleanupFailures+'.':'PDF sin referencias retirados.')+' '+(mediaCleanupFailures?'Archivos multimedia pendientes de limpieza: '+mediaCleanupFailures+'.':'Fotos y archivos multimedia reemplazados sin referencias retirados.')+' La tienda y el catálogo digital ya pueden cargar los cambios.');
  try{fields();preview()}catch(e){tell('Tienda publicada y actualizada. Recarga el panel para actualizar su previsualización.')}
  try{localStorage.setItem('mp_catalog_published',JSON.stringify({revision,time:Date.now()}))}catch{}
 }
 function open(row,kind){
  if(!allowed()||busy)return;
  if(dirty&&kind===type&&selected&&(kind==='product'?selected.id!=null&&selected.id===row.id:
    kind==='category'?selected._originalName===row.name:
    selected._originalCategory===row.category&&selected._originalKey===row.key)){
   editor.scrollIntoView({behavior:'smooth',block:'start'});return;
  }
  if(!mayReplace())return;
  clearPendingImages();selected=structuredClone(row);type=kind;dirty=false;if(kind==='category')selected._originalName=row.name;if(kind==='family'){selected.name=row.label;selected._originalKey=row.key;selected._originalCategory=row.category;}drawEditor();editor.scrollIntoView({behavior:'smooth',block:'start'})}
 function families(c){const map=new Map();for(const p of c.products||[]){if(p.mergedInto)continue;const id=p.category+'::'+p.subcategory;if(!map.has(id))map.set(id,{category:p.category,key:p.subcategory,label:p.name,name:p.name,image:p.image,description:'',count:0});map.get(id).count++}for(const f of c.catalogFamilies||[]){const id=f.category+'::'+f.key;map.set(id,{...map.get(id),...f,name:f.label,count:map.get(id)?.count||0})}return [...map.values()]}
 function renderAudit(){
  auditPanel.replaceChildren();
  const rows=(current.products||[]).filter(p=>p&&p.published!==false&&(current.categories||[]).some(cat=>cat.name===p.category&&cat.visible!==false));
  const hasImage=rows.filter(p=>String(p.image||'').trim()).length;
  const withGallery=rows.filter(p=>Array.isArray(p.gallery)&&p.gallery.length>0).length;
  const demoPresets=rows.flatMap(p=>(p.presets||[]).filter(v=>/(demo|ficticio|ejemplo|prueba)/i.test([v.source,v.label,v.model,v.format].join(' '))).map(v=>({product:p,preset:v})));
  const pending=rows.flatMap(p=>(p.presets||[]).filter(v=>/presentaci[oó]n por confirmar/i.test(v.label||'')||(!v.width&&!v.length&&!v.thickness&&!v.model)).map(v=>({product:p,preset:v})));
  const title=make('h2','Auditoría de fotografías y fichas');
  title.style.margin='0 0 8px';
  const intro=make('p','Revisión informativa de los productos publicados. No modifica, oculta ni elimina productos.');
  const metrics=make('div');
  metrics.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;margin:12px 0';
  const metric=(label,value,note)=>{const box=make('div');box.style.cssText='padding:12px;border:1px solid var(--border,#40545f);border-radius:12px;background:var(--surface,#17232a)';const strong=make('strong',String(value));strong.style.cssText='display:block;font-size:1.35rem;line-height:1.2';const caption=make('span',label);caption.style.cssText='display:block;font-weight:700;margin-top:5px';const small=make('small',note);small.style.cssText='display:block;opacity:.78;margin-top:4px';box.append(strong,caption,small);metrics.append(box)};
  const withoutGallery=rows.filter(p=>!(p.gallery||[]).length);
  metric('Productos publicados',rows.length,'Según la configuración publicada');
  metric('Con ruta de imagen',hasImage,'La ruta existe en la ficha; no certifica que la foto sea comercial');
  metric('Con galería adicional',withGallery,'De '+rows.length+' productos');
  metric('Sin galería adicional',withoutGallery.length,'Recomendación de mejora; no bloquea la publicación');
  metric('Modelos con texto DEMO / ficticio',demoPresets.length,'No deben presentarse como especificaciones confirmadas');
  metric('Presentaciones por confirmar',pending.length,'Requieren completar la ficha técnica');
  metric('Fichas PDF vinculadas',rows.filter(p=>p.technicalSheet?.url).length,'Documentos asociados a productos publicados');
  const details=make('details');
  const flaggedIds=new Set([...demoPresets.map(x=>x.product.id),...pending.map(x=>x.product.id)]);
  const summary=make('summary','Ver productos que requieren revisión ('+flaggedIds.size+')');
  details.append(summary);
  const flagged=new Map();
  for(const item of demoPresets){if(!flagged.has(item.product.id))flagged.set(item.product.id,{product:item.product,reasons:new Set()});flagged.get(item.product.id).reasons.add('Modelo con fuente DEMO / ficticia')}
  for(const item of pending){if(!flagged.has(item.product.id))flagged.set(item.product.id,{product:item.product,reasons:new Set()});flagged.get(item.product.id).reasons.add('Presentación incompleta')}
  const list=make('div');list.style.cssText='display:grid;gap:7px;margin-top:10px';
  for(const {product,reasons} of flagged.values()){
   const row=make('div');row.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:9px 0;border-top:1px solid var(--border,#40545f)';
   const info=make('div');info.append(make('strong',product.name||'Producto sin nombre'),make('small',[...reasons].join(' · ')));info.lastChild.style.cssText='display:block;opacity:.78;margin-top:3px';
   const edit=button('Revisar ficha',()=>{mode.value='products';filter.value=product.category;search.value=product.name||'';render();open(product,'product')});
   row.append(info,edit);list.append(row);
  }
  details.append(list);
  const note=make('p','La falta de galería adicional es una recomendación de mejora y no convierte por sí sola un producto en ficticio ni impide publicarlo. Los modelos identificados como DEMO o las presentaciones sin datos técnicos suficientes sí requieren revisión antes de confirmarlos comercialmente.');
  note.style.cssText='margin:12px 0 0;padding:10px 12px;border-left:3px solid #c69a2f;background:rgba(198,154,47,.08)';
  auditPanel.append(title,intro,metrics,details,note);
  auditPanel.style.cssText='margin:12px 0 18px;padding:16px;border:1px solid var(--border,#40545f);border-radius:14px;background:var(--surface,#17232a)';
 }
 function render(){const choice=filter.value;filter.replaceChildren();for(const value of ['Todas las categorías',...(draft.categories||[]).map(c=>c.name)]){const o=make('option',value);o.value=value;filter.append(o)}if([...filter.children].some(o=>o.value===choice))filter.value=choice;const groupChoice=groupFilter.value;groupFilter.replaceChildren();const allGroups=make('option','Todos los grupos');allGroups.value='';groupFilter.append(allGroups);renderAudit();for(const f of families(draft).filter(f=>filter.value==='Todas las categorías'||f.category===filter.value)){if([...groupFilter.children].some(o=>o.value===f.key))continue;const o=make('option',f.label);o.value=f.key;groupFilter.append(o)}if([...groupFilter.children].some(o=>o.value===groupChoice))groupFilter.value=groupChoice;gallery.replaceChildren();let lastGroup='';const isCategory=mode.value==='categories',isFamily=mode.value==='families';const rows=isCategory?draft.categories||[]:isFamily?families(draft):(draft.products||[]).filter(p=>!p.mergedInto);const query=search.value.toLowerCase();for(const row of rows.filter(r=>(isCategory||filter.value==='Todas las categorías'||!filter.value||r.category===filter.value)&&(isCategory||!groupFilter.value||(isFamily?r.key:r.subcategory)===groupFilter.value)&&JSON.stringify([r.name,r.label,r.category,r.subcategory,r.description,r.presets,r.technicalSheet]).toLowerCase().includes(query)).sort((a,b)=>String(a.category+'::'+(a.subcategory||a.key||'')).localeCompare(String(b.category+'::'+(b.subcategory||b.key||''))))){const groupId=row.category+'::'+(row.subcategory||row.key||'');if(!isCategory&&groupId!==lastGroup){const h=make('h2',(families(draft).find(f=>f.category===row.category&&f.key===(row.subcategory||row.key))?.label||row.subcategory||row.label||row.category)+' · '+row.category);h.className='mp-catalog-group-heading';gallery.append(h);lastGroup=groupId}const card=make('article');card.className='mp-saved-media-card';const select=make('button');select.className='mp-saved-media-open';select.type='button';select.append(picture(row.image,row.name),make('strong',row.name||row.label));select.onclick=()=>open(row,isCategory?'category':isFamily?'family':'product');const published=(isCategory?current.categories||[]:isFamily?families(current):current.products||[]).find(x=>isCategory?x.name===row.name:isFamily?x.key===row.key&&x.category===row.category:x.id===row.id);const visible=isCategory?row.visible!==false:isFamily?row.count>0:row.published!==false&&(draft.categories||[]).some(c=>c.name===row.category&&c.visible!==false);card.append(select,make('p',published?JSON.stringify(published)===JSON.stringify(row)?'Versión publicada':'Publicado · cambios en borrador':'Nuevo · sin publicar'),make('p',visible?'Visible al publicar':'No visible al público'),make('p',isCategory?row.description:isFamily?row.category+' · '+row.count+' productos':row.category+' · '+row.subcategory+' · '+(row.presets||[]).length+' modelos'),button('Abrir y editar',()=>open(row,isCategory?'category':isFamily?'family':'product')));if(!isCategory&&!isFamily){const duplicateCount=(draft.products||[]).filter(p=>p.id!==row.id&&p.category===row.category&&p.subcategory===row.subcategory&&p.published!==false&&!p.mergedInto).length;if(duplicateCount)card.append(button('Unificar duplicados ('+duplicateCount+')',()=>{open(row,'product');requestAnimationFrame(()=>{const panel=editor.querySelector('.mp-catalog-consolidation');if(panel){panel.open=true;panel.scrollIntoView({behavior:'smooth',block:'center'})}})}))}if(!isFamily&&(isCategory?member?.role==='owner':true)){const toggle=button(isCategory?(row.visible===false?'Mostrar categoría al público':'Ocultar categoría del público'):(row.published===false?'Mostrar producto al público':'Ocultar producto del público'),()=>{if(isCategory)row.visible=row.visible===false;else row.published=row.published===false;remember();render();tell((isCategory?'Visibilidad de categoría':'Disponibilidad de producto')+' cambiada en el borrador. Pulsa Guardar y publicar catálogo para aplicar el cambio al público.')});toggle.className+=' mp-catalog-visibility-toggle';card.append(toggle)}if(!isCategory&&!isFamily){const summary=make('div');summary.className='mp-catalog-models-summary';for(const model of (row.presets||[]).slice(0,4)){if(model.image)summary.append(picture(model.image,model.label||row.name));summary.append(make('p',[model.label,model.model,model.width&&'Ancho: '+model.width,model.length&&'Largo: '+model.length,model.thickness&&'Espesor: '+model.thickness].filter(Boolean).join(' · ')))}if((row.presets||[]).length>4)summary.append(make('p','＋ '+(row.presets.length-4)+' modelos más. Abre para ver todos.'));if(row.colors?.length)summary.append(make('p','Colores: '+row.colors.join(', ')));card.append(summary);for(const [label,delta]of [['Subir en orden',-1],['Bajar en orden',1]])card.append(button(label,()=>{const i=draft.products.findIndex(p=>p.id===row.id),j=i+delta;if(j<0||j>=draft.products.length)return;[draft.products[i],draft.products[j]]=[draft.products[j],draft.products[i]];draft.catalog.featuredFirst=false;remember();render()}));card.append(button('Duplicar producto',()=>{if(!mayReplace())return;clearPendingImages();selected=structuredClone(row);selected.id=null;selected.name+=' (copia)';type='product';dirty=true;drawEditor()}))}if(isFamily)card.append(button('Eliminar grupo y sus productos del borrador',()=>{const count=(draft.products||[]).filter(p=>p.category===row.category&&p.subcategory===row.key).length;if(!confirm('¿Eliminar el grupo '+row.label+' y sus '+count+' productos del borrador? Se aplicará al guardar y publicar.'))return;draft.products=(draft.products||[]).filter(p=>!(p.category===row.category&&p.subcategory===row.key));draft.catalogFamilies=(draft.catalogFamilies||[]).filter(f=>!(f.category===row.category&&f.key===row.key));if(type==='family'&&selected?.category===row.category&&selected?.key===row.key){clearPendingImages();selected=null;dirty=false;editor.replaceChildren()}remember();render();tell('Grupo retirado del borrador. Guarda y publica para reflejarlo.')}));if(!isFamily&&(!isCategory||member?.role==='owner'))card.append(button('Eliminar del borrador',()=>{if(!confirm('¿Eliminar '+row.name+' del borrador?'))return;if(isCategory&&(draft.products||[]).some(p=>p.category===row.name)){tell('Primero mueve o elimina los productos de esta categoría.');return}if(isCategory){draft.categories=draft.categories.filter(c=>c!==row);draft.header.nav=draft.header.nav.filter(n=>!(n.action==='category'&&n.target===row.name))}else draft.products=draft.products.filter(p=>p.id!==row.id);remember();render()}));gallery.append(card)}if(!gallery.children.length)gallery.append(make('p','No hay registros para este filtro. Usa Añadir producto o Añadir categoría.'))}
 add.onclick=()=>{if(!mayReplace())return;clearPendingImages();type='product';selected=blank(filter.value&&filter.value!=='Todas las categorías'?filter.value:draft.categories?.[0]?.name||'');selected.subcategory=groupFilter.value||families(draft).find(f=>f.category===selected.category)?.key||'otros';dirty=true;drawEditor();editor.scrollIntoView({behavior:'smooth',block:'start'})};addCategory.onclick=()=>{if(!mayReplace())return;clearPendingImages();type='category';selected={name:'',description:'',image:'',visible:true};dirty=true;drawEditor();editor.scrollIntoView({behavior:'smooth',block:'start'})};
 addFamily.onclick=()=>{if(!mayReplace())return;clearPendingImages();type='family';selected={name:'',category:filter.value&&filter.value!=='Todas las categorías'?filter.value:draft.categories?.[0]?.name||'',key:'',description:'',image:''};dirty=true;drawEditor();editor.scrollIntoView({behavior:'smooth',block:'start'})};

 mode.onchange=()=>{groupFilter.value='';render()};groupFilter.onchange=search.oninput=render;filter.onchange=()=>{groupFilter.value='';render()};publish.onclick=guarded(publishAll);reload.onclick=guarded(async()=>{if(!confirm('¿Cargar el catálogo publicado? Se reemplaza el borrador actual.'))return;await load();clearSelection();render()});
 function closeCatalog(){
  ++session;tab.hidden=true;nav.hidden=true;clearSelection(false);
  search.value='';mode.value='products';filter.replaceChildren();groupFilter.replaceChildren();
  palette.open=false;paletteContent.replaceChildren();gallery.replaceChildren();auditPanel.replaceChildren();message.textContent='';
 }
 window.addEventListener('mp:permissions',()=>{if(!allowed())closeCatalog();else nav.hidden=false});
 window.addEventListener('mp:session-locked',closeCatalog);
 window.addEventListener('beforeunload',event=>{
  if(dirty&&allowed()&&MP.session&&!window.MPDrafts?.safe('catalog')){event.preventDefault();event.returnValue=''}
 });
})();
