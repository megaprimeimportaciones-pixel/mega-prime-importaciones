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

 // Agrupar el campo y el control de visibilidad para que el ojo quede
 // alineado junto a la contraseña en escritorio y móvil.
 const wrap=document.createElement('div');
 wrap.className='mp-password-field';
 pass.parentNode.insertBefore(wrap,pass);
 wrap.append(pass);
 const eye=document.createElement('button');
 eye.type='button';
 eye.className='mp-password-toggle';
 eye.textContent='◉';
 eye.setAttribute('aria-label','Mostrar contraseña');
 eye.setAttribute('aria-pressed','false');
 eye.setAttribute('title','Mostrar contraseña');
 wrap.append(eye);
 eye.addEventListener('click',()=>{
  const visible=pass.type==='password';
  const start=pass.selectionStart,end=pass.selectionEnd;
  pass.type=visible?'text':'password';
  eye.textContent=visible?'◉':'◉';
  eye.setAttribute('aria-label',visible?'Ocultar contraseña':'Mostrar contraseña');
  eye.setAttribute('title',visible?'Ocultar contraseña':'Mostrar contraseña');
  eye.setAttribute('aria-pressed',String(visible));
  pass.focus();
  try{if(start!==null&&end!==null)pass.setSelectionRange(start,end)}catch{}
 });

 const logout=document.getElementById('headerLogout');
 if(logout)logout.onclick=()=>MP.logout();
 window.addEventListener('mp:draft-changed',()=>{
  if(logout)logout.hidden=document.getElementById('workspace').hidden;
 });
})();