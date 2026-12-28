#!/usr/bin/env python3
"""Notify IndexNow for public URLs affected by a production commit.

Initial bootstrap: a change to this notifier submits the current public sitemap URLs.
"""
from __future__ import annotations
import json, os, subprocess, sys, time, urllib.request, urllib.error
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
FRONT = ROOT / "frontend"
SITEMAPS = {
    "store": FRONT / "sitemap.xml",
    "materials": FRONT / "calculadora-mpi" / "sitemap.xml",
    "preliquidation": FRONT / "preliquidacion-site" / "sitemap.xml",
}
KEYS = {
    "store": (FRONT / "c41dadcd66764474b140beb502b32777.txt", "https://megaprimeimportaciones.com/c41dadcd66764474b140beb502b32777.txt"),
    "materials": (FRONT / "calculadora-mpi" / "ba3715f7537f4dceb794bd4930924238.txt", "https://calculadora.megaprimeimportaciones.com/ba3715f7537f4dceb794bd4930924238.txt"),
    "preliquidation": (FRONT / "preliquidacion-site" / "06ec969078804119a28292264bc6cc6c.txt", "https://preliquidacion.megaprimeimportaciones.com/06ec969078804119a28292264bc6cc6c.txt"),
}
SHARED_MATERIALS = {"frontend/config.js","frontend/premium-base.css","frontend/premium-calc.css","frontend/premium-calc.js",
                    "frontend/premium-DMSans_400Regular.woff2","frontend/premium-DMSans_700Bold.woff2","frontend/premium-Manrope_700Bold.woff2",
                    "scripts/prepare-materials-pages.py"}
PUBLIC_STORE_HTML = {"index.html","catalogo-digital.html","tejas-y-cubiertas-ecuador.html","policarbonato-ecuador.html",
                     "cielo-raso-pvc-ecuador.html","paneles-wpc-ecuador.html","pisos-spc-y-acabados.html",
                     "herramientas-y-maquinarias-ecuador.html","fichas-tecnicas.html"}

def sitemap_urls(path: Path) -> list[str]:
    import xml.etree.ElementTree as ET
    if not path.is_file():
        return []
    root = ET.parse(path).getroot()
    return [el.text.strip() for el in root.iter() if el.tag.endswith("loc") and el.text]

def changed_paths() -> set[str]:
    before, after = os.getenv("BEFORE_SHA",""), os.getenv("AFTER_SHA","")
    if not before or set(before) == {"0"}:
        cmd = ["git","diff-tree","--no-commit-id","--name-only","-r",after or "HEAD"]
    else:
        cmd = ["git","diff","--name-only",before,after or "HEAD"]
    out = subprocess.check_output(cmd, cwd=ROOT, text=True)
    return {line.strip() for line in out.splitlines() if line.strip()}

def collect(paths: set[str], all_urls: bool) -> dict[str,list[str]]:
    result = {k:set() for k in SITEMAPS}
    if all_urls:
        for project, sm in SITEMAPS.items(): result[project].update(sitemap_urls(sm))
    else:
        for p in paths:
            if p.startswith("frontend/preliquidacion-site/"):
                result["preliquidation"].update(sitemap_urls(SITEMAPS["preliquidation"]))
            if p.startswith("frontend/calculadora-mpi/") or p in SHARED_MATERIALS:
                result["materials"].update(sitemap_urls(SITEMAPS["materials"]))
            if p.startswith("frontend/") and not p.startswith(("frontend/calculadora-mpi/","frontend/preliquidacion-site/")):
                name = p.removeprefix("frontend/")
                if name in PUBLIC_STORE_HTML:
                    result["store"].update(u for u in sitemap_urls(SITEMAPS["store"]) if urlparse(u).path.strip("/") == ("" if name=="index.html" else name))
                elif p.endswith((".js",".css")) or p.startswith("frontend/assets/"):
                    result["store"].update(sitemap_urls(SITEMAPS["store"]))
    return {k:sorted(v) for k,v in result.items() if v}

def wait_live(urls: list[str]) -> None:
    for url in urls:
        last = None
        for _ in range(12):
            try:
                req=urllib.request.Request(url, method="GET", headers={"User-Agent":"MegaPrime-IndexNow/1.0"})
                with urllib.request.urlopen(req, timeout=20) as response:
                    if response.status == 200: last=None; break
                    last=f"HTTP {response.status}"
            except Exception as exc: last=str(exc)
            time.sleep(10)
        if last: raise RuntimeError(f"El sitio aún no está publicado correctamente ({url}): {last}")

def submit(project: str, urls: list[str]) -> None:
    key_file, key_location = KEYS[project]
    key=key_file.read_text(encoding="utf-8").strip()
    host=urlparse(urls[0]).netloc
    payload={"host":host,"key":key,"keyLocation":key_location,"urlList":urls}
    data=json.dumps(payload).encode()
    req=urllib.request.Request("https://api.indexnow.org/indexnow",data=data,headers={"Content-Type":"application/json; charset=utf-8","User-Agent":"MegaPrime-IndexNow/1.0"},method="POST")
    try:
        with urllib.request.urlopen(req,timeout=30) as response:
            print(f"{project}: IndexNow HTTP {response.status}; {len(urls)} URL(s) notificadas.")
    except urllib.error.HTTPError as exc:
        body=exc.read().decode("utf-8","replace")
        raise RuntimeError(f"{project}: IndexNow HTTP {exc.code}: {body}") from exc

if __name__=="__main__":
    all_urls=("--all" in sys.argv) or ("scripts/indexnow-notify.py" in changed_paths())
    paths=changed_paths()
    print("Archivos modificados:", ", ".join(sorted(paths)) or "(ninguno)")
    batches=collect(paths,all_urls)
    if not batches:
        print("No hay URL públicas del sitemap afectadas; no se envía ninguna notificación.")
        raise SystemExit(0)
    all_public=[u for batch in batches.values() for u in batch]
    wait_live(all_public)
    for project, urls in batches.items(): submit(project,urls)
