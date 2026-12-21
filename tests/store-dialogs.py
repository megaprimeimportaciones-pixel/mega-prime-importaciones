"""Ventanas públicas en una tienda aislada con imágenes y formularios simulados."""
from copy import deepcopy
from playwright.sync_api import expect


def check_dialogs(browser, base, route, config):
    page = browser.new_page(service_workers="block", reduced_motion="reduce")
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    sample = deepcopy(config)
    sample['chatbot'] = {'visible':True, 'name':'PRIME', 'greeting':'Hola', 'faq':[]}
    sample['location'] = {'visible':True, 'address':'Calle de prueba y avenida de referencia, Ambato',
                          'hours':'Lunes a viernes: 8:00 AM – 6:00 PM\nSábados: 8:00 AM – 3:00 PM\nDomingos: Cerrado',
                          'arrival':'Estacionamiento disponible'}
    sample['chatbot']['faq'] = [{'question':'¿Cuánto cuesta Cresta Alta 1080?',
                                 'answer':'Solicita el precio por plancha al equipo.'}]
    sample['videoLibrary'] = {'visible': True,'title':'Galería de prueba','guideEnabled': False}
    media=[{'id':'1','source':'upload','title':'Acabado terracota','description':'Teja',
            'url':'https://example.test/material.webp','media_kind':'image','published':True},
           {'id':'2','source':'upload','title':'Video','description':'Presentación',
            'url':'uploads/videos/local.mp4','media_kind':'video','published':True}]
    tile = next(p for p in sample['products'] if p['id'] == 100)
    tile['description'] = 'Teja de PVC / ASA de 2,5 mm. Consulta los largos disponibles en cada presentación.'
    tile['presets'][0]['length'] = '7.21, 6.13, 5.41, 4.60, 4.16, 3.79, 3.68, 3.27, 2.41'
    tile['gallery'] = [f'https://example.test/{i}.webp' for i in range(8)]
    # Un video vinculado se recomienda sin descargarlo ni alterar el filtro de la galería.
    media[1]['title']='Instalación de teja española'
    page.route("**/*", route)
    page.route("**/rpc/public_content*", lambda r: r.fulfill(json={'config':sample, 'revision':46}))
    page.route("**/rest/v1/videos*", lambda r:r.fulfill(json=media))
    image = """<svg xmlns="http://www.w3.org/2000/svg" width="560" height="370">
        <rect width="560" height="370" fill="#e5ebed"/>
        <path d="M30 310L155 60H530L400 310Z" fill="#be5429"/>
        <path d="M30 310L155 60H530L400 310Z" fill="none" stroke="#944220" stroke-width="6"/>
        </svg>"""
    page.route("**/*.webp*", lambda r: r.fulfill(content_type="image/svg+xml",body=image))

    def fit(root, content, footer, label):
        stats = page.evaluate("""([root,content,footer]) => {
          const dialog=document.querySelector(root), area=dialog.querySelector(content),
            actions=dialog.querySelector(footer), rect=n=>n.getBoundingClientRect(),
            box=rect(dialog), center=rect(area), bar=rect(actions);
          const fits=b=>b.left>=-1 && b.right<=innerWidth+1 && b.top>=-1 &&
              b.bottom<=innerHeight+1 && b.width>0 && b.height>0;
          const clickable=[...actions.querySelectorAll('button,a')].filter(x=>x.getClientRects().length)
              .every(x=>{const r=rect(x);return fits(r)&&x.contains(document.elementFromPoint(
                  r.left+r.width/2,r.top+r.height/2))});
          return {
            size:[innerWidth,innerHeight], visible:fits(box)&&fits(bar)&&fits(center),
            separate:center.bottom<=bar.top+1, clickable, height:Math.round(center.height),
            overflow:[dialog,area,actions].map(n=>n.scrollWidth-n.clientWidth),
            excess:area.scrollHeight-area.clientHeight,
            floats:[...document.querySelectorAll('#mp-assistant-dock,#whatsappFloat,#mpi70MobileActions')]
                 .filter(x=>x.getClientRects().length).map(x=>x.id),
            nested:[...area.querySelectorAll('div,section')].filter(x=>x.clientHeight>0&&
              /auto|scroll/.test(getComputedStyle(x).overflowY)&&x.scrollHeight>x.clientHeight+2)
              .map(x=>x.className)
          }
        }""",[root,content,footer])
        if (not all(stats[key] for key in ['visible', 'separate', 'clickable'])
                or stats['height']<=100 or max(stats['overflow'])>1 or stats['floats'] or stats['nested']):
            errors.append((label, stats))
        return stats

    def view(width,height):
        page.set_viewport_size({"width":width,"height":height})
        page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")

    view(1366,620)
    page.goto(base+'/',wait_until="domcontentloaded")
    page.wait_for_function("window.MPI_CMS_ACTIVE?.products?.some(p=>p.id===100) && !!window.MP_FAMILY_MODELS")
    page.locator('#mp-assistant-dock').wait_for(state='visible')
    # Medir el texto y excluir el emblema. Las dos cajas pueden tener el mismo ancho aun con el lema descentrado.
    for width in (320,360,390,412,430,600,601,820,1366):
        view(width,780)
        brand = page.evaluate("""async () => {
            await document.fonts.ready;
            const bounds = id => {
                const range = document.createRange();
                range.selectNodeContents(document.getElementById(id));
                return range.getBoundingClientRect();
            };
            const name = bounds('mpiHeaderName'), motto = bounds('mpiHeaderTagline');
            const center = r => r.left + r.width / 2;
            const copy = document.getElementById('mpiHeaderBrandCopy').getBoundingClientRect();
            return {offset:Math.abs(center(name) - center(motto)),
                visible:[name,motto].every(r=>r.width>0 && r.height>0 && r.left>=copy.left-1 && r.right<=copy.right+1),
                below:motto.top>=name.bottom-1};
        }""")
        assert brand['visible'] and brand['below'] and brand['offset']<=1, (width,brand)
        print('PASS lema centrado bajo el nombre',width,'px, diferencia',round(brand['offset'],2),'px.',flush=True)
    view(1366,620)
    page.evaluate("openDetail(100)")
    group = page.locator('.mp-family-dialog[open]')
    group.wait_for()
    for w,h in [(1366,620),(768,1024),(390,780),(320,568)]:
        view(w,h)
        fit('.mp-family-dialog','.mp-family-grid','.mp-family-footer','Familia')
        assert group.locator('article').count()==1
        row = group.locator('article').bounding_box()
        assert row['width'] > group.bounding_box()['width']*.84
        if w>700:
            assert group.locator('article img').bounding_box()['width']>row['width']*.35
    group.locator('.mp-family-actions button').click()
    page.locator('#detailModal.open').wait_for()
    detail = page.locator('#detailModal')
    for w,h in [(1366,620),(1024,600),(820,400),(390,780),(320,568)]:
        view(w,h)
        fit('#detailModal .detail-dialog','#detailContent','.detail-action','Ficha')
        assert detail.locator('.detail-action').count()==1
        assert detail.locator('#detailMainPhoto').is_visible()
        assert detail.locator('.swatches').is_visible()
        assert detail.locator('#pq-length option').count()==9
        detail.locator('#pq-length').select_option('6.13')
        assert page.evaluate('getDetailRequest().length')=='6.13'
        assert detail.locator('.pq-calculator, .detail-calc-link').count() >= 1
        if w < 960:
            assert not detail.locator('#dQty').is_visible()
            assert not detail.locator('.detail-action .btn').is_visible()
            detail.locator('.pq-next').click()
            fit('#detailModal .detail-dialog','#detailContent','.detail-action','Cantidad')
            detail.locator('#dQty').fill('0')
            detail.locator('.pq-next').click()
            assert detail.locator('#detailError').inner_text()
            assert detail.locator('#dQty').is_visible()
        else:
            assert detail.locator('.detail-action .btn').is_visible()
            assert detail.locator('.detail-action .outline').is_visible()
        detail.locator('#dNotes').fill('Observaciones de prueba')
        detail.locator('#dQty').fill('2')
        page.evaluate('renderDetail()')
        detail.locator('.detail-dialog > .detail-action').wait_for()
        assert detail.locator('#dQty').input_value() == '2'
        assert detail.locator('#pq-length').input_value() == '6.13'
        assert detail.locator('#dNotes').input_value() == 'Observaciones de prueba'
        if w < 960:
            detail.locator('.pq-next').click()
            fit('#detailModal .detail-dialog','#detailContent','.detail-action','Resumen')
            assert detail.locator('.detail-action .btn').is_visible()
            assert 'Observaciones de prueba' in detail.locator('#detailPreview').inner_text()
            detail.locator('.pq-back').click()
            detail.locator('.pq-back').click()
            assert detail.locator('#detailMainPhoto').is_visible()
    detail.locator('.mp-fixed-specs summary').click()
    assert detail.locator('.mp-fixed-specs .config-static').first.is_visible()
    detail.locator('.pq-next').click()
    detail.locator('.pq-next').click()
    detail.locator('.detail-action .btn').click()
    assert page.locator('#cartModal.open .cart-item').count()==1
    assert page.evaluate("cart[0].configuration.length==='6.13' && cart[0].qty===2")
    page.locator('#cartModal .cart-item .cart-remove').click()
    assert page.locator('#cartModal .empty').is_visible()
    page.locator('#cartModal .mpi78-cart-close-icon').click()
    page.locator('#mp-assistant-dock').wait_for(state='visible')
    page.evaluate('openCart()')
    drawer=page.locator('#cartModal.mp-cart-ready.open')
    drawer.wait_for()
    assert drawer.locator('.mp-cart-document #mpi85QuotePaper').count()==1
    fit('#cartModal .dialog','.mpi80-content-grid','.mpi78-modal-actions','Carrito vacío')
    assert not drawer.locator('.mpi78-action-secondary').is_visible()
    page.evaluate('''() => {cart.push({name:'Teja española PVC / ASA',unit:'plancha',qty:2,price:0,
         configuration:{format:'PVC / ASA',length:'6.13',thickness:'2.5',color:'Terracota'}});renderCart()}''')
    for w,h in [(1366,620),(1280,600),(1024,640),(768,1024),(820,400),(390,780),(320,568)]:
        view(w,h)
        fit('#cartModal .dialog','.mpi80-content-grid','.mpi78-modal-actions','Carrito')
        assert drawer.locator('.mpi80-summary').is_visible()
        assert drawer.locator('.mpi78-action-secondary').is_visible()
        assert not drawer.locator('#quoteSender').is_visible()
        if w >= 1024:
            box=drawer.locator('.dialog').bounding_box()
            assert box['width']<w*.60 and abs(box['x']+box['width']-w)<=1
        drawer.locator('.pq-next').click()
        fit('#cartModal .dialog','.mpi80-content-grid','.mpi78-modal-actions','Canal')
        assert drawer.locator('.pq-channels').is_visible()
        assert not drawer.locator('#quoteSender').is_visible()
        drawer.locator('.pq-next').click()
        fit('#cartModal .dialog','.mpi80-content-grid','.mpi78-modal-actions','Contacto')
        assert drawer.locator('#quoteInboxSend').is_visible()
        assert not drawer.locator('#quoteIdentification').is_visible()
        assert not drawer.locator('#quoteWhatsAppLink').is_visible()
        drawer.locator('#quoteSender').fill('Prueba local')
        drawer.locator('.pq-back').click()
        drawer.locator('.pq-back').click()
    drawer.locator('.pq-next').click()
    drawer.locator('.pq-next').click()
    drawer.locator('#quoteInboxSend').click()
    assert drawer.locator('#quoteContact').is_visible()
    assert drawer.locator('#quoteSender').input_value()=='Prueba local'
    assert drawer.locator('#quoteInboxStatus').inner_text()
    drawer.locator('.pq-back').click()
    drawer.locator('.pq-channel input[value=wa]').check()
    drawer.locator('.pq-next').click()
    assert drawer.locator('#quoteWhatsAppLink').is_visible()
    assert drawer.locator('#quoteIdentification').is_visible()
    assert not drawer.locator('#quoteInboxSend').is_visible()
    drawer.locator('.pq-back').click()
    drawer.locator('.pq-back').click()
    page.evaluate('''() => {for(let i=0;i<10;i++)cart.push({...cart[0]});renderCart()}''')
    drawer.locator('#cartList details summary').first.click()
    fit('#cartModal .dialog','.mpi80-content-grid','.mpi78-modal-actions','Carrito extenso')
    page.locator('#cartModal .mpi78-cart-close-icon').click()
    page.locator('#mp-assistant-dock').wait_for(state='visible')
    page.locator('#mp-chat-toggle').click()
    prime = page.locator('#mp-chat')
    assert prime.locator('.mp-prime-topics').is_visible()
    prime.locator('.mp-prime-topics button').filter(has_text='Cómo cotizar').click()
    prime.locator('.mp-prime-thread').wait_for(state='visible')
    assert prime.locator('#mp-chat-answer').inner_text().strip()
    # Una pregunta publicada tiene prioridad aunque incluya el número de modelo.
    profiles = [{'id':'cresta1080','name':'Cresta Alta 1080','verified':False,'thickness':9},
                {'id':'var_test','name':'Cresta Alta 1080','code':'MPI00123','verified':True,
                 'thickness':2.5,'totalWidth':1.08,'usefulWidth':1,'lengths':'3.2; 4.1','lap':.15},
                {'id':'t1130','name':'Cresta Alta T1130','verified':False}]
    profiles.append({'id':'espanola','name':'Teja española PVC','verified':True,'totalWidth':1.05,
                     'usefulWidth':.96,'lengths':'7.227; 6.132; 4.161','lap':.219})
    reads = []
    def serve_profiles(r):
        reads.append(r.request.url)
        r.fulfill(json=[{'profiles':profiles}])
    page.route('**/rest/v1/mpi_materiales_config*', serve_profiles)
    question = prime.locator('.mp-chat-search input')
    answer = prime.locator('#mp-chat-answer')
    def ask(value):
        question.fill(value)
        question.press('Enter')
    ask('Cuanto cuesta Cresta Alta 1080')
    assert answer.inner_text() == 'Solicita el precio por plancha al equipo.'
    ask('Precio de Cresta Alta T1130')
    assert 'cotización' in answer.inner_text() and not reads
    ask('¿Qué medidas tiene la Cresta Alta 1080?')
    options = prime.locator('.mp-prime-next button')
    options.filter(has_text='MPI00123').wait_for()
    assert options.count() == 2 and '9 mm' not in options.first.inner_text()
    options.filter(has_text='MPI00123').click()
    assert all(s in answer.inner_text() for s in ['MPI00123','2,5 mm','3,2 · 4,1'])
    ask('Medidas de la T1130')
    prime.get_by_text('Aún no tengo confirmados',exact=False).wait_for()
    assert 'Ancho total' not in answer.inner_text() and len(reads)==1
    print('PASS Prime respeta preguntas del panel y separa precios, variantes y medidas pendientes.')
    # La conversación se mantiene al volver del producto. Nunca se confirma una compra desde el chat.
    for width,height in [(390,780),(1366,820)]:
        view(width,height)
        prime.locator('.mp-prime-reset').click()
        assert page.evaluate('MP_CHAT_LOG.length') == 0
        ask('Necesito tejas españolas')
        prime.locator('.mp-prime-product').wait_for()
        ask('¿Y cuánto me sale para 12 planchas?')
        assert '12' in answer.inner_text() and 'largo' in answer.inner_text().lower() and '$' not in answer.inner_text()
        ask('De 4,16 m en terracota')
        assert all(v in answer.inner_text() for v in ('12','4,16','Terracota'))
        assert prime.locator('.mp-prime-history').is_visible()
        assert prime.evaluate('n=>n.scrollWidth<=n.clientWidth+1')
        assert page.evaluate('MP_CHAT_LOG.length') == 6
        prepared = prime.locator('.mp-prime-direct').evaluate("""a=>{
            a.addEventListener('click',event=>event.preventDefault(),{once:true});
            a.click();
            return new URL(a.href).searchParams.get('text');
        }""")
        assert all(t in prepared for t in ['Teja española','Cantidad 12','4,16','Terracota'])
        ask('¿Y qué ancho útil tiene?')
        page.wait_for_function("document.querySelector('#mp-chat-answer').textContent.includes('ancho útil de 0,96 m')")
        old_cart = page.evaluate('JSON.stringify(cart)')
        prime.locator('.mp-review-product').click()
        page.locator('#detailModal.open').wait_for()
        assert not prime.is_visible() and not group.is_visible()
        assert detail.locator('#pq-length').input_value() == '4.16'
        assert detail.locator('#dQty').input_value() == '12'
        assert page.evaluate("getDetailRequest().qty===12 && getDetailRequest().color==='Terracota'")
        assert old_cart == page.evaluate('JSON.stringify(cart)')
        detail.locator('.detail-close').click()
        page.locator('#mp-chat-toggle').click()
        ask('¿Tienes videos?')
        prime.locator('.mp-prime-next button').filter(has_text='Ver videos de este producto').click()
        related = page.locator('.mp-video-group-dialog[open]')
        related.wait_for()
        assert related.locator('.mp-video-card').count()==1 and related.locator('video').count()==0
        related.locator('button').first.click()
        page.locator('#mp-chat-toggle').click()
        ask('¿Hacen envíos?')
        prime.locator('.mp-prime-leave').click()
        assert 'Teja española' in prime.locator('textarea[name=question]').input_value()
        assert not prime.locator('input[name=consent]').is_checked()
        prime.locator('.mp-prime-back').click()
        prime.locator('.mp-prime-reset').click()
        ask('Tengo un techo de 10 metros por 6')
        assert 'una o dos caídas' in answer.inner_text()
        ask('Una caída y los 6 metros son inclinados')
        assert '60 m²' in answer.inner_text()
        prime.locator('.mp-prime-next button').filter(has_text='Teja española').click()
        page.wait_for_function("document.querySelector('#mp-chat-answer').textContent.includes('11 planchas')")
        assert '6,132' in answer.inner_text() and not prime.locator('.mp-review-product').count()
        assert page.evaluate('JSON.stringify(cart)')==old_cart
        assert len(reads)==1
        print('PASS Prime en',width,'px, memoria, ficha, video, consentimiento, cálculo real y revisión de diferencias.')
    prime.locator('.mp-chat-close').click()
    # El visor de una sola foto se abre encima de la biblioteca. Cerrar la foto
    # conserva el filtro y mantiene el fondo inmóvil hasta salir del grupo.
    view(1366,620)
    page.locator('#videos .mp-video-more').click()
    library = page.locator('.mp-video-group-dialog[open]')
    for w,h in [(1366,620),(390,780),(320,568)]:
        view(w,h)
        library.locator('input[type=search]').fill('Acabado')
        library.locator('.mp-library-photo').wait_for()
        assert library.locator('.mp-video-card').count()==1
        assert library.evaluate('n=>n.scrollWidth<=n.clientWidth+1')
        assert library.locator('.mp-video-card').bounding_box()['width']>library.bounding_box()['width']*.70
        library.locator('.mp-library-photo').click()
        photo=page.locator('.mp-material-dialog[open]')
        assert photo.evaluate('n=>n.scrollWidth<=n.clientWidth+1')
        assert not page.locator('#mp-assistant-dock').is_visible()
        photo.locator('.mp-material-close').click()
        assert library.is_visible() and library.locator('input').input_value()=='Acabado'
        library.locator('input').fill('')
    library.locator('button').first.click()
    page.locator('#mp-assistant-dock').wait_for(state='visible')
    print('PASS galería de fotos y videos, filtros y retorno al grupo.')

    # Verificar la portada y el pie sin abrir WhatsApp ni enviar información.
    whatsapp = page.locator('#mp-assistant-dock .mp-assistant-whatsapp')
    for width,height in [(1366,820),(390,780),(320,568)]:
        view(width,height)
        for bottom in (False, True):
            page.evaluate("""bottom => {
                scrollTo({top:bottom ? document.documentElement.scrollHeight : 0,behavior:'instant'});
                return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
            }""", bottom)
            expect(page.locator('#mp-chat')).to_be_hidden()
            expect(whatsapp).to_have_attribute('href','https://wa.me/12025550102?text=Prueba')
            whatsapp.click(trial=True)
            page.locator('#mp-chat-toggle').click(trial=True)
            assert whatsapp.evaluate("""a=>{
                const r=a.getBoundingClientRect();
                const prime=document.querySelector('#mp-chat-toggle').getBoundingClientRect();
                return r.top>=prime.bottom-1 && r.left<prime.right && r.right>prime.left &&
                  r.left>=0 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1 &&
                  a.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
            }"""), (width,bottom)
            if width<821:
                for item in page.locator('#mp-premium-mobile > :is(a,button):visible').all():
                    item.click(trial=True)
        print('PASS botón directo de WhatsApp debajo de Prime en portada y pie a',width,'px.',flush=True)

    # El mapa y los datos publicados deben caber uno al lado del otro sin tapar el enlace final.
    for width,height in [(1440,900),(1366,768),(1024,768),(821,670),(768,1024),(390,780),(320,568)]:
        view(width,height)
        page.evaluate("""async () => {
            await document.fonts.ready;
            scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
            await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        }""")
        footer=page.locator('#pieCorporativo')
        assert footer.locator('.mpi-location-hours').text_content()==sample['location']['hours']
        assert footer.locator('.mpi-location-arrival').text_content()==sample['location']['arrival']
        assert footer.locator('.mpi-location-address').text_content()==sample['location']['address']
        assert footer.locator('a.mpi-location-subtitle').get_attribute('href').startswith('https://www.google.com/maps')
        sizes=footer.evaluate("""f=>{
            const rect=s=>f.querySelector(s).getBoundingClientRect();
            const map=rect('.mpi-location-mini-map'), hours=rect('.mpi-location-hours');
            const columns=[...f.querySelector('.corp-columns').children].map(el=>el.getBoundingClientRect());
            const link=f.querySelector('.corp-footnote a'), box=link.getBoundingClientRect();
            const free=[...f.querySelectorAll('.corp-columns>div,.mpi-location-right,.corp-footnote')].every(n=>n.scrollWidth<=n.clientWidth+1);
            return {height:f.offsetHeight,free, map:[Math.round(map.width),Math.round(map.height)],
               adjacent:['.mpi-location-address','.mpi-location-arrival','.mpi-location-hours'].every(s=>
                 rect(s).left>map.right&&rect(s).width>0&&rect(s).height>0) && hours.top>=map.top-1,
               row:columns.every(r=>Math.abs(r.top-columns[0].top)<1),
               paired:Math.abs(columns[1].top-columns[3].top)<1 && columns[1].right<=columns[3].left,
               text:Math.max(...[...f.querySelectorAll('.corp-columns>div')].map(n=>
                   Math.round(n.lastElementChild.getBoundingClientRect().bottom-n.getBoundingClientRect().top))),
               fit:box.bottom<=innerHeight && link.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2))};
        }""")
        print('Pie de tienda',width,sizes,flush=True)
        assert sizes['adjacent'] and sizes['free'] and sizes['fit'] and min(sizes['map'])>=80
        if width>=1024:
            assert sizes['row']
        if width>=1366:
            assert sizes['height']<325
        if 320<=width<=600:
            assert sizes['paired']
    print('PASS mapa a la izquierda, dirección, llegada y horarios completos a la derecha.',flush=True)

    def check_return(bar, button):
        assert 'Volver a la tienda' in button.inner_text()
        assert bar.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        assert button.evaluate("""el=>{
          const r=el.getBoundingClientRect();
          return r.top>=0 && r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
            r.height>=44 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }""")

    # Proyectos y Catálogo digital se cierran en la misma tienda, sin vaciar el carrito.
    viewer = page.locator('#mpiDigitalViewer')
    back = viewer.locator('#mpiDigitalClose')
    child = page.frame_locator('#mpiDigitalFrame')
    state = 'JSON.stringify([cart,category,subcategory,query,document.querySelector("#searchInput").value])'
    before = page.evaluate(state)
    assert page.evaluate('cart.length') > 0
    for width,height in [(1366,860),(390,780),(320,640)]:
        view(width,height)
        page.evaluate("scrollTo({top:0,behavior:'instant'})")
        origin = page.locator('.mp-home-projects' if width>940 else '.mp-home-toggle')
        origin.click()
        if width<=940:
            page.locator('.mp-menu-projects').click()
        viewer.wait_for()
        child.locator('#proyectos').wait_for()
        assert not child.locator('.topbar').is_visible()
        check_return(viewer.locator('.mpi-digital-viewer-head'),back)
        viewer.locator('#mpiDigitalProducts').click()
        expect(child.locator('#catalogo')).to_be_in_viewport()
        back.click()
        assert not viewer.is_visible() and page.evaluate(state)==before
        assert origin.evaluate("el=>el===document.activeElement")
        page.locator('#catalogo .mp-home-digital').click()
        viewer.wait_for()
        back.click()
        assert not viewer.is_visible() and page.evaluate(state)==before
        print('PASS regresar a la tienda desde proyectos y catálogo sin perder carrito en',width,'px.',flush=True)
    page.goto(base+'/catalogo-digital.html#proyectos',wait_until='domcontentloaded')
    page.wait_for_function("window.MP_PUBLIC_CATALOG?.products?.some(p=>p.id===100)")
    for width,height in [(320,640),(360,780),(768,920),(1366,860)]:
        view(width,height)
        check_return(page.locator('.topbar .wrap'),page.locator('.topbar .catalog-back'))
        page.locator('#projectTabs button').filter(has_text='Cubiertas').click()
        assert page.locator('#projectTabs [aria-pressed="true"]').inner_text()=='Cubiertas'
        assert page.locator('#proyectos').evaluate('n=>n.scrollWidth<=n.clientWidth+1')
    page.locator('#projectPhoto .look-pin').first.click()
    assert 'teja' in group.locator('#mp-family-heading').inner_text().lower()
    group.locator('.mp-family-actions button').click()
    for w,h in [(390,780),(1366,620)]:
        view(w,h)
        fit('#modal .sheet','.sheet-body','.sheet-actions','Catálogo digital')
    page.keyboard.press('Escape')
    assert not page.locator('#modal').is_visible()
    for w,h in [(1366,860),(360,780)]:
        view(w,h)
        if w==360:
            page.goto(base+'/catalogo-digital.html',wait_until='domcontentloaded')
        link = page.locator('.topbar .catalog-back')
        link.wait_for()
        page.evaluate("scrollTo({top:document.body.scrollHeight,behavior:'instant'})")
        check_return(page.locator('.topbar .wrap'),link)
        link.click()
        page.wait_for_url(base+'/')
        page.locator('#inicio').wait_for()
        page.wait_for_function('!!window.MPI_CMS_ACTIVE && !!window.MPPremiumMedia')
        assert page.locator('#inicio h1').count()==1
        print('PASS volver desde el enlace directo del catálogo en',w,'px.',flush=True)
    # Simular la llegada de estados entre la lectura de la caché y el montaje.
    assert page.evaluate("""()=>{
        const h=document.querySelector('#inicio h1');
        document.getElementById('mp-home-stories')?.remove();
        const legacy=document.createElement('div');
        legacy.id='mp-home-stories';
        h.before(legacy);
        h.classList.add('mp-home-stories-heading');
        legacy.append(h);
        window.MPPremiumMedia.storyBar([],()=>{});
        return h.isConnected && document.querySelectorAll('#inicio h1').length===1;
    }""")
    assert not errors,errors
    page.close()
    print('PASS ventanas de productos, cotización, asistente y catálogo digital.',flush=True)
