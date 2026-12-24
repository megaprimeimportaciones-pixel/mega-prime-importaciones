import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {calculateEstimate,resolveAppliedDuty,resolveInsuranceCost,formatMoney,parseTransferAmount} from '../frontend/preliquidacion-site/calculator.mjs';
import {mapProductRows,parseImportNumber,createProductSku} from '../frontend/preliquidacion-site/product-importer.mjs';

const near=(actual,expected,label='')=>assert.ok(Math.abs(actual-expected)<1e-8,(label?label+': ':'')+actual+' != '+expected);
const margins={wholesale:20,occasional:30,retail:40};
const app=readFileSync(new URL('../frontend/preliquidacion-site/index.html',import.meta.url),'utf8');
for(const mode of ['compra_local','importacion']){
 for(const qty of [3,50000])for(const vatCredit of [true,false]){
  const r=calculateEstimate({mode,items:[{qty,unit:1,duty:0,vat:15}],logistics:[{amount:1}],vatCredit,margins});
  const expected=qty+1+(vatCredit?0:qty*0.15);
  near(r.base,expected,'El redondeo de costos unitarios debe conservar el gasto del lote');
  near(r.results[0].lineCost,expected,'El costo de línea debe cuadrar con el total');
  for(const price of r.results[0].prices)near(price.profitTotal,price.net*qty-expected,'Utilidad de todo el lote');
 }
 for(const lines of [3,1000]){
  const r=calculateEstimate({mode,items:Array.from({length:lines},()=>({qty:1,unit:1,duty:0,vat:0})),logistics:[{amount:1,treatment:'mas',rate:15,proration:'equal'}],margins});
  near(r.base,lines+1,'Prorrateo sin pérdidas');
  near(r.cash,lines+1.15,'Desembolso con gasto e IVA');
  near(r.vatPaid,0.15,'IVA de gastos prorrateados');
 }
 assert.throws(()=>calculateEstimate({mode,items:[{qty:1,unit:0.00001,duty:0}]}),/costo unitario/);
}
assert.doesNotMatch(app,/\.(?:cost|profit)\s*\*\s*p\.qty/,'Los reportes deben usar totales sin reconstruirlos desde valores unitarios.');
{
 const product={qty:1,unit:100,vat:0,duty:12,subpartida:'1234567890',certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffVerifiedCode:'1234567890',tariffOriginCountry:'China',tariffOperationDate:'2026-12-20',tariffAgreementCode:'EC-CHINA'};
 for(const preferential of [null,undefined,'',' ',0]){
  const r=calculateEstimate({mode:'importacion',originCountry:'China',operationDate:'2026-12-20',items:[{...product,preferential}]});
  assert.equal(r.results[0].usedPreferential,preferential===0);
  near(r.results[0].duty,preferential===0?0:12,'Una tarifa vacía no equivale a cero');
 }
}
{
 // Cambiar la subpartida debe limpiar también los componentes específicos anteriores.
 const handler=app.split('\n').find(line=>line.startsWith("$('products').addEventListener('input'"));
 const product={duty:10,tariffBaseComponents:{specificAmount:2,specificUnit:'kg'},preferential:5,tariffPreferentialComponents:{specificAmount:1,specificUnit:'kg'}};
 let edit;
 runInNewContext(handler,{items:[product],tariffLookupTimer:null,tariffLookupGeneration:0,clearTimeout,normalizeTariffCode:x=>x,$:()=>({addEventListener:(type,fn)=>{edit=fn;}})});
 edit({target:{dataset:{i:'0',k:'subpartida'},value:'123456'}});
 assert.equal(product.tariffBaseComponents,null);
 assert.equal(product.tariffPreferentialComponents,null);
 assert.equal(product.preferential,null);
}
{
 // Simula una edición, un cambio de expediente o de modalidad mientras responde la red.
 const handler=app.slice(app.indexOf("$('save').onclick=async"),app.indexOf("$('history').onclick"));
 const controls={save:{textContent:'Guardar'},backupStatus:{},caseName:{value:'Prueba'},saveFromPayments:{},saveAndDownload:{},pdfReport:{disabled:false}};
 const records=[],messages=[];
 const table={
  insert(record){records.push(record);return this;},
  update(record){records.push(record);return this;},
  eq(key,value){this.target=value;return this;},
  select(){return this;},
  async single(){return this.target?{error:{message:'Fila no disponible'}}:{data:{id:'guardado'}};}
 };
 const draft={items:[{qty:2}]};
 const ctx={structuredClone,finishPayment:()=>true,paymentPending:()=>false,paymentMessage:()=>{},mode:'compra_local',currentId:null,modeDrafts:{},$:id=>controls[id],currentPayload:()=>draft,calculate:()=>({base:draft.items[0].qty}),db:{auth:{getUser:async()=>({data:{user:{id:'demo'}}})},from:()=>table},show:m=>messages.push(m)};
 runInNewContext(handler,ctx);
 const first=controls.save.onclick();
 draft.items[0].qty=25;
 await first;
 assert.equal(records[0].payload.items[0].qty,2);
 assert.equal(records[0].totals.base,2);
 assert.match(controls.backupStatus.textContent,/cambios nuevos/);
 assert.equal(ctx.currentId,'guardado');
 const second=controls.save.onclick();
 ctx.currentId='otro';
 ctx.modeDrafts={};
 await second;
 assert.equal(table.target,'guardado');
 assert.equal(ctx.currentId,'otro');
 assert.match(messages.at(-1),/Fila no disponible/);
 delete table.target;
 ctx.currentId=null;
 const third=controls.save.onclick();
 ctx.modeDrafts.compra_local={currentId:null};
 ctx.mode='importacion';
 await third;
 assert.equal(ctx.currentId,null);
 assert.equal(ctx.modeDrafts.compra_local.currentId,'guardado');
 assert.equal(controls.save.disabled,false);
}
{
 const r=calculateEstimate({mode:'importacion',items:[{name:'Importación con gasto local',qty:1,unit:1000,duty:0,vat:0}],costs:{freight:0,insurance:0,fodinfa:0,bankFees:10},logistics:[{name:'Transporte local',amount:100,treatment:'mas',rate:15,proration:'fob'},{name:'IVA local ingresado separado',amount:15,treatment:'iva',rate:0,proration:'fob'}],margins,vatCredit:true});
 near(r.results[0].localNet,110,'Gastos netos locales incluyen gasto logístico y cargos bancarios sin duplicar IVA.');
 near(r.results[0].localTax,30,'IVA de gastos logísticos incluye IVA añadido y solo IVA ingresado por separado.');
 near(r.cash,1140,'Desembolso incluye gastos locales e IVA.');
 near(r.base,1110,'Costo económico excluye IVA recuperable.');
}

assert.equal(formatMoney(12.34585+28.80699),'$41,1528','Las cantidades decimales antiguas conservan su magnitud y se muestran con hasta cuatro decimales.');
assert.equal(formatMoney(2115.55),'$2.115,55','Los importes enteros y decimales deben conservar separadores ecuatorianos.');
assert.equal(formatMoney(41.15),'$41,15','Los importes deben mostrar al menos dos decimales.');
{
 const items=[{name:'Recargo de ejemplo',qty:2,unit:100,duty:0,vat:0,weight:3,netWeight:3,volume:1}];
 const base={mode:'importacion',items,costs:{freight:0,insurance:0,fodinfa:0},margins,vatCredit:false};
 const percent=calculateEstimate({...base,customSurcharges:[{name:'Salvaguardia hipotética',type:'percent_cif',amount:5,includeInVatBase:true}]});
 near(percent.results[0].additionalCustomSurcharges,10,'Recargo porcentual sobre CIF');
 near(percent.results[0].importVatBase,210,'Solo el recargo marcado se incorpora a la base de IVA');
 const specific=calculateEstimate({...base,customSurcharges:[{name:'Derecho específico hipotético',type:'specific',unit:'kg',amount:2}]});
 near(specific.results[0].additionalCustomSurcharges,6,'Recargo específico por kilogramo neto');
 const fixed=calculateEstimate({...base,customSurcharges:[{name:'Tasa fija hipotética',type:'fixed',amount:8,proration:'equal'}]});
 near(fixed.results[0].additionalCustomSurcharges,8,'Recargo fijo total prorrateado');
 assert.throws(()=>calculateEstimate({...base,customSurcharges:[{type:'specific',unit:'liter',amount:2}]}),/cantidad específica/);
}
assert.equal(formatMoney(41.15284),'$41,1528','Los importes deben mostrar como máximo cuatro decimales con redondeo decimal correcto.');


{
 assert.equal(resolveInsuranceCost({mode:'presumptive',fobValue:10000}),100,'Sin póliza, el seguro presuntivo debe ser 1% del valor FOB.');
 assert.equal(resolveInsuranceCost({mode:'usd',fobValue:10000,value:87.6543}),87.6543,'Con póliza, se debe utilizar el valor real en USD.');
 assert.equal(resolveInsuranceCost({mode:'percent',fobValue:10000,rate:1.25}),125,'El porcentaje personalizado debe calcularse sobre FOB.');
 assert.throws(()=>resolveInsuranceCost({mode:'usd',value:-1}),/igual o mayor que cero/);
}
{
 const insurance=resolveInsuranceCost({mode:'presumptive',fobValue:10000});
 const r=calculateEstimate({mode:'importacion',items:[{name:'Importación sin póliza',qty:100,unit:100,duty:0,vat:0}],costs:{freight:500,insurance,fodinfa:0},margins});
 near(r.results[0].cif,10600,'CIF incluye seguro presuntivo del 1% FOB');
 near(r.cash,10600,'Desembolso incluye seguro presuntivo');
}


{
 const r=calculateEstimate({mode:'compra_local',items:[{name:'Precisión cuatro decimales',qty:3,unit:1.234567,vat:0}],costs:{localExpenses:0,localExpenseVat:0},vatCredit:false,margins,method:'margin'});
 assert.equal(r.results[0].unit,1.2346,'El costo unitario debe limitarse a cuatro decimales.');
 assert.equal(r.results[0].cost,1.2346,'El costo unitario calculado debe limitarse a cuatro decimales.');
 assert.equal(r.results[0].cash,3.7038,'El desembolso por línea debe limitarse a cuatro decimales.');
 assert.equal(r.base,3.7038,'El costo total debe limitarse a cuatro decimales.');
 assert.equal(r.results[0].prices[0].net,1.5433,'El precio neto debe limitarse a cuatro decimales.');
 for(const value of [r.base,r.taxes,r.vatPaid,r.cash,r.results[0].cost,r.results[0].prices[0].gross]){
  assert.equal(Number(value.toFixed(4)),value,'Todos los importes finales deben tener máximo cuatro decimales.');
 }
}


{
 const r=calculateEstimate({mode:'importacion',items:[{name:'Panel',qty:10,unit:100,duty:20,vat:15,weight:100,netWeight:95}],costs:{freight:100,insurance:10,fodinfa:.5},margins});
 near(r.results[0].cif,1110,'CIF');
 near(r.results[0].duty,222,'DAI');
 near(r.results[0].fod,5.55,'FODINFA');
 near(r.results[0].impVat,200.6325,'IVA importación');
 near(r.cash,1538.1825,'desembolso importación');
 near(r.base,1337.55,'costo económico sin IVA recuperable');
 near(r.vatPaid,200.6325,'IVA recuperable');
}
{
 const r=calculateEstimate({mode:'importacion',items:[{name:'Mercancía con preferencia',qty:1,unit:1000,duty:20,dutyManual:false,preferential:17,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffVerifiedCode:'3925900000',subpartida:'3925900000',tariffOriginCountry:'China',tariffOperationDate:'2026-12-18',tariffAgreementCode:'EC-CHINA',tariffBaseComponents:{adValoremRate:20,specificAmount:0},tariffPreferentialComponents:{adValoremRate:17,specificAmount:0} }],originCountry:'China',operationDate:'2026-12-18',costs:{fodinfa:0},margins});
 near(r.results[0].appliedDutyRate,17,'preferencial aplicado');
 near(r.results[0].duty,170,'DAI preferencial');
 assert.equal(r.results[0].usedPreferential,true);
}
{
 const r=calculateEstimate({mode:'importacion',items:[{name:'Mercancía sin certificado',qty:1,unit:1000,duty:20,dutyManual:false,preferential:17,certificate:false,originRequirementsConfirmed:false,preferenceVerified:false,tariffReferenceStatus:'verified',tariffVerifiedCode:'3925900000',subpartida:'3925900000',tariffOriginCountry:'China',tariffOperationDate:'2026-12-18',tariffAgreementCode:'EC-CHINA',tariffBaseComponents:{adValoremRate:20,specificAmount:0}}],originCountry:'China',operationDate:'2026-12-18',costs:{fodinfa:0},margins});
 near(r.results[0].appliedDutyRate,20,'arancel normal si falta certificado');
 assert.equal(r.results[0].usedPreferential,false);
}
{
 const r=calculateEstimate({mode:'importacion',items:[{name:'Tarifa mixta',qty:10,unit:100,subpartida:'1234567890',duty:10,dutyManual:false,netWeight:20,tariffBaseComponents:{adValoremRate:10,specificAmount:5,specificUnit:'kg'},vat:0}],costs:{fodinfa:0},margins});
 near(r.results[0].adValoremDuty,100,'componente ad valorem');
 near(r.results[0].specificDuty,100,'componente específico por kg');
 near(r.results[0].duty,200,'tarifa mixta total');
}
{
 const r=calculateEstimate({mode:'compra_local',items:[{name:'Producto local A',qty:10,unit:10,vat:15},{name:'Producto local B',qty:2,unit:50,vat:15}],costs:{localExpenses:20,localExpenseVat:3},vatCredit:true,margins,method:'margin'});
 near(r.cash,253,'desembolso compra local');
 near(r.vatPaid,33,'IVA de compra y gastos');
 near(r.base,220,'costo económico compra local');
 near(r.results[0].cost,11,'costo unitario local A');
 near(r.results[0].prices[0].net,13.75,'precio con margen real 20%');
 near(r.results[0].prices[0].gross,15.8125,'precio final con IVA venta');
}
{
 const r=calculateEstimate({mode:'compra_local',items:[{name:'Producto local',qty:2,unit:10,vat:15}],costs:{localExpenses:0,localExpenseVat:0},vatCredit:false,margins,method:'markup'});
 near(r.base,23,'IVA no recuperable incluido en costo');
 near(r.results[0].cost,11.5,'costo unitario con IVA');
 near(r.results[0].prices[0].net,13.8,'recargo sobre costo');
}
{
 const r=calculateEstimate({mode:'compra_local',items:[{name:'Producto local',qty:2,unit:10,vat:0,ice:2,other:3}],costs:{localExpenses:0,localExpenseVat:0},vatCredit:true,margins});
 near(r.results[0].additionalTaxes,5,'otros tributos');
 near(r.cash,25,'desembolso con tributos adicionales');
}
assert.throws(()=>calculateEstimate({mode:'compra_local',items:[{name:'Sin cantidad',qty:0,unit:10}],margins}),/cantidad/);
assert.throws(()=>calculateEstimate({mode:'compra_local',items:[{name:'Sin precio',qty:1,unit:0}],margins}),/costo unitario/);
assert.throws(()=>calculateEstimate({mode:'importacion',items:[{name:'Peso faltante',qty:1,unit:10,weight:0}],logistics:[{amount:10,proration:'weight',treatment:'sin'}],margins}),/peso total/);
assert.throws(()=>calculateEstimate({mode:'importacion',items:[{name:'Volumen faltante',qty:1,unit:10}],logistics:[{amount:10,proration:'volume',treatment:'sin'}],margins}),/volumen total/);
assert.throws(()=>calculateEstimate({mode:'importacion',items:[{name:'Arancel pendiente',qty:1,unit:10,duty:null}],margins}),/arancel normal/);
{
 const r=calculateEstimate({mode:'importacion',items:[{name:'Mercancía con recargo aduanero',qty:1,unit:1000,duty:10,vat:15,ice:0,other:50}],costs:{fodinfa:0},margins});
 near(r.results[0].duty,100,'arancel ad valorem');
 near(r.results[0].importVatBase,1150,'base IVA incluye otros recargos aduaneros declarados');
 near(r.results[0].impVat,172.5,'IVA sobre base con otros recargos');
 near(r.results[0].other,50,'otros tributos ingresados manualmente');
 near(r.cash,1322.5,'desembolso incluye tributo adicional e IVA');
}

assert.throws(()=>calculateEstimate({mode:'importacion',items:[{name:'Específico sin cantidad',qty:1,unit:10,duty:10,tariffBaseComponents:{adValoremRate:10,specificAmount:5,specificUnit:'kg'}}],margins}),/cantidad específica gravada/);
{
 const imported=mapProductRows([{sku:'L-01',producto:'Compra local',cantidad:'2',precio_neto_unitario_usd:'10',iva_pct:'15'},{sku:'',producto:'',cantidad:'',precio_neto_unitario_usd:'',iva_pct:''}],'compra_local');
 assert.equal(imported.length,1);
 assert.equal(imported[0].unit,10);
 assert.equal(imported[0].vat,15);
 assert.equal(imported[0].subpartida,'');
 assert.equal(imported[0].weight,0);
}
{
 const imported=mapProductRows([{sku:'I-01',producto:'Producto importado',subpartida:'3920610000',cantidad:'2',fob_unitario_usd:'10',peso_bruto_total_kg:'5',peso_neto_total_kg:'5'}],'importacion');
 assert.equal(imported[0].subpartida,'3920610000');
 assert.equal(imported[0].weight,5);
 assert.equal(imported[0].netWeight,5);
const thousandLocalRows=mapProductRows(Array.from({length:1000},(_,index)=>({sku:'LOC-'+String(index+1).padStart(4,'0'),producto:'Producto local '+(index+1),cantidad:'1',precio_neto_unitario_usd:'2',iva_pct:'15'})),'compra_local');
assert.equal(thousandLocalRows.length,1000,'La carga de compra local no debe imponer un límite artificial inferior a 1000 productos.');
const thousandImportRows=mapProductRows(Array.from({length:1000},(_,index)=>({sku:'IMP-'+String(index+1).padStart(4,'0'),producto:'Producto importado '+(index+1),subpartida:'3920610000',cantidad:'1',fob_unitario_usd:'2',peso_bruto_total_kg:'1',peso_neto_total_kg:'1'})),'importacion');
assert.equal(thousandImportRows.length,1000,'La carga de importación debe admitir 1000 productos.');
const thousandImportCalculation=calculateEstimate({mode:'importacion',items:thousandImportRows.map(p=>({...p,duty:0,vat:15})),costs:{fodinfa:0},margins});
assert.equal(thousandImportCalculation.results.length,1000,'El motor debe calcular las 1000 líneas importadas sin perder productos.');
const thousandLocalCalculation=calculateEstimate({mode:'compra_local',items:thousandLocalRows,margins});
assert.equal(thousandLocalCalculation.results.length,1000,'El motor debe calcular las 1000 líneas locales sin perder productos.');


}
assert.equal(parseImportNumber('1.234,56'),1234.56);
assert.equal(parseImportNumber('1,234.56'),1234.56);
const sku=createProductSku(['MPI-20261218-000001'],new Date('2026-12-18T12:00:00Z'),()=>0.2);
assert.match(sku,/^MPI-20261218-[A-Z0-9]{6}$/);
console.log('OK: regresión Premium preliquidación: importación, TLC, tarifa mixta, compra local, IVA, prorrateo, validaciones, Excel y SKU.');

{
 for(const input of ['52152,90','52.152,90','52152.90','52,152.90','$52.152,90','USD 52152,9']){
  assert.equal(parseTransferAmount(input),52152.90,input);
  assert.equal(formatMoney(parseTransferAmount(input)),'$52.152,90');
 }
 for(const [input,n] of [['23.567',23567],['23,567',23.567],['12.345,6789',12345.6789],['0.125',.125],['',0],[',5',.5],['1.000.000',1000000]]){
  assert.equal(parseTransferAmount(input),n,input);
  assert.equal(parseTransferAmount(formatMoney(n)),n,'La presentación debe ser reversible.');
 }
 for(const value of ['1e6','-1','41.52,99','1,2,3','12,12345','--','1 23','NaN','4,','3.4.5','$'])assert.ok(Number.isNaN(parseTransferAmount(value)),value);
}
{
 // Ejercitar los controles de la aplicación sin abrir expedientes reales ni escribir en la nube.
 const part=(start,end)=>{
  const i=app.indexOf(start),j=app.indexOf(end,i+1);
  assert(i>=0&&j>i,start);
  return app.slice(i,j);
 };
 const elements={};
 const $=id=>elements[id]??={value:'',textContent:'',dataset:{},disabled:false,
  addEventListener(name,fn){this[name]=fn;},removeAttribute(key){delete this[key];},
  setAttribute(key,val){this[key]=val;},select(){},focus(){},click(){return this.onclick();}};
 const payments=[],items=[],logs=[],pdf=[],records=[];
 let allow=true,fail=false;
 const table={
  insert(rec){records.push(rec);return this;},update(rec){records.push(rec);return this;},
  eq(){return this;},select(){return this;},async single(){return fail?{error:{message:'Sin conexión'}}:{data:{id:'test'}};}
 };
 const window={isSecureContext:true,showSaveFilePicker:async()=>({createWritable:async()=>({
  async write(blob){logs.push(blob);},async close(){logs.push('cerrado');}
 })})};
 window.top=window.self=window;
 const jsPDF=class{constructor(){return new Proxy({
  internal:{pageSize:{getWidth:()=>297,getHeight:()=>210},getNumberOfPages:()=>1},
  output:()=> 'pdf-local',save:name=>logs.push(name),splitTextToSize:text=>[text],text:line=>pdf.push(line)
 },{get:(t,k)=>t[k]??(()=>{})});}};
 const ctx={$,payments,items,parseTransferAmount,money:formatMoney,esc:String,structuredClone,window,
  localISODate:()=> '2026-01-01',mode:'importacion',modeDrafts:{},currentId:null,logistics:[],
  round4:v=>Math.round(v*10000)/10000,confirm:()=>allow,show:msg=>logs.push(msg),
  currentPayload:()=>({items,payments}),calculate:()=>items.length?calculateEstimate({mode:'importacion',items}):null,
  getBrandLogoPng:async()=>null,loadTool:async()=>({jsPDF}),
  db:{auth:{getUser:async()=>({data:{user:{id:'test'}}})},from:()=>table}};
 const handlers=part('function renderPayments()',"$('addSurcharge').onclick")
 +part('const paymentAmounts=','const productTemplateColumns=')
 +part('function hasExportableProducts','async function getBrandLogoPng')
 +part('function fileStatus(','function syncModeUI(')
 +part("$('saveFromPayments').onclick","$('history').onclick");
 runInNewContext(handlers,ctx);
 let printContent='',closed=false;
 window.open=(url,target)=>{
  assert.equal(url,'about:blank');
  assert.equal(target,'_blank');
  return {document:{open(){printContent='';},write(content){printContent+=content;},close(){closed=true;}}};
 };
 $('payCapital').value='41.15,9';
 $('addPayment').click();
 assert.equal(payments.length,0);
 assert.equal($('payCapital')['aria-invalid'],'true');
 $('payCapital').value='52152,90';$('payCapital').input();$('payCapital').blur();
 assert.equal($('payCapital').value,'52.152,90');
 $('payFee').value='125,55';$('payIsd').value='2.000,00';
 allow=false;
 await $('saveFromPayments').click();
 assert.equal(records.length,0);
 assert.equal(payments.length,0);
 allow=true;
 await $('saveFromPayments').click();
 assert.equal(records.length,1);
 assert.equal(records[0].totals.draft,true);
 assert.equal(records[0].payload.payments[0].capital,52152.9);
 assert.equal($('payCapitalTotal').textContent,'$52.152,90');
 assert.equal($('payFeesTotal').textContent,'$2.125,55');
 assert.equal($('payDebitTotal').textContent,'$54.278,45');
 const loader=ctx.loadTool;
 ctx.loadTool=async()=>{throw Error('La impresión no debe requerir jsPDF');};
 await $('printFromPayments').click();
 assert.equal(closed,true);
 assert.match(printContent,/REPORTE DE PAGOS INTERNACIONALES/);
 assert.ok(printContent.includes('Débito total: $54.278,45'));
 assert.ok(printContent.includes('window.print()'));
 assert.doesNotMatch(printContent,/RENTABILIDAD POR PRODUCTO/);
 ctx.loadTool=loader;
 await $('savePdfFromPayments').click();
 assert.deepEqual(logs.slice(-2),['pdf-local','cerrado']);
 assert.ok(pdf.some(x=>String(x).includes('Débito total: $54.278,45')));
 assert.equal(records.length,1,'Guardar un archivo o imprimir no debe modificar el historial.');
 const edit=()=>$('paymentRows').click({target:{dataset:{payedit:'0'}}});
 edit();
 assert.equal($('payCapital').value,'52.152,90');
 $('payCapital').value='15.000,90';
 $('addPayment').click();
 assert.equal(payments.length,1);
 assert.equal(payments[0].capital,15000.90);
 assert.equal(records[0].payload.payments[0].capital,52152.9);
 $('payCapital').value='37.152,00';$('addPayment').click();
 assert.equal($('payCapitalTotal').textContent,'$52.152,90');
 items.push({name:'Ejemplo',qty:1,unit:90,vat:0,duty:0});
 fail=true;
 await $('saveAndDownload').click();
 assert.ok(!logs.some(s=>s.endsWith('.pdf')));
 fail=false;
 await $('saveAndDownload').click();
 assert.equal(records.length,3);
 assert.equal(records[2].payload.payments.length,2);
 assert.equal(records[2].totals.draft,undefined);
 assert.match(logs.at(-1),/\.pdf$/);
 assert.ok(pdf.some(x=>String(x).includes('Capital transferido: $52.152,90')));
 await $('savePdfAs').click();
 assert.deepEqual(logs.slice(-2),['pdf-local','cerrado']);
 window.showSaveFilePicker=async()=>{throw {name:'AbortError'};};
 await $('savePdfAs').click();
 assert.match($('backupStatus').textContent,/cancelado/);
 assert.equal($('pdfReport').disabled,false);
 await $('downloadFromPayments').click();
 assert.equal(records.length,3);
 assert.equal(logs.filter(x=>x.endsWith('.pdf')).length,2);
 delete window.showSaveFilePicker;
 await $('savePdfFromPayments').click();
 assert.equal(logs.filter(x=>x.endsWith('.pdf')).length,3,'Sin selector se descarga una sola copia.');
 await $('printReport').click();
 assert.match(printContent,/RENTABILIDAD POR PRODUCTO/);
 assert.ok(printContent.includes('Débito total: $54.278,45'));
 assert.ok(printContent.includes('Ejemplo'));
 window.open=()=>null;
 await $('printFromPayments').click();
 assert.match($('fileNotice').textContent,/bloqueó la impresión/);
 assert.equal(records.length,3);
 console.log('OK: pagos y liquidación, Historial, guardar PDF, descargas e impresión por separado.');
}
