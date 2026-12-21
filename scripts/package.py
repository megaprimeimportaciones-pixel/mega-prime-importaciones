"""Empaqueta los bytes originales y genera el manifiesto solo dentro del ZIP."""
import datetime
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT.parent / 'Mega_Prime_Importaciones_94_1_CODIGO_GITHUB.zip'
FOLDERS = {'.github', 'archive', 'frontend', 'backend', 'migraciones', 'supabase', 'scripts', 'tests'}
EXTENSIONS = {
    '.css', '.html', '.js', '.json', '.md', '.mjs', '.png', '.py', '.sql',
    '.toml', '.ts', '.txt', '.webp', '.xml', '.yml', '.yaml', '.svg', '.jpg',
    '.jpeg', '.ico', '.webmanifest', '.woff', '.woff2'
}
PRIVATE = re.compile(r'(^|[._-])(private|privad[oa]s?|secrets?|credentials?|credenciales|'
                     r'passwords?|tokens?|backups?|local|dump|keys?)([._-]|$)', re.I)


def eligible(rel):
    if len(rel.parts) > 1 and rel.parts[0] not in FOLDERS:
        return False
    # Son fuentes que gestionan respaldos y acceso privado, no los datos.
    if rel.as_posix() in {
        '.gitignore', '.gitattributes', 'scripts/backup.mjs',
        'supabase/migrations/20261205211929_publication_backup_and_30_version_retention.sql',
        'supabase/migrations/20261207233942_preliquidation_vat_evidence_private_bucket.sql',
        'supabase/migrations/20261210201312_enable_private_table_rls_owner_read_only.sql',
        'supabase/migrations/20261210201431_add_missing_foreign_key_supporting_indexes.sql',
        'supabase/migrations/20261212173112_mpi_private_material_prices.sql',
        'supabase/migrations/20261217214714_mpi_price_helper_private_schema.sql',
        'supabase/migrations/20261221045840_single_publication_backup.sql',
    }:
        return True
    if rel.name == 'MANIFEST.json' or '\\' in rel.as_posix():
        return False
    for i, part in enumerate(rel.parts):
        if part.startswith('.') and not (i == 0 and part == '.github'):
            return False
        if part.lower() in {'node_modules', '__pycache__'} or PRIVATE.search(part):
            return False
    return rel.suffix.lower() in EXTENSIONS or rel.name in {'CNAME', '_headers', '_redirects'}


def sources():
    # En un checkout, no añadir archivos locales ajenos al índice. También se
    # admite una copia del código sin metadatos de Git.
    if (ROOT / '.git').exists():
        tracked = subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT)
        paths = (ROOT / name for name in tracked.decode('utf-8').split('\0') if name)
    else:
        paths = ROOT.rglob('*')
    files = {}
    for path in paths:
        rel = path.relative_to(ROOT)
        if eligible(rel) and path.is_file() and path.resolve() == path:
            files[rel.as_posix()] = path
    return dict(sorted(files.items()))


def build():
    files = sources()
    # Comprobar el directorio por separado evita que un nombre nuevo quede
    # fuera del ZIP sin aviso. No se incluyen archivos privados por defecto.
    migrations = {p.relative_to(ROOT).as_posix()
                  for p in (ROOT / 'supabase/migrations').glob('*.sql')}
    missing = migrations.difference(files)
    if missing:
        raise ValueError(f'Migraciones sin empaquetar. Revisa el filtro y los archivos: {sorted(missing)}')
    hashes = {}
    # Un fallo no debe sustituir una entrega anterior por un archivo incompleto.
    with tempfile.TemporaryDirectory(dir=ARCHIVE.parent) as tmp:
        pending = Path(tmp) / ARCHIVE.name
        with zipfile.ZipFile(pending, 'w', zipfile.ZIP_DEFLATED) as bundle:
            for name, path in files.items():
                data = path.read_bytes()
                hashes[name] = hashlib.sha256(data).hexdigest()
                bundle.writestr(name, data)
            manifest = {'version': '94.1',
                        'generated_at': datetime.datetime.now(datetime.timezone.utc).isoformat(),
                        'files': hashes}
            bundle.writestr('MANIFEST.json', json.dumps(manifest, indent=2))
        pending.replace(ARCHIVE)
    print(f'Código empaquetado en {ARCHIVE.name}. Archivos con hash: {len(files)}')


if __name__ == '__main__':
    build()
