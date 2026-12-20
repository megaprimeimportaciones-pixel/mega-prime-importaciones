# Mega Prime — Calculadora Premium de importación y rentabilidad

Aplicación privada con dos modalidades:
- **Importación:** productos, subpartidas, FOB, flete, seguro, arancel general, referencia preferencial, FODINFA, ICE, otros tributos, IVA y gastos logísticos.
- **Compra local:** costo neto, IVA de compra y gastos adicionales.
- **Rentabilidad:** precios mayorista, eventual y PVP; margen sobre venta o recargo sobre costo.
- **Gestión:** expedientes privados en Supabase, historial, archivado, respaldos JSON, plantillas Excel y reportes Excel, CSV y PDF.

## Consulta de acuerdos comerciales

El módulo `trade-agreement-reference.mjs` consulta exclusivamente las tablas versionadas `public.trade_agreements`, `public.trade_agreement_versions` y `public.trade_agreement_rates`. Solo utiliza la versión activa, publicada y marcada como fuente verificada, con vigencia aplicable a la fecha de operación.

La versión Ecuador–China actualmente conservada en el administrador contiene 8.260 registros, pero sigue en estado borrador y pendiente de validación oficial. Por eso no se aplica ninguna preferencia de esa versión. No existe un fallback hacia los catálogos heredados.

Las tablas duplicadas heredadas `china_fta_tariff_reference` e `import_tariff_reference` fueron retiradas. El conjunto de 8.260 registros del acuerdo se conserva únicamente en el esquema versionado `trade_agreement_rates`, asociado a su borrador e historial.

El arancel general debe confirmarse en SENAE hasta incorporar una extracción oficial nacional NMF con vigencia, tributos fijos/variables y códigos complementarios/suplementarios.

Fuentes:
- Cronogramas oficiales: https://www.produccion.gob.ec/cronogramas-de-desgravacion/
- Consulta del Arancel Nacional SENAE: https://mesadeservicios.aduana.gob.ec/arancel/
- Guía de importación SENAE: https://www.aduana.gob.ec/servicio-al-ciudadano/para-importar/

## Fórmulas y controles

- CIF por producto = FOB + participación de flete + participación de seguro.
- Arancel = CIF × tasa general, salvo que se cumplan todos los controles para usar una preferencia verificada.
- FODINFA = CIF × tasa ingresada.
- El IVA de importación se estima sobre la base correspondiente a la operación y los tributos configurados; la tasa especial adicional solo se incluye cuando el usuario activa ese supuesto de cálculo.
- Los gastos logísticos se prorratean por FOB, CIF, cantidad, peso, volumen o partes iguales.
- La utilidad se calcula sobre el precio neto de venta; el IVA y otros impuestos trasladados no se consideran ganancia.
- Importes y tasas fuera de rango, pesos/volúmenes faltantes y criterios de prorrateo inválidos se rechazan.

La herramienta es una estimación de apoyo. No sustituye la clasificación arancelaria, la consulta oficial, la revisión de origen ni la declaración aduanera definitiva.

## Acceso y despliegue

La aplicación y su motor se mantienen únicamente en `frontend/preliquidacion-site/`. Cloudflare Pages sirve esa carpeta en https://preliquidacion.megaprimeimportaciones.com/. El inicio de sesión corresponde al subdominio y se mantienen los permisos de Supabase. El panel de la tienda abre ese destino directamente.

GitHub Pages publica la tienda desde la copia que prepara `scripts/prepare-pages.py`. La ruta `/estimador/`, las páginas de compatibilidad y la ruta anterior `/preliquidacion-site/` redirigen al subdominio. La calculadora de materiales permanece en la tienda.

## Expedientes y respaldos

Se mantienen las tablas `public.import_estimates` y `public.calculator_settings`. Al abrir el historial o un respaldo JSON, la aplicación adapta los importes antiguos en memoria. Se conservan el IVA separado del flete, los gastos locales, la tasa adicional, la opción de incluirla en la base del IVA y el seguro manual, incluso si vale cero. Los expedientes del estimador anterior mantienen su precisión interna. Las operaciones nuevas usan cuatro decimales.

La lectura no modifica el registro original. Solo el botón de guardado escribe en Supabase. Al guardar se usa el mismo formato para el historial y para la descarga de respaldo. Las pruebas de compatibilidad usan expedientes simulados.

## Retención de expedientes

- Política inicial de 30 días, configurable por el propietario a 1, 3, 7, 30 o 90 días.
- La limpieza diaria elimina únicamente expedientes no archivados e inactivos.
- Los expedientes archivados quedan protegidos.
- Los respaldos JSON descargados localmente son independientes de Supabase.

## Resolución COMEX 011-2023 (archivo aportado)
Se estructuraron sus 20 disposiciones del Anexo I en `legal-amendments.mjs`, con referencia de página, código, tipo de cambio y tasa literal cuando consta. La resolución reforma el Anexo I de la Resolución 002-2023 y entró en vigencia el 01-09-2023. Es una fuente de modificaciones históricas, no el Arancel Nacional completo ni un texto consolidado a diciembre de 2026. Sus datos se muestran como referencias legales y no sustituyen tasas actuales ni actualizan automáticamente el arancel general; cada código debe cotejarse con resoluciones posteriores y SENAE.


## Beneficio sector eléctrico — Decreto Ejecutivo 530
Se registró en `public.import_tax_benefit_reference` el Anexo 1 de 77 subpartidas del Acuerdo Ministerial MAE-MAE-2026-0121-AM, comunicado por SENAE en el Boletín 134-2026. El listado muestra IVA 0% e ISD 0%, con vigencia desde 2026-11-26. La consulta se realiza en Supabase por código.
**No se aplica por coincidencia de código solamente.** El usuario debe confirmar que la mercancía corresponde a la descripción del Anexo 1 y al alcance del artículo 194 del Reglamento LRTI. La aplicación al IVA de importación requiere esa confirmación; el ISD se mantiene como importe de transferencia real y debe comprobarse por operación antes de registrarlo como cero. No se extiende el beneficio a componentes independientes de kits o facturas mixtas.
Fuentes oficiales: Boletín SENAE 134-2026, Acuerdo MAE-MAE-2026-0121-AM y Decreto Ejecutivo 530.


## Consulta oficial SENAE
El portal SENAE documenta las rutas de ECUAPASS: Servicios informativos > 2.1.1 Arancel y 2.1.2 Tributos fijos. Los instructivos oficiales relacionados incluyen:
- [Consulta de nomenclatura de mercancías](https://www.aduana.gob.ec/gacnorm/data/SENAE-ISEE-2-8-009-V1.pdf)
- [Consulta de porcentaje de liberación y preferencia](https://www.aduana.gob.ec/gacnorm/data/2024/02/05/10/SENAE-ISEE-2-8-004-V2.pdf)
- [Consulta de tributos variables](https://www.aduana.gob.ec/gacnorm/data/SENAE-ISEE-2-8-003-V1.pdf)
- [Consulta del Arancel Nacional](https://mesadeservicios.aduana.gob.ec/arancel/)
No se implementó scraping del portal Ecuapass ni se inventó una API. El arancel NMF, tributos fijos/variables y preferencias distintas al TLC China deben verificarse con los datos oficiales de esa consulta hasta que SENAE publique un extracto autorizado para integración.


### Última comprobación
La regresión global del motor, los permisos, los archivos, la consulta de preferencias y la aplicación condicionada del Decreto 530 se ejecuta en GitHub Actions antes de publicar.
