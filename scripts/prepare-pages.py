#!/usr/bin/env python3
"""Prepara la tienda para GitHub Pages sin duplicar la aplicación de Cloudflare."""
import argparse
import shutil
from pathlib import Path

FRONTEND = Path(__file__).resolve().parents[1] / 'frontend'
SUBDOMAIN = 'https://preliquidacion.megaprimeimportaciones.com/'
APP = 'preliquidacion-site'
LANDING = 'calculadora-de-preliquidacion'
LEGACY = ('estimador/index.html', 'preliquidation-site/index.html',
          'preliquidacion.html', 'calculadora-preliquidacion.html')


def prepare(destination):
    destination = destination.resolve()
    if destination == FRONTEND or FRONTEND in destination.parents or destination.exists():
        raise ValueError('Elige una ruta nueva fuera de frontend para generar la tienda.')
    redirect = (FRONTEND / LEGACY[0]).read_text(encoding='utf-8')
    if (f"location.replace('{SUBDOMAIN}' + location.search + location.hash)" not in redirect
            or f'rel="canonical" href="{SUBDOMAIN}"' not in redirect
            or f'content="0;url={SUBDOMAIN}"' not in redirect
            or 'noindex,nofollow' not in redirect or 'calculator.mjs' in redirect):
        raise ValueError('El acceso antiguo debe redirigir a la calculadora de preliquidación.')
    for path in LEGACY[1:]:
        if (FRONTEND / path).read_text(encoding='utf-8') != redirect:
            raise ValueError(f'El acceso {path} debe mantener el mismo destino y formato.')
    for path in ('index.html', 'calculator.mjs', f'{LANDING}/index.html'):
        if not (FRONTEND / APP / path).is_file():
            raise ValueError(f'Falta {APP}/{path} en el proyecto de Cloudflare.')

    # La carpeta de Cloudflare sigue disponible en Git, nunca en la copia de publicación.
    shutil.copytree(FRONTEND, destination, ignore=shutil.ignore_patterns(APP))
    alias = destination / APP
    (alias / LANDING).mkdir(parents=True)
    (alias / 'index.html').write_text(redirect, encoding='utf-8')
    (alias / LANDING / 'index.html').write_text(
        redirect.replace(SUBDOMAIN, SUBDOMAIN + LANDING + '/'), encoding='utf-8')
    for directory in ('estimador', 'preliquidation-site', APP):
        if any((destination / directory).rglob('*.mjs')):
            raise ValueError(f'Debe retirarse el motor duplicado de {directory}.')
    print('Tienda lista. Los accesos anteriores llevan al subdominio de preliquidación.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path)
    prepare(parser.parse_args().destination)
