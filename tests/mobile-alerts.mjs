import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {stripTypeScriptTypes} from 'node:module';

const code = path => stripTypeScriptTypes(readFileSync(new URL('../backend/supabase/functions/'+path,import.meta.url),'utf8'))
  .replace(/^import .*;?\s*$/gm,'').replace(/^export /gm,'');
const script = code('_shared/mobile-push.ts') + '\n' + code('mobile-alerts/index.ts');
const store='https://megaprimeimportaciones.com';
const owner=crypto.randomUUID(), id=crypto.randomUUID();
const endpoint='https://fcm.googleapis.com/fcm/send/'+'device'.repeat(18);
const key=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
const keys={auth:Buffer.alloc(16,7).toString('base64url'),
  p256dh:Buffer.from(await crypto.subtle.exportKey('raw',key.publicKey)).toString('base64url')};
const device={id:crypto.randomUUID(),endpoint,keys};
const calls=[],requests=[],payloads=[];
let identity, handler, devices=[], administrator=true, allow=true, expired=false;
const db={async rpc(name,args={}){
  calls.push([name,structuredClone(args)]);
  if(name==='mp_mobile_keys'){
    identity ??= args.p_candidate;
    return {data:identity};
  }
  assert.equal(name,'mp_mobile_devices');
  if(args.p_action==='recipients')return {data:devices};
  if(args.p_action==='expired')return {data:{ok:true}};
  assert.equal(args.p_owner,owner);
  if(args.p_action==='status')return {data:{enabled:false,last4:'1234',count:0,extra:'hidden'}};
  if(args.p_action==='test')return {data:args.p_endpoint===endpoint?{...device,ok:true}:{ok:false,reason:'retry'}};
  return {data:{ok:true}};
}};
const client={
  auth:{getUser:async token=>token==='session'?{data:{user:{id:owner}}}:{error:true}},
  rpc:async name=>({data:name==='staff_role'?(administrator?'owner':'editor'):allow})
};
const context={
  crypto,atob,btoa,TextDecoder,Response,AbortSignal,
  createClient:(_url,key)=>key==='SUPABASE_SERVICE_ROLE_KEY'?db:client,
  Deno:{serve:fn=>{handler=fn},env:{get:k=>k}},
  buildPushHTTPRequest:async ({subscription,message,privateJWK})=>{
    assert.equal(privateJWK.d,identity.privateJWK.d);
    assert.deepEqual(Object.keys(subscription).sort(),['endpoint','keys']);
    payloads.push(structuredClone(message.payload));
    return {endpoint:subscription.endpoint,headers:{},body:new Uint8Array(16)};
  },
  fetch:async (url,init)=>{
    assert.equal(init.redirect,'error');
    assert.equal(init.method,'POST');
    requests.push(url);
    return new Response(null,{status:expired?410:201});
  }
};
runInNewContext(script,context);
const invoke=(data,token='session',origin=store,method='POST')=>handler(new Request('https://example.invalid/',{
  method,headers:{origin,'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},
  body:JSON.stringify(data)
}));
const status={action:'status'};
assert.equal((await invoke(status,'session',store,'OPTIONS')).status,204);
assert.equal((await invoke(status,'session','https://example.invalid')).status,403);
assert.equal((await invoke(status,'')).status,401);
assert.equal((await invoke(status,'invalid')).status,401);
administrator=false;
assert.equal((await invoke(status)).status,403);
administrator=true; allow=false;
assert.equal((await invoke(status)).status,403);
allow=true;
for(const action of ['recipients','expired','dispatch','send','owner'])
  assert.equal((await invoke({action})).status,400);
assert.equal(calls.length,0);
await context.sendMobile(db,'chat',id);
assert.equal(identity,undefined);
const info=await (await invoke(status)).json();
assert.deepEqual(info,{ok:true,count:0,last4:'1234',enabled:false,publicKey:identity.publicKey});
assert.equal(identity.publicKey.length,87);
assert.equal(identity.privateJWK.d.length,43);
assert.equal((await (await invoke(status)).json()).publicKey,info.publicKey);
const subscribe=subscription=>invoke({action:'subscribe',subscription,user_id:crypto.randomUUID()});
assert.equal((await subscribe({...device,keys:{auth:keys.auth,p256dh:'B'.repeat(87)}})).status,400);
for(const value of ['https://example.invalid/'+endpoint,endpoint+'?unsafe',endpoint+'#url',endpoint.replace('https:','http:'),
  endpoint.replace('googleapis.com','googleapis.com.example.invalid'),endpoint.replace('fcm/send','other'),endpoint+'/more'])
  assert.equal((await subscribe({...device,endpoint:value})).status,400);
assert.equal((await subscribe({...device,private:'discard'})).status,200);
assert.deepEqual(calls.at(-1)[1],{p_owner:owner,p_action:'subscribe',p_endpoint:endpoint,p_keys:keys});
assert.equal(requests.length,0);
assert.equal((await invoke({action:'test',endpoint:endpoint+'1'})).status,429);
assert.deepEqual(await (await invoke({action:'test',endpoint})).json(),{ok:true});
assert.equal(payloads[0].kind,'test');
assert.equal(requests.length,1);
devices=[device];
for(const kind of ['chat','cotizacion']){
  await context.sendMobile(db,kind,id);
  assert.deepEqual(payloads.at(-1),{kind,id});
}
expired=true;
await assert.rejects(context.sendMobile(db,'chat',id));
assert.deepEqual(calls.at(-1),['mp_mobile_devices',{p_action:'expired',p_stale_id:device.id}]);
assert.deepEqual(requests,Array(4).fill(endpoint));
assert.equal((await invoke({action:'unsubscribe',endpoint})).status,200);
assert.equal((await invoke({action:'disableAll'})).status,200);
assert.equal(requests.length,4);
console.log('PASS avisos móviles, identidad, destinos, bajas y permisos con envíos simulados.');
