// Controles simples de acceso: permiten escribir normalmente y no alteran la autenticación de Supabase.
(()=>{
 const pass=document.getElementById('password');
 const email=document.getElementById('email');
 const form=document.getElementById('loginForm');
 if(!pass||!email||!form)return;

 pass.readOnly=false;
 pass.disabled=false;
 pass.autocomplete='current-password';
 pass.classList.add('mp-password-manual');
 pass.style.setProperty('color','#fff','important');
 pass.style.setProperty('-webkit-text-fill-color','#fff','important');
 pass.style.setProperty('caret-color','#e8b94e','important');
 pass.style.setProperty('pointer-events','auto','important');
 pass.removeAttribute('data-lpignore');
 pass.removeAttribute('data-1p-ignore');
 email.readOnly=false;
 email.disabled=false;
 email.autocomplete='username';
 email.style.setProperty('color','#fff','important');
 email.style.setProperty('pointer-events','auto','important');

 const wrap=document.createElement('div');
 wrap.className='mp-password-control';
 pass.before(wrap);
 wrap.append(pass);

 const eye=document.createElement('button');
 eye.type='button';
 eye.textContent='◉ Mostrar';
 eye.setAttribute('aria-label','Mostrar contraseña');
 eye.setAttribute('aria-pressed','false');
 eye.addEventListener('click',()=>{
  const visible=pass.type==='password';
  pass.type=visible?'text':'password';
  eye.textContent=visible?'◉ Ocultar':'◉ Mostrar';
  eye.setAttribute('aria-label',visible?'Ocultar contraseña':'Mostrar contraseña');
  eye.setAttribute('aria-pressed',String(visible));
  pass.focus();
 });
 wrap.append(eye);

 // Evita que el navegador conserve una contraseña escrita después de cerrar sesión,
 // pero no bloquea la escritura manual ni el autocompletado normal del usuario.
 window.addEventListener('mp:login-password-captured',()=>{
  pass.value='';
  pass.type='password';
 });
 window.addEventListener('mp:session-locked',()=>{
  pass.value='';
  pass.type='password';
 });

 const logout=document.getElementById('headerLogout');
 if(logout)logout.onclick=()=>MP.logout();
 window.addEventListener('mp:draft-changed',()=>{
  if(logout)logout.hidden=document.getElementById('workspace').hidden;
 });
})();