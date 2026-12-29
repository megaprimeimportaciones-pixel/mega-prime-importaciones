import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const source=join(root,'frontend','calculadora-mpi','Calculadora_Mega_Prime_Unificada.html');
const builder=join(root,'scripts','prepare-materials-pages.py');
const html=readFileSync(source,'utf8');
const home=readFileSync(join(root,'frontend','index.html'),'utf8');
const homeDescription=home.match(/<meta name="description" content="([^"]*)">/i)?.[1]||'';
assert.ok(homeDescription.length>0&&homeDescription.length<=150,'La descripción SEO de la tienda debe ser concisa y no superar 150 caracteres.');
assert.doesNotMatch(home,/<img\b(?![^>]*\balt\s*=)[^>]*>/i,'Las imágenes estáticas de la tienda deben incluir texto alternativo.');
const mainSitemap=readFileSync(join(root,'frontend','sitemap.xml'),'utf8');
const publicUrls=[...mainSitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.equal(publicUrls.length,9,'El sitemap principal debe conservar las nueve páginas públicas aprobadas.');
for(const url of publicUrls){
  const pathname=new URL(url).pathname;
  const file=join(root,'frontend',pathname==='/'?'index.html':pathname.slice(1));
  const page=readFileSync(file,'utf8');
  const description=page.match(/<meta name="description" content="([^"]*)">/i)?.[1]||'';
  assert.ok(description.length>0&&description.length<=150,'Meta descripción fuera de rango: '+url);
  assert.ok(page.includes('<link rel="canonical" href="'+url+'">'),'Canonical incorrecta: '+url);
  assert.match(page,/<meta name="robots" content="index,follow(?:,[^"]*)?">/i,'Robots debe permitir indexación: '+url);
  assert.match(page,/<meta property="og:title"/i,'Falta Open Graph title: '+url);
  assert.match(page,/<meta property="og:image"/i,'Falta Open Graph image: '+url);
  assert.match(page,/<meta name="twitter:card"/i,'Falta tarjeta social: '+url);
  assert.match(page,/<script type="application\/ld\+json"/i,'Faltan datos estructurados: '+url);
  assert.doesNotMatch(page,/<img\b(?![^>]*\balt\s*=)[^>]*>/i,'Imagen sin ALT: '+url);
}
assert.match(html,/<title>Calculadora de Materiales \| MEGA PRIME IMPORTACIONES<\/title>/);
assert.match(html,/<meta name="robots" content="index,follow,max-image-preview:large">/);
const calculatorDescription=html.match(/<meta name="description" content="([^"]*)">/i)?.[1]||'';
assert.ok(calculatorDescription.length>0&&calculatorDescription.length<=150,'La descripción de la calculadora debe mantenerse dentro del límite de 150 caracteres.');
assert.match(html,/<link rel="canonical" href="https:\/\/calculadora\.megaprimeimportaciones\.com\/">/);
assert.match(html,/id="mpi-seo-title"/);
assert.match(html,/Preguntas frecuentes sobre el cálculo de materiales/);
assert.match(html,/og:image/);
assert.match(html,/twitter:card" content="summary_large_image"/);
assert.equal([...html.matchAll(/<meta name="twitter:card"/g)].length,1,'Debe existir una sola etiqueta de tarjeta de Twitter.');
assert.doesNotMatch(html,/<meta name="robots"[^>]*noindex/i);
assert.match(html,/Accesorios compatibles con este modelo/,'El administrador debe permitir asignar accesorios por modelo de cubierta.');
assert.match(html,/selectedProfile\?\.accessories/,'La calculadora debe leer accesorios del modelo seleccionado.');
assert.match(html,/accessoryCatalog:c\.accessories/,'La publicación debe entregar el catálogo maestro a la calculadora.');
assert.match(html,/p\.accessories=p\.accessories\.filter/,'La migración debe limpiar referencias a accesorios retirados.');


const output=mkdtempSync(join(root,'.tmp-materials-seo-'));
try{
  const build=spawnSync('python3',[builder,output],{cwd:root,encoding:'utf8'});
  assert.equal(build.status,0,build.stderr||build.stdout||'La compilación SEO de materiales debe finalizar correctamente.');
  const deployed=readFileSync(join(output,'index.html'),'utf8');
  const robots=readFileSync(join(output,'robots.txt'),'utf8');
  const sitemap=readFileSync(join(output,'sitemap.xml'),'utf8');
  const headers=readFileSync(join(output,'_headers'),'utf8');
  assert.ok(deployed.includes('mpi-seo-title'),'El HTML publicado debe conservar el contenido SEO.');
  assert.ok(deployed.includes('mpi_emblema_leon_cubierta.webp'),'El HTML debe referenciar la imagen social.');
  assert.ok(statSync(join(output,'mpi_emblema_leon_cubierta.webp')).size>0,'La imagen social debe incluirse en el artefacto.');
  assert.match(robots,/Sitemap: https:\/\/calculadora\.megaprimeimportaciones\.com\/sitemap\.xml/);
  assert.match(robots,/Disallow: \/rest\//);
  assert.match(robots,/Disallow: \/rpc\//);
  assert.ok(robots.split(/\r?\n/).length >= 6,'robots.txt debe generarse con líneas reales, no secuencias de escape literales.');
  assert.match(sitemap,/<loc>https:\/\/calculadora\.megaprimeimportaciones\.com\/<\/loc>/);
  assert.match(sitemap,/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
  assert.match(headers,/\/rest\/v1\/\*[\s\S]*?X-Robots-Tag: noindex, nofollow/);
  assert.match(headers,/\/rpc\/\*[\s\S]*?X-Robots-Tag: noindex, nofollow/);
  console.log('OK: calculadora de materiales: SEO, contenido rastreable, imagen social, robots, sitemap y artefacto Cloudflare.');
}finally{
  rmSync(output,{recursive:true,force:true});
}
