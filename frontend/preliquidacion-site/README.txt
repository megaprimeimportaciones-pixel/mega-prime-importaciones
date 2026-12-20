CALCULADORA PREMIUM MEGA PRIME IMPORTACIONES

Este directorio contiene la única aplicación de preliquidación de Cloudflare Pages para https://preliquidacion.megaprimeimportaciones.com/.

Build settings existentes:
- Framework preset: None
- Build command: (vacío)
- Build output directory: frontend/preliquidacion-site
- Root directory: (vacío)

La aplicación Premium utiliza Supabase Auth, valida roles con staff_role() y calculator_staff_access(), guarda expedientes en public.import_estimates y parámetros en public.calculator_settings. La tienda principal y la calculadora de materiales no forman parte de este despliegue.

Archivos de ejecución: index.html, calculator.mjs, estimate-compatibility.mjs, product-importer.mjs, decree-530.mjs, legal-amendments.mjs, tariff-reference.mjs y trade-agreement-reference.mjs. El antiguo shell preliquidacion.js fue retirado del directorio activo y archivado en archive/legacy-preliquidacion/.

La documentación de expedientes está en CALCULADORA_PRELIQUIDACION.md, en la raíz del repositorio.

Acceso: el subdominio sirve directamente esta aplicación Premium. Los accesos heredados de la tienda, incluido /estimador/, se conservan únicamente como redirecciones de compatibilidad.

Modalidades diferenciadas: Importación muestra los campos aduaneros y de comercio exterior; Compra local oculta y deshabilita esos controles y utiliza precio neto de compra, IVA y tributos adicionales de línea cuando correspondan. La plantilla Excel de carga masiva se genera según la modalidad activa; el importador valida que el archivo corresponda a la modalidad seleccionada.

Último ajuste: TCH / manejo terminal, referencia imagen; formulario de operación y costos en tres columnas compactas en escritorio, dos en tablet y adaptación móvil. La modalidad de importación y compra local conserva sus campos y cálculos diferenciados.


Impresión directa: una tabla continua con paginación automática del navegador, encabezados repetidos y filas completas; A4 horizontal explícito de 297 × 210 mm. Se eliminó la división manual de seis productos por página que ocasionaba fragmentación de las celdas de rentabilidad.

Publicación de producción: la rama de Cloudflare Pages debe ser `main`; directorio de salida `frontend/preliquidacion-site`; comando de compilación y directorio raíz vacíos. Cualquier nuevo commit en `main` debe generar un despliegue de Production.
