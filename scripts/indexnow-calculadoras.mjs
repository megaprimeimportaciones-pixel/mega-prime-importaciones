// Aviso de publicación voluntario. Solo se pueden anunciar estas dos páginas públicas.
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { readFileSync } from 'node:fs';

const materials = 'https://calculadora.megaprimeimportaciones.com/';
const imports = 'https://preliquidacion.megaprimeimportaciones.com/calculadora-de-preliquidacion/';
const pages = [
  [materials, 'calculadora-mpi', 'Calculadora_Mega_Prime_Unificada.html'],
  [imports, 'preliquidacion-site/calculadora-de-preliquidacion', 'index.html']
];
const source = path => readFileSync(new URL('../frontend/' + path, import.meta.url), 'utf8').trim();
const options = () => ({redirect:'error', credentials:'omit', signal:AbortSignal.timeout(12000)});

async function get(url, publicPage=false) {
  const res = await fetch(url, options());
  assert.equal(res.status, 200, url + ' HTTP ' + res.status);
  if (publicPage) {
    assert.match(res.headers.get('content-type') || '', /^text\/html/i);
    assert.doesNotMatch(res.headers.get('x-robots-tag') || '', /\b(noindex|none)\b/i);
  }
  return (await res.text()).trim();
}

async function check([url, folder, file]) {
  const {host, origin} = new URL(url);
  const keyLocation = url + 'indexnow.txt';
  const [html, robots, sitemap, key, login] = await Promise.all([
    get(url, true), get(origin + '/robots.txt'), get(origin + '/sitemap.xml'),
    get(keyLocation), url === imports ? get(origin + '/') : null
  ]);
  assert.ok(html === source(folder + '/' + file), 'La versión pública no coincide con la nueva edición de ' + url);
  assert.ok(html.includes('<link rel="canonical" href="' + url + '">'));
  assert.match(html, /<meta name="robots" content="index,follow/);
  assert.doesNotMatch(html, /<meta name="(?:robots|googlebot|bingbot)"[^>]*\b(?:noindex|none)\b/i);
  assert.ok(source('index.html').includes('href="' + url + '"'));
  assert.match(robots, /^User-agent: \*\r?\nAllow: \/\s*$/mi);
  assert.doesNotMatch(robots, /^Disallow:\s*\/\s*$/mi);
  assert.ok(robots.includes('Sitemap: ' + origin + '/sitemap.xml'));
  assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), [url]);
  if (url === imports) assert.match(login, /<meta name="robots" content="noindex,nofollow">/);
  assert.match(key, /^[a-f0-9]{32}$/);
  assert.ok(key === source(folder + '/indexnow.txt'), 'Revisar la validación pública de ' + host);
  console.log('PASS HTTP 200, versión publicada, canonical, robots, sitemap y validación pública:', url);
  return {host, key, keyLocation, urlList:[url]};
}

async function announce(payload) {
  const response = await fetch('https://api.indexnow.org/indexnow', {
    ...options(), method:'POST', headers:{'Content-Type':'application/json; charset=utf-8'},
    body:JSON.stringify(payload)
  });
  console.log('IndexNow', payload.urlList[0], 'HTTP', response.status);
  assert.ok([200, 202].includes(response.status), 'IndexNow rechazó el aviso para ' + payload.host);
}

// Las comprobaciones de solo lectura se pueden ejecutar sin --enviar.
async function verifyPublication(page) {
  // Esperar a la publicación independiente de Cloudflare. Nunca repetir el POST.
  const attempts = process.argv.includes('--esperar') ? 3 : 1;
  for (let i = 1; i <= attempts; i++) {
    try { return await check(page); }
    catch (error) {
      if (i === attempts) throw error;
      console.log('Esperando la publicación de', page[0]);
      await delay(6000);
    }
  }
}
const checked = await Promise.all(pages.map(verifyPublication));
if (process.argv.includes('--enviar')) await Promise.all(checked.map(announce));
