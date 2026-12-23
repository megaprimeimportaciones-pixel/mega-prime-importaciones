import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const panel=read('frontend/panel.html');
const admin=read('frontend/business-identity-admin.js');
const publicJs=read('frontend/business-identity-public.js');
const home=read('frontend/index.html');
const cms=read('frontend/cms_shared.js');
const migration=read('supabase/migrations/20261222124500_mp_business_identity_meta_verification.sql')+'\\n'+read('supabase/migrations/20261223130000_mp_business_identity_visibility_modes.sql');
assert(panel.includes('data-tab="businessIdentityTab"')&&panel.includes('id="businessIdentityTab"'),'El panel debe incluir el módulo exclusivo del propietario.');
for(const id of ['bizLegalName','bizTradeName','bizActivity','bizMetaStatus','bizVisibilityMode','bizDocuments','bizUploadDocuments','bizSave'])assert(panel.includes('id="'+id+'"'),'Falta el control '+id);
assert(admin.includes("role!=='owner'"),'La interfaz debe verificar el rol del propietario en el servidor.');
assert(admin.includes('business-verification-docs')&&admin.includes('10485760'),'Los documentos deben usar un bucket privado con límite de 10 MB.');
assert(!admin.includes('CHULCO CHULCO GUIDO GONZALO'),'El nombre legal no debe quedar expuesto como dato fijo en archivos públicos.');
assert(migration.includes('alter table public.mp_business_identity_private enable row level security'),'La identidad legal privada debe tener RLS.');
assert(migration.includes('public_visible')&&migration.includes('mp_business_identity_private_owner_select'),'Solo el propietario debe consultar la identidad legal privada.');
assert(migration.includes("values ('business-verification-docs','business-verification-docs',false"),'Los documentos acreditativos deben estar en un bucket privado.');
assert(migration.includes('security invoker')&&migration.includes('revoke all on function public.save_mp_business_identity'),'El guardado debe respetar RLS y no ser ejecutable por visitantes anónimos.');
assert(publicJs.includes('visible=eq.true')&&publicJs.includes('mpBusinessLegalInfo'),'La tienda solo debe mostrar la información si el propietario activa la visibilidad.');
assert(home.includes('business-identity-public.js?v=6'),'La tienda debe cargar el componente opcional de información legal.');
console.log('PASS: módulo legal, RLS propietario, documentos privados y visibilidad pública opcional.');

assert(panel.includes('id="bizVisibilityMode"'),'El administrador debe permitir seleccionar el modo de visibilidad.');
assert(admin.includes("row.visibility_mode||")&&admin.includes("p_visibility_mode:visibilityMode"),'El administrador debe cargar y guardar el modo de visibilidad.');
assert(admin.includes('/rpc/save_mp_business_identity_v2'),'El administrador debe usar la función segura v2.');
assert(publicJs.includes("data.visibility_mode==='full'")&&publicJs.includes("data.visibility_mode!=='full'"),'La tienda debe distinguir entre modo discreto y completo.');
assert(migration.includes("p_visibility_mode not in ('discreet','full','hidden')"),'La base debe validar los tres modos de visibilidad.');

assert((home.match(/<div class="corp-columns">/g)||[]).length===1,'El pie corporativo debe mantener una sola cuadrícula principal.');
const footer=home.slice(home.indexOf('<div class="corp-columns">'),home.indexOf('<div class="corp-footnote"',home.indexOf('<div class="corp-columns">')));
assert((footer.match(/data-footer-slot=/g)||[]).length===5,'El pie debe tener cinco bloques independientes en la misma cuadrícula.');
assert(footer.includes('data-footer-slot="brand"')&&footer.includes('data-footer-slot="social"')&&footer.includes('data-footer-slot="imports"')&&footer.includes('data-footer-slot="location"')&&footer.includes('data-footer-slot="support"'),'El pie debe tener marca, redes, líneas de productos, ubicación y soporte como cinco bloques separados.');
assert(!footer.includes('data-footer-slot="consult"')&&footer.includes('data-footer-contact'),'Los datos de contacto deben integrarse dentro de calidad y soporte, sin crear una sexta columna.');
assert(home.includes('max-width:1480px')&&home.includes("setProperty('--mpi-admin-footer-columns','5')"),'El pie debe limitar ancho y mantener cinco columnas en escritorio.');
assert(home.includes('grid-template-columns:repeat(2,minmax(0,1fr))')&&home.includes('grid-template-columns:1fr'),'El pie debe adaptarse a tabletas y móviles.');

const renderer=home.slice(home.indexOf('function applyFooter(c){'),home.indexOf('function applySocial(c)',home.indexOf('function applyFooter(c){')));
assert(renderer.includes("const keys=['brand','social','imports','location','support']"),'El renderizador CMS debe administrar exactamente los cinco bloques.');
assert(renderer.includes("host.querySelector('[data-footer-slot=\"'+key+'\"]')"),'Asesoría y soporte deben usar nodos separados y correctos.');
assert(renderer.includes("mk(f.coverageTitle,[f.coverage])")&&!renderer.includes("mk(f.consultTitle"),'La asesoría no debe duplicarse dentro de ubicación.');
assert(home.includes("setProperty('--mpi-admin-footer-columns','5')"),'La configuración CMS antigua no debe sobrescribir la cuadrícula de cinco columnas.');
assert(home.includes('"footerColumns":5')&&home.includes("['footerColumns',1,5]"),'El administrador y sus valores por defecto deben admitir cinco columnas.');

assert(cms.includes("const footerKeys=['brand','social','imports','location','support']"),'El normalizador del administrador debe conservar los cinco bloques del pie.');
assert(cms.includes('d.layout.footerColumns=5'),'El administrador debe permitir cinco columnas y no limitar el diseño a cuatro.');

assert(cms.includes('"footerColumns":5'),'Los valores predeterminados del administrador deben iniciar con cinco columnas.');
assert(cms.includes('footerObj.columnOrder=footerKeys.slice()'),'El normalizador debe imponer el orden estable marca, redes, productos, ubicación y soporte.');

const socialStart=home.indexOf('<div class="social-zone" data-footer-slot="social"');
const brandStart=home.indexOf('<div data-footer-slot="brand">',socialStart);
const locationStart=home.indexOf('<div data-footer-slot="location">');
const supportStart=home.indexOf('<div data-footer-slot="support">',locationStart);
const socialBlock=home.slice(socialStart,brandStart);
const locationBlock=home.slice(locationStart,supportStart);
assert(!socialBlock.includes('class="social-map"'),'El bloque de redes no debe contener el mapa.');
assert(locationBlock.includes('class="social-map"'),'El mapa debe pertenecer exclusivamente al bloque de ubicación.');
assert(home.includes('grid-template-columns:repeat(5,minmax(0,1fr))!important'),'La cuadrícula de escritorio debe forzar cinco columnas en una sola fila.');
assert(home.includes("const mapWrap=document.querySelector('.social-map')"),'El renderizador del mapa debe localizarlo fuera del bloque social.');
