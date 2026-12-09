(()=> {
 const nav=document.querySelector('#workspace nav');
 if(!nav)return;
 let authorizedAccount=null,pendingAccount=null;
 const candidate=()=>window.MP_can?.('manage_visibility')?MP.session?.user?.id:null;
 const isAdmin=()=>!!authorizedAccount&&authorizedAccount===candidate();
 const control=button('Abrir Calculadora Premium',()=>{
  if(!isAdmin())return;
  const tab=window.open('/estimador/','_blank');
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
