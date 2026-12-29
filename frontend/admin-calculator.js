(()=> {
 const nav=document.querySelector('#workspace nav');
 if(!nav)return;
 let authorizedAccount=null,authorizedRole=null,pending=null,dismissModal=null,paintModal=null;
 const candidate=()=>window.MP_can?.('manage_visibility')?MP.session?.user?.id:null;
 const isAdmin=()=>authorizedRole==='owner'&&authorizedAccount===candidate();
 const enabled=()=>window.MP_enabledModules?.has('calculators')!==false;
 // El iframe vuelve a crearse al cerrar el editor. El panel conserva el
 // borrador de esta cuenta, sin incluir credenciales ni la conexión.
 let materials=null;
 window.MPDrafts?.register('materials',{
  allowed:()=>!!candidate()&&enabled(),
  restore(data){materials={account:candidate(),data}}
 });
 window.mpiBorradorMateriales=child=>{
  const account=authorizedAccount;
  const active=()=>account&&account===authorizedAccount&&isAdmin()&&enabled()&&
   document.querySelector('#mpi-material-admin-modal iframe')?.contentWindow===child;
  if(!window.MPDrafts||!active())return null;
  return {
   data:materials?.account===account?structuredClone(materials.data):null,
   save(data){
    if(!active())return false;
    materials={account,data:structuredClone(data)};
    return window.MPDrafts.save('materials',materials.data);
   },
   clear(){
    if(!active())return false;
    materials=null;
    return window.MPDrafts.clear('materials')!==false;
   }
  };
 };
 // Puente autenticado para el administrador de la calculadora de materiales de la tienda.
 window.mpiCalculadoraSesion=async()=>{
  const account=authorizedAccount;
  if(!isAdmin()||!enabled()||!MP.session?.access_token)throw Error('Solo el propietario puede administrar la calculadora de materiales.');
  await MP.request('/auth/v1/user');
  if(!isAdmin()||!enabled()||account!==authorizedAccount)throw Error('La sesión ya no tiene permiso de propietario.');
  return MP.session.access_token;
 };
 const materialControl=button('Administrar calculadora de materiales',()=>{
  if(!isAdmin()||!enabled())return;
  let modal=document.getElementById('mpi-material-admin-modal');
  if(!modal){
   modal=document.createElement('div');modal.id='mpi-material-admin-modal';
   modal.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(3,10,16,.82);padding:12px;display:flex;align-items:center;justify-content:center';
   const shell=document.createElement('section');shell.style.cssText='display:flex;flex-direction:column;width:min(1500px,98vw);height:min(94dvh,1000px);background:#0d1d27;border:1px solid #d4ae55;border-radius:14px;overflow:hidden;box-shadow:0 20px 70px #0009';
   const bar=document.createElement('header');bar.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;background:#142b38;color:#fff;font-weight:800';
   const title=document.createElement('span');title.textContent='Administración · Calculadora de materiales';
   const close=document.createElement('button');close.type='button';close.textContent='Cerrar';close.style.cssText='padding:8px 16px;border:1px solid #d4ae55;border-radius:8px;background:#e6bf5d;color:#14202a;font-weight:800;cursor:pointer';
   const frame=document.createElement('iframe');frame.title='Administrar calculadora de materiales';frame.src='/calculadora-mpi/Calculadora_Mega_Prime_Unificada.html?web&admin&v=20261229-catalog-sync-2&materials=1&draft=1&premium=20261221-1&medidas=20261221-1&vista=20261222-1';frame.style.cssText='width:100%;height:100%;flex:1;border:0;background:#faf8f2';
   const previousOverflow=document.body.style.overflow;
   const onEscape=event=>{if(event.key==='Escape')dismiss()};
   const dismiss=()=>{document.removeEventListener('keydown',onEscape);modal.remove();document.body.style.overflow=previousOverflow;dismissModal=paintModal=null};
   dismissModal=dismiss;
   const retry=document.createElement('button');retry.type='button';retry.textContent='Reintentar';retry.hidden=true;
   retry.onclick=()=>sync({type:'mp:permissions'});
   // Mantener el iframe montado ante un fallo de red, sin permitir acceso
   // hasta que el servidor vuelva a confirmar el permiso de la misma cuenta.
   paintModal=allowed=>{
    frame.inert=!allowed;
    frame.style.visibility=allowed?'visible':'hidden';
    retry.hidden=allowed;
    title.textContent=allowed?'Administración · Calculadora de materiales':'No se pudo verificar el acceso. Conservamos tu edición en esta ventana.';
   };
   close.onclick=dismiss;bar.append(title,retry,close);shell.append(bar,frame);modal.append(shell);
   modal.addEventListener('click',event=>{if(event.target===modal)dismiss()});
   document.addEventListener('keydown',onEscape);
   document.body.append(modal);document.body.style.overflow='hidden';
  }
 });
 materialControl.hidden=true;
 materialControl.dataset.panelAction='true';
 materialControl.dataset.permission='manage_visibility';
 materialControl.dataset.moduleKey='calculators';
 nav.append(materialControl);
 const control=button('Abrir Calculadora Premium',()=>{
  if(!isAdmin()||!enabled())return;
  const tab=window.open('https://preliquidacion.megaprimeimportaciones.com/','_blank');
  if(!tab)say('Permite las ventanas emergentes para abrir la Calculadora Premium.');
 });
 control.hidden=true;
 control.dataset.panelAction='true';
 control.dataset.moduleKey='calculators';
 control.dataset.permission='manage_visibility';
 nav.append(control);
 function paint(){
  const role=isAdmin()?authorizedRole:null;
  control.hidden=!role||!enabled();
  materialControl.hidden=role!=='owner'||!enabled();
  paintModal?.(role==='owner'&&enabled());
 }
 function stop(){authorizedAccount=authorizedRole=pending=null;materials=null;paint();dismissModal?.()}
 async function sync(event){
  const account=candidate();
  if(!account||!enabled()){stop();return}
  if((authorizedAccount&&authorizedAccount!==account)||(pending&&pending.account!==account))stop();
  // Redibujar el borrador no cambia el rol. El panel vuelve a verificarlo en mp:permissions.
  paint();
  if(pending?.account===account||(authorizedAccount===account&&event?.type!=='mp:permissions'))return;
  const request=pending={account};
  try{
   const role=await MP.request('/rest/v1/rpc/staff_role',{method:'POST',body:{}});
   if(pending!==request)return;
   if(account!==candidate()||!enabled()||role!=='owner'){stop();return}
   authorizedAccount=account;
   authorizedRole=role;
   paint();
  }catch{
   if(pending!==request)return;
   if(account!==candidate()||!enabled()){stop();return}
   authorizedRole=null;
   paint();
  }
  finally{if(pending===request)pending=null}
 }
 window.addEventListener('mp:permissions',sync);
 window.addEventListener('mpi:admin-modules-updated',sync);
 window.addEventListener('mp:draft-changed',sync);
 window.addEventListener('mp:session-locked',stop);
 sync();
})();
