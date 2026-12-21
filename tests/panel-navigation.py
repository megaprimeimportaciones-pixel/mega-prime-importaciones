"""Ejecutar el refresco del panel con sus scripts reales y respuestas locales."""
import base64
import hashlib
import json
import re
import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import urlsplit


def open_navigation(page):
    """En móvil comprobar el menú que se usa en producción, incluida su apertura táctil."""
    if page.viewport_size['width'] <= 900:
        opener = page.locator('header > .pa-open')
        if opener.get_attribute('aria-expanded') != 'true':
            opener.tap()
        page.locator('#workspace > nav').wait_for(state='visible')


def check_panel_navigation(browser, web):
    html = re.sub(r'<script\b[^>]*>.*?</script>', '',
                  (web / 'panel.html').read_text(encoding='utf-8'), flags=re.I | re.S)
    # El panel y la vista previa nunca acceden a la tienda ni al servicio real.
    html = re.sub(r'<link\b[^>]*>', '', html, flags=re.I)

    def make_context(width, url, failures):
        context = browser.new_context(viewport={'width': width, 'height': 900}, service_workers='block',
                                      has_touch=width==390, is_mobile=width==390)
        context.set_default_timeout(6000)
        context.on('page', lambda tab: tab.on('pageerror', lambda e: failures.append(e.stack or str(e))))
        context.route('**/*', lambda r: r.abort())
        context.route(url, lambda r: r.fulfill(content_type='text/html', body=html))
        context.route('https://panel.example.invalid/index.html', lambda r: r.fulfill(
            content_type='text/html', body='<html></html>'))
        roof = re.sub(r'<script\b[^>]*\bsrc=[^>]*>.*?</script>', '', (web / 'tejas-y-cubiertas-ecuador.html').read_text(),
                      flags=re.I | re.S)
        context.route('**/tejas-y-cubiertas-ecuador.html*',lambda r:r.fulfill(content_type='text/html',body=roof))
        return context

    def mount(page, url, resume=False, user='demo', cloud=False):
        if resume:
            page.reload()
        else:
            page.goto(url)
        styles = re.findall(r'<link[^>]*href="([a-zA-Z0-9_-]+[.]css)', (web / 'panel.html').read_text())
        for css in styles:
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
              if(path==='/storage/v1/object/list/media' && params?.method==='POST' &&
                params.body?.prefix === account.id+'/' && params.body?.limit===100) {
                return [{name:'prueba.mp4',metadata:{size:1048576,mimetype:'video/mp4'}}];
              }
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
                if(MP_CONFIG.url)return rows;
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
        if cloud:
            page.evaluate('''() => {
              MP_CONFIG.url=location.origin;
              MP_CONFIG.anonKey='sb_publishable_mock';
              MP.optimizeDraftFile=async file=>file;
              // Acelerar solo la pausa de escritura del primer equipo.
              const timer=window.setTimeout.bind(window);
              window.setTimeout=(fn,ms,...args)=>timer(fn,window.fastDrafts&&ms===10000?300:ms,...args);
              const request=MP.request;
              MP.request=async (path,params)=>{
                if(path!=='/rest/v1/rpc/panel_drafts')return request(path,params);
                if(!navigator.onLine)throw Error('Sin conexión');
                if(params.method!=='POST'||!MP.session?.access_token)throw Error('Sesión inválida');
                const result=await draftRPC(params.body);
                const changes=params.body.p_payload.changes || [];
                if(result.ok&&changes.some(c=>c.scope==='posts'&&c.files.length))window.sentImage=true;
                return result;
              };
            }''')
        # Montar los editores en el mismo orden que en el panel distribuido.
        scripts = re.findall(r'<script(?: defer)? src="([a-z0-9_-]+[.]js)',(web / 'panel.html').read_text())
        for file in scripts:
            if resume and file=='admin-panel-polish.js':
                page.evaluate("MP.session={user:{id:account.id},expires_at:Date.now()/1000+3600}")
            if file not in {'config.js','connection.js','client.js','connection-panel.js'}:
                page.add_script_tag(path=str(web / file))

    for width in (390, 1366):
        failures = []
        url = 'https://panel.example.invalid/panel.html?seccion=mensajes'
        context = make_context(width, url, failures)
        page = context.new_page()
        mount(page, url)
        def click(key):
            open_navigation(page)
            page.locator(f'#workspace nav button[data-tab="{key}"]').click()

        def nav(label):
            open_navigation(page)
            button = page.locator('#workspace nav button').filter(has_text=label)
            if width == 390:
                button.tap()
            else:
                button.click()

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
        mount(page, url, resume=True)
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
        nav('Editar chatbot')
        refresh()
        verify('faqTab', 'Editar chatbot')
        click('contentTab')
        field = page.locator('#contentForms input:visible').first
        field.focus()
        page.evaluate("window.focusedBefore=document.activeElement")
        refresh()
        assert page.evaluate('focusedBefore.isConnected && document.activeElement===focusedBefore')
        verify('contentTab')
        def check_draft(key, label, selector, value='En edición'):
            def visit():
                if label:
                    nav(label)
                else:
                    click(key)
            print('Verificando',width,key,selector)
            visit()
            target = page.locator(selector).first
            if key == 'inquiriesTab' and width == 390 and not target.is_visible():
                page.locator('.pa-thread').first.tap()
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
        nav('Editar chatbot')
        page.fill('#faqName','Nombre en curso')
        page.evaluate('finishRead();readInFlight')
        assert page.evaluate('revision===7') and page.input_value('#faqName')=='Nombre en curso'
        check_draft('faqTab','Editar chatbot','#faqGreeting')
        assert page.is_checked('#pc-enabled') and not page.is_checked('#pc-allowPrices')
        page.select_option('#pc-tone','formal')
        page.click('.pc-jump')
        page.fill('#pc-question','Hola')
        page.click('.pc-test button[type=submit]')
        page.locator('.pc-log p:not(.pc-visitor)').first.wait_for()
        assert 'desea' in page.locator('.pc-log').inner_text()
        assert page.evaluate("MPPrimeControl.pending().tone==='formal' && !current.chatbot.advisor")
        assert not page.evaluate("JSON.stringify(localStorage).includes('¿Qué material desea cotizar?')")
        print('PASS vista previa local de Prime y precio desactivado por defecto en',width,'px.')
        assert page.evaluate('revision===7')
        page.evaluate('remoteRevision=7')
        check_draft('postsTab',None,'#postBody')
        check_draft('contactsTab',None,'#listName')
        check_draft('contactsTab',None,'#campaignMessage')
        check_draft('inquiriesTab',None,'#inquiries textarea[data-inquiry]')
        assert page.locator('#primeInsights .pi-stats strong').all_text_contents()==['1','1','0','0']
        if width == 390 and not page.locator('#inquiries .pi-coach button:visible').count():
            page.locator('.pa-thread').first.tap()
        page.locator('#inquiries .pi-coach button:visible').first.click()
        assert page.locator('#primeFaqReview input[type=text]').input_value()==''
        page.locator('#primeFaqReview button').filter(has_text='Cancelar').click()
        assert page.evaluate("MPPrimeNewFAQ('¿Consulta de prueba?', 'Respuesta pendiente')")
        assert not page.evaluate("MPPrimeNewFAQ('consulta de prueba', 'Otra respuesta')")
        assert page.locator('#faqRows article textarea').last.input_value()=='Respuesta pendiente'
        assert page.evaluate("!current.chatbot.faq.some(f=>f.answer==='Respuesta pendiente')")
        print('PASS resumen de consultas y nueva pregunta en borrador sin duplicados en',width,'px.')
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
        open_navigation(page)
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
        open_navigation(page)
        page.locator('#paHomeButton').click()
        page.locator('#paHome .pa-gold').wait_for(state='visible')
        assert page.locator('#paHome .pa-gold').inner_text() == 'Retomar borrador'
        assert page.locator('#paHome').evaluate('n=>n.scrollWidth<=n.clientWidth+1')
        if width == 390:
            assert page.locator('#workspace > nav').is_hidden()
            assert page.locator('.pa-bottom').is_visible()
        print('PASS edición, permisos, archivos, notas y navegación en todos los apartados a',width,'px.')
        # Si la sección pierde acceso, cerrarla sin abrir todos los demás módulos.
        click('historyTab')
        page.evaluate("disabled.add('history_backups');undefined")
        refresh()
        verify('contentTab')
        assert page.locator('[data-tab="historyTab"]').evaluate('n => n.hidden')
        page.evaluate("disabled.clear()")
        refresh()
        verify('contentTab')
        click('historyTab')
        page.evaluate("account.role='editor'; account.permissions.manage_posts=false")
        refresh()
        verify('contentTab')
        for key in ['historyTab','postsTab','contactsTab','usersTab']:
            assert page.locator(f'[data-tab="{key}"]').evaluate('n => n.hidden'), key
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
            mount(page, url, resume=reload, user=user)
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
            assert page.input_value('#pc-tone') == 'brief'
            assert page.is_checked('#pc-allowPrices')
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
        page.select_option('#pc-tone','brief')
        page.check('#pc-allowPrices')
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
        assert page.evaluate("!sentConfig.payload.chatbot.advisor")
        brand_field().fill('Segunda edición local')
        nav('Editar chatbot')
        page.locator('#faqTab button').filter(has_text='Guardar respuestas y publicar').click()
        page.wait_for_function('revision===9')
        assert page.evaluate("""sentConfig.payload.chatbot.advisor.tone==='brief'
          && sentConfig.payload.chatbot.advisor.allowPrices && !MPPrimeControl.pending()
          && sentConfig.payload.branding.name==='Marca local' && draft.branding.name==='Segunda edición local'""")
        brand_field().fill('Marca local')
        print('PASS publicación aislada de Prime, preferencias restauradas y otras ediciones intactas en',width,'px.')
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
        mount(page, url, user='autoguardado')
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

    check_cross_device_sync(make_context, mount)


def check_cross_device_sync(make_context, mount):
    """Dos navegadores independientes. Solo el servidor simulado comparte datos."""
    url = 'https://panel.example.invalid/panel.html'
    account = '00000000-0000-4000-8000-000000000123'
    rows, reserved, objects = {}, {}, {}
    failures, uploads = [], []
    png = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=')

    def rpc(body):
        action, payload = body['p_action'], body['p_payload']
        if action == 'read':
            known = payload.get('known', {})
            return {'rows': [
                {k: v for k, v in row.items() if k not in ('data','files') or (not payload.get('summary') and known.get(scope)!=row['token'])}
                for scope, row in rows.items()
            ]}
        if action == 'reserve':
            digest = payload['hash']
            reserved[digest] = payload['size']
            return {'exists': digest in objects}
        if action != 'write':
            failures.append(action)
            raise AssertionError(action)
        changes = payload['changes']
        conflicts = []
        assert 1 <= len(changes) <= 24
        for change in changes:
            previous = rows.get(change['scope'], {})
            if previous.get('token') == change['token']:
                if previous['data']!=change['data'] or previous['files']!=change['files']:
                    conflicts.append(change['scope'])
            elif previous.get('token') != change['base']:
                conflicts.append(change['scope'])
        if conflicts:
            return {'conflicts': conflicts}
        assert len({c['scope'] for c in changes}) == len(changes)
        for c in changes:
            token = str(uuid.UUID(c['token']))
            files = c['files']
            assert all(f['id'] and f['size']==len(objects[f['hash']]) for f in files)
            rows[c['scope']] = {
                'scope':c['scope'], 'token':token, 'data':c.get('data'), 'files':files,
                'empty':c.get('data') is None,
                'expires':(datetime.now(timezone.utc)+timedelta(days=30)).isoformat(),
            }
        return {'ok': True}

    def storage(route):
        req = route.request
        path = urlsplit(req.url).path
        digest = path.split('/')[-1]
        assert req.headers.get('authorization') == 'Bearer prueba-privada'
        if req.method == 'POST':
            assert path == f'/storage/v1/object/panel-drafts/{account}/{digest}'
            # Chromium puede omitir el cuerpo de una solicitud de tipo File.
            if req.post_data_buffer:
                assert req.post_data_buffer == png
            assert reserved[digest] == len(png) and hashlib.sha256(png).hexdigest() == digest
            uploads.append(digest)
            objects[digest] = png
            return route.fulfill(json={'Key': f'panel-drafts/{account}/{digest}'})
        assert req.method == 'GET'
        assert path == f'/storage/v1/object/authenticated/panel-drafts/{account}/{digest}'
        return route.fulfill(content_type='image/png', body=objects[digest])

    def device(width):
        context = make_context(width, url, failures)
        context.expose_function('draftRPC', rpc)
        context.route('**/storage/v1/object/**', storage)
        return context

    def enter_device(context):
        page = context.new_page()
        mount(page, url, user=account, cloud=True)
        page.evaluate("""async () => {
          MP.session={user:{id:account.id},access_token:'prueba-privada',expires_at:Date.now()/1000+3600};
          await enter();
        }""")
        page.wait_for_function('MPDrafts.ready')
        assert not failures, failures
        if not page.is_visible('#postsTab'):
            open_navigation(page)
            page.locator('#workspace nav button[data-tab="postsTab"]').click()
        return page

    def sync(page):
        page.evaluate('async () => {await MPDrafts.sync()}')
        assert page.evaluate('unexpected') == []
        assert not failures, failures

    def check_image(page):
        page.wait_for_function("document.getElementById('statePreviewFile').files.length === 1")
        file = page.eval_on_selector('#statePreviewFile', """async n=>{
          const f=n.files[0];return [f.name,f.type,[...new Uint8Array(await f.arrayBuffer())]];
        }""")
        assert file == ['teja.png','image/png',list(png)], file

    desktop, mobile = device(1366), device(390)
    pc = enter_device(desktop)
    pc.evaluate("window.fastDrafts=true")
    pc.locator('#workspace nav button').filter(has_text='Editar chatbot').click()
    pc.fill('#faqGreeting','Saludo pendiente')
    pc.locator('#workspace nav button[data-tab="postsTab"]').click()
    pc.fill('#postTitle','Feria de construcción')
    pc.fill('#postBody','Desde la computadora')
    pc.locator('#statePreviewFile').set_input_files({'name':'teja.png','mimeType':'image/png','buffer':png})
    pc.wait_for_function("window.sentImage && MPDrafts.safe('posts')")
    assert pc.evaluate('unexpected') == []
    assert 'Desde la computadora' in str(rows.get('posts')), rows.keys()
    assert len(uploads)==1 and 'prueba-privada' not in json.dumps(rows)
    pc.close()

    phone = enter_device(mobile)
    check_image(phone)
    assert phone.input_value('#faqGreeting')=='Saludo pendiente'
    assert phone.input_value('#postTitle')=='Feria de construcción'
    assert phone.input_value('#postBody')=='Desde la computadora'
    mobile.set_offline(True)
    phone.wait_for_function('!navigator.onLine')
    phone.fill('#postBody','Editado sin conexión')
    assert phone.evaluate("MPDrafts.safe('posts')")
    assert 'Editado sin conexión' not in str(rows['posts'])
    mobile.set_offline(False)
    phone.wait_for_function('navigator.onLine')
    sync(phone)
    assert 'Editado sin conexión' in str(rows['posts'])
    assert len(uploads)==1, 'Editar el texto no debe volver a subir la imagen'

    pc = enter_device(desktop)
    check_image(pc)
    assert pc.input_value('#postBody')=='Editado sin conexión'
    # Ambos comenzaron con la misma copia. Una escritura atrasada no puede
    # reponer el texto anterior ni perder lo que todavía se ve en el celular.
    phone.fill('#postBody','Edición simultánea en celular')
    pc.fill('#postBody','Nueva edición de la computadora')
    sync(pc)
    assert 'Nueva edición de la computadora' in str(rows['posts'])
    sync(phone)
    assert 'Nueva edición de la computadora' in str(rows['posts'])
    assert phone.input_value('#postBody')=='Edición simultánea en celular'
    assert phone.is_visible('#mpKeepLocal')
    phone.once('dialog',lambda dialog:dialog.accept())
    phone.click('#mpKeepLocal')
    phone.wait_for_function("document.getElementById('mpDraftStatus').textContent.includes('Borrador sincronizado')")
    assert 'Edición simultánea en celular' in str(rows['posts'])
    assert len(uploads)==1
    phone.close()
    pc.evaluate('async()=>{await MPDrafts.sync(true)}')
    assert pc.is_visible('#mpLoadCloud') and not pc.is_visible('#mpKeepLocal')
    assert pc.input_value('#postBody')=='Nueva edición de la computadora'
    pc.close()
    pc=enter_device(desktop)
    check_image(pc)
    assert pc.input_value('#postBody')=='Edición simultánea en celular'

    # El descarte de un solo editor se propaga a otro navegador sin copias previas.
    pc.once('dialog',lambda dialog:dialog.accept())
    pc.click('#cancelPost')
    sync(pc)
    assert rows['posts']['empty'] and not rows['posts']['files']
    assert len(uploads)==1
    mobile.close()
    mobile = device(390)
    phone = enter_device(mobile)
    assert phone.input_value('#faqGreeting')=='Saludo pendiente'
    assert phone.input_value('#postBody') == ''
    assert phone.eval_on_selector('#statePreviewFile','n=>n.files.length') == 0
    assert not failures, failures
    desktop.close()
    mobile.close()
    print('PASS sincronización privada de PC a celular y regreso, archivo único, reconexión, conflicto y descarte.')
