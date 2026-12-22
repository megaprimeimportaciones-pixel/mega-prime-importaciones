// Carrito, verificación y bandeja sin navegador externo, credenciales ni red.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const integration = read('frontend/public-integrations.js');
const cartScript = read('frontend/quote-messages.js');
const inquiry = stripTypeScriptTypes(read('backend/supabase/functions/inquiry/index.ts'))
  .replace(/^import .*;?\s*$/gm, '');
const fakeId = '0000000000001';
const settle = () => new Promise(resolve => setImmediate(resolve));

// Usar las funciones de la tienda para simular varias adiciones de la misma presentación.
{
  const page=read('frontend/index.html');
  const block=(start,end)=>page.slice(page.indexOf(start),page.indexOf(end,page.indexOf(start)));
  const qty={value:'0.1'}, error={scrollIntoView(){}};
  const env={
    document:{getElementById:id=>id==='dQty'?qty:error},
    detailId:1, products:[{id:1,name:'Panel'}], cart:[], detailFormState:{preset:0},
    getDetailPresets:()=>[{}], defaultUnit:()=>'m²',
    getDetailRequest:()=>({qty:Number(qty.value),unit:'m²',preset:0}),
    requestValidation:()=>'', updateDetailPreview(){}, updateCount(){}, toast(){}
  };
  runInNewContext([
    block('function allowsFractionalQty(', 'function getDetailPresets('),
    block('function adjustDetailQty(', 'function requestSummary('),
    block('function detailCartSignature(', "document.getElementById('searchForm')")
  ].join('\n'),env);
  assert.equal(env.validQuoteQty(1.001,'m²'),true);
  assert.equal(env.validQuoteQty(1.001,'metro lineal'),true);
  assert.equal(env.validQuoteQty(1.001,'unidad'),false);
  assert.equal(env.validQuoteQty(1.0001,'m²'),false);
  env.addDetailToCart();
  qty.value='0.2';
  env.addDetailToCart();
  assert.equal(env.cart[0].qty,0.3);
  qty.value='99999.7';
  env.addDetailToCart();
  assert.equal(env.cart[0].qty,100000);
  qty.value='0.1';
  env.addDetailToCart();
  assert.equal(env.cart.length,1);
  assert.equal(env.cart[0].qty,100000);
  assert.match(error.textContent,/100\.000/);
  env.adjustDetailQty(-1);
  assert.equal(Number(qty.value),0.001);
}

function shop() {
  const nodes = new Map(), sent = [], opened = [], widgets = [], removed = [];
  class Node {
    value = ''; checked = false; textContent = ''; disabled = false;
    classList = { add() {}, contains: name => name === 'open' };
    set id(name) { nodes.set(name, this); }
    set innerHTML(markup) {
      for (const [, id] of markup.matchAll(/ id="([^"]+)"/g)) new Node().id = id;
    }
    querySelector(selector) { return selector === 'svg' ? null : new Node(); }
    addEventListener(event, handler) { this['on' + event] = handler; }
    append() {} remove() {} before() {} focus() {} scrollIntoView() {}
    removeAttribute(name) { delete this[name]; }
  }
  for (const id of ['cartModal','projectName','mpi85QuotePaper']) new Node().id = id;
  const get = id => nodes.get(id);
  const env = {
    TextEncoder, addEventListener() {}, openCart() {},
    open(url) { opened.push(url); return {}; },
    document: { getElementById: get, createElement: () => new Node(), head: new Node(), addEventListener() {} },
    MPI_CMS_DEFAULTS: { whatsapp: { number:'12025550101' } },
    MP_CONTACTS: { route: (_, type) => type === 'quote' ? {number:'+12025550102'} : null },
    MP_CONFIG: { turnstileSiteKey:'test-only' },
    turnstile: {
      render(element, config) { widgets.push({element,config}); return widgets.length - 1; },
      getResponse: () => 'local-token',
      remove: id => removed.push(id)
    },
    MP: { async request(path, options) {
      sent.push(structuredClone({path, ...options}));
      return {ok:true};
    } },
    cart: [{ name:'Panel', qty:2.5, unit:'m²', details:'Color beige', price:9876, ignored:fakeId }],
    cartSpecLines: item => [item.details],
    buildWhatsAppQuoteText: () => 'Panel por WhatsApp'
  };
  env.window = env;
  runInNewContext(integration + '\n' + cartScript, env);
  get('quoteSender').value='Prueba';
  get('quoteContact').value='0900000000';
  get('quoteIdentification').value=fakeId;
  get('quoteEmail').value='prueba@example.invalid';
  get('projectName').value='Obra 1';
  get('mpi85QuotePaper').value='A5';
  const consent = (active=true) => { get('quoteConsent').checked=active; get('quoteConsent').onchange(); };
  return {env,get,sent,opened,widgets,removed,consent,
    send: () => get('quoteInboxSend').onclick(),
    status: () => get('quoteInboxStatus').textContent,
    whatsapp: () => get('quoteWhatsAppLink').onclick({preventDefault(){}})
  };
}

const s = shop();
await s.send();
assert.match(s.status(),/autorizar/i);
assert.equal(s.sent.length+s.widgets.length,0);
s.consent();
await settle();
assert.equal(s.widgets[0].element,s.get('quoteInboxCaptcha'));
s.whatsapp();
assert.match(s.opened[0],/^https:\/\/wa\.me\/12025550102\?/);
assert.ok(new URL(s.opened[0]).searchParams.get('text').includes(fakeId));
assert.equal(s.sent.length,0);
await Promise.all([s.send(),s.send()]);
await s.send();
assert.equal(s.sent.length,1);
assert.equal(s.opened.length,1);
assert.deepEqual(s.removed,[0]);
assert.equal(s.sent[0].path,'/functions/v1/inquiry');
assert.equal(s.sent[0].method,'POST');
assert.equal(s.sent[0].auth,false);
const {body}=s.sent[0];
assert.equal(body.kind,'cotizacion');
assert.equal(body.consent,true);
assert.equal(body.contact,'+593900000000');
assert.match(body.question,/prueba@example.invalid/);
assert.doesNotMatch(JSON.stringify(body),/0000000000001|identification|price|ignored|transcript/);
assert.deepEqual(body.quote,{client:'Prueba',project:'Obra 1',paper:'A5',items:[
  {name:'Panel',quantity:2.5,unit:'m²',details:'Color beige'}
]});

// Comprobar el contrato con la función real y sus dependencias simuladas, en modo apagado.
let handler;
const rows=[], notifications=[];
runInNewContext(inquiry,{
  crypto, sendMobile:async (_db,kind,id)=>{notifications.push({kind,id,stored:rows.length})},
  Deno:{serve:fn=>{handler=fn},env:{get:name=>({TURNSTILE_SECRET_KEY:'test-only',WHATSAPP_NOTIFY_MODE:'off'})[name]}},
  fetch:async()=>Response.json({success:true,hostname:'megaprimeimportaciones.com'}),
  createClient:()=>({from:table=>({async insert(row){rows.push({table,row:structuredClone(row)});return {error:null}}})}),
  TextEncoder,TextDecoder,Response,URL,URLSearchParams,AbortSignal
});
const reply=await handler(new Request('https://db.example.invalid/functions/v1/inquiry',{
  method:'POST',headers:{Origin:'https://megaprimeimportaciones.com','Content-Type':'application/json'},
  body:JSON.stringify(body)
}));
assert.equal(reply.status,200);
assert.equal(rows.length,1);
assert.equal(rows[0].table,'inquiries');
assert.deepEqual(notifications,[{kind:'cotizacion',id:rows[0].row.id,stored:1}]);
assert.equal(rows[0].row.kind,'cotizacion');
assert.deepEqual(rows[0].row.quote,body.quote);
assert.ok(!JSON.stringify(rows).includes(fakeId));

const direct=shop();
direct.env.MP_CONFIG.turnstileSiteKey='';
direct.consent();
await direct.send();
direct.whatsapp();
assert.equal(direct.opened.length,1);
assert.equal(direct.sent.length,0);
assert.match(direct.status(),/WhatsApp/);

const retry=shop();
retry.consent();
retry.env.turnstile.getResponse=()=>'';
await retry.send();
assert.equal(retry.sent.length,0);
retry.env.turnstile.getResponse=()=>'test-token';
const request=retry.env.MP.request;
retry.env.MP.request=async()=>{throw Error('detalle privado')};
await retry.send();
assert.match(retry.status(),/confirmar/);
assert.doesNotMatch(retry.status(),/privado/);
retry.whatsapp();
assert.equal(retry.opened.length,1);
retry.env.MP.request=request;
retry.get('quoteIdentification').value='';
await retry.send();
assert.equal(retry.sent.length,1);
retry.env.cart[0].qty=3;
await retry.send();
assert.equal(retry.sent[1].body.quote.items[0].quantity,3);

const invalid=shop();
invalid.get('quoteContact').value='09a00000000';
invalid.consent();
await invalid.send();
invalid.whatsapp();
assert.equal(invalid.sent.length+invalid.opened.length,0);
assert.match(invalid.get('quoteSendStatus').textContent,/móvil/);
invalid.get('quoteContact').value='+593 (90) 000-0000';
invalid.get('quoteIdentification').value='01234567a89';
invalid.whatsapp();
assert.equal(invalid.opened.length,0);
assert.match(invalid.get('quoteSendStatus').textContent,/cédula/);
await invalid.send();
assert.equal(invalid.sent[0].body.contact,'+593900000000');

const updated=shop();
updated.consent();
const save=updated.env.MP.request;
updated.env.MP.request=(...args)=>{
  updated.get('quoteSender').value='Otro cliente';
  return save(...args);
};
await updated.send();
assert.match(updated.status(),/cambios.*no se enviaron/i);
assert.equal(updated.sent[0].body.name,'Prueba');
await updated.send();
assert.match(updated.status(),/Cotización recibida/);
assert.equal(updated.sent[1].body.name,'Otro cliente');
updated.get('cartModal').oninput({target:{matches:()=>true}});
assert.equal(updated.status(),'');

const delayed=shop();
let release;
delayed.env.MP_loadTurnstile=()=>new Promise(resolve=>{release=resolve});
delayed.consent();
const pending=delayed.send();
delayed.consent(false);
release(delayed.env.turnstile);
await pending;
assert.equal(delayed.widgets.length+delayed.sent.length,0);
const size=shop();
size.consent();
size.env.cart[0].qty=0;
await size.send();
size.env.cart=Array(101).fill({...size.env.cart[0],qty:1});
await size.send();
size.env.cart=[];
await size.send();
assert.equal(size.sent.length,0);
console.log('PASS cotizaciones del carrito, consentimiento, verificación, bandeja privada y WhatsApp independiente.');
