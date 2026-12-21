"""Ejecutar el refresco del panel con sus scripts reales y respuestas locales."""
import re


def check_panel_navigation(browser, web):
    html = re.sub(r'<script\b[^>]*>.*?</script>', '',
                  (web / 'panel.html').read_text(encoding='utf-8'), flags=re.I | re.S)
    # El panel y la vista previa nunca acceden a la tienda ni al servicio real.
    html = re.sub(r'<link\b[^>]*>', '', html, flags=re.I)
    for width in (390, 1366):
        page = browser.new_page(viewport={'width': width, 'height': 900}, service_workers='block',
                                has_touch=width==390, is_mobile=width==390)
        page.set_default_timeout(6000)
        failures = []
        page.on('pageerror', lambda e: failures.append(e.stack or str(e)))
        url = 'https://panel.example.invalid/panel.html?seccion=mensajes'
        page.route('**/*', lambda r: r.abort())
        page.route(url, lambda r: r.fulfill(content_type='text/html', body=html))
        page.route('https://panel.example.invalid/index.html', lambda r: r.fulfill(
            content_type='text/html', body='<html></html>'))
        roof = re.sub(r'<script\b[^>]*\bsrc=[^>]*>.*?</script>', '', (web / 'tejas-y-cubiertas-ecuador.html').read_text(),
                      flags=re.I | re.S)
        page.route('**/tejas-y-cubiertas-ecuador.html*',lambda r:r.fulfill(content_type='text/html',body=roof))
        def mount(resume=False):
            if resume:
                page.reload()
            else:
                page.goto(url)
            for css in ['panel.css', 'admin-panel-polish.css', 'workspace-features.css']:
                page.add_style_tag(path=str(web / css))
            page.add_script_tag(content="""
              const registry = 'brand_content catalog quotes_sales calculators communication custom_sections team_access history_backups'.split(' ');
              const account={id:'demo',role:'owner',active:true,email:'prueba@example.invalid',permissions:{}};
              const disabled=new Set(),pending=[];
              const unexpected=[]; let remoteRevision=7,checks=0,updates=0,backupReads=0;
              const nativeInterval=window.setInterval.bind(window);
              window.setInterval=(fn,ms,...args)=>{
                if(ms===45000 && fn.name==="syncPanel"){window.tickPanel=fn;return 0}
                return nativeInterval(fn,ms,...args);
              };
              window.addEventListener('mpi:admin-modules-updated',()=>updates++);
              window.MP_CONFIG={};
              window.MP={
                session:null,
                request:async (path,params)=>{
                  if(path==='/rest/v1/rpc/staff_role'){checks++;return account.role}
                  if(path.startsWith('/functions/v1/')&&params?.body?.action==='status')return {};
                  unexpected.push(path);
                  throw Error('Petición inesperada: '+path)
                },
                table:async (name,query)=>{
                  if(name==='members')return query.includes('order=') ?
                    [structuredClone(account),{id:'editor',role:'editor',email:'editor@example.invalid',active:true}] : [structuredClone(account)];
                  if(name==='inquiries')return [{id:10,name:'Ejemplo',status:'pendiente',contact:'ejemplo@example.invalid',question:'Consulta'}];
                  if(name==='videos')return [{id:2,title:'Vídeo',media_kind:'video',url:'https://example.invalid/test.mp4'}];
                  if(name==='content')return [{revision:remoteRevision,config:structuredClone(MPI_CMS_DEFAULTS)}];
                  if(name==='versions'){backupReads++;return [{id:6,created_at:'2026-12-21T02:00:00Z'}]}
                  if(name==='module_registry'){
                    const rows=registry.map(module_key=>({module_key,enabled:!disabled.has(module_key),title:module_key}));
                    return new Promise(done=>pending.push(()=>done(rows)));
                  }
                  return [];
                }
              };
            """)
            # Montar los editores en el mismo orden que en el panel distribuido.
            scripts = re.findall(r'<script src="([a-z-]+[.]js)',(web / 'panel.html').read_text())
            for file in scripts:
                if resume and file=='admin-panel-polish.js':
                    page.evaluate("MP.session={user:{id:'demo'},expires_at:Date.now()/1000+3600}")
                if file not in {'config.js','connection.js','client.js','connection-panel.js'}:
                    page.add_script_tag(path=str(web / file))
                if file == 'calc-rules.js':
                    page.add_script_tag(path=str(web / 'cms_shared.js'))

        mount()
        def click(key):
            page.locator(f'#workspace nav button[data-tab="{key}"]').click()

        def verify(key, selected=None):
            state = page.evaluate("""() => ({
              tabs:[...document.querySelectorAll('#workspace > .tab:not([hidden])')].map(t=>t.id),
              buttons:[...document.querySelectorAll('#workspace nav button.is-current')].map(b=>b.dataset.tab||b.textContent)
            })""")
            assert not failures, failures
            assert state['tabs'] == [key], (width, key, state)
            if selected is None:
                assert state['buttons'] == [key], state
            else:
                assert len(state['buttons']) == 1 and selected in state['buttons'][0], state

        def release():
            page.evaluate('pending.shift()()')

        def refresh():
            page.evaluate('tickPanel()')
            release()

        # Responder tarde a la carga inicial del enlace a mensajes. No perder la elección posterior.
        page.evaluate("""async () => {
          MP.session={user:{id:'demo'},expires_at:Date.now()/1000+3600};
          await enter();
        }""")
        assert not failures, failures
        click('historyTab')
        page.get_by_role('button', name='Restaurar respaldo').wait_for(state='visible')
        verify('historyTab')
        release()
        verify('historyTab')
        for _ in range(3):
            refresh()
            verify('historyTab')
        assert page.evaluate('checks>=4 && updates===4 && backupReads===1')
        # Una recarga de la misma pestaña prioriza el apartado elegido sobre el enlace inicial.
        mount(resume=True)
        page.evaluate('enter()')
        release()
        verify('historyTab')
        # Salir a otra aplicación y volver con la comprobación de sesión vencida.
        page.evaluate('''() => {
          const now=Date.now;
          Object.defineProperty(document,'hidden',{configurable:true,value:true});
          document.dispatchEvent(new Event('visibilitychange'));
          Date.now=()=>now()+60000;
          delete document.hidden;
          document.dispatchEvent(new Event('visibilitychange'));
          Date.now=now;
        }''')
        page.wait_for_function('pending.length===1')
        release()
        verify('historyTab')
        # El último clic debe ganar a una respuesta en vuelo.
        page.evaluate('tickPanel()')
        click('postsTab')
        page.locator('#postTitle').fill('Borrador de prueba')
        release()
        refresh()
        verify('postsTab')
        assert page.locator('#postTitle').input_value() == 'Borrador de prueba'
        assert page.locator('#postTitle').evaluate('n=>document.activeElement===n')
        page.locator('#workspace nav button').filter(has_text='Editar chatbot').click()
        refresh()
        verify('faqTab', 'Editar chatbot')
        click('contentTab')
        field = page.locator('#contentForms input:visible').first
        field.focus()
        page.evaluate("window.focusedBefore=document.activeElement")
        refresh()
        assert page.evaluate('focusedBefore.isConnected && document.activeElement===focusedBefore')
        verify('contentTab')
        # El mismo panel toca el servidor de pruebas tanto en pantalla táctil como con ratón.
        def nav(label):
            button = page.locator('#workspace nav button').filter(has_text=label)
            if width == 390:
                button.tap()
            else:
                button.click()

        def check_draft(key, label, selector, value='En edición'):
            def visit():
                if label:
                    nav(label)
                else:
                    click(key)
            print('Verificando',width,key,selector)
            visit()
            target = page.locator(selector).first
            target.fill(value)
            target.evaluate('n=>{n.focus();window.control=n;if(n.selectionStart!=null)n.setSelectionRange(1,3)}')
            page.evaluate('document.dispatchEvent(new Event("visibilitychange"))')
            refresh()
            verify(key,label)
            assert page.evaluate("""() => control.isConnected && document.activeElement===control &&
              (control.selectionStart===null || (control.selectionStart===1 && control.selectionEnd===3))"""), (key,selector)
            assert target.input_value()==value, (key,selector)
            click('historyTab')
            visit()
            verify(key,label)
            assert target.input_value()==value, (key,selector,target.input_value())

        # Probar una revisión externa con cambios locales. La lectura de permisos continúa.
        page.evaluate('''() => {
          const table=MP.table;
          remoteRevision=8;
          MP.table=(name,query)=>new Promise(resolve=>{
            window.finishRead=()=>resolve(table(name,query));
          });
          window.readInFlight=load(false,true);
          MP.table=table;
        }''')
        page.locator('#workspace nav button').filter(has_text='Editar chatbot').click()
        page.fill('#faqName','Nombre en curso')
        page.evaluate('finishRead();readInFlight')
        assert page.evaluate('revision===7') and page.input_value('#faqName')=='Nombre en curso'
        check_draft('faqTab','Editar chatbot','#faqGreeting')
        assert page.evaluate('revision===7')
        page.evaluate('remoteRevision=7')
        check_draft('postsTab',None,'#postBody')
        check_draft('contactsTab',None,'#listName')
        check_draft('contactsTab',None,'#campaignMessage')
        check_draft('inquiriesTab',None,'#inquiries textarea[data-inquiry]')
        check_draft('usersTab',None,'#inviteName')
        page.locator('#users summary').filter(has_text='Modificar permisos').first.click()
        permission=page.locator('#users details[open] input[type=checkbox]').first
        permission.uncheck()
        click('historyTab')
        click('usersTab')
        refresh()
        assert permission.is_visible() and not permission.is_checked()
        check_draft('recoverySettingsTab','Seguridad y recuperación','#alternateEmail','draft@example.invalid')
        check_draft('roofingTab',None,'#roofInputs [data-roof-field=title]')
        check_draft('videosTab','Fotos y videos permanentes','#videoTitle')
        page.locator('#videoFile').set_input_files({'name':'local.png','mimeType':'image/png','buffer':b'local'})
        nav('Más videos')
        refresh()
        verify('videosTab','Más videos')
        assert page.input_value('#videoTitle')=='En edición'
        assert page.eval_on_selector('#videoFile','n=>n.files[0]?.name')=='local.png'
        page.locator('#videoViewMain').click()
        verify('videosTab','Fotos y videos permanentes')
        click('videoManagementTab')
        pick=page.locator('#videoManagementTab input[type=checkbox]').first
        pick.check()
        click('historyTab')
        click('videoManagementTab')
        refresh()
        verify('videoManagementTab')
        assert pick.is_checked()
        for key,label in [('customerReviewsTab','Reseñas de clientes'),('storyCommentsTab','Comentarios de estados'),
                          ('contentTab','Orden de los apartados')]:
            nav(label)
            refresh()
            verify(key,label)
        click('modulesTab')
        release()
        page.locator('#moduleRegistryList button').first.focus()
        refresh()
        verify('modulesTab')
        assert page.evaluate('!!document.activeElement.closest("#moduleRegistryList")')
        nav('Activar / desactivar apartados')
        switch=page.locator('.mp-visibility-switch button').first
        previous=switch.inner_text()
        switch.click()
        click('historyTab')
        nav('Activar / desactivar apartados')
        refresh()
        verify('publicVisibilityTab','Activar / desactivar apartados')
        assert previous!=switch.inner_text()
        nav('Productos y categorías')
        mode=page.locator('.mp-catalog-toolbar select').first
        mode.select_option('categories')
        page.locator('.mp-catalog-toolbar button').filter(has_text='Añadir categoría').click()
        check_draft('catalogManagerTab','Productos y categorías','.mp-catalog-editor label:has-text("Nombre") input')
        assert mode.input_value()=='categories'
        nav('Plantillas y actualizaciones TLC')
        page.locator('#taUploadDetails summary').click()
        page.select_option('#taAgreement','__new__')
        check_draft('tradeAgreementsTab','Plantillas y actualizaciones TLC','#taTitle')
        assert page.input_value('#taAgreement')=='__new__'
        click('contentTab')
        page.select_option('#contentForms > select','branding')
        check_draft('contentTab',None,'#contentForms .mp-content-compact-text input:visible')
        page.evaluate('remember()')
        logo=page.locator('#contentForms input[type=file]').first
        logo.set_input_files({'name':'marca.png','mimeType':'image/png','buffer':b'local'})
        nav('Orden de los apartados')
        page.select_option('#contentForms > select','branding')
        assert logo.evaluate('n=>n.files[0]?.name')=='marca.png'
        page.evaluate('MP_openContacts()')
        check_draft('contentTab',None,'#whatsappWelcome')
        page.evaluate('MP_openSocialEditor()')
        if not page.locator('#socialRows input[type=url]:not([readonly])').count():
            page.locator('#socialRows button').filter(has_text='Modificar enlace').first.click()
        check_draft('contentTab',None,'#socialRows input[type=url]:not([readonly])','https://example.invalid/prueba')
        page.evaluate('MP_openLocationEditor()')
        page.click('#mpLocationEdit')
        check_draft('contentTab',None,'#mpLocationHours')
        page.evaluate('remember()')
        assert page.input_value('#whatsappWelcome')=='En edición'
        assert page.input_value('#mpLocationHours')=='En edición'
        click('historyTab')
        nav('Administrar calculadora de materiales')
        frame=page.locator('#mpi-material-admin-modal iframe')
        assert frame.is_visible()
        refresh()
        assert frame.is_visible()
        page.locator('#mpi-material-admin-modal button').filter(has_text='Cerrar').click()
        verify('historyTab')
        assert page.evaluate('history.state.mpSection.key')=='historyTab'
        page.click('#changePassword')
        page.fill('#newPassword','prueba-solo-en-memoria')
        page.evaluate('tickPanel()')
        assert page.is_visible('#recovery')
        page.click('#cancelPassword')
        verify('historyTab')
        assert page.input_value('#newPassword')==''
        assert page.input_value('#postTitle')=='Borrador de prueba'
        assert page.input_value('#mpLocationHours')=='En edición'
        assert page.evaluate("!JSON.stringify(sessionStorage).includes('prueba-solo-en-memoria')")
        assert page.evaluate('unexpected')==[]
        print('PASS edición, permisos, archivos, notas y navegación en todos los apartados a',width,'px.')
        # Si la sección pierde acceso, cerrarla sin abrir todos los demás módulos.
        click('historyTab')
        page.evaluate("disabled.add('history_backups');undefined")
        refresh()
        verify('contentTab')
        assert page.locator('[data-tab="historyTab"]').is_hidden()
        page.evaluate("disabled.clear()")
        refresh()
        verify('contentTab')
        click('historyTab')
        page.evaluate("account.role='editor'; account.permissions.manage_posts=false")
        refresh()
        verify('contentTab')
        for key in ['historyTab','postsTab','contactsTab','usersTab']:
            assert page.locator(f'[data-tab="{key}"]').is_hidden(), key
        page.close()
        print('PASS navegación estable, respaldo, permisos, foco y respuestas demoradas en',width,'px.')
