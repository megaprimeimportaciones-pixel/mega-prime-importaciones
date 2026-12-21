"""Probar el administrador de materiales en su iframe real, con respuestas locales."""
from urllib.parse import urlsplit


def check_material_drafts(browser, web):
    origin = 'https://materiales.example.invalid'
    panel = """<meta name="viewport" content="width=device-width,initial-scale=1">
    <div id="workspace"><nav></nav><p id="mpDraftStatus"></p><button id="mpDiscardDrafts"></button></div>
    <script>
      const member={id:'demo',role:'owner'};
      window.MP_CONFIG={url:location.origin};
      window.MPI_CMS_ACTIVE={typography:{}};
      window.MP_can=()=>true;
      window.MP={session:{user:{id:'demo'},access_token:'test-only-do-not-store'},
        request:async path=>path.endsWith('staff_role')?'owner':{}};
      const button=(title,fn)=>{
        const b=document.createElement('button');b.textContent=title;b.onclick=fn;return b;
      };
    </script>
    <script src="/panel-drafts.js"></script>
    <script src="/admin-calculator.js"></script>
    <script>MPDrafts.start()</script>"""
    for width in (390, 1366):
        errors, calls = [], []
        revision, config = 7, {}
        page = browser.new_page(viewport={'width': width, 'height': 850}, service_workers='block',
                                is_mobile=width == 390, has_touch=width == 390)
        page.set_default_timeout(8000)

        def respond(route):
            nonlocal revision, config
            url = urlsplit(route.request.url)
            if url.hostname != 'materiales.example.invalid':
                return route.abort()
            if url.path == '/panel.html':
                return route.fulfill(body=panel, content_type='text/html')
            if url.path in ('/admin-calculator.js', '/panel-drafts.js', '/config.js',
                            '/calculadora-mpi/Calculadora_Mega_Prime_Unificada.html'):
                return route.fulfill(path=str(web / url.path[1:]))
            method = url.path.split('/')[-1]
            if method == 'conexion.json':
                return route.fulfill(json={'url': origin, 'publishableKey': 'sb_publishable_example_test_key'})
            calls.append(method)
            if method == 'mpi_materiales_config':
                return route.fulfill(json=[{'revision': revision, 'config': config}])
            if method == 'mpi_material_prices':
                return route.fulfill(json=[])
            if method == 'mpi_material_price_settings':
                return route.fulfill(json=[{'show_prices': False, 'vat_rate': 15}])
            if method == 'save_mpi_material_calculator':
                sent = route.request.post_data_json
                assert sent['p_expected_revision'] == revision
                config = sent['p_config']
                revision += 1
                return route.fulfill(json={'revision': revision})
            return route.abort()

        page.route('**/*', respond)
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('dialog', lambda dialog: dialog.accept())
        page.goto(origin + '/panel.html')
        frame = page.frame_locator('#mpi-material-admin-modal iframe')

        def open_editor():
            page.get_by_role('button', name='Administrar calculadora de materiales').click()
            frame.locator('#mpiFields input').first.wait_for()

        open_editor()
        assert not page.evaluate("MPDrafts.safe('materials')")
        initial = list(calls)
        frame.locator('#mpiNav').get_by_role('button', name='Cubiertas', exact=True).click()
        frame.locator('#mpiFields').get_by_role('button', name='Añadir modelo', exact=True).click()
        model = frame.locator('#mpiFields fieldset').last.locator('input').first
        model.fill('Teja de prueba')
        assert page.evaluate("MPDrafts.safe('materials')")
        assert 'test-only-do-not-store' not in page.evaluate('JSON.stringify(localStorage)')
        assert calls == initial
        page.get_by_role('button', name='Cerrar', exact=True).click()
        open_editor()
        assert model.input_value() == 'Teja de prueba'
        page.reload()
        open_editor()
        assert model.input_value() == 'Teja de prueba'
        frame.locator('#mpiPublish').click()
        frame.locator('#mpiMessage').filter(has_text='publicados').wait_for()
        assert not page.evaluate("MPDrafts.safe('materials')")
        model.fill('Segunda edición')
        revision += 1
        page.reload()
        open_editor()
        assert model.input_value() == 'Segunda edición'
        assert frame.locator('#mpiPublish').is_disabled()
        frame.locator('#mpiDiscardDraft').click()
        frame.locator('#mpiPublish:enabled').wait_for()
        assert not page.evaluate("MPDrafts.safe('materials')")
        assert calls.count('save_mpi_material_calculator') == 1 and not errors, (calls, errors)
        page.close()
        print('PASS calculadora de materiales, cierre, recarga, publicación, conflicto y descarte a', width, 'px.')
