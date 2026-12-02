"""Migración acotada de marca. No toca los datos del CMS ni otras secciones."""
from pathlib import Path
import re
import json

ROOT=Path(__file__).resolve().parents[1]
VERSION='20261202-brand-3'

def page(path):
    text=path.read_text()
    if 'brand-identity.js?v='+VERSION in text:
        return
    for ident in ['mpi-brand-tagline-v1','mpi-brand-align-and-footer-v2','mpi-header-tagline-permanent']:
        text=re.sub(r'<style\b[^>]*id="'+re.escape(ident)+r'"[^>]*>.*?</style>','',text,flags=re.S)
    text=re.sub(r'function mpi(?:FooterTaglineNode|BrandTaglineNode)\(value\)\{[^\n]*\}\n','',text)
    start=text.index('function applyFooter(c){')
    end=text.index(" const keys=['brand','imports','location','support'];",start)
    text=text[:start]+"function applyFooter(c){window.MPI_BRAND?.renderFooter(c);const f=c.footer||{},host=document.querySelector('.corp-columns');if(!host)return;\n"+text[end:]
    if 'function renderHeaderBrand(config){' in text:
        start=text.index('function renderHeaderBrand(config){')
        end=text.index('function applyCore(c){',start)
        text=text[:start]+"function renderHeaderBrand(config){window.MPI_BRAND?.renderHeader(config)}\n"+text[end:]
    else:
        start=text.index(" const emblem=$('.mpi-brand-emblem'),wordmark=$('#mpiHeaderWordmark');")
        end=text.index(' if(safeImg(c.branding.browserIcon))',start)
        text=text[:start]+" const emblem=$('.mpi-brand-emblem');if(emblem&&safeImg(c.branding.logoEmblem))emblem.src=photo(safeImg(c.branding.logoEmblem));window.MPI_BRAND?.renderHeader(c);\n"+text[end:]
    base='' if path.parent.name=='frontend' else 'frontend/'
    tags=f'<link rel="stylesheet" href="{base}brand-identity.css?v={VERSION}">\n<script src="{base}brand-identity.js?v={VERSION}"></script>\n'
    assert text.index('</head>') < text.index('<body'), 'Cabecera HTML inesperada'
    text=text.replace('</head>',tags+'</head>',1)
    for name in ['public-home-layout.js','public-integrations.js']:
        text=re.sub(r'(src="(?:frontend/)?'+re.escape(name)+r')(?:\?[^"\s]*)?"',r'\1?v='+VERSION+'"',text)
    text=text.replace('"tagline":"CUBIERTAS · ACABADOS · HERRAMIENTAS"','"tagline":"CALIDAD · CONFIANZA · DURABILIDAD"')
    path.write_text(text)

for relative in ['frontend/index.html','index.html']:
    p=ROOT/relative
    if p.exists(): page(p)

p=ROOT/'frontend/public-home-layout.js'
s=p.read_text()
if "setText(name,'CALIDAD · CONFIANZA · DURABILIDAD');" in s:
    start=s.index("  const lockup=brand.querySelector('.mpi-footer-lockup');")
    end=s.index('  const oldMap=',start)
    s=s[:start]+"  window.MPI_BRAND?.renderFooter(config());\n"+s[end:]
    lines=s.splitlines(keepends=True)
    matches=[i for i,line in enumerate(lines) if "if(footer){const lockup=footer.querySelector('.mpi-footer-lockup');" in line]
    if len(matches)!=1:raise RuntimeError('No se localizó el segundo escritor de marca del pie')
    lines[matches[0]]='  window.MPI_BRAND?.renderFooter(c);\n'
    s=''.join(lines)
    pattern=r" style\.textContent\+=`\n/\* Identidad del encabezado gestionada por el CMS: no insertar wordmarks alternativos\. \*/.*?`;\n"
    s,n=re.subn(pattern,'',s,flags=re.S)
    if n!=1:raise RuntimeError('No se localizó el bloque de estilos de marca antiguo')
# El encabezado de ubicación puede estar dentro del bloque de mapa tras la primera actualización.
s=s.replace('locationCol.insertBefore(map,heading||locationCol.firstChild)','locationCol.insertBefore(map,heading?.parentNode===locationCol?heading:locationCol.firstChild)')
p.write_text(s)

for relative in ['frontend/public-integrations.js','public-integrations.js']:
    p=ROOT/relative
    if not p.exists(): continue
    s=p.read_text();lines=s.splitlines(keepends=True)
    matches=[i for i,line in enumerate(lines) if "for(const [selector,url]of [['#mpiHeaderWordmark'" in line]
    if not matches and 'window.MPI_BRAND?.render(c);' in s:continue
    if len(matches)!=1:raise RuntimeError(f'Bloque de marca inesperado en {relative}')
    lines[matches[0]]=' window.MPI_BRAND?.render(c);\n'
    p.write_text(''.join(lines))

# Las dos comprobaciones estáticas siguen verificando la misma lógica, ahora en el módulo compartido.
p=ROOT/'tests/core.mjs'
if p.exists():
    lines=p.read_text().splitlines(keepends=True)
    for i,line in enumerate(lines):
        if "assert(publicHTML.includes('name.split(" in line:
            needle=json.dumps(r'v.name.split(/(\bPRIME\b)/)')
            lines[i]="assert(readFileSync(new URL('brand-identity.js',base),'utf8').includes("+needle+"),'PRIME debe resaltarse desde el nombre editable en el renderizador común.');\n"
        elif "assert(publicHTML.includes('tagline.split(" in line:
            needle=json.dumps(r'tagline.split(/\s*[·•]\s*/)',ensure_ascii=False)
            lines[i]="assert(readFileSync(new URL('brand-identity.js',base),'utf8').includes("+needle+"),'El eslogan compartido debe dividirse en palabras y separadores.');\n"
    p.write_text(''.join(lines))
print('Identidad unificada: textos CMS, mayúsculas, centrado y separadores blancos.')
