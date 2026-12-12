(()=> {
 const nav=document.querySelector('#workspace nav');
 if(!nav)return;
 let authorizedAccount=null,pendingAccount=null;
 const candidate=()=>window.MP_can?.('manage_visibility')?MP.session?.user?.id:null;
 const isAdmin=()=>!!authorizedAccount&&authorizedAccount===candidate();
 // Puente autenticado para el administrador de la calculadora de materiales de la tienda.
 window.mpiCalculadoraSesion=async()=>{
  if(!MP_can?.('manage_visibility')||!MP.session?.access_token)throw Error('Solo el propietario puede administrar la calculadora de materiales.');
  await MP.request('/auth/v1/user');
  if(!MP_can('manage_visibility'))throw Error('La sesión ya no tiene permiso de propietario.');
  return MP.session.access_token;
 };
 const materialControl=button('Administrar calculadora de materiales',()=>{
  if(!isAdmin())return;
  let modal=document.getElementById('mpi-material-admin-modal');
  if(!modal){
   modal=document.createElement('div');modal.id='mpi-material-admin-modal';
   modal.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(3,10,16,.82);padding:12px;display:flex;align-items:center;justify-content:center';
   const shell=document.createElement('section');shell.style.cssText='display:flex;flex-direction:column;width:min(1500px,98vw);height:min(94dvh,1000px);background:#0d1d27;border:1px solid #d4ae55;border-radius:14px;overflow:hidden;box-shadow:0 20px 70px #0009';
   const bar=document.createElement('header');bar.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;background:#142b38;color:#fff;font-weight:800';
   const title=document.createElement('span');title.textContent='Administración · Calculadora de materiales';
   const close=document.createElement('button');close.type='button';close.textContent='Cerrar';close.style.cssText='padding:8px 16px;border:1px solid #d4ae55;border-radius:8px;background:#e6bf5d;color:#14202a;font-weight:800;cursor:pointer';
   const frame=document.createElement('iframe');frame.title='Administrar calculadora de materiales';frame.src='/calculadora-mpi/Calculadora_Mega_Prime_Unificada.html?web&admin&v=20261212-precios-descripciones-2';frame.style.cssText='width:100%;height:100%;flex:1;border:0;background:#faf8f2';
   const dismiss=()=>{modal.remove();document.body.style.overflow=''};
   close.onclick=dismiss;bar.append(title,close);shell.append(bar,frame);modal.append(shell);
   modal.addEventListener('click',event=>{if(event.target===modal)dismiss()});
   document.addEventListener('keydown',function onEscape(event){if(event.key==='Escape'&&document.getElementById('mpi-material-admin-modal')){dismiss();document.removeEventListener('keydown',onEscape)}});
   document.body.append(modal);document.body.style.overflow='hidden';
  }
 });
 materialControl.hidden=true;
 materialControl.dataset.permission='manage_visibility';
 materialControl.dataset.moduleKey='calculators';
 nav.append(materialControl);
 const control=button('Abrir Calculadora Premium',()=>{
  if(!isAdmin())return;
  const tab=window.open('/estimador/','_blank');
  if(!tab)say('Permite las ventanas emergentes para abrir la Calculadora Premium.');
 });
 control.hidden=true;
 control.dataset.moduleKey='calculators';
 control.dataset.permission='manage_visibility';
 nav.append(control);
 function stop(){authorizedAccount=pendingAccount=null;control.hidden=true;materialControl.hidden=true;}
 async function sync(){
  const account=candidate();
  if(!account){stop();return}
  if(pendingAccount===account)return;
  if(authorizedAccount&&authorizedAccount!==account)stop();
  pendingAccount=account;
  try{
   const role=await MP.request('/rest/v1/rpc/staff_role',{method:'POST',body:{}});
   if(account!==candidate()||pendingAccount!==account)return;
   authorizedAccount=['owner','editor'].includes(role)?account:null;
   const enabled=window.MP_enabledModules?.has('calculators')!==false;
   control.hidden=!authorizedAccount||!enabled;
   materialControl.hidden=role!=='owner'||!enabled;
  }catch{stop()}
  finally{if(pendingAccount===account)pendingAccount=null}
 }
 window.addEventListener('mp:permissions',sync);
 window.addEventListener('mpi:admin-modules-updated',sync);
 window.addEventListener('mp:draft-changed',sync);
 window.addEventListener('mp:session-locked',stop);
 sync();
})();
