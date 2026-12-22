// Simulaciones sin credenciales. Se ejecutan los scripts del panel y de la tienda.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
const read=file=>readFileSync(new URL('../frontend/'+file,import.meta.url),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const listeners={},intervals={},nodes={};
let now=1_800_000_000_000, calls=0,activeHost, mounts=0;
function make(){
 return {children:[],dataset:{},style:{},isConnected:false,hidden:false,value:'',
  append(...items){this.children.push(...items)},
  get childElementCount(){return this.children.length},
  after(node){node.isConnected=true;activeHost=node;mounts++},
  remove(){this.isConnected=false},
  replaceChildren(...items){this.children=items},
  querySelectorAll(){return []},setAttribute(){},addEventListener(){}};
}
nodes.catalogo=make();
const env={console,URL,URLSearchParams,Event,structuredClone,location:{search:'',hash:'',origin:'https://example.test'},Date:class extends Date{static now(){return now}},
 sessionStorage:{getItem(){return null},setItem(){}},setInterval:(fn,ms)=>intervals[ms]=fn,
 document:{hidden:false,readyState:'complete',getElementById:id=>nodes[id],createElement:make,head:make(),querySelectorAll:()=>[],
  addEventListener:(key,fn)=>listeners[key]=fn},
 addEventListener:(key,fn)=>listeners[key]=fn,dispatchEvent(){},
 MPI_CMS_DEFAULTS:{videoLibrary:{visible:true}},MP:{publicTable:async(name,query)=>{
  assert.equal(name,'videos');assert.match(query,/published=eq.true/);
  calls++;return [{id:1,title:'Guía',featured:false}];
 }}};
env.window=env;
runInNewContext(read('video-library.js'),env);
await tick();
assert.equal(calls,1);
assert.equal(activeHost.hidden,false);
for(let i=0;i<30;i++){listeners['mpi:cms-updated']();await tick()}
assert.equal(calls,1);assert.equal(mounts,1);
env.MPI_CMS_ACTIVE={videoLibrary:{title:'Nueva sección'}};
listeners['mpi:cms-updated']();await tick();
assert.equal(calls,1);assert.equal(mounts,2);
listeners.storage({key:'mp_videos_published'});await tick();
assert.equal(calls,2);
env.document.hidden=true;
now+=900000;await intervals[900000]();assert.equal(calls,2);
env.document.hidden=false;listeners.visibilitychange();await tick();assert.equal(calls,3);
listeners.visibilitychange();await tick();assert.equal(calls,3);
assert.match(read('video-management.js'),/preview.preload='none'/);
assert.match(read('panel.html'),/id="previewFrame"[^>]+data-src="index.html"/);
assert.doesNotMatch(read('panel.html'),/id="previewFrame"[^>]+\ssrc=/);

// La verificación de permisos es independiente de la renovación del token.
let roleCalls=0,renews=0,revoked=false,reloads=0;
env.document.getElementById=id=>nodes[id]??=make();
env.location.reload=()=>reloads++;
env.MP={session:null,async refresh(){renews++},async request(){roleCalls++;return revoked?null:'owner'},
 async table(name){return name==='members'?[{id:'user'}]:[{revision:0}]},store(session){this.session=session}};
runInNewContext(read('panel.js'),env);await tick();
env.MP.session={user:{id:'user'},expires_at:now/1000+3600};
await Promise.all([intervals[45000](),intervals[45000]()]);
assert.equal(roleCalls,1);assert.equal(renews,0);
env.document.hidden=true;now+=60000;
await intervals[45000]();assert.equal(roleCalls,1);
env.document.hidden=false;listeners.visibilitychange();await tick();assert.equal(roleCalls,2);
env.MP.session.expires_at=now/1000+50;revoked=true;
await intervals[45000]();
assert.equal(renews,1);assert.equal(roleCalls,3);assert.equal(reloads,1);assert.equal(env.MP.session,null);
console.log('PASS: videoteca, cierre de sesión revocada, vigencia del token y pausa de consultas en segundo plano.');

// El chat mantiene el texto hasta que la función confirme el registro.
{
 const source=read('public-integrations.js');
 const code=source.slice(source.indexOf(' let turnstileReady'),source.indexOf(" window.addEventListener('mpi:cms-updated'"));
 let scripts=0,resets=0,clears=0,submitted=0,reply=null;
 let contact='qa@example.invalid',question='¿Tienen tejas?';
 const fields={};
 const doc={getElementById:()=>null,createTextNode:()=>'',body:make(),head:{append(script){scripts++;script.onload()}}};
 const submittedLogs=[];
 const chatEnv={document:doc,TextEncoder,setTimeout,clearTimeout,el:(tag,text)=>{
  const item=make();item.textContent='';item.style={setProperty(){},removeProperty(){}};item.removeAttribute=()=>{};
  if(tag==='form'){fields.form=item;item.reset=()=>clears++}
  if(tag==='input'){fields.consent=item;item.checked=true}
  if(tag==='p')fields.status=item;
  if(tag==='button'&&text?.includes('¿Te ayudamos?'))fields.open=item;
  return item;
 },MP_CONFIG:{turnstileSiteKey:'site'},MP:{async request(path,options){
   assert.equal(path,'/functions/v1/inquiry');assert.equal(options.auth,false);
   assert.equal(options.body.name,'QA');assert.equal(options.body.contact,'qa@example.invalid');
   assert.equal(options.body.question,'¿Tienen tejas?');assert.ok(options.body.token);
   assert.ok(!('cf-turnstile-response' in options.body));
   submittedLogs.push(options.body.transcript);submitted++;
   if(reply instanceof Error)throw reply;
   return reply;
  }},
 FormData:class extends Map{constructor(){super([['name','QA'],['contact',contact],['question',question],['cf-turnstile-response','no-duplicar']])}},window:null};
 chatEnv.window=chatEnv;
 runInNewContext(code+"\nchat({visible:true,name:'Prime'});",chatEnv);
 assert.equal(scripts,0);
 // Simula la respuesta de la librería cuando se añade el script.
 doc.head.append=script=>{
  scripts++;
  chatEnv.turnstile={render:()=>0,getResponse:()=> 'valid',reset(){resets++}};
  script.onload();
 };
 fields.open.onclick();await tick();
 assert.equal(scripts,1);
 const event={preventDefault(){}};
 contact='qa@';
 await fields.form.onsubmit(event);
 assert.equal(submitted,0);
 assert.match(fields.status.textContent,/correo.*teléfono/i);
 contact='qa@example.invalid';question='    ';
 await fields.form.onsubmit(event);
 assert.equal(submitted,0);
 assert.match(fields.status.textContent,/consulta/i);
 question='¿Tienen tejas?';fields.consent.checked=false;
 await fields.form.onsubmit(event);
 assert.equal(submitted,0);
 assert.match(fields.status.textContent,/autoriza/i);
 fields.consent.checked=true;
 chatEnv.MP_CHAT_LOG=Array.from({length:40},(_,i)=>({
  role:i%2?'assistant':'user',text:'🟡'.repeat(965)+i,at:'local'
 }));
 await fields.form.onsubmit(event);
 assert.equal(clears,0);
 assert.equal(chatEnv.MP_CHAT_LOG.length,40);
 const log=submittedLogs[0];
 assert.ok(log.length>=2 && log.length<40);
 assert.equal(log[0].role,'user');
 assert.ok(log.at(-1).text.endsWith('39'));
 assert.ok(!('at' in log[0]));
 assert.ok(Buffer.byteLength(JSON.stringify(log))<=38000);
 assert.match(fields.status.textContent,/No se pudo confirmar/);
 reply={ok:true};await fields.form.onsubmit(event);
 assert.deepEqual(submittedLogs[1],submittedLogs[0]);
 assert.equal(chatEnv.MP_CHAT_LOG.length,0);
 assert.equal(submitted,2);assert.equal(clears,1);assert.equal(resets,2);
 assert.match(fields.status.textContent,/Consulta registrada/);
 // Una sola descarga incluso si se pulsa Enviar mientras carga el servicio.
 delete chatEnv.turnstile;
 runInNewContext("turnstileReady=null;chat({visible:true,name:'Prime'});",chatEnv);
 let loader,callbacks;
 doc.head.append=script=>{scripts++;loader=script};
 fields.open.onclick();
 const slowSubmit=fields.form.onsubmit(event);
 assert.equal(scripts,2);
 loader.onerror();await slowSubmit;
 assert.match(fields.status.textContent,/No se pudo iniciar/);
 assert.equal(submitted,2);
 const retry=fields.form.onsubmit(event);
 assert.equal(scripts,3);
 let token='';
 chatEnv.turnstile={render:(_,opts)=>{callbacks=opts;return 0},getResponse:()=>token,reset(){resets++}};
 loader.onload();await retry;
 assert.match(fields.status.textContent,/Completa la verificación/);
 callbacks['expired-callback']();await fields.form.onsubmit(event);
 assert.match(fields.status.textContent,/venció/);
 callbacks['error-callback']();assert.match(fields.status.textContent,/Revisa tu conexión/);
 token='test';callbacks.callback();assert.equal(fields.status.textContent,'');
 reply=new Error('Verificación antispam inválida.');
 await fields.form.onsubmit(event);
 assert.match(fields.status.textContent,/nueva verificación/);assert.equal(clears,1);
 reply=new Error('Verificación no disponible.');
 await fields.form.onsubmit(event);
 assert.match(fields.status.textContent,/no está disponible/);assert.equal(clears,1);
 reply={ok:true};await fields.form.onsubmit(event);
 assert.equal(clears,2);assert.match(fields.status.textContent,/Consulta registrada/);
 console.log('PASS: carga lenta, error, vencimiento y reintento de la verificación del chat.');
}
