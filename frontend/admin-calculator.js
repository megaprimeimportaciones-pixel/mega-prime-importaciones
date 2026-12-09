(()=>{
 const workspace=document.getElementById('workspace');if(!workspace)return;

 const content=()=>{document.querySelectorAll('#workspace .tab').forEach(t=>t.hidden=t.id!=='contentTab')};

 const settingsTab=document.createElement('section');
 settingsTab.className='tab';settingsTab.id='calculatorSettingsTab';settingsTab.hidden=true;
 workspace.append(settingsTab);
 let settingsFrame;
 window.mpiCalculadoraSesion=async()=>{
  if(!MP_can('manage_visibility')||!MP.session)return null;
  const role=await MP.request('/rest/v1/rpc/staff_role',{method:'POST',body:{}});
  return role==='owner'?MP.session?.access_token||null:null;
 };
 const settingsButton=button('Administrar calculadora de materiales',()=>{
  if(!MP_can('manage_visibility'))return;
  document.querySelectorAll('#workspace .tab').forEach(section=>section.hidden=section!==settingsTab);
  if(!settingsFrame){
   settingsFrame=document.createElement('iframe');
   settingsFrame.title='Administrar calculadora de materiales';
   settingsFrame.src='calculadora-mpi/Calculadora_Mega_Prime_Unificada.html?web&admin&v=6';
   settingsFrame.style.cssText='width:100%;height:85vh';
   settingsTab.append(settingsFrame);
  }
 });
 settingsButton.dataset.permission='manage_visibility';
 settingsButton.dataset.moduleKey='calculators';
 document.querySelector('#workspace nav').append(settingsButton);
 const syncSettings=()=>{
  const allowed=!!MP_can('manage_visibility');
  const moduleEnabled=window.MP_enabledModules?.has('calculators')!==false;
  settingsButton.hidden=!allowed||!moduleEnabled;
  if(!allowed&&settingsFrame){settingsFrame.remove();settingsFrame=null;if(!settingsTab.hidden)content()}
 };
 syncSettings();
 window.addEventListener('mp:permissions',syncSettings);
 window.addEventListener('mpi:admin-modules-updated',syncSettings);
 window.addEventListener('mp:draft-changed',syncSettings);
 window.addEventListener('mp:session-locked',()=>{settingsFrame?.remove();settingsFrame=null;settingsTab.hidden=true});
})();


(()=> {
 const nav=document.querySelector('#workspace nav');
 if(!nav)return;
 let authorizedAccount=null,pendingAccount=null;
 const candidate=()=>window.MP_can?.('manage_visibility')?MP.session?.user?.id:null;
 const isAdmin=()=>!!authorizedAccount&&authorizedAccount===candidate();
 const control=button('Abrir Calculadora Premium',()=>{
  if(!isAdmin())return;
  const tab=window.open('https://preliquidacion.megaprimeimportaciones.com/','_blank');
  if(!tab)say('Permite las ventanas emergentes para abrir la Calculadora Premium.');
 });
 control.hidden=true;
 control.dataset.moduleKey='calculators';
 control.dataset.permission='manage_visibility';
 nav.append(control);
 function stop(){authorizedAccount=pendingAccount=null;control.hidden=true;}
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
  }catch{stop()}
  finally{if(pendingAccount===account)pendingAccount=null}
 }
 window.addEventListener('mp:permissions',sync);
 window.addEventListener('mpi:admin-modules-updated',sync);
 window.addEventListener('mp:draft-changed',sync);
 window.addEventListener('mp:session-locked',stop);
 sync();
})();
