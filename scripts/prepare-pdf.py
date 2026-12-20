"""Instala únicamente el bundle de navegador y su licencia para las fichas PDF."""
from pathlib import Path
import subprocess
import tarfile
import tempfile

VENDOR = Path(__file__).resolve().parents[1] / 'frontend/vendor'
VERSION = '1.17.1'


def prepare():
    VENDOR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['npm', 'pack', '--silent', '--ignore-scripts',
                        '--registry=https://registry.npmjs.org', f'pdf-lib@{VERSION}'],
                       cwd=tmp, check=True, timeout=90)
        with tarfile.open(Path(tmp) / f'pdf-lib-{VERSION}.tgz', 'r:gz') as bundle:
            for source, name in [('dist/pdf-lib.min.js', f'pdf-lib-{VERSION}.min.js'),
                                 ('LICENSE.md', 'pdf-lib-LICENSE.md')]:
                entry = bundle.getmember('package/' + source)
                if not entry.isfile() or not 0 < entry.size < 2_000_000:
                    raise ValueError('Archivo de pdf-lib no válido')
                (VENDOR / name).write_bytes(bundle.extractfile(entry).read())


if __name__ == '__main__':
    prepare()
