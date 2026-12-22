"""Historial y respaldo local de la calculadora unificada. Sin conexión a Supabase."""
import json
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


APP = Path(__file__).resolve().parents[1] / "frontend/preliquidacion-site"
LEGACY = {
    "mode": "importacion",
    "items": [{"name": "Artículo", "sku": "A1", "qty": 1, "unit": 100,
               "vat": 15, "duty": 0, "dutyManual": True}],
    "costs": {"freight": 20, "freightVat": 3, "insurance": 0, "fodinfa": 0,
              "specialRate": 5, "local": 4, "otherLocal": 6, "localVat": 1.5},
    "specialInVatBase": True,
    "vatCredit": True,
    "operation": {"caseName": "Prueba histórica", "operationDate": "2026-12-01"},
    "logistics": [{"name": "Extra", "amount": 2, "treatment": "mas", "rate": 15,
                   "proration": "fob"}],
    "payments": [{"capital": 100, "fee": 1, "isd": 0, "other": 0}],
}

# Las lecturas devuelven copias, para detectar duplicaciones al guardar y reabrir.
MOCK = """
export function createClient(){
 const record={id:'previo',kind:'importacion',name:'Prueba histórica',
               updated_at:'2026-12-01',payload:__LEGACY__};
 const db=new Map([[record.id,record]]);
 const user={id:'prueba'};
 window.writes=[];
 return {
   auth:{onAuthStateChange(){},getUser:()=>({data:{user}}),
         getSession:()=>({data:{session:{user}}})},
   rpc:key=>({data:key==='staff_role'?'editor':{}}),
   from(name){
     if(name==='trade_agreements')return {select(){return this},eq(){return this},order:()=>({data:[]})};
     if(name==='calculator_settings'||name==='import_estimate_retention_settings'){
       return {select(){return this},eq(){return this},single:()=>({data:{retention_days:30,settings:{}}})};
     }
     if(name!=='import_estimates')throw Error(name);
     function save(id,data){
       window.writes.push(id);
       db.set(id,structuredClone({...data,id,updated_at:'2026-12-01'}));
       return {data:{id}};
     }
     return {
       select(){return this},order(){return this},
       limit:()=>({data:structuredClone([...db.values()])}),
       eq:(key,id)=>({single:()=>({data:structuredClone(db.get(id))})}),
       update:data=>({eq:(key,id)=>({select:()=>({single:()=>save(id,data)})})}),
       insert:data=>({select:()=>({single:()=>save('nuevo',data)})})
     };
   }
 };
}
"""


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify(page):
    # CIF 120 + recargo 6 + locales 10 + gasto 2 + comisión 1 = 139.
    # IVA importación 18,90 + flete 3 + locales 1,50 + gasto 0,30 = 23,70.
    expect(page.locator("#insuranceMode")).to_have_value("usd")
    expect(page.locator("#insuranceValue")).to_have_value("0")
    expect(page.locator("#dashCost")).to_have_text("$139,00")
    expect(page.locator("#dashCash")).to_have_text("$162,70")
    expect(page.locator("#surchargeRows input[data-key=amount]")).to_have_value("5")


def open_record(page, record):
    page.locator("#history").click()
    # La barra superior es fija. Centrar la fila detiene el desplazamiento
    # suave del panel antes del clic y deja visible el botón que se va a usar.
    button = page.locator(f'[data-open="{record}"]')
    expect(button).to_be_visible()
    button.evaluate("el => el.scrollIntoView({block:'center',behavior:'instant'})")
    button.click()
    expect(page.locator("#backupStatus")).to_contain_text("Expediente recuperado")
    verify(page)
    if page.locator("#closeHistory").is_visible():
        page.locator("#closeHistory").click()


def run(server):
    base = f"http://127.0.0.1:{server.server_port}/"
    errors = []

    def route(r):
        url = r.request.url
        if url.startswith(base):
            r.continue_()
        elif "/@supabase/supabase-js@" in url:
            r.fulfill(content_type="text/javascript", body=MOCK.replace("__LEGACY__", json.dumps(LEGACY)),
                      headers={"Access-Control-Allow-Origin": "*"})
        else:
            r.abort()

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE"))
        context = browser.new_context(service_workers="block")
        context.route("**/*", route)
        page = context.new_page()
        page.set_default_timeout(7000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("dialog", lambda dialog: dialog.accept())
        page.goto(base)
        try:
            open_record(page, "previo")
        except Exception:
            print("Al recuperar el historial simulado:", page.locator("#msg").text_content(), errors)
            raise
        assert page.evaluate("window.writes") == [], "Abrir un expediente no debe guardarlo."
        for width in (320, 390):
            page.set_viewport_size({"width": width, "height": 840})
            assert page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"), (
                f"El expediente desborda la pantalla de {width} px"
            )
        page.set_viewport_size({"width": 1280, "height": 800})
        page.locator("#save").click()
        page.wait_for_function("window.writes.length===1")
        expect(page.locator("#backupStatus")).to_contain_text("Expediente guardado en Supabase")
        page.locator("#newEstimate").click()
        expect(page.locator("#insuranceMode")).to_have_value("presumptive")
        open_record(page, "previo")
        page.locator("#newEstimate").click()
        page.locator("#restoreJson").set_input_files({
            "name": "respaldo.json", "mimeType": "application/json",
            "buffer": json.dumps({"format": "mega-prime-estimate-v1", "payload": LEGACY}).encode(),
        })
        verify(page)
        assert page.evaluate("window.writes") == ["previo"]
        page.locator("#save").click()
        page.wait_for_function("window.writes.length===2")
        expect(page.locator("#backupStatus")).to_contain_text("Expediente guardado en Supabase")
        assert page.evaluate("window.writes") == ["previo", "nuevo"]
        page.locator("#newEstimate").click()
        open_record(page, "nuevo")
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(APP))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(server)
        finally:
            server.shutdown()
    print("PASS historial y JSON heredados, guardado y reapertura sin duplicar gastos.")
