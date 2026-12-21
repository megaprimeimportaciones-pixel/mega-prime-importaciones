"""Pruebas de navegador en una copia aislada. No usa sesiones ni peticiones de producción."""
import json
import os
import runpy
import subprocess
import sys
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
app = root / "frontend/preliquidacion-site"
canonical = "https://preliquidacion.megaprimeimportaciones.com/"
landing = "calculadora-de-preliquidacion/"
if len(sys.argv) == 2:
    web = Path(sys.argv[1]).resolve()
else:
    scratch = tempfile.TemporaryDirectory()
    web = Path(scratch.name) / "pages"
    subprocess.run([sys.executable, root / "scripts/prepare-pages.py", web], check=True)
assert not list(web.rglob("calculator.mjs")), "La tienda contiene otro motor aduanero."
assert not list((web / "estimador").rglob("*.mjs"))
assert {p.relative_to(web / "preliquidacion-site").as_posix()
        for p in (web / "preliquidacion-site").rglob("*") if p.is_file()
        } == {"index.html", landing + "index.html"}
data = (web / "cms_shared.js").read_text().split("window.MPI_CMS_DEFAULTS =",1)[1]
config = json.JSONDecoder().raw_decode(data.lstrip())[0]
config["whatsapp"] = {
    "visible": True, "number": "12025550101", "primaryId": "main", "welcome": "Prueba",
    "numbers": [{"id": label, "number": "+1202555010"+str(n), "enabled": True}
                for n, label in enumerate(["main","general","quote"], 1)],
    "routes": {"generalId": "general", "quoteId": "quote"}
}
config["chatbot"] = {"visible": True, "name": "Prime", "greeting": "Hola", "faq": []}
modules = "brand_content catalog quotes_sales calculators communication custom_sections team_access history_backups"

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(web)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
errors = []
seen = []

def route(r):
    url = r.request.url
    seen.append(url)
    if url.startswith(base + "/"):
        r.continue_()
    elif url.startswith(canonical):
        # Simular Cloudflare con los archivos reales de la única aplicación.
        path = urlsplit(url).path.lstrip("/")
        resource = (app / path).resolve()
        if resource.is_dir():
            resource = resource / "index.html"
        if app in resource.parents and resource.is_file():
            r.fulfill(path=resource, content_type="text/javascript" if resource.suffix == ".mjs" else None)
        else:
            r.fulfill(status=404)
    elif "/rpc/public_content" in url:
        r.fulfill(json={"config": config, "revision": 44})
    elif "/rest/v1/module_registry" in url:
        r.fulfill(json=[{"module_key": key} for key in modules.split()])
    elif "/rest/v1/mpi_materiales_config" in url:
        r.fulfill(json=[{"config": {}, "revision": 1}])
    elif "/rest/v1/mpi_material_price_settings" in url:
        r.fulfill(json=[{"show_prices": False, "vat_rate": 15}])
    elif "/rest/v1/" in url:
        r.fulfill(json=[])
    elif "/@supabase/supabase-js@" in url:
        r.fulfill(content_type="text/javascript", headers={"Access-Control-Allow-Origin": "*"},
                  body="export function createClient(){return {auth:{onAuthStateChange(){},async getSession(){return {data:{session:null}}}}}}")
    else:
        r.abort()

def check_contact_publishing(browser):
    """El guardado general y el de contactos comparten las rutas de la tienda."""
    page = browser.new_page(service_workers="block")
    page.set_default_timeout(4000)
    failures = []
    page.on("pageerror", lambda exc: failures.append(str(exc)))
    url = "https://panel.example.invalid/panel.html"
    page.route("**/*", lambda r: r.abort())
    page.route(url, lambda r: r.fulfill(content_type="text/html", body="""
        <section id="contentTab"><button id="publish">Guardar y publicar</button>
        <p id="revision"></p><p id="message"></p><div class="editor"></div></section>"""))
    panel = (web / "panel.js").read_text()
    publish = panel[panel.index("function mergePublishedDraft"):panel.index("$('previewFrame').onload")]

    def mount():
        page.add_script_tag(path=str(web / "calc-rules.js"))
        page.add_script_tag(path=str(web / "cms_shared.js"))
        page.add_script_tag(content="""
          const $ = id => document.getElementById(id), run = fn => fn, say = s => $('message').textContent = s;
          const remember = () => dispatchEvent(new Event('mp:draft-changed')), fields = remember, preview = remember;
          const MP_can = () => true;
          // Como JSONB, el servidor simulado ordena las claves y conserva el orden de las listas.
          const persist = row => localStorage.setItem('test.content', JSON.stringify(row, (_, value) =>
            value && typeof value === 'object' && !Array.isArray(value)
              ? Object.fromEntries(Object.entries(value).sort(([a],[b]) => a.length-b.length || a.localeCompare(b)))
              : value));
          const published = () => JSON.parse(localStorage.getItem('test.content'));
          if (!published()) persist({revision:1,config:{...MPI_CMS_DEFAULTS,whatsapp:{
            number:'12025550101',primaryId:'uno',visible:true,welcome:'Hola',
            numbers:['uno','dos','tres'].map((id,i)=>({id,label:id,number:'+1202555010'+(i+1),enabled:true})),
            routes:{generalId:'uno',quoteId:'uno',salesId:'uno',distributorsId:'uno',advisoryId:'tres'}
          }}});
          let {config:current,revision}=published(), draft=structuredClone(current);
          const MP={session:{user:{id:'demo'}},table:async table=>{
            if(table!=='content') throw Error('Consulta inesperada');
            return [published()];
          },request:async(path,{method,body})=>{
            if(path!=='/rest/v1/rpc/publish_content'||method!=='POST'||body.expected_revision!==published().revision)
              throw Error('Publicación inesperada');
            persist({config:body.payload,revision:body.expected_revision+1});
            return published().revision;
          }};
        """)
        page.add_script_tag(content=publish)
        page.add_script_tag(path=str(web / "contact-settings.js"))
        page.evaluate("MP_openContacts()")

    routes = {"general": "dos", "quote": "dos", "sales": "dos", "distributors": "uno", "advisory": "tres"}

    def check_revision(expected):
        state = page.evaluate("published()")
        assert state["revision"] == expected, (page.locator("body").inner_text(), failures)
        wa = state["config"]["whatsapp"]
        assert (wa["primaryId"], wa["number"]) == ("dos", "12025550102")
        for purpose, chosen in routes.items():
            assert wa["routes"][purpose + "Id"] == chosen, wa["routes"]
            assert page.input_value(f"#{purpose}ContactRoute") == chosen, purpose
        assert page.is_checked('#contactRows [data-id="dos"] input[type="radio"]')
        assert state["config"]["branding"]["tagline"] == "Publicado junto con los contactos"
        assert not failures, failures

    page.goto(url)
    mount()
    page.evaluate("draft.branding.tagline='Publicado junto con los contactos'")
    page.check('#contactRows [data-id="dos"] input[type="radio"]')
    for purpose in ("general", "quote", "sales"):
        page.select_option(f"#{purpose}ContactRoute", "dos")
    page.click("#publish")
    check_revision(2)
    page.evaluate("draft.branding.tagline='Aún en borrador'")
    page.fill("#whatsappWelcome", "Buenos días")
    page.click("#mpContactEditor > button")
    check_revision(3)
    assert page.evaluate("draft.branding.tagline") == "Aún en borrador"
    page.reload()
    mount()
    check_revision(3)
    page.evaluate("""() => {
        const old = structuredClone(current);
        old.whatsapp.primaryId='uno';
        old.whatsapp.number='12025550101';
        old.footer.phone='anterior';
        restorePanelDraft({draft:old,revision:2});
    }""")
    assert page.evaluate("revision===3 && draft.whatsapp.primaryId==='dos'")
    assert page.input_value("#whatsappWelcome") == "Buenos días"
    page.select_option("#quoteContactRoute", "")
    page.check('#contactRows [data-id="uno"] input[type="radio"]')
    page.click("#mpContactEditor > button")
    page.reload()
    mount()
    assert page.input_value("#quoteContactRoute") == ""
    assert page.evaluate("MP_CONTACTS.route(current,'quote').id") == "uno"
    assert page.evaluate("MP_CONTACTS.route(current,'general').id") == "dos"
    page.evaluate("current.whatsapp.routes.generalId='tres';MP_openContacts()")
    assert page.input_value("#generalContactRoute") == "tres"
    page.select_option("#generalContactRoute", "uno")
    page.click("#publish")
    assert page.evaluate("published().revision") == 4
    assert "otra sesión" in page.locator(".mp-contact-status").inner_text()
    page.close()
    print("PASS contactos de WhatsApp, publicación general y local, borrador y recarga.")


def check_public_sections(browser):
    """Prueba la portada real con publicaciones simuladas, sin conectar con la tienda."""
    page = browser.new_page(service_workers="block")
    page.set_default_timeout(7000)
    failures = []
    page.on("pageerror", lambda exc: failures.append(str(exc)))
    legacy = "inicio beneficios categorias calculadora catalogo experiencia distribuidores resenas".split()
    keys = "inicio beneficios categorias catalogo videos experiencia distribuidores materiales-y-respaldo mpi-overview mision-vision novedades resenas".split()
    original = {s["key"]: s for s in config["sections"]}
    original.setdefault("calculadora", {"key": "calculadora", "label": "Calculadora", "visible": True})
    old = {**config, "sections": [original[k] for k in legacy],
           "company": {"visible": True, "title": "Empresa", "purposeTitle": "Misión y visión",
                       "mission": "Misión de prueba", "vision": "Visión de prueba"},
           "supplier": {"visible": True, "title": "Respaldo técnico"},
           "indicators": {"visible": True, "title": "Indicadores", "items": []},
           "updates": {"visible": True, "showStories": True, "title": "Estados de prueba"},
           "videoLibrary": {"visible": True, "title": "Biblioteca de prueba"}}
    published = {"config": old, "revision": 45}
    posts = [{"id": f"00000000-0000-4000-8000-00000000000{i}", "title": f"Estado {i}",
              "body": "Prueba local", "published": True} for i in (1, 2)]
    videos = [{"id": "local", "title": "Video de prueba", "source": "upload", "featured": True,
               "url": "uploads/videos/local.mp4", "media_kind": "video", "published": True}]
    page.route("**/*", route)
    page.route("**/rpc/public_content*", lambda r: r.fulfill(json=published))
    page.route("**/rest/v1/posts*", lambda r: r.fulfill(json=posts))
    page.route("**/rest/v1/videos*", lambda r: r.fulfill(json=videos))
    page.route("**/uploads/videos/local.mp4", lambda r: r.fulfill(status=204))

    def ready():
        page.wait_for_function("""() => window.MPSections && window.MPI_CMS_ACTIVE?.videoLibrary?.title ===
            'Biblioteca de prueba' && document.querySelector('#inicio .mp-story-count')?.textContent === '2'""")
        page.locator("#videos .mp-video-card").wait_for(state="visible")

    def check(order, videos_on=True):
        # Esperar también a los módulos que reaccionan al CMS en el siguiente cuadro.
        page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
        snapshot = page.evaluate("""keys => {
            const main = document.querySelector('main');
            const sections = [...document.querySelectorAll('[data-mp-section]')];
            return {
                order: sections.filter(n=>n.parentNode===main).map(n=>n.dataset.mpSection),
                outside: sections.filter(n=>n.parentNode!==main).map(n=>n.dataset.mpSection),
                first: [...main.children].find(n=>n.getClientRects().length)?.dataset.mpSection,
                duplicates: [...keys, 'mp-home-stories','empresa','proveedor'].filter(
                    id=>document.querySelectorAll('#'+id).length>1),
                headings: document.querySelectorAll('#inicio h1').length,
                counters: [...document.querySelectorAll('#inicio .mp-story-count')].map(n=>n.textContent),
                stories: [...document.querySelectorAll('#novedades .mp-story-card strong')].map(n=>n.textContent)
            };
        }""", keys)
        assert not failures, failures
        assert not snapshot["outside"] and not snapshot["duplicates"], snapshot
        assert snapshot["headings"] == 1 and snapshot["counters"] == ["2"], snapshot
        assert snapshot["stories"] == ["Estado 1", "Estado 2"], snapshot
        assert not page.locator("main > #calculadora").count()
        assert page.locator("#videos").is_visible() == videos_on, snapshot
        if not videos_on:
            order = [key for key in order if key != "videos"]
            snapshot["order"] = [key for key in snapshot["order"] if key != "videos"]
        assert snapshot["order"] == order and snapshot["first"] == order[0], snapshot
        if order[0] == "inicio":
            assert page.locator("main > #inicio:first-child").count() == 1

    def apply(data):
        assert page.evaluate("data => window.MPI_APPLY_CMS(structuredClone(data))", data), failures

    page.goto(base + "/", wait_until="domcontentloaded")
    ready()
    normalized = page.evaluate("data => MPSections.normalize(data)", old)
    default = [s["key"] for s in normalized if s["key"] != "calculadora"]
    assert sorted(default) == sorted(keys), default
    assert default[-2:] == ["novedades", "resenas"], default
    assert default[0] == "inicio" and default.index("videos") == default.index("catalogo") + 1
    for _ in range(3):
        check(default)
        assert page.locator("main > #novedades + #resenas").count() == 1
        assert page.locator("main > #novedades").is_visible()
        assert page.locator("main > #catalogo + #videos").count() == 1
        apply(old)
    check(default)
    page.reload(wait_until="domcontentloaded")
    ready()
    check(default)
    assert page.locator("main > #catalogo + #videos").count() == 1

    # El visor abierto debe conservar la publicación y la pausa durante el cambio.
    page.locator("#inicio .mp-story-circle").click()
    dialog = page.locator(".mp-stories-dialog[open]")
    dialog.locator(".mp-story-next").click()
    dialog.get_by_role("button", name="Pausar").click()
    fields = {**original, **{s["key"]: s for s in normalized}}
    custom = "videos resenas novedades mision-vision inicio mpi-overview beneficios materiales-y-respaldo categorias catalogo experiencia distribuidores".split()
    ordered = {**old, "sections": [fields[k] for k in custom + ["calculadora"]]}
    for visible in (True, False, True):
        changed = {**ordered, "videoLibrary": {**old["videoLibrary"], "visible": visible}}
        apply(changed)
        check(custom, visible)
        assert dialog.locator(".mp-stories-position").inner_text() == "2 / 2"
        assert dialog.locator(".mp-stories-details h2").inner_text() == "Estado 2"
        assert dialog.get_by_role("button", name="Continuar").is_visible()
    dialog.get_by_role("button", name="Cerrar estados").click()

    # Cambiar la publicación simulada para distinguirla de la copia en caché.
    published.update(config=ordered, revision=46)
    page.reload(wait_until="domcontentloaded")
    page.wait_for_function("document.querySelector('main > #videos:first-child')")
    ready()
    check(custom)
    page.locator("#videos .mp-video-deferred").click()
    player = page.locator("#videos video").element_handle()
    for _ in range(2):
        apply(ordered)
        check(custom)
        assert player.evaluate("v => v.isConnected && v === document.querySelector('#videos video')"), \
            "Al actualizar la misma publicación se reemplazó el reproductor."
    page.close()
    print("PASS orden público, recarga, estados abiertos y visibilidad de videos.")


def check_review_list(browser):
    """Estado y reseñas simulados en una sesión nueva por cada tamaño de lista."""
    settings = {**config, "updates": {"visible": True, "showStories": True, "title": "Novedades y estados"}}
    posts = [{"id": "00000000-0000-4000-8000-000000000001", "title": "Nuevas tejas españolas",
              "body": "Ya puedes consultar los colores y las medidas en nuestra tienda.", "published": True}]
    for count, width in [(2, 390), (3, 1280), (6, 390), (105, 1280)]:
        page = browser.new_page(viewport={"width": width, "height": 850}, service_workers="block",
                                is_mobile=width == 390, has_touch=width == 390)
        page.set_default_timeout(7000)
        rows = [{"id": f"00000000-0000-4000-8000-{i:012}", "author_name": f"Cliente {i:03}",
                 "rating": 5, "review_text": f"Opinión de prueba número {i}.",
                 "created_at": f"2026-12-21T{23-i//60:02}:{59-i%60:02}:00Z"} for i in range(count)]
        queries = []

        def reviews(r):
            query = dict(parse_qsl(urlsplit(r.request.url).query))
            queries.append(query)
            start = int(query.get("offset", 0))
            r.fulfill(json=rows[start:start + int(query.get("limit", count))])

        page.route("**/*", route)
        page.route("**/rpc/public_content*", lambda r: r.fulfill(json={"config": settings, "revision": 47}))
        page.route("**/rest/v1/posts*", lambda r: r.fulfill(json=posts))
        page.route("**/rest/v1/customer_reviews*", reviews)
        page.goto(base + "/", wait_until="domcontentloaded")
        page.locator("main > #novedades .mp-story-card").filter(has_text=posts[0]["title"]).wait_for()
        page.locator("main > #novedades + #resenas").wait_for()
        cards = page.locator("#reviewsGrid .review-card:visible")
        toggle = page.locator("#reviewsToggle")

        def check_list(size):
            cards.filter(has_text=rows[size - 1]["author_name"]).first.wait_for()
            texts = cards.all_text_contents()
            assert len(texts) == size and all(rows[i]["author_name"] in text for i, text in enumerate(texts)), texts
            boxes = cards.evaluate_all("els => els.map(el => el.getBoundingClientRect().toJSON())")
            if width == 390:
                assert all(abs(a["left"] - b["left"]) < 1 and b["top"] >= a["bottom"]
                           for a, b in zip(boxes, boxes[1:])), boxes
            else:
                a, b = boxes[:2]
                assert abs(a["top"] - b["top"]) < 1 and b["left"] >= a["right"], (a, b)
                if size > 2:
                    assert boxes[2]["top"] >= max(a["bottom"], b["bottom"]), boxes[:3]
            if count > 2:
                assert toggle.evaluate("""el => el.getBoundingClientRect().top >=
                    document.querySelector('#reviewsGrid').getBoundingClientRect().bottom""")

        page.wait_for_function("""mobile => {
            const news = document.querySelector('#novedades')?.getBoundingClientRect();
            const reviews = document.querySelector('#resenas')?.getBoundingClientRect();
            if (!news?.height || !reviews?.height) return false;
            return mobile ? news.bottom <= reviews.top :
                news.right <= reviews.left && Math.abs(news.top - reviews.top) < 2;
        }""", arg=width == 390)
        check_list(2)
        assert len(queries) == 1 and queries[0].get("limit") == "3", queries
        if count == 2:
            assert not toggle.is_visible()
        else:
            assert toggle.get_attribute("aria-expanded") == "false" and "Ver más reseñas" in toggle.text_content()
            toggle.click()
            check_list(count)
            assert [int(q.get("offset", 0)) for q in queries[1:]] == list(range(0, count, 100)), queries
            assert toggle.get_attribute("aria-expanded") == "true"
            assert "Ver menos" in toggle.text_content()
            toggle.click()
            check_list(2)
            assert toggle.get_attribute("aria-expanded") == "false"
        if width == 1280:
            # Al vencer el último estado, las opiniones recuperan el ancho de la tienda.
            grid = page.locator("#reviewsGrid")
            paired = grid.bounding_box()["width"]
            page.locator("#novedades").evaluate("el => {el.hidden=true}")
            page.wait_for_function("width => document.querySelector('#reviewsGrid').clientWidth > width * 1.35", arg=paired)
            check_list(2)
        assert all(q.get("status") == "eq.approved" and q.get("order", "").startswith("created_at.desc")
                   for q in queries), queries
        page.close()
    print("PASS reseñas en PC y móvil, carga a pedido y reducción sin duplicados con 2, 3, 6 y 105 opiniones.")


def check_technical_sheets(browser):
    """Abrir fichas de producto, variante y familia sin salir de la tienda."""
    storage = "https://cwjzokilpccpaziaoktv.supabase.co/storage/v1/object/public/product-documents/products/"

    def sheet(key):
        return {"url": f"{storage}{key}.pdf", "name": f"Ficha {key}.pdf"}

    products = {p["id"]: p for p in config["products"]}
    tile, panel, ceiling, hidden = (products[i] for i in (100, 105, 200, 103))
    settings = {**config, "supplier": {"visible": True, "title": "Materiales y respaldo técnico",
                "image": "assets/mpi-emblem.webp", "technicalUrl": ""},
                "products": [
                    {**tile, "technicalSheet": sheet(100)},
                    {**panel, "presets": [{**p, "technicalSheet": sheet(105)} for p in panel["presets"][:2]]},
                    ceiling, {**hidden, "published": False, "technicalSheet": sheet(103)}],
                "catalogFamilies": [{"category": ceiling["category"], "key": ceiling["subcategory"],
                                     "label": ceiling["name"], "technicalSheet": sheet(200)}]}
    for width in (1366, 390):
        page = browser.new_page(viewport={"width": width, "height": 850}, service_workers="block",
                                is_mobile=width == 390, has_touch=width == 390)
        page.set_default_timeout(7000)
        page.route("**/*", route)
        page.route("**/rpc/public_content*", lambda r: r.fulfill(json={"config": settings, "revision": 48}))
        page.route(sheet(100)["url"] + "*", lambda r: r.fulfill(content_type="application/pdf",
                   headers={"Access-Control-Allow-Origin": "*"}, body=b"%PDF-1.4\n%%EOF"))
        page.add_init_script("""(() => {
            window.renderedSheets = [];
            const pdf = {numPages: 2, destroy() {}, getPage: async n => ({
                getViewport: ({scale}) => ({width:600*scale, height:800*scale}),
                render() { window.renderedSheets.push(n); return {promise:Promise.resolve()}; }
            })};
            window.pdfjsLib = {getDocument: () => ({promise: Promise.resolve(pdf), destroy() {}})};
        })();""")
        page.goto(base + "/", wait_until="domcontentloaded")
        page.wait_for_function("window.MPI_CMS_ACTIVE?.products?.[0]?.technicalSheet?.name === 'Ficha 100.pdf'")
        url = page.url
        page.locator("#proveedor .mp-material-image").click()
        dialog = page.locator("dialog.mp-material-dialog.mp-tech-dialog[open]")
        items = dialog.locator(".mp-tech-item")
        items.first.wait_for()
        assert items.count() == 3, items.all_text_contents()
        for product in (tile, panel, ceiling):
            assert items.filter(has_text=product["name"]).count() == 1, items.all_text_contents()
        assert not items.filter(has_text=hidden["name"]).count()
        with page.expect_response(lambda resp: resp.url.startswith(sheet(100)["url"])):
            items.filter(has_text=tile["name"]).click()
        viewer = dialog.locator(".mp-tech-viewer")
        viewer.locator("canvas").first.wait_for()
        page.wait_for_function("window.renderedSheets.includes(1)")
        assert viewer.locator(".mp-tech-paper").evaluate("e => e.scrollWidth <= e.clientWidth + 1")
        viewer.locator(".mp-tech-plus").click()
        viewer.locator(".mp-tech-scale").filter(has_text="125 %").wait_for()
        viewer.locator(".mp-tech-next").click()
        viewer.locator(".mp-tech-page").filter(has_text="2 / 2").wait_for()
        page.wait_for_function("window.renderedSheets.includes(2)")
        viewer.locator(".mp-tech-back").click()
        items.first.wait_for()
        dialog.locator(".mp-material-close").click()
        dialog.wait_for(state="hidden")
        assert page.url == url and page.context.pages == [page]
        if width == 1366:
            page.goto(base + "/fichas-tecnicas.html", wait_until="domcontentloaded")
            directory = page.locator("#mp-tech-directory .mp-tech-item")
            directory.first.wait_for()
            assert directory.count() == 3, directory.all_text_contents()
        page.close()
    print("PASS fichas técnicas sin duplicados, paginación, regreso y cierre en PC y móvil.")

    # Probar el mismo directorio con dos fichas y con más de tres filas.
    library = [{**tile, "id": i, "name": f"Teja española modelo {i}", "technicalSheet": sheet(i)}
               for i in range(100, 117)]
    page = browser.new_page(viewport={"width": 1366, "height": 850}, service_workers="block")
    page.set_default_timeout(7000)
    page.route("**/*", route)
    catalog = {**settings, "products": library[:2]}
    page.route("**/rpc/public_content*", lambda r: r.fulfill(json={"config": catalog, "revision": 49}))
    page.goto(base + "/fichas-tecnicas.html", wait_until="domcontentloaded")
    cards = page.locator("#mp-tech-directory .mp-tech-item:visible")
    search = page.locator(".mp-tech-search")
    more = page.locator(".mp-tech-more")

    def check_grid(columns, rows):
        cards.nth(columns * rows - 1).wait_for()
        boxes = cards.evaluate_all("els => els.map(e => [e.offsetLeft, e.offsetTop])")
        assert len(boxes) == columns * rows, boxes
        assert len({x for x, y in boxes}) == columns and len({y for x, y in boxes}) == rows, boxes
        assert page.locator(".mp-tech-list").evaluate("e => e.scrollWidth <= e.clientWidth + 1")

    check_grid(2, 1)
    assert not search.is_visible() and not more.is_visible()
    catalog["products"] = library[:5]
    page.reload(wait_until="domcontentloaded")
    search.wait_for()
    assert cards.count() == 5
    catalog["products"] = library
    page.set_viewport_size({"width": 390, "height": 850})
    page.reload(wait_until="domcontentloaded")
    for width, columns in [(390, 1), (800, 2), (1366, 3), (1600, 4)]:
        page.set_viewport_size({"width": width, "height": 850})
        check_grid(columns, 3)
        assert more.is_visible() and search.is_visible()
    search.fill("espanola modelo 116")
    cards.filter(has_text="modelo 116").wait_for()
    assert cards.count() == 1 and not more.is_visible()
    cards.first.click()
    page.locator(".mp-tech-back").click()
    assert search.input_value() == "espanola modelo 116" and cards.count() == 1
    search.fill("")
    check_grid(4, 3)
    more.click()
    cards.nth(16).wait_for()
    assert len(set(cards.all_text_contents())) == cards.count() == len(library)
    assert not more.is_visible()
    cards.last.click()
    page.locator(".mp-tech-back").click()
    assert cards.count() == len(library) and cards.last.evaluate("e => document.activeElement === e")
    page.close()
    print("PASS fichas en 1, 2, 3 y 4 columnas, búsqueda en todo el catálogo y ampliación sin duplicados.")


def check_first_paint(browser):
    """Retener la portada para observar los cuadros previos a la inicialización."""
    flashes = []
    for width, height in [(390, 820), (1366, 860)]:
        page = browser.new_page(viewport={"width":width, "height":height}, service_workers="block",
                                is_mobile=width < 821, has_touch=width < 821)
        page.set_default_timeout(6000)
        page.route("**/*", route)
        held = []
        page.route("**/premium-home.js*", lambda req: held.append(req))
        page.add_init_script(r"""(() => {
          window.startupFrames = {seen:{}, count:0};
          function checkFrame() {
            const state = window.startupFrames;
            if (state.done) return;
            if (document.getElementById('heroFeature')) state.count++;
            const hidden = ['.hero-split > #heroFeature', '.modal', 'dialog', '[role=dialog]',
              '#mpi81-publication-gate', '#notice', '#mp-chat', '.mp-prime-shade', '#mp-home-menu',
              '.mpi-more-panel','#whatsappFloat','#mpi62QuoteQuick','#mpi65BackTop'];
            if (innerWidth <= 820) hidden.push('.benefits','.mpi77-cat-arrow','.mpi77-cat-status');
            for (const el of document.querySelectorAll(hidden.join(','))) {
              const box = el.getBoundingClientRect();
              if (!box.height || !box.width || box.bottom <= 0 || box.top >= innerHeight ||
                  box.right <= 0 || box.left >= innerWidth || getComputedStyle(el).visibility !== 'visible') continue;
              const key = el.id || el.className || el.localName;
              state.seen[key] ??= [Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)];
            }
            requestAnimationFrame(checkFrame);
          }
          requestAnimationFrame(checkFrame);
        })()""")
        page.goto(base + '/', wait_until='commit')
        page.wait_for_function("document.readyState === 'interactive' && startupFrames.count >= 4")
        assert len(held) == 1
        assert page.locator('#inicio .hero-split > #heroFeature').count() == 1
        assert page.locator('#inicio h1').is_visible()
        assert page.locator('#inicio .hero-actions a').is_visible()
        held.pop().continue_()
        page.wait_for_load_state('domcontentloaded')
        toggle = page.locator('#inicio .mp-feature-button')
        toggle.wait_for()
        page.wait_for_function('!!window.MPI_CMS_ACTIVE && !!document.querySelector("#mp-premium-mobile")')
        page.evaluate("() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
        shown = page.evaluate("() => {startupFrames.done=true;return startupFrames.seen}")
        print('Portada inicial', width, 'px, elementos transitorios', shown, flush=True)
        if shown:
            flashes.append((width, shown))
        feature = page.locator('#mp-home-feature #heroFeature')
        guide = page.locator('#mp-feature-info .mp-feature-guide')
        more = page.locator('#inicio .mp-feature-more')
        split = page.locator('#inicio .hero-split')
        assert toggle.get_attribute('aria-expanded') == 'true' and feature.is_visible()
        assert page.locator('#mp-home-feature').evaluate("e => e.scrollWidth <= e.clientWidth + 1")
        assert page.evaluate("scrollY") == 0, "Destacados no debe desplazar la portada al iniciar."
        page.evaluate("document.fonts.ready.then(() => true)")
        background = split.evaluate("e => getComputedStyle(e).backgroundImage")
        assert 'premium-portada.webp' in background and 'linear-gradient' in background
        assert feature.locator('#heroProductImage').evaluate("img => getComputedStyle(img).objectFit") == 'contain'
        assert page.locator("#categories .category:visible").evaluate_all("""cards => cards.length > 0 && cards.every(card => {
            const photo = card.querySelector('.photo'), caption = card.querySelector('.info');
            return getComputedStyle(photo).backgroundSize === 'contain' &&
                photo.getBoundingClientRect().bottom <= caption.getBoundingClientRect().top + 1;
        })"""), f"Las categorías deben mostrar toda la foto sin texto encima a {width} px."
        hero, card = split.bounding_box(), feature.bounding_box()
        assert toggle.evaluate("""button => {
            const b = button.getBoundingClientRect();
            const photo = document.querySelector('#heroMediaFrame').getBoundingClientRect();
            return photo.width > 0 && photo.height > 0 && (b.bottom <= photo.top || b.top >= photo.bottom ||
                b.right <= photo.left || b.left >= photo.right);
        }"""), f"La estrella de Destacados tapa la fotografía a {width} px."
        if width <= 820:
            assert round(card['height']) == 112 and abs(card['y'] - hero['y'] - hero['height']) <= 1, card
        else:
            copy = split.locator('.hero-copy').bounding_box()
            assert (round(card['width']), round(card['height'])) == (440, 270), card
            assert copy['x'] + copy['width'] <= card['x'] and hero['y'] <= card['y'], card
            assert card['y'] + card['height'] <= hero['y'] + hero['height'] + 1, card
        for selector in ('.mp-feature-button', '.mp-feature-more', '#heroOpen', '#heroPrev', '#heroNext', '#heroPause'):
            assert page.locator('#inicio ' + selector).evaluate("""e => {
                const r = e.getBoundingClientRect();
                return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
            }"""), f"El control {selector} está cubierto a {width} px."
        assert not guide.is_visible()
        more.click()
        assert guide.is_visible() and 'ancho útil' in guide.inner_text()
        more.click()
        assert not guide.is_visible() and feature.is_visible()
        toggle.click()
        assert toggle.get_attribute('aria-expanded') == 'false' and not feature.is_visible()
        assert split.evaluate("e => getComputedStyle(e).backgroundImage") == background
        assert abs(split.bounding_box()['height'] - hero['height']) <= 1
        assert page.locator('#heroPause').get_attribute('aria-label') == 'Reanudar carrusel'
        # Una publicación anterior puede no contener todavía el texto complementario.
        assert page.evaluate("""() => {
            const cfg = structuredClone(MPI_CMS_ACTIVE);
            delete cfg.hero.featuredText;
            return MPI_APPLY_CMS(cfg);
        }""")
        assert not feature.is_visible() and toggle.is_visible()
        toggle.click()
        feature.wait_for()
        assert toggle.get_attribute('aria-expanded') == 'true' and 'ancho útil' in guide.text_content()
        assert page.locator('#heroPause').get_attribute('aria-label') == 'Pausar carrusel'
        page.locator('#heroPause').click()
        product = page.locator('#heroProductName')
        first = product.inner_text()
        page.locator('#heroNext').click()
        assert product.inner_text() != first
        page.locator('#heroPrev').click()
        assert product.inner_text() == first
        toggle.click()
        assert toggle.get_attribute('aria-expanded') == 'false' and not feature.is_visible()
        toggle.click()
        assert page.locator('#heroPause').get_attribute('aria-label') == 'Reanudar carrusel'
        assert page.evaluate("""() => {
            const cfg = structuredClone(MPI_CMS_ACTIVE);
            cfg.hero.featuredText = 'Compara los largos disponibles para tu cubierta.';
            window.testPublication = cfg;
            return MPI_APPLY_CMS({...cfg, products: []});
        }""")
        assert not toggle.is_visible() and not feature.is_visible()
        assert page.evaluate('MPI_APPLY_CMS(window.testPublication)')
        more.click()
        assert feature.is_visible() and guide.is_visible()
        assert guide.inner_text() == 'Compara los largos disponibles para tu cubierta.'
        more.click()
        page.locator('#heroNext').press('Escape')
        assert not feature.is_visible() and toggle.evaluate("e => document.activeElement === e")
        if width <= 820:
            button = page.locator('.mp-home-benefits')
            button.click()
            assert page.locator('#mp-home-benefits').is_visible()
            button.click()
            assert not page.locator('#mp-home-benefits').is_visible()
        # Regresar con el catálogo en caché y los scripts sin retención.
        page.unroute("**/premium-home.js*")
        page.evaluate("scrollTo({top:0,behavior:'instant'})")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("!!window.MPI_CMS_ACTIVE && startupFrames.count >= 4")
        shown = page.evaluate("() => {startupFrames.done=true;return startupFrames.seen}")
        print('Recarga', width, 'px, elementos transitorios', shown, flush=True)
        if shown:
            flashes.append((width, 'recarga', shown))
        assert feature.is_visible() and toggle.get_attribute('aria-expanded') == 'true'
        page.close()
    assert not flashes, flashes
    print('PASS portada sin destellos, destacados abiertos al entrar, minimizar y restaurar en celular y computadora.',flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE"))
    check_first_paint(browser)
    check_review_list(browser)
    check_technical_sheets(browser)
    context = browser.new_context(viewport={"width":1280,"height":900}, service_workers="block")
    context.route("**/*",route)
    page = context.new_page()
    page.set_default_timeout(7000)
    page.on("pageerror",lambda e: errors.append(f"{page.url} {e}"))
    def visit(path):
        print("Abriendo", path,flush=True)
        page.goto(base+path,wait_until="domcontentloaded")
        page.wait_for_timeout(250)
        if errors:
            print(errors,flush=True)
    visit("/")
    page.wait_for_function("!!window.MPI_CMS_ACTIVE && typeof window.openCalculator==='function'")
    # Los enlaces se inspeccionan sin abrir WhatsApp ni transmitir datos.
    page.wait_for_function("document.querySelector('#whatsappFloat')?.href.startsWith('https://wa.me/12025550102?')")
    page.evaluate("""() => {
        cart.push({name:'Prueba',qty:1,price:0});
        for (const [id,val] of Object.entries({quoteSender:'Prueba',quoteIdentification:'0000000000',quoteContact:'0900000000'}))
            document.getElementById(id).value=val;
        const consent=document.getElementById('quoteConsent');
        consent.checked=true;
        consent.dispatchEvent(new Event('change',{bubbles:true}));
    }""")
    assert page.locator('#quoteWhatsAppLink').get_attribute('href').startswith('https://wa.me/12025550103?')
    # Solo inspeccionar el texto preparado. Datos ficticios, sin salir del navegador.
    page.wait_for_function("!!document.querySelector('#mp-chat .mp-prime-direct[href]')")
    summary = page.evaluate("""() => {
        const previous = cart;
        const config = MPI_CMS_ACTIVE;
        const old = config.whatsapp.welcome;
        const direct = document.querySelector('#mp-chat .mp-prime-direct');
        const read = a => new URL(a.href).searchParams.get('text');
        const block = event=>event.preventDefault();
        direct.addEventListener('click',block);
        direct.click();
        const custom = read(direct);
        config.whatsapp.welcome = '';
        direct.click();
        const greeting = read(direct);
        direct.removeEventListener('click',block);
        config.whatsapp.welcome=old;
        const base={id:100,name:'Teja española PVC / ASA',price:0,unit:'plancha'};
        const specs={format:'Teja española PVC/ASA',thickness:'2.5',width:'1.05',usefulWidth:'0.96',color:'Terracota'};
        cart=[['3.73',2],['5.48',2],['7.23',5]].map(([length,qty])=>({...base,qty,configuration:{...specs,length}}));
        const before=JSON.stringify(cart);
        const update=()=>document.querySelector('#quoteSender').dispatchEvent(new Event('input',{bubbles:true}));
        update();
        const text=read(document.querySelector('#quoteWhatsAppLink'));
        const intact=before===JSON.stringify(cart);
        cart=previous;
        update();
        return {text,custom,greeting,intact,phone:direct.pathname};
    }""")
    assert summary['custom']=='Prueba' and 'Mega Prime Importaciones' in summary['greeting']
    assert summary['phone']=='/12025550102' and summary['intact']
    text=summary['text']
    assert text.count('Teja española')==1 and text.count('Terracota')==1 and text.count('Prueba')==1
    assert all(x in text for x in ['2,5 mm','1,05 m','3,73 m — 2 planchas','5,48 m — 2 planchas','7,23 m — 5 planchas','Total · 9 planchas'])
    assert 'No indicado' not in text and 'Precio: A cotizar' not in text
    print('PASS WhatsApp con saludo editable y cotización agrupada de 9 planchas sin alterar el carrito.',flush=True)
    # Comprobar el formulario real sin enviar datos a la tienda o al proveedor.
    page.evaluate("""() => {
        window.turnstile={render:()=>0,remove(){},getResponse:()=>'test-token'};
        window.quoteRequests=[];
        window.openCart();
        document.querySelector('#quoteIdentification').value='';
        const original=MP.request;
        MP.request=async (path,options)=>{
            if(path!='/functions/v1/inquiry')return original(path,options);
            quoteRequests.push(options.body);return {ok:true};
        };
    }""")
    assert not page.locator('#quoteInboxSend').is_visible()
    page.locator('#cartModal .pq-next').click()
    assert page.locator('#cartModal .pq-channel input[value=store]').is_checked()
    page.locator('#cartModal .pq-next').click()
    assert not page.locator('#quoteIdentification').is_visible()
    assert page.evaluate("quoteRequests.length===0")
    page.locator('#quoteInboxSend').click()
    page.wait_for_function("document.querySelector('#quoteInboxStatus').innerText.includes('Cotización recibida')")
    assert page.evaluate("quoteRequests.length===1 && quoteRequests[0].kind==='cotizacion' && quoteRequests[0].quote.items[0].quantity===1")
    page.evaluate("closeModal('cartModal');cart.pop()")
    print('PASS carrito de la tienda y registro de cotización sin cédula con servidor simulado.')
    page.evaluate("window.openCalculator()")
    calc=page.frame_locator("#mp-client-calculator iframe")
    card=calc.locator('[data-tipo="wpc_interior"]')
    card.click()
    assert "active" in card.get_attribute("class").split()
    page.locator("#mp-client-calculator > div button").click()
    page.locator("#mp-client-calculator iframe").wait_for(state="detached")
    for product in ("policarbonato-ecuador", "tejas-y-cubiertas-ecuador", "cielo-raso-pvc-ecuador",
                    "paneles-wpc-ecuador", "pisos-spc-y-acabados", "herramientas-y-maquinarias-ecuador"):
        visit("/"+product+".html")
        page.wait_for_function("""() => {
            const links=[...document.querySelectorAll('a[data-mp-quote]')];
            return links.length===2 && links.every(a=>a.href.startsWith('https://wa.me/12025550103?text=') &&
                new URL(a.href).searchParams.get('text'));
        }""")
    print("PASS WhatsApp de atención general y de cotizaciones, carrito y seis páginas comerciales.")
    assert (web / "uploads/products/949545785a0538573e753db1e832de95.webp").read_bytes() == (web / "premium-portada.webp").read_bytes()
    # El visor interno puede tardar en recibir el catálogo del documento principal.
    page.route("**/visor-sin-datos", lambda r: r.fulfill(content_type="text/html",
        body='<iframe src="/catalogo-digital.html?visor=tienda"></iframe>'))
    visit("/visor-sin-datos")
    viewer = page.frame_locator("iframe")
    viewer.locator(".hero-panel").wait_for(state="attached")
    assert viewer.locator(".hero-panel").is_hidden() and viewer.locator("#productGrid .card").count() == 0
    visit("/catalogo-digital.html")
    page.wait_for_function("document.querySelectorAll('#productGrid .card, .mpi-book-page').length>0")
    page.locator("#mpi90CatalogGate").wait_for(state="hidden")
    assert page.locator("#heroImage").evaluate("""img => getComputedStyle(img).objectFit === 'contain' &&
        img.getBoundingClientRect().bottom <= document.querySelector('.hero-overlay').getBoundingClientRect().top + 1""")
    first_photo = page.locator("#catalogo .mp-family-directory-grid img:visible, #productGrid .card-media img:visible").first
    assert first_photo.evaluate("img => getComputedStyle(img).objectFit") == "contain"
    page.get_by_role("button", name="Vista previa", exact=True).click()
    page.route("**/uploads/products/mi-portada.webp", lambda r: r.fulfill(path=web / "premium-cubiertas.webp"))
    for source, expected in [
        ("", "premium-portada.webp"),
        ("/uploads/products/949545785a0538573e753db1e832de95.webp", "premium-portada.webp"),
        ("/uploads/products/mi-portada.webp", "uploads/products/mi-portada.webp"),
    ]:
        page.evaluate("""coverImage => window.dispatchEvent(new MessageEvent('message', {data: {
            type: 'MPI_CATALOG_SYNC', printConfig: {coverImage},
            products: [{id: 100, name: 'Teja de prueba', category: 'Cubiertas', img: 'assets/mpi-emblem.webp'}]
        }}))""", source)
        for paper in ("A4", "A5"):
            page.locator("#mpiBookPaper").select_option(paper)
            cover = page.locator(f'#mpiBookPreview[data-mpi-paper="{paper}"] .mpi-book-cover-photo')
            assert cover.is_visible() and cover.evaluate("img => img.src") == base + "/" + expected, (paper, source)
            assert cover.evaluate("async img => {await img.decode(); return img.naturalWidth > 0}")
    page.keyboard.press("Escape")
    print("PASS fotos completas y vista previa de portada heredada y personalizada en A4 y A5.")
    seen.clear()
    visit("/panel.html")
    assert page.locator("#loginForm").is_visible()
    assert page.locator("#workspace").is_hidden()
    assert not page.locator("#previewFrame").get_attribute("src")
    assert not any("/index.html" in url or "xlsx.full" in url for url in seen)
    suffix = "?origen=pedido%201&destino=https%3A%2F%2Fejemplo.invalid#resumen"
    for path in ("/estimador/", "/preliquidacion.html", "/calculadora-preliquidacion.html",
                 "/preliquidation-site/", "/preliquidacion-site/", "/preliquidacion-site/" + landing):
        seen.clear()
        print("Verificando", path, flush=True)
        page.goto(base + path + suffix, wait_until="commit")
        target = canonical + (landing if path.endswith(landing) else "") + suffix
        page.wait_for_url(lambda url: url == target, wait_until="load")
        if path.endswith(landing):
            assert page.locator("a[href='/']").first.is_visible()
            continue
        page.locator("#login").wait_for(state="visible")
        assert page.locator("#app").is_hidden()
        assert page.locator("#signin").is_visible()
        assert not page.locator("#loginMsg").inner_text().strip()
        page.wait_for_function("document.querySelector('header.hero img').naturalWidth > 0 && "
                               "typeof document.querySelector('#signin').onclick === 'function'")
        assert any(url.startswith(canonical + "calculator.mjs") for url in seen)
        assert not any(any(lib in url for lib in ("xlsx.full","exceljs","jspdf")) for url in seen)
    assert not errors,errors
    check_public_sections(browser)
    check_contact_publishing(browser)
    runpy.run_path(str(root / "tests/store-dialogs.py"))["check_dialogs"](browser, base, route, config)
    runpy.run_path(str(root / "tests/section-order-admin.py"))["check_section_order"](browser, web)
    runpy.run_path(str(root / "tests/panel-navigation.py"))["check_panel_navigation"](browser, web)
    runpy.run_path(str(root / "tests/materiales.py"))["check_materials"](browser, web)
    runpy.run_path(str(root / "tests/material-drafts.py"))["check_material_drafts"](browser, web)
    # Prueba aislada del chat. Ninguna solicitud llega a Turnstile ni a la tienda.
    for width in (390,1366):
        page=browser.new_page(viewport={'width':width,'height':820})
        page.set_default_timeout(5000)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.route('**/*',lambda route: route.abort())
        page.set_content("""<body><footer></footer><script>
        window.MPI_CMS_DEFAULTS={chatbot:{name:'Prime',visible:true,greeting:'Hola',faq:[{question:'¿Tienen tejas?',answer:'Sí, de varios tamaños.'}]},whatsapp:{}};
        window.MP_CONFIG={turnstileSiteKey:'test'};window.turnstile={render:()=>0,remove(){},reset(){},getResponse:()=>'test-token'};
        window.payloads=[];
        window.MP={request:async(path,opt)=>{
            payloads.push(opt.body);
            if(payloads.length===1)await new Promise(done=>window.resumeRequest=done);
            return {ok:payloads.length===2}
        }};
        </script></body>""")
        for module in ['public-integrations.js', 'animated-chatbot.js', 'prime-chat-enhancements.js', 'chat-workspace.js']:
            page.add_script_tag(path=str(web / module))
        page.evaluate("""()=>{window.MPI_CMS_ACTIVE=MPI_CMS_DEFAULTS;dispatchEvent(new Event('mpi:cms-updated'))}""")
        page.wait_for_function("document.querySelector('#mp-chat')?.dataset.mpPrimeEnhanced==='true'")
        page.evaluate('()=>new Promise(done=>requestAnimationFrame(done))')
        page.click('#mp-chat-toggle',timeout=3500)
        page.click('.mp-chat-quick-questions button',timeout=3500)
        assert page.evaluate('MP_CHAT_LOG.length')==2, (errors,page.evaluate('MP_CHAT_LOG'))
        page.fill('#mp-chat [name=name]','Prueba')
        page.fill('#mp-chat [name=contact]','example@example.invalid')
        page.fill('#mp-chat [name=question]','Consulta de prueba')
        page.check('#mp-chat [name=consent]')
        refresh_chat = "()=>dispatchEvent(new Event('mpi:cms-updated'))"
        page.evaluate(refresh_chat)
        assert page.is_visible('#mp-chat')
        assert page.is_checked('#mp-chat [name=consent]')
        assert page.input_value('#mp-chat [name=question]')=='Consulta de prueba'
        page.click('#mp-chat .mp-chat-close')
        page.evaluate(refresh_chat)
        page.click('#mp-chat-toggle')
        assert page.input_value('#mp-chat [name=contact]')=='example@example.invalid'
        assert page.is_checked('#mp-chat [name=consent]')
        page.click('#mp-chat button[type=submit]')
        page.wait_for_function("typeof window.resumeRequest==='function'")
        page.evaluate(refresh_chat)
        assert page.is_disabled('#mp-chat button[type=submit]')
        assert page.is_disabled('#mp-chat [name=question]')
        page.evaluate('()=>window.resumeRequest()')
        page.wait_for_function("!document.querySelector('#mp-chat button[type=submit]').disabled")
        assert page.evaluate('payloads.length===1 && MP_CHAT_LOG.length===2')
        assert page.input_value('#mp-chat [name=question]')=='Consulta de prueba'
        page.click('#mp-chat button[type=submit]')
        assert page.evaluate('payloads.length===2 && JSON.stringify(payloads[0].transcript)===JSON.stringify(payloads[1].transcript) && MP_CHAT_LOG.length===0')
        assert not page.input_value('#mp-chat [name=question]')
        assert 'registrada' in page.inner_text('.mp-chat-form-status')
        assert not errors,errors
        print('PASS',width,'px, borrador y envío durante actualización del CMS, única pregunta y respuesta, reintento, confirmación y borrado del estado local.')
        page.close()
    # El panel se monta sin iniciar sesión real y solo puede consultar el estado simulado.
    for width in (390, 1366):
        page = browser.new_page(viewport={'width': width, 'height': 900})
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/*', lambda r: r.abort())
        page.route('https://panel.example.invalid/**', lambda r: r.fulfill(content_type='text/html',body='<html></html>'))
        page.goto('https://panel.example.invalid/panel.html?seccion=plantilla-whatsapp')
        page.set_content("""<main id="workspace">
        <nav><button data-tab="inquiriesTab"></button></nav>
        <section id="contentTab" hidden><div class="editor"></div></section>
        <section id="inquiriesTab" class="tab"><div id="inquiries"></div></section>
        </main><script>
        const $ = id => document.getElementById(id);
        window.MPI_CMS_DEFAULTS = {};
        const member = {role:'owner'}, MP_CONFIG = {turnstileSiteKey:'test'}, calls = [];
        const button = (text, action) => {
          const b = document.createElement('button'); b.textContent = text; b.onclick = action; return b;
        };
        window.MP_can = () => true;
        const MP = {session:{user:{id:'demo'}}, request:async (path,opts) => {
          calls.push(opts.body.action);
          return {enabled:true,configured:false,automatic:false,canSend:false,last4:'0123',
            latest:{status:'pendiente'},diagnostics:{mode:'off',pendingCount:1,destination:'match',
              sender:true,webhook:true,token:false,template:false,errorCode:null}};
        }};
        </script>""")
        for css in ['panel.css', 'admin-panel-polish.css', 'workspace-features.css']:
            page.add_style_tag(path=str(web / css))
        page.add_script_tag(path=str(web / 'chat-workspace.js'))
        assert not errors, errors
        notices = page.locator('#inquiriesTab > details').first
        page.evaluate("""() => {
          const button = document.querySelector('[data-tab="inquiriesTab"]');
          button.onclick = () => { window.opens = (window.opens || 0) + 1 };
          const modules = () => dispatchEvent(new CustomEvent('mpi:admin-modules-updated',{detail:{enabled:['quotes_sales']}}));
          modules(); modules();
        }""")
        page.locator('.mp-notice-checks').wait_for(state='visible')
        draft = notices.locator('.mp-template-message')
        draft.wait_for(state='visible')
        assert page.evaluate('window.opens') == 1
        assert 'consulta o solicitud de cotización' in draft.inner_text()
        assert draft.inner_text().endswith('panel.html?seccion=mensajes')
        assert draft.evaluate('(el) => el.scrollWidth <= el.clientWidth + 1')
        assert notices.get_by_text('Copiar mensaje', exact=True).is_visible()
        assert 'Envíos en pausa' in notices.inner_text() and '1 aviso pendiente.' in notices.inner_text()
        assert notices.get_by_text('Enviar último aviso pendiente').is_hidden()
        assert notices.evaluate('(el) => el.scrollWidth <= el.clientWidth + 1')
        notices.get_by_text('Actualizar', exact=True).click()
        assert page.evaluate('calls') == ['status','status']
        page.add_script_tag(path=str(web / 'mobile-alerts.js'))
        page.evaluate("""() => {
          window.mobileActions=[];
          let active=false;
          const subscription={endpoint:'https://fcm.googleapis.com/fcm/send/'+'x'.repeat(100),
            toJSON(){return {endpoint:this.endpoint}},async unsubscribe(){active=false}};
          const registration={active:{scriptURL:location.origin+'/mp-alert-worker.js'},
            pushManager:{getSubscription:async()=>active?subscription:null,
              subscribe:async()=>{active=true;return subscription}}};
          Object.defineProperty(window,'Notification',{value:{permission:'granted',requestPermission:async()=>'granted'}});
          Object.defineProperty(window,'PushManager',{value:class {}});
          Object.defineProperty(navigator,'serviceWorker',{value:{getRegistration:async()=>registration}});
          const previous=MP.request;
          MP.request=async(path,opts)=>{
            if(path!=='/functions/v1/mobile-alerts')return previous(path,opts);
            mobileActions.push(opts.body.action);
            return {ok:true,publicKey:btoa(String.fromCharCode(4)+'x'.repeat(64)).slice(0,87),
              last4:'1234',count:active?1:0,enabled:active};
          };
        }""")
        page.click('#mpMobileAlerts summary')
        page.click('#mpMobileEnable')
        page.click('#mpMobileTest')
        assert 'Prueba solicitada' in page.inner_text('#mpMobileAlertsResult')
        page.click('#mpMobileDisable')
        page.locator('#mpMobileEnable').wait_for(state='visible')
        assert page.evaluate('mobileActions') == ['status','subscribe','status','test','status','unsubscribe','status']
        assert page.locator('#mpMobileAlerts').evaluate('(el) => el.scrollWidth <= el.clientWidth + 1')
        print('PASS', width, 'px, activar, probar y desactivar avisos en el panel con navegador simulado.')
        page.evaluate("member.role='editor';dispatchEvent(new Event('mp:permissions'))")
        assert page.locator('#mpMobileAlerts').is_hidden()
        assert notices.is_hidden() and page.locator('.mp-notice-checks').text_content() == ''
        assert not errors, errors
        print('PASS', width, 'px, borrador de WhatsApp, acceso único, pausa y cambio de permisos.')
        page.close()
    browser.close()
server.shutdown()
print("PASS navegador: tienda, WPC, catálogo, panel, seis redirecciones y una sola calculadora de preliquidación.")
