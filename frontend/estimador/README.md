# Estimador Mega Prime — aplicación independiente

Ruta de despliegue prevista: `estimador.megaprimeimportaciones.com`.

## Alcance inicial incluido
- Autenticación Supabase existente; no crea usuarios ni roles nuevos.
- Modo importación: FOB, flete, seguro, CIF, arancel normal/preferencial, FODINFA, ICE/otros DAI, IVA de importación y gastos locales con IVA separado.
- Modo compra local: compra neta, descuento, IVA de compra separado y otros gastos con IVA separado.
- Precios por canal mayorista, eventual y PVP; método margen sobre venta o recargo sobre costo; IVA de venta separado de utilidad.
- Guardado, actualización, recuperación y eliminación de expedientes propios en `public.import_estimates`.
- Exportación CSV.
- Interfaz adaptable a escritorio, tablet y móvil.

## Fórmulas y límites
- CIF estimado = FOB + flete internacional + seguro.
- Arancel por producto = CIF asignado × tasa efectiva. Si certificado = SI, usa exclusivamente la tasa preferencial ingresada; no suma tasas ni valida el certificado.
- FODINFA = CIF × tasa ingresada.
- IVA importación estimado = (CIF + arancel + FODINFA + ICE/otros DAI) × tasa ingresada.
- Margen: precio neto = costo / (1 - margen); el margen debe ser inferior a 100%.
- Recargo: precio neto = costo × (1 + recargo).
- IVA de venta se calcula por separado y no forma parte de la utilidad.
- La base y la tarifa de cada tributo deben verificarse con SENAE/Ecuapass/SRI. El estimador no clasifica subpartidas, no consulta ni valida certificados, no presenta declaraciones y no sustituye asesoría aduanera/contable.
- El modo compra local acepta IVA de compra ingresado como importe separado; no determina automáticamente la recuperabilidad fiscal del crédito.

## Despliegue
La rama de construcción es `rebuild/import-estimator-isolated`. El HTML está en `frontend/estimador/index.html`.
La tabla nueva fue creada en el proyecto Supabase conectado mediante la migración `20261208183000_create_import_estimates`.
Antes de producción se requiere:
1. Validar inicio de sesión con propietario y editor reales.
2. Probar guardar, actualizar, recuperar, eliminar y exportar.
3. Confirmar el cálculo contra casos de prueba conocidos.
4. Configurar el proyecto de Pages/Cloudflare para publicar la carpeta `frontend/estimador` bajo el subdominio y configurar DNS/TLS.
5. Solo después de aceptación retirar el módulo antiguo, rutas, archivos Storage y expedientes históricos según la solicitud del propietario.
