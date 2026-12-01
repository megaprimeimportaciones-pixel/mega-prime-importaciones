// Protección de acceso: escritura manual o autocompletado expresamente autorizado.
(()=>{
 const pass=document.getElementById('password');
 const email=document.getElementById('email');
 const form=document.getElementById('loginForm');
 if(!pass||!email||!form)return;

 let accepted='',manual=false;
 const wrap=document.createElement('div');
 wrap.className='mp-password-control';
 pass.before(wrap);
 wrap.append(pass);

 const eye=document.createElement('button');
 eye.type='button';
 eye.textContent='◉ Mostrar';
 eye.setAttribute('aria-label','Mostrar contraseña');
 eye.setAttribute('aria-pressed','false');
 eye.addEventListener('click',event=>{
  unlock(event);
  const visible=pass.type==='password';
  pass.type=visible?'text':'password';
  eye.textContent=visible?'◉ Ocultar':'◉ Mostrar';
  eye.setAttribute('aria-label',visible?'Ocultar contraseña':'Mostrar contraseña');
  eye.setAttribute('aria-pressed',String(visible));
  pass.focus();
 });
 wrap.append(eye);

 const preference=document.createElement('label');
 const allow=document.createElement('input');
 allow.type='checkbox';
 allow.id='allowBrowserAutofill';
 preference.append(allow,document.createTextNode(' Usar una contraseña guardada en el navegador solo para esta entrada (opcional)'));
 form.insertBefore(preference,form.lastElementChild);

 function appearance(){
  pass.classList.toggle('mp-password-manual',allow.checked||manual);
 }

 function reset(){
  accepted='';
  manual=false;
  pass.value='';
  pass.defaultValue='';
  pass.removeAttribute('value');
  pass.type='password';
  pass.readOnly=true;
  pass.disabled=false;
  pass.autocomplete='off';
  pass.setAttribute('data-lpignore','true');
  pass.setAttribute('data-1p-ignore','true');
  email.readOnly=false;
  email.disabled=false;
  email.autocomplete='off';
  allow.checked=false;
  appearance();
  eye.textContent='◉ Mostrar';
  eye.setAttribute('aria-label','Mostrar contraseña');
  eye.setAttribute('aria-pressed','false');
 }

 function unlock(event){
  if(!event.isTrusted||allow.checked)return;
  pass.disabled=false;
  pass.readOnly=false;
  pass.classList.add('mp-password-manual');
 }

 pass.addEventListener('focus',unlock);
 pass.addEventListener('pointerdown',unlock);
 pass.addEventListener('keydown',unlock);
 pass.addEventListener('paste',unlock);

 // Reject replacement/autofill events unless the user enabled the explicit browser-password option.
 // Do not rewrite the field during beforeinput: that can reset the caret and cancel normal typing.
 pass.addEventListener('beforeinput',event=>{
  if(allow.checked)return;
  if(!event.isTrusted){
   event.preventDefault();
   return;
  }
  if(event.inputType==='insertReplacementText'){
   event.preventDefault();
   pass.value=accepted;
   appearance();
  }
 });

 pass.addEventListener('input',event=>{
  if(allow.checked){
   manual=pass.value.length>0;
   appearance();
   return;
  }
  if(!event.isTrusted||pass.readOnly||event.inputType==='insertReplacementText'){
   pass.value=accepted;
   appearance();
   return;
  }
  accepted=pass.value;
  manual=accepted.length>0;
  appearance();
 });

 pass.addEventListener('blur',appearance);

 allow.addEventListener('change',()=>{
  if(allow.checked){
   pass.readOnly=false;
   pass.disabled=false;
   pass.autocomplete='current-password';
   pass.removeAttribute('data-lpignore');
   pass.removeAttribute('data-1p-ignore');
   email.autocomplete='username';
   appearance();
  }else{
   reset();
  }
 });

 form.addEventListener('submit',event=>{
  if(!allow.checked&&(!manual||!accepted||pass.value!==accepted)){
   event.preventDefault();
   event.stopImmediatePropagation();
   reset();
   document.getElementById('message').textContent='Escribe manualmente la contraseña o activa la opción de contraseña guardada para esta entrada.';
   return;
  }
 },true);

 // Clear credentials after submission/logout and when restoring a suspended browser page.
 reset();
 window.addEventListener('pageshow',event=>{if(event.persisted)reset()});
 window.addEventListener('mp:session-locked',reset);
 window.addEventListener('mp:login-password-captured',reset);

 const logout=document.getElementById('headerLogout');
 if(logout)logout.onclick=()=>MP.logout();
 window.addEventListener('mp:draft-changed',()=>{
  if(logout)logout.hidden=document.getElementById('workspace').hidden;
 });
})();