'use strict';
(()=>{
 const links=Array.from(document.querySelectorAll('a[data-mp-quote]'),link=>{
  const fallback=link.href;
  return {link,fallback,message:new URL(fallback).searchParams.get('text')||''};
 });
 if(!links.length||!window.MP?.publicContent)return;
 let revision=-1;
 async function refresh(force=false){
  try{
   const data=await MP.publicContent({force});
   if(!data?.config||data.revision<=revision)return;
   const phone=MP_getDepartmentPhone(data.config,'quote');
   for(const {link,fallback,message} of links){
    link.href=phone?'https://wa.me/'+phone+'?text='+encodeURIComponent(message):fallback;
   }
   revision=data.revision;
  }catch{
   // Sin conexión se conserva el último enlace disponible o el acceso al catálogo.
  }
 }
 refresh();
 window.addEventListener('storage',event=>{if(event.key==='mp_catalog_published')refresh(true)});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
 window.addEventListener('pageshow',event=>{if(event.persisted)refresh(true)});
})();
