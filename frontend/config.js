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

// Solo datos públicos. Nunca pegar una clave service_role ni una contraseña aquí.
window.MP_CONFIG = {
 url: 'https://cwjzokilpccpaziaoktv.supabase.co',
 anonKey: 'sb_publishable_m5122-JO0Ni_rJK5A3UjRQ_rp_Ix9Kp',
 siteUrl: new URL('.', window.location.href).href.replace(/\\/$/, ''),
 turnstileSiteKey: '',
 allowInitialPreview: true
};
