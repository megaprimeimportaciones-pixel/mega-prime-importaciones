import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const base=join(root,'frontend','preliquidacion-site');
const app=readFileSync(join(base,'index.html'),'utf8');
const landing=readFileSync(join(base,'calculadora-de-preliquidacion','index.html'),'utf8');
const robots=readFileSync(join(base,'robots.txt'),'utf8');
const sitemap=readFileSync(join(base,'sitemap.xml'),'utf8');
const headers=readFileSync(join(base,'_headers'),'utf8');

assert.match(app,/<meta name="robots" content="noindex,nofollow">/i,'La aplicación privada de acceso no debe indexarse.');
assert.match(headers,/^\/\s*\n\s*X-Robots-Tag: noindex, nofollow/m,'La respuesta HTTP de la raíz de la aplicación debe impedir indexación.');
assert.match(headers,/^\/index\.html\s*\n\s*X-Robots-Tag: noindex, nofollow/m,'index.html debe mantener X-Robots-Tag noindex.');
assert.match(headers,/^\/\*\.mjs\s*\n[\s\S]*?X-Robots-Tag: noindex, nofollow/m,'Los módulos ejecutables no deben aparecer como páginas indexables.');

assert.match(landing,/<meta name="robots" content="index,follow[^"]*">/i,'La landing comercial debe permitir indexación.');
assert.match(landing,/<link rel="canonical" href="https:\/\/preliquidacion\.megaprimeimportaciones\.com\/calculadora-de-preliquidacion\/">/i,'Canonical de la landing incorrecta.');
assert.match(landing,/<meta property="og:image" content="https:\/\/preliquidacion\.megaprimeimportaciones\.com\/mpi-emblem\.webp">/i,'Falta la imagen Open Graph.');
assert.match(landing,/<meta name="twitter:card" content="summary_large_image">/i,'Falta Twitter Card.');
assert.match(landing,/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i,'Falta JSON-LD.');
const schema=landing.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
assert.doesNotThrow(()=>JSON.parse(schema[1]),'JSON-LD inválido.');
assert.equal([...landing.matchAll(/<h1\b/gi)].length,1,'La landing pública debe tener un solo H1.');
const description=landing.match(/<meta name="description" content="([^"]*)">/i)?.[1]||'';
assert.ok(description.length>0&&description.length<=150,'La descripción de la landing debe ser concisa.');
assert.ok(existsSync(join(base,'mpi-emblem.webp')),'No está disponible la imagen social referenciada.');

assert.match(robots,/User-agent: \*\s+Allow: \//);
assert.match(robots,/Sitemap: https:\/\/preliquidacion\.megaprimeimportaciones\.com\/sitemap\.xml/);
const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.deepEqual(urls,['https://preliquidacion.megaprimeimportaciones.com/calculadora-de-preliquidacion/'],'El sitemap solo debe incluir la landing pública, no el panel privado.');
assert.match(sitemap,/<lastmod>2026-12-29<\/lastmod>/);
console.log('OK: SEO preliquidación; landing pública indexable, app privada noindex, canonical, redes, JSON-LD, robots y sitemap.');
