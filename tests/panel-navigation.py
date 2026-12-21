"""Ejecutar el refresco del panel con sus scripts reales y respuestas locales."""
import re


def check_panel_navigation(browser, web):
    html = re.sub(r'<script\b[^>]*>.*?</script>', '',
                  (web / 'panel.html').read_text(encoding='utf-8'), flags=re.I | re.S)
    # El panel y la vista previa nunca acceden a la tienda ni al servicio real.
    html = re.sub(r'<link\b[^>]*>', '', html, flags=re.I)
    for width in (390, 1366):
        context = browser.new_context(viewport={'width': width, 'height': 900}, service_workers='block',
                                      has_touch=width==390, is_mobile=width==390)
        context.set_default_timeout(6000)
        failures = []
        context.on('page', lambda tab: tab.on('pageerror', lambda e: failures.append(e.stack or str(e))))
        url = 'https://panel.example.invalid/panel.html?seccion=mensajes'
        context.route('**/*', lambda r: r.abort())
        context.route(url, lambda r: r.fulfill(content_type='text/html', body=html))
        context.route('https://panel.example.invalid/index.html', lambda r: r.fulfill(
            content_type='text/html', body='<html></html>'))
        roof = re.sub(r'<script\b[^>]*\bsrc=[^>]*>.*?</script>', '', (web / 'tejas-y-cubiertas-ecuador.html').read_text(),
                      flags=re.I | re.S)
        context.route('**/tejas-y-cubiertas-ecuador.html*',lambda r:r.fulfill(content_type='text/html',body=roof))
        page = context.new_page()
        def mount(resume=False, user='demo'):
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
                  if(name==='content')return [{revision:remoteRevision,config:structuredClone(window.serverConfig||MPI_CMS_DEFAULTS)}];
                  if(name==='versions'){backupReads++;return [{id:6,created_at:'2026-12-21T02:00:00Z'}]}
                  if(name==='module_registry'){
                    const rows=registry.map(module_key=>({module_key,enabled:!disabled.has(module_key),title:module_key}));
                    return new Promise(done=>pending.push(()=>done(rows)));
                  }
                  return [];
                }
              };
              for(const method of ['upload','insert','update','remove','manage']){
                MP[method]=async()=>{unexpected.push(method);throw Error('Escritura inesperada: '+method)};
              }
            """)
            page.evaluate('id=>account.id=id', user)
            # Montar los editores en el mismo orden que en el panel distribuido.
            scripts = re.findall(r'<script src="([a-z0-9_-]+[.]js)',(web / 'panel.html').read_text())
            for file in scripts:
                if resume and file=='admin-panel-polish.js':
                    page.evaluate("MP.session={user:{id:account.id},expires_at:Date.now()/1000+3600}")
                if file not in {'config.js','connection.js','client.js','connection-panel.js'}:
                    page.add_script_tag(path=str(web / file))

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
        assert page.evaluate("![sessionStorage,localStorage].some(store=>JSON.stringify(store).includes('prueba-solo-en-memoria'))")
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
        print('PASS navegación estable, respaldo, permisos, foco y respuestas demoradas en',width,'px.')

        # Una pestaña nueva conserva el origen y el almacenamiento local, pero carece
        # del sessionStorage, del historial y de los controles de la pestaña cerrada.
        def reopen(user='autoguardado', *, reload=False, newer=False):
            nonlocal page
            assert not failures, failures
            assert page.evaluate('unexpected') == []
            if reload:
                page.once('dialog', lambda dialog: dialog.accept() if dialog.type=='beforeunload' else dialog.dismiss())
            else:
                page.close()
                page = context.new_page()
            mount(resume=reload, user=user)
            if not reload:
                assert page.input_value('#postTitle') == ''
                assert page.eval_on_selector('#videoFile', 'n=>n.files.length') == 0
            page.evaluate("""async newer=>{
              if(newer){
                remoteRevision=9;
                window.serverConfig=structuredClone(MPI_CMS_DEFAULTS);
                serverConfig.branding.name='Marca posterior';
              }
              MP.session={user:{id:account.id},expires_at:Date.now()/1000+3600};
              await enter();
            }""", newer)
            release()

        def brand_field():
            click('contentTab')
            page.select_option('#contentForms > select','branding')
            return page.locator('#contentForms .mp-content-compact-text input:visible').first

        def check_restored():
            assert brand_field().input_value() == 'Marca local'
            assert page.evaluate('draft.branding.name !== current.branding.name')
            nav('Editar chatbot')
            assert page.input_value('#faqGreeting') == 'Hola desde el borrador'
            click('roofingTab')
            assert page.input_value('#roofInputs [data-roof-field=title]') == 'Tejas para mi casa'
            assert page.is_enabled('#roofPublish')
            click('postsTab')
            assert page.input_value('#postTitle') == 'Título pendiente'
            assert page.input_value('#postBody') == 'Última tecla'
            assert not page.is_checked('#postPublished')
            nav('Fotos y videos permanentes')
            page.wait_for_function("document.getElementById('videoFile').files.length===1")
            assert page.eval_on_selector('#videoFile', '''async n=>{
                const f=n.files[0];return [f.name,f.type,await f.text()]
            }''') == ['adjunto.png','image/png','contenido local']
            assert page.input_value('#videoTitle') == 'Foto pendiente'

        # Los formularios con su propio botón de guardado siguen siendo independientes.
        reopen('demo')
        click('contactsTab')
        assert page.input_value('#listName') == 'En edición'
        assert page.input_value('#campaignMessage') == 'En edición'
        click('inquiriesTab')
        assert page.locator('#inquiries textarea[data-inquiry]').first.input_value() == 'En edición'
        click('contentTab')
        assert page.input_value('#whatsappWelcome') == 'En edición'
        assert page.input_value('#mpLocationHours') == 'En edición'
        assert 'https://example.invalid/prueba' in page.locator(
            '#socialRows input[type=url]:not([readonly])').evaluate_all('nodes=>nodes.map(n=>n.value)')
        page.select_option('#contentForms > select','branding')
        page.wait_for_function("document.querySelector('#contentForms input[type=file]')?.files[0]?.name==='marca.png'")
        nav('Productos y categorías')
        assert page.locator('.mp-catalog-toolbar select').first.input_value() == 'categories'
        assert page.locator('.mp-catalog-editor label:has-text("Nombre") input').first.input_value() == 'En edición'
        nav('Plantillas y actualizaciones TLC')
        page.wait_for_function("document.getElementById('taTitle').value==='En edición'")
        assert page.input_value('#taAgreement') == '__new__'
        reopen()
        brand_field().fill('Marca local')
        nav('Editar chatbot')
        page.fill('#faqGreeting','Hola desde el borrador')
        click('roofingTab')
        page.fill('#roofInputs [data-roof-field=title]','Tejas para mi casa')
        nav('Fotos y videos permanentes')
        page.fill('#videoTitle','Foto pendiente')
        page.locator('#videoFile').set_input_files(
            {'name':'adjunto.png','mimeType':'image/png','buffer':b'contenido local'})
        page.wait_for_function("MPDrafts.safe('videos') && /guardado/i.test(document.getElementById('mpDraftStatus')?.textContent)")
        click('postsTab')
        page.fill('#postTitle','Título pendiente')
        page.uncheck('#postPublished')
        page.fill('#postBody','Última tecla')
        reopen(reload=True)
        check_restored()
        reopen('otra-cuenta')
        assert brand_field().input_value() != 'Marca local'
        assert page.input_value('#postTitle') == ''
        assert page.eval_on_selector('#videoFile','n=>n.files.length') == 0
        reopen()
        check_restored()

        # Guardar un estado y publicar la marca no debe borrar otros apartados.
        # El servidor simulado devuelve después una marca aún más reciente.
        page.evaluate("""() => {
          const request=MP.request;
          window.savedPosts=[];
          MP.insert=async(name,data)=>{
            if(name!=='posts'){unexpected.push(name);throw Error(name)}
            savedPosts.push(data);
            return [{id:13}];
          };
          MP.request=async(path,params)=>{
            if(path!=='/rest/v1/rpc/publish_content')return request(path,params);
            window.sentConfig=params.body;
            return ++remoteRevision;
          };
        }""")
        click('postsTab')
        page.click('#savePost')
        page.wait_for_function('savedPosts.length===1')
        assert page.evaluate("savedPosts[0].body==='Última tecla' && !savedPosts[0].published")
        click('contentTab')
        page.click('#publish')
        page.wait_for_function('revision===8')
        assert page.evaluate("sentConfig.expected_revision===7 && sentConfig.payload.branding.name==='Marca local'")
        reopen(newer=True)
        assert brand_field().input_value() == 'Marca posterior'
        assert page.input_value('#postTitle') == ''
        nav('Fotos y videos permanentes')
        page.wait_for_function("document.getElementById('videoFile').files.length===1")
        assert page.input_value('#videoTitle') == 'Foto pendiente'
        # Una publicación en otra sesión deja el conflicto visible incluso tras
        # otra recarga. Las claves opcionales del catálogo también se recuperan.
        reopen('conflicto')
        brand_field().fill('Marca en conflicto')
        page.evaluate("draft.catalogColors={Negro:'#223344'};remember()")
        for _ in range(2):
            reopen('conflicto', newer=True)
            assert brand_field().input_value() == 'Marca en conflicto'
            assert page.evaluate("revision===7 && current.branding.name==='Marca posterior'")
            assert page.evaluate("draft.catalogColors.Negro==='#223344'")
            page.evaluate('remember()')
        # Descartar incluye los adjuntos del usuario y respeta las demás cuentas.
        reopen()
        page.wait_for_function("MPDrafts.safe('videos')")
        page.once('dialog',lambda dialog:dialog.accept())
        with page.expect_navigation():
            page.click('#mpDiscardDrafts')
        mount(user='autoguardado')
        page.evaluate("MP.session={user:{id:account.id},expires_at:Date.now()/1000+3600};enter()")
        release()
        assert not page.evaluate("MPDrafts.safe('videos')")
        assert page.input_value('#videoTitle') == ''
        assert page.eval_on_selector('#videoFile','n=>n.files.length') == 0
        assert page.evaluate('''async () => {
            const db=await new Promise(resolve=>{
                const req=indexedDB.open('mpi-panel-files');req.onsuccess=()=>resolve(req.result);
            });
            const keys=await new Promise(resolve=>{
                const req=db.transaction('files').objectStore('files').getAllKeys();
                req.onsuccess=()=>resolve(req.result);
            });
            db.close();
            return keys.every(([prefix])=>!prefix.includes('autoguardado'));
        }''')
        reopen('demo')
        assert page.input_value('#whatsappWelcome') == 'En edición'
        assert page.evaluate('unexpected') == []
        assert not failures, failures
        context.close()
        print('PASS autoguardado local, recarga, cierre, cuentas, archivos y publicación en',width,'px.')
