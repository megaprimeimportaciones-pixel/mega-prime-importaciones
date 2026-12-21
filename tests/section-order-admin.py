"""Regresión del orden de la portada. Solo usa el panel local y datos de prueba."""


def check_section_order(browser, web):
    url = 'https://panel.example.invalid/orden.html'
    panel = (web / 'panel.js').read_text(encoding='utf-8')
    publication = panel[panel.index('function mergePublishedDraft'):panel.index("$('previewFrame').onload")]
    page = browser.new_page(viewport={'width': 390, 'height': 844}, service_workers='block')
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('dialog', lambda dialog: dialog.accept())
    page.route('**/*', lambda request: request.abort())
    markup = """
      <!doctype html><html lang="es"><meta charset="utf-8">
      <main id="workspace"><nav><button data-tab="contentTab">Contenido</button></nav><p id="message"></p><section id="contentTab">
        <p id="revision"></p><button id="publish">Guardar y publicar</button>
        <div class="editor"></div>
      </section></main></html>"""
    page.route(url,lambda r:r.fulfill(content_type='text/html',body=markup))

    def mount(direct=False):
        for filename in ['calc-rules.js', 'cms_shared.js', 'integrations-defaults.js']:
            page.add_script_tag(path=str(web / filename))
        page.add_script_tag(content="""
          const $=id=>document.getElementById(id), say=text=>$('message').textContent=text;
          const run=fn=>async()=>{try{await fn()}catch(error){say(error.message)}};
          const remember=()=>dispatchEvent(new Event('mp:draft-changed')), fields=remember, preview=remember;
          const member={role:'owner',active:true};
          window.MP_can=capability=>member.role==='owner'||capability==='edit_content';
          const published=()=>JSON.parse(localStorage.getItem('test.sections'));
          const persist=row=>localStorage.setItem('test.sections',JSON.stringify(row));
          if(!published()){
            const config=structuredClone(MPI_CMS_DEFAULTS);
            config.branding.tagline='Texto público';
            config.visibility.sections={distribuidores:false};
            config.sections.find(s=>s.key==='experiencia').visible=false;
            persist({config,revision:41});
          }
          let {config:current,revision}=published(), draft=structuredClone(current);
          let simulateConflict=false, attempts=0;
          window.MP={
            session:{user:{id:'demo'}},
            table:async table=>{
              if(table!=='content')throw Error('Lectura inesperada en la prueba');
              return [published()];
            },
            request:async(path,{method,body})=>{
              attempts++;
              if(path!=='/rest/v1/rpc/publish_content'||method!=='POST')throw Error('Operación inesperada');
              if(simulateConflict||body.expected_revision!==published().revision)
                throw Error('CONFLICT: otro integrante publicó.');
              persist({config:body.payload,revision:body.expected_revision+1});
              return published().revision;
            }
          };
        """)
        page.add_script_tag(content=publication)
        for filename in ['section-order.js', 'content-forms.js']:
            page.add_script_tag(path=str(web / filename))
        page.evaluate("dispatchEvent(new Event('mp:permissions'))")
        assert not errors, errors
        if not direct:
            page.locator('#mp-open-section-order').click()
        page.locator('#mp-section-order').wait_for(state='visible')

    def order():
        return page.locator('#mp-section-order [data-mp-order-key]').evaluate_all(
            'rows => rows.map(row=>row.dataset.mpOrderKey)')

    def move(direction, key="videos"):
        page.locator(f'[data-mp-order-key="{key}"] [data-mp-move="{direction}"]').click()

    page.goto(url)
    mount()
    original = order()
    assert original[-2:] == ['novedades', 'resenas'], original
    assert 'videos' in original and len(set(original)) == len(original), original
    page.evaluate("draft.branding.tagline='Cambio pendiente del editor'")
    index = original.index('videos')
    delta = 1 if index + 1 < len(original) else -1
    forward, back = ('down', 'up') if delta == 1 else ('up', 'down')
    expected = original.copy()
    expected.insert(index + delta, expected.pop(index))
    move(forward)
    assert order() == expected
    move(back)
    assert order() == original
    move(forward)
    move("up", "novedades")
    expected[-3], expected[-2] = expected[-2], expected[-3]
    assert order() == expected
    assert page.evaluate('attempts') == 0, 'Reordenar por sí solo no debe publicar.'

    # Un conflicto del servidor debe conservar la propuesta para poder revisarla.
    page.evaluate('simulateConflict=true')
    page.locator('#mp-save-order').click()
    assert page.evaluate('attempts===1 && published().revision===41 && revision===41')
    assert order() == expected
    page.evaluate('simulateConflict=false')
    page.locator('#mp-save-order').click()
    page.wait_for_function('revision===42')
    assert page.evaluate('attempts') == 2
    saved = page.evaluate('published().config')
    assert [s['key'] for s in saved['sections'] if s['key'] in original] == expected
    assert saved['visibility']['sections']['distribuidores'] is False
    assert next(s for s in saved['sections'] if s['key'] == 'experiencia')['visible'] is False
    assert saved['branding']['tagline'] == 'Texto público'
    assert page.evaluate('draft.branding.tagline') == 'Cambio pendiente del editor'

    page.set_viewport_size({'width': 1366, 'height': 900})
    page.evaluate("history.replaceState(null,'','?entry=owner&seccion=orden')")
    page.route(url+'?entry=owner&seccion=orden',lambda r:r.fulfill(content_type='text/html',body=markup))
    page.reload()
    mount(direct=True)
    assert order() == expected, 'Al reabrir el editor debe mantenerse el orden publicado.'
    page.evaluate("member.role='editor'; dispatchEvent(new Event('mp:permissions'))")
    shortcut = page.locator('#mp-open-section-order')
    assert page.evaluate("MP_can('manage_visibility') === false")
    assert page.locator('#mp-section-order').count() == 0, errors
    assert shortcut.is_hidden() and shortcut.is_disabled(), 'Un editor sin permiso no puede cambiar el orden.'
    assert page.evaluate('attempts===0 && published().revision===42')
    assert not errors, errors
    page.close()
    print('PASS orden de portada, revisión, permisos y conservación de visibilidad y otros borradores.')
