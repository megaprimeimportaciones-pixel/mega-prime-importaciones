'use strict';
window.MP_CHAT_LOG=[];
(()=>{
 const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
 function site(){
  const c=window.MPI_CMS_ACTIVE||MPI_CMS_DEFAULTS;
  const company=c.company && document.getElementById('empresa');document.getElementById('mision-vision')?.remove();
  if(company&&c.company?.visible!==false){const section=make('section',undefined,'mp-section');section.id='mision-vision';section.append(make('span','NUESTRA EMPRESA','mp-eyebrow'),make('h2',c.company.purposeTitle??'Misión y visión'));const grid=make('div',undefined,'mp-mission-vision');for(const [key,title]of [['mission',c.company.missionTitle??'Misión'],['vision',c.company.visionTitle??'Visión']]){const a=make('article');a.id=key==='mission'?'mision':'vision';a.append(make('h3',title),make('p',c.company[key]));grid.append(a)}section.append(grid);company.after(section)}
  document.querySelectorAll('.mp-purpose-nav').forEach(n=>n.remove());const navigation=document.querySelector('.nav .wrap');if(navigation&&company&&c.company?.visible!==false&&c.company?.showPurposeNav!==false){for(const [id,label]of [['mision',c.company?.missionTitle??'Misión'],['vision',c.company?.visionTitle??'Visión']]){if(navigation.querySelector('a[href="#'+id+'"]'))continue;const a=make('a',label,'mp-purpose-nav');a.href='#'+id;navigation.append(a)}}
  const box=document.getElementById('mp-chat');
  if(!box)return;
  const number=window.MP_getDepartmentPhone?.(c,'general')||'';
  let a=box.querySelector('.mp-chat-wa');
  if(!number){
   a?.remove();
   box.querySelector('.mp-chat-wa-note')?.remove();
   return;
  }
  if(!a){
   a=make('a','Enviar esta conversación por WhatsApp ↗','mp-chat-wa');
   a.target='_blank';a.rel='noopener noreferrer';
   box.append(a,make('small','WhatsApp abrirá el mensaje para que lo revises y lo envíes. Para guardarlo en la plataforma, completa el formulario y autoriza el contacto.','mp-chat-wa-note'));
  }
  a.href='https://wa.me/'+number+'?text='+encodeURIComponent(window.MP_CONTACTS?.greeting?.(c)||'Hola, Mega Prime Importaciones. Quisiera información.');
  a.onclick=()=>{
   const log=MP_CHAT_LOG.slice(-20).map(x=>(x.role==='user'?'Cliente: ':'Asistente: ')+x.text).join('\n');
   a.href='https://wa.me/'+number+'?text='+encodeURIComponent(('Consulta desde Mega Prime Importaciones\n'+log).slice(0,5000));
  };
 }
 document.addEventListener('click',e=>{const box=e.target.closest?.('#mp-chat');if(!box)return;const b=e.target.closest('button');if(!b)return;const c=window.MPI_CMS_ACTIVE||MPI_CMS_DEFAULTS,faq=c.chatbot?.faq?.find(f=>f.question===b.textContent);let question=faq?.question;if(b.textContent==='Consultar')question=box.querySelector('[aria-label="Tu pregunta"]')?.value;if(question){const field=box.querySelector('[name=question]');if(field&&!field.value)field.value=question;
  // El asistente mejorado ya registró la pregunta y la respuesta al hacer clic.
  if(box.dataset.mpPrimeEnhanced==='true')return;
  const answer=document.getElementById('mp-chat-answer')?.textContent||faq?.answer||'';MP_CHAT_LOG.push({role:'user',text:question.slice(0,2000)},{role:'assistant',text:answer.slice(0,2000)});MP_CHAT_LOG=MP_CHAT_LOG.slice(-40)}});
 if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',site);else site();window.addEventListener('mpi:cms-updated',site);
 if(!document.getElementById('workspace'))return;
 // Mantener los campos locales independientes del borrador que se publica.
 const companyFields={mission:'companyMission',vision:'companyVision'};
 const chatFields={name:'faqName',greeting:'faqGreeting',fallback:'faqFallback'};
 const initial=new Map();
 const changed=id=>initial.has(id)&&$(id).value!==initial.get(id);
 function syncText(ids,source){
  for(const [key,id] of Object.entries(ids)){
   if(changed(id))continue;
   const value=source[key]??'';
   if($(id).value!==value)$(id).value=value;
   initial.set(id,$(id).value);
  }
 }
 async function saveDraft(group,ids,description){
  const account=MP.session?.user?.id;
  const isChat=group==='chatbot';
  if(isChat&&(!account||!window.MP_can?.('manage_chatbot')))throw Error('No tienes permiso para publicar el asistente.');
  // El botón del asistente no debe publicar otros apartados en edición.
  const before=structuredClone(isChat?current:draft),payload=structuredClone(before);
  if(isChat&&!payload.chatbot)payload.chatbot=structuredClone(MPI_CMS_DEFAULTS.chatbot);
  for(const [key,id] of Object.entries(ids))payload[group][key]=$(id).value;
  if(isChat){
   payload.chatbot.faq=structuredClone(faq);
   const advisor=window.MPPrimeControl?.pending();
   if(advisor)payload.chatbot.advisor=advisor;
  }
  MPI_cleanConfig(payload);
  await publishConfig(payload,description);
  if(!account||MP.session?.user?.id!==account)return;
  // No marcar como enviados los cambios hechos mientras se guardaba.
  for(const [key,id] of Object.entries(ids))initial.set(id,payload[group][key]);
  if(isChat){
   if(!window.MP_can?.('manage_chatbot'))return;
   faqSource=JSON.stringify(payload.chatbot.faq);
   window.MPPrimeControl?.published(payload.chatbot.advisor);
  }
  draft=mergePublishedDraft(before,draft,payload);
  fields();preview();persistText(group,ids);say('Cambios publicados.');
 }
 const mission=make('details');mission.innerHTML='<summary>🏢 Editar misión y visión</summary><label>Misión<textarea id="companyMission"></textarea></label><label>Visión<textarea id="companyVision"></textarea></label>';
 $('contentTab').insertBefore(mission,document.querySelector('#contentTab .editor'));mission.append(button('Guardar misión y visión',()=>saveDraft('company',companyFields,'Misión y visión')));
 const faqTab=make('section');faqTab.id='faqTab';faqTab.className='tab';faqTab.hidden=true;faqTab.innerHTML='<h1>🤖 Respuestas y configuración del chatbot</h1><label>Nombre<input id="faqName"></label><label>Saludo<textarea id="faqGreeting"></textarea></label><label>Respuesta cuando no encuentra una solución<textarea id="faqFallback"></textarea></label><div id="faqRows"></div>';
 $('workspace').append(faqTab);let faq=[],faqSource=null;
 function drawFaq(){const host=$('faqRows');host.replaceChildren();faq.forEach((f,i)=>{const a=make('article'),q=make('input'),r=make('textarea');q.value=f.question;q.setAttribute('aria-label','Pregunta '+(i+1));r.value=f.answer;r.setAttribute('aria-label','Respuesta '+(i+1));q.oninput=()=>f.question=q.value;r.oninput=()=>f.answer=r.value;a.append(q,r,button('Eliminar pregunta',()=>{faq.splice(i,1);drawFaq();persistText('chatbot',chatFields)}));host.append(a)})}
 window.MP_pendingContent?.add(()=>[...initial.keys()].some(changed)||
  (faqSource!==null&&JSON.stringify(faq)!==faqSource)||!!window.MPPrimeControl?.pending());
 function loadFaq(){
  if(!draft.chatbot)return;
  syncText(chatFields,draft.chatbot);
  const rows=draft.chatbot.faq||[];
  if(faqSource!==null&&(JSON.stringify(faq)!==faqSource||JSON.stringify(rows)===faqSource))return;
  faq=structuredClone(rows);faqSource=JSON.stringify(faq);drawFaq();
 }
 faqTab.append(button('Añadir pregunta y respuesta',()=>{faq.push({question:'',answer:''});drawFaq();persistText('chatbot',chatFields)}),button('Guardar respuestas y publicar',async()=>{if(faq.some(f=>!f.question.trim()||!f.answer.trim()))throw Error('Completa todas las preguntas y respuestas');await saveDraft('chatbot',chatFields,'Respuestas del chatbot')}));
 // Una sugerencia desde la bandeja se revisa en el editor antes de publicarse.
 window.MPPrimeNewFAQ=(question='',answer='')=>{
  const open=[...$('workspace').querySelectorAll('nav button')].find(b=>b.textContent.includes('Editar chatbot'));
  if(!MP.session?.user?.id||$('workspace').hidden||!window.MP_can?.('manage_chatbot')||!open||open.hidden||open.disabled||
     open.getAttribute('aria-disabled')==='true'||faqTab.dataset.moduleDisabled==='true'||
     (open.dataset.moduleKey&&window.MP_enabledModules?.has(open.dataset.moduleKey)===false))return false;
  const q=String(question).trim().slice(0,240),a=String(answer).trim().slice(0,2000);
  const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  loadFaq();
  let index=faq.findIndex(row=>norm(row.question)===norm(q));
  if(index>=0&&a)return false;
  open.click();
  if(faqTab.hidden)return false;
  if(index<0){
   index=faq.push({question:q,answer:a})-1;
   drawFaq();persistText('chatbot',chatFields);
  }
  const target=$('faqRows').children[index]?.querySelector(q?'textarea':'input');
  target?.focus();target?.scrollIntoView({block:'center'});
  return true;
 };
 // Estos dos formularios solo pasan al contenido público con su propio botón.
 function persistText(group,ids){
  if(!window.MPDrafts)return;
  const values={};
  for(const id of Object.values(ids))if(changed(id))values[id]=$(id).value;
  const questions=group==='chatbot'&&faqSource!==null&&JSON.stringify(faq)!==faqSource?faq:null;
  const advisor=group==='chatbot'?window.MPPrimeControl?.pending():null;
  if(Object.keys(values).length||questions||advisor)MPDrafts.save(group,{values,questions,...(advisor?{advisor}:{})});
  else MPDrafts.clear(group);
 }
 for(const [group,ids,host,permission] of [
  ['company',companyFields,mission,'edit_content'],['chatbot',chatFields,faqTab,'manage_chatbot']
 ]){
  host.addEventListener('input',()=>persistText(group,ids));
  window.MPDrafts?.register(group,{
   allowed:()=>!!window.MP_can?.(permission),
   restore({values,questions,advisor}){
    if(group==='chatbot')loadFaq();
    else{syncText(ids,draft.company);mission.open=true}
    for(const id of Object.values(ids))if(typeof values?.[id]==='string')$(id).value=values[id];
    if(group==='chatbot'&&Array.isArray(questions)){faq=questions;drawFaq()}
    if(group==='chatbot'&&advisor)window.MPPrimeControl?.restore(advisor);
   }
  });
 }
 const nav=document.querySelector('#workspace nav');nav.insertBefore(button('🤖 Editar chatbot',()=>{document.querySelectorAll('#workspace .tab').forEach(t=>t.hidden=t!==faqTab);loadFaq()}),nav.children[3]);const inboxButton=document.querySelector('[data-tab="inquiriesTab"]');inboxButton.textContent='💬 Mensajes y cotizaciones';const badge=make('span',undefined,'mp-unread-badge');inboxButton.append(badge);
 const settings=make('details',undefined,'owner');
 settings.hidden=member?.role!=='owner';
 const diagnostics=make('div',undefined,'mp-notice-checks');
 diagnostics.hidden=true;
 const preference=make('div');
 settings.innerHTML='<summary>Avisos de consultas en mi WhatsApp</summary>';
 preference.innerHTML='<label>Mi número con código de país<input id="myNotifyPhone" type="tel" autocomplete="off" placeholder="+593..."></label><label><input id="myNotifyConsent" type="checkbox" autocomplete="off">Este número me pertenece y autorizo recibir avisos de consultas</label>';
 const deliveryNotice=make('p',MP_CONFIG.turnstileSiteKey?'Las consultas registradas con autorización aparecen como No revisadas.':'Pendiente: configurar Turnstile y desplegar la función inquiry para recibir consultas del sitio. El enlace WhatsApp sigue disponible.');
 $('inquiriesTab').prepend(deliveryNotice,settings);
 const noticeInfo=make('p'),noticeResult=make('p');
 noticeInfo.setAttribute('role','status');
 noticeResult.setAttribute('role','status');
 const saveNotice=button('Guardar preferencia',()=>updateNotice('save'));
 const disableNotice=button('Desactivar mis avisos',()=>updateNotice('disable'));
 const refreshNotice=button('Actualizar',()=>updateNotice('status'));
 const sendNotice=button('Enviar último aviso pendiente',()=>updateNotice('send'));
 sendNotice.hidden=true;
 settings.append(noticeResult,noticeInfo,diagnostics,refreshNotice,sendNotice,preference,saveNotice,disableNotice);
 const phoneInput=$('myNotifyPhone'),consentInput=$('myNotifyConsent');
 const controls=[saveNotice,disableNotice,refreshNotice,sendNotice,phoneInput,consentInput];

 // El borrador coincide con el envío sin parámetros de chat-alert.ts.
 const templateGuide=make('details',undefined,'mp-notice-template');
 const templateName='aviso_consulta_mega_prime';
 const templateBody=[
  'Recibiste una nueva consulta o solicitud de cotización en la web de Mega Prime Importaciones.',
  '',
  'Revisa los detalles en tu bandeja privada.',
  'https://megaprimeimportaciones.com/panel.html?seccion=mensajes'
 ].join('\n');
 const openTemplates=make('a','Abrir plantillas en WhatsApp Manager ↗');
 openTemplates.href='https://business.facebook.com/latest/whatsapp_manager/message_templates';
 openTemplates.target='_blank';
 openTemplates.rel='noopener noreferrer';
 templateGuide.hidden=true;
 templateGuide.append(make('summary','Preparar la plantilla de WhatsApp'),
  make('strong','Borrador para el propietario'),
  make('p','Un solo aviso para consultas y cotizaciones. Los datos del cliente quedan en tu bandeja privada.'),
  make('p','Utilidad (categoría sugerida) · Español (es)','mp-template-meta'));
 function copyField(title,label,value,style){
  const note=make('span');
  note.setAttribute('aria-live','polite');
  templateGuide.append(make('strong',title),make('p',value,style),button(label,async()=>{
   try{await navigator.clipboard.writeText(value);note.textContent=' Copiado.'}
   catch{note.textContent=' Selecciona el texto para copiarlo manualmente.'}
  }),note);
 }
 copyField('Nombre de la plantilla','Copiar nombre',templateName,'mp-template-name');
 copyField('Vista previa del mensaje','Copiar mensaje',templateBody,'mp-template-message');
 templateGuide.append(
  make('p','En WhatsApp Manager, elige la cuenta de Mega Prime Importaciones que enviará los avisos. Crea una plantilla en español y pega el mensaje en el cuerpo, sin variables, encabezado, pie ni botones.'),
  openTemplates,
  make('p','Copiar el borrador no lo envía a Meta. Cuando Meta la apruebe, registra el nombre y el idioma en el servidor.'));
 settings.append(templateGuide);

 const noticeApi=body=>MP.request('/functions/v1/chat-whatsapp',{method:'POST',body});
 const noticeUser=()=>canRead()&&member?.role==='owner'?MP.session.user?.id:null;
 const noticeLabels=new Map([
  ['pendiente','pendiente'],['procesando','en proceso'],['enviado','aceptado por Meta, sin confirmación de entrega'],
  ['fallido','fallido'],['incierto','resultado incierto'],['cancelado','cancelado']
 ]);
 let noticeAccount=null,noticeVersion=0,pendingNotice=null,focusDraft=false;
 function clearChecks(){
  diagnostics.hidden=true;
  diagnostics.replaceChildren();
 }
 function showChecks(checks,configured){
  if(!checks||member?.role!=='owner')return;
  const list=make('dl');
  function row(label,value,ok){
   const pair=make('div');
   pair.append(make('dt',label),make('dd',value,ok?'is-ready':'is-pending'));
   list.append(pair);
  }
  row('Destino del aviso',checks.destination==='match'?'Coincide':checks.destination==='mismatch'?'Revisar número':'Falta configurar',checks.destination==='match');
  row('ID del remitente',checks.sender?'Guardado':'Pendiente',checks.sender);
  row('Claves del webhook',checks.webhook?'Guardadas':'Revisar',checks.webhook);
  row('Token de envío',checks.token?'Guardado':'Pendiente',checks.token);
  row('Nombre de la plantilla',checks.template?'Guardado':'Pendiente',checks.template);
  diagnostics.append(make('strong','Configuración interna'),list);
  if(!configured&&checks.destination==='match'&&checks.sender&&checks.webhook&&checks.token&&checks.template){
   diagnostics.append(make('p','Revisa el formato de los datos, el idioma de la plantilla y la versión de la API en el servidor.'));
  }
  diagnostics.append(make('small','Esta comprobación no envía mensajes ni confirma la aprobación de Meta.'));
  diagnostics.hidden=false;
 }
 function clearNotice(){
  clearChecks();
  ++noticeVersion;
  noticeAccount=null;
  templateGuide.hidden=true;
  templateGuide.open=false;
  focusDraft=false;
  pendingNotice=null;
  sendNotice.hidden=true;
  noticeInfo.textContent=noticeResult.textContent=phoneInput.value='';
  consentInput.checked=false;
  for(const control of controls)control.disabled=false;
 }
 function showNotice(data){
  if(typeof data?.enabled!=='boolean'||typeof data.configured!=='boolean')throw Error();
  const {enabled,last4,configured,automatic,latest,canSend,diagnostics:checks}=data;
  templateGuide.hidden=member?.role!=='owner'||configured;
  const destination=typeof last4==='string'&&/^\d{4}$/.test(last4)?'•••• '+last4:null;
  const consent=enabled?'Con autorización vigente.':'Sin autorización activa.';
  const active=enabled&&configured&&destination;
  const manual=checks?.mode==='manual'&&active;
  const service=automatic&&active?'Envío automático activo.':manual?'Envío manual con confirmación.':'Envíos en pausa.';
  const state=latest?.delivered_at?'entregado':noticeLabels.get(latest?.status)||'estado sin confirmar';
  noticeInfo.textContent=service+' '+(destination?'Destino '+destination+'. ':'Sin destino registrado. ')+consent+' '+
   (latest?'Último aviso '+state+'.':'Todavía no hay avisos.');
  if(checks&&member?.role==='owner'){
   const count=checks.pendingCount,code=checks.errorCode;
   if(Number.isSafeInteger(count)&&count>=0)
    noticeInfo.textContent+=' '+count+(count===1?' aviso pendiente.':' avisos pendientes.');
   if(latest?.status==='fallido'&&Number.isInteger(code)&&code>0&&code<=99999999)
    noticeInfo.textContent+=' Código de Meta '+code+'.';
   showChecks(checks,configured);
  }
  const pending=data.pending||(latest?.status==='pendiente'&&!latest.delivered_at?latest:null);
  if(canSend===true&&member?.role==='owner'&&active&&(!checks||manual||automatic)&&pending?.id){
   const date=new Date(pending.created_at).toLocaleString('es-EC',{timeZone:'America/Guayaquil'});
   if(pending.id!==latest?.id)noticeInfo.textContent+=' Hay un aviso pendiente del '+date+'.';
   pendingNotice={id:pending.id,destination,date};
   sendNotice.hidden=false;
  }
 }
 async function updateNotice(action){
  const account=noticeUser();
  if(!account||account!==noticeAccount){clearNotice();return}
  if(!settings.open||refreshNotice.disabled)return;
  const version=noticeVersion;
  const current=()=>version===noticeVersion&&account===noticeUser();
  const target=pendingNotice;
  if(action==='send'){
   if(!target||member?.role!=='owner')return;
   if(!confirm('¿Enviar solo el aviso del '+target.date+' al WhatsApp autorizado '+target.destination+'? Meta podría cobrar por este envío.'))return;
   if(!current()||!settings.open||member?.role!=='owner')return;
  }
  let phone;
  if(action==='save'){
   if(!consentInput.checked){noticeResult.textContent='Confirma que autorizas los avisos en tu número.';return}
   try{phone=MP_CONTACTS.normalize(phoneInput.value)}
   catch{noticeResult.textContent='Revisa tu número e incluye el código de país.';return}
  }
  for(const control of controls)control.disabled=true;
  pendingNotice=null;
  sendNotice.hidden=true;
  clearChecks();
  templateGuide.hidden=true;
  noticeInfo.textContent='Consultando el estado…';
  noticeResult.textContent='';
  try{
   if(action==='send'){
    await noticeApi({action:'send',id:target.id});
    if(current())noticeResult.textContent='Meta aceptó el aviso del '+target.date+'.';
   }else if(action==='save'){
    await MP.request('/rest/v1/notification_targets?on_conflict=user_id',{method:'POST',body:{user_id:account,phone,enabled:true,consent_at:new Date().toISOString()},headers:{Prefer:'resolution=merge-duplicates'}});
   }else if(action==='disable'){
    await MP.request('/rest/v1/notification_targets?user_id=eq.'+encodeURIComponent(account),{method:'PATCH',body:{enabled:false}});
   }
   if(current()&&(action==='save'||action==='disable')){
    phoneInput.value='';
    consentInput.checked=false;
    noticeResult.textContent=action==='save'?'Preferencia guardada.':'Se solicitó desactivar los avisos.';
   }
  }catch{
   if(current())noticeResult.textContent=action==='send'?'No se pudo confirmar el envío. Revisa el estado antes de intentarlo de nuevo.':'No se pudo confirmar el cambio.';
  }
  try{
   if(!current())return;
   const data=await noticeApi({action:'status'});
   if(current())showNotice(data);
  }catch{
   if(current())noticeInfo.textContent='No se pudo consultar el estado de tus avisos. Pulsa Actualizar para volver a intentarlo.';
  }finally{
   if(current()){for(const control of controls)control.disabled=false}
   else if(version===noticeVersion)clearNotice();
  }
 }
 settings.ontoggle=async()=>{
  if(!settings.open){clearNotice();return}
  const account=noticeUser();
  noticeAccount=account;
  await updateNotice('status');
  if(focusDraft&&account&&account===noticeUser()&&settings.open){
   focusDraft=false;
   // El texto está disponible incluso si la consulta de estado no respondió.
   templateGuide.hidden=false;
   templateGuide.open=true;
   templateGuide.scrollIntoView({block:'start'});
  }
 };
 function closeNotice(){settings.open=false;clearNotice()}
 window.addEventListener('mp:session-locked',closeNotice);
 window.addEventListener('mp:permissions',()=>{
  settings.hidden=member?.role!=='owner';
  if(settings.hidden||noticeAccount!==noticeUser())closeNotice();
 });
 window.addEventListener('pagehide',closeNotice);
 // Solo al pulsar el botón. No se envían consultas ni se comparte la sesión del administrador.
 const testConnection=make('button','Comprobar conexión del chat');
 testConnection.type='button';
 const connectionStatus=make('p');
 connectionStatus.setAttribute('role','status');
 testConnection.onclick=async()=>{
  if(testConnection.disabled||!canRead())return;
  if(!MP_CONFIG.turnstileSiteKey){
   connectionStatus.textContent='Falta la configuración de la verificación antispam de la tienda.';
   return;
  }
  testConnection.disabled=true;
  connectionStatus.textContent='Comprobando la conexión…';
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),10000);
  try{
   const reply=await fetch(MP_CONFIG.url+'/functions/v1/inquiry',{
    method:'HEAD',headers:{apikey:MP_CONFIG.anonKey},cache:'no-store',
    credentials:'omit',redirect:'error',signal:controller.signal
   });
   connectionStatus.textContent=reply.status===204
    ?'El servicio responde y tiene la configuración necesaria. Esta prueba no envía mensajes ni valida un envío completo.'
    :reply.status===503?'El servicio no está disponible. Revisa la configuración de la función inquiry en Supabase.'
    :'El servicio no confirmó la conexión. Código '+reply.status+'. Revisa la publicación de la función inquiry.';
  }catch{
   connectionStatus.textContent='No se pudo comprobar la conexión. Revisa tu red y vuelve a intentarlo.';
  }finally{
   clearTimeout(timeout);
   testConnection.disabled=false;
  }
 };
 $('inquiriesTab').insertBefore(testConnection,settings);
 $('inquiriesTab').insertBefore(connectionStatus,settings);
 const recent='&order=created_at.desc,id.desc&limit=100';
 const canRead=()=>MP.session&&!$('workspace').hidden&&window.MP_can?.('manage_inbox');
 // Abrir una sola vez, tras iniciar sesión y comprobar los módulos disponibles.
 window.addEventListener('mpi:admin-modules-updated',event=>{
  const section=new URLSearchParams(location.search).get('seccion');
  if(window.MP_adminNavigated||event.detail?.hasNavigated||!['mensajes','plantilla-whatsapp'].includes(section)||!noticeUser()||
     !event.detail?.enabled?.includes('quotes_sales')||inboxButton.hidden||inboxButton.disabled)return;
  inboxButton.click();
  if(section==='plantilla-whatsapp'){
   focusDraft=true;
   settings.open=true;
  }else $('inquiriesTab').scrollIntoView({block:'start'});
 },{once:true});
 // Solo el texto sin enviar y el identificador de la consulta. No se
 // copia el historial, la cotización ni la ficha del cliente.
 const pendingNotes=new Map();
 window.MPDrafts?.register('notes',{allowed:canRead,restore({notes}){
  for(const [id,body] of notes)if(typeof body==='string')pendingNotes.set(id,body);
 }});
 function persistNote(id,body){
  if(!window.MPDrafts||!canRead())return;
  if(body)pendingNotes.set(id,body);else pendingNotes.delete(id);
  if(pendingNotes.size)MPDrafts.save('notes',{notes:[...pendingNotes]});
  else MPDrafts.clear('notes');
 }
 const editing=()=>[...document.querySelectorAll('#inquiries textarea')].some(t=>t===document.activeElement||t.value.trim());
 const canPoll=()=>!document.hidden&&canRead()&&!$('inquiriesTab').hidden&&!editing();
 const summary=rows=>JSON.stringify(rows.map(p=>[p.id,p.status,p.inquiry_messages?.[0]?.count??p.inquiry_messages?.length??0]));
 let inboxGeneration=0,latestSummary='',loadingInbox=false;
 window.MP_renderInbox=async({automatic=false}={})=>{
  if(!canRead()||(automatic&&(loadingInbox||!canPoll())))return;
  const generation=++inboxGeneration;
  loadingInbox=true;
  try{
   // Mientras nadie edita, revisar primero el estado y la cantidad de notas.
   if(automatic&&latestSummary){
    const state=await MP.table('inquiries','?select=id,status,inquiry_messages(count)'+recent);
    if(generation!==inboxGeneration||!canPoll()||summary(state)===latestSummary)return;
   }
   // PostgREST agrupa las notas mediante la relación existente con inquiries.
   const rows=await MP.table('inquiries','?select=id,kind,name,status,contact,question,quote,transcript,inquiry_messages(created_at,body)&inquiry_messages.order=created_at.asc,id.asc'+recent);
   if(generation!==inboxGeneration||!canRead()||(automatic&&!canPoll()))return;
   const notes=new Map([...document.querySelectorAll('#inquiries textarea')].map(t=>[t.dataset.inquiry,t]));
   const focused=document.activeElement;
   // Una consulta con un borrador puede salir del grupo de las 100 más recientes.
   if([...notes].some(([id,t])=>t.value&&!rows.some(p=>String(p.id)===id))){
    say('Guarda o borra las notas pendientes antes de actualizar la bandeja.');return;
   }
   const expanded=new Map();
   for(const [id,t] of notes){
    const details=t.closest?.('article')?.querySelectorAll('details');
    if(details?.length)expanded.set(id,[...details].map(d=>d.open));
   }
   $('inquiries').replaceChildren();
   const fallback=(typeof current!=='undefined'&&current?.chatbot?.fallback)||'Puedes dejar tu consulta para que el equipo te ayude.';
   for(const p of rows){const a=card('inquiries',(p.kind==='cotizacion'?'📋 Cotización · ':'💬 Chat · ')+p.name+' · '+(p.status==='pendiente'?'🔴 No revisado':p.status),p.contact+' · '+p.question);
   a.dataset.inquiryStatus=p.status;
   a.dataset.inquiryKind=p.kind||'consulta';
   a.dataset.primeReferred=String(!!p.transcript?.some?.(x=>x.role==='assistant'&&x.text===fallback));
   if(p.quote?.items?.length){const q=make('details');q.append(make('summary','Ver cotización recibida'),make('p','Proyecto: '+p.quote.project));for(const item of p.quote.items)q.append(make('p',item.name+' · '+item.quantity+' '+item.unit+' · '+item.details));a.append(q)}if(p.transcript?.length){const log=make('details'),summary=make('summary','Ver conversación con el chatbot');log.append(summary);for(const x of p.transcript)log.append(make('p',(x.role==='user'?'Cliente: ':'Asistente: ')+x.text));a.append(log)}
   for(const s of ['pendiente','en proceso','resuelta'])a.append(button(s==='pendiente'?'Marcar no revisado':s==='en proceso'?'Marcar revisado / en proceso':'Marcar resuelto',async()=>{await MP.update('inquiries',p.id,{status:s});if(s==='resuelta'&&settings.open)await updateNotice('status');await MP_renderInbox()}));
   const messages=p.inquiry_messages||[];for(const m of messages)a.append(make('p',m.created_at+' · '+m.body,'mp-thread'));
   const id=String(p.id),response=notes.get(id)||make('textarea');
   if(expanded.has(id))a.querySelectorAll('details').forEach((d,i)=>d.open=!!expanded.get(id)[i]);
   if(!notes.has(id)&&pendingNotes.has(id))response.value=pendingNotes.get(id);
   response.oninput=()=>persistNote(id,response.value);
   response.dataset.inquiry=id;response.setAttribute('aria-label','Nota del equipo para '+p.name);a.append(response,button('Guardar respuesta interna',async()=>{if(!response.value.trim())throw Error('Escribe una respuesta');const body=response.value;await MP.insert('inquiry_messages',{inquiry_id:p.id,actor:MP.session.user.id,body});if(response.value===body){response.value='';persistNote(id,'')}await MP_renderInbox()}));
   try{const n=MP_CONTACTS.normalize(p.contact),wa=make('a','Responder al cliente por WhatsApp ↗','mp-chat-wa');wa.href='https://wa.me/'+n.replace('+','')+'?text='+encodeURIComponent('Hola '+p.name+', te contactamos de Mega Prime Importaciones por tu consulta: '+p.question);wa.onclick=()=>{const text=response.value.trim()||('Hola '+p.name+', te contactamos de Mega Prime Importaciones por tu consulta: '+p.question);wa.href='https://wa.me/'+n.replace('+','')+'?text='+encodeURIComponent(text)};wa.target='_blank';wa.rel='noopener noreferrer';a.append(wa)}catch{}
   }
   if(focused?.isConnected&&notes.get(focused.dataset?.inquiry)===focused)focused.focus({preventScroll:true});
   latestSummary=summary(rows);
   badge.textContent=String(rows.filter(r=>r.status==='pendiente').length);
  }finally{if(generation===inboxGeneration)loadingInbox=false}
 };
 window.addEventListener('mp:draft-changed',()=>{
  if(draft.company)syncText(companyFields,draft.company);
  if(faqSource!==null)loadFaq();
 });
 function resetEditors(locked){
  if(locked||!window.MP_can?.('manage_inbox')){
   pendingNotes.clear();inboxGeneration++;loadingInbox=false;latestSummary='';badge.textContent='';
   $('inquiries').replaceChildren();
  }
  if(locked||!window.MP_can?.('manage_chatbot')){
   faqTab.hidden=true;faqSource=null;faq=[];$('faqRows').replaceChildren();
   for(const id of Object.values(chatFields)){initial.delete(id);$(id).value=''}
  }
  if(locked){
   mission.open=false;
   for(const id of Object.values(companyFields)){initial.delete(id);$(id).value=''}
  }
 }
 window.addEventListener('mp:session-locked',()=>resetEditors(true));
 window.addEventListener('mp:permissions',()=>resetEditors(false));
 let checkingBadge=false;
 setInterval(async()=>{
  if(document.hidden||!canRead()||loadingInbox||checkingBadge)return;
  try{
   if(!$('inquiriesTab').hidden){await MP_renderInbox({automatic:true});return}
   checkingBadge=true;
   const generation=inboxGeneration;
   const rows=await MP.table('inquiries','?status=eq.pendiente&select=id');
   if(generation===inboxGeneration&&canRead()&&$('inquiriesTab').hidden)badge.textContent=String(rows.length);
  }catch(error){console.warn('No se pudo actualizar la bandeja de mensajes.',error)}
  finally{checkingBadge=false}
 },30000);
})();
