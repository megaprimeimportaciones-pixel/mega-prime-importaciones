// Adaptación del catálogo existente a la fuente compartida Supabase.
(()=>{
 // Tienda, ficha y cotización usan la misma revisión mientras esté vigente.
 window.MP_publicCatalog=async(force=false)=>{
  try{return await MP.publicContent({force})}
  catch(error){
   if(window.MP_CONFIG?.allowInitialPreview&&['localhost','127.0.0.1'].includes(location.hostname)&&window.MPI_CMS_DEFAULTS)
    return {config:MPI_CMS_DEFAULTS,revision:0};
   throw error;
  }
 };
 const native=window.fetch.bind(window);
 window.fetch=async(input,options)=>{
  if(typeof input==='string'&&/^(\.\/)?api\/site\.php(?:\?|$)/.test(input)){
   const headers={'Content-Type':'application/json'};
   try{return new Response(JSON.stringify(await window.MP_publicCatalog()),{status:200,headers})}
   catch(e){return new Response(JSON.stringify({error:e.message}),{status:503,headers})}
  }
  return native(input,options);
 };
})();
