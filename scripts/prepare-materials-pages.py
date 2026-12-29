#!/usr/bin/env python3
"""Construye el sitio independiente de la Calculadora de Materiales para Cloudflare Pages.

Uso desde la raíz del repositorio:
    python3 scripts/prepare-materials-pages.py dist-materiales
"""
from pathlib import Path
from datetime import datetime, timezone
import argparse
import shutil

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "frontend" / "calculadora-mpi"
SHARED = ROOT / "frontend"
FILES = (
    "config.js",
    "premium-base.css",
    "premium-calc.css",
    "premium-calc.js",
)

def build(destination: Path) -> None:
    destination = destination.resolve()
    if destination == ROOT or destination == SHARED or ROOT not in destination.parents:
        raise ValueError("El destino debe ser una carpeta nueva dentro del repositorio, sin reemplazar frontend.")
    required = [SOURCE / "Calculadora_Mega_Prime_Unificada.html",
                SOURCE / "conexion.json", SOURCE / "indexnow.txt", SOURCE / "ba3715f7537f4dceb794bd4930924238.txt",
                SHARED / "mpi_emblema_leon_cubierta.webp"] + [SHARED / name for name in FILES]
    missing = [str(path.relative_to(ROOT)) for path in required if not path.is_file()]
    if missing:
        raise FileNotFoundError("Faltan dependencias: " + ", ".join(missing))

    html = (SOURCE / "Calculadora_Mega_Prime_Unificada.html").read_text(encoding="utf-8")
    if 'rel="canonical" href="https://calculadora.megaprimeimportaciones.com/"' not in html:
        raise ValueError("La calculadora no tiene el canonical SEO del subdominio.")
    if 'content="index,follow,max-image-preview:large"' not in html:
        raise ValueError("La calculadora no permite indexación.")
    for marker in (
        '<meta name="description"',
        '<meta property="og:image" content="https://calculadora.megaprimeimportaciones.com/mpi_emblema_leon_cubierta.webp">',
        '<meta name="twitter:card" content="summary_large_image">',
        'id="mpi-seo-title"',
        'Preguntas frecuentes sobre el cálculo de materiales',
    ):
        if marker not in html:
            raise ValueError(f"Falta el elemento SEO público: {marker}")
    for reference in ('/config.js', '/premium-base.css', '/premium-calc.css', '/premium-calc.js'):
        if reference not in html:
            raise ValueError(f"Falta la ruta pública {reference} en la calculadora.")

    if destination.exists():
        shutil.rmtree(destination)
    destination.mkdir(parents=True)
    shutil.copy2(SOURCE / "Calculadora_Mega_Prime_Unificada.html", destination / "index.html")
    shutil.copy2(SOURCE / "conexion.json", destination / "conexion.json")
    shutil.copy2(SOURCE / "indexnow.txt", destination / "indexnow.txt")
    # Clave IndexNow asignada al subdominio de materiales.
    shutil.copy2(SOURCE / "ba3715f7537f4dceb794bd4930924238.txt", destination / "ba3715f7537f4dceb794bd4930924238.txt")
    for name in FILES:
        shutil.copy2(SHARED / name, destination / name)
    # Imagen corporativa usada por las tarjetas Open Graph y Twitter.
    shutil.copy2(SHARED / "mpi_emblema_leon_cubierta.webp",
                 destination / "mpi_emblema_leon_cubierta.webp")
    # Fuentes locales utilizadas por premium-base.css.
    for name in ("premium-DMSans_400Regular.woff2",
                 "premium-DMSans_700Bold.woff2",
                 "premium-Manrope_700Bold.woff2"):
        source_font = SHARED / name
        if not source_font.is_file():
            raise FileNotFoundError(f"Falta la fuente local {name}.")
        shutil.copy2(source_font, destination / name)

    (destination / "robots.txt").write_text(
        "User-agent: *\\nAllow: /\\n"
        "Disallow: /?admin\\n"
        "Disallow: /rest/\\n"
        "Disallow: /rpc/\\n"
        "Disallow: /admin/\\n"
        "Sitemap: https://calculadora.megaprimeimportaciones.com/sitemap.xml\\n",
        encoding="utf-8")
    lastmod = datetime.now(timezone.utc).date().isoformat()
    (destination / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\\n'
        '  <url>\\n'
        '    <loc>https://calculadora.megaprimeimportaciones.com/</loc>\\n'
        f'    <lastmod>{lastmod}</lastmod>\\n'
        '  </url>\\n'
        '</urlset>\\n', encoding="utf-8")
    (destination / "_headers").write_text(
        "/*\\n"
        "  X-Content-Type-Options: nosniff\\n"
        "  Referrer-Policy: strict-origin-when-cross-origin\\n"
        "  Permissions-Policy: camera=(), microphone=(), geolocation=()\\n"
        "/index.html\\n"
        "  Cache-Control: public, max-age=0, must-revalidate\\n"
        "/conexion.json\\n"
        "  Cache-Control: no-store\\n"
        "/robots.txt\\n"
        "  Cache-Control: public, max-age=3600\\n"
        "/sitemap.xml\\n"
        "  Cache-Control: public, max-age=3600\\n"
        "/mpi_emblema_leon_cubierta.webp\\n"
        "  Cache-Control: public, max-age=604800, immutable\\n"
        "/rest/v1/*\\n"
        "  X-Robots-Tag: noindex, nofollow\\n"
        "/rpc/*\\n"
        "  X-Robots-Tag: noindex, nofollow\\n"
        "/admin/*\\n"
        "  X-Robots-Tag: noindex, nofollow\\n",
        encoding="utf-8")
    print(f"Sitio listo para Cloudflare Pages: {destination}")
    print("Incluye index.html, conexión, estilos, configuración, robots.txt, sitemap.xml y encabezados.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", nargs="?", type=Path, default=ROOT / "dist-materiales")
    build(parser.parse_args().destination)
