# Publicación independiente de la Calculadora de Materiales MEGA PRIME

## Objetivo
Publicar exclusivamente la aplicación de materiales en:
`https://calculadora.megaprimeimportaciones.com/`

No es la calculadora de preliquidación. No requiere comprar otro dominio ni crear otra base de datos.

## Proyecto Cloudflare Pages
Nombre sugerido: `mpi-calculadora-materiales`
Repositorio Git: `megaprimeimportaciones-pixel/mega-prime-importaciones`
Rama de producción: `main`
Directorio raíz: dejar vacío (raíz del repositorio).
Comando de compilación:
`python3 scripts/prepare-materials-pages.py dist-materiales`
Directorio de salida:
`dist-materiales`

Variable de entorno de compilación:
- `PYTHON_VERSION=3.12`

El workflow `Preparar Calculadora de Materiales para Cloudflare` valida y genera un artefacto `calculadora-materiales-cloudflare` como respaldo. La integración Git de Cloudflare Pages permite publicar automáticamente los cambios futuros de la rama `main` usando el comando y directorio indicados.

## Dominio personalizado
Después de la primera publicación, en el proyecto Pages:
1. Abrir Custom domains.
2. Seleccionar Set up a custom domain.
3. Escribir `calculadora.megaprimeimportaciones.com`.
4. Seguir la vinculación de DNS que ofrece Cloudflare Pages.
5. No crear un registro A ni cambiar registros del dominio raíz. No borrar registros existentes.
6. Esperar a que Cloudflare valide el dominio y emita SSL.

## Qué conserva
- La calculadora de materiales existente y sus fórmulas.
- La conexión a la misma instancia Supabase y sus tablas.
- La configuración, precios y administración ya guardados.
- Los estilos y fuentes premium compartidos, empaquetados para que el subdominio no dependa de rutas de la tienda.
- La tienda principal y la calculadora de preliquidación sin cambios de dominio.

## SEO
El HTML incorpora título, descripción, canonical, Open Graph y datos estructurados WebApplication. El paquete incluye `robots.txt` y `sitemap.xml`. Después de que el dominio responda correctamente por HTTPS:
- Enviar `https://calculadora.megaprimeimportaciones.com/sitemap.xml` en Google Search Console.
- Añadir la propiedad del subdominio a Bing Webmaster Tools y enviar el mismo sitemap.
- Comprobar la inspección de URL y la indexación. La indexación y la posición dependen de los buscadores y no se pueden garantizar.

## Verificación previa al cierre
- La portada carga en el dominio personalizado.
- `/conexion.json` responde sin caché y contiene solo URL Supabase y clave publicable.
- `/config.js`, CSS, JS y fuentes responden sin 404.
- La calculadora recupera su configuración publicada.
- Las operaciones de cálculo, impresión y vista móvil funcionan.
- La administración requiere autenticación y mantiene permisos actuales.
- Los registros DNS de `megaprimeimportaciones.com` y la tienda principal permanecen intactos.
