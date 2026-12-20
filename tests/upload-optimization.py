"""Prueba en Chromium de los bytes enviados por el panel a un servidor local."""
import base64
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright


WEB = Path(__file__).resolve().parents[1] / "frontend"
PAGE = b"""<!doctype html><html lang="es"><title>Prueba de carga</title>
<script>window.MP_CONFIG = {url: location.origin, anonKey: 'local'};</script>
<script src="/client.js"></script>
<script>MP.store({access_token:'local',user:{id:'00000000-0000-4000-8000-000000000001'}})</script>
<input id="archivo" type="file"></html>"""


class LocalStorage(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path != "/prueba.html":
            return super().do_GET()
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(PAGE)

    def do_POST(self):
        if not self.path.startswith("/storage/v1/object/"):
            return self.send_error(404)
        body = self.rfile.read(int(self.headers["Content-Length"]))
        self.server.uploads.append((self.path, self.headers.get_content_type(), body))
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b"{}")


def sample_pdf(pages=8, signature=False):
    """PDF ASCII con una revisión, xref clásica y gráficos sin filtro."""
    mark = " /ByteRange [0 10 20 30]" if signature else ""
    kids = " ".join(f"{4+2*i} 0 R" for i in range(pages))
    objects = [f"<< /Type /Catalog /Pages 2 0 R{mark} >>",
               f"<< /Type /Pages /Count {pages} /Kids [{kids}] >>",
               "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"]
    for i in range(pages):
        stream = f"BT /F1 14 Tf 40 750 Td (Ficha {i+1}) Tj ET\n"
        if pages > 1:
            stream += "".join(f"{40+j%20*25} {40+j//20*12} 20 0.3 re f\n" for j in range(1000))
        objects += ["<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] "
                    f"/Resources << /Font << /F1 3 0 R >> >> /Contents {5+2*i} 0 R >>",
                    f"<< /Length {len(stream)} >>\nstream\n{stream}endstream"]
    pdf = bytearray(b"%PDF-1.4\n")
    entries = ["0000000000 65535 f \n"]
    for index, obj in enumerate(objects, 1):
        entries.append(f"{len(pdf):010} 00000 n \n")
        pdf.extend(f"{index} 0 obj\n{obj}\nendobj\n".encode("ascii"))
    start = len(pdf)
    pdf.extend(f"xref\n0 {len(entries)}\n{''.join(entries)}trailer\n".encode("ascii"))
    pdf.extend(f"<< /Size {len(entries)} /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n".encode("ascii"))
    return bytes(pdf)


def test_image(page, uploads, fallback=False, transparent=False):
    before = len(uploads)
    original = page.evaluate("""async ({fallback, transparent}) => {
        const canvas = document.createElement('canvas');
        canvas.width = 2600; canvas.height = 1300;
        const ctx = canvas.getContext('2d');
        const gradient = ctx.createLinearGradient(0, 0, 2600, 1300);
        gradient.addColorStop(0, '#024694'); gradient.addColorStop(1, '#ffd038');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (transparent) ctx.clearRect(0, 0, 640, 600);
        const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        const decoder = window.createImageBitmap;
        try {
            if (fallback) window.createImageBitmap = undefined;
            await MP.upload(new File([png], 'foto.png', {type: png.type}));
        } finally { window.createImageBitmap = decoder; }
        return png.size;
    }""", {"fallback": fallback, "transparent": transparent})
    assert len(uploads) == before + 1
    path, mime, body = uploads[-1]
    assert "/media/" in path and path.endswith(".webp") and mime == "image/webp"
    assert 0 < len(body) < original, (len(body), original)
    with Image.open(BytesIO(body)) as image:
        assert image.format == "WEBP" and 0 < image.width <= 1920
        assert abs(image.width - 2 * image.height) <= 1
        rgba = image.convert("RGBA")
        assert rgba.getpixel((0, 0))[3] == (0 if transparent else 255)
        assert rgba.getpixel((image.width // 2, image.height // 2))[3] == 255
        print("PNG", original, "→ WebP", len(body), image.size, "transparencia", transparent)


def test_pdf(page, uploads, original, reduce):
    before = len(uploads)
    page.locator("#archivo").set_input_files({
        "name": "ficha.pdf", "mimeType": "application/pdf", "buffer": original,
    })
    result = page.evaluate("""() => MP.uploadTechnicalDocument(
        document.querySelector('#archivo').files[0], 'products/123.pdf')""")
    assert len(uploads) == before + 1
    path, mime, body = uploads[-1]
    assert path.endswith("/product-documents/products/123.pdf") and mime == "application/pdf"
    assert result["size"] == len(body)
    if not reduce:
        assert body == original, "Se modificó una ficha protegida o ya compacta."
        return
    assert len(original) > 100 * 1024 and 0 < len(body) < len(original)
    page.add_script_tag(url="/vendor/pdf-lib-1.17.1.min.js")
    count = page.evaluate("""async data => {
        const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
        const doc = await PDFLib.PDFDocument.load(bytes, {throwOnInvalidObject: true});
        return doc.getPageCount();
    }""", base64.b64encode(body).decode())
    assert count == 8
    print("PDF", len(original), "→", len(body), "bytes,", count, "páginas")


def run(server):
    base = f"http://127.0.0.1:{server.server_port}/"
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE"))
        context = browser.new_context(service_workers="block")
        context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base + "prueba.html")
        data = server.uploads
        test_image(page, data)
        test_image(page, data, fallback=True)
        test_image(page, data, transparent=True)
        assert page.evaluate("""async () => {
            try { await MP.upload(new File([], 'vacia.png', {type: 'image/png'})); }
            catch { return true; }
            return false;
        }""") and len(data) == 3, "Se permitió subir una imagen vacía."
        test_pdf(page, data, sample_pdf(), True)
        test_pdf(page, data, sample_pdf(signature=True), False)
        test_pdf(page, data, sample_pdf(pages=1), False)
        assert not errors, errors
        browser.close()


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(LocalStorage, directory=str(WEB))) as server:
        server.uploads = []
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(server)
        finally:
            server.shutdown()
    print("PASS imágenes, transparencia, archivo vacío y PDF optimizado o conservado.")
