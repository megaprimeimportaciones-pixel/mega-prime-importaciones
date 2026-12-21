'use strict';
// Cada destino puede seguir al principal o tener un contacto propio.
window.MP_CONTACTS={
 greeting(c){
  const custom=String(c?.whatsapp?.welcome||'').trim();
  const old=['Hola','Hola, quisiera información.','Hola, quisiera información de Mega Prime Importaciones.'];
  return custom&&!old.includes(custom)?custom:
   '¡Hola, Mega Prime Importaciones! Me gustaría conocer sus productos, precios y disponibilidad. ¿Me pueden ayudar?';
 },
 normalize(raw){
  let number=String(raw??'').trim().replace(/[\s().-]/g,'').replace(/^00/,'+');
  if(/^0\d{9}$/.test(number))number='+593'+number.slice(1);
  if(/^593\d{9}$/.test(number))number='+'+number;
  if(!/^\+[1-9]\d{7,14}$/.test(number))throw Error('Usa código de país, por ejemplo +593 seguido de los 9 dígitos del celular.');
  return number;
 },
 valid(raw){try{return this.normalize(raw)}catch{return ''}},
 synced(c){
  const raw=String(c?.whatsapp?.number||'').trim();
  return this.valid(raw)||(/^[1-9]\d{7,14}$/.test(raw)?'+'+raw:'');
 },
 list(c){
  const whatsapp=c?.whatsapp||{};
  const rows=(Array.isArray(whatsapp.numbers)?whatsapp.numbers:[]).filter(row=>row?.id&&String(row.number??'').trim()).map(row=>({
   ...row,number:this.valid(row.number)||String(row.number),enabled:row.enabled!==false
  }));
  const legacy=this.synced(c);
  if(legacy&&!rows.some(row=>this.valid(row.number)===legacy)){
   const keys=new Set(rows.map(row=>row.id));
   let id='principal';
   while(keys.has(id))id+='-legacy';
   rows.unshift({id,label:'WhatsApp principal',number:legacy,enabled:true});
  }
  return rows;
 },
 route(c,purpose='general'){
  const keys={quote:'quoteId',advisory:'advisoryId',sales:'salesId',distributors:'distributorsId',general:'generalId'};
  const rows=this.list(c).filter(row=>row.enabled);
  const id=c?.whatsapp?.routes?.[keys[purpose]||keys.general];
  return rows.find(row=>row.id===id)||rows.find(row=>row.id===this.primary(c,rows))||rows[0]||null;
 },
 primary(c,rows=this.list(c)){
  const synced=this.synced(c);
  return rows.find(row=>row.enabled&&this.valid(row.number)===synced)?.id
   ||rows.find(row=>row.enabled&&row.id===c?.whatsapp?.primaryId)?.id
   ||rows.find(row=>row.enabled)?.id||'';
 },
 apply(c,rows,primaryId){
  if(rows.length>50)throw Error('Máximo 50 números de contacto.');
  const ids=new Set(),numbers=new Set();
  for(const row of rows){
   row.number=this.normalize(row.number);
   row.label=String(row.label||'WhatsApp').slice(0,60);
   if(!row.id||ids.has(row.id)||numbers.has(row.number))throw Error('No repitas números de WhatsApp.');
   ids.add(row.id);
   numbers.add(row.number);
  }
  const primary=rows.find(row=>row.id===primaryId&&row.enabled);
  if(rows.some(row=>row.enabled)&&!primary)throw Error('Selecciona un número activo como principal.');
  c.whatsapp={...c.whatsapp,numbers:rows,primaryId:primary?.id||'',number:primary?.number.replace('+','')||'',visible:!!primary};
  c.footer={...c.footer,phone:rows.filter(row=>row.enabled).map(row=>row.label+': '+row.number).join(' · ')};
  return c;
 }
};
if(document.getElementById('contentTab')){
 const panel=document.getElementById('contentTab');
 const details=document.createElement('details');
 details.id='mpContactEditor';
 details.className='mp-contact-settings';
 details.dataset.permission='edit_content';
 details.innerHTML='<summary>WhatsApp y correo comercial</summary><p>Marca un número activo como principal. Cada apartado puede usar ese número o uno distinto. Atención general controla el botón flotante y el chat de la tienda.</p><label>Correo comercial<input id="businessEmail" type="email"></label><label>Mensaje inicial<textarea id="whatsappWelcome"></textarea></label><fieldset id="contactRows" aria-label="Números de WhatsApp"></fieldset><div class="mp-contact-routing"><label>WhatsApp para cotizaciones<select id="quoteContactRoute"></select></label><label>WhatsApp para asesoría técnica<select id="advisoryContactRoute"></select></label><label>WhatsApp para ventas<select id="salesContactRoute"></select></label><label>WhatsApp para distribuidores<select id="distributorsContactRoute"></select></label><label>WhatsApp para atención general<select id="generalContactRoute"></select></label></div><button type="button">Guardar y publicar contactos</button><p class="mp-contact-status" role="status" aria-live="polite"></p>';
 panel.insertBefore(details,panel.querySelector('.editor'));
 const host=$('contactRows'), email=$('businessEmail'), welcome=$('whatsappWelcome'),quoteSelect=$('quoteContactRoute'),advisorySelect=$('advisoryContactRoute'),salesSelect=$('salesContactRoute'),distributorsSelect=$('distributorsContactRoute'),generalSelect=$('generalContactRoute');
 const save=details.querySelector(':scope > button'),status=details.querySelector('.mp-contact-status');
 const discard=document.createElement('button');
 discard.type='button';
 discard.textContent='Descartar cambios de contacto';
 discard.hidden=true;
 save.after(discard);
 const routeFields={quoteId:quoteSelect,advisoryId:advisorySelect,salesId:salesSelect,distributorsId:distributorsSelect,generalId:generalSelect};
 const controls=[save,discard,host,email,welcome,...Object.values(routeFields),$('publish')].filter(Boolean);
 const signature=config=>configSignature({whatsapp:config?.whatsapp,email:config?.footer?.email});
 let rows=[],primary='',routes={},source='',dirty=false,busy=false;
 window.MP_pendingContent?.add(()=>dirty||busy);

 function tell(message,error=false){
  status.textContent=message;
  status.classList.toggle('mp-contact-error',error);
 }
 function changed(){
  dirty=true;
  discard.hidden=false;
  window.MPDrafts?.save('contact',{source,rows,primary,routes,email:email.value,welcome:welcome.value});
  tell('Hay cambios sin publicar.');
 }
 function input(label,value,type,onchange){
  const field=document.createElement('input');
  field.type=type;
  field.value=value;
  field.setAttribute('aria-label',label);
  field.oninput=()=>{onchange(field.value);changed()};
  return field;
 }
 function toggle(label,type,checked,onchange){
  const wrapper=document.createElement('label'), field=document.createElement('input');
  field.type=type;
  if(type==='radio')field.name='mp-primary';
  field.checked=checked;
  field.onchange=()=>{onchange(field.checked);changed()};
  wrapper.append(field,document.createTextNode(' '+label));
  return wrapper;
 }
 function refreshRouteOptions(){
  const enabled=rows.filter(row=>row.number.trim()&&row.enabled);
  for(const [key,select] of Object.entries(routeFields)){
   select.replaceChildren(new Option('Usar WhatsApp principal',''));
   for(const row of enabled)select.append(new Option((row.label||'WhatsApp')+' · '+row.number,row.id));
   select.value=enabled.some(row=>row.id===routes[key])?routes[key]:'';
  }
 }
 function draw(){
  host.replaceChildren();
  rows.forEach((row,index)=>{
   const item=document.createElement('article'),name=document.createElement('h3');
   const n=index+1;
   item.dataset.id=row.id;
   name.textContent='WhatsApp '+n;
   const label=input('Nombre de WhatsApp '+n,row.label,'text',value=>row.label=value);
   label.placeholder='Nombre del contacto';label.addEventListener('change',refreshRouteOptions);
   const number=input('Número de WhatsApp '+n,row.number,'tel',value=>row.number=value);
   number.placeholder='+593';number.addEventListener('input',refreshRouteOptions);
   const active=toggle('Activo','checkbox',row.enabled,checked=>{row.enabled=checked;refreshRouteOptions()});
   const main=toggle('Principal','radio',row.id===primary,()=>primary=row.id);
   const options=document.createElement('div');
   options.className='mp-contact-options';
   options.append(active,main);
   item.append(name,label,number,options);
   const qr=document.createElement('details'),summary=document.createElement('summary'),holder=document.createElement('div');
   summary.textContent='Código QR';
   qr.append(summary,holder);
   const updateQr=()=>{
    const phone=MP_CONTACTS.valid(row.number);
    qr.hidden=!phone;
    holder.replaceChildren();
    if(phone&&qr.open)window.MP_buildQrTools?.(holder,'https://wa.me/'+phone.slice(1),row.label||name.textContent);
   };
   number.addEventListener('input',updateQr);
   label.addEventListener('change',updateQr);
   qr.addEventListener('toggle',updateQr);
   item.append(qr);
   updateQr();
   host.append(item);
  });
  refreshRouteOptions();
 }
 function loadContacts(){
  rows=MP_CONTACTS.list(current);
  primary=MP_CONTACTS.primary(current,rows);
  routes={...current.whatsapp?.routes};
  while(rows.length<5)rows.push({id:crypto.randomUUID(),label:'',number:'',enabled:true});
  email.value=current.footer?.email||'';
  welcome.value=MP_CONTACTS.greeting(current);
  source=signature(current);
  dirty=false;
  discard.hidden=true;
  draw();
 }
 window.MPDrafts?.register('contact',{
  allowed:()=>MP_can('edit_content'),
  restore(data){
   if(!data?.source||!Array.isArray(data.rows)||!data.routes||dirty||busy)return;
   ({source,rows,primary,routes}=data);
   email.value=data.email;
   welcome.value=data.welcome;
   dirty=true;
   discard.hidden=false;
   draw();
   details.open=true;
   const conflict=source!==signature(current);
   tell(conflict?'Los contactos publicados cambiaron. Copia tus cambios y descarta este borrador para revisar los datos actuales.':'Borrador de contactos recuperado en este dispositivo.',conflict);
  }
 });
 discard.onclick=()=>{
  if(busy||!MP_can('edit_content')||!confirm('¿Descartar los cambios de contacto y recuperar lo publicado?'))return;
  window.MPDrafts?.clear('contact');
  loadContacts();
  tell('Se cargaron los contactos publicados.');
 };
 function sync(){
  if(details.open&&!dirty&&!busy&&MP_can('edit_content')&&source!==signature(current))loadContacts();
 }
 window.MP_openContacts=()=>{
  if(!MP_can('edit_content'))return;
  details.open=true;
  sync();
  details.scrollIntoView({behavior:'smooth',block:'start'});
 };
 email.oninput=welcome.oninput=changed;
 for(const [key,select] of Object.entries(routeFields)){
  select.onchange=()=>{routes[key]=select.value;changed()};
 }
 async function publishContacts(includeDraft){
  if(busy||!dirty)return;
  const account=MP.session?.user?.id;
  if(!account||!MP_can('edit_content')){tell('Tu cuenta no tiene permiso para publicar contactos.',true);return}
  busy=true;
  const disabled=controls.map(el=>el.disabled);
  controls.forEach(el=>el.disabled=true);
  tell('Publicando los números de WhatsApp…');
  try{
   const address=email.value.trim();
   if(address&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))throw Error('Escribe un correo comercial válido.');
   const contacts=rows.filter(row=>row.number.trim()).map((row,index)=>({...row,label:row.label.trim()||'WhatsApp '+(index+1)}));
   const submitted=includeDraft?structuredClone(draft):null;
   const pending=includeDraft?MPI_cleanConfig(structuredClone(submitted)):null;
   const latest=(await MP.table('content','?id=eq.1'))[0];
   if(account!==MP.session?.user?.id)return;
   if(!latest?.config||!Number.isInteger(latest.revision))throw Error('No se encontró la versión publicada.');
   if(source!==signature(latest.config))throw Error('Los contactos cambiaron en otra sesión. Copia tus cambios antes de descartar el borrador y recargar el panel.');
   if(includeDraft&&latest.revision!==revision)throw Error('Hay una publicación más reciente. Usa «Guardar y publicar contactos» para guardar solo los números sin sobrescribir otros cambios.');
   const payload=MP_CONTACTS.apply({...latest.config,...pending},contacts,primary);
   // Un destino vacío sigue al principal, incluso después de cambiarlo.
   const active=new Set(contacts.filter(row=>row.enabled).map(row=>row.id));
   const nextRoutes={...latest.config.whatsapp?.routes};
   for(const key of Object.keys(routeFields))nextRoutes[key]=active.has(routes[key])?routes[key]:'';
   payload.whatsapp.routes=nextRoutes;
   payload.whatsapp.welcome=welcome.value;
   payload.footer.email=address;
   const previous=current;
   await publishConfig(payload,includeDraft?'Publicación con contactos':'Números de WhatsApp y contacto',latest.revision);
   if(account!==MP.session?.user?.id)return;
   // Mantener en el borrador lo que se escribió en otros apartados durante el envío.
   if(includeDraft)draft=mergePublishedDraft(submitted,draft,payload);
   else{
    const rebased=mergePublishedDraft(previous,draft,payload);
    draft={...rebased,whatsapp:structuredClone(payload.whatsapp),footer:{...rebased.footer,phone:payload.footer.phone,email:address}};
   }
   window.MPDrafts?.clear('contact');
   loadContacts();
   fields();
   preview();
   const end=number=>number?'•••• '+number.slice(-4):'sin asignar';
   const message='Publicado. Principal '+end(payload.whatsapp.number)+' · Atención general '+end(MP_CONTACTS.route(payload,'general')?.number)+' · Cotizaciones '+end(MP_CONTACTS.route(payload,'quote')?.number);
   tell(message);
   say(message);
  }catch(error){
   if(account===MP.session?.user?.id){
    const message=error.message||'No se pudieron publicar los contactos.';
    tell(message,true);
    say(message);
   }
  }finally{
   busy=false;
   controls.forEach((el,i)=>el.disabled=disabled[i]);
  }
 }
 save.onclick=()=>publishContacts(false);
 window.MP_publishPendingContacts=()=>dirty||busy?publishContacts(true):null;
 details.addEventListener('toggle',sync);
 window.addEventListener('mp:draft-changed',sync);
 window.addEventListener('mp:session-locked',()=>{rows=[];source='';dirty=false;details.open=false;host.replaceChildren();email.value=welcome.value='';tell('')});
}
