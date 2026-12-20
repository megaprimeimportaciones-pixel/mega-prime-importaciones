#!/usr/bin/env python3
"""Optimiza solo la copia de publicación. Conserva las fuentes originales en Git."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / "frontend"
MEDIA = ROOT / "uploads" / "media"
PATTERN = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa*.png"

def main():
    sources = sorted(MEDIA.glob(PATTERN))
    logo = ROOT / "assets" / "mpi_asset_4a30875b035db75e.png"
    if logo.is_file():
        sources.append(logo)
    if not sources:
        print("No hay imágenes pendientes en la copia de publicación.")
        return
    replacements = {}
    for source in sources:
        target = source.with_suffix(".webp")
        with Image.open(source) as original:
            image = original.copy()
            image.thumbnail((1920, 1920), Image.Resampling.LANCZOS)
            if image.mode not in ("RGB", "RGBA"):
                image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
            if source == logo:
                # El logo incluye tipografía. Conservar todos sus píxeles y la transparencia.
                image.save(target, "WEBP", lossless=True, exact=True, method=6)
            else:
                image.save(target, "WEBP", quality=84, method=6)
            with Image.open(target) as encoded:
                encoded.load()
                if encoded.size != image.size:
                    raise ValueError(f"Dimensiones inesperadas en {target.name}")
                if source == logo and encoded.convert("RGBA").tobytes() != image.convert("RGBA").tobytes():
                    raise ValueError("El logotipo cambió al codificarlo sin pérdida.")
        old_size, new_size = source.stat().st_size, target.stat().st_size
        if new_size >= old_size:
            target.unlink(missing_ok=True)
            print(f"Se conserva {source.name}: WebP no reduce el peso.")
            continue
        replacements[source.name] = target.name
        print(f"{source.name}: {old_size:,} -> {new_size:,} bytes ({(1-new_size/old_size)*100:.1f}% menos)")
    if not replacements:
        return
    text_ext = {".html", ".js", ".mjs", ".css", ".json", ".xml", ".txt", ".webmanifest"}
    for path in ROOT.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in text_ext:
            continue
        try:
            text = path.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        updated = text
        for old, new in replacements.items():
            updated = updated.replace(old, new)
        if updated != text:
            path.write_text(updated, encoding="utf-8")
    for source in sources:
        if source.name in replacements:
            source.unlink()
    print(f"Listo: {len(replacements)} imágenes convertidas y referencias actualizadas.")

if __name__ == "__main__":
    main()
