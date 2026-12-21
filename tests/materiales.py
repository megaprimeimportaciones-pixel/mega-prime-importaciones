"""Integración de la calculadora pública en Chromium. Todo el tráfico está interceptado."""
import os
import re
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright

origin = "https://tienda.example.invalid"
filename = "Calculadora_Mega_Prime_Unificada.html"
url = origin + "/calculadora-mpi/" + filename + "?web&materials=1"


def serve(route, html):
    path = urlsplit(route.request.url).path
    if route.request.url == url:
        route.fulfill(path=html, content_type="text/html; charset=utf-8")
    elif path == "/calculadora-mpi/conexion.json":
        route.fulfill(json={"url": origin, "publishableKey": "sb_publishable_calculadora_pruebas"})
    elif path == "/rest/v1/rpc/public_content":
        route.fulfill(json={"config": {"whatsapp": {"number": "12025550101"}}})
    elif path == "/rest/v1/mpi_materiales_config":
        route.fulfill(json=[{"revision": 1, "config": {"outputNames": {"MPI00053": "Piso SPC"}}}])
    elif path == "/rest/v1/mpi_material_price_settings":
        route.fulfill(json=[{"show_prices": False, "vat_rate": 15}])
    else:
        route.abort()


def message(page, selector):
    # Leer el mensaje preparado sin abrir WhatsApp.
    link = urlsplit(page.locator(selector).get_attribute("href") or "")
    assert link.hostname == "wa.me" and link.path == "/12025550101", link
    return parse_qs(link.query)["text"][0]


def materials(page, alerts):
    find = page.locator

    def select(family):
        find(f'[data-tipo="{family}"]').click()

    def field(name, room=0):
        return find("#ambientes .room").nth(room).locator(f'[data-campo="{name}"]')

    def calculate(*expected):
        find(".calc-btn").click()
        assert not alerts and find("#results").is_visible() and find("#imprimir").is_enabled(), alerts
        data = find("#resBody tr").evaluate_all(
            "rows => rows.map(r=>[r.cells[0].innerText, r.cells[2].innerText])")
        quantities = {int(code[3:]): qty for code, qty in data}
        assert len(quantities) == len(data) > 0, data
        assert not re.search("NaN|Infinity|undefined", str(data)), data
        for code, value in expected:
            assert re.match(rf"^{value}(?![\d.,])", quantities[code]), (code, value, data)
        return quantities

    # La clave es la variante comercial. Cada par indica código MPI y cantidad de planchas.
    for family, cases in {
        "tumbado_gypsum": {"regular_12": (1, 8), "exterior_12": (2, 8), "regular_58": (3, 8),
                           "humedad_12": (4, 8), "humedad_58": (5, 8)},
        "pared_doble": {"light_12": (1, 15), "fire_c_12": (6, 15), "fire_x_58": (7, 15),
                         "RH_12": (4, 15), "RH_58": (5, 15)},
        "pared_una_cara": {"light_12": (1, 8), "RH_12": (4, 8), "RH_58": (5, 8)},
        "pegado_plancha": {"regular": (1, 8), "humedad": (4, 8)},
        "cielo_estructura": {"2x4": (23, 29)},
        "marmoleado": {"2.44": (51, 9), "2.9": (52, 7)},
    }.items():
        select(family)
        field("area").fill("20")
        if field("altura").is_visible():
            field("altura").fill("2.44")
        for variant, product in cases.items():
            find(f'#v_{family} [data-v="{variant}"]').click()
            calculate(product)
            if family == "pared_doble" and variant == "RH_58":
                assert find("#sepBtn_0610").is_disabled() and find("#sepBtn_0407.active").count()

    select("fibrocemento")
    field("area").fill("20")
    field("altura").fill("2.44")
    for sep, screws in [("0610", 500), ("0407", 600), ("0305", 700)]:
        find("#sepBtn_" + sep).click()
        calculate((34, 8), (37, screws))
    find("#sepBtn_0610").click()
    tracks = []
    for height, area in [("3.66", "36.6"), ("3.67", "36.7")]:
        field("altura").fill(height)
        field("area").fill(area)
        tracks.append(int(calculate()[36].split()[0]))
    assert tracks == [21, 25], tracks

    select("cielo_pvc")
    field("area").fill("16")
    calculate((42, 11))
    field("usarLargoPVC").check()
    field("largoPVC").fill("4")
    assert 44 not in calculate((42, 16), (73, 128))
    find('#v_cielo_pvc [data-v="0.30"]').click()
    calculate((56, 14))
    field("area").fill("24")
    field("largoPVC").fill("6")
    calculate((44, 1))

    for family, widths in [("wpc_interior", [("16_", 45, 27), ("195_", 46, 22)]),
                            ("wpc_exterior", [("", 50, 20)])]:
        select(family)
        field("wpcModo").select_option("ml")
        field("area").fill("4")
        field("altura").fill("2.9")
        for prefix, code, count in widths:
            for mode in ["mecanica", "adhesiva"]:
                find(f'#v_{family} [data-v="{prefix}{mode}"]').click()
                extras = [(13, count * 3), (47, count * 3), (48, count * 9)] if mode == "mecanica" else [(49, 2)]
                items = calculate((code, count), *extras)
                assert (48 in items, 49 in items) == (mode == "mecanica", mode == "adhesiva")
        field("wpcModo").select_option("m2")
        field("area").fill("11.6")
        calculate((code, count))
        field("area").fill("14")
        field("altura").fill("3.5")
        find(".calc-btn").click()
        assert alerts and find("#results").is_hidden() and find("#imprimir").is_disabled()
        assert re.search("panel|altura|empalme", alerts.pop(), re.I)

    select("spc")
    find("#agregarAmbiente").click()
    for i, (length, width) in enumerate([("4", "3"), ("3", "1")]):
        field("largo", i).fill(length)
        field("ancho", i).fill(width)
        field("bordes", i).select_option("ninguno")
    # 15 m² en conjunto, sin redondear por ambiente ni incluir bordes no solicitados.
    assert set(calculate((53, 7))) == {53}
    quote = message(page, "#materialWhatsApp")
    assert "Piso SPC" in quote and "7" in quote and "caja" in quote.lower(), quote
    field("bordes").select_option("medido")
    field("longitud").fill("14.8")
    calculate((53, 7), (54, 7), (55, 44))
    field("longitud").fill("0")
    assert find("#results").is_hidden() and find("#imprimir").is_disabled()


def roofs(page):
    find = page.locator

    def calculate(count):
        find("#r45Reviewed").check()
        find("#r45Calculate").click()
        if count is None:
            assert find("#roofOutput").is_hidden() and find("#r45Print").is_disabled()
            return
        assert find("#roofOutput").is_visible() and find("#r45Print").is_enabled(), find("#r45Status").inner_text()
        quantities = find("#r45Result tbody tr").evaluate_all(
            "rows=>rows.filter(r=>r.cells[1].innerText==='planchas').map(r=>Number(r.cells[2].innerText))")
        assert sum(quantities) == count, (count, quantities)

    find('[data-tipo="cubiertas"]').click()
    find("#r45Project").fill("Prueba local")
    find('[data-template="4"]').click()
    for name, val in (("Length", "10"), ("Width", "6"), ("Ridge", "4"), ("Rise", "1")):
        find("#r45Hip" + name).fill(val)
    find("#r45HipConfirm").check()
    find("#r45BuildHip").click()
    calculate(36)
    find("#r45HipLength").fill("12")
    assert not find("#r45HipConfirm").is_checked()
    find("#r45HipConfirm").check()
    calculate(None)  # Las medidas nuevas invalidan los cuatro faldones anteriores.
    find("#r45BuildHip").click()
    calculate(40)
    assert "Prueba local" in message(page, "#r45WhatsApp")

    find('[data-template="1"]').click()
    find("#r45ReplaceOK").click()
    find('[data-k="shape"]').select_option("triangle")
    for key, val in [("base", "6"), ("run", "4"), ("slope", "1")]:
        find(f'[data-k="{key}"]').fill(val)
    calculate(7)
    find("#r45Reserve").fill("5")
    calculate(8)  # Redondear la reserva una sola vez, aunque haya cuatro largos.
    find("#r45Reserve").fill("0")
    find('[data-k="shape"]').select_option("rectangle")
    find('[data-k="base"]').fill("11.4")
    calculate(12)
    assert "4,161" in find("#r45Result").inner_text()
    find("#roofVariants button").filter(has_text="Roma").click()
    calculate(12)
    assert "4,264" in find("#r45Result").inner_text()
    for model in ["1080", "T1130"]:
        find("#roofVariants button").filter(has_text=model).click()
        calculate(None)  # El perfil sin ficha no debe heredar los largos de otro modelo.


def check_materials(browser, web):
    html = web / "calculadora-mpi" / filename if web.is_dir() else web
    page = browser.new_page(service_workers="block")
    page.set_default_timeout(5000)
    errors, alerts = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda dialog: (alerts.append(dialog.message), dialog.dismiss()))
    page.route("**/*", lambda route: serve(route, html))
    page.goto(url)
    page.wait_for_function("!document.querySelector('.container').inert")
    page.add_style_tag(content="*{scroll-behavior:auto!important;animation:none!important;transition:none!important}")
    materials(page, alerts)
    page.set_viewport_size({"width": 390, "height": 844})
    roofs(page)
    assert not alerts and not errors, (alerts, errors)
    page.close()
    print("PASS materiales: 12 familias, variantes, cortes, reservas, recálculo y mensajes de cotización.")


if __name__ == "__main__":
    frontend = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "frontend"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE"))
        check_materials(browser, frontend)
        browser.close()
