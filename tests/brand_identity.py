"""Prueba de integración sin escrituras: sitio real + respuestas CMS aisladas."""
import argparse, http.server, json, os, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument('--baseline');args=parser.parse_args()
OUTPUT=ROOT/'brand-audit';OUTPUT.mkdir(exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*unused): pass
os.chdir(ROOT)
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
source=(ROOT/'frontend/cms_shared.js').read_text()
config=json.JSONDecoder().raw_decode(source.split('window.MPI_CMS_DEFAULTS =',1)[1].lstrip())[0]
config['branding']['tagline']='CALIDAD · CONFIANZA · DURABILIDAD'
inspect="""() => {
 const box=n=>{const r=n.getBoundingClientRect();return {x:r.x,w:r.width,h:r.height,c:r.x+r.width/2}};
 const glyph=n=>{const range=document.createRange();range.selectNodeContents(n);const r=range.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,c:r.x+r.width/2}};
 const read=(host,title,tagline)=>{
  const h=document.querySelector(host),n=h?.querySelector(title),t=h?.querySelector(tagline);
  return {name:n?.textContent,tagline:t?.textContent,nameBox:n?glyph(n):null,tagBox:t?glyph(t):null,
   titleCount:h?.querySelectorAll(title).length,dots:[...(t?.querySelectorAll('.mpi-tagline-dot')||[])].map(s=>getComputedStyle(s).color),
   white:[...(n?.querySelectorAll('.mpi-brand-white')||[])].map(s=>getComputedStyle(s).color),prime:[...(n?.querySelectorAll('.mpi-brand-prime')||[])].map(s=>getComputedStyle(s).color),
   words:[...(t?.querySelectorAll('.mpi-tagline-gold')||[])].map(s=>getComputedStyle(s).color)};
 };
 return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,
  header:read('.mpi-header-brand','.mpi-header-name','.mpi-header-tagline'),footer:read('.mpi-footer-lockup','.mpi-footer-name','.mpi-footer-tagline'),
  stable:[...document.querySelectorAll('.nav .wrap,.hero,#catalogo,#resenas,.corp-columns')].map(n=>({id:n.id,cls:n.className,box:box(n),text:n.matches('.corp-columns')?'':n.textContent})),
  cmsError:window.MPI_LAST_CMS_ERROR?.message||null};
}"""
widths=[1440,1366,1024,820,768,601,600,430,412,390,360,320]
reports=[];baseline_errors=set();baseline_sizes={}
with sync_playwright() as driver:
    launch={'headless':True,'args':['--no-sandbox']}
    if os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'):launch['executable_path']=os.environ['PLAYWRIGHT_CHROMIUM_EXECUTABLE']
    browser=driver.chromium.launch(**launch)
    folders=([args.baseline] if args.baseline else [])+['frontend']
    for folder in folders:
        is_new=folder=='frontend'
        context=browser.new_context(viewport={'width':1440,'height':1000})
        def route(request):
            url=request.request.url
            if url.startswith(base): request.continue_()
            elif '/rpc/public_content' in url: request.fulfill(json={'config':config,'revision':44})
            elif '/rest/v1/module_registry' in url:
                # La tienda oculta la identidad y productos cuando se deshabilitan sus módulos.
                modules='brand_content catalog quotes_sales calculators communication custom_sections team_access history_backups'
                request.fulfill(json=[{'module_key':key} for key in modules.split()])
            elif '/rest/v1/' in url: request.fulfill(json=[])
            else: request.abort()
        context.route('**/*',route)
        page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'{base}/{folder}/index.html',wait_until='domcontentloaded')
        page.wait_for_function('Boolean(window.MPI_CMS_ACTIVE)')
        page.wait_for_timeout(500)
        for width in widths:
            page.set_viewport_size({'width':width,'height':1000});page.wait_for_timeout(120)
            page.evaluate("async () => {await document.fonts.ready}")
            print(f'Comprobando {folder} a {width}px',flush=True)
            data=page.evaluate(inspect);data.update(variant=folder,errors=errors.copy());reports.append(data)
            if not is_new:
                baseline_errors.update(errors);baseline_sizes[width]=data
                continue
            assert not data['cmsError'],data
            for key in ['header','footer']:
                item=data[key]
                assert item['name']=='MEGA PRIME IMPORTACIONES',item
                assert item['tagline']==config['branding']['tagline'],item
                assert item['titleCount']==1,item
                assert item['dots']==['rgb(255, 255, 255)']*2,item
                assert item['words']==['rgb(232, 185, 78)']*3,item
                assert item['white']==['rgb(255, 255, 255)']*2,item
                assert item['prime']==['rgb(232, 185, 78)'],item
                # Comparar los centros de ambos textos, sin incluir el emblema ni los márgenes.
                delta=abs(item['nameBox']['c']-item['tagBox']['c'])
                assert delta<=1,item
                if key=='header':
                    assert item['tagBox']['y']>=item['nameBox']['y']+item['nameBox']['h']-1,item
                    print(f'PASS lema centrado a {width}px, diferencia {delta:.2f}px',flush=True)
                for line_box in [item['nameBox'],item['tagBox']]:
                    assert line_box['w']>0 and line_box['x']>=-1 and line_box['x']+line_box['w']<=width+1,item
                if key=='header' and width<=600:
                    cart=page.locator('#mpi85StickyHeader .head .wrap>.mpi93-cart-button').first.bounding_box()
                    assert cart and max(item[k]['x']+item[k]['w'] for k in ('nameBox','tagBox'))<=cart['x']+1,item
            assert data['scrollWidth']<=width+1,data
            if width in baseline_sizes:
                old=baseline_sizes[width]
                for before,after in zip(old['stable'],data['stable']):
                    assert before['id']==after['id'] and before['text']==after['text'],(before,after)
                    assert abs(before['box']['x']-after['box']['x'])<1,(before,after)
                    assert abs(before['box']['w']-after['box']['w'])<1,(before,after)
            page.locator('.mpi-header-brand').screenshot(animations='disabled',timeout=5000,path=str(OUTPUT/f'header-{width}.png'))
            page.locator('.mpi-footer-lockup').screenshot(animations='disabled',timeout=5000,path=str(OUTPUT/f'footer-{width}.png'))
        if is_new:
            for text in ['SERVICIO · CALIDAD · CONFIANZA','','CALIDAD · CONFIANZA · DURABILIDAD']:
                result=page.evaluate('(s)=>{const c=structuredClone(window.MPI_CMS_ACTIVE);c.branding.tagline=s;return window.MPI_APPLY_CMS(c)}',text)
                assert result,'Falló la actualización del CMS'
                page.wait_for_timeout(200)
                data=page.evaluate(inspect)
                assert data['header']['tagline']==text and data['footer']['tagline']==text,data
            for _ in range(3):
                page.evaluate('()=>window.MPI_APPLY_CMS(window.MPI_CMS_ACTIVE)');page.wait_for_timeout(100)
            assert page.locator('.mpi-footer-brand-copy').count()==1
            assert page.locator('.mp-official-name,.mp-footer-name,.mpi-footer-brand-title').count()==0
            if args.baseline: assert not set(errors)-baseline_errors,errors
        context.close()
    browser.close()
server.shutdown()
(OUTPUT/'report.json').write_text(json.dumps(reports,ensure_ascii=False,indent=2))
print(f'PASS: {len(widths)} tamaños, alineación de marca y separación del carrito, mayúsculas, puntos blancos, CMS y ausencia de duplicados.')
print('Errores previos, no introducidos por esta corrección:',json.dumps(sorted(baseline_errors),ensure_ascii=False))
