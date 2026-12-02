(()=>{
 window.MP_matchFaq=(faq,query)=>{const normalize=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();const q=normalize(query);if(!q)return null;const exact=faq.find(f=>normalize(f.question)===q);if(exact)return exact;const stop=new Set(['como','para','con','que','las','los','una','unos','del','por','hay','son','quiero']);const words=q.split(' ').filter(w=>w.length>2&&!stop.has(w));let best=null,score=0;for(const f of faq){const text=normalize(f.question),n=words.filter(w=>text.includes(w)).length;if(n>score){score=n;best=f}}return best};
 const el=(tag,text,cls)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x};
 const safeURL=s=>{try{if(location.protocol==='file:'&&/^(?:\.\/)?uploads\/(?:media|products)\/[a-z0-9._-]+$/i.test(s))return new URL(s,location.href).href;const u=new URL(s,location.href);return ['https:','http:'].includes(u.protocol)&&(!s.startsWith('http:')||u.origin===location.origin)?u.href:''}catch{return ''}};
 function image(src){const i=el('img',undefined,'mp-photo');i.src=safeURL(src);i.alt='';i.loading='lazy';return i}
 function section(host,title,id){const s=el('section',undefined,'mp-section');s.id=id;s.append(el('h2',title));host.append(s);return s}
 let lastRev=-1,materialDialog;
 function materialPhoto(content){
  const photo=image(content.image);
  const trigger=el('button',undefined,'mp-material-image');
  trigger.type='button';
  trigger.setAttribute('aria-label','Ver información de '+content.title);
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.append(photo,el('span','Ver detalles','mp-material-image-label'));
  trigger.onclick=()=>{
   if(!materialDialog){
    materialDialog=el('dialog',undefined,'mp-material-dialog');
    document.body.append(materialDialog);
   }
   materialDialog.setAttribute('aria-label',content.title);
   const close=el('button','Cerrar','mp-material-close');
   close.type='button';close.onclick=()=>materialDialog.close();
   const full=image(content.image);full.alt=content.title;full.loading='eager';
   materialDialog.replaceChildren(close,el('h2',content.title),full,el('p',content.technicalText||content.body));
   const href=safeURL(content.technicalUrl);
   if(href){
    const link=el('a','Abrir ficha técnica ↗','btn');
    link.href=href;link.target='_blank';link.rel='noopener noreferrer';
    materialDialog.append(link);
   }
   materialDialog.showModal();
  };
  return trigger;
 }
 function render(c){c={...window.MPI_CMS_DEFAULTS,...c};
 for(const [selector,url]of [['#mpiHeaderWordmark',c.branding?.logoWordmark],['.mpi-footer-wordmark',c.branding?.footerLogoWordmark||c.branding?.logoWordmark]]){const img=document.querySelector(selector);if(!img)continue;img.alt=c.branding?.name||'Mega Prime Importaciones';let text=img.parentElement.querySelector('.mp-official-name');if(!url){img.style.display='none';if(!text){text=el('span',undefined,'mp-official-name');img.after(text)}text.replaceChildren();for(const part of (c.branding?.name||'Mega Prime Importaciones').split(/(\bPrime\b)/i)){const word=el('span',part);word.style.color=/^Prime$/i.test(part)?'#e8b94e':'#f6f6f2';text.append(word)}text.style.cssText='font-size:clamp(16px,2vw,25px);font-weight:800;letter-spacing:.2px;text-transform:none;color:inherit;white-space:normal;line-height:1.15'}else text?.remove()}
 document.querySelector('#experiencia #contacto')?.remove();
 let host=document.getElementById('mp-integrations');if(!host){host=el('div');host.id='mp-integrations';const footer=document.querySelector('footer');footer?footer.before(host):document.body.append(host)}host.replaceChildren();
 if(c.company?.visible){const a=c.company,s=section(host,a.title,'empresa'),grid=el('div',undefined,'mp-split'),left=el('div');left.append(el('span',a.eyebrow,'mp-eyebrow'),el('p',a.body));const link=el('a',a.button,'btn');link.href=safeURL(a.url)||'#catalogo';left.append(link);grid.append(left,materialPhoto(a));s.append(grid)}
 if(c.indicators?.visible){const a=c.indicators,s=section(host,a.title,'indicadores'),grid=el('div',undefined,'mp-cards');for(const v of a.items||[]){const card=el('article',undefined,'mp-card'),p=el('progress');p.max=Number(v.max)||100;p.value=Number(v.value)||0;p.setAttribute('aria-label',v.label);card.append(el('strong',v.value+(v.suffix||'')),el('p',v.label),p);grid.append(card)}s.append(grid,el('p',a.note))}
 if(c.supplier?.visible){const a=c.supplier,s=section(host,a.title,'proveedor'),grid=el('div',undefined,'mp-split'),text=el('div');text.append(el('p',a.body));const b=el('a',a.button,'btn');b.dataset.mpWhatsapp='1';b.dataset.mpWhatsappPurpose='advisory';text.append(b);grid.append(materialPhoto(a),text);s.append(grid)}
 // Un solo bloque: respaldo técnico a la izquierda y proyecto/empresa a la derecha.
 const company=host.querySelector('#empresa'),supplier=host.querySelector('#proveedor');if(company||supplier){const combined=el('div',undefined,'mp-materials-unified');combined.id='materiales-y-respaldo';(company||supplier).before(combined);if(supplier)combined.append(supplier);if(company)combined.append(company)}
 if(c.technicalBenefits?.visible){const a=c.technicalBenefits,s=section(host,a.title,'informacion-tecnica'),grid=el('div',undefined,'mp-cards');for(const v of a.items||[]){const card=el('article',undefined,'mp-card');card.append(el('strong',v.icon),el('h3',v.title),el('p',v.body));grid.append(card)}s.append(grid);const max=Math.max(1,...(a.dimensions||[]).map(d=>Number(d.value)||0));for(const d of a.dimensions||[]){const row=el('div',undefined,'mp-dimension'),meter=el('meter');meter.max=max;meter.value=Number(d.value)||0;meter.setAttribute('aria-label',d.label);row.append(el('span',d.label),meter,el('span',d.value+' '+d.unit));s.append(row)}s.append(el('p',a.note))}

 const contactList=window.MP_CONTACTS?.list(c).filter(r=>r.enabled)||[];
 if(c.contactSection?.visible!==false&&(contactList.length||c.footer?.email)){const s=section(host,c.contactSection?.title||'Hablemos de tu proyecto','contacto'),grid=el('div',undefined,'mp-cards');for(const r of contactList){const a=el('a',r.label+' · '+r.number,'mp-card');a.href='https://wa.me/'+r.number.replace(/\D/g,'')+'?text='+encodeURIComponent(c.whatsapp?.welcome||'Hola');a.dataset.mpContactId=r.id;a.target='_blank';a.rel='noopener noreferrer';grid.append(a)}s.append(grid);if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.footer?.email||'')){const email=el('a',c.footer.email);email.href='mailto:'+c.footer.email;s.append(email)}}
 if(c.updates?.visible!==false){
  const updates=section(host,c.updates?.title||'Novedades y estados','novedades');
  updates.hidden=true;
  window.MP_refreshStories?.();
 }
 whatsapp(c);chat(c.chatbot);
 }
 function whatsapp(c){const w=c.whatsapp||{},rows=Array.isArray(w.numbers)?w.numbers:[],main=String(w.number||'').replace(/\D/g,'');for(const a of document.querySelectorAll('a[href*="wa.me"],a[href*="api.whatsapp.com"],[data-mp-whatsapp]')){if(a.dataset.mpContactId||a.id==='quoteWhatsAppLink')continue;const purpose=a.dataset.mpWhatsappPurpose||'general',route=window.MP_CONTACTS?.route(c,purpose),raw=route?.number||main,n=String(raw).replace(/\D/g,'');if(/^[1-9]\d{7,14}$/.test(n)){a.href='https://wa.me/'+n+'?text='+encodeURIComponent(w.welcome||'Hola, quisiera información.');a.target='_blank';a.rel='noopener noreferrer';a.hidden=false}else{a.removeAttribute('href');a.hidden=true}}}
 function chat(a){
  document.getElementById('mp-chat-toggle')?.remove();
  document.getElementById('mp-chat')?.remove();
  if(!a?.visible)return;

  const b=el('button',a.name+' · ¿Te ayudamos?','mp-chat-toggle '+(['bounce','pulse'].includes(a.animation)?a.animation:''));
  b.id='mp-chat-toggle';
  if(/^#[0-9a-f]{6}$/i.test(a.color))b.style.setProperty('--mp-chat-color',a.color);
  if(a.image){const i=image(a.image);b.prepend(i)}

  const box=el('aside',undefined,'mp-chat');
  box.id='mp-chat';
  box.hidden=true;
  box.setAttribute('aria-label','Asistente de preguntas frecuentes');

  const header=el('div',undefined,'mp-chat-header');
  header.append(el('h3',a.name),el('small','Asistente de preguntas frecuentes'));
  const close=el('button','×','mp-chat-close');
  close.type='button';
  close.setAttribute('aria-label','Cerrar asistente Prime');
  close.setAttribute('title','Cerrar');
  header.append(close);

  const layout=el('div',undefined,'mp-chat-layout');
  const faqPanel=el('section',undefined,'mp-chat-faq');
  faqPanel.append(el('p',a.greeting));

  const questions=el('div',undefined,'mp-chat-quick-questions');
  const response=el('p');
  response.id='mp-chat-answer';
  for(const f of a.faq||[]){
    const q=el('button',f.question);
    q.type='button';
    q.onclick=()=>response.textContent=f.answer;
    questions.append(q);
  }

  const ask=el('input');
  ask.placeholder='Escribe una pregunta';
  ask.setAttribute('aria-label','Tu pregunta');
  const search=el('button','Consultar');
  search.type='button';
  ask.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search.click()}};
  search.onclick=()=>{
    const found=MP_matchFaq(a.faq||[],ask.value);
    response.textContent=found?.answer??a.fallback;
  };
  const searchRow=el('div',undefined,'mp-chat-search');
  searchRow.append(ask,search);
  faqPanel.append(questions,response,searchRow);

  const form=el('form',undefined,'mp-chat-contact-form');
  form.append(el('h4','Enviar una consulta al equipo'));
  for(const [name,placeholder]of [['name','Tu nombre'],['contact','Correo o teléfono'],['question','Consulta para el equipo']]){
    const input=el(name==='question'?'textarea':'input');
    input.name=name;
    input.placeholder=placeholder;
    input.required=true;
    input.maxLength=name==='question'?2000:190;
    input.setAttribute('aria-label',placeholder);
    form.append(input);
  }

  const label=el('label'),consent=el('input');
  consent.type='checkbox';
  consent.name='consent';
  consent.required=true;
  label.append(consent,document.createTextNode(' Autorizo al equipo a contactarme por esta consulta.'));
  form.append(label);

  const captcha=el('div',undefined,'mp-chat-captcha');
  form.append(captcha);
  const submit=el('button','Enviar al equipo');
  submit.type='submit';
  form.append(submit);
  const status=el('p');
  status.className='mp-chat-form-status';
  status.setAttribute('role','status');
  status.setAttribute('aria-live','polite');
  form.append(status);

  let widget;
  if(window.MP_CONFIG.turnstileSiteKey){
    const load=()=>{widget=window.turnstile.render(captcha,{sitekey:MP_CONFIG.turnstileSiteKey})};
    if(window.turnstile)load();
    else{
      const script=el('script');
      script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.onload=load;
      document.head.append(script);
    }
  }

  form.onsubmit=async e=>{
    e.preventDefault();
    try{
      const token=window.turnstile?.getResponse(widget);
      if(!token)throw Error('La consulta requiere la verificación antispam configurada por el administrador.');
      submit.disabled=true;
      await MP.request('/functions/v1/inquiry',{
        method:'POST',
        body:{
          ...Object.fromEntries(new FormData(form)),
          consent:consent.checked,
          token,
          transcript:(window.MP_CHAT_LOG||[]).slice(-40)
        },
        auth:false
      });
      form.reset();
      status.textContent='Consulta registrada. El equipo revisará tu mensaje.';
      window.turnstile.reset(widget);
    }catch(e){
      status.textContent=e.message;
    }finally{
      submit.disabled=false;
    }
  };

  layout.append(faqPanel,form);
  box.append(header,layout);
  const setChatOpen=open=>{
    box.hidden=!open;
    if(open){box.removeAttribute('hidden');box.style.removeProperty('display')}
    else{box.setAttribute('hidden','');box.style.setProperty('display','none','important')}
    b.setAttribute('aria-expanded',String(!!open));
    document.getElementById('mp-assistant-dock')?.classList.toggle('mp-conversation-open',!!open);
  };
  b.onclick=()=>setChatOpen(box.hidden);
  close.addEventListener('click',event=>{
    event.preventDefault();
    event.stopPropagation();
    setChatOpen(false);
    b.focus({preventScroll:true});
  });
  box.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();setChatOpen(false);b.focus({preventScroll:true})}});
  b.setAttribute('aria-expanded','false');
  document.body.append(b,box);
}
 window.addEventListener('mpi:cms-updated',()=>{if(window.MPI_CMS_ACTIVE)render(MPI_CMS_ACTIVE)});
 window.addEventListener('DOMContentLoaded',()=>{if(location.protocol==='file:')window.MPI_APPLY_CMS?.(MPI_CMS_DEFAULTS);render(window.MPI_CMS_ACTIVE||MPI_CMS_DEFAULTS);setInterval(async()=>{try{const data=await MP.request('/rest/v1/rpc/public_content',{method:'POST',body:{},auth:false});if(data&&data.revision!==lastRev){lastRev=data.revision;window.MPI_APPLY_CMS?.(data.config)}}catch{}window.MP_refreshStories?.()},45000)});
})();
