// Solo dobles locales de Supabase y Graph. No se necesita una cuenta ni se usa la red.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';
import assert from 'node:assert/strict';

const src = file => stripTypeScriptTypes(readFileSync(new URL('../backend/supabase/functions/'+file,import.meta.url),'utf8'))
  .replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'');
const script = src('_shared/chat-alert.ts')+'\n'+src('chat-whatsapp/index.ts');
const origin='https://megaprimeimportaciones.com', endpoint='https://example.invalid/functions/v1/chat-whatsapp';
const phone='+15550100111', sender='12345678', uid=crypto.randomUUID(), id=crypto.randomUUID(), inquiryId=crypto.randomUUID();
const wamid='wamid.abcd1200==';
const env={
  SUPABASE_URL:'https://example.invalid', SUPABASE_SERVICE_ROLE_KEY:'service-test',SUPABASE_ANON_KEY:'public-test',
  WHATSAPP_NOTIFY_MODE:'manual', WHATSAPP_NOTIFY_TO:phone, WHATSAPP_PHONE_ID:sender, WHATSAPP_TOKEN:'dummy',
  WHATSAPP_NOTIFY_TEMPLATE:'consulta_web',WHATSAPP_APP_SECRET:'test-only',WHATSAPP_VERIFY_TOKEN:'verify-test'
};

function app(changes={},options={}) {
  const vars={...env,...changes}, requests=[],claims=[];
  const target={user_id:uid,enabled:true,phone,consent_at:'2026-10-01T00:00:00Z',...options.target};
  const job={id,user_id:uid,phone,created_at:new Date().toISOString(),claimed_at:null,status:'pendiente',
    delivered_at:null,provider_id:null,...options.job};
  let handler;
  const Deno={env:{get:key=>vars[key]},serve:fn=>handler=fn};
  const createClient=(url,key,config)=>{
    const service=key===vars.SUPABASE_SERVICE_ROLE_KEY;
    return {
      auth:{getUser:async jwt=>({data:{user:!service&&jwt==='valid'&&config.global.headers.Authorization==='Bearer valid'?{id:uid}:null}})},
      async rpc(name,args){
        if(name==='staff_role')return {data:options.role??'owner'};
        if(name==='can_manage')return {data:options.permission!==false};
        assert.equal(name,'claim_owner_chat_alert');assert.ok(service);
        claims.push(args);
        if(args.p_phone!==phone||job.status!=='pendiente'||!target.enabled||!target.consent_at||
           (args.p_inquiry!==inquiryId&&(args.p_owner!==uid||args.p_notice!==id)))return {data:null};
        job.status='procesando'; job.claimed_at=new Date().toISOString();
        return {data:id};
      },
      from(table){
        assert.ok(['chat_notifications','notification_targets'].includes(table));
        const row=table==='chat_notifications'?job:target;
        let match=true,patch,counted=false;
        return {
          select(fields,opts){assert.ok(!service);counted=opts?.count==='exact';return this},limit(){return this},order(){return this},
          update(p){assert.ok(service&&row===job);patch=p;return this},
          eq(k,v){match&&=row[k]===v;return this},is(k,v){return this.eq(k,v)},
          in(k,values){match&&=values.includes(row[k]);return this},
          or(expr){match&&=row.provider_id===null||expr.endsWith('eq.'+row.provider_id);return this},
          maybeSingle:async()=>({data:match?structuredClone(row):null,count:counted?Number(match):null}),
          then(resolve){if(match&&patch)Object.assign(row,patch);resolve({error:null})}
        }
      }
    };
  };
  const fetch=async(url,opts)=>{
    requests.push({url,opts});
    if(options.noReply)throw Error('Prueba sin red');
    return Response.json(options.reply??{messages:[{id:wamid}]},{status:options.code??200});
  };
  const dispatch=runInNewContext(script+'\ndispatchAlert',{Deno,createClient,fetch,crypto,TextEncoder,TextDecoder,AbortSignal,URL,Response});
  const call=(body,token='valid',site=origin)=>handler(new Request(endpoint,{method:'POST',headers:{
    Origin:site,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)}));
  const push=async(event,opts={})=>{
    const body=JSON.stringify({object:'whatsapp_business_account',entry:[{changes:[{field:'messages',value:{
      metadata:{phone_number_id:opts.sender??sender},statuses:[{id:wamid,recipient_id:phone.slice(1),...event}]
    }}]}]});
    const bytes=new TextEncoder(),key=await crypto.subtle.importKey('raw',bytes.encode(env.WHATSAPP_APP_SECRET),
      {name:'HMAC',hash:'SHA-256'},false,['sign']);
    const signature=Buffer.from(await crypto.subtle.sign('HMAC',key,bytes.encode(body))).toString('hex');
    return handler(new Request(endpoint,{method:'POST',body:body+(opts.modified?' ':''),headers:{'x-hub-signature-256':'sha256='+signature}}));
  };
  return {call,push,job,requests,claims,handler,auto:()=>dispatch(createClient('',vars.SUPABASE_SERVICE_ROLE_KEY),{inquiryId})};
}
const status={action:'status'}, send={action:'send',id};
// Una revisión local debe funcionar aun sin credenciales de envío, sin reservar ni enviar nada.
for(const mode of ['off','', 'desconocido']){
 const paused=app({WHATSAPP_NOTIFY_MODE:mode,WHATSAPP_TOKEN:'',WHATSAPP_NOTIFY_TEMPLATE:'',WHATSAPP_NOTIFY_TO:''});
 const state=await (await paused.call(status)).json();
 assert.equal(state.canSend,false);assert.equal(state.pending,null);assert.equal(state.configured,false);
 assert.deepEqual(state.diagnostics,{mode:'off',pendingCount:1,destination:'missing',sender:true,
  token:false,template:false,webhook:true,errorCode:null});
 assert.equal((await paused.call(send)).status,409);assert.equal(await paused.auto(),'disabled');
 assert.equal(paused.claims.length+paused.requests.length,0);
 await paused.push({status:'failed',errors:[{code:131031}]});
 assert.equal(paused.job.status,'pendiente','Una prueba ajena no cambia la cola de la tienda');
}
const editor=app({},{role:'editor'});
assert.equal((await (await editor.call(status)).json()).diagnostics,undefined);
const mismatch=app({WHATSAPP_NOTIFY_TO:'+15550109999'});
assert.equal((await (await mismatch.call(status)).json()).diagnostics.destination,'mismatch');
const off=app({WHATSAPP_NOTIFY_MODE:'off'});
const pausedStatus=await (await off.call(status)).json();
assert.equal(pausedStatus.configured,true);assert.equal(pausedStatus.canSend,false);
assert.equal(pausedStatus.pending,null);assert.equal(pausedStatus.diagnostics.pendingCount,1);
assert.equal((await off.call(send)).status,409);assert.equal(off.claims.length+off.requests.length,0);
for(const code of [131031,null,'131031','12345678 datos privados',-5,123456789]){
 const failed=app({WHATSAPP_NOTIFY_MODE:'off'},{job:{status:'enviado',provider_id:wamid}});
 const event={status:'failed',errors:[{code,message:'datos privados'}]};
 assert.equal((await failed.push(event,{modified:true})).status,403);
 assert.equal(failed.job.status,'enviado');
 assert.equal((await failed.push(event)).status,200);
 assert.equal(failed.job.status,'fallido');
 assert.doesNotMatch(failed.job.error,/datos privados/);
 const state=await (await failed.call(status)).json();
 assert.equal(state.diagnostics.errorCode,code===131031?code:null);assert.equal(state.diagnostics.pendingCount,0);
 assert.doesNotMatch(JSON.stringify(state),/datos privados|wamid|verify-test|test-only|dummy/);
 await failed.push({status:'delivered'});
 assert.equal((await (await failed.call(status)).json()).diagnostics.errorCode,null);
 assert.equal(failed.claims.length+failed.requests.length,0);
}
const a=app();
assert.equal((await a.call(status,'invalid')).status,401);
assert.equal((await a.call(status,'valid','https://otro.example')).status,403);
assert.equal((await app({}, {permission:false}).call(status)).status,403);
const info=await (await a.call(status)).json();
assert.equal(info.last4,phone.slice(-4));assert.equal(info.canSend,true);assert.equal(info.automatic,false);
for(const value of [phone,env.WHATSAPP_APP_SECRET,env.WHATSAPP_TOKEN,uid])assert.ok(!JSON.stringify(info).includes(value));
assert.equal((await a.call({...send,id:crypto.randomUUID()})).status,409);
assert.equal(await a.auto(),'disabled');
assert.equal(a.claims.length,0);
for(const [vars,options] of [
  [{WHATSAPP_NOTIFY_MODE:''}], [{WHATSAPP_TOKEN:''}], [{WHATSAPP_NOTIFY_TO:'+15550100112'}],
  [{WHATSAPP_VERIFY_TOKEN:''}], [{WHATSAPP_APP_SECRET:''}], [{WHATSAPP_PHONE_ID:'../messages'}],
  [{},{role:'editor'}],[{},{target:{enabled:false}}],[{},{target:{consent_at:null}}],[{},{job:{status:'incierto'}}]
]){
 const x=app(vars,options);assert.equal((await x.call(send)).status,409);
 assert.equal(x.requests.length+x.claims.length,0);
}
await Promise.all([a.call({...send,phone:'+15550100222'}),a.call(send)]);
assert.equal(a.requests.length,1);
assert.equal(a.requests[0].url,'https://graph.facebook.com/v25.0/'+sender+'/messages');
assert.deepEqual(JSON.parse(a.requests[0].opts.body),{messaging_product:'whatsapp',type:'template',to:phone.slice(1),
  biz_opaque_callback_data:'mp-chat:'+id,template:{name:'consulta_web',language:{code:'es'}}});
assert.equal(a.job.status,'enviado');assert.equal(a.job.delivered_at,null);
assert.equal((await a.push({status:'read'},{modified:true})).status,403);
await a.push({status:'delivered'},{sender:'888888'});
await a.push({status:'read',id:'wamid.unknown'});
await a.push({status:'read',recipient_id:'15550100222'});
await a.push({status:'sent'});
assert.equal(a.job.delivered_at,null);
assert.equal((await a.push({status:'delivered'})).status,200);
const delivered=a.job.delivered_at;assert.ok(delivered);
await a.push({status:'failed'});await a.push({status:'read'});
assert.equal(a.job.delivered_at,delivered);assert.equal(a.job.status,'enviado');
const challenge=endpoint+'?hub.mode=subscribe&hub.challenge=555&hub.verify_token=';
assert.equal((await a.handler(new Request(challenge+'otro'))).status,403);
assert.equal(await (await a.handler(new Request(challenge+'verify-test'))).text(),'555');
for(const [options,state] of [[{reply:{}},'incierto'],[{code:400,reply:{error:{code:123}}},'fallido'],
    [{code:503,reply:{error:{}}},'incierto'],[{noReply:true},'incierto'],[{},'enviado']]){
 const x=app({WHATSAPP_NOTIFY_MODE:'automatic'},options);
 assert.equal(await x.auto(),state);assert.equal(x.job.status,state);
 if(state==='fallido')assert.equal((await (await x.call(status)).json()).diagnostics.errorCode,123);
 assert.equal(x.claims[0].p_inquiry,inquiryId);assert.equal(x.claims[0].p_notice,null);
 assert.equal(await x.auto(),'skipped');assert.equal(x.requests.length,1);
 if(options.noReply){
   await x.push({status:'read',biz_opaque_callback_data:'mp-chat:'+id});
   assert.ok(x.job.delivered_at);assert.equal(x.job.provider_id,wamid);
 }
}
console.log('PASS avisos de WhatsApp simulados, permisos, envío único y confirmación firmada de entrega.');
