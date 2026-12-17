// Dominio canónico único: evita sesiones separadas entre www y raíz.
(function(){
 const canonicalHost='megaprimeimportaciones.com';
 if(typeof window==='undefined'||typeof window.location?.hostname!=='string')return;
 const host=window.location.hostname.toLowerCase();
 if(host==='megaprimeimportaciones-pixel.github.io'){
  const prefix='/mega-prime-importaciones';
  const oldPath=window.location.pathname;
  const suffix=(oldPath===prefix||oldPath.startsWith(prefix+'/'))?(oldPath.slice(prefix.length)||'/'):'/';
  window.location.replace('https://'+canonicalHost+suffix+window.location.search+window.location.hash);
  return;
 }
 if(host==='www.'+canonicalHost){
  window.location.replace('https://'+canonicalHost+window.location.pathname+window.location.search+window.location.hash);
 }
})();

// Utilidades globales de presentación. Se cargan antes de renderizar cualquier módulo público o administrativo.
// Escapa texto para insertarlo de forma segura en HTML y atributos. La entrada nunca se interpreta como HTML.
window.escapeText = window.escapeText || function escapeText(value) {
 const text = String(value ?? '');
 return text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');
};

// Devuelve el teléfono activo asignado a un departamento. Mantiene compatibilidad
// con la configuración anterior que solo tenía whatsapp.number.
window.MP_getDepartmentPhone = window.MP_getDepartmentPhone || function(config, purpose = 'general') {
 const whatsapp = config?.whatsapp || {};
 const rows = Array.isArray(whatsapp.numbers) ? whatsapp.numbers : [];
 const routeKeys = {
  quote: 'quoteId',
  advisory: 'advisoryId',
  sales: 'salesId',
  distributors: 'distributorsId',
  general: 'generalId'
 };
 const routeId = whatsapp.routes?.[routeKeys[purpose] || routeKeys.general];
 const primaryId = whatsapp.primaryId;
 const selected = rows.find(row => row?.id === routeId && row.enabled !== false && String(row.number || '').trim())
  || rows.find(row => row?.id === primaryId && row.enabled !== false && String(row.number || '').trim())
  || rows.find(row => row?.enabled !== false && String(row.number || '').trim());
 const raw = selected?.number || whatsapp.number || '';
 const number = String(raw).replace(/\D/g, '');
 return /^[1-9]\d{7,14}$/.test(number) ? number : '';
};

// Solo datos públicos. Nunca pegar una clave service_role ni una contraseña aquí.
// Turnstile público para el formulario de recuperación.
window.MP_CONFIG = {
 url: 'https://cwjzokilpccpaziaoktv.supabase.co',
 anonKey: 'sb_publishable_m5122-JO0Ni_rJK5A3UjRQ_rp_Ix9Kp',
 siteUrl: new URL('.', window.location.href).href.replace(/\/$/, ''),
 turnstileSiteKey: '0x4AAAAAAGhaFj1uko1Ip9rc',
 allowInitialPreview: true
};
