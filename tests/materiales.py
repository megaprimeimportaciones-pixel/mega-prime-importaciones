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


def serve(route, html, store):
    path = urlsplit(route.request.url).path
    if urlsplit(route.request.url).hostname != urlsplit(origin).hostname:
        return route.abort()
    if path == "/panel.html":
        route.fulfill(content_type="text/html", body=f"""
            <script>
              window.MP_can = name => name === 'manage_visibility'
              window.mpiCalculadoraSesion = async () => 'demo-local'
            </script>
            <iframe src="{url}&admin" width="100%" height="720"></iframe>""")
    elif route.request.url in (url, url + "&admin"):
        route.fulfill(path=html, content_type="text/html; charset=utf-8")
    elif path == "/calculadora-mpi/conexion.json":
        route.fulfill(json={"url": origin, "publishableKey": "sb_publishable_calculadora_pruebas"})
    elif path == "/rest/v1/rpc/public_content":
        route.fulfill(json={"config": {"whatsapp": {"number": "12025550101"}}})
    elif path == "/rest/v1/mpi_materiales_config":
        route.fulfill(json=[{"revision": store["revision"], "config": store["config"]}])
    elif path == "/rest/v1/mpi_material_prices":
        route.fulfill(json=store.get("prices", []))
    elif path == "/rest/v1/rpc/save_mpi_material_calculator":
        sent = route.request.post_data_json
        assert route.request.method == "POST" and route.request.headers.get("authorization") == "Bearer demo-local"
        assert sent["p_expected_revision"] == store["revision"]
        store.update(config=sent["p_config"], prices=sent["p_prices"],
                     show=sent["p_show_prices"], revision=store["revision"] + 1)
        route.fulfill(json={"revision": store["revision"]})
    elif path == "/rest/v1/mpi_material_price_settings":
        route.fulfill(json=[{"show_prices": store.get("show", False), "vat_rate": 15}])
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
                extras = [(13, count * 3), (47, count * 3), (48, count * 3)] if mode == "mecanica" else [(49, 2)]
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
        pending_model(find)
        calculate(None)  # El perfil sin ficha no debe heredar los largos de otro modelo.


def pending_model(find):
    assert find("#r45Lap").input_value() == "Pendiente"
    assert find("#r48Technical").is_visible()
    assert not find("#r48Technical input:visible, #r48Technical select:visible").count()
    assert not re.search(r"0[.,]27\b", find("#calcModal").inner_text())


def profiles(page, store):
    """Publicación simulada. Solo el formulario privado aporta largos y traslapes."""
    frame = page.frame_locator("iframe")
    publish = frame.locator("#mpiPublish")
    notice = frame.locator("#mpiMessage")

    def edit():
        page.goto(origin + "/panel.html")
        frame.locator("#mpiNav").get_by_role("button", name="Cubiertas", exact=True).click()

    def save():
        previous = store["revision"]
        publish.click()
        # Un mensaje de éxito anterior puede seguir visible durante el segundo guardado.
        frame.locator("#mpiPublish:enabled").wait_for()
        notice.filter(has_text="publicados").wait_for()
        assert store["revision"] == previous + 1
        return {p["id"]: p for p in store["config"]["profiles"]}

    def open_store():
        page.goto(url)
        page.wait_for_function("!document.querySelector('.container').inert")
        page.locator('[data-tipo="cubiertas"]').click()
        page.locator("#r45Project").fill("Prueba de empalmes")
        page.locator('[data-k="base"]').fill("2.08")
        page.locator('[data-k="run"]').fill("4")
        page.locator('[data-k="slope"]').fill("0")
        page.locator("#r45Joints").check()

    # Valores sintéticos. El segundo largo permite distinguir el cambio de
    # combinación al exceder por un centímetro la cobertura de dos planchas.
    cases = [
        ("cresta1080", "1080", "3,10; 4,20", "0,21", 3, "5.99", "6.00"),
        ("t1130", "T1130", "3.20; 4.40", "0.32", 2, "6.08", "6.09"),
    ]
    edit()
    for key, *_ in cases:
        box = frame.locator(f'fieldset[data-roof-profile="{key}"]')
        assert not box.locator('[data-field="verified"]').is_checked()
        for k in ("lengths", "lap"):
            assert box.locator(f'[data-field="{k}"]').input_value() == ""
    initial = save()  # El resto del catálogo puede guardarse con ambas fichas pendientes.
    assert all(not initial[key]["verified"] for key, *_ in cases)

    # Cada dato se puede guardar por separado. Ninguno debe activar el modelo.
    first = frame.locator('fieldset[data-roof-profile="cresta1080"]')
    second = frame.locator('fieldset[data-roof-profile="t1130"]')
    first.locator('[data-field="lengths"]').fill(cases[0][2])
    second.locator('[data-field="lap"]').fill(cases[1][3])
    partial = save()
    assert partial['cresta1080']['lap'] == partial['t1130']['lengths'] == ''
    assert not partial['cresta1080']['verified'] and not partial['t1130']['verified']
    edit()
    assert first.locator('[data-field="lengths"]').input_value() == cases[0][2]
    assert second.locator('[data-field="lap"]').input_value() == cases[1][3]
    frame.locator("#mpiNav").get_by_role("button", name="Precios", exact=True).click()
    for code in ("MPI00059", "MPI00060"):
        price = frame.locator("#mpiFields fieldset").filter(has_text=code).locator('input[type="number"]')
        assert price.input_value() == "" and price.get_attribute('placeholder') == "Pendiente"

    for i, (key, label, sizes, lap, strips, exact, longer) in enumerate(cases):
        edit()
        box = frame.locator(f'fieldset[data-roof-profile="{key}"]')
        verify = box.locator('[data-field="verified"]')
        previous = store["revision"]
        if verify.is_enabled():
            verify.click()
            if verify.is_checked():
                publish.click()
            notice.filter(has_text=label).wait_for()
            assert store["revision"] == previous, "No se puede activar una ficha incompleta."
        box.locator('[data-field="lengths"]').fill(sizes)
        box.locator('[data-field="lap"]').fill(lap)
        verify.check()
        saved = save()
        profile = saved[key]
        assert profile["verified"] and profile["lap"] == float(lap.replace(",", "."))
        expected = sorted(float(v.replace(",", ".")) for v in sizes.split(";"))
        assert sorted(map(float, profile["lengths"].split(";"))) == expected
        assert all(saved[model]["verified"] == (j <= i) for j, (model, *_) in enumerate(cases))

        # Recargar la tienda con el JSON recién guardado, no con el borrador del panel.
        open_store()
        find = page.locator
        find("#roofVariants button").filter(has_text=label).click()
        assert not find("#r48Technical").is_visible()
        assert float(find("#r45Lap").input_value().replace(",", ".")) == profile["lap"]
        for run, amounts in [(exact, [2 * strips]), (longer, [strips, strips])]:
            find('[data-k="run"]').fill(run)
            find("#r45Reviewed").check()
            find("#r45Calculate").click()
            assert find("#roofOutput").is_visible(), find("#r45Status").inner_text()
            rows = find("#r45Result tbody tr").evaluate_all(
                "rows => rows.map(r => [r.cells[0].innerText, Number(r.cells[2].innerText)])")
            assert sorted(n for _, n in rows) == amounts, rows
            for size in expected[:len(amounts)]:
                assert any(f"{size:.3f}".replace(".", ",") in title for title, _ in rows), rows
        if not i:
            find("#roofVariants button").filter(has_text="T1130").click()
            pending_model(find)
            assert find("#roofOutput").is_hidden() and find("#r45Print").is_disabled()
    print("PASS fichas de Cresta Alta: validación, publicación simulada, aislamiento y empalmes.")

    # Las cubiertas dadas de alta tras el despliegue no se definen en el código.
    page.set_viewport_size({"width": 1366, "height": 850})
    name = "Perfil de ensayo"
    custom = frame.locator('fieldset[data-roof-profile^="teja_"]')

    def field(box, key):
        return box.locator(f'[data-field="{key}"]')

    def fill(box, **values):
        for key, value in values.items():
            field(box, key).fill(value)

    edit()
    frame.get_by_role("button", name="Añadir modelo", exact=True).click()
    model = custom.first
    first_id = model.get_attribute("data-roof-profile")
    assert custom.count() == 1 and not field(model, "verified").is_checked()
    for key in ("totalWidth", "usefulWidth", "lengths", "lap", "thickness"):
        assert field(model, key).input_value() == "", key
    fill(model, name=name, totalWidth="1,12", usefulWidth="0,99", lap="0,22", lengths="3,111; 4,222")
    pending = save()[first_id]
    assert not pending["verified"] and pending["name"] == name
    open_store()
    find("#roofVariants button").filter(has_text=name).click()
    pending_model(find)
    find('[data-k="run"]').fill("4")
    find("#r45Reviewed").check()
    find("#r45Calculate").click()
    assert find("#roofOutput").is_hidden() and find("#r45Print").is_disabled()

    # El único dato que falta es el espesor. Una ficha incompleta sigue pendiente.
    edit()
    previous = store["revision"]
    field(model, "verified").click()
    if field(model, "verified").is_checked():
        publish.click()
    notice.filter(has_text=name).wait_for()
    assert store["revision"] == previous
    fill(model, thickness="1,6")
    field(model, "verified").check()
    active = save()[first_id]
    assert active["verified"] and active["thickness"] == 1.6

    edit()
    model.get_by_role("button", name="Añadir variante", exact=True).click()
    variant = custom.last
    second_id = variant.get_attribute("data-roof-profile")
    assert custom.count() == 2 and second_id != first_id
    assert field(variant, "name").input_value() == name
    assert not field(variant, "verified").is_checked()
    for key in ("totalWidth", "usefulWidth", "lengths", "lap", "thickness"):
        assert field(variant, key).input_value() == "", key
    fill(variant, totalWidth="1.18", usefulWidth="1.08", lengths="3.333; 4.444",
         lap="0.31", thickness="2.4")
    field(variant, "verified").check()
    both = save()
    assert both[first_id] == active and both[second_id]["verified"]
    assert both[second_id]["name"] == name and both[second_id]["thickness"] == 2.4
    codes = [both[k]["code"] for k in (first_id, second_id)]
    assert len(set(codes)) == 2 and all(re.fullmatch(r"MPI\d{5,9}", code) for code in codes)

    # Cada variante tiene su propio precio opcional. Hasta aquí ambas se publicaron sin precio.
    edit()
    frame.locator("#mpiNav").get_by_role("button", name="Precios", exact=True).click()
    frame.get_by_label("Mostrar precios al público").check()
    for code, price in zip(codes, ["12.34", "23.45"]):
        amount = frame.locator("#mpiFields fieldset").filter(has_text=code).locator('input[type="number"]')
        assert amount.input_value() in ("", "0")
        amount.fill(price)
    save()
    prices = {row["code"]: row["price"] for row in store["prices"]}
    assert [prices[c] for c in codes] == [12.34, 23.45]

    open_store()
    find('[data-k="run"]').fill("4")
    choices = find("#roofVariants button").filter(has_text=name)
    assert choices.count() == 2
    # Mismo nombre y proyecto, anchos útiles distintos. Regresar a la primera ficha
    # debe recuperar sus propias medidas y dejar sin efecto el despiece anterior.
    for key, thickness, length, count in [
        (first_id, r"1[.,]60*\s*mm", "4,222", 3),
        (second_id, r"2[.,]40*\s*mm", "4,444", 2),
        (first_id, r"1[.,]60*\s*mm", "4,222", 3),
    ]:
        pattern = re.compile(thickness, re.I)
        choices.filter(has_text=pattern).click()
        assert find("#r45Model").input_value() == key
        assert find("#roofOutput").is_hidden() and find("#r45Print").is_disabled()
        assert float(find("#r45Lap").input_value().replace(",", ".")) == both[key]["lap"]
        find("#r45Reviewed").check()
        find("#r45Calculate").click()
        assert find("#roofOutput").is_visible(), find("#r45Status").inner_text()
        row = find("#r45Result tbody tr")
        assert row.count() == 1 and row.locator("td").nth(2).inner_text() == str(count)
        title = row.locator("td").first.inner_text()
        assert name in title and pattern.search(title) and length in title, title
        expected_amount = "$37,02" if key == first_id else "$46,90"
        assert expected_amount in row.inner_text(), row.inner_text()
    # Accesorios asignados a una cubierta concreta: sus medidas no se comparten con otra variante.
    edit()
    model = frame.locator(f'fieldset[data-roof-profile="{first_id}"]')
    chooser = model.locator("select").first
    assert chooser.locator('option[value="ridge"]').count() == 1
    chooser.select_option("ridge")
    model.get_by_role("button", name="Añadir accesorio a este modelo").click()
    accessory = model.locator("fieldset").filter(has_text="Cumbrera superior").last
    accessory.get_by_label("Método de cálculo").select_option("linear")
    accessory.get_by_label("Unidad comercial").select_option("pieza")
    accessory.get_by_label("Largo comercial (m)").fill("3")
    accessory.get_by_label("Cobertura útil por pieza (m)").fill("2")
    saved = save()
    assert saved[first_id]["accessories"][0]["id"] == "ridge"
    assert saved[first_id]["accessories"][0]["method"] == "linear"
    assert saved[first_id]["accessories"][0]["unit"] == "pieza"
    assert saved[first_id]["accessories"][0]["useful"] == 2
    assert saved[second_id]["accessories"] == []

    open_store()
    find = page.locator
    choices = find("#roofVariants button").filter(has_text=name)
    choices.filter(has_text=re.compile(r"1[.,]60*\s*mm", re.I)).click()
    find("#roofAccessories").evaluate("(el) => { el.open = true; }")
    row = find('#r47AccessoryRows tr[data-item="ridge"]')
    assert row.count() == 1 and row.locator('[data-c="useful"]').input_value() == "2"
    assert row.locator('[data-c="method"]').input_value() == "linear"
    row.locator('[data-c="length"]').fill("5")
    row.locator('[data-c="include"]').check()
    find("#r45Reviewed").check()
    find("#r45Calculate").click()
    assert find("#roofOutput").is_visible(), find("#r45Status").inner_text()
    accessory_result = find("#r45Result tbody tr").filter(has_text="Cumbrera superior")
    assert accessory_result.count() == 1
    assert accessory_result.locator("td").nth(2).inner_text() == "3"

    choices.filter(has_text=re.compile(r"2[.,]40*\s*mm", re.I)).click()
    assert find('#r47AccessoryRows tr[data-item="ridge"]').count() == 0
    assert find("#roofOutput").is_hidden() and find("#r45Print").is_disabled()
    print("PASS accesorios por modelo: asignación, medidas comerciales, cálculo lineal y aislamiento entre variantes.")


def check_materials(browser, web):
    html = web / "calculadora-mpi" / filename if web.is_dir() else web
    page = browser.new_page(service_workers="block")
    page.set_default_timeout(5000)
    errors, alerts = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("dialog", lambda dialog: (alerts.append(dialog.message), dialog.dismiss()))
    store = {"revision": 1, "config": {"outputNames": {"MPI00053": "Piso SPC"}}}
    page.route("**/*", lambda route: serve(route, html, store))
    page.goto(url)
    page.wait_for_function("!document.querySelector('.container').inert")
    page.add_style_tag(content="*{scroll-behavior:auto!important;animation:none!important;transition:none!important}")
    materials(page, alerts)
    page.set_viewport_size({"width": 390, "height": 844})
    roofs(page)
    profiles(page, store)
    assert not alerts and not errors, (alerts, errors)
    page.close()
    print("PASS materiales: 12 familias, variantes, cortes, reservas, recálculo y mensajes de cotización.")


if __name__ == "__main__":
    frontend = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "frontend"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True, executable_path=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE"))
        check_materials(browser, frontend)
        browser.close()
