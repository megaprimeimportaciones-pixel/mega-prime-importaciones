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
