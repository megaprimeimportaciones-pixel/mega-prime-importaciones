"""Verifica el ZIP generado por scripts/package.py sin extraerlo ni modificarlo."""
import argparse
import hashlib
import json
from pathlib import Path
import runpy
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DOCX = ROOT.parent / '02_word_privado/Acceso_privado_Mega_Prime_Importaciones.docx'
package = runpy.run_path(str(ROOT / 'scripts/package.py'))


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read_password(path):
    with zipfile.ZipFile(path) as docx:
        xml = ET.fromstring(docx.read('word/document.xml'))
    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    texts = [''.join(x.text or '' for x in p.findall('.//w:t', ns))
             for p in xml.findall('.//w:body/w:p', ns)]
    marker = 'Contraseña inicial propuesta:'
    require(marker in texts and texts.index(marker) + 1 < len(texts),
            'No se encontró la contraseña inicial en el documento indicado.')
    password = texts[texts.index(marker) + 1]
    require(len(password) == 28, 'Longitud de contraseña inesperada.')
    return password.encode('utf-8')


def verify(private=None):
    password = read_password(private) if private is not None else None
    files = package['sources']()
    for prefix in ('archive/legacy-preliquidacion/', 'supabase/migrations/',
                   'backend/supabase/migrations/', 'migraciones/', 'frontend/', 'tests/'):
        require(any(name.startswith(prefix) for name in files), f'Falta el directorio {prefix}')
    with zipfile.ZipFile(package['ARCHIVE']) as bundle:
        names = bundle.namelist()
        require(len(names) == len(set(names)), 'El ZIP contiene entradas duplicadas.')
        require(set(names) == set(files) | {'MANIFEST.json'},
                'El ZIP contiene archivos ajenos o faltan fuentes. Vuelve a generarlo.')
        raw = bundle.read('MANIFEST.json')
        hashes = json.loads(raw)['files']
        require(set(hashes) == set(files), 'El inventario del manifiesto no coincide.')
        if password:
            require(password not in raw, 'Secreto incluido en el manifiesto.')
        for name, path in files.items():
            data = bundle.read(name)
            if password:
                require(password not in data and password not in name.encode('utf-8'),
                        'Secreto incluido en el ZIP.')
            require(hashlib.sha256(data).hexdigest() == hashes[name], f'Hash incorrecto de {name}')
            require(data == path.read_bytes(), f'El ZIP difiere del original en {name}')
    print(f'PASS entrega: {len(files)} fuentes, hashes e inventario del ZIP verificados.')
    if password:
        print('Word verificado y contraseña excluida.')
    else:
        print('Sin Word externo. Se omitió la comparación de la contraseña privada.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--private-docx', type=Path, help='Word privado opcional para verificar la contraseña.')
    args = parser.parse_args()
    verify(args.private_docx or (DEFAULT_DOCX if DEFAULT_DOCX.exists() else None))
