"""Comprueba el historial de la integración sin ejecutar SQL ni leer credenciales."""
import argparse
from datetime import datetime
import hashlib
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = ROOT / "supabase/migrations"
BASELINE = ROOT / "supabase/history-20261220.json"


def check(base=None, remote=None):
    # Esta lista protege las versiones de la primera conciliación. No se
    # regenera al agregar migraciones. Git protege también las posteriores.
    baseline = json.loads(BASELINE.read_text(encoding="utf-8"))
    versions = {}
    digests = {}
    for path in sorted(DIRECTORY.iterdir()):
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"Entrada inesperada en el historial: {path.name}")
        match = re.fullmatch(r"([0-9]{14})_[a-zA-Z0-9_][a-zA-Z0-9_-]*\.sql", path.name)
        if not match:
            raise ValueError(f"Nombre de migración inválido: {path.name}")
        version = match[1]
        datetime.strptime(version, "%Y%m%d%H%M%S")
        if version in versions:
            raise ValueError(f"Versión repetida: {versions[version]} y {path.name}")
        data = path.read_bytes().replace(b"\r\n", b"\n")
        if not data.decode("utf-8").strip():
            raise ValueError(f"Migración vacía: {path.name}")
        versions[version] = path.name
        digests[path.name] = hashlib.sha256(data).hexdigest()

    if not baseline or not versions:
        raise ValueError("Falta el historial de migraciones.")
    for name, digest in baseline.items():
        if digests.get(name) != digest:
            raise ValueError(f"Falta o cambió una migración histórica: {name}")
    if base:
        # El primer padre en una PR es la base del merge de prueba.
        changes = subprocess.check_output(
            ["git", "diff", "--no-renames", "--name-only", "--diff-filter=DMT",
             base, "HEAD", "--", "supabase/migrations/", "supabase/history-20261220.json"],
            cwd=ROOT, text=True)
        if changes:
            raise ValueError("No sobrescribas el historial. Usa una nueva migración.\n" + changes)
    if remote:
        rows = [v.strip() for v in remote.read().splitlines() if v.strip()]
        if len(set(rows)) != len(rows) or any(not re.fullmatch(r"[0-9]{14}", v) for v in rows):
            raise ValueError("Se espera una versión única por línea, sin encabezado.")
        missing = sorted(set(rows) - versions.keys())
        pending = sorted(versions.keys() - set(rows))
        if missing or pending:
            raise ValueError(f"Faltan en Git: {missing}. Pendientes en Supabase: {pending}.")
        print(f"Coinciden las {len(rows)} versiones del listado de Supabase.")
    print(f"OK: {len(versions)} migraciones únicas, {len(baseline)} archivos históricos verificados.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", help="Referencia Git anterior para detectar ediciones y borrados.")
    parser.add_argument("--remote", type=argparse.FileType("r", encoding="utf-8"),
                        help="Listado de versiones de Supabase, una por línea. Usa - para la entrada estándar.")
    args = parser.parse_args()
    try:
        check(args.base, args.remote)
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        parser.error(str(error))
