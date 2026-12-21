"""Ejecutar el refresco del panel con sus scripts reales y respuestas locales."""
import re


def check_panel_navigation(browser, web):
    html = re.sub(r'<script\b[^>]*>.*?</script>', '',
                  (web / 'panel.html').read_text(encoding='utf-8'), flags=re.I | re.S)
    # El panel y la vista previa nunca acceden a la tienda ni al servicio real.
    html = re.sub(r'<link\b[^>]*>', '', html, flags=re.I)
    for width in (390, 1366):
        page = browser.new_page(viewport={'width': width, 'height': 900}, service_workers='block')
        page.set_default_timeout(6000)
        failures = []
        page.on('pageerror', lambda e: failures.append(str(e)))
        url = 'https://panel.example.invalid/panel.html?seccion=mensajes'
        page.route('**/*', lambda r: r.abort())
        page.route(url, lambda r: r.fulfill(content_type='text/html', body=html))
        page.route('https://panel.example.invalid/index.html', lambda r: r.fulfill(
            content_type='text/html', body='<html></html>'))
        page.goto(url)
        for css in ['panel.css', 'admin-panel-polish.css', 'workspace-features.css']:
            page.add_style_tag(path=str(web / css))
        page.add_script_tag(content="""
          const registry = 'brand_content catalog quotes_sales calculators communication custom_sections team_access history_backups'.split(' ');
          const account={id:'demo',role:'owner',active:true,email:'prueba@example.invalid',permissions:{}};
          const disabled=new Set(),pending=[];
          let checks=0,updates=0,backupReads=0;
          const nativeInterval=window.setInterval.bind(window);
          window.setInterval=(fn,ms,...args)=>{
            if(ms===45000){window.tickPanel=fn;return 0}
            return nativeInterval(fn,ms,...args);
          };
          window.addEventListener('mpi:admin-modules-updated',()=>updates++);
          window.MP_CONFIG={};
          window.MP={
            session:null,
            request:async path=>{
              if(path==='/rest/v1/rpc/staff_role'){checks++;return account.role}
              throw Error('Petición inesperada: '+path)
            },
            table:async (name,query)=>{
              if(name==='members')return [structuredClone(account)];
              if(name==='content')return [{revision:7,config:structuredClone(MPI_CMS_DEFAULTS)}];
              if(name==='versions'){backupReads++;return [{id:6,created_at:'2026-12-21T02:00:00Z'}]}
              if(name==='module_registry'){
                const rows=registry.map(module_key=>({module_key,enabled:!disabled.has(module_key),title:module_key}));
                return new Promise(done=>pending.push(()=>done(rows)));
              }
              return [];
            }
          };
        """)
        for file in ['calc-rules', 'cms_shared', 'integrations-defaults', 'panel', 'module-registry',
                     'member-permissions', 'chat-workspace', 'section-order', 'content-forms',
                     'admin-trade-agreements', 'admin-panel-polish']:
            page.add_script_tag(path=str(web / (file + '.js')))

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
        assert page.evaluate('checks===4 && updates===4 && backupReads===1')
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
