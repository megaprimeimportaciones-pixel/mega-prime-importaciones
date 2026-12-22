// PostgreSQL real embebido; esquemas Auth/Storage simulados. No conecta a Supabase.
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
process.on('uncaughtException',e=>{console.error('FAIL PostgreSQL:',e.message);process.exit(1)});
const runtime=process.env.PGLITE_MODULE||'../../_qa_runtime/node_modules/@electric-sql/pglite/dist/index.js';
const {PGlite}=await import(runtime);const db=new PGlite();
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema storage;
create table auth.users(id uuid primary key);
create table auth.sessions(id uuid primary key,user_id uuid references auth.users,created_at timestamptz default now(),updated_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[],versioning_status text);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,owner_id text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql as $$select string_to_array(name,'/')$$;
grant usage on schema public,auth,storage to anon,authenticated,service_role;
grant select,insert,update,delete on storage.objects to anon,authenticated;`);
for(const f of readdirSync(new URL('../migraciones/',import.meta.url)).filter(f=>f.endsWith('.sql')).sort()){try{await db.exec(readFileSync(new URL('../migraciones/'+f,import.meta.url),'utf8'))}catch(error){console.error('Migration failed:',f);throw error}}
const migrations=new URL('../supabase/migrations/',import.meta.url);
function migrationSQL(suffix) {
  const files=readdirSync(migrations).filter(f=>f.endsWith(suffix));
  assert.equal(files.length,1,'Se requiere una sola migración '+suffix);
  return readFileSync(new URL(files[0],migrations),'utf8');
}
for (const suffix of ['_publication_backup_and_30_version_retention.sql','_owner_chat_alert_delivery.sql','_guard_owner_chat_alerts.sql','_owner_mobile_alerts.sql']) {
  await db.exec(migrationSQL(suffix));
}
const owner='10000000-0000-4000-8000-000000000001',editor='10000000-0000-4000-8000-000000000002';
const os='20000000-0000-4000-8000-000000000001',es='20000000-0000-4000-8000-000000000002';
await db.exec(`insert into auth.users values('${owner}'),('${editor}');insert into auth.sessions(id,user_id) values('${os}','${owner}'),('${es}','${editor}');insert into public.members(id,email,role) values('${owner}','owner@example.test','owner'),('${editor}','editor@example.test','editor');`);
await db.exec(`insert into public.mpi_materiales_admin(user_id) values('${owner}'),('${editor}') on conflict do nothing`);
async function as(id,session){await db.exec('reset role');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id||'']);await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify(id?{sub:id,session_id:session}:{})]);await db.exec('set role '+(id?'authenticated':'anon'))}
async function denied(sql,args=[]){let failed=false;try{await db.query(sql,args)}catch{failed=true}assert(failed,'Se esperaba rechazo: '+sql)}
await as(owner,os);assert.equal((await db.query('select public.staff_role() r')).rows[0].r,'owner');
const retentionSQL=migrationSQL('_single_publication_backup.sql');
const snapshot=async()=> (await db.query(`select
  (select count(*)::int from public.content) as live,
  (select revision from public.content where id=1) as active,
  (select count(*)::int from public.versions) as backups,
  (select max(revision) from public.versions) as previous,
  (select count(*)::int from private.content_publication_backups) as duplicates`)).rows[0];
// Reproducir en una base efímera el historial antiguo y la rotación que lo sustituye.
await db.exec('begin');
for(let i=0;i<31;i++){
  await db.query('select public.publish_content($1::jsonb,$2)',[JSON.stringify({title:'Portada '+(i+1)}),i]);
}
await db.exec('reset role');
assert.deepEqual(await snapshot(),{live:1,active:31,backups:30,previous:30,duplicates:30});
const before=(await db.query('select * from public.content')).rows;
const previous=(await db.query('select * from public.versions order by id desc limit 1')).rows;
await db.exec(retentionSQL);
assert.deepEqual((await db.query('select * from public.content')).rows,before);
assert.deepEqual((await db.query('select * from public.versions')).rows,previous);
assert.deepEqual(await snapshot(),{live:1,active:31,backups:1,previous:30,duplicates:0});
for(let i=31;i<66;i++){
  await as(owner,os);
  await db.query('select public.publish_content($1::jsonb,$2)',[JSON.stringify({title:'Portada '+(i+1)}),i]);
  await db.exec('reset role');
  assert.deepEqual(await snapshot(),{live:1,active:i+1,backups:1,previous:i,duplicates:0});
}
await db.exec('rollback; reset role');
await db.exec(retentionSQL);
// Los borradores de dos cuentas y sus archivos solo existen en esta transacción.
// Se usa el SQL de producción con sesiones, objetos y metadatos ficticios.
{
  await db.exec(`begin;
    alter table storage.objects add column if not exists metadata jsonb;
    alter table storage.objects add column if not exists created_at timestamptz default now();
    alter table storage.objects add column if not exists updated_at timestamptz default now();`);
  for(const suffix of ['_panel_draft_tables.sql','_panel_draft_sync.sql','_panel_draft_reusable_slots.sql','_panel_draft_schedule.sql']){
    await db.exec(migrationSQL(suffix));
  }
  const published=await snapshot();
  const query=async(action,payload)=>(await db.query(
    'select public.panel_drafts($1,$2::jsonb) as result',[action,JSON.stringify(payload)]
  )).rows[0].result;
  const write=(...changes)=>query('write',{changes});
  const read=async(known={})=>(await query('read',{known})).rows;
  const entry=(scope,data,base=null,files=[])=>({scope,data,base,files,token:crypto.randomUUID()});
  const rejected=async fn=>{
    // Sin el punto de guardado un rechazo abortaría también las comprobaciones siguientes.
    await db.exec('savepoint negative_case');
    await assert.rejects(fn);
    await db.exec('rollback to savepoint negative_case; release savepoint negative_case');
  };
  const cleanup=async()=>(await db.query('select public.panel_draft_cleanup() as result')).rows[0].result;
  const first=entry('content',{text:'Computadora'}),post=entry('posts',{text:'Estado pendiente'});
  await as(null);
  await rejected(()=>read());
  await rejected(()=>write(first));
  await as(owner,os);
  await rejected(()=>db.query('select * from private.panel_drafts'));
  await rejected(()=>db.query('select * from private.panel_draft_files'));
  await rejected(cleanup);
  assert.equal((await write(first,post)).ok,true);
  assert.equal((await write(first,post)).ok,true,'Reintentar un envío confirmado debe ser seguro.');
  const reuse=await write({...post,data:{text:'Contenido distinto con el mismo token'}});
  assert.deepEqual(reuse.conflicts,['posts']);
  const initialRows=await read();
  assert.equal(initialRows.length,2);
  const initialContent=initialRows.find(row=>row.scope==='content');
  assert.deepEqual(initialContent.data,first.data);
  assert.equal(initialContent.token,first.token);
  assert.ok(Number.isFinite(Date.parse(initialContent.expires)));
  const brief=(await read({content:first.token})).find(row=>row.scope==='content');
  assert.ok(!brief?.data&&!brief?.files,'No retransmitir contenido que ya tiene el dispositivo.');
  const second=entry('content',{text:'Celular'},first.token);
  assert.equal((await write(second)).ok,true);
  const stale=entry('content',{text:'Edición anterior'},first.token);
  const conflict=await write(entry('posts',null,post.token),stale);
  assert.deepEqual(conflict.conflicts,['content']);
  const afterConflict=await read();
  assert.equal(afterConflict.length,2);
  assert.deepEqual(afterConflict.find(row=>row.scope==='content').data,second.data);
  assert.deepEqual(afterConflict.find(row=>row.scope==='posts').data,post.data,
    'Un conflicto tampoco debe borrar las otras secciones del lote.');
  const hash='a'.repeat(64),path=owner+'/'+hash;
  const file={id:'foto-local',name:'prueba.png',type:'image/png',hash,size:512,lastModified:Date.now()};
  const reserve=(size=file.size,digest=hash)=>query('reserve',{scope:'posts',hash:digest,size});
  const attached=entry('posts',post.data,post.token,[file]);
  const upload=(size=file.size)=>db.query(
    `insert into storage.objects(bucket_id,name,owner_id,metadata)
     values('panel-drafts',$1,$2,$3::jsonb)`,
    [path,owner,JSON.stringify({size,mimetype:file.type})]);
  const attachments=async()=>(await db.query(
    "select name from storage.objects where bucket_id='panel-drafts'")).rows;
  await rejected(()=>upload());
  await rejected(()=>reserve(20*1024*1024+1));
  assert.equal((await reserve()).exists,false);
  await rejected(()=>upload(513));
  await rejected(()=>write(attached));
  await upload();
  assert.equal((await reserve()).exists,true,'La segunda selección del mismo archivo debe reutilizar el objeto.');
  assert.equal((await write(attached)).ok,true);
  assert.deepEqual(await attachments(),[{name:path}]);
  await reserve(20*1024*1024,'b'.repeat(64));
  await rejected(()=>reserve(20*1024*1024,'c'.repeat(64)));
  await as(editor,es);
  assert.deepEqual(await read(),[]);
  assert.deepEqual(await attachments(),[]);
  await rejected(()=>upload());
  await rejected(()=>write(entry('posts',post.data,null,[file])));
  const other=entry('content',{text:'Otro usuario'});
  assert.equal((await write(other)).ok,true);
  await rejected(()=>write(entry('materials',{text:'Solo propietario'})));
  await rejected(()=>write(entry('password',{text:'Campo excluido'})));
  await db.exec('reset role');
  await db.query(`update public.members set permissions='{"edit_content":false}' where id=$1`,[editor]);
  await as(editor,es);
  assert.deepEqual(await read(),[],'Revocar un permiso debe ocultar también el borrador existente.');
  await rejected(()=>write(entry('content',{text:'Sin permiso'},other.token)));
  await db.exec('reset role');
  await db.query('update public.members set active=false where id=$1',[editor]);
  await as(editor,es);
  await rejected(()=>read());
  await rejected(()=>write(entry('content',{text:'Acceso revocado'},other.token)));
  await as(owner,os);
  await rejected(()=>write(entry('content',{text:'x'.repeat(2000001)},second.token)));
  await rejected(()=>write(entry('content',{text:'x'.repeat(1400000)},second.token),
    entry('posts',{text:'x'.repeat(1400000)},attached.token)));
  assert.deepEqual((await read()).find(row=>row.scope==='content').data,second.data);
  const cleared=entry('content',null,second.token);
  assert.equal((await write(cleared)).ok,true);
  assert.equal((await read()).find(row=>row.scope==='content').empty,true);
  assert.deepEqual((await write(entry('content',{text:'Copia antigua'},second.token))).conflicts,['content']);
  await db.exec('reset role');
  await db.exec(`update private.panel_draft_files set lease_until=now()-interval '1 hour';
                  set role service_role`);
  assert.deepEqual((await cleanup()).paths,[],'Un adjunto de un borrador activo sigue protegido.');
  await db.exec('reset role');
  await db.query(`update private.panel_drafts set updated_at=now()-interval '31 days'
                  where account=$1 and scope='posts'`,[owner]);
  await db.exec('set role service_role');
  const removed=await cleanup();
  assert.equal(removed.expired,1);
  assert.deepEqual(removed.paths,[path]);
  await as(owner,os);
  assert.deepEqual(await attachments(),[]);
  await rejected(()=>reserve());
  const expired=(await read()).find(row=>row.scope==='posts');
  assert.equal(expired.empty,true);
  assert.notEqual(expired.token,attached.token);
  assert.ok(!expired.data);
  assert.equal((await reserve(20*1024*1024,'c'.repeat(64))).exists,false);
  await db.exec('reset role');
  const slots=await db.query('select count(*)::int as slots, count(*) filter(where available)::int as free from private.panel_draft_files');
  assert.deepEqual(slots.rows[0],{slots:2,free:0},'Reutilizar el espacio de una reserva que nunca recibió su archivo.');
  await db.exec('reset role');
  assert.deepEqual(await snapshot(),published,'El autoguardado no crea publicaciones ni respaldos.');
  await db.exec('rollback; reset role');
  console.log('PASS borradores compartidos entre dispositivos, cuentas aisladas, cuotas, conflictos, adjuntos privados y caducidad.');
}
await as(owner,os);
assert.equal((await db.query('select count(*)::int n from public.module_registry')).rows[0].n,8);
const materialRevisionBeforeOwner=(await db.query('select revision from public.mpi_materiales_config where id=1')).rows[0].revision;await db.query('update public.mpi_materiales_config set config=config where id=1');assert.equal((await db.query('select revision from public.mpi_materiales_config where id=1')).rows[0].revision,materialRevisionBeforeOwner+1,'El propietario puede actualizar la configuración de materiales.');
const config={schema:43,sections:['resenas','catalogo','videos','inicio'].map(key=>({key,visible:true})),categories:[{name:'A',visible:true},{name:'B',visible:false}],products:[{id:1,category:'A',published:true},{id:2,category:'A',published:false},{id:3,category:'B',published:true}],reviews:{items:[]},customBlocks:[{visible:false,title:'oculto'}]};
await db.query('select public.publish_content($1::jsonb,0)',[JSON.stringify(config)]);
const invalidConfig={...config,whatsapp:{number:'593987654321',primaryId:'a',numbers:[{id:'a',number:'+593987654321',enabled:true},{id:'b',number:'+593987654321',enabled:true}]}};
await denied('select public.publish_content($1::jsonb,1)',[JSON.stringify(invalidConfig)]);
await as(null);await denied('select * from members');await denied('select * from content');await denied('select * from inquiries');
assert.equal((await db.query('select count(*)::int n from public.module_registry')).rows[0].n,8);await denied("update public.module_registry set enabled=false where module_key='catalog'");assert.equal((await db.query("select enabled from public.module_registry where module_key='catalog'")).rows[0].enabled,true,'Anon no puede cambiar módulos.');
const projection=(await db.query('select public.public_content() c')).rows[0].c;assert.equal(projection.config.products.length,1);assert.equal(projection.config.categories.length,1);assert.equal(projection.config.customBlocks.length,0);
assert.deepEqual(projection.config.sections,config.sections,'La tienda recibe los apartados en el orden publicado.');
await denied('select public.publish_content($1::jsonb,1)',[JSON.stringify(config)]);
await as(editor,es);assert.equal((await db.query('select public.staff_role() r')).rows[0].r,'editor');await denied("update members set role='owner'");try{await db.query("update public.module_registry set enabled=false where module_key='catalog'")}catch{}assert.equal((await db.query("select enabled from public.module_registry where module_key='catalog'")).rows[0].enabled,true,'Editor no puede cambiar módulos reservados al propietario.');assert.equal((await db.query('select * from versions')).rows.length,0);
const edited={...config,branding:{tagline:'Cambio de prueba'}};
await db.query('select public.publish_content($1::jsonb,1)',[JSON.stringify(edited)]);
await denied('select public.publish_content($1::jsonb,1)',[JSON.stringify(config)]);
assert.equal((await db.query('select * from public.versions')).rows.length,0);
await as(owner,os);
const emergency=(await db.query('select id, revision, config from public.versions')).rows[0];
assert.equal(emergency.revision,1);
assert.deepEqual(emergency.config,config);
await as(editor,es);
await denied("select public.publish_content('{}',2,'restauración',$1)",[emergency.id]);
await db.exec("insert into posts(title,published,expires_at) values('Visible',true,now()+interval '1 hour'),('Vencido',true,now()-interval '1 hour'),('Borrador',false,null)");
await db.exec(`insert into storage.objects(bucket_id,name,owner_id) values('media','${editor}/file.png','${editor}')`);
await db.exec(`insert into storage.objects(bucket_id,name,owner_id) values('product-documents','products/100.pdf','${editor}')`);
await denied(`insert into storage.objects(bucket_id,name,owner_id) values('media','${owner}/file.png','${editor}')`);
await as(null);assert.equal((await db.query('select * from posts')).rows.length,1);assert.equal((await db.query("select count(*)::int n from storage.objects where bucket_id='product-documents'")).rows[0].n,0,'Los documentos técnicos no deben poder listarse por usuarios anónimos.');
await as(owner,os);assert.equal((await db.query("select count(*)::int n from storage.objects where bucket_id='product-documents'")).rows[0].n,1,'El propietario puede consultar las fichas técnicas en el administrador.');await db.query("update storage.objects set name='products/101.pdf' where bucket_id='product-documents' and name='products/100.pdf'");assert.equal((await db.query("select count(*)::int n from storage.objects where bucket_id='product-documents' and name='products/101.pdf'")).rows[0].n,1,'El propietario puede reemplazar la ficha en la misma ruta.');await db.exec(`insert into storage.objects(bucket_id,name,owner_id) values('media','${owner}/file.png','${owner}')`);
await as(editor,es);await db.exec(`delete from storage.objects where owner_id='${owner}'`);assert.equal((await db.query(`select * from storage.objects where owner_id='${owner}'`)).rows.length,1);
await db.exec('reset role');await db.exec(`update members set active=false where id='${editor}'`);await as(editor,es);assert.equal((await db.query('select public.staff_role() r')).rows[0].r,null);await denied('select public.publish_content($1::jsonb,2)',[JSON.stringify(config)]);
await db.exec('reset role');await db.exec(`update members set active=true,revoked_before=now() where id='${editor}'`);await as(editor,es);assert.equal((await db.query('select public.staff_role() r')).rows[0].r,null);
// Un token renovado con la misma sesión antigua no recupera el permiso.
await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:editor,session_id:es,iat:9999999999})]);assert.equal((await db.query('select public.staff_role() r')).rows[0].r,null);
await as(owner,os);await db.exec('reset role');await db.exec(`insert into blocked_sessions values('${os}','${owner}')`);await as(owner,os);assert.equal((await db.query('select public.staff_role() r')).rows[0].r,null);
await db.exec('reset role');await db.exec(`delete from blocked_sessions where id='${os}'`);await as(owner,os);
assert.equal((await db.query("select public.publish_content($1::jsonb,2,'Copia manual') as rev",[JSON.stringify(edited)])).rows[0].rev,2);
await denied('select public.publish_content($1::jsonb,null)',[JSON.stringify(config)]);
await denied('select public.publish_content($1::jsonb,2)',[JSON.stringify(invalidConfig)]);
assert.deepEqual((await db.query('select id, revision, config from public.versions')).rows,[emergency]);
await db.query("select public.publish_content('{}',2,'restaurar',$1)",[emergency.id]);
assert.deepEqual((await db.query('select config, revision from public.content')).rows,[{config,revision:3}]);
assert.deepEqual((await db.query('select config, revision from public.versions')).rows,[{config:edited,revision:2}]);
await denied("select public.publish_content('{}',3,'restaurar',$1)",[emergency.id]);
await db.query("select public.publish_content('{}',3,'deshacer restauración',(select id from public.versions))");
assert.deepEqual((await db.query('select config, revision from public.content')).rows,[{config:edited,revision:4}]);
assert.deepEqual((await db.query('select config, revision from public.versions')).rows,[{config,revision:3}]);
console.log('PASS respaldo único, 30+30 copias antiguas, 35 cambios, permisos, conflictos y restauración reversible.');
const campaign=(await db.query("insert into campaigns(name,template,message,consent_at) values('Prueba','plantilla','Hola',now()) returning id")).rows[0].id;
assert.equal((await db.query('select public.enqueue_campaign($1,$2) n',[campaign,JSON.stringify(['+593987654321','+593987654321'])])).rows[0].n,1);
await db.exec('reset role; set role service_role');const job=(await db.query('select public.claim_message() c')).rows[0].c;assert(job.job.id);
await db.exec('reset role');await db.query("update message_queue set claimed_at=now()-interval '6 minutes' where id=$1",[job.job.id]);await db.exec('set role service_role');assert.equal((await db.query('select public.claim_message() c')).rows[0].c,null);assert.equal((await db.query('select status from message_queue where id=$1',[job.job.id])).rows[0].status,'incierto');
await as(owner,os);await db.query('select public.enqueue_campaign($1,$2)',[campaign,JSON.stringify(['+593987654322'])]);await db.query('update campaigns set cancelled=true where id=$1',[campaign]);await db.exec('reset role; set role service_role');assert.equal((await db.query('select public.claim_message() c')).rows[0].c,null);assert.equal((await db.query("select count(*)::int n from message_queue where status='cancelado'")).rows[0].n,1);
await db.exec('reset role');const challenge='hash-aleatorio-de-prueba';await db.query("insert into recovery_challenges(user_id,token_hash,purpose,email,expires_at) values($1,$2,'verify','alt@example.test',now()+interval '15 minutes')",[owner,challenge]);await db.exec('set role service_role');await db.query('select public.consume_recovery($1)',[challenge]);await denied('select public.consume_recovery($1)',[challenge]);
await as(owner,os);
await db.exec("insert into videos(title,url,published) values('Público','https://example.test/video.mp4',true),('Privado','https://example.test/draft.mp4',false)");
await db.query("insert into notification_targets(user_id,phone,enabled,consent_at) values($1,'+593963796222',true,now())",[owner]);
await db.exec('reset role');const inquiry=(await db.query("insert into inquiries(name,contact,question,consent,transcript) values('QA','test@example.test','Consulta de prueba',true,'[{\"role\":\"user\",\"text\":\"Hola\"}]') returning id")).rows[0].id;
await as(null);assert.equal((await db.query('select * from videos')).rows.length,1);await denied("insert into videos(title,url) values('No','https://example.test/no.mp4')");await denied('select * from inquiry_messages');
await as(owner,os);await db.query('insert into inquiry_messages(inquiry_id,actor,body) values($1,$2,$3)',[inquiry,owner,'Nota interna']);await denied('insert into inquiry_messages(inquiry_id,actor,body) values($1,$2,$3)',[inquiry,editor,'Actor incorrecto']);assert.equal((await db.query('select * from chat_notifications')).rows.length,1);
await db.exec('reset role;set role service_role');const notice=(await db.query('select public.claim_chat_notification() n')).rows[0].n;assert.equal(notice.job.phone,'+593963796222');assert.equal(notice.inquiry.transcript[0].text,'Hola');
// La función auxiliar tiene privilegios de invocador. En producción el rol
// de servicio tiene estos permisos explícitos sobre las tablas de trabajo.
await db.exec('reset role; grant select on public.members, public.notification_targets, public.chat_notifications to service_role; grant update on public.chat_notifications to service_role;');
const alertPhone='+593963796222';
async function createAlert(){
  const q=(await db.query("insert into public.inquiries(name,contact,question,consent) values('QA','test@example.test','Prueba de aviso',true) returning id")).rows[0].id;
  return (await db.query('select id,inquiry_id from public.chat_notifications where inquiry_id=$1',[q])).rows[0];
}
const a1=await createAlert(), a2=await createAlert();
const claimSql='select public.claim_owner_chat_alert($1,$2,$3,$4) as result';
const params=[alertPhone,a1.inquiry_id,null,null];
const claim=async (...values)=>(await db.query(claimSql,values)).rows[0].result;
await as(owner,os);await denied(claimSql,params);
await as(null);await denied(claimSql,params);
await db.exec('reset role; set role service_role');
assert.equal(await claim('+15550100999',a1.inquiry_id,null,null),null);
assert.equal(await claim(alertPhone,null,a1.id,editor),null);
assert.equal(await claim(alertPhone,null,null,null),null);
assert.equal(await claim(alertPhone,a1.inquiry_id,a1.id,owner),null);
assert.equal(await claim(alertPhone,a2.inquiry_id,null,null),a2.id);
assert.equal(await claim(alertPhone,a2.inquiry_id,null,null),null);
await db.exec("reset role; update public.notification_targets set enabled=false; set role service_role");
assert.equal(await claim(...params),null);
await db.exec("reset role; update public.notification_targets set enabled=true; set role service_role");
assert.equal(await claim(alertPhone,null,a1.id,owner),a1.id);
assert.equal(await claim(...params),null);
// El alta y el cierre se prueban en PostgreSQL sin invocar funciones Edge.
await db.exec('reset role');
for (const role of ['anon','authenticated','service_role']) {
  const privilege=await db.query("select has_function_privilege($1, 'public.queue_chat_notifications()', 'execute') as allowed",[role]);
  assert.equal(privilege.rows[0].allowed,false,'El disparador no debe exponerse a '+role);
}
await db.query("insert into public.notification_targets(user_id,phone,enabled,consent_at) values($1,'+15550100001',true,now())",[editor]);
async function openInquiry(kind='chat',status='pendiente'){
  const result=await db.query(`insert into public.inquiries(name,contact,question,consent,kind,status,quote)
    values('QA','qa@example.test','Prueba de bandeja',true,$1,$2,
      case when $1='cotizacion' then '{}'::jsonb end) returning id`,[kind,status]);
  return result.rows[0].id;
}
const notificationsFor=async id=>(await db.query('select * from public.chat_notifications where inquiry_id=$1',[id])).rows;
const setInquiryStatus=async (id,status)=>{
  const changed=await db.query('update public.inquiries set status=$2 where id=$1 returning status',[id,status]);
  assert.deepEqual(changed.rows,[{status}],'La consulta debe conservarse con el estado solicitado.');
};
// PGlite no incluye pg_cron. Capturar y ejecutar la misma orden que se programa en producción.
{
  await db.exec(`reset role; begin;
    alter table storage.objects add column if not exists metadata jsonb;
    create schema if not exists cron;
    create table cron.qa_jobs(name text, schedule text, command text);
    create function cron.schedule(text,text,text) returns bigint language sql as $$
      insert into cron.qa_jobs values ($1,$2,$3) returning 1::bigint;
    $$;`);
  const prior=await openInquiry('chat','resuelta');
  await db.exec(migrationSQL('_inbox_retention_and_owner_usage.sql'));
  const [job]=(await db.query("select * from cron.qa_jobs where name='mpi-inbox-retention-daily'")).rows;
  assert.equal(job.schedule,'15 8 * * *');
  assert.equal((await db.query("select has_function_privilege('anon','public.owner_project_usage()','execute') as allowed")).rows[0].allowed,false);
  const pending=await openInquiry(), working=await openInquiry('cotizacion','en proceso');
  const chat=await openInquiry(), quote=await openInquiry('cotizacion'), recent=await openInquiry('chat','resuelta');
  const reopened=await openInquiry(), closedAgain=await openInquiry('cotizacion');
  await db.query('insert into public.inquiry_messages(inquiry_id,actor,body) values($1,$2,$3)',[chat,owner,'Nota interna']);
  assert.equal((await notificationsFor(chat)).length,1);
  for(const id of [chat,quote,reopened,closedAgain]) await setInquiryStatus(id,'resuelta');
  // Simular cierres históricos únicamente en la base efímera. now() es constante en esta transacción.
  await db.exec(`update public.inquiries set created_at=now()-interval '200 days';
    alter table public.inquiries disable trigger track_inquiry_resolution;`);
  await db.query(`update public.inquiries set resolved_at=now()-interval '90 days' +
    case when id=$1 then interval '1 second' when id=$2 then interval '0 seconds' else interval '-1 day' end
    where id in ($1,$2,$3,$4,$5)`,[recent,chat,quote,reopened,closedAgain]);
  await db.exec('alter table public.inquiries enable trigger track_inquiry_resolution');
  await setInquiryStatus(chat,'resuelta');
  await setInquiryStatus(reopened,'pendiente');
  await setInquiryStatus(closedAgain,'en proceso');
  await setInquiryStatus(closedAgain,'resuelta');
  await db.exec(job.command);
  const state=async id=>(await db.query('select status, resolved_at is not null as closed from public.inquiries where id=$1',[id])).rows;
  for(const id of [chat,quote]) {
    assert.deepEqual(await state(id),[]);
    assert.deepEqual(await notificationsFor(id),[]);
  }
  assert.deepEqual((await db.query('select id from public.inquiry_messages where inquiry_id=$1',[chat])).rows,[]);
  for(const id of [prior,recent,closedAgain]) assert.deepEqual(await state(id),[{status:'resuelta',closed:true}]);
  for(const id of [pending,reopened]) assert.deepEqual(await state(id),[{status:'pendiente',closed:false}]);
  assert.deepEqual(await state(working),[{status:'en proceso',closed:false}]);
  await db.exec('rollback; reset role');
  console.log('PASS limpieza a los 90 días del cierre, reaperturas y conservación de solicitudes abiertas.');
}
await db.query('update public.members set active=false where id=$1',[owner]);
assert.deepEqual(await notificationsFor(await openInquiry()),[],'Un propietario inactivo no recibe avisos.');
await db.query('update public.members set active=true where id=$1',[owner]);
await db.query('update public.notification_targets set enabled=false where user_id=$1',[owner]);
assert.deepEqual(await notificationsFor(await openInquiry('cotizacion')),[],'Un editor habilitado no sustituye al propietario.');
await db.query('update public.notification_targets set enabled=true where user_id=$1',[owner]);
await denied('update public.notification_targets set consent_at=null where user_id=$1',[owner]);
assert.deepEqual(await notificationsFor(await openInquiry('chat','resuelta')),[],'Las altas cerradas no generan avisos.');
const chatId=await openInquiry(),quoteId=await openInquiry('cotizacion','en proceso');
for (const id of [chatId,quoteId]) {
  const notices=await notificationsFor(id);
  assert.deepEqual(notices.map(n=>[n.user_id,n.phone,n.status]),[[owner,alertPhone,'pendiente']]);
}
const [unclaimed]=await notificationsFor(chatId);
await as(owner,os);
await denied("update public.chat_notifications set status='cancelado' where inquiry_id=$1",[chatId]);
await setInquiryStatus(chatId,'en proceso');
assert.deepEqual(await notificationsFor(chatId),[unclaimed]);
await setInquiryStatus(chatId,'resuelta');
assert.deepEqual(await notificationsFor(chatId),[{...unclaimed,status:'cancelado'}]);
assert.equal((await notificationsFor(quoteId))[0].status,'pendiente','Solo se cancela el aviso de la consulta resuelta.');
await setInquiryStatus(chatId,'pendiente');
assert.deepEqual(await notificationsFor(chatId),[{...unclaimed,status:'cancelado'}],'Reabrir no debe reenviar el aviso.');
await setInquiryStatus(quoteId,'resuelta');
assert.equal((await notificationsFor(quoteId))[0].status,'cancelado');
await db.exec('reset role; set role service_role');
assert.equal(await claim(alertPhone,quoteId,null,null),null,'El servicio no puede reservar el aviso cancelado.');
await db.exec('reset role');
// Cada evidencia de envío basta para conservar la fila completa, incluso con un estado pendiente.
for (const [status,claimed,provider,delivered] of [
  ['pendiente',true,null,false],['pendiente',false,'wamid.prueba1',false],['pendiente',false,null,true],
  ['procesando',true,null,false],['incierto',false,null,false],['fallido',false,null,false],
  ['enviado',true,'wamid.prueba2',true],['cancelado',false,null,false]
]) {
  const id=await openInquiry();
  await db.query(`update public.chat_notifications set status=$2,claimed_at=case when $3 then now() end,
    provider_id=$4,delivered_at=case when $5 then now() end where inquiry_id=$1`,[id,status,claimed,provider,delivered]);
  const before=await notificationsFor(id);
  assert.equal(before.length,1);
  await setInquiryStatus(id,'resuelta');
  assert.deepEqual(await notificationsFor(id),before,'El cierre alteró un aviso protegido en estado '+status);
}
await as(owner,os);
await db.query("insert into public.mpi_material_prices(code,price,unit,public_visible) values('MPI00001',10,'unidad',true),('MPI00002',20,'unidad',false)");
assert.equal((await db.query('select count(*)::int n from public.mpi_material_prices')).rows[0].n,2,'El propietario debe ver todos los precios, aunque estén ocultos al público.');
await db.query('update public.mpi_material_price_settings set show_prices=true where id=1');
await as(editor,es);
assert.equal((await db.query('select count(*)::int n from public.mpi_material_prices')).rows[0].n,1,'El editor solo debe ver precios públicos cuando la visibilidad está activa.');
await denied("insert into public.mpi_material_prices(code,price) values('MPI00003',30)");
assert.equal((await db.query("update public.mpi_material_prices set price=99 where code='MPI00001' returning code")).rows.length,0,'El editor no debe modificar precios aunque RLS responda con cero filas.');
assert.equal((await db.query("update public.mpi_material_price_settings set show_prices=false where id=1 returning id")).rows.length,0,'El editor no debe cambiar la visibilidad pública.');
await as(null);
assert.equal((await db.query('select count(*)::int n from public.mpi_material_prices')).rows[0].n,1,'El visitante anónimo solo debe ver precios públicos cuando show_prices está activo.');
assert.equal((await db.query('select count(*)::int n from public.mpi_material_price_settings')).rows[0].n,1,'La configuración de precios solo es pública cuando show_prices está activo.');
await as(owner,os);
await db.query('update public.mpi_material_price_settings set show_prices=false where id=1');
await as(null);
assert.equal((await db.query('select count(*)::int n from public.mpi_material_prices')).rows[0].n,0,'Al ocultar precios, el visitante no debe recibir ningún precio.');
assert.equal((await db.query('select count(*)::int n from public.mpi_material_price_settings')).rows[0].n,0,'Al ocultar precios, la configuración tampoco debe ser pública.');
await as(owner,os);
assert.equal((await db.query('select count(*)::int n from public.mpi_material_prices')).rows[0].n,2,'Ocultar precios no debe borrar los datos privados del propietario.');

// Web Push. Vault, las credenciales y las direcciones solo existen en PostgreSQL local.
await db.exec(`reset role;
  create schema vault;
  create table vault.decrypted_secrets(name text primary key,decrypted_secret text not null);
  create function vault.create_secret(text,text,text) returns void language sql as $$
    insert into vault.decrypted_secrets(name,decrypted_secret) values($2,$1)
  $$;`);
const otherOwner='10000000-0000-4000-8000-000000000003';
await db.query('insert into auth.users(id) values($1)',[otherOwner]);
await db.query("insert into public.members(id,email,role) values($1,'second@example.invalid','owner')",[otherOwner]);
const deviceSQL='select public.mp_mobile_devices($1,$2,$3,$4::jsonb,$5) as result';
const keySQL='select public.mp_mobile_keys($1::jsonb) as result';
const endpoint=i=>'https://push.example.invalid/local/device-'+i;
const deviceKeys={auth:'auth-de-prueba',p256dh:'publica-de-prueba'};
const deviceArgs=(action,id=null,url=null,keys=null,stale=null)=>
  [action,id,url,keys===null?null:JSON.stringify(keys),stale];
const mobile=async(...args)=>(await db.query(deviceSQL,deviceArgs(...args))).rows[0].result;
const mobileKeys=async(candidate=null)=>(await db.query(keySQL,[candidate===null?null:JSON.stringify(candidate)])).rows[0].result;
const service=()=>db.exec('reset role; set role service_role');
for(const [id,session] of [[null,null],[editor,es],[owner,os]]){
  await as(id,session);
  await denied('select * from private.owner_push_devices');
  await denied(keySQL,[null]);
  await denied(deviceSQL,deviceArgs('recipients'));
  await denied(deviceSQL,deviceArgs('subscribe',owner,endpoint(1),deviceKeys));
}
await service();
assert.equal(await mobileKeys(),null);
await assert.rejects(mobileKeys({}),/Credenciales de avisos no válidas/);
const candidate={publicKey:'A'.repeat(87),privateJWK:{d:'B'.repeat(43)}};
assert.deepEqual(await mobileKeys(candidate),candidate);
assert.deepEqual(await mobileKeys({...candidate,publicKey:'C'.repeat(87)}),candidate,'La segunda solicitud conserva la identidad existente.');
assert.deepEqual(await mobileKeys(),candidate);
await assert.rejects(mobile('subscribe',editor,endpoint(1),deviceKeys),/propietario activa/);
await assert.rejects(mobile('invalid',owner),/Acción de avisos no válida/);
const initial={enabled:false,count:0,last4:alertPhone.slice(-4)};
assert.deepEqual(await mobile('status',owner,endpoint(1)),initial);
assert.deepEqual(await mobile('recipients'),[]);
const subscribe=(number,id=owner,keys=deviceKeys)=>mobile('subscribe',id,endpoint(number),keys);
assert.deepEqual(await subscribe(1),{ok:true});
assert.deepEqual(await subscribe(2),{ok:true});
assert.deepEqual(await subscribe(3,otherOwner),{ok:true});
assert.deepEqual(await subscribe(1,otherOwner),{ok:false,reason:'conflict'});
assert.deepEqual(await mobile('status',owner,endpoint(1)),{...initial,enabled:true,count:2});
assert.deepEqual(await mobile('status',otherOwner,endpoint(1)),{enabled:false,count:1,last4:null});
assert.deepEqual(await mobile('test',otherOwner,endpoint(1)),{ok:false,reason:'retry'});
// now() es constante dentro de la transacción para comprobar el límite sin temporizadores.
await db.exec('begin');
const tested=await mobile('test',owner,endpoint(1));
assert.ok(tested.id);
assert.deepEqual(tested,{ok:true,id:tested.id,endpoint:endpoint(1),keys:deviceKeys});
assert.deepEqual(await mobile('test',owner,endpoint(1)),{ok:false,reason:'retry'});
await db.exec('commit');
const recipients=()=>mobile('recipients');
const addresses=async()=>(await recipients()).map(row=>row.endpoint).sort();
assert.deepEqual(await addresses(),[endpoint(1),endpoint(2),endpoint(3)]);
assert.deepEqual(await mobile('unsubscribe',otherOwner,endpoint(1)),{ok:true});
assert.deepEqual(await mobile('unsubscribe',owner,endpoint(2)),{ok:true});
assert.deepEqual(await addresses(),[endpoint(1),endpoint(3)]);
const renewedKeys={...deviceKeys,auth:'renovada-de-prueba'};
assert.deepEqual(await subscribe(1,owner,renewedKeys),{ok:true});
const renewed=(await recipients()).find(row=>row.endpoint===endpoint(1));
assert.notEqual(renewed.id,tested.id);
assert.deepEqual(renewed,{id:renewed.id,endpoint:endpoint(1),keys:renewedKeys});
const expire=id=>mobile('expired',null,null,null,id);
await expire(tested.id);
assert.deepEqual(await addresses(),[endpoint(1),endpoint(3)],'Un error tardío no debe eliminar una suscripción renovada.');
await expire(renewed.id);
assert.deepEqual(await addresses(),[endpoint(3)]);
assert.deepEqual(await mobile('status',owner,endpoint(1)),initial);
for(let n=10;n<18;n++)assert.deepEqual(await subscribe(n),{ok:true});
assert.deepEqual(await subscribe(18),{ok:false,reason:'limit'});
assert.deepEqual(await subscribe(10),{ok:true},'La renovación no consume otra plaza.');
assert.deepEqual(await mobile('disableAll',owner),{ok:true});
assert.deepEqual(await addresses(),[endpoint(3)],'Desactivar todo solo afecta al propietario solicitante.');
await db.exec('reset role');
await db.query('update public.members set active=false where id=$1',[otherOwner]);
await service();
assert.deepEqual(await recipients(),[]);
await assert.rejects(mobile('test',otherOwner,endpoint(3)),/propietario activa/);
await db.exec('reset role');
await db.query('update public.members set active=true,revoked_before=now() where id=$1',[otherOwner]);
await service();
assert.deepEqual(await recipients(),[],'El servidor excluye altas anteriores a la revocación.');
assert.deepEqual(await mobile('status',otherOwner,endpoint(3)),{enabled:false,count:0,last4:null});
await db.exec('reset role');
assert.deepEqual((await db.query('select id from private.owner_push_devices')).rows,[]);
console.log('PASS PostgreSQL local para avisos móviles, credenciales simuladas, permisos, suscripciones, entrega y bajas.');

await db.close();console.log('PASS PostgreSQL: migraciones base y RLS; roles, sesiones, conflictos, copias, estados, contactos, colas, videoteca pública/privada, conversaciones, respuestas con actor validado y cola de avisos WhatsApp.');
