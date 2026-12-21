(()=>{
 const defaults={edit_content:true,upload_media:true,manage_posts:true,manage_videos:true,manage_chatbot:true,manage_inbox:true,use_calculator:false,manage_visibility:false};
 const names={edit_content:'Editar textos, fotos, productos y colores',upload_media:'Subir y retirar archivos propios',manage_posts:'Gestionar estados y comentarios',manage_videos:'Gestionar videos permanentes',manage_chatbot:'Editar preguntas y respuestas del chatbot',manage_inbox:'Revisar mensajes y cotizaciones',use_calculator:'Usar calculadora interna (solo con autorización)',manage_visibility:'Permiso especial: activar u ocultar apartados'};
 window.MP_can=key=>{try{return member?.role==='owner'||(member?.role==='editor'&&key!=='manage_visibility'&&(member.permissions?.[key]??defaults[key])===true)}catch{return false}};
 window.MP_applyPermissions=()=>{if(!$('workspace')||$('workspace').hidden)return;for(const [id,key]of [['postsTab','manage_posts'],['inquiriesTab','manage_inbox'],['calculatorTab','use_calculator']]){const tab=$(id);if(tab&&!MP_can(key))tab.hidden=true}for(const [id,key]of [['postsTab','manage_posts'],['inquiriesTab','manage_inbox'],['contentTab','edit_content']]){const b=document.querySelector('[data-tab="'+id+'"]');if(b)b.hidden=$(id)?.dataset.moduleDisabled==='true'||(!MP_can(key)&&(id!=='contentTab'||!MP_can('manage_visibility')))}document.querySelectorAll('[data-permission]').forEach(e=>e.hidden=!MP_can(e.dataset.permission)||(e.dataset.moduleKey&&window.MP_enabledModules?.has(e.dataset.moduleKey)===false));document.querySelectorAll('#contentTab > details').forEach(e=>{if(!e.dataset.permission)e.hidden=!MP_can('edit_content')});for(const b of document.querySelectorAll('#workspace nav button')){const t=b.textContent;if(t.includes('Calculadora interna'))b.hidden=!MP_can('use_calculator');if(t.includes('Videos permanentes'))b.hidden=!MP_can('manage_videos');if(t.includes('Editar chatbot'))b.hidden=!MP_can('manage_chatbot');if(t.includes('Comentarios de estados'))b.hidden=!MP_can('manage_posts')}};
 window.addEventListener('mp:draft-changed',MP_applyPermissions);window.addEventListener('mp:permissions',MP_applyPermissions);
 if(!document.getElementById('usersTab'))return;
 const make=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
 function eyeFor(host,input){const b=make('button','Mostrar contraseña');b.type='button';b.onclick=()=>{input.type=input.type==='password'?'text':'password';b.textContent=input.type==='password'?'Mostrar contraseña':'Ocultar contraseña'};host.append(b)}
 function permissionFields(host,values){const result={...defaults,...values,manage_visibility:false};for(const [key,label]of Object.entries(names)){if(key==='manage_visibility')continue;const row=make('label'),input=make('input');input.type='checkbox';input.checked=result[key];input.onchange=()=>result[key]=input.checked;row.append(input,document.createTextNode(' '+label));host.append(row)}return result}
 const identity=make('section');identity.id='currentEditor';identity.setAttribute('aria-label','Cuenta que está editando');identity.hidden=true;$('workspace').prepend(identity);
 const updateIdentity=()=>{if(!MP.session||$('workspace').hidden){identity.hidden=true;return}try{if(!member){identity.hidden=true;return}identity.replaceChildren(make('strong','Estás editando como: '+(member.display_name||member.email)),make('p',member.email+' · '+(member.role==='owner'?'Administrador principal':'Usuario editor')));identity.hidden=false}catch{identity.hidden=true}};
 window.addEventListener('mp:draft-changed',updateIdentity);window.addEventListener('mp:permissions',updateIdentity);window.addEventListener('mp:session-locked',()=>identity.hidden=true);updateIdentity();
 const create=make('section');create.append(make('h2','Añadir integrante'));const name=$('inviteName'),email=$('inviteEmail');for(const [text,input]of [['Nombre del integrante',name],['Correo de acceso',email]]){const l=make('label',text);l.append(input);create.append(l)}$('invite').hidden=true;
 const mode=make('select');for(const [v,t]of [['create','Asignar contraseña']]){const o=make('option',t);o.value=v;mode.append(o)}create.append(mode,make('p','La contraseña asignada permanece vigente hasta que el administrador la cambie. El integrante no administra cuentas ni contraseñas desde el panel.'));const passwordBox=make('div');passwordBox.hidden=false;const pass=make('input'),repeat=make('input');for(const [label,input]of [['Asignar contraseña (mínimo 16 caracteres)',pass],['Repetir contraseña',repeat]]){input.type='password';input.autocomplete='new-password';const l=make('label',label);l.append(input);eyeFor(l,input);passwordBox.append(l)}mode.onchange=()=>passwordBox.hidden=mode.value!=='create';create.append(passwordBox);const caps=make('details');caps.append(make('summary','Permisos del integrante'));const selected=permissionFields(caps,{});create.append(caps);const result=make('p');result.setAttribute('role','status');const save=make('button','Añadir integrante');save.type='button';save.onclick=async()=>{save.disabled=true;try{if(mode.value==='create'&&(pass.value.length<16||pass.value!==repeat.value))throw Error('Usa al menos 16 caracteres y repite la misma contraseña');const body={action:mode.value,email:email.value.trim(),display_name:name.value,permissions:selected,...(mode.value==='create'?{password:pass.value,password_confirmation:repeat.value}:{})};pass.value=repeat.value='';await MP.manage(body);result.textContent=mode.value==='create'?'Integrante creado. Ya puede ingresar con sus credenciales.':'Invitación enviada. El integrante establecerá su contraseña.';await MP_renderUsers()}catch(e){result.textContent=/failed to fetch|networkerror|load failed/i.test(e.message)?'No se pudo conectar al servicio de usuarios de Supabase. La cuenta no se creó. Revisa el despliegue de manage-users.':e.message}finally{save.disabled=false}};create.append(save,result);$('usersTab').prepend(create);
 const userSummary=make('p'),refreshUsers=make('button','Actualizar lista de usuarios');
 refreshUsers.type='button';
 $('users').before(make('h2','Usuarios con acceso a la plataforma'),userSummary,refreshUsers);
 let usersRequest=0,edits=0;
 const pending=new Set();
 const edited=event=>{
  const part=event.target.closest('details');
  if(part){pending.add(part);edits++}
 };
 $('users').addEventListener('input',edited);
 $('users').addEventListener('change',edited);
 refreshUsers.onclick=run(async()=>{
  if(pending.size&&!confirm('¿Descartar los cambios pendientes de la lista y actualizar los usuarios?'))return;
  await MP_renderUsers(true);
 });
 function clearUsers(){
  usersRequest++;pending.clear();userSummary.textContent='';
  $('users').replaceChildren();$('sessions').replaceChildren();
  pass.value=repeat.value=name.value=email.value='';
 }
 window.addEventListener('mp:session-locked',clearUsers);
 window.addEventListener('mp:permissions',()=>{
  const owner=member?.role==='owner';
  for(const id of ['modulesTab','usersTab','contactsTab']){
   const section=$(id);
   const nav=document.querySelector('[data-tab="'+id+'"]');
   if(nav)nav.hidden=!owner||section?.dataset.moduleDisabled==='true';
   if(section&&!owner)section.hidden=true;
  }
  $('changePassword').hidden=!owner;
  if(!owner)clearUsers();
  if(!MP_can('manage_posts')&&$('storyCommentsTab'))$('storyCommentsTab').hidden=true;
 });
 window.MP_renderUsers=async(force=false)=>{
  const account=MP.session?.user?.id;
  if(!account||member?.role!=='owner'||(pending.size&&!force))return;
  const version=edits,request=++usersRequest;
  const rows=await MP.table('members','?order=created_at');
  if(request!==usersRequest||account!==MP.session?.user?.id||member?.role!=='owner'||version!==edits)return;
  pending.clear();
  userSummary.textContent=rows.filter(u=>u.active).length+' usuarios activos · '+rows.filter(u=>u.active&&u.role==='editor').length+' editores activos · '+rows.filter(u=>!u.active).length+' suspendidos. Activo significa acceso habilitado; no necesariamente conectado ahora.';$('users').replaceChildren();if(!rows.length)$('users').append(make('p','No hay integrantes registrados.'));for(const u of rows){const card=make('article');card.append(make('h3',(u.display_name||u.email)),make('p',u.email+' · '+(u.role==='owner'?'Administrador principal':'Usuario editor')+' · '+(u.active?'Acceso activo':'Suspendido')+(u.id===MP.session?.user?.id?' · Tu sesión actual':'')));$('users').append(card);if(u.role==='owner')continue;const act=async(action,extra={},part)=>{
   const version=edits;
   await MP.manage({action,id:u.id,...extra});
   if(account!==MP.session?.user?.id||member?.role!=='owner')return;
   if(part&&edits===version)pending.delete(part);
   if(action==='delete'){
    for(const node of pending)if(card.contains(node))pending.delete(node);
    card.remove();
   }
   say('Cuenta actualizada.');
   await MP_renderUsers();
  };card.append(button('Corregir nombre',async()=>{const v=prompt('Nombre',u.display_name||'');if(v!==null)await act('update',{display_name:v})}),button('Corregir correo',async()=>{const v=prompt('Correo nuevo',u.email);if(v)await act('update',{email:v.trim()})}),button(u.active?'Suspender acceso':'Activar acceso',()=>act('update',{active:!u.active})),button('Revocar sesiones',()=>act('revoke')));
  const cp=make('details');cp.append(make('summary','Corregir contraseña del integrante'));const p=make('input'),q=make('input');for(const [label,input]of [['Nueva contraseña',p],['Repetir nueva contraseña',q]]){input.type='password';input.autocomplete='new-password';const l=make('label',label);l.append(input);eyeFor(l,input);cp.append(l)}cp.append(button('Guardar contraseña y revocar accesos anteriores',async()=>{if(p.value.length<16||p.value!==q.value)throw Error('Las contraseñas deben coincidir y tener al menos 16 caracteres');const password=p.value;p.value=q.value='';await act('set-password',{password,password_confirmation:password},cp)}));card.append(cp);
  const perms=make('details');perms.append(make('summary','Modificar permisos'));const values=permissionFields(perms,u.permissions||{});perms.append(button('Guardar permisos',()=>act('update',{permissions:{...values}},perms)));card.append(perms,button('Eliminar usuario',async()=>{if(confirm('¿Eliminar definitivamente a '+u.email+'?'))await act('delete')}));
 }};
})();
