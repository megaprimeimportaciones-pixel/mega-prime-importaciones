'use strict';
(()=>{
 const initial={
  address:'Av. Bolivariana y Convenio de San Agustín, frente al Estadio alterno Neptalí Barona, 180204 Ambato, Ecuador',
  hours:'Lunes a viernes: 8:00 AM – 6:00 PM\nSábados: 8:00 AM – 3:00 PM\nDomingos: Cerrado',
  arrival:'Estacionamiento disponible',
  latitude:-1.2658647,
  longitude:-78.6118951
 };
 function point(lat,lng){
  if(lat==null||lng==null||lat===''||lng==='')return null;
  const latitude=Number(lat),longitude=Number(lng);
  return Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180?{latitude,longitude}:null;
 }
 function coordinates(text){
  const match=text.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  return match?point(match[1],match[2]):null;
 }
 function parse(raw){
  const value=String(raw||'').trim();
  if(!value||value.length>4000)throw Error('Escribe una dirección o pega un enlace de Google Maps.');
  let url;
  try{url=new URL(value)}catch{}
  if(!url)return {address:value,mapsUrl:'',...coordinates(value)};
  if(url.protocol!=='https:'||url.username||url.password)throw Error('Usa un enlace HTTPS de Google Maps.');
  const short=url.hostname==='maps.app.goo.gl'||(url.hostname==='goo.gl'&&url.pathname.startsWith('/maps/'));
  const maps=url.hostname==='maps.google.com'||(['www.google.com','google.com','www.google.com.ec','google.com.ec'].includes(url.hostname)&&/^\/maps(?:\/|$)/.test(url.pathname));
  if(!short&&!maps)throw Error('Pega el enlace de Google Maps del local o escribe su dirección.');
  let path=url.pathname;
  try{path=decodeURIComponent(path)}catch{}
  const terms=url.searchParams.get('query')||url.searchParams.get('q')||url.searchParams.get('destination')||'';
  const pinned=(path+url.search).match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  const place=path.match(/\/place\/([^/]+)/)?.[1]?.replace(/\+/g,' ').trim()||'';
  const center=path.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  const coords=(pinned&&point(pinned[1],pinned[2]))||coordinates(terms)||coordinates(place)||(!terms&&!place&&center&&point(center[1],center[2]));
  const address=terms||place||(coords?coords.latitude+', '+coords.longitude:'Ubicación en Google Maps');
  return {address,mapsUrl:short||(!coords&&!terms&&!place)?url.href:'',...coords};
 }
 function resolve(location={}){
  const addr=String(location.address||'').trim();
  const configured=point(location.latitude,location.longitude);
  const fallback=!location.mapsUrl&&!configured&&(!addr||/^ubicaci[oó]n (?:pendiente de|por) confirmar$/i.test(addr));
  const atInitialPoint=configured&&Math.abs(configured.latitude-initial.latitude)<0.000001&&Math.abs(configured.longitude-initial.longitude)<0.000001;
  const data=fallback?{...location,...point(initial.latitude,initial.longitude),address:initial.address}:{...location};
  if(fallback||atInitialPoint){
   if(/^P9MQ\+M65\b/i.test(addr))data.address=initial.address;
   if(!data.hours||data.hours==='Horario por confirmar')data.hours=initial.hours;
   if(data.arrival===undefined)data.arrival=initial.arrival;
  }
  const coords=point(data.latitude,data.longitude);
  const query=coords?coords.latitude+','+coords.longitude:data.address;
  const encoded=encodeURIComponent(query||'');
  const openUrl=data.mapsUrl||('https://www.google.com/maps/search/?api=1&query='+encoded);
  const embedUrl=!query||(data.mapsUrl&&data.address==='Ubicación en Google Maps')?'':'https://www.google.com/maps?q='+encoded+'&output=embed';
  let safeOpenUrl='';
  try{const url=new URL(openUrl);if(url.protocol==='https:'&&!url.username&&!url.password)safeOpenUrl=url.href}catch{}
  return {...data,openUrl:safeOpenUrl,embedUrl};
 }
 window.MP_LOCATION={resolve,parse};
 const tab=document.getElementById('contentTab');
 if(!tab)return;
 const editor=document.createElement('details');
 editor.id='mpLocationEditor';
 editor.dataset.permission='edit_content';
 editor.innerHTML='<summary>Dirección del local</summary><p id="mpLocationCurrent"></p><button type="button" id="mpLocationEdit">Modificar dirección y mapa</button><div id="mpLocationFields" hidden><label>Dirección o enlace compartido de Google Maps<input id="mpLocationAddress" type="text" autocomplete="off" placeholder="Pega el enlace de Google Maps o escribe la dirección"></label><p>Para fijar el punto exacto, abre Google Maps, selecciona el establecimiento, copia sus coordenadas y colócalas abajo.</p><div class="mp-location-coordinates"><label>Latitud<input id="mpLocationLat" type="number" step="any" inputmode="decimal" placeholder="-1.XXXXXX"></label><label>Longitud<input id="mpLocationLng" type="number" step="any" inputmode="decimal" placeholder="-78.XXXXXX"></label></div><div class="mp-location-preview"><iframe id="mpLocationMapPreview" title="Vista previa de la ubicación seleccionada" loading="lazy" referrerpolicy="no-referrer" hidden></iframe><a id="mpLocationOpenMap" target="_blank" rel="noopener noreferrer" hidden>Abrir punto en Google Maps ↗</a></div><label>Horarios de atención<textarea id="mpLocationHours" rows="3"></textarea></label><label>Cómo llegar<input id="mpLocationArrival" type="text"></label><button type="button" id="mpLocationPreview">Previsualizar ubicación</button><button type="button" id="mpLocationSave">Guardar y publicar dirección</button></div><p id="mpLocationStatus" role="status" aria-live="polite"></p><style>#mpLocationEditor .mp-location-coordinates{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}#mpLocationEditor .mp-location-preview{margin:12px 0}#mpLocationMapPreview{width:100%;height:230px;border:1px solid #40545f;border-radius:10px}#mpLocationOpenMap{display:inline-block;margin-top:8px;color:#e8b94e}@media(max-width:600px){#mpLocationEditor .mp-location-coordinates{grid-template-columns:1fr}}</style>';
 tab.insertBefore(editor,tab.querySelector('.editor'));
 const currentAddress=$('mpLocationCurrent'),field=$('mpLocationAddress'),status=$('mpLocationStatus'),save=$('mpLocationSave');
 const hours=$('mpLocationHours'),arrival=$('mpLocationArrival'),latField=$('mpLocationLat'),lngField=$('mpLocationLng'),mapPreview=$('mpLocationMapPreview'),openMap=$('mpLocationOpenMap');
 let source='',busy=false,dirty=false;
 window.MP_pendingContent?.add(()=>dirty||busy);
 const inputs=[field,latField,lngField,hours,arrival];
 const signature=config=>configSignature(config.location||{});
 $('mpLocationFields').addEventListener('input',()=>{
  dirty=true;
  window.MPDrafts?.save('location',{source,values:inputs.map(node=>node.value)});
 });
 window.MPDrafts?.register('location',{
  allowed:()=>MP_can('edit_content'),
  restore(data){
   if(!data?.source||!Array.isArray(data.values)||data.values.length!==inputs.length||dirty||busy)return;
   source=data.source;
   inputs.forEach((node,i)=>node.value=data.values[i]);
   dirty=true;
   $('mpLocationFields').hidden=false;
   editor.open=true;
   refresh();
   // El enlace pendiente no se envía a Google al recuperar el formulario.
   status.textContent=source===signature(current)?'Borrador de dirección recuperado en este dispositivo.':'Otra sesión cambió la ubicación. Copia tus cambios antes de volver a pulsar «Modificar dirección y mapa».';
  }
 });
 function refresh(){currentAddress.textContent='Dirección actual: '+(resolve(current.location).address||'Pendiente de confirmar')}
 function previewMap(){
  const coords=point(latField.value,lngField.value);
  const query=coords?coords.latitude+','+coords.longitude:field.value.trim();
  if(!query){mapPreview.hidden=true;openMap.hidden=true;return}
  const encoded=encodeURIComponent(query);
  mapPreview.src='https://www.google.com/maps?q='+encoded+'&output=embed';
  mapPreview.hidden=false;
  openMap.href=coords?'https://www.google.com/maps/search/?api=1&query='+encoded:'https://www.google.com/maps/search/?api=1&query='+encoded;
  openMap.hidden=false;
 }
 $('mpLocationPreview').onclick=()=>{try{if(latField.value||lngField.value){if(!point(latField.value,lngField.value))throw Error('Ingresa una latitud y longitud válidas.')}previewMap();status.textContent='Vista previa actualizada. Comprueba que el marcador esté sobre tu local.'}catch(error){status.textContent=error.message}};
 [field,latField,lngField].forEach(input=>input.addEventListener('change',()=>{if(input===latField||input===lngField){if((latField.value&&!lngField.value)||(!latField.value&&lngField.value))return}previewMap()}));
 window.MP_openLocationEditor=()=>{editor.open=true;refresh();editor.scrollIntoView({behavior:'smooth',block:'start'})};
 editor.addEventListener('toggle',()=>{if(editor.open)refresh()});
 window.addEventListener('mp:draft-changed',()=>{if(editor.open)refresh()});
 $('mpLocationEdit').onclick=()=>{
  if(busy||!MP_can('edit_content'))return;
  if(dirty&&!confirm('Hay cambios sin publicar en la dirección. ¿Quieres descartarlos y volver a cargar los datos publicados?'))return;
  dirty=false;
  window.MPDrafts?.clear('location');
  source=signature(current);
  const location=resolve(current.location);
  field.value=location.mapsUrl||location.address||'';
  hours.value=location.hours||'';
  arrival.value=location.arrival||'';
  latField.value=location.latitude??'';lngField.value=location.longitude??'';
  $('mpLocationFields').hidden=false;
  status.textContent='';
  previewMap();
  field.focus();field.select();
 };
 save.onclick=async()=>{
  if(busy||!MP_can('edit_content'))return;
  const account=MP.session?.user?.id;
  if(!account)return;
  busy=save.disabled=field.disabled=hours.disabled=arrival.disabled=latField.disabled=lngField.disabled=true;
  status.textContent='Publicando la dirección…';
  try{
   const original=resolve(current.location);
   let place=field.value.trim()===(original.mapsUrl||original.address)
    ?{address:original.address,mapsUrl:original.mapsUrl||'',...point(original.latitude,original.longitude)}
    :parse(field.value);
   const hasLat=latField.value.trim()!==''||lngField.value.trim()!=='';
   if(hasLat){const coords=point(latField.value,lngField.value);if(!coords)throw Error('La latitud y longitud deben estar completas y dentro de los rangos válidos.');place={...place,...coords,mapsUrl:''};}
   if(!place.latitude||!place.longitude){if(place.latitude===0||place.longitude===0){}else if(!place.mapsUrl&&!place.address)throw Error('No se pudo determinar la ubicación. Introduce una dirección o coordenadas.');}
   const latest=(await MP.table('content','?id=eq.1'))[0];
   if(account!==MP.session?.user?.id||!MP_can('edit_content'))return;
   if(!latest?.config||!Number.isInteger(latest.revision))throw Error('No se encontró la versión publicada.');
   if(source!==signature(latest.config))throw Error('La dirección cambió en otra sesión. Vuelve a abrir Modificar dirección.');
   const location={...latest.config.location,...place,latitude:place.latitude??null,longitude:place.longitude??null,hours:hours.value.trim(),arrival:arrival.value.trim(),visible:true};
   const footer={...latest.config.footer,location:location.address,address:''};
   const visibility={...latest.config.visibility,sections:{...latest.config.visibility?.sections,ubicacion:true}};
   const payload={...latest.config,location,footer,visibility},previous=current;
   await publishConfig(payload,'Dirección del local',latest.revision);
   if(account!==MP.session?.user?.id||!MP_can('edit_content'))return;
   window.MPDrafts?.clear('location');
   const rebased=mergePublishedDraft(previous,draft,payload);
   draft={...rebased,location,footer:{...rebased.footer,location:footer.location,address:footer.address},visibility:{...rebased.visibility,sections:{...rebased.visibility?.sections,ubicacion:true}}};
   fields();preview();refresh();
   dirty=false;
   $('mpLocationFields').hidden=true;
   status.textContent='Dirección publicada en la página principal.';
  }catch(error){status.textContent=error.message||'No se pudo publicar la dirección.'}
  finally{busy=save.disabled=field.disabled=hours.disabled=arrival.disabled=latField.disabled=lngField.disabled=false}
 };
 window.addEventListener('mp:session-locked',()=>{dirty=false;editor.open=false;$('mpLocationFields').hidden=true;field.value=hours.value=arrival.value=latField.value=lngField.value=currentAddress.textContent=status.textContent='';mapPreview.removeAttribute('src');mapPreview.hidden=openMap.hidden=true;source=''});
})();
