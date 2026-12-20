"""Pruebas de navegador en una copia aislada. No usa sesiones ni peticiones de producción."""
import json
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

web = Path(__file__).resolve().parents[1] / "frontend"
data = (web / "cms_shared.js").read_text().split("window.MPI_CMS_DEFAULTS =",1)[1]
config = json.JSONDecoder().raw_decode(data.lstrip())[0]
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

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, executable_path=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE"))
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
    page.evaluate("window.openCalculator()")
    calc=page.frame_locator("#mp-client-calculator iframe")
    card=calc.locator('[data-tipo="wpc_interior"]')
    card.click()
    assert "active" in card.get_attribute("class").split()
    page.locator("#mp-client-calculator > div button").click()
    page.locator("#mp-client-calculator iframe").wait_for(state="detached")
    visit("/catalogo-digital.html")
    page.wait_for_function("document.querySelectorAll('#productGrid .card, .mpi-book-page').length>0")
    seen.clear()
    visit("/panel.html")
    assert page.locator("#loginForm").is_visible()
    assert page.locator("#workspace").is_hidden()
    assert not page.locator("#previewFrame").get_attribute("src")
    assert not any("/index.html" in url or "xlsx.full" in url for url in seen)
    for path in ["/estimador/","/preliquidacion-site/"]:
        seen.clear()
        visit(path)
        assert page.locator("#login").is_visible()
        assert page.locator("#app").is_hidden()
        assert page.locator("#signin").is_visible()
        assert not page.locator("#loginMsg").inner_text().strip()
        page.wait_for_function("document.querySelector('header.hero img').naturalWidth > 0")
        assert not any(any(lib in url for lib in ("xlsx.full","exceljs","jspdf")) for url in seen)
    assert not errors,errors
    browser.close()
server.shutdown()
print("PASS navegador: tienda, WPC, catálogo, panel y acceso a las dos calculadoras aduaneras.")
