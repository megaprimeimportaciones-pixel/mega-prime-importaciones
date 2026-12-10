CALCULADORA PREMIUM MEGA PRIME IMPORTACIONES

Este directorio es el artefacto independiente de Cloudflare Pages para https://preliquidacion.megaprimeimportaciones.com/.

Build settings existentes:
- Framework preset: None
- Build command: (vacío)
- Build output directory: frontend/preliquidacion-site
- Root directory: (vacío)

La aplicación incluye su propio inicio de sesión Supabase y panel de parámetros exclusivo del propietario. Los roles se validan con staff_role(). Los expedientes se almacenan en public.import_estimates; la configuración se almacena en public.calculator_settings. La tienda principal no forma parte de este despliegue.

Archivos de ejecución: index.html, calculator.mjs, decree-530.mjs, legal-amendments.mjs, tariff-reference.mjs y trade-agreement-reference.mjs.

Release marker: Mega Prime Premium estimator · 2026-12-09 · build 5.

Panel administrativo: se retiró el acceso heredado que apuntaba a una ruta 404; se conserva el botón de acceso a /estimador/ para la Calculadora Premium.

Modalidades diferenciadas: Importación muestra los campos aduaneros y de comercio exterior; Compra local oculta y deshabilita esos controles y utiliza precio neto de compra, IVA y tributos adicionales de línea cuando correspondan. La plantilla Excel de carga masiva se genera según la modalidad activa; el importador valida que el archivo corresponda a la modalidad seleccionada.

Último ajuste: TCH / manejo terminal, referencia imagen; formulario de operación y costos en tres columnas compactas en escritorio, dos en tablet y adaptación móvil. La modalidad de importación y compra local conserva sus campos y cálculos diferenciados.


Impresión directa: una tabla continua con paginación automática del navegador, encabezados repetidos y filas completas; A4 horizontal explícito de 297 × 210 mm. Se eliminó la división manual de seis productos por página que ocasionaba fragmentación de las celdas de rentabilidad.

Publicación de producción: la rama de Cloudflare Pages debe ser `main`; directorio de salida `frontend/preliquidacion-site`; comando de compilación y directorio raíz vacíos. Cualquier nuevo commit en `main` debe generar un despliegue de Production.
