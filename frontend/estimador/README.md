# Mega Prime — Calculadora básica de costos y rentabilidad

Aplicación única y ligera con dos modalidades de cálculo:
- **Importación:** FOB unitario, flete, seguro, arancel normal/preferencial, certificado de origen, FODINFA, ICE, otros cargos DAI, IVA por producto, gastos locales e IVA asociado.
- **Tasa especial adicional:** porcentaje opcional sobre CIF, separada de los tributos DAI y sumada al desembolso y al costo.\n- **Compra local:** precio unitario neto, IVA de compra por producto y otros gastos locales con su IVA.
- **Precios:** mayorista, eventual y PVP, con margen sobre venta o recargo sobre costo. Muestra precio sin IVA, precio final con IVA y utilidad estimada.
- **IVA recuperable:** cuando está activado, el IVA de compra/importación se presenta por separado y se excluye del costo económico estimado.
- **Gestión básica:** acceso Supabase, guardar, recuperar y eliminar cálculos; exportación CSV.

## Simplificación aplicada a partir de MEGA_PRIME_IMPORTACIONES_PREMIUM_LIMPIA.html
Se conservó la lógica central de costeo por producto, prorrateo de flete/seguro/gastos locales, tributos y cálculo de precios por canal. Se descartaron dashboard, gráficos, conciliación DAI/ECUAPASS, expedientes y archivos, pagos bancarios, importación automática XML/HTML, consultas SRI, simulaciones avanzadas, trazabilidad y respaldos locales duplicados.

## Datos que se ingresan\n- Flete, seguro y gastos locales se ingresan como valores monetarios totales de la operación. El IVA del flete y de los gastos locales se ingresa como monto, no como porcentaje.\n- ICE y otros tributos de cada producto se ingresan como montos totales de la línea del producto, no por unidad.\n- El IVA de compra/importación se ingresa como porcentaje para cada producto.\n\n## Fórmulas principales
- CIF por producto = FOB del producto + participación de flete + participación de seguro.
- Arancel = CIF por producto × tasa efectiva. Cuando se marca certificado, se aplica la tasa preferencial en lugar de sumar ambas.
- FODINFA = CIF por producto × tasa ingresada.
- IVA importación = base imponible estimada × tarifa de IVA. La base incorpora valor en aduana, arancel, FODINFA, ICE y otros tributos; la tasa especial adicional se incluye solo si se activa la casilla y consta como tasa o recargo en la DAI.
- Margen: precio neto = costo unitario / (1 − margen).
- Recargo: precio neto = costo unitario × (1 + recargo).
- IVA de venta se añade al precio neto, no se cuenta como utilidad.

## Consideraciones
Herramienta de estimación, no reemplaza la clasificación arancelaria, la verificación de tasas y bases vigentes, una declaración DAI ni el criterio contable/aduanero. El usuario debe ingresar tasas y valores correctos. El indicador de IVA recuperable es un supuesto de cálculo, no una determinación de elegibilidad tributaria.

## Despliegue
Código: `frontend/estimador/index.html`
Rama: `rebuild/import-estimator-isolated`
Tabla Supabase: `public.import_estimates` (RLS owner/editor).
Subdominio previsto: `estimador.megaprimeimportaciones.com`.

Actualización de publicación: 2026-12-08. Despliegue de producción activado tras configurar Cloudflare Pages.
\n## Regla de rentabilidad y tributos de venta\nLa utilidad unitaria siempre es precio neto de venta menos costo económico unitario. El IVA de venta y cualquier otro impuesto porcentual trasladado al cliente se calculan después sobre el precio neto, se muestran desglosados y se suman únicamente al total facturado. No se consideran ingresos ni utilidad. El margen real se calcula sobre venta neta, sin impuestos.\n

Autenticación: cliente browser UMD de Supabase, con manejo visible de errores de inicio de sesión y confirmación de sesión antes de abrir la calculadora.

## Módulos visuales y operativos incorporados desde la referencia RC7
- Panel de control con emblema León Mega Prime y tarjetas FOB, CIF, desembolso y costo económico.
- Gastos logísticos editables con tratamiento de IVA (sin IVA, importe IVA incluido o IVA adicional), tarifa y prorrateo por FOB, CIF, cantidad, peso, volumen o partes iguales.
- Pagos internacionales: capital transferido separado de comisión bancaria, ISD y otros cargos; el capital no se duplica en el costo de mercadería.
- Registro manual de liquidación SENAE (liquidado, liberado/pagado y saldo por pagar). Es un registro de conciliación y no se suma otra vez al costo estimado.
- Enlace directo al buscador oficial de aranceles SENAE: https://mesadeservicios.aduana.gob.ec/arancel/
- Plantilla Excel de carga masiva, importación de XLSX/XLS/CSV y reportes Excel y PDF.
- El catálogo arancelario queda separado de la interfaz y sus tasas pendientes de validación no se aplican automáticamente.

## Alcance y control
El capital de transferencias es un pago del FOB y no un costo adicional. Comisiones, ISD, otros cargos bancarios y gastos logísticos se incluyen una sola vez. Los valores de liquidación SENAE se registran para cotejo, sin duplicar los tributos calculados. La herramienta es estimativa y no sustituye la DAI ni la validación oficial.

Panel de navegación: sidebar con emblema León y accesos a Dashboard, Importaciones, Liquidaciones, Documentos, Costeo, Pagos, Reportes y Configuración; en pantallas pequeñas se adapta a navegación horizontal.

## Retención automática de expedientes en Supabase
- Política global inicial: 30 días desde la última modificación, configurable por el propietario a 1, 3, 7, 30 o 90 días.
- Un trabajo PostgreSQL pg_cron ejecuta la limpieza diariamente sin depender de que la calculadora esté abierta.
- Solo elimina expedientes no archivados e inactivos; los expedientes archivados quedan protegidos.
- La limpieza opera únicamente sobre public.import_estimates. No toca catálogo arancelario, autenticación, tienda, medios ni otras tablas.
- Los respaldos JSON descargados localmente permanecen bajo control del usuario y son independientes de Supabase.


## Auditoría de cálculos — controles reforzados
- El motor rechaza cantidades, importes y porcentajes negativos o fuera de rango; ya no convierte silenciosamente entradas incorrectas en cero ni recorta tasas superiores al 100%.
- Los prorrateos por peso o volumen exigen que todos los productos tengan la magnitud informada; no distribuyen silenciosamente el gasto usando FOB si falta el dato.
- Los gastos se distribuyen por el criterio seleccionado y se comprueba que la suma asignada conserve el total ingresado.
- La base estimada del IVA de importación incorpora la tasa especial adicional como recargo. Debe cotejarse con la DAI y los tributos que legalmente integren la base de cada subpartida.
- El IVA de gastos locales y de venta se presenta separado; no se considera utilidad cuando es trasladado al cliente.
- En carga masiva, peso y volumen se leen de las columnas de la plantilla sin sobrescribir los datos.

La casilla «Incluir la tasa especial en la base del IVA» es opcional porque su tratamiento debe cotejarse con la liquidación DAI concreta; no se presume automáticamente que toda tasa adicional integra esa base.


## Tarifa IVA de referencia
La interfaz usa 13% como valor inicial general conforme a la tarifa publicada actualmente por el SRI al momento de esta auditoría (diciembre de 2026). La tarifa es editable por producto y por factura logística; no se fuerza a todas las mercancías o servicios. Las operaciones guardadas conservan la tarifa que tenían registrada.
