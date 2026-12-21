// node tests/audit-store.mjs — solicitudes simuladas, sin sesión real ni escrituras externas.
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import assert from 'node:assert/strict';

const read=name=>readFileSync(new URL('../frontend/'+name,import.meta.url),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.value='';this.hidden=false;this.classList={remove(){}}}
 addEventListener(event,fn){this['on'+event]=fn}
 append(...nodes){this.children.push(...nodes)}
 prepend(...nodes){this.children.unshift(...nodes)}
 insertBefore(node){this.prepend(node)}
 setAttribute(name,value){this[name]=value}
 replaceChildren(...nodes){this.children=nodes}
 querySelector(){return new Element('button')}
 remove(){}
}
function environment(){
 const elements={},events={},timers=[],calls=[];
 const $=id=>elements[id]??=new Element(id);
 const document={readyState:'loading',documentElement:new Element('html'),head:new Element('head'),body:new Element('body'),hidden:false,
  createElement:tag=>new Element(tag),getElementById:$,querySelector:$,addEventListener(){},
  querySelectorAll:q=>q==='#inquiries textarea'?$('inquiries').children.flatMap(e=>e.children.filter(c=>c.tag==='textarea')):[]};
 const env=createContext({document,$,calls,timers,console,CustomEvent,Blob,URL,URLSearchParams,Response,Date,
  localStorage:{getItem:()=>null,setItem(){}},sessionStorage:{getItem:()=>null},
  location:new URL('https://example.test/'),MP_CONFIG:{url:'https://example.test',anonKey:'test'},
  MP_can:()=>true,member:{role:'owner'},run:fn=>fn,button:(text,fn)=>({text,onclick:fn}),
  card(id,title,details){const el=new Element('article');Object.assign(el,{title,details});$(id).append(el);return el},
  MP_CONTACTS:{normalize:value=>value},
  addEventListener(type,fn){(events[type]??=[]).push(fn)},
  dispatchEvent(evt){for(const fn of events[evt.type]||[])fn(evt)},
  setInterval(fn,ms){timers.push({fn,ms})},
  MessageEvent:class {constructor(type,{data}){this.type=type;this.data=data}}
 });
 env.window=env;env.parent=env;
 return env;
}
const sample=Array.from({length:100},(_,id)=>({id:String(id),kind:'chat',name:'Contacto '+id,status:'pendiente',
 contact:'+593987654321',question:'Consulta',inquiry_messages:[{created_at:'2026-12-19',body:'Nota '+id}]}));
{
 const e=environment(),box=e.$('inquiries');
 e.MP={session:{user:{id:'demo'}},async table(name,q){
  e.calls.push([name,q]);
  if(name==='inquiry_messages')return sample.find(p=>q.includes('eq.'+p.id+'&')).inquiry_messages;
  if(q.includes('inquiry_messages(count)'))return sample.map(p=>({id:p.id,status:p.status,inquiry_messages:[{count:p.inquiry_messages.length}]}));
  return sample;
 }};
 const probes=[];
 let responseStatus=204;
 e.MP_CONFIG.turnstileSiteKey='test-site';
 Object.assign(e,{AbortController,setTimeout,clearTimeout});
 e.fetch=async(url,opts)=>{
  probes.push([url,opts]);
  if(!responseStatus)throw Error('sin red');
  return new Response(null,{status:responseStatus});
 };
 runInContext(read('chat-workspace.js'),e);
 assert.equal(probes.length,0);
 const inbox=e.$('inquiriesTab');
 const button=inbox.children.find(node=>node.textContent==='Comprobar conexión del chat');
 const status=inbox.children.find(node=>node.role==='status');
 await Promise.all([button.onclick(),button.onclick()]);
 assert.equal(probes.length,1);
 assert.equal(probes[0][0],'https://example.test/functions/v1/inquiry');
 assert.equal(probes[0][1].method,'HEAD');
 assert.equal(probes[0][1].credentials,'omit');
 assert.deepEqual(Object.keys(probes[0][1].headers),['apikey']);
 assert.equal(probes[0][1].body,undefined);
 assert.match(status.textContent,/servicio responde/);
 responseStatus=503;await button.onclick();
 assert.match(status.textContent,/no está disponible/);
 responseStatus=0;await button.onclick();
 assert.match(status.textContent,/No se pudo comprobar/);
 assert.equal(button.disabled,false);
 await e.MP_renderInbox();
 assert.equal(e.calls.length,1);
 assert.match(e.calls[0][1],/inquiry_messages\(created_at,body\)/);
 assert.equal(box.children.length,100);
 assert.ok(box.children[99].children.some(n=>n.textContent?.endsWith('Nota 99')));
 const poll=e.timers[0].fn,first=box.children[0];
 await poll();
 assert.equal(e.calls.length,2);
 assert.match(e.calls.at(-1)[1],/inquiry_messages\(count\)/);
 assert.equal(box.children[0],first);
 sample[0].inquiry_messages.push({body:'Segunda nota'});
 await poll();
 assert.equal(e.calls.length,4);
 assert.notEqual(box.children[0],first);
 assert.ok(box.children[0].children.some(n=>n.textContent?.endsWith('Segunda nota')));
 e.document.hidden=true;await poll();
 e.document.hidden=false;e.MP_can=()=>false;await poll();
 e.MP_can=()=>true;e.document.querySelectorAll('#inquiries textarea')[0].value='Pendiente';await poll();
 assert.equal(e.calls.length,4);
 await e.MP_renderInbox();
 assert.equal(e.document.querySelectorAll('#inquiries textarea')[0].value,'Pendiente');
 assert.equal(e.timers[0].ms,30000);
 e.MP.update=async(table,id,data)=>{assert.equal(table,'inquiries');sample[Number(id)].status=data.status};
 e.MP.insert=async(table,data)=>{
  assert.equal(table,'inquiry_messages');assert.equal(data.actor,'demo');
  sample[Number(data.inquiry_id)].inquiry_messages.push({body:data.body});
 };
 const action=(id,label)=>box.children[id].children.find(n=>n.text===label).onclick();
 await action(1,'Marcar resuelto');
 assert.equal(sample[1].status,'resuelta');
 assert.equal(e.document.querySelectorAll('#inquiries textarea')[0].value,'Pendiente');
 await action(0,'Guardar respuesta interna');
 assert.ok(box.children[0].children.some(n=>n.textContent?.endsWith('Pendiente')));
 assert.equal(e.document.querySelectorAll('#inquiries textarea')[0].value,'');
 assert.ok(box.children[0].children.some(n=>n.href?.startsWith('https://wa.me/')));

}
// El acceso directo respeta la sesión, el rol y el módulo de cotizaciones.
for(const [section,role,enabled,session,shouldOpen] of [
 ['mensajes','owner',true,true,true],['plantilla-whatsapp','owner',true,true,true],
 ['mensajes','owner',true,false,false],['mensajes','editor',true,true,false],
 ['plantilla-whatsapp','owner',false,true,false],['tejas','owner',true,true,false]
]){
 const e=environment();
 e.location=new URL('https://panel.example.invalid/panel.html?seccion='+section);
 e.member.role=role;
 e.MP={session:session?{user:{id:'demo'}}:null};
 let clicks=0;
 e.$('[data-tab="inquiriesTab"]').click=()=>clicks++;
 e.$('inquiriesTab').scrollIntoView=()=>{};
 runInContext(read('chat-workspace.js'),e);
 const settings=e.$('inquiriesTab').children.find(el=>el.tag==='details');
 e.dispatchEvent(new CustomEvent('mpi:admin-modules-updated',{detail:{enabled:enabled?['quotes_sales']:[]}}));
 assert.equal(clicks,Number(shouldOpen));
 assert.equal(!!settings.open,shouldOpen&&section==='plantilla-whatsapp');
}
// Avisos personales. Todas las respuestas de Meta y Supabase son simuladas.
{
 const e=environment(),requests=[],confirmations=[];
 let answer=false,failSend=false,failStatus=false,waitStatus=null;
 const own={enabled:true,last4:'0123',configured:true,automatic:false,canSend:true,
  latest:{id:'notice-test',status:'pendiente',created_at:'2026-12-20T12:00:00Z',delivered_at:null}};
 e.confirm=message=>{confirmations.push(message);return answer};
 e.MP={session:{user:{id:'demo'}},async request(url,options){
  requests.push({url,...structuredClone(options)});
  if(options.body.action==='status'){
   if(waitStatus)await waitStatus;
   if(failStatus)throw Error('Mensaje privado del servidor');
   return structuredClone(own);
  }
  if(options.body.action==='send'){
   if(failSend)throw Error('Mensaje privado del servidor');
   own.latest.status='enviado';
   return {ok:true};
  }
 }};
 runInContext(read('chat-workspace.js'),e);
 const settings=e.$('inquiriesTab').children.find(c=>c.tag==='details');
 const find=text=>settings.children.find(c=>c.text===text);
 const refresh=find('Actualizar'),send=find('Enviar último aviso pendiente');
 const save=find('Guardar preferencia'),disable=find('Desactivar mis avisos');
 const [result,info]=settings.children.filter(c=>c.role==='status');
 const toggle=open=>{settings.open=open;return settings.ontoggle()};
 const phone=e.$('myNotifyPhone'),consent=e.$('myNotifyConsent');
 const actions=()=>requests.map(r=>r.body.action);
 assert.equal(requests.length,0);
 await toggle(true);
 assert.deepEqual(requests,[{url:'/functions/v1/chat-whatsapp',method:'POST',body:{action:'status'}}]);
 assert.match(info.textContent,/•••• 0123.*autorización vigente.*pendiente/);
 assert.equal(send.hidden,false);
 await send.onclick();
 assert.match(confirmations[0],/0123.*Meta.*cobrar/);
 assert.deepEqual(actions(),['status']);
 answer=true;
 await Promise.all([send.onclick(),send.onclick()]);
 assert.deepEqual(actions(),['status','send','status']);
 assert.deepEqual(requests[1],{url:'/functions/v1/chat-whatsapp',method:'POST',body:{action:'send',id:'notice-test'}});
 assert.equal(send.hidden,true);
 assert.match(info.textContent,/aceptado por Meta, sin confirmación de entrega/);
 assert.doesNotMatch(info.textContent,/entregado/);
 own.latest.delivered_at='2026-12-20T12:01:00Z';
 await refresh.onclick();assert.match(info.textContent,/entregado/);
 own.pending={id:'previous',created_at:'2026-12-19T11:00:00Z'};
 await refresh.onclick();assert.equal(send.hidden,false);assert.match(info.textContent,/aviso pendiente del/);
 delete own.pending;
 own.latest.delivered_at=null;
 for(const [status,label] of [['procesando','en proceso'],['incierto','incierto'],['cancelado','cancelado'],['fallido','fallido']]){
  own.latest.status=status;
  await refresh.onclick();assert.ok(info.textContent.includes(label));assert.equal(send.hidden,true);
 }
 own.latest.status='pendiente';
 failSend=true;
 await refresh.onclick();await send.onclick();
 assert.deepEqual(actions().slice(-2),['send','status']);
 assert.match(result.textContent,/No se pudo confirmar el envío/);
 failStatus=true;
 await refresh.onclick();
 assert.match(info.textContent,/No se pudo consultar/);assert.doesNotMatch(info.textContent,/privado/);
 assert.equal(send.hidden,true);assert.equal(refresh.disabled,false);
 failStatus=false;
 const checks=settings.children.find(c=>c.className==='mp-notice-checks');
 own.diagnostics={mode:'off',pendingCount:2,destination:'match',sender:true,token:false,webhook:true,template:false,errorCode:null};
 const startChecks=requests.length;
 await refresh.onclick();
 assert.equal(send.hidden,true,'El modo apagado siempre debe ocultar el envío');
 assert.match(info.textContent,/Envíos en pausa.*2 avisos pendientes/);
 assert.equal(checks.hidden,false);
 const list=checks.children.find(c=>c.tag==='dl');
 assert.equal(list.children.length,5);
 assert.equal(list.children.find(pair=>pair.children[0].textContent==='Token de envío').children[1].textContent,'Pendiente');
 own.latest.status='fallido';own.diagnostics.errorCode=131031;
 await refresh.onclick();assert.match(info.textContent,/Código de Meta 131031/);
 own.diagnostics.errorCode='131031 datos privados';
 await refresh.onclick();assert.doesNotMatch(info.textContent,/131031|privados/);
 failStatus=true;
 await refresh.onclick();assert.equal(checks.hidden,true);assert.equal(checks.children.length,0);
 failStatus=false;
 own.latest.status='pendiente';own.diagnostics.mode='manual';own.diagnostics.pendingCount=1;
 await refresh.onclick();assert.equal(send.hidden,false);assert.match(info.textContent,/Envío manual.*1 aviso pendiente\./);
 e.member.role='editor';
 e.dispatchEvent({type:'mp:permissions'});
 await refresh.onclick();assert.equal(send.hidden,true);
 assert.equal(settings.hidden,true);assert.equal(checks.children.length,0);assert.equal(info.textContent,'');
 assert.ok(actions().slice(startChecks).every(action=>action==='status'));
 e.member.role='owner';e.dispatchEvent({type:'mp:permissions'});
 assert.equal(settings.hidden,false);
 delete own.diagnostics;await toggle(true);
 for(const key of ['canSend','configured','enabled']){
  own[key]=false;await refresh.onclick();assert.equal(send.hidden,true);own[key]=true;
 }
 own.last4='+12025550123';
 await refresh.onclick();assert.equal(send.hidden,true);assert.doesNotMatch(info.textContent,/12025550123/);
 const guide=settings.children.find(item=>item.tag==='details');
 assert.equal(guide.hidden,true);
 const copied=[];
 e.navigator={clipboard:{writeText:async val=>copied.push(val)}};
 own.configured=false;await refresh.onclick();assert.equal(guide.hidden,false);
 const beforeCopy=requests.length;
 await guide.children.find(n=>n.text==='Copiar nombre').onclick();
 await guide.children.find(n=>n.text==='Copiar mensaje').onclick();
 assert.equal(copied[0],'aviso_consulta_mega_prime');
 assert.equal(requests.length,beforeCopy,'Copiar el borrador no realiza solicitudes');
 assert.equal(copied[1],guide.children.find(n=>n.className==='mp-template-message').textContent);
 assert.match(copied[1],/consulta o solicitud de cotización/);
 assert.ok(copied[1].endsWith('https://megaprimeimportaciones.com/panel.html?seccion=mensajes'));
 assert.ok(!copied[1].includes('{{')&&!copied[1].includes('}}'));
 assert.ok(copied[1].length<=1024);
 assert.equal(guide.children.find(n=>n.tag==='a').rel,'noopener noreferrer');
 assert.ok(!copied[1].includes('0123'));
 own.configured=true;
 const before=requests.length;
 phone.value='+12025550123';await save.onclick();assert.equal(requests.length,before);
 consent.checked=true;own.last4='0123';await save.onclick();
 const saved=requests.at(-2);
 assert.equal(saved.body.user_id,'demo');assert.equal(saved.body.phone,'+12025550123');
 assert.equal(saved.body.enabled,true);assert.ok(saved.body.consent_at);
 assert.equal(result.textContent,'Preferencia guardada.');
 assert.equal(phone.value,'');assert.equal(consent.checked,false);
 own.enabled=false;own.latest=null;
 await disable.onclick();
 assert.deepEqual(requests.at(-2),{url:'/rest/v1/notification_targets?user_id=eq.demo',method:'PATCH',body:{enabled:false}});
 assert.match(info.textContent,/Sin autorización activa.*no hay avisos/);
 assert.equal(send.hidden,true);
 let release;
 waitStatus=new Promise(resolve=>{release=resolve});
 const outdated=refresh.onclick();
 phone.value='+12025550123';consent.checked=true;
 e.MP.session={user:{id:'different'}};
 e.dispatchEvent({type:'mp:permissions'});
 release();await outdated;
 assert.equal(settings.open,false);assert.equal(info.textContent,'');
 assert.equal(phone.value,'');assert.equal(consent.checked,false);
 own.last4='4567';await toggle(true);assert.match(info.textContent,/4567/);
 e.MP.session=null;e.dispatchEvent({type:'mp:session-locked'});
 assert.equal(info.textContent,'');assert.equal(settings.open,false);
 const stopped=requests.length;
 await toggle(true);await send.onclick();assert.equal(requests.length,stopped);
 assert.equal(actions().filter(a=>a==='send').length,2);
 console.log('PASS: estado de avisos, consentimiento, envío individual simulado y cambio de cuenta.');
}
{
 const e=environment();
 e.MP={session:{},async table(name,q){
  e.calls.push([name,q]);return [{name:'Prueba',pendiente:[{count:1}],enviado:[{count:1}],fallido:[{count:1}],issues:[{error:'Aviso'}]}];
 }};
 runInContext(read('campaigns.js'),e);
 const poll=e.timers[0].fn;
 e.document.hidden=true;await poll();
 e.document.hidden=false;e.member.role='editor';await poll();
 e.member.role='owner';e.$('workspace').hidden=true;await poll();
 assert.equal(e.calls.length,0);
 e.$('workspace').hidden=false;await poll();await settle();
 assert.equal(e.calls.length,1);assert.match(e.calls[0][1],/pendiente:message_queue\(count\)/);
 const row=e.$('campaigns').children[0];
 assert.equal(row.children[0].max,3);assert.equal(row.children[0].value,2);
 assert.equal(row.children.at(-1).textContent,'Aviso');
}
{
 const e=environment(),scripts=e.document.head.children;
 assert.doesNotMatch(read('panel.html'),/<script[^>]+src="[^"]*xlsx/i);
 runInContext(read('contact-import.js'),e);
 assert.equal(scripts.length,0);
 const first=e.MP_loadXlsx(),second=e.MP_loadXlsx();
 assert.equal(scripts.length,1);
 scripts[0].onerror();
 await Promise.all([assert.rejects(first,/Excel/),assert.rejects(second,/Excel/)]);
 const next=e.MP_loadXlsx();
 assert.equal(scripts.length,2);assert.equal(scripts[1].src,'vendor/xlsx.full.min.js');
 runInContext(read(scripts[1].src),e);scripts[1].onload();
 assert.equal((await next).version,'0.20.3');
 assert.equal(await e.MP_loadXlsx(),e.XLSX);assert.equal(scripts.length,2);
 e.MP={session:null};
 const files=new Map();
 e.XLSX.writeFile=(book,filename)=>files.set(filename,e.XLSX.write(book,{type:'array',bookType:'xlsx'}));
 runInContext(read('admin-trade-agreements.js'),e);
 await e.$('taDownloadTemplate').onclick();
 const template=e.XLSX.read(files.get('Mega_Prime_Formato_Normalizado_TLC.xlsx'),{type:'array'});
 assert.equal(template.Sheets['Cronograma TLC'].A2.v,'0101210000');
 e.normalize=()=>({valid:['+593987654321']});
 runInContext(read('campaigns.js'),e);
 await e.$('contactsTab').children.find(node=>node.text==='Exportar Excel').onclick();
 const bytes=files.get('contactos.xlsx');
 const contacts=await e.MP_importContacts({name:'contactos.xlsx',size:bytes.byteLength,arrayBuffer:async()=>bytes});
 assert.equal(contacts[0],'+593987654321');
 assert.equal(scripts.length,2);
 for(const name of ['catalog-manager.js','catalogo-digital.html'])assert.doesNotMatch(read(name),/\bXLSX\b/);

}
for(const page of ['index.html','catalogo-digital.html']){
 const e=environment(),html=read(page),home=page==='index.html';
 let now=1000,block,applied=0;
 e.Date={now:()=>now};
 e.fetch=async(url,options)=>{
  if(url.includes('/module_registry'))return Response.json([]);
  assert.match(url,/rpc\/public_content$/);
  e.calls.push(url);
  if(block)await block;
  return Response.json({config:{categories:[],products:[]},revision:e.calls.length});
 };
 e.document.getElementById=()=>null;
 e.apply=e.MPI_APPLY_CMS=()=>{applied++;return true};
 e.mpi81PublicReady=()=>{};e.mpi81IsServer=true;
 e.addEventListener('message',()=>applied++);
 runInContext(read('client.js'),e);runInContext(read('public-bridge.js'),e);
 const start=html.indexOf(home?"if(mpi81IsServer&&window.parent===window){":"if(window.parent===window && location.protocol.startsWith('http')){");
 assert.ok(start>0);
 runInContext(html.slice(start,html.indexOf(home?'\n})();':'\n</script>',start)),e);
 if(home)runInContext(read('visibility-controls.js'),e);
 await settle();
 assert.equal(e.calls.length,1);assert.equal(applied,1);
 for(let i=0;i<3;i++){e.dispatchEvent({type:'focus'});await settle()}
 assert.equal(e.calls.length,1);assert.equal(applied,1);
 await e.MP.publicContent();assert.equal(e.calls.length,1);
 now+=120001;
 e.dispatchEvent({type:'focus'});await settle();
 assert.equal(e.calls.length,2);assert.equal(applied,2);
 const publish=()=>e.dispatchEvent({type:'storage',key:'mp_catalog_published'});
 publish();await settle();
 assert.equal(e.calls.length,3);assert.equal(applied,3);
 let resume;
 block=new Promise(resolve=>resume=resolve);
 publish();publish();publish();resume();await settle();
 assert.equal(e.calls.length,5);assert.equal(applied,5);
 assert.equal((await e.MP.publicContent()).revision,5);
}
console.log('PASS: bandeja de 100 consultas, campañas, permisos, pausa en segundo plano, Excel local y sincronización de tienda y catálogo.');
