// Prueba sin conexiones, credenciales reales ni archivos de la tienda.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {runInNewContext} from 'node:vm';

const source = stripTypeScriptTypes(readFileSync(
  new URL('../backend/supabase/functions/panel-draft-cleanup/index.ts', import.meta.url), 'utf8'));
const origin = 'https://project.example.invalid', key = 'eyJ.test.only', token = '0'.repeat(64);
const owner = crypto.randomUUID(), paths = Array.from({length:101}, (_, i) =>
  owner + '/' + i.toString(16).padStart(64, '0'));
const rpc = '/rest/v1/rpc/', verify = rpc + 'verify_storage_retention_secret';
const claim = rpc + 'panel_draft_cleanup', storage = '/storage/v1/object/panel-drafts';
const calls = [];
let serve, allowed = true, result = {paths:[],expired:0}, failure;
runInNewContext(source, {
  Deno: {env:{get:k=>({SUPABASE_URL:origin,SUPABASE_SERVICE_ROLE_KEY:key})[k]},serve:fn=>{serve=fn}},
  AbortSignal, Headers, Response,
  fetch: async (url, init) => {
    const body = JSON.parse(init.body);
    const path = url.slice(origin.length);
    calls.push({path, body, method:init.method});
    assert.equal(url, origin + path);
    assert.equal(init.headers.get('authorization'),'Bearer '+key);
    assert.equal(init.headers.get('apikey'),key);
    assert.equal(init.headers.has('x-mpi-retention-token'),false);
    assert.equal(init.redirect,'error');
    assert.ok(init.signal instanceof AbortSignal);
    if (path === verify) return Response.json(allowed);
    if (path === claim) return Response.json(result);
    assert.equal(path,storage);
    if (failure === 'timeout') throw new DOMException('private '+token,'TimeoutError');
    if (failure === 'error') return new Response(owner,{status:500});
    const rows = body.prefixes.map(name=>({name}));
    if (failure === 'partial') rows.splice(1,1,{name:'unrelated'});
    return Response.json(rows);
  }
});
async function invoke(status, secret=token, method='POST') {
  calls.length=0;
  const response=await serve(new Request(origin+'/cleanup',{
    method,headers:{'x-mpi-retention-token':secret},
    ...(method==='POST'?{body:JSON.stringify({bucket:'media',paths:[paths[0]]})}:{})
  }));
  const text=await response.text();
  for (const privateData of [key,token,owner]) assert.ok(!text.includes(privateData));
  assert.equal(response.status,status,text);
  assert.equal(response.headers.get('cache-control'),'no-store');
  return JSON.parse(text);
}
await invoke(405,token,'GET');
assert.equal(calls.length,0);
await invoke(401,'');
assert.equal(calls.length,0);
for (allowed of [false,null,'true',{}]) {
  await invoke(401);
  assert.deepEqual(calls,[{path:verify,method:'POST',body:{p_token:token}}]);
}
allowed=true;
assert.deepEqual(await invoke(200),{ok:true,expired:0,deleted:0,failed:0});
assert.deepEqual(calls[1],{path:claim,body:{},method:'POST'});
assert.equal(calls.length,2);
for (const invalid of ['../media/archivo',paths[0]+'/otra',paths[0].slice(1),null,{},[paths[0]]]) {
  result={paths:[paths[0],invalid],expired:1};
  await invoke(502);
  assert.equal(calls.length,2);
}
result={paths:[...paths,paths[0]],expired:3};
assert.deepEqual(await invoke(200),{ok:true,expired:3,deleted:101,failed:0});
assert.deepEqual(calls.slice(2),[
  {path:storage,method:'DELETE',body:{prefixes:paths.slice(0,100)}},
  {path:storage,method:'DELETE',body:{prefixes:paths.slice(100)}}
]);
result={paths:paths.slice(0,3),expired:2};
for (failure of ['timeout','error','partial']) {
  const deleted=failure==='partial'?2:0;
  assert.deepEqual(await invoke(502),{ok:false,expired:2,deleted,failed:3-deleted});
  assert.equal(calls.length,3);
}
console.log('PASS limpieza de borradores, autorización, aislamiento de rutas, lotes, fallos y privacidad.');
