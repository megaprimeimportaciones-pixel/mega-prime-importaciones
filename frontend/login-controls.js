// Controles simples de acceso. Los campos permanecen editables desde el primer momento.
(()=>{
 const pass=document.getElementById('password');
 const email=document.getElementById('email');
 const form=document.getElementById('loginForm');
 if(!pass||!email||!form)return;

 email.readOnly=false;
 email.disabled=false;
 email.autocomplete='username';
 pass.readOnly=false;
 pass.disabled=false;
 pass.autocomplete='current-password';
 pass.removeAttribute('readonly');
 pass.removeAttribute('data-lpignore');
 pass.removeAttribute('data-1p-ignore');

 const eye=document.createElement('button');
 eye.type='button';
 eye.textContent='◉ Mostrar';
 eye.setAttribute('aria-label','Mostrar contraseña');
 eye.setAttribute('aria-pressed','false');
 pass.after(eye);
 eye.addEventListener('click',()=>{
  const visible=pass.type==='password';
  pass.type=visible?'text':'password';
  eye.textContent=visible?'◉ Ocultar':'◉ Mostrar';
  eye.setAttribute('aria-label',visible?'Ocultar contraseña':'Mostrar contraseña');
  eye.setAttribute('aria-pressed',String(visible));
  pass.focus();
 });

 const logout=document.getElementById('headerLogout');
 if(logout)logout.onclick=()=>MP.logout();
 window.addEventListener('mp:draft-changed',()=>{
  if(logout)logout.hidden=document.getElementById('workspace').hidden;
 });
})();