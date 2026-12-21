"""Ventanas públicas en una tienda aislada con imágenes y formularios simulados."""
from copy import deepcopy


def check_dialogs(browser, base, route, config):
    page = browser.new_page(service_workers="block", reduced_motion="reduce")
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: (print('Error de página',e), errors.append(str(e))))
    sample = deepcopy(config)
    sample['chatbot'] = {'visible':True, 'name':'PRIME', 'greeting':'Hola', 'faq':[]}
    sample['videoLibrary'] = {'visible': True,'title':'Galería de prueba','guideEnabled': False}
    media=[{'id':'1','source':'upload','title':'Acabado terracota','description':'Teja',
            'url':'https://example.test/material.webp','media_kind':'image','published':True},
           {'id':'2','source':'upload','title':'Video','description':'Presentación',
            'url':'uploads/videos/local.mp4','media_kind':'video','published':True}]
    tile = next(p for p in sample['products'] if p['id'] == 100)
    tile['description'] = 'Teja de PVC / ASA de 2,5 mm. Consulta los largos disponibles en cada presentación.'
    tile['presets'][0]['length'] = '7.21, 6.13, 5.41, 4.60, 4.16, 3.79, 3.68, 3.27, 2.41'
    tile['gallery'] = [f'https://example.test/{i}.webp' for i in range(8)]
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
        print(label, stats, flush=True)
        if (not all(stats[key] for key in ['visible', 'separate', 'clickable'])
                or stats['height']<=100 or max(stats['overflow'])>1 or stats['floats'] or stats['nested']):
            errors.append((label, stats))
        return stats

    def view(width,height):
        page.set_viewport_size({"width":width,"height":height})
        page.evaluate("() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")

    def snapshot(key):
        import base64
        from io import BytesIO
        from PIL import Image
        pic=Image.open(BytesIO(page.screenshot(type="jpeg", quality=85)))
        pic.thumbnail((790,600))
        out=BytesIO()
        pic.save(out,format="JPEG",quality=78,optimize=True)
        data=base64.b64encode(out.getvalue()).decode()
        for i in range(0,len(data),6000):
            print("preview_"+key+" "+data[i:i+6000],flush=True)

    view(1366,620)
    page.goto(base+'/',wait_until="domcontentloaded")
    page.wait_for_function("window.MPI_CMS_ACTIVE?.products?.some(p=>p.id===100) && !!window.MP_FAMILY_MODELS")
    page.locator('#mp-assistant-dock').wait_for(state='visible')
    page.evaluate("openDetail(100)")
    group = page.locator('.mp-family-dialog[open]')
    group.wait_for()
    for w,h in [(1366,620),(768,1024),(390,780),(320,568)]:
        view(w,h)
        if w in [1366,390]: snapshot('group'+str(w))
        fit('.mp-family-dialog','.mp-family-grid','.mp-family-footer','Familia')
        assert group.locator('article').count()==1
        row = group.locator('article').bounding_box()
        assert row['width'] > group.bounding_box()['width']*.84
        if w>700:
            assert group.locator('article img').bounding_box()['width']>row['width']*.35
    group.locator('.mp-family-actions button').click()
    page.locator('#detailModal.open').wait_for()
    for w,h in [(1366,620),(1024,600),(820,400),(390,780),(320,568)]:
        view(w,h)
        if w<960:
            for tab in ('gallery','details','quote'):
                page.locator(f'.detail-mobile-tabs [data-panel="{tab}"]').click()
                assert page.locator('#detailContent .detail-panel:visible').count()==1
        if w in [1366,390]: snapshot('detail'+str(w))
        fit('#detailModal .detail-dialog','#detailContent','.detail-action','Ficha')
        assert page.locator('#detailModal .detail-action').count()==1
        if page.locator('#detailModal .detail-action button').count()!=3:
            errors.append('Botones de la teja en '+str(w))
        page.locator('#dNotes').fill('Observaciones de prueba')
        page.locator('#dQty').fill('2')
        page.evaluate("renderDetail()")
        page.locator('#detailModal .detail-dialog > .detail-action').wait_for()
    page.locator('#detailModal .detail-close').click()
    page.locator('#mp-assistant-dock').wait_for(state='visible')
    page.evaluate("openCart()")
    page.locator('#cartModal.mp-cart-ready.open').wait_for()
    assert page.locator('#cartModal .mp-cart-document #mpi85QuotePaper').count()==1
    fit('#cartModal .dialog','.mpi80-content-grid','.mpi78-modal-actions','Carrito vacío')
    page.evaluate("""() => {cart.push({name:'Teja española PVC / ASA',unit:'plancha',qty:2,price:0,
         configuration:{format:'PVC / ASA',length:'6.13',thickness:'2.5',color:'Terracota'}});renderCart()}""")
    for w,h in [(1366,620),(1280,600),(1024,640),(768,1024),(820,400),(390,780),(320,568)]:
        view(w,h)
        tabs=page.locator('#cartModal .mp-cart-tabs')
        if tabs.is_visible():
            tabs.locator('[data-section=items]').click()
        if w in [1366,390]: snapshot('cart'+str(w))
        stats=fit('#cartModal .dialog','.mpi80-content-grid','.mpi78-modal-actions','Carrito')
        if w>=1024:
            left=page.locator('.mpi80-summary').bounding_box()
            right=page.locator('.mp-quote-contact').bounding_box()
            assert right['x']>=left['x']+left['width'] and abs(left['y']-right['y'])<=2
        if tabs.is_visible():
            tabs.locator('[data-section=contact]').click()
            if w==390: snapshot('contact390')
            fit('#cartModal .dialog','.mpi80-content-grid','.mpi78-modal-actions','Contacto')
        page.locator('#quoteSender').fill('Prueba local')
    tabs.locator('[data-section=items]').click()
    page.locator('#quoteInboxSend').click()
    assert page.locator('#quoteContact').is_visible()
    assert page.locator('#quoteSender').input_value()=='Prueba local'
    tabs.locator('[data-section=items]').click()
    page.evaluate('''() => {for(let i=0;i<10;i++)cart.push({...cart[0]});renderCart()}''')
    page.locator('#cartList details summary').first.click()
    fit('#cartModal .dialog','.mpi80-content-grid','.mpi78-modal-actions','Carrito extenso')
    page.locator('#cartModal .mpi78-cart-close-icon').click()
    page.locator('#mp-assistant-dock').wait_for(state='visible')
    page.locator('#mp-chat-toggle').click()
    page.locator('#mp-chat .mp-chat-close').click()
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
    page.goto(base+'/catalogo-digital.html',wait_until='domcontentloaded')
    page.wait_for_function("window.MP_PUBLIC_CATALOG?.products?.some(p=>p.id===100)")
    page.evaluate("openProduct(100)")
    group.locator('.mp-family-actions button').click()
    for w,h in [(390,780),(1366,620)]:
        view(w,h)
        fit('#modal .sheet','.sheet-body','.sheet-actions','Catálogo digital')
    page.locator('#modal .sheet-head .close').click()
    assert not errors,errors
    page.close()
    print('PASS ventanas de productos, cotización, asistente y catálogo digital.',flush=True)
