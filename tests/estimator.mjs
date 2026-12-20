import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { calculateEstimate, resolveAppliedDuty } from '../frontend/estimador/calculator.mjs';
import {parseProductWorkbook,parseImportNumber,normalizeImportHeader,mapProductRows,createProductSku} from '../frontend/estimador/product-importer.mjs';
import {evaluateChinaFtaRecord,normalizeTariffCode} from '../frontend/estimador/tariff-reference.mjs';
import {evaluateChinaFtaRecord as evaluatePreliquidationChinaFta} from '../frontend/preliquidacion-site/tariff-reference.mjs';
import {evaluateAnnualAgreementRecord,parseTariffComponents} from '../frontend/estimador/trade-agreement-reference.mjs';
import {lookupTradeAgreement} from '../frontend/estimador/trade-agreement-reference.mjs';
import {evaluateAnnualAgreementRecord as evaluatePreliquidationAnnual} from '../frontend/preliquidacion-site/trade-agreement-reference.mjs';
import {findResolution0112023,listResolution0112023} from '../frontend/estimador/legal-amendments.mjs';
import {findDecree530Benefit,listDecree530Codes} from '../frontend/estimador/decree-530.mjs';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' != '+expected);

const workbookSheets={
 'Instrucciones':[['PLANTILLA MEGA PRIME'],['Completa la hoja Productos']],
 'Productos':[
  [''],
  ['Código SKU','Producto / descripción','Tipo de adquisición','Subpartida (10 dígitos)','Cantidad comercial','Unidad comercial','FOB unitario (USD)'],
  ['PC-001','POLYCARBONATE SOLID SHEET +1UV','Importado','3920610000','50,','unidad','20,54'],
  ['PC-002','2 WALL POLYCARBONATE HOLLOW SHEET','Importado','3920610000',25,'unidad',87]
 ]
};
const fakeXlsx={utils:{sheet_to_json(sheet,opts){
 if(opts.header===1)return sheet;
 const header=sheet[opts.range||0]||[];
 return sheet.slice((opts.range||0)+1).map(row=>Object.fromEntries(header.map((key,i)=>[key,row[i]??''])));
}}};
const parsedProducts=parseProductWorkbook(fakeXlsx,{SheetNames:Object.keys(workbookSheets),Sheets:workbookSheets},'importacion');
assert.equal(normalizeImportHeader('Producto / descripción'),'producto_descripcion');
assert.equal(parsedProducts.sheetName,'Productos');
assert.equal(parsedProducts.headerRow,1);
assert.equal(parsedProducts.products.length,2);
assert.equal(parsedProducts.products[0].name,'POLYCARBONATE SOLID SHEET +1UV');
assert.equal(parsedProducts.products[0].sku,'PC-001');
const generatedSku=createProductSku([],new Date('2026-12-17T12:00:00Z'),()=>0.123456);
assert.match(generatedSku,/^MPI-20261217-[A-Z0-9]{6}$/);
assert.notEqual(createProductSku([generatedSku],new Date('2026-12-17T12:00:00Z'),()=>0.123456),generatedSku);
assert.notEqual(createProductSku(new Set([generatedSku]),new Date('2026-12-17T12:00:00Z'),()=>0.123456),generatedSku);
assert.equal(parsedProducts.products[0].subpartida,'3920610000');
assert.equal(parsedProducts.products[0].qty,50);
assert.equal(parseImportNumber('50,'),50);
assert.equal(parseImportNumber('20.54'),20.54);
assert.equal(parseImportNumber('20,54'),20.54);
assert.equal(parseImportNumber('125.75'),125.75);
assert.equal(parseImportNumber('125,75'),125.75);
assert.equal(parseImportNumber('$ 1.234,56'),1234.56);
assert.equal(parseImportNumber('$ 1,234.56'),1234.56);
assert.equal(parseImportNumber('1.234,56'),1234.56);
assert.equal(parseImportNumber('1,234.56'),1234.56);
assert.equal(parsedProducts.products[0].unit,20.54);
assert.throws(()=>mapProductRows([{producto:'Sin cantidad',unit:5}],'importacion'),/falta Cantidad/);
assert.throws(()=>mapProductRows([{producto:'Sin precio',cantidad:1}],'importacion'),/falta FOB/);
assert.throws(()=>mapProductRows([{producto:'Precio cero',cantidad:1,unit:0}],'importacion'),/valores numéricos no válidos/);
assert.equal(parsedProducts.products[0].duty,null);
assert.equal(parsedProducts.products[0].dutyManual,false);
const explicitDutyRows=mapProductRows([{sku:'PC-003',producto:'Producto con arancel manual',subpartida:'3925900000',cantidad:1,unit:20,arancel_normal_pct:'0'}],'importacion');
assert.equal(explicitDutyRows[0].duty,0);
assert.equal(explicitDutyRows[0].dutyManual,true);
const sixDigitRows=mapProductRows([{sku:'HS-001',producto:'Partida internacional',subpartida:'392061',cantidad:1,unit:20}],'importacion');
assert.equal(sixDigitRows[0].subpartida,'392061');
assert.throws(()=>mapProductRows([{sku:'HS-002',producto:'Código excesivo',subpartida:'3920610000111',cantidad:1,unit:20}],'importacion'),/6 dígitos de partida o 10 dígitos/);
assert.deepEqual(parseTariffComponents('10 + USD 5.5 por kg.'),{adValoremRate:10,specificAmount:5.5,specificUnit:'kg',raw:'10 + USD 5.5 por kg.'});
assert.deepEqual(parseTariffComponents('1% + USD 0.25 G.A.L.'),{adValoremRate:1,specificAmount:0.25,specificUnit:'gal',raw:'1% + USD 0.25 G.A.L.'});
assert.deepEqual(parseTariffComponents('1 + USD 0.63/Kg'),{adValoremRate:1,specificAmount:0.63,specificUnit:'kg',raw:'1 + USD 0.63/Kg'});
assert.equal(parseTariffComponents('E').adValoremRate,null);
assert.deepEqual(parseTariffComponents('USD 0.63/Kg'),{adValoremRate:0,specificAmount:0.63,specificUnit:'kg',raw:'USD 0.63/Kg'});
assert.deepEqual(parseTariffComponents('5 % + US$1.2 por kg'),{adValoremRate:5,specificAmount:1.2,specificUnit:'kg',raw:'5 % + US$1.2 por kg'});
assert.equal(parseTariffComponents('0,8 + USD O,6/kg').unsupported,true,'Un OCR ambiguo no debe interpretarse como tarifa específica pura.');

const productUIHtml=await readFile(new URL('../frontend/estimador/index.html',import.meta.url),'utf8');
const productTableBlock=productUIHtml.slice(productUIHtml.indexOf('function drawProducts(){'),productUIHtml.indexOf("$('products').addEventListener('change'"));
assert.ok(productTableBlock.includes('inputmode="decimal"'),'Los campos manuales de productos deben aceptar coma y punto decimal.');
assert.ok(productTableBlock.includes('parseImportNumber(e.target.value'),'La entrada manual debe utilizar el mismo parser decimal que Excel.');
assert.doesNotMatch(productTableBlock,/type="number"/,'La tabla manual no debe bloquear la coma decimal con inputs numéricos nativos.');
const newItemBlock=productUIHtml.slice(productUIHtml.indexOf('function newItem(){'),productUIHtml.indexOf('function drawCosts(){'));
assert.ok(newItemBlock.includes("name:''"),'Las filas nuevas deben iniciar sin nombres comerciales inventados.');
assert.ok(productUIHtml.includes("const item=newItem();item.sku=createProductSku(items.map(p=>p.sku));items.push(item);"),'El SKU debe generarse al añadir el producto, no durante la inicialización del módulo.');
const preliquidationUIHtml=await readFile(new URL('../frontend/preliquidacion-site/index.html',import.meta.url),'utf8');
assert.ok(preliquidationUIHtml.includes("let mode='importacion',items=[]"),'La calculadora debe iniciar sin filas de productos precargadas.');
assert.ok(preliquidationUIHtml.includes("const paymentSection=$('payments');if(paymentSection)paymentSection.hidden=local;"),'Las compras locales no deben mostrar el formulario de transferencias internacionales.');
assert.ok(preliquidationUIHtml.includes("const logisticsTitle=document.querySelector('#extraLogistics .section-title');if(logisticsTitle)logisticsTitle.textContent=local?'Gastos adicionales de compra local'"),'Los gastos locales deben mostrar títulos propios, no encabezados de desaduanización.');
assert.ok(preliquidationUIHtml.includes("logistics:next==='compra_local'?[]:defaultLogistics()"),'Una nueva modalidad de compra local no debe heredar filas predeterminadas de gastos de importación.');
assert.ok(preliquidationUIHtml.includes("mode==='compra_local'?'Transporte local / gasto adicional'"),'Los nuevos gastos locales deben tener un concepto predeterminado apropiado.');

const productToolsBlock=preliquidationUIHtml.slice(preliquidationUIHtml.indexOf('<div class="product-file-tools"'),preliquidationUIHtml.indexOf('<div id="tariffAgreementOverview"'));
const topActions=preliquidationUIHtml.slice(preliquidationUIHtml.indexOf('<div class="top-actions">'),preliquidationUIHtml.indexOf('<div class="help" id="backupStatus">'));
assert.ok(topActions.includes('id="calculate"')&&topActions.includes('Recalcular'),'El botón de cálculo debe identificarse como Recalcular.');
assert.ok(topActions.includes('id="save"')&&topActions.includes('Guardar expediente'),'El guardado de Supabase debe distinguirse como Guardar expediente.');
assert.ok(topActions.includes('id="pdfReport"')&&topActions.includes('Descargar PDF'),'La descarga del documento debe distinguirse como Descargar PDF.');
assert.ok(preliquidationUIHtml.includes('id="insuranceMode"'),'La calculadora debe ofrecer selector de modalidad de seguro.');
assert.ok(preliquidationUIHtml.includes('Valores predeterminados · administración del propietario'),'El panel de propietario debe identificarse como configuración general.');
assert.ok(preliquidationUIHtml.includes('configuración inicial para nuevas liquidaciones'),'Los parámetros administrativos deben distinguirse de los valores de cada operación.');
assert.ok(preliquidationUIHtml.includes('Prorrateo aplicado a esta liquidación'),'El prorrateo editable debe identificarse como valor específico del expediente.');
assert.ok(preliquidationUIHtml.includes('Tratamiento del IVA en esta liquidación'),'El tratamiento de IVA por expediente debe distinguirse de su valor inicial administrativo.');
assert.ok(preliquidationUIHtml.includes('IVA de venta para esta operación (%)'),'El IVA de venta debe identificarse como valor específico de la operación.');
assert.ok(preliquidationUIHtml.includes('FODINFA aplicada en esta importación (%)'),'La tasa mostrada en costos debe identificarse como la aplicada en la importación actual.');
assert.ok(preliquidationUIHtml.includes('Tributos aduaneros adicionales')&&preliquidationUIHtml.includes('Porcentaje sobre CIF')&&preliquidationUIHtml.includes('Importe por unidad')&&preliquidationUIHtml.includes('Importe fijo total'),'Los recargos aduaneros deben permitir porcentaje, importe específico e importe fijo en un módulo avanzado separado.');
assert.ok(!preliquidationUIHtml.includes('id="specialInVatBase"')&&!preliquidationUIHtml.includes('id="specialRate"'),'No deben quedar campos genéricos duplicados para recargos aduaneros.');
assert.ok(preliquidationUIHtml.includes('data-admin-tab="taxes"')&&preliquidationUIHtml.includes('data-admin-tab="margins"')&&preliquidationUIHtml.includes('data-admin-tab="methods"'),'La administración debe ofrecer tres pestañas para impuestos, márgenes y métodos.');
assert.ok(preliquidationUIHtml.includes('id="adminTabTaxes"')&&preliquidationUIHtml.includes('id="adminTabMargins"')&&preliquidationUIHtml.includes('id="adminTabMethods"')&&preliquidationUIHtml.includes('function activateAdminConfigTab'),'Cada pestaña debe mostrar únicamente su grupo sin eliminar los controles de guardado.');

assert.ok(preliquidationUIHtml.includes('Flete internacional neto USD'),'Los costos de importación deben conservar el campo de flete internacional.');
assert.ok(!preliquidationUIHtml.includes('freightVat')&&!preliquidationUIHtml.includes('IVA del flete USD'),'No debe existir un campo ni un importe de IVA asociado al flete internacional.');
assert.ok(!preliquidationUIHtml.includes('Gastos de nacionalización sin IVA USD')&&!preliquidationUIHtml.includes('IVA de gastos locales USD')&&!preliquidationUIHtml.includes('Otros gastos locales adicionales sin IVA USD'),'Los gastos locales de importación deben capturarse únicamente en la tabla Añadir gasto.');
assert.ok(preliquidationUIHtml.includes('Solo IVA (importe USD)'),'La tabla de gastos debe permitir registrar una factura cuyo IVA se informa por separado.');
assert.ok(preliquidationUIHtml.includes('Gastos locales anteriores (migrados)'),'Los expedientes antiguos deben conservar los importes locales al trasladarlos a la tabla de gastos.');
assert.ok(preliquidationUIHtml.includes('class="cost-help-btn"')&&preliquidationUIHtml.includes('class="cost-help-pop" role="tooltip"'),'Cada rubro debe tener ayuda contextual para explicar qué valor ingresar.');
assert.ok(preliquidationUIHtml.includes("id==='fodinfa'?' readonly aria-readonly=\"true\"'"),'FODINFA debe mostrar la tasa administrativa configurada y evitar cambios accidentales.');
assert.ok(preliquidationUIHtml.includes('Si un concepto no aplica, déjalo en 0.'),'La guía debe indicar que los rubros no aplicables se dejan en cero.');
assert.ok(preliquidationUIHtml.includes("money=n=>formatMoney(n)"),'Los importes visibles deben usar formato decimal ecuatoriano uniforme.');

assert.ok(preliquidationUIHtml.includes('class="vat-treatment-help-btn"')&&preliquidationUIHtml.includes('id="vatTreatmentHelp"'),'El tratamiento del IVA debe tener una ayuda contextual.');
assert.ok(preliquidationUIHtml.includes('.vat-treatment-help-btn:hover+.vat-treatment-tooltip')&&preliquidationUIHtml.includes('.vat-treatment-help-btn:focus+.vat-treatment-tooltip'),'La explicación del tratamiento del IVA debe aparecer al pasar el cursor o al enfocar el botón.');
assert.ok(preliquidationUIHtml.includes('class="vat-treatment-current" id="vatTreatmentCurrent"'),'El campo debe conservar una indicación breve sin mostrar el párrafo completo permanentemente.');
assert.ok(!preliquidationUIHtml.includes('Se utiliza la selección de IVA acreditable de la información de la operación.</div>'),'El texto largo fijo del tratamiento aplicado debe eliminarse.');

assert.ok(preliquidationUIHtml.includes('id="insuranceHelpBtn"')&&preliquidationUIHtml.includes('id="insurancePopover"'),'La ayuda del seguro debe abrirse en una ventana flotante.');
assert.ok(preliquidationUIHtml.includes('class="insurance-popover" role="tooltip" hidden'),'La ayuda flotante debe permanecer cerrada por defecto.');
assert.ok(preliquidationUIHtml.includes('.insurance-field{position:relative')&&preliquidationUIHtml.includes('z-index:1000'),'La ayuda debe superponerse sin aumentar la altura del panel.');
assert.ok(!preliquidationUIHtml.includes('id="insuranceHelp"'),'El párrafo largo permanente del seguro debe eliminarse.');
assert.ok(preliquidationUIHtml.includes('button.setAttribute(\'aria-expanded\',String(open))'),'El botón de ayuda debe exponer accesiblemente su estado abierto/cerrado.');
assert.ok(preliquidationUIHtml.includes('id="insurancePreview" class="insurance-preview"'),'El cálculo del seguro debe mostrar solo una vista previa compacta.');
assert.ok(preliquidationUIHtml.includes('id="insuranceManualWrap" hidden'),'El campo manual del seguro debe estar oculto inicialmente cuando se usa el 1% automático.');
assert.ok(preliquidationUIHtml.includes("const selected=selector.value,manual=selected!=='presumptive';"),'El campo de importe debe aparecer solo al elegir póliza en USD o porcentaje manual.');
assert.ok(preliquidationUIHtml.includes("const value=insuranceMode==='presumptive'?1:"),'El cálculo presuntivo debe tomar siempre el 1% aunque no exista un campo numérico visible.');
assert.ok(preliquidationUIHtml.includes("if(wrap)wrap.hidden=!manual;"),'Cambiar de modalidad debe mostrar u ocultar el campo manual sin dejar espacios vacíos.');


assert.ok(preliquidationUIHtml.includes('Otros tributos / recargos aduaneros USD'),'La columna de otros tributos debe identificar recargos aduaneros opcionales.');
assert.ok(preliquidationUIHtml.includes('Salvaguardia, antidumping, derechos compensatorios'),'La ayuda debe aclarar qué conceptos pueden registrarse manualmente cuando correspondan.');
assert.ok(preliquidationUIHtml.includes('THC / manejo de terminal portuaria'),'Los gastos logísticos deben identificar correctamente THC.');
assert.ok(preliquidationUIHtml.includes('class="costs-guide"')&&preliquidationUIHtml.includes('Si un concepto no aplica, déjalo en 0.'),'La sección de costos debe mostrar una guía breve y evitar la duplicación de facturas.');

assert.ok(preliquidationUIHtml.includes('value="presumptive">Sin póliza: aplicar 1% presuntivo automático'),'El seguro presuntivo del 1% debe ser la opción para mercancía sin póliza.');
assert.ok(preliquidationUIHtml.includes('value="usd">Póliza contratada: ingresar valor USD'),'Debe permitir ingresar el valor real de una póliza en USD.');
assert.ok(preliquidationUIHtml.includes('value="percent">Ingresar porcentaje sobre FOB (%)'),'Debe permitir ingresar un porcentaje personalizado sobre FOB.');
assert.ok(preliquidationUIHtml.includes('costInputs.insurance=insurance.amount'),'El cálculo debe recibir el seguro resuelto para integrar el CIF.');
assert.ok(preliquidationUIHtml.includes('insurance:mode===\'importacion\'?{mode:currentInsurance().mode,value:currentInsurance().value}:null'),'El modo y valor del seguro deben persistir en expedientes y respaldos.');

assert.ok(preliquidationUIHtml.includes("doc.save(pdfName)"),'La descarga PDF debe usar el mecanismo de guardado del generador PDF.');
assert.ok(preliquidationUIHtml.includes("button.textContent='Calculando…'")&&preliquidationUIHtml.includes('Cálculo actualizado correctamente.'),'Recalcular debe mostrar estado de ejecución y confirmación.');
assert.ok(preliquidationUIHtml.includes('id="modeStatus"')&&preliquidationUIHtml.includes('aria-live="polite"'),'El selector de modalidad debe mostrar claramente el modo activo.');
assert.ok(!preliquidationUIHtml.includes("document.querySelectorAll('[data-mode]')"),'El selector de modalidad nunca debe seleccionar el body ni elementos ajenos a los botones.');
assert.ok(preliquidationUIHtml.includes("document.querySelectorAll('.mode-selector button[data-mode]')"),'La sincronización de modalidad debe limitarse a los botones Importación y Compra local.');
assert.ok(preliquidationUIHtml.includes('aria-pressed="true"')&&preliquidationUIHtml.includes('button.setAttribute(\'aria-pressed\',String(selected))'),'Los botones de modalidad deben exponer correctamente su estado seleccionado.');
assert.ok(preliquidationUIHtml.includes('body[data-mode="compra_local"] #operation .field:has(#originCountry)')&&preliquidationUIHtml.includes('body[data-mode="compra_local"] #operation .field:has(#incoterm)'),'En compra local deben ocultarse los campos exclusivos de país de origen e Incoterm.');
assert.ok(preliquidationUIHtml.includes('body[data-mode="compra_local"] #payments'),'En compra local deben ocultarse los pagos internacionales.');
assert.ok(preliquidationUIHtml.includes("mode==='importacion'?[['freight'")&&preliquidationUIHtml.includes(":[['localExpenses'"),'Los campos de costos deben cambiar entre importación y compra local sin mezclar conceptos.');

assert.ok(preliquidationUIHtml.includes("button.textContent='Guardando…'")&&preliquidationUIHtml.includes('Expediente guardado correctamente en el Historial.'),'Guardar expediente debe bloquear dobles envíos y confirmar el guardado.');

assert.ok(productToolsBlock.includes('Consultar subpartidas TLC')&&productToolsBlock.includes('+ Agregar producto'),'Los botones de consulta TLC y agregar producto deben estar dentro del bloque único de herramientas.');
assert.ok(productToolsBlock.includes('class="product-tools-group"')&&productToolsBlock.includes('Carga y consultas')&&productToolsBlock.includes('Agregar y administrar productos'),'Las herramientas deben estar agrupadas en dos filas con títulos claros.');
assert.equal((preliquidationUIHtml.match(/id="lookupTariffs"/g)||[]).length,1,'El botón TLC debe existir una sola vez para no duplicar eventos.');
assert.equal((preliquidationUIHtml.match(/id="add"/g)||[]).length,1,'El botón Agregar producto debe existir una sola vez para no duplicar eventos.');

assert.ok(preliquidationUIHtml.includes('data-bulk-check="certificate"'),'La columna de certificado debe ofrecer control para marcar o desmarcar todos los productos.');
assert.ok(preliquidationUIHtml.includes('money=n=>formatMoney(n)'),'Todos los importes visibles deben utilizar el formateador decimal estable.');
assert.ok(preliquidationUIHtml.includes('round4=n=>{const v=Number(n)||0;return Math.round((v+Math.sign(v)*Number.EPSILON)*10000)/10000}'),'Los importes ingresados en transferencias deben normalizarse a cuatro decimales.');
assert.ok(preliquidationUIHtml.includes('.product-table input[type="checkbox"]')&&preliquidationUIHtml.includes('min-width:18px!important')&&preliquidationUIHtml.includes('height:18px!important'),'Las casillas de verificación deben conservar tamaño compacto y no heredar el ancho de los campos de texto.');
assert.ok(preliquidationUIHtml.includes('.product-table thead th{')&&preliquidationUIHtml.includes('white-space:normal!important')&&preliquidationUIHtml.includes('overflow-wrap:anywhere'),'Los títulos de columnas deben ajustarse en varias líneas sin ampliar innecesariamente la tabla.');
assert.ok(preliquidationUIHtml.includes('.product-table thead th:nth-child(15)')&&preliquidationUIHtml.includes('.product-table thead th:nth-child(16)'),'Las columnas de certificado y origen/transporte deben tener anchos compactos específicos.');
assert.ok(preliquidationUIHtml.includes('.product-table tbody td{')&&preliquidationUIHtml.includes('padding:4px 5px!important'),'Las filas de productos deben reducir espacios internos sin eliminar la legibilidad.');

for(const paymentField of ['payCapital','payFee','payIsd','payOther'])assert.ok(preliquidationUIHtml.includes('id="'+paymentField+'" type="number" min="0" step="any"'),'El campo '+paymentField+' debe admitir precisión decimal superior a dos posiciones.');
assert.ok(preliquidationUIHtml.includes("money(cap+fees)"),'Los totales de transferencias deben utilizar el formato monetario de precisión completa.');

assert.ok(preliquidationUIHtml.includes(":'<th>IVA compra %</th><th>ICE total línea USD</th><th title=\"Otros impuestos o recargos de compra local, si corresponden\">Otros tributos línea USD</th>'"),'La modalidad local debe dibujar columnas de IVA, ICE y otros tributos.');
assert.ok(!preliquidationUIHtml.includes('body[data-mode="compra_local"] #productHead th:nth-child(4)'), 'La modalidad local no debe ocultar la columna de cantidad comercial.');
assert.ok(!preliquidationUIHtml.includes('body[data-mode="compra_local"] #productHead th:nth-child(n+7)'), 'La modalidad local no debe ocultar IVA, tributos ni la acción de eliminar.');

assert.ok(preliquidationUIHtml.includes('data-bulk-check="originRequirementsConfirmed"'),'La columna de origen y transporte debe ofrecer control masivo independiente.');
const productToolsStart=preliquidationUIHtml.indexOf('<div class="product-file-tools"');
const productToolsEnd=preliquidationUIHtml.indexOf('</div><div id="tariffAgreementOverview"',productToolsStart);
const productToolsMarkup=preliquidationUIHtml.slice(productToolsStart,productToolsEnd);
assert.ok(productToolsMarkup.includes('id="lookupTariffs"'),'Consultar subpartidas TLC debe estar dentro del panel de herramientas.');
assert.ok(productToolsMarkup.includes('id="add"'),'Agregar producto debe estar dentro del panel de herramientas.');
assert.equal((preliquidationUIHtml.match(/id="lookupTariffs"/g)||[]).length,1,'El botón TLC debe existir una sola vez y conservar su ID.');
assert.equal((preliquidationUIHtml.match(/id="add"/g)||[]).length,1,'Agregar producto debe existir una sola vez y conservar su ID.');
assert.ok(productToolsMarkup.indexOf('id="lookupTariffs"')<productToolsMarkup.indexOf('id="add"'),'La consulta TLC debe estar en la fila principal y agregar producto en la fila de acciones.');

assert.ok(preliquidationUIHtml.includes("items.forEach(p=>{p[key]=markAll;p.preferenceVerified=false;})"),'La acción masiva debe actualizar todos los productos e invalidar la elegibilidad anterior para recalcularla.');
assert.ok(preliquidationUIHtml.includes("$('productSection').addEventListener('click',e=>{const bulk=e.target.closest('[data-bulk-check]');"),'Los controles masivos del encabezado deben recibir eventos desde el contenedor de la tabla, no solo desde el cuerpo.');
assert.ok(preliquidationUIHtml.includes("syncModeUI();calculate();void lookupTariffsForItems();show('Cálculo recuperado.')"),'Abrir un expediente del historial debe restaurar la interfaz de su modalidad importada o local.');
assert.ok(preliquidationUIHtml.includes("mode=data.kind==='compra_local'?'compra_local':'importacion'"),'El historial debe validar la modalidad guardada antes de restaurar el expediente.');
assert.ok(preliquidationUIHtml.includes("async function lookupTariffsForItems(){\n const lookupGeneration=++tariffLookupGeneration;\n if(mode!=='importacion')return;"),'Al cambiar a compra local deben invalidarse consultas TLC pendientes para que no contaminen la interfaz.');


assert.ok(preliquidationUIHtml.includes("if(!confirm('Vas a marcar '+items.length+' productos."),'Marcar todos debe pedir confirmación legal antes de declarar que todos los productos tienen documentación verificada.');

assert.ok(productUIHtml.includes('items=ensureProductSkus(Array.isArray(p.items)?p.items:[])'),'Una liquidación nueva o restaurada debe conservar una lista vacía y normalizar códigos SKU.');
assert.ok(productUIHtml.includes("$('newEstimate').type='button';$('newEstimate').onclick=e=>{e.preventDefault();e.stopPropagation();"),'Nueva liquidación debe ejecutarse como botón y evitar el envío accidental de formularios.');
assert.ok(productUIHtml.includes("if(!items.length){last=null;"),'Una liquidación vacía debe limpiar resultados y no conservar el cálculo anterior.');
assert.doesNotMatch(newItemBlock,/createProductSku/,'newItem no debe consultar items para evitar errores de inicialización.');
assert.ok(productUIHtml.includes('item.sku=createProductSku(items.map(p=>p.sku))'),'Los productos nuevos deben recibir SKU automático al agregarlos.');
assert.ok(productUIHtml.includes('Los expedientes guardados en Historial no se eliminarán.'),'La confirmación debe aclarar que el historial guardado no se borra.');
assert.ok(productUIHtml.includes('items:[],logistics:defaultLogistics(),payments:[]'),'Nueva liquidación debe limpiar productos, gastos logísticos y pagos.');
assert.ok(productUIHtml.includes('modeDrafts={};applyPayload('),'Nueva liquidación debe limpiar los borradores temporales de cada modalidad.');
assert.ok(productUIHtml.includes("if(!items.length){last=null;"),'Una liquidación vacía no debe calcular ni mostrar un producto ficticio.');
assert.ok(productUIHtml.includes('Completa el nombre o descripción comercial del producto'),'No se debe calcular ni guardar una fila sin nombre comercial.');
assert.ok(productTableBlock.includes('placeholder="Producto / descripción comercial"'),'El campo de nombre debe indicar que se ingrese el nombre real del producto.');
assert.equal(parsedProducts.products[1].name,'2 WALL POLYCARBONATE HOLLOW SHEET');
assert.equal(parseImportNumber('1.234,56'),1234.56);
assert.equal(parseImportNumber('1,234.56'),1234.56);
assert.throws(()=>parseProductWorkbook(fakeXlsx,{SheetNames:['Productos'],Sheets:{Productos:[['Código SKU','Producto / descripción','Cantidad comercial','FOB unitario (USD)'],['PC-003','',1,5]]}},'importacion'),/falta Producto/);
console.log('OK: importación Excel detecta la hoja Productos, conserva descripción/SKU/subpartida y lee cantidades decimales locales.');


const imp = calculateEstimate({
  mode:'importacion',originCountry:'China',operationDate:'2026-12-08',
  items:[{name:'Lote importado',qty:2,unit:100,duty:5,preferential:0,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffAgreementCode:'EC-CHINA',tariffVerifiedCode:'1234567890',subpartida:'1234567890',tariffOriginCountry:'China',tariffOperationDate:'2026-12-08',vat:15,ice:10,other:0}],
  costs:{freight:40,insurance:10,fodinfa:0.5,specialRate:2,local:20,localVat:3,otherLocal:0},
  vatCredit:true,specialInVatBase:true,saleVat:15,otherSaleTax:3,method:'margin',
  margins:{wholesale:20,occasional:25,retail:35}
});
assert.equal(imp.results[0].cif,250);
assert.equal(imp.results[0].duty,0);
assert.equal(imp.results[0].fod,1.25);
assert.equal(imp.results[0].special,5);
assert.equal(imp.results[0].importVatBase,266.25);
assert.equal(imp.results[0].impVat,39.9375);
assert.equal(imp.cash,329.1875);
assert.equal(imp.base,286.25);
assert.equal(imp.results[0].cost,143.125);
assert.equal(imp.results[0].appliedDutyRate,0);
assert.equal(imp.results[0].appliedDutySource,'preferential');
assert.equal(imp.results[0].appliedDutyLabel,'Preferencial TLC');
const mixedDutyCalc=calculateEstimate({
 mode:'importacion',originCountry:'China',operationDate:'2026-12-17',
 items:[{name:'Neumático',subpartida:'4011109000',qty:2,unit:50,duty:1,tariffBaseComponents:{adValoremRate:1,specificAmount:0.63,specificUnit:'kg'},netWeight:20,preferential:null,certificate:false,originRequirementsConfirmed:false,preferenceVerified:false,tariffReferenceStatus:'verified',tariffVerifiedCode:'4011109000',tariffOriginCountry:'China',tariffOperationDate:'2026-12-17',vat:0}],
 costs:{fodinfa:0},vatCredit:false,margins:{wholesale:10,occasional:20,retail:30}
});
assert.equal(mixedDutyCalc.results[0].adValoremDuty,1);
assert.equal(mixedDutyCalc.results[0].specificDuty,12.6);
assert.equal(mixedDutyCalc.results[0].duty,13.6);
const galDutyCalc=calculateEstimate({
 mode:'importacion',originCountry:'China',operationDate:'2026-12-17',
 items:[{name:'Bebida',subpartida:'2208701000',qty:2,unit:10,duty:1,tariffBaseComponents:{adValoremRate:1,specificAmount:0.25,specificUnit:'gal'},tariffSpecificQuantity:4,preferential:null,certificate:false,originRequirementsConfirmed:false,preferenceVerified:false,tariffReferenceStatus:'verified',tariffVerifiedCode:'2208701000',tariffOriginCountry:'China',tariffOperationDate:'2026-12-17',vat:0}],
 costs:{fodinfa:0},vatCredit:false,margins:{wholesale:10,occasional:20,retail:30}
});
assert.equal(galDutyCalc.results[0].specificDuty,1);
assert.throws(()=>calculateEstimate({mode:'importacion',items:[{name:'Bebida',qty:1,unit:10,duty:1,tariffBaseComponents:{adValoremRate:1,specificAmount:.25,specificUnit:'gal'},tariffSpecificQuantity:0,vat:0}],costs:{fodinfa:0},vatCredit:false}),/cantidad específica gravada/);
assert.throws(()=>calculateEstimate({mode:'importacion',items:[{name:'Partida OCR',qty:1,unit:10,duty:1,dutyManual:true,tariffBaseComponents:{adValoremRate:null,specificAmount:null,specificUnit:null,raw:'0,8 + USD O,6/kg',unsupported:true},vat:0}],costs:{fodinfa:0},vatCredit:false}),/fórmula mixta no reconocida/);


const mixedTariffs=calculateEstimate({
  mode:'importacion',originCountry:'China',operationDate:'2026-12-17',
  items:[
    {name:'Producto TLC',subpartida:'1234567890',qty:1,unit:100,duty:20,preferential:5,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffAgreementCode:'EC-CHINA',tariffVerifiedCode:'1234567890',tariffOriginCountry:'China',tariffOperationDate:'2026-12-17'},
    {name:'Producto normal',subpartida:'9876543210',qty:1,unit:100,duty:15,preferential:0,certificate:false,originRequirementsConfirmed:false,preferenceVerified:false,tariffReferenceStatus:'verified',tariffAgreementCode:'EC-CHINA',tariffVerifiedCode:'9876543210',tariffOriginCountry:'China',tariffOperationDate:'2026-12-17'}
  ],
  costs:{},margins:{wholesale:10,occasional:20,retail:30}
});
assert.equal(mixedTariffs.results[0].appliedDutySource,'preferential');
assert.equal(mixedTariffs.results[0].appliedDutyRate,5);
assert.equal(mixedTariffs.results[0].duty,5);
assert.equal(mixedTariffs.results[1].appliedDutySource,'normal');
assert.equal(mixedTariffs.results[1].appliedDutyRate,15);
assert.equal(mixedTariffs.results[1].duty,15);
assert.equal(resolveAppliedDuty({subpartida:'1234567890',duty:18,preferential:0,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffVerifiedCode:'1234567890',tariffOriginCountry:'China',tariffOperationDate:'2026-12-17',tariffAgreementCode:'EC-CHINA'},{originCountry:'China',operationDate:'2026-12-18'}).source,'normal');
assert.equal(imp.results[0].prices[0].net,178.90625);
near(imp.results[0].prices[0].vat,26.8359375);
near(imp.results[0].prices[0].otherTax,5.3671875);
near(imp.results[0].prices[0].gross,211.109375);
near(imp.results[0].prices[0].profit,35.78125);
near(imp.results[0].prices[0].actualMargin,20);

const local=calculateEstimate({
  mode:'compra_local',
  items:[{name:'A',qty:2,unit:10,vat:15},{name:'B',qty:1,unit:20,vat:15}],
  costs:{localExpenses:12,localExpenseVat:1.8},
  vatCredit:true,saleVat:15,method:'markup',
  margins:{wholesale:15,occasional:25,retail:35}
});
assert.equal(local.base,52);
near(local.vatPaid,7.8);
near(local.cash,59.8);
assert.equal(local.results[0].cost,13);
assert.equal(local.results[1].cost,26);
const localWithOtherTaxes=calculateEstimate({mode:'compra_local',items:[{name:'Producto local',qty:2,unit:10,vat:15,ice:2,other:3}],costs:{},vatCredit:true,margins:{wholesale:10,occasional:20,retail:30}});
near(localWithOtherTaxes.results[0].additionalTaxes,5);
near(localWithOtherTaxes.taxes,8);
near(localWithOtherTaxes.cash,28);
near(localWithOtherTaxes.base,25);

near(local.results[0].prices[0].net,14.95);

assert.throws(()=>calculateEstimate({mode:'importacion',items:[{qty:0,unit:10}]}),/cantidad/);
assert.throws(()=>calculateEstimate({mode:'importacion',items:[{qty:1,unit:0,duty:0}],margins:{wholesale:10,occasional:20,retail:30}}),/costo unitario/);
assert.throws(()=>calculateEstimate({mode:'otra',items:[{qty:1,unit:1}]}),/Modalidad/);
assert.throws(()=>calculateEstimate({mode:'compra_local',items:[{qty:1,unit:1,vat:0}],vatCredit:false,method:'margin',margins:{wholesale:100}}),/menor que 100/);
console.log('OK: importación, compra local, IVA separado, márgenes, recargos y validaciones.');

const html=await readFile(new URL('../frontend/estimador/index.html',import.meta.url),'utf8');
assert.match(html,/function show\(message\)/);
assert.match(html,/from '\.\/calculator\.mjs'/);
assert.match(html,/from '\.\/trade-agreement-reference\.mjs\?v=20261219-batch'/);
assert.match(html,/lookupTradeAgreement/);
assert.match(html,/resolveAppliedDuty/,'La interfaz debe mostrar la tasa que realmente utiliza el motor.');
assert.match(html,/Arancel aplicado %/,'Cada producto debe mostrar el porcentaje de arancel aplicado.');
assert.ok(html.includes('if(!p.dutyManual&&p.tariffNormalRate!==null&&Number.isFinite(p.tariffNormalRate))p.duty=p.tariffNormalRate;'),'Cuando la partida existe en el TLC precargado, la tarifa normal base debe llenarse automáticamente.');
assert.match(html,/Arancel normal % · base TLC automática/,'La columna debe identificar que la tarifa normal viene de la base TLC.');
assert.match(html,/Revisar tarifa mixta/,'Las tarifas ad valorem más específicas no deben convertirse en un porcentaje inventado.');
assert.match(html,/Tipo aplicado/,'Cada producto debe identificar si usa preferencia TLC o arancel normal.');
assert.match(html,/tariffLookupGeneration/,'Las consultas consecutivas de distintas subpartidas no deben sobrescribirse entre sí.');
assert.ok(html.includes("replace(/\\D/g,'').slice(0,10)"),'El campo de subpartida debe eliminar caracteres no numéricos y limitarse a diez dígitos.');
assert.match(html,/maxlength="10"/,'La subpartida no puede superar diez dígitos.');
assert.match(html,/pattern="\(\?:\[0-9\]\{6\}\|\[0-9\]\{10\}\)"/,'La subpartida admite seis o diez dígitos.');
assert.match(html,/replace\(\/\\D\/g,''\)\.slice\(0,10\)/,'El campo solo conserva dígitos y limita la longitud a diez.');
assert.match(html,/Cantidad específica gravada/,'La tabla permite ingresar unidades específicas para tarifas mixtas.');

assert.match(html,/tariffAgreementOverview/);
assert.match(html,/tariffAgreementOverview/);
assert.match(html,/Archivo cargado/);
assert.match(html,/Última actualización \/ publicación/);
assert.match(html,/Vigencia registrada hasta/);
assert.match(html,/Archivo de plantilla/);
assert.match(html,/pendiente de validación oficial/i);
assert.doesNotMatch(html,/href="\/panel\.html\?tab=tradeAgreementsTab"/,'La calculadora muestra solo el estado TLC; la administración queda en el panel.');
assert.match(html,/ICE total línea USD/);
assert.match(html,/Otros tributos total línea USD/);
assert.match(html,/Otros impuestos trasladados/);
assert.match(html,/vat:calculatorSettings\.default_vat_rate/);
assert.match(html,/findDecree530Benefit/);
assert.match(html,/import_tax_benefit_reference/);
assert.match(html,/mesadeservicios\.aduana\.gob\.ec\/arancel/);
assert.match(html,/SENAE-ISEE-2-8-004-V2\.pdf/);
assert.match(html,/decree530EligibleConfirmed/);
assert.match(html,/tariffVerifiedCode=code/);
assert.match(html,/if\(k==='subpartida'\)/);
assert.match(html,/void lookupTariffsForItems\(\)/);
assert.match(html,/calculate\(\);void lookupTariffsForItems\(\);show\('Cálculo recuperado\.'/);
assert.match(html,/Arancel normal % · base TLC automática/);
assert.match(html,/consulta automáticamente la tarifa base normal y el cronograma preferencial de la base TLC precargada/,'La interfaz debe explicar que la tarifa normal se recupera automáticamente del TLC y la preferencia solo se aplica cuando es elegible.');
assert.match(html,/No se asignará ninguna tarifa automática hasta identificarlo/,'No se debe aplicar el TLC de China cuando falta país de origen.');
assert.match(html,/op\.operationDate\|\|localISODate\(\)/);
assert.match(html,/const localISODate=\(\)=>\{const d=new Date\(\);return new Date\(d\.getTime\(\)-d\.getTimezoneOffset\(\)\*60000\)\.toISOString\(\)\.slice\(0,10\);\}/);
assert.match(html,/x\.rate===undefined\?15/);
assert.match(html,/originCountry'\)\.addEventListener\('change',[^]*lookupTariffsForItems\(\)/);
assert.match(html,/operationDate'\)\.addEventListener\('change',[^]*lookupTariffsForItems\(\)/);
assert.match(html,/db\.rpc\('staff_role'\)/);
assert.match(html,/!\['owner','editor'\]\.includes\(role\)/);
const moduleStart=html.indexOf('<script type="module">')+'<script type="module">'.length;
const moduleEnd=html.indexOf('</script>',moduleStart);
const moduleSource=html.slice(moduleStart,moduleEnd);
assert.ok(moduleSource.includes("import {calculateEstimate,resolveAppliedDuty} from './calculator.mjs'"));
assert.ok(moduleSource.includes("import {createClient} from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'"),'El cliente Supabase debe importarse como módulo ESM, sin depender de un global UMD que puede no cargar.');
assert.doesNotMatch(moduleSource,/const \{createClient\}=window\.supabase/,'El inicio no debe depender del global window.supabase.');
assert.ok(moduleSource.includes("storageKey:'mp_preliquidacion_auth_v2'"),'La calculadora debe iniciar con un espacio de sesión independiente para evitar tokens antiguos.');
assert.ok(moduleSource.includes("megaprimeimportaciones+calculadora@gmail.com"),'El acceso debe mapear el correo comercial a la cuenta de autenticación de la calculadora.');
assert.ok(moduleSource.includes('email:normalizedEmail,password'),'El inicio de sesión debe usar el correo normalizado.');
assert.doesNotMatch(moduleSource,/;\\nimport/,'Los imports del módulo no deben contener secuencias \\n literales.');
const tempDir=await mkdtemp(join(tmpdir(),'mpi-estimator-'));
try {
  const moduleFile=join(tempDir,'inline-module.mjs');
  await writeFile(moduleFile,moduleSource,'utf8');
  const syntax=spawnSync(process.execPath,['--check',moduleFile],{encoding:'utf8'});
  assert.equal(syntax.status,0,syntax.stderr||'El módulo JavaScript debe compilar.');
} finally {
  await rm(tempDir,{recursive:true,force:true});
}
assert.match(html,/id="saleVat"[^>]*value="15"/);
const materialsCalculator=await readFile(new URL('../frontend/calculadora-mpi/Calculadora_Mega_Prime_Unificada.html',import.meta.url),'utf8');
assert.ok(materialsCalculator.includes('grid-template-columns:repeat(4,minmax(0,1fr))'),'La calculadora de materiales debe mostrar cuatro columnas de familias en escritorio.');
assert.ok(materialsCalculator.includes('min-width:1100px')&&materialsCalculator.includes('max-width:1099px')&&materialsCalculator.includes('max-width:760px'),'La selección de familias debe adaptarse a escritorio, tablet y móvil.');
assert.ok(materialsCalculator.includes('.tipo-card{min-height:104px')&&materialsCalculator.includes('header{padding:24px 0 18px;margin-bottom:14px}'),'La vista inicial debe compactar cabecera y tarjetas para aprovechar la pantalla.');
const adminCalculator=await readFile(new URL('../frontend/admin-calculator.js',import.meta.url),'utf8');
assert.match(adminCalculator,/button\('Abrir Calculadora Premium'/);
assert.match(adminCalculator,/window\.open\('\/estimador\/'/);
assert.doesNotMatch(adminCalculator,/preliquidacion\.html\?desde=panel/,'El panel no debe abrir la calculadora anterior.');
assert.doesNotMatch(adminCalculator,/preliquidacion-access/,'El panel no debe crear credenciales para el acceso antiguo.');
assert.match(adminCalculator,/Administrar calculadora de materiales/,'El propietario debe tener acceso a administrar la calculadora de materiales.');
assert.ok(adminCalculator.includes('Calculadora_Mega_Prime_Unificada.html?web&admin'),'El panel debe abrir el administrador de materiales recuperado.');
const retiredLanding=await readFile(new URL('../frontend/preliquidacion.html',import.meta.url),'utf8');
assert.match(retiredLanding,/location\.replace\('https:\/\/megaprimeimportaciones\.com\/estimador\/'\)/);
assert.doesNotMatch(retiredLanding,/preliquidacion\.js/);
const panelHTML=await readFile(new URL('../frontend/panel.html',import.meta.url),'utf8');
assert.match(panelHTML,/admin-calculator\.js\?v=128/);
const landing=await readFile(new URL('../frontend/calculadora-preliquidacion.html',import.meta.url),'utf8');
assert.ok(landing.includes('https://megaprimeimportaciones.com/estimador/'),'La landing antigua debe remitir a la ruta Premium verificada.');
assert.ok(html.toLowerCase().includes('exceljs@4.4.0'),'La plantilla debe usar un generador XLSX compatible con estilos.');
for (const marker of ['createProfessionalProductTemplate','Mega_Prime_Plantilla_Profesional_Productos.xlsx',"addWorksheet('Instrucciones')","addWorksheet('Ejemplo')","ws.autoFilter='A1:R1048576'","peso_bruto_total_kg","peso_neto_total_kg","numero_paquetes","fob_por_paquete_usd","Ir a la tienda Mega Prime","Ingresar a la calculadora",'historyPanel','exportGuard','addExcelReportBranding']) assert.ok(html.includes(marker),'Falta la mejora: '+marker);
const productImporter=await readFile(new URL('../frontend/estimador/product-importer.mjs',import.meta.url),'utf8');
assert.ok(productImporter.includes('isLocalTemplate'),'El importador debe distinguir plantillas de compra local e importación.');
assert.ok(productImporter.includes('selectProductWorksheet'),'El importador debe detectar la hoja de productos por sus encabezados.');
assert.doesNotMatch(html,/id="senae"/,'La conciliación SENAE no debe estar visible.');
assert.doesNotMatch(html,/localAutosave/,'No debe ofrecer autoguardado local sin cifrar.');
assert.match(html,/id="pdfReport" class="btn">Guardar PDF/);
assert.match(html,/id="printReport" class="btn">Imprimir/);
assert.match(html,/async function generatePdf\(printMode=false\)/);
assert.match(html,/window\.open\('about:blank','_blank'\)/);
assert.ok(html.includes("pdfBlob=doc.output('blob')"));
assert.ok(html.includes('left=18,right=18,contentW=W-left-right'),'El PDF debe usar márgenes equilibrados y no ocupar el ancho completo de la hoja.');
assert.ok(html.includes('widths=[38,18,18,26,20,22,39,40,40]'),'Las columnas del reporte deben tener anchos compactos y proporcionados.');
assert.ok(html.includes('const rowH=12.5'),'Las filas del reporte deben evitar espacios verticales excesivos.');
assert.ok(html.includes("orientation:'landscape'"),'El reporte debe conservar A4 horizontal para todas las columnas.');
assert.ok(html.includes('@page{size:A4 landscape;margin:10mm}'),'La vista previa debe iniciar en A4 horizontal.');
assert.ok(html.includes('window.addEventListener(\'load\',printWhenReady')&&html.includes('window.print();'),'La impresión debe abrir directamente el diálogo nativo del navegador.');
assert.ok(!html.includes('class="print-toolbar"'),'No debe mostrarse una barra de impresión personalizada.');
assert.ok(html.includes('width:277mm'),'El reporte debe aprovechar el ancho imprimible A4 horizontal sin desbordarse.');
assert.ok(html.includes('class="report-header"'),'La impresión directa debe generar un documento HTML propio.');
assert.ok(html.includes('const productRows=r.results.map(productRow).join(\'\')'),'La tabla debe imprimirse completa, sin fragmentar manualmente los productos en bloques.');
assert.ok(!html.includes('for(let i=0;i<r.results.length;i+=6)'),'No debe forzar saltos cada seis productos.');
assert.ok(html.includes("const priceCell=(v,p)=>'<td>"),'Cada dato de rentabilidad debe permanecer dentro de su celda de tabla.');
assert.ok(html.includes('break-inside:avoid;page-break-inside:avoid'),'Las filas de producto deben mantenerse juntas al paginar.');


assert.ok(html.includes('p.prices.map(v=>priceCell(v,p)).join(\'\')'),'La impresión debe calcular la utilidad con la cantidad de cada producto.');
assert.ok(html.includes('grid-template-columns:repeat(4,minmax(0,1fr))'),'Los indicadores del reporte deben distribuirse en cuatro columnas.');
assert.ok(!html.includes('<iframe id="mpiPdfPreview"'),'La impresión directa no debe usar el visor PDF incrustado.');

const deployedHtml=await readFile(new URL('../frontend/preliquidacion-site/index.html',import.meta.url),'utf8');
// The production artifact initialization is verified through the module source and runtime startup checks above.
const deployedImporter=await readFile(new URL('../frontend/preliquidacion-site/product-importer.mjs',import.meta.url),'utf8');
const deployedCalculator=await readFile(new URL('../frontend/preliquidacion-site/calculator.mjs',import.meta.url),'utf8');
assert.ok(deployedHtml.includes("import {parseProductWorkbook,createProductSku,parseImportNumber,parseImportRate} from './product-importer.mjs?v=20261219-iva';"),'La versión publicada debe importar el generador SKU del módulo desplegado.');
assert.ok(deployedHtml.includes("storageKey:'mp_preliquidacion_auth_v2'"),'El artefacto de producción debe usar la sesión aislada.');
assert.ok(deployedHtml.includes('email:normalizedEmail,password'),'El artefacto de producción debe aplicar el correo normalizado.');
assert.ok(deployedImporter.includes('export function createProductSku'),'El módulo publicado debe exportar el generador SKU.');

assert.ok(deployedHtml.includes('items=ensureProductSkus(Array.isArray(p.items)?p.items:[])'),'La versión publicada no debe crear productos fantasma al abrir liquidaciones vacías.');
assert.ok(deployedCalculator.includes('if(unit<=0)'),'El motor publicado debe rechazar precios unitarios iguales a cero.');
assert.ok(deployedHtml.includes('@page{size:A4 landscape;margin:10mm}'),'La versión independiente debe incluir el panel de impresión.');
assert.ok(deployedHtml.includes('const rowH=12.5'));
assert.ok(adminCalculator.includes('Administrar calculadora de materiales'));
assert.ok(adminCalculator.includes('mpiCalculadoraSesion=async'));
assert.ok(adminCalculator.includes('Calculadora_Mega_Prime_Unificada.html?web&admin'));
assert.ok(adminCalculator.includes("materialControl.hidden=role!=='owner'||!enabled"));

assert.ok(html.indexOf('id="historyPanel"')<html.indexOf('id="operation"'),'El historial debe estar al inicio de la calculadora.');
assert.match(html,/class="login-guide"/);
assert.match(html,/Esta herramienta ofrece estimaciones comerciales y tributarias/);
assert.match(html,/id="calculatorAdminSettings"/);
assert.match(html,/id="saveCalculatorSettings"/);
assert.match(html,/from\('calculator_settings'\)/);
assert.match(html,/revision:calculatorSettingsRevision\+1/);
assert.match(html,/calculatorSettings\.fodinfa_rate/);
assert.match(html,/calculatorSettings\.default_proration/);
assert.match(html,/name:'TCH \/ manejo terminal, referencia imagen',amount:0,treatment:'sin',rate:15,proration:'fob'/);
assert.ok(html.includes('#operation .operation-grid{grid-template-columns:repeat(3,minmax(0,1fr))'));
assert.ok(html.includes('#costFields{grid-template-columns:repeat(3,minmax(0,1fr))'));
assert.ok(html.includes('function syncModeUI()'));
assert.ok(html.includes('function createLocalProductTemplate()'));
const tradeReference=await readFile(new URL('../frontend/estimador/trade-agreement-reference.mjs',import.meta.url),'utf8');
assert.ok(tradeReference.includes(".eq('status','published')"),'La consulta TLC debe usar exclusivamente versiones publicadas.');
assert.ok(tradeReference.includes("if(!agreement)return {found:false"),'Sin acuerdo publicado para el origen indicado, no debe concederse preferencia.');
assert.doesNotMatch(tradeReference,/source_storage_path/,'La consulta de tarifas publicadas no debe depender de rutas de archivos.');
assert.doesNotMatch(tradeReference,/SENAE|fetch\(|https?:\/\//,'La consulta preferencial debe ser interna y no llamar servicios externos.');
const productImporterSource=await readFile(new URL('../frontend/estimador/product-importer.mjs',import.meta.url),'utf8');
assert.ok(productImporterSource.includes("cell(row, HEADER_ALIASES.duty) === undefined ? null : n('duty')"),'La importación de productos no debe convertir la ausencia de arancel nacional en cero.');
assert.doesNotMatch(html,/missingDuty=items\.findIndex/,'La tarifa normal no debe bloquear una liquidación cuando la preferencia TLC está verificada.');
assert.ok(html.includes("k==='duty'?null:0"),'Al borrar el arancel normal manualmente, el campo debe permanecer vacío y no convertirse en cero.');
assert.ok(html.includes('Base arancelaria consultada automáticamente en la versión precargada del TLC'),'La tarifa normal debe consultarse automáticamente en la base TLC precargada.');
assert.ok(html.includes("p.preferential=result.rate===null||result.rate===undefined?null:Number(result.rate)"),'Las tasas mixtas o categorías excluidas no deben mostrarse falsamente como 0%.');
assert.ok(html.includes("value=\"'+(p.preferential??'')+'\" readonly"),'La tasa preferencial no disponible debe mostrarse vacía y no como cero.');
assert.ok(html.includes("ws.columns.forEach(col=>{col.numFmt='@'"),'La plantilla de importación debe aplicar formato Texto a columnas completas, sin precrear solo 500 filas.');
assert.ok(html.includes("ws.autoFilter='A1:R1048576'"),'La plantilla de importación debe permitir filtrar todas las filas disponibles de Excel.');
assert.ok(!html.includes('row<=501'),'La plantilla de importación no debe imponer un límite artificial de 500 productos.');
assert.ok(html.includes("ws.columns.forEach(col=>{col.numFmt='@'"),'La plantilla de compra local debe aplicar formato Texto a columnas completas.');
assert.ok(html.includes("ws.autoFilter='A1:H1048576'"),'La plantilla de compra local debe admitir todas las filas de la hoja Excel.');
assert.ok(html.includes('Pegado especial > Valores'),'Las instrucciones deben explicar cómo pegar datos desde cualquier Excel sin importar los formatos de origen.');
assert.ok(productImporter.includes("raw: false, cellDates: false, dateNF: 'dd/mm/yyyy'"),'El importador debe conservar el valor mostrado en Excel, incluidas fechas y separadores decimales.');
assert.ok(html.includes('for(let col=1;col<=18;col++)example.getCell(2,col).numFmt=\'@\''),'La hoja de ejemplo debe usar el mismo formato literal de texto.');
assert.ok(html.includes('Mega_Prime_Plantilla_Compra_Local.xlsx'));
assert.match(html,/precio_neto_unitario_usd/);
assert.ok(html.includes('body[data-mode="compra_local"]'));
assert.match(html,/Productos de la compra local/);

assert.doesNotMatch(html,/DAI real/,'La calculadora es solo de estimación y no debe mostrar un módulo DAI real.');
assert.doesNotMatch(html,/conciliación.*DAI/i,'No debe incluir conciliación DAI.');

const tradeAdmin=await readFile(new URL('../frontend/admin-trade-agreements.js',import.meta.url),'utf8');
for(const marker of ['trade_agreements','trade_agreement_versions','trade_agreement_rates','publish_trade_agreement_version','SHA-256','Subpartidas nuevas','Subpartidas modificadas','Subpartidas retiradas','effective_from','effective_to','trade-agreements','Plantillas y actualizaciones TLC','Última actualización / publicación','Sin publicar'])assert.ok(tradeAdmin.includes(marker),'Falta el control de acuerdos: '+marker);
const adminTemp=join(tmpdir(),'mpi-trade-admin-check.js');
await writeFile(adminTemp,tradeAdmin,'utf8');
const adminSyntax=spawnSync(process.execPath,['--check',adminTemp],{encoding:'utf8'});
assert.equal(adminSyntax.status,0,adminSyntax.stderr||'El administrador TLC debe compilar.');
await rm(adminTemp,{force:true});
const tradeModule=await readFile(new URL('../frontend/estimador/trade-agreement-reference.mjs',import.meta.url),'utf8');
assert.ok(tradeModule.includes('lookupTradeAgreement'));
assert.ok(tradeModule.includes(".eq('status','published')"),'El motor debe consultar únicamente la versión activa publicada del TLC.');
assert.doesNotMatch(tradeModule,/total_rows|source_storage_path/,'El motor de consulta no debe recurrir a borradores ni exigir una ruta de archivo.');
assert.ok(html.includes("if(!p.dutyManual&&p.tariffNormalRate!==null&&Number.isFinite(p.tariffNormalRate))p.duty=p.tariffNormalRate;"),'La tarifa normal debe recuperarse automáticamente del registro TLC cuando no exista una edición manual.');
assert.ok(html.includes("if(k==='subpartida'&&normalizeTariffCode(e.target.value).length===10){clearTimeout(tariffLookupTimer);tariffLookupTimer=setTimeout(()=>{void lookupTariffsForItems();},250);}"),'La consulta TLC debe iniciarse automáticamente al escribir o pegar una subpartida completa de diez dígitos, sin esperar a que el usuario pulse otro botón.');
assert.ok(html.includes("items[i].dutyManual=true"),'Cuando el usuario edita manualmente el arancel normal, el sistema debe conservar ese valor como decisión explícita.');
assert.ok(html.includes("if(k==='subpartida'){e.target.value=String(e.target.value||'').replace(/\\D/g,'').slice(0,10);items[i].duty=null;items[i].dutyManual=false;}"),'Al cambiar subpartida debe limpiar el arancel anterior, filtrar caracteres y limitar el código a diez dígitos.');
const tariffLookupBlock=html.slice(html.indexOf('async function lookupTariffsForItems(){'),html.indexOf("$('lookupTariffs').onclick"));
assert.ok(tariffLookupBlock.includes("if(!country.trim())$('tariffLookupStatus').textContent"),'La consulta debe indicar que falta país de origen sin usar el TLC de otro país.');
assert.ok(!tariffLookupBlock.includes("if(!country.trim()){drawProducts();$('tariffLookupStatus').textContent"),'La falta de país no debe romper la interfaz de consulta.');
assert.ok(!tariffLookupBlock.includes("if(!operationDate){drawProducts();$('tariffLookupStatus').textContent"),'La falta de fecha debe impedir la tasa preferencial sin bloquear el formulario.');
assert.ok(html.includes("if(agreement.active_version_id)"),'El resumen debe consultar la versión activa del acuerdo.');
assert.ok(html.includes(".eq('status','published')"),'El resumen solo debe mostrar una versión TLC publicada.');
assert.doesNotMatch(html,/tariffAutoDuty/,'No debe quedar lógica heredada de autollenado de arancel normal.');
assert.ok(html.includes('p.preferenceVerified=result.eligibleForPreference===true;'),'La preferencia solo debe marcarse verificada cuando el motor la autorice.');
assert.doesNotMatch(tradeModule,/china_fta_tariff_reference/,'La consulta no debe usar el catálogo legado pendiente de validación.');
assert.ok(tradeModule.includes('fixed_preferential_rate'));
const tradeModulePath=new URL('../frontend/estimador/trade-agreement-reference.mjs',import.meta.url);
const tradeSyntax=spawnSync(process.execPath,['--check',tradeModulePath.pathname],{encoding:'utf8'});
assert.equal(tradeSyntax.status,0,tradeSyntax.stderr||'El módulo genérico TLC debe compilar.');
assert.ok(html.indexOf('id="reports"')<html.indexOf('id="operation"'),'El módulo de carga debe aparecer al inicio de la calculadora.');

assert.equal(mapProductRows([{producto:'Producto',cantidad:1,unit:100}])[0].vat,15,'El importador debe mantener el IVA de compra predeterminado.');
assert.throws(()=>mapProductRows([{sku:'PC-01',cantidad:1,unit:100}]),/Fila 2: falta Producto \/ descripción\. No se asignará un nombre genérico\./,'El importador debe conservar el nombre de la plantilla y rechazar filas sin descripción, nunca sustituirlas por Producto 1, Producto 2, etc.');
const subdomainHTML=await readFile(new URL('../frontend/preliquidacion-site/index.html',import.meta.url),'utf8');
assert.match(subdomainHTML,/<meta name="robots" content="noindex,nofollow">/,'La aplicación privada debe permanecer fuera de los resultados de búsqueda.');
const seoLanding=await readFile(new URL('../frontend/preliquidacion-site/calculadora-de-preliquidacion/index.html',import.meta.url),'utf8');
assert.match(seoLanding,/<meta name="robots" content="index,follow/,'La página informativa pública debe poder indexarse.');
assert.match(seoLanding,/<link rel="canonical" href="https:\/\/preliquidacion\.megaprimeimportaciones\.com\/calculadora-de-preliquidacion\/">/);
assert.match(seoLanding,/<title>Calculadora de Preliquidación de Importaciones en Ecuador/);
const seoHeaders=await readFile(new URL('../frontend/preliquidacion-site/_headers',import.meta.url),'utf8');
const globalHeaderBlock=seoHeaders.split(/\n(?=\/)/,1)[0];
assert.doesNotMatch(globalHeaderBlock,/X-Robots-Tag:\s*noindex/i,'No debe existir un noindex global que bloquee la página pública.');
const moduleHeaderBlock=seoHeaders.split(/(?=\/\*\.mjs)/,2)[1]||'';
assert.match(moduleHeaderBlock,/X-Robots-Tag:\s*noindex/i,'Los módulos JavaScript de la aplicación privada deben permanecer fuera de los resultados de búsqueda.');
const seoRobots=await readFile(new URL('../frontend/preliquidacion-site/robots.txt',import.meta.url),'utf8');
assert.match(seoRobots,/Sitemap: https:\/\/preliquidacion\.megaprimeimportaciones\.com\/sitemap\.xml/);
const seoSitemap=await readFile(new URL('../frontend/preliquidacion-site/sitemap.xml',import.meta.url),'utf8');
assert.match(seoSitemap,/https:\/\/preliquidacion\.megaprimeimportaciones\.com\/calculadora-de-preliquidacion\//);
assert.match(subdomainHTML,/id="calculatorAdminSettings"/);
assert.match(subdomainHTML,/id="printReport"/);
assert.match(subdomainHTML,/class="login-guide"/);
for(const file of ['calculator.mjs','decree-530.mjs','legal-amendments.mjs','tariff-reference.mjs','trade-agreement-reference.mjs']) assert.ok(await readFile(new URL('../frontend/preliquidacion-site/'+file,import.meta.url),'utf8'));
const normalDuty=calculateEstimate({mode:'importacion',items:[{qty:1,unit:100,duty:10,preferential:0,certificate:false,vat:0}],costs:{fodinfa:0},vatCredit:false,margins:{wholesale:10}});
assert.equal(normalDuty.results[0].duty,10);
const nonRecoverable=calculateEstimate({mode:'compra_local',items:[{qty:1,unit:100,vat:15}],costs:{},vatCredit:false,margins:{wholesale:10}});
assert.equal(nonRecoverable.base,115);
console.log('OK: UI, etiquetas, importación normal/preferencial, IVA recuperable y no recuperable.');

const logisticsCase=calculateEstimate({mode:'importacion',items:[{name:'A',qty:1,unit:100,duty:0,preferential:0,certificate:false,vat:0,weight:10,volume:2}],logistics:[{name:'Flete local',amount:115,treatment:'incluye',rate:15,proration:'weight'}],costs:{fodinfa:0},vatCredit:false,margins:{wholesale:20}});
near(logisticsCase.results[0].localNet,100);
near(logisticsCase.results[0].localTax,15);
near(logisticsCase.taxes,15);
near(logisticsCase.results[0].cost,215);
assert.equal(logisticsCase.results[0].prices[0].profit,53.75);

const split=calculateEstimate({mode:'importacion',items:[
 {name:'A',qty:1,unit:100,weight:10,volume:1,duty:0,preferential:0,vat:0},
 {name:'B',qty:3,unit:100,weight:30,volume:3,duty:0,preferential:0,vat:0}
],logistics:[{name:'Flete local',amount:80,treatment:'sin',rate:15,proration:'weight'}],costs:{fodinfa:0},vatCredit:false,margins:{wholesale:10}});
near(split.results[0].localNet,20);
near(split.results[1].localNet,60);
near(split.results.reduce((a,p)=>a+p.localNet,0),80);
near(split.base,480);
assert.throws(()=>calculateEstimate({mode:'importacion',items:[{qty:1,unit:10,weight:0,duty:0,vat:0}],logistics:[{amount:10,treatment:'sin',rate:0,proration:'weight'}]}),/peso total/);
assert.throws(()=>calculateEstimate({mode:'importacion',items:[{qty:1,unit:10,duty:120,vat:0}]}),/arancel normal/);
assert.throws(()=>calculateEstimate({mode:'compra_local',items:[{qty:1,unit:10,vat:0}],costs:{localExpenses:-1}}),/igual o mayor que cero/);
assert.throws(()=>calculateEstimate({mode:'compra_local',items:[{qty:1,unit:10,vat:0}],saleVat:101}),/no puede superar/);
assert.throws(()=>calculateEstimate({mode:'compra_local',items:[{qty:1,unit:10,vat:0}],margins:{wholesale:100}}),/menor que 100/);
console.log('OK: prorrateo por peso, conservación de totales, tasas fuera de rango y valores negativos.');

const specialExcluded=calculateEstimate({mode:'importacion',items:[{qty:1,unit:100,duty:0,preferential:0,certificate:false,vat:15}],costs:{specialRate:10,fodinfa:0},specialInVatBase:false,vatCredit:false});
const specialIncluded=calculateEstimate({mode:'importacion',items:[{qty:1,unit:100,duty:0,preferential:0,certificate:false,vat:15}],costs:{specialRate:10,fodinfa:0},specialInVatBase:true,vatCredit:false});
near(specialExcluded.results[0].impVat,15);
near(specialIncluded.results[0].impVat,16.5);

const prorationItems=[
 {name:'A',qty:1,unit:100,weight:10,volume:1,duty:0,preferential:0,vat:0},
 {name:'B',qty:2,unit:200,weight:30,volume:3,duty:0,preferential:0,vat:0}
];
for (const [criterion,expectedA,expectedB] of [
 ['fob',24,96],['cif',24,96],['qty',40,80],['weight',30,90],['volume',30,90],['equal',60,60]
]){
 const result=calculateEstimate({mode:'importacion',items:prorationItems,logistics:[{amount:120,treatment:'sin',rate:15,proration:criterion}],costs:{fodinfa:0},vatCredit:false});
 near(result.results[0].localNet,expectedA);
 near(result.results[1].localNet,expectedB);
 near(result.results.reduce((a,p)=>a+p.localNet,0),120);
}
const zeroWeightNoExpense=calculateEstimate({mode:'importacion',items:[{qty:1,unit:10,weight:0,duty:0,vat:0}],logistics:[{amount:0,treatment:'sin',rate:15,proration:'weight'}],costs:{fodinfa:0}});
near(zeroWeightNoExpense.results[0].cost,10);
console.log('OK: seis criterios de prorrateo conservan el total y los gastos en cero no bloquean el cálculo.');


assert.equal(normalizeTariffCode('3925.90 00-00'),'3925900000');
const pendingRecord={tariff_code:'3925900000',base_rate:20,base_rate_raw:'20',category_code:'A20',annual_rates:Array.from({length:20},(_,i)=>19-i),annual_schedule_raw:Array.from({length:20},(_,i)=>String(19-i)),effective_from:'2024-05-01',effective_to:'2044-04-30',validation_status:'pending_official_validation'};
const pendingFta=evaluateChinaFtaRecord(pendingRecord,{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(pendingFta.scheduleYear,3);
const legacyStageRecord={...pendingRecord,annual_schedule_raw:['20','15','10','5','0'],annual_rates:[20,15,10,5,0],base_rate:20,validation_status:'verified'};
for(const evaluate of [evaluateChinaFtaRecord,evaluatePreliquidationChinaFta]){
 const firstJan=evaluate(legacyStageRecord,{originCountry:'China',operationDate:'2025-01-01',certificatePresent:true,originRequirementsConfirmed:true});
 assert.equal(firstJan.scheduleYear,1);
 assert.equal(firstJan.rate,20);
 const firstApril=evaluate(legacyStageRecord,{originCountry:'China',operationDate:'2025-04-30',certificatePresent:true,originRequirementsConfirmed:true});
 assert.equal(firstApril.scheduleYear,1);
 assert.equal(firstApril.rate,20);
 const secondMay=evaluate(legacyStageRecord,{originCountry:'China',operationDate:'2025-05-01',certificatePresent:true,originRequirementsConfirmed:true});
 assert.equal(secondMay.scheduleYear,2);
 assert.equal(secondMay.rate,15);
}
assert.equal(pendingFta.rate,17);
assert.equal(pendingFta.official,false);
assert.equal(pendingFta.eligibleForPreference,false);
const verifiedFta=evaluateChinaFtaRecord({...pendingRecord,validation_status:'verified'},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(verifiedFta.eligibleForPreference,true);
const invalidBaseFta=evaluateChinaFtaRecord({...pendingRecord,base_rate:'not-a-number',validation_status:'verified'},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(invalidBaseFta.eligibleForPreference,false);
const noCertificate=evaluateChinaFtaRecord({...pendingRecord,validation_status:'verified'},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:false,originRequirementsConfirmed:true});
assert.equal(noCertificate.eligibleForPreference,false);
const excluded=evaluateChinaFtaRecord({...pendingRecord,category_code:'E',annual_schedule_raw:['E',...pendingRecord.annual_schedule_raw.slice(1)]},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(excluded.rate,null);
const mixed=evaluateChinaFtaRecord({...pendingRecord,annual_schedule_raw:[...pendingRecord.annual_schedule_raw.slice(0,2),'1/2',...pendingRecord.annual_schedule_raw.slice(3)]},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(mixed.rate,null);
const otherOrigin=evaluateChinaFtaRecord(pendingRecord,{originCountry:'Colombia',operationDate:'2026-12-08'});
assert.equal(otherOrigin.found,false);
const changedCodeCalc=calculateEstimate({mode:'importacion',originCountry:'China',operationDate:'2026-12-09',items:[{qty:1,unit:100,duty:20,preferential:5,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffOriginCountry:'China',tariffOperationDate:'2026-12-09',tariffVerifiedCode:'8504409000',subpartida:'8504409001',vat:15,decree530Listed:true,decree530EligibleConfirmed:true,decree530DateApplicable:true,decree530ConfirmedCode:'8504409000',decree530Code:'8504409000',decree530ConfirmedDate:'2026-12-09'}],costs:{fodinfa:0},vatCredit:false});
assert.equal(changedCodeCalc.results[0].usedPreferential,false);
assert.equal(changedCodeCalc.results[0].duty,20);
assert.equal(changedCodeCalc.results[0].usedDecree530,false);
assert.equal(changedCodeCalc.results[0].impVat,18);
const pendingCalc=calculateEstimate({mode:'importacion',items:[{qty:1,unit:100,duty:20,preferential:0,certificate:true,originRequirementsConfirmed:true,preferenceVerified:false,tariffReferenceStatus:'pending_official_validation',vat:0}],costs:{fodinfa:0},vatCredit:false});
assert.equal(pendingCalc.results[0].duty,20);
assert.equal(pendingCalc.results[0].usedPreferential,false);
const verifiedCalc=calculateEstimate({mode:'importacion',originCountry:'China',operationDate:'2026-12-08',items:[{qty:1,unit:100,duty:null,preferential:5,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffAgreementCode:'EC-CHINA',tariffVerifiedCode:'1234567890',subpartida:'1234567890',tariffOriginCountry:'China',tariffOperationDate:'2026-12-08',vat:0}],costs:{fodinfa:0},vatCredit:false});
assert.equal(verifiedCalc.results[0].duty,5);
assert.equal(verifiedCalc.results[0].usedPreferential,true);
assert.throws(()=>calculateEstimate({mode:'importacion',originCountry:'China',operationDate:'2026-12-08',items:[{qty:1,unit:100,duty:null,preferential:null,certificate:false,originRequirementsConfirmed:false,preferenceVerified:false,vat:0}],costs:{fodinfa:0},vatCredit:false}),/arancel normal/);

const unverifiedDraft=evaluateAnnualAgreementRecord({category_code:'A0',base_rate_raw:'20',annual_schedule_raw:['10','5','0']},{id:'draft-v1',version_no:1,status:'draft',source_verified:false,effective_from:'2024-05-01',effective_to:'2044-04-30'},{agreement_code:'EC-CHINA',title:'TLC Ecuador–China'},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(unverifiedDraft.official,false);
assert.equal(unverifiedDraft.eligibleForPreference,false);
const mixedAnnual=evaluateAnnualAgreementRecord(
 {category_code:'A17',base_rate_raw:'1 + USD 0.63/Kg',annual_schedule_raw:['0,9 + USD 0,6/kg']},
 {id:'mixed-v1',version_no:1,status:'published',source_verified:true,effective_from:'2024-05-01',effective_to:'2044-04-30'},
 {agreement_code:'EC-CHINA',title:'TLC Ecuador–China'},
 {originCountry:'China',operationDate:'2024-05-01',certificatePresent:true,originRequirementsConfirmed:true}
);
assert.equal(mixedAnnual.baseRate,1);
assert.equal(mixedAnnual.rate,0.9);
assert.equal(mixedAnnual.baseComponents.specificAmount,0.63);
assert.equal(mixedAnnual.preferentialComponents.specificAmount,0.6);
assert.equal(mixedAnnual.preferentialComponents.specificUnit,'kg');
assert.equal(mixedAnnual.eligibleForPreference,true);
const mockAgreement={id:'agreement-ec-china',agreement_code:'EC-CHINA',title:'Tratado de Libre Comercio Ecuador–China',origin_country:'CN',origin_country_name:'China',destination_country:'EC',calculation_method:'annual_schedule',active_version_id:'published-v1'};
const mockVersion={id:'published-v1',version_no:1,status:'published',source_verified:true,effective_from:'2024-05-01',effective_to:'2044-04-30',calculation_method:'annual_schedule'};
const mockRate={tariff_code:'3925900000',description:'Los demás',category_code:'A20',base_rate_raw:'20.0000',annual_schedule_raw:['19','18','17','16','15','14','13','12','11','10','9','8','7','6','5','4','3','2','1','0'],fixed_preferential_rate:null};
const mockDb={from(table){let data=table==='trade_agreements'?[mockAgreement]:table==='trade_agreement_versions'?mockVersion:table==='trade_agreement_rates'?mockRate:null;const result={data,error:null};const q={select(){return q},eq(){return q},order(){return q},limit(){return q},not(){return q},maybeSingle(){return Promise.resolve(result)},then(resolve,reject){return Promise.resolve(result).then(resolve,reject)}};return q;}};
const publishedChina=await lookupTradeAgreement(mockDb,{tariffCode:'3925900000',originCountry:'China',operationDate:'2026-12-16',certificatePresent:false,originRequirementsConfirmed:false});
assert.equal(publishedChina.found,true);
assert.equal(publishedChina.baseRate,20);
const automaticNormalDecision=resolveAppliedDuty({subpartida:'3925900000',duty:publishedChina.baseRate,dutyManual:false,preferential:publishedChina.rate,certificate:false,originRequirementsConfirmed:false,preferenceVerified:publishedChina.eligibleForPreference,tariffReferenceStatus:'verified',tariffVerifiedCode:'3925900000',tariffOriginCountry:'China',tariffOperationDate:'2026-12-16',tariffAgreementCode:'EC-CHINA'},{originCountry:'China',operationDate:'2026-12-16'});
assert.equal(automaticNormalDecision.source,'normal');
assert.equal(automaticNormalDecision.rate,20);
assert.equal(automaticNormalDecision.sourceLabel,'Normal · base TLC');
assert.equal(publishedChina.rate,17);
assert.equal(publishedChina.official,true);
assert.equal(publishedChina.eligibleForPreference,false);
const publishedWithCertificate=await lookupTradeAgreement(mockDb,{tariffCode:'3925900000',originCountry:'China',operationDate:'2026-12-16',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(publishedWithCertificate.eligibleForPreference,true);
const unrelatedOrigin=await lookupTradeAgreement(mockDb,{tariffCode:'3925900000',originCountry:'Colombia',operationDate:'2026-12-16',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(unrelatedOrigin.found,false);
assert.equal(unrelatedOrigin.rate,null);
assert.equal(unrelatedOrigin.eligibleForPreference,false);
const noOriginReference=await lookupTradeAgreement(mockDb,{tariffCode:'3925900000',originCountry:'',operationDate:'2026-12-16',certificatePresent:false,originRequirementsConfirmed:false});
assert.equal(noOriginReference.found,false);
assert.equal(noOriginReference.rate,null);
assert.equal(noOriginReference.eligibleForPreference,false);
const noDateReference=await lookupTradeAgreement(mockDb,{tariffCode:'3925900000',originCountry:'China',operationDate:'',certificatePresent:false,originRequirementsConfirmed:false});
assert.equal(noDateReference.found,true);
assert.equal(noDateReference.rate,null);
assert.equal(noDateReference.eligibleForPreference,false);
const annualStageRecord={category_code:'A0',base_rate_raw:'20',annual_schedule_raw:['20','15','10','5','0']};
const annualStageVersion={id:'verified-v1',version_no:1,status:'published',source_verified:true,effective_from:'2024-05-01',effective_to:'2044-04-30'};
const annualStageAgreement={agreement_code:'EC-CHINA',title:'TLC Ecuador–China'};
for(const evaluate of [evaluateAnnualAgreementRecord,evaluatePreliquidationAnnual]){
 const firstYear=evaluate(annualStageRecord,annualStageVersion,annualStageAgreement,{originCountry:'China',operationDate:'2024-12-31',certificatePresent:true,originRequirementsConfirmed:true});
 assert.equal(firstYear.scheduleYear,1);
 assert.equal(firstYear.rate,20);
 const firstYearJanuary=evaluate(annualStageRecord,annualStageVersion,annualStageAgreement,{originCountry:'China',operationDate:'2025-01-01',certificatePresent:true,originRequirementsConfirmed:true});
 assert.equal(firstYearJanuary.scheduleYear,1);
 assert.equal(firstYearJanuary.rate,20);
 const secondYear=evaluate(annualStageRecord,annualStageVersion,annualStageAgreement,{originCountry:'China',operationDate:'2025-05-01',certificatePresent:true,originRequirementsConfirmed:true});
 assert.equal(secondYear.scheduleYear,2);
 assert.equal(secondYear.rate,15);
 const draftReference=evaluateAnnualAgreementRecord(annualStageRecord,{...annualStageVersion,status:'draft',source_verified:false},annualStageAgreement,{originCountry:'China',operationDate:'2025-05-01',certificatePresent:true,originRequirementsConfirmed:true});
 assert.equal(draftReference.found,true);
 assert.equal(draftReference.rate,15);
 assert.equal(draftReference.official,false);
 assert.equal(draftReference.eligibleForPreference,false);
 assert.match(draftReference.warning,/borrador/i);
 const firstYearApril=evaluate(annualStageRecord,annualStageVersion,annualStageAgreement,{originCountry:'China',operationDate:'2025-04-30',certificatePresent:true,originRequirementsConfirmed:true});
 assert.equal(firstYearApril.scheduleYear,1);
 assert.equal(firstYearApril.rate,20);
 const thirdYearJanuary=evaluate(annualStageRecord,annualStageVersion,annualStageAgreement,{originCountry:'China',operationDate:'2026-01-01',certificatePresent:true,originRequirementsConfirmed:true});
 assert.equal(thirdYearJanuary.scheduleYear,2);
 assert.equal(thirdYearJanuary.rate,15);
 const thirdYear=evaluate(annualStageRecord,annualStageVersion,annualStageAgreement,{originCountry:'China',operationDate:'2026-05-01',certificatePresent:true,originRequirementsConfirmed:true});
 assert.equal(thirdYear.scheduleYear,3);
 assert.equal(thirdYear.rate,10);
}
console.log('OK: etapas TLC por aniversario de vigencia, con cambio cada 1 de mayo.');
const expiredAgreement=evaluateAnnualAgreementRecord({category_code:'A0',base_rate_raw:'20',annual_schedule_raw:['10']},{id:'old-v1',version_no:1,status:'published',source_verified:true,effective_from:'2020-01-01',effective_to:'2024-12-31'},{agreement_code:'EC-TEST',title:'Acuerdo vencido'},{originCountry:'Test',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(expiredAgreement.rate,null);
assert.equal(expiredAgreement.eligibleForPreference,false);
const categoryP=evaluateAnnualAgreementRecord({category_code:'P',base_rate_raw:'20',annual_schedule_raw:['P']},{id:'v1',version_no:2,status:'published',source_verified:true,effective_from:'2024-05-01',effective_to:'2044-04-30'},{agreement_code:'EC-CHINA',title:'TLC Ecuador–China'},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(categoryP.rate,10);
assert.equal(categoryP.eligibleForPreference,true);
const categoryE=evaluateAnnualAgreementRecord({category_code:'E',base_rate_raw:'20',annual_schedule_raw:['E']},{id:'v1',version_no:2,status:'published',source_verified:true,effective_from:'2024-05-01',effective_to:'2044-04-30'},{agreement_code:'EC-CHINA',title:'TLC Ecuador–China'},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(categoryE.rate,null);
assert.equal(categoryE.eligibleForPreference,false);
console.log('OK: consulta TLC por origen/fecha, cronograma, categoría E, tasas mixtas y bloqueo de preferencias no verificadas.');

const changedOriginCalc=calculateEstimate({mode:'importacion',originCountry:'Colombia',operationDate:'2026-12-08',items:[{qty:1,unit:100,duty:20,preferential:5,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffOriginCountry:'China',tariffOperationDate:'2026-12-08',vat:0}],costs:{fodinfa:0},vatCredit:false});
assert.equal(changedOriginCalc.results[0].duty,20);
assert.equal(changedOriginCalc.results[0].usedPreferential,false);
const changedDateCalc=calculateEstimate({mode:'importacion',originCountry:'China',operationDate:'2027-01-01',items:[{qty:1,unit:100,duty:20,preferential:5,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffOriginCountry:'China',tariffOperationDate:'2026-12-08',vat:0}],costs:{fodinfa:0},vatCredit:false});
assert.equal(changedDateCalc.results[0].duty,20);
assert.equal(changedDateCalc.results[0].usedPreferential,false);
console.log('OK: la preferencia queda invalidada al cambiar país de origen o fecha de operación.');
const genericAgreementCalc=calculateEstimate({mode:'importacion',originCountry:'Colombia',operationDate:'2026-12-08',items:[{qty:1,unit:100,duty:20,preferential:5,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffAgreementCode:'EC-COLOMBIA',tariffVerifiedCode:'1234567890',subpartida:'1234567890',tariffOriginCountry:'colombia',tariffOperationDate:'2026-12-08',vat:0}],costs:{fodinfa:0},vatCredit:false});
assert.equal(genericAgreementCalc.results[0].duty,5);
assert.equal(genericAgreementCalc.results[0].usedPreferential,true);


const res8711=findResolution0112023('8711.60.00.00');
assert.equal(res8711.resolution,'COMEX 011-2023');
assert.equal(res8711.rateRaw,'0');
assert.equal(res8711.previousRateRaw,'30');
assert.equal(res8711.effectiveFrom,'2023-09-01');
assert.equal(res8711.status,'pending_current_consolidation');
const mixed6907=findResolution0112023('6907.30.00.90');
assert.equal(mixed6907.rateRaw,'5 + USD 0.14/Kg');
const deleted5001=findResolution0112023('5001.00.00.00');
assert.equal(deleted5001.action,'subheading_deleted');
assert.equal(findResolution0112023('9999.99.99.99'),null);
assert.equal(listResolution0112023().length,20);
console.log('OK: 20 referencias históricas COMEX 011-2023, tasas mixtas, eliminaciones y estado de vigencia controlado.');

assert.equal(listDecree530Codes().length,77);
const decree530=findDecree530Benefit('8504.40.90.00','2026-12-09');
assert.equal(decree530.tariffCode,'8504409000');
assert.equal(decree530.dateApplicable,true);
assert.equal(findDecree530Benefit('8504409000','2026-11-25').dateApplicable,false);
assert.equal(findDecree530Benefit('8504409000','2026-11-26').dateApplicable,true);
assert.equal(findDecree530Benefit('8504409001','2026-12-09'),null);
const decreeCalc=calculateEstimate({mode:'importacion',originCountry:'China',operationDate:'2026-12-09',items:[{qty:1,unit:100,duty:10,preferential:0,certificate:false,originRequirementsConfirmed:false,vat:15,decree530Listed:true,decree530EligibleConfirmed:true,decree530DateApplicable:true,decree530ConfirmedCode:'8504409000',decree530Code:'8504409000',subpartida:'8504409000',decree530ConfirmedDate:'2026-12-09'}],costs:{fodinfa:0},vatCredit:false});
assert.equal(decreeCalc.results[0].impVat,0);
assert.equal(decreeCalc.results[0].usedDecree530,true);
const unconfirmedDecreeCalc=calculateEstimate({mode:'importacion',originCountry:'China',operationDate:'2026-12-09',items:[{qty:1,unit:100,duty:10,preferential:0,vat:15,decree530Listed:true,decree530EligibleConfirmed:false,decree530DateApplicable:true,decree530Code:'8504409000'}],costs:{fodinfa:0},vatCredit:false});
assert.equal(unconfirmedDecreeCalc.results[0].impVat,16.5);
assert.equal(unconfirmedDecreeCalc.results[0].usedDecree530,false);
console.log('OK: 77 subpartidas Decreto 530, fecha efectiva, validación de bien y aplicación IVA 0% solo con confirmación explícita.');


/* Prueba de consistencia con el reporte real Mega Prime del 09-12-2026.
   El libro contiene costo económico unitario ya aterrizado; NO son valores FOB.
   Se usa únicamente para validar costo final y márgenes comerciales. */
const realReportedProducts=[
 [150,27.433365142824872,5235.9615],[250,23.276794666639276,7404.39],
 [100,20.782852380927924,2644.425],[150,19.120224190453687,3649.3065],
 [100,17.457595999979457,2221.317],[150,15.794967809505222,3014.6445],
 [100,11.638397333319638,1480.878],[100,9.144455047608284,1163.547],
 [300,3.4946885209649046,660],[400,2.862029392169534,880],
 [50,1.280381570181107,55],[40,3.916461273495152,52],
 [15000,0.09037987554219581,150]
];
const realReportCalc=calculateEstimate({mode:'compra_local',items:realReportedProducts.map(([qty,unit,weight])=>({qty,unit,weight,vat:0})),costs:{},vatCredit:true,saleVat:15,otherSaleTax:0,method:'margin',margins:{wholesale:15,occasional:25,retail:35}});
assert.equal(realReportedProducts.length,13);
assert.equal(realReportedProducts.reduce((n,p)=>n+p[0],0),16890);
near(realReportedProducts.reduce((n,p)=>n+p[2],0),28611.4695);
near(realReportCalc.base,24843.40629);
near(realReportCalc.cash,24843.40629);
near(realReportCalc.results[0].prices[0].net,32.27454722685279);
near(realReportCalc.results[0].prices[0].gross,37.11572931088071);
near(realReportCalc.results[0].prices[0].profit*150,726.1773126041876);
near(realReportCalc.results[0].prices[1].profit*150,1371.6682571412439);
near(realReportCalc.results[0].prices[2].profit*150,2215.771799997393);
for(const product of realReportCalc.results){
 near(product.prices[0].actualMargin,15);
 near(product.prices[1].actualMargin,25);
 near(product.prices[2].actualMargin,35);
}
console.log('OK: reporte real Mega Prime: 13 productos, 16.890 unidades, costo económico y márgenes mayorista/eventual/PVP coinciden.');

const realLogistics=[
 {name:'Flete local / transporte terrestre',amount:950,treatment:'sin',rate:15,proration:'fob'},
 {name:'Agente de aduana / desaduanización',amount:333,treatment:'incluye',rate:15,proration:'fob'},
 {name:'Descarga / estibaje de productos',amount:275,treatment:'sin',rate:15,proration:'fob'},
 {name:'Gastos administrativos de naviera',amount:580,treatment:'incluye',rate:15,proration:'fob'},
 {name:'Bodega / almacenamiento aduanero',amount:490,treatment:'incluye',rate:15,proration:'fob'},
 {name:'Alimentación de estibadores',amount:35,treatment:'sin',rate:15,proration:'fob'},
 {name:'TCH',amount:210,treatment:'sin',rate:15,proration:'fob'}
];
const realExpenseCalc=calculateEstimate({mode:'importacion',items:[{qty:1,unit:100,duty:0,preferential:0,vat:0}],logistics:realLogistics,costs:{fodinfa:0,local:853.78},vatCredit:true,margins:{wholesale:15,occasional:25,retail:35}});
near(realLogistics.reduce((n,x)=>n+x.amount,0),2873);
near(realExpenseCalc.results[0].localNet,3543.78);
near(realExpenseCalc.results[0].localTax,183);
near(realExpenseCalc.vatPaid,183);
near(realExpenseCalc.base,3643.78);
near(realExpenseCalc.cash,3826.78);
console.log('OK: gastos reales: USD 2.873 brutos, USD 2.690 netos, USD 183 IVA separado y USD 853,78 cargos bancarios.');

assert.match(html,/name:'TCH \/ manejo terminal, referencia imagen',amount:0,treatment:'sin',rate:15,proration:'fob'/);
assert.match(html,/class="product-file-tools"/);
assert.doesNotMatch(html,/id="reports"/);
assert.ok(html.indexOf('class="product-file-tools"')>html.indexOf('id="productSection"'));
assert.ok(productImporter.includes("headers.includes('costo_unitario')"),'El importador debe rechazar reportes de rentabilidad como si fueran plantillas de productos.');
assert.ok(productImporter.includes('El archivo es un reporte de resultados, no una plantilla de carga'),'El importador debe distinguir los reportes de rentabilidad de las plantillas de carga.');
assert.match(html,/const bankFees=mode==='importacion'\?payments\.reduce/);
assert.match(html,/\+\(Number\(p\.fee\)\|\|0\)\+\(Number\(p\.isd\)\|\|0\)\+\(Number\(p\.other\)\|\|0\)/);
const panelHTML2=await readFile(new URL('../frontend/panel.html',import.meta.url),'utf8');
assert.match(panelHTML2,/<option value="owner" selected>Ingreso de administrador<\/option><option value="editor">Ingreso de usuario editor<\/option>/);
const panelJS2=await readFile(new URL('../frontend/panel.js',import.meta.url),'utf8');
assert.match(panelJS2,/requestedEntry==='editor'\?'editor':'owner'/);
const brandForms=await readFile(new URL('../frontend/content-forms.js',import.meta.url),'utf8');
assert.match(brandForms,/function updateBrandPreview\(\)/);
assert.match(brandForms,/mpi-brand-preview/);
const adminPolish=await readFile(new URL('../frontend/admin-panel-polish.css',import.meta.url),'utf8');
assert.match(adminPolish,/#contentForms \.mpi-brand-preview/);
assert.match(brandForms,/mp-content-branding-columns/,'El editor de marca debe usar columnas compactas independientes.');
assert.match(brandForms,/mp-content-branding-column/,'Cada columna debe apilar tarjetas sin reservar altura de la fila vecina.');
const storiesCss=await readFile(new URL('../frontend/stories.css',import.meta.url),'utf8');
assert.match(storiesCss,/background:#ffffff; color:#0b2233/,'El contador de estados debe tener fondo blanco y número oscuro.');
assert.match(storiesCss,/border:2px solid #ffffff/,'El contador debe conservar un borde blanco visible.');
const panelHtml3=await readFile(new URL('../frontend/panel.html',import.meta.url),'utf8');
assert.match(panelHtml3,/admin-panel-polish\.css\?v=7/);
assert.match(panelHtml3,/content-forms\.js\?v=139/);
const storefrontHtml=await readFile(new URL('../frontend/index.html',import.meta.url),'utf8');
assert.match(storefrontHtml,/stories\.css\?v=135/);
assert.ok(storefrontHtml.includes("function ensureMobileNavControls()"),'La navegación móvil debe disponer de controles de desplazamiento horizontal.');
assert.ok(storefrontHtml.includes("wrap.scrollBy({left:-Math.max(180,wrap.clientWidth*.72),behavior:'smooth'})")&&storefrontHtml.includes("wrap.scrollBy({left:Math.max(180,wrap.clientWidth*.72),behavior:'smooth'})"),'Las flechas deben desplazar el menú hacia izquierda y derecha.');
const mobileNavCss=await readFile(new URL('../frontend/mobile.css',import.meta.url),'utf8');
assert.ok(mobileNavCss.includes("flex-flow:row nowrap!important")&&mobileNavCss.includes(".nav .mpi-nav-arrow.next{right:6px}"),'En móviles la navegación debe quedar en una sola fila con flechas laterales.');
assert.ok(storefrontHtml.includes("el('button','mpi-more-trigger','MÁS')"),'La etiqueta del elemento MÁS OPCIONES existente debe cambiarse únicamente a MÁS.');
assert.ok(!storefrontHtml.includes('class="mpi-seo-directory"'),'El bloque SEO visual no debe repetirse al pie de la tienda.');
assert.ok(storefrontHtml.includes('function makeMoreOptionsItem()')&&storefrontHtml.includes('Tejas y cubiertas')&&storefrontHtml.includes('Herramientas y maquinaria')&&storefrontHtml.includes('Catálogo digital'),'Los enlaces de categorías deben quedar dentro del elemento de navegación MÁS OPCIONES existente.');
assert.ok(!storefrontHtml.includes('function buildMoreOptions()')&&storefrontHtml.includes('function isMoreOptionsItem(item)')&&storefrontHtml.includes("item?.action==='more-options'"),'No se debe crear un segundo menú: se reutiliza el elemento MÁS OPCIONES original y se reconoce su acción del CMS.');
assert.ok(storefrontHtml.includes('dataset.mpiMoreOutside')&&storefrontHtml.includes('aria-expanded'),'El desplegable MÁS debe poder abrirse y cerrarse de forma accesible.');


