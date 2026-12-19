// Ejecutar con node tests/tejas-public.mjs. La propia página sirve de plantilla.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = name => readFileSync(new URL('../frontend/' + name, import.meta.url), 'utf8');
const html = read('tejas-y-cubiertas-ecuador.html');
const script = read('tejas-page.js');
const location = new URL(html.match(/rel="canonical" href="([^"]+)"/)[1]);
assert.match(html, /<script defer src="tejas-page\.js/);
assert.match(html, /id="mp-roof-page"/);

// Solo los nodos y selectores usados por el renderizador. No se evalúa HTML.
class Element {
  constructor(tag, textContent = '') {
    Object.assign(this, {tag, textContent, dataset:{}, children:[], hidden:false});
  }
  set innerHTML(_) { assert.fail('El editor debe insertar texto, nunca HTML'); }
  append(...nodes) {
    for (const child of nodes) {
      child.parentElement = this;
      this.children.push(child);
    }
  }
  get lastElementChild() { return this.children.at(-1); }
  remove() { this.parentElement.children.splice(this.parentElement.children.indexOf(this), 1); }
  querySelector(tag) { return this.children.find(child => child.tag === tag); }
  getAttribute(name) { return this[name] ?? null; }
  removeAttribute(name) { delete this[name]; }
}
const section = el => { new Element('section').append(el); return el; };
const nodes = [...html.matchAll(/<([a-z0-9]+)\b([^>]*data-roof="([^"]+)"[^>]*)>([^<]*)<\//g)]
  .map(([,tag,attrs,key,value]) => {
    const el = new Element(tag,value);
    el.dataset.roof = key;
    el.href = attrs.match(/href="([^"]+)"/)?.[1];
    return el;
  });
const field = key => nodes.find(el => el.dataset.roof === key);
const faq = section(new Element('div'));
for (const [,question,answer] of html.matchAll(/<details>\s*<summary>(.*?)<\/summary>\s*<p>(.*?)<\/p>/gs)) {
  const details = new Element('details');
  details.append(new Element('summary',question),new Element('p',answer));
  faq.append(details);
}
const grid = section(new Element('div'));
for (const [,id,body] of html.matchAll(/<article[^>]+data-product="(\d+)"[^>]*>(.*?)<\/article>/gs)) {
  const card = new Element('article');
  card.dataset.product = id;
  const img = new Element('img');
  img.src = body.match(/<img src="([^"]+)"/)[1];
  card.append(new Element('h3',body.match(/<h3>([^<]+)<\/h3>/)[1]),img);
  if (body.includes('data-roof="pdf"')) {
    field('pdf').tag = '[data-roof="pdf"]';
    card.append(field('pdf'));
  }
  grid.append(card);
}
const colors = section(field('colorsHeading')).parentElement;
const ld = new Element('script',html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1]);
const schema = () => JSON.parse(ld.textContent);
const selectors = new Map([['.grid',grid],['.faq',faq],['script[type="application/ld+json"]',ld]]);
for (const [,attr,value] of html.matchAll(/<meta ((?:name|property)="[^"]+") content="([^"]*)"/g))
  selectors.set('meta[' + attr + ']', {content:value});
for (const node of nodes) selectors.set('[data-roof="'+node.dataset.roof+'"]',node);
for (const card of grid.children) selectors.set('[data-product="'+card.dataset.product+'"]',card);
const doc = {
  title:html.match(/<title>([^<]+)<\/title>/)[1],
  getElementById: () => null,
  createElement: tag => new Element(tag),
  querySelectorAll: s => ({'[data-product]':grid.children,'[data-roof]':nodes,'.faq details':faq.children})[s],
  querySelector: s => s === '.product:not([hidden]) img'
    ? grid.children.find(card => !card.hidden)?.querySelector('img') : selectors.get(s)
};
const window = {MP_getDepartmentPhone:(_,type) => type === 'quote' ? '12025550105' : ''};
runInNewContext(script,{window,document:doc,URL,location},{filename:'tejas-page.js'});
const {template,normalize,render,limit,groups} = window.MP_Tejas;
const defaults = template(doc);
const json = obj => JSON.parse(JSON.stringify(obj));
assert.equal(defaults.faq.length,3);
assert.equal(grid.children.length,3);
assert.deepEqual(json(normalize(defaults,defaults,true)),json(defaults));
assert.equal(normalize({heading:42},defaults).heading,defaults.heading);
assert.throws(() => normalize({...defaults,title:'  '},defaults,true), /campo/);
assert.throws(() => normalize({...defaults,heading:'x'.repeat(151)},defaults,true), /campo/);
assert.throws(() => normalize({...defaults,faq:[{question:'A',answer:''}]},defaults,true), /pregunta/);
const tooMany = Array(limit+1).fill({question:'A',answer:'B'});
assert.throws(() => normalize({...defaults,faq:tooMany},defaults,true), /máximo/);
assert.equal(normalize({faq:tooMany},defaults).faq.length,limit);
assert.equal(normalize({faq:[null,{}]},defaults).faq.length,0);

const sample = 'Tejas & colores </script><b>á</b>';
const products = grid.children.map(el => ({
  id:Number(el.dataset.product), name:el.querySelector('h3').textContent,
  category:'Cubiertas', image:el.querySelector('img').src, published:true
}));
const originalPhoto = products[0].image;
const pdf = field('pdf').href;
products[0].technicalSheet = {url:pdf};
const page = Object.fromEntries(groups.flatMap(([,fields]) => fields.map(([key]) => [key,'Nuevo '+key])));
page.title = page.heading = sample;
page.quoteMessage = '¿Qué precio tiene? & entrega #1';
page.faq = [{question:sample,answer:'Respuesta de prueba'}];
page.catalogPhotos = true;
const apply = (roofingPage, rows=products, categories=[]) =>
  render(doc,{seo:{roofingPage},products:rows,categories},defaults);
const first = grid.children[0];
apply(page,[{...products[0],name:sample,image:'/uploads/nueva.webp'}, {...products[1],published:false},
  {...products[2],mergedInto:100}]);
for (const el of nodes) assert.equal(el.textContent,page[el.dataset.roof]);
assert.equal(doc.title,sample);
assert.equal(doc.querySelector('meta[property="og:title"]').content,sample);
assert.equal(doc.querySelector('meta[property="og:description"]').content,page.description);
assert.equal(doc.querySelector('meta[name="description"]').content,page.description);
assert.equal(schema().url,location.href);
assert.equal(schema().name,sample);
assert.equal(schema().description,page.description);
assert.ok(!ld.textContent.includes('<'));
assert.deepEqual(schema().mainEntity.itemListElement,[{'@type':'ListItem',position:1,name:sample}]);
assert.equal(first.querySelector('img').alt,sample);
assert.equal(first.querySelector('img').src,new URL('/uploads/nueva.webp',location).href);
assert.equal(faq.children.length,1);
assert.equal(faq.children[0].querySelector('summary').textContent,sample);
for (const id of ['contactButton','quote']) {
  const url = new URL(field(id).href);
  assert.equal(url.origin+url.pathname,'https://wa.me/12025550105');
  assert.equal(url.searchParams.get('text'),page[id+'Message']);
}
apply({...page,faq:[]},[{...products[0],image:'https://example.org/nueva.webp',
  technicalSheet:{url:'https://example.org/falso.pdf'}}]);
assert.equal(first.querySelector('img').src,originalPhoto);
assert.ok(field('pdf').hidden && !field('pdf').href);
assert.ok(faq.parentElement.hidden);
assert.equal(faq.children.length,0);
apply(page,products,[{name:'Cubiertas',visible:false}]);
assert.ok(grid.parentElement.hidden && colors.hidden);
assert.deepEqual(schema().mainEntity.itemListElement,[]);
apply(page,products.slice(1));
assert.ok(first.hidden && colors.hidden && !grid.parentElement.hidden);
assert.equal(doc.querySelector('meta[property="og:image"]').content,products[1].image);
assert.deepEqual(schema().mainEntity.itemListElement.map(x=>x.position),[1,2]);
apply(undefined);
assert.ok(!grid.parentElement.hidden && !colors.hidden && !faq.parentElement.hidden);
assert.ok(grid.children.every(card=>!card.hidden));
assert.equal(field('pdf').href,pdf);
assert.equal(field('pdf').hidden,false);
assert.equal(schema().mainEntity.itemListElement.length,3);
assert.deepEqual(json(template(doc)),json(defaults));
console.log('OK: plantilla de tejas, edición, validación, preguntas, metadatos, visibilidad y restauración.');
