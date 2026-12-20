import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';

const XLSX=createRequire(import.meta.url)('../frontend/vendor/xlsx.full.min.js');
const workbook=XLSX.utils.book_new();
const sheet=XLSX.utils.aoa_to_sheet([
 ['Productos'],
 ['Producto / descripción','Cantidad comercial','Precio neto unitario (USD)','IVA compra (%)','Tipo de adquisición','Código SKU'],
 ['Local',1,100,0.15,'Nacional','0012'],
 ['Exento',1,100,'0 %','','0013'],
 ['Otra tasa',1,100,'0,5 %','','0014'],
 ['Predeterminado',1,100,'  ','','0015']
],{origin:'B3'});
sheet.E5.z='0.00%';
XLSX.utils.book_append_sheet(workbook,sheet,'Compra local');
const source=XLSX.write(workbook,{type:'buffer',bookType:'xlsx'});
const testBook=XLSX.read(source,{type:'buffer',cellDates:false});

{
 const base=new URL('../frontend/preliquidacion-site/',import.meta.url);
 const importer=await import(new URL('product-importer.mjs',base));
 const {calculateEstimate}=await import(new URL('calculator.mjs',base));
 const {normalizeTariffCode,lookupTradeAgreementBatch}=await import(new URL('trade-agreement-reference.mjs',base));
 const {parseImportNumber,parseImportRate,mapProductRows,parseProductWorkbook}=importer;
 const parsed=parseProductWorkbook(XLSX,testBook,'compra_local',12);
 assert.equal(parsed.headerRow,3);
 assert.deepEqual(parsed.products.map(p=>p.vat),[15,0,0.5,12]);
 assert.ok(parsed.products.every(p=>p.acquisitionType==='Compra local'));
 assert.equal(parsed.products[0].sku,'0012');
 const result=calculateEstimate({mode:'compra_local',items:parsed.products.slice(0,1),vatCredit:false});
 assert.equal(result.vatPaid,15);
 assert.equal(result.cash,115);
 assert.equal(result.base,115);
 assert.throws(()=>parseProductWorkbook(XLSX,testBook,'importacion'),/compra local/i);
 const row={producto:'Cubierta',cantidad:2,fob_unitario_usd:'10,50',subpartida:'3920.61.00.00','Volumen total (m³)':'0,00125','Arancel general (%)':'5,5 %','Arancel preferencial (%)':'0,15%','IVA compra (%)':'15 %'};
 const [item]=mapProductRows([{},row]);
 assert.deepEqual([item.subpartida,item.volume,item.duty,item.preferential,item.vat],['3920610000',0.00125,5.5,0.15,15]);
 assert.equal(parseImportNumber('0.01234'),0.01234);
 assert.equal(parseImportNumber('1.000.000'),1000000);
 assert.equal(parseImportRate('0,15'),0.15);
 assert.throws(()=>mapProductRows([{...row,'IVA compra (%)':'125%'}]),/entre 0 y 100/);
 assert.throws(()=>mapProductRows([{...row,tipo_adquisicion:'Nacional'}]),/modalidad/);
 assert.throws(()=>mapProductRows([{...row,subpartida:'000A1234567'}]),/6 dígitos/);

 // Ejecutar el controlador de edición manual de la calculadora publicada.
 const html=await readFile(new URL('index.html',base),'utf8');
 const input=html.split('\n').find(x=>x.startsWith("$('products').addEventListener('input'"));
 let edit;
 const itemState={duty:10,preferenceVerified:true};
 const fake={addEventListener(event,fn){if(event==='input')edit=fn;}};
 const env={$:()=>fake,items:[itemState],normalizeTariffCode,tariffLookupTimer:null,tariffLookupGeneration:0,clearTimeout(){},setTimeout(){}};
 for(const match of html.matchAll(/import \{([^}]+)\} from '\.\/product-importer\.mjs(?:\?[^']*)?';/g)){
  for(const name of match[1].split(','))env[name.trim()]=importer[name.trim()];
 }
 runInNewContext(input,env);
 const target={dataset:{i:'0',k:'subpartida'},value:'A3920.61.00.00X9',removeAttribute(){},setAttribute(){throw new Error('Entrada válida rechazada');}};
 edit({target});
 assert.equal(itemState.subpartida,'3920610000');
 assert.equal(itemState.duty,null);
 assert.equal(itemState.preferenceVerified,false);
 for(const [key,value,expected] of [['qty','2,50',2.5],['unit','10,50',10.5],['vat','15%',15],['duty','0',0],['duty','',null]]){
  target.dataset.k=key;target.value=value;
  edit({target});assert.equal(itemState[key],expected);
  if(key==='duty')assert.equal(itemState.dutyManual,value!=='');
 }
 assert.equal(itemState.dutyManual,false);
 assert.equal((html.match(/db\.rpc\('staff_role'\)/g)||[]).length,1);
 assert.doesNotMatch(html,/<script[^>]*src="[^"]*(xlsx|jspdf|exceljs|umd\/supabase\.js)/);
 // Control de consultas sin conexión al proyecto ni a datos de clientes.
 const calls=[];
 const db={from(table){
  calls.push(table);
  const data=table==='trade_agreements'?[{origin_country:'CN',active_version_id:'a'}]:[];
  return {select(){return this;},eq(){return this;},in(k,values){assert.ok(values.length<=200);return this;},
   async maybeSingle(){return {data:{id:'a',status:'published',source_verified:true}};},then(push){push({data});}};
 }};
 const entries=Array.from({length:1000},(_,i)=>({tariffCode:String(1000000000+(i%450))}));
 const batch=await lookupTradeAgreementBatch(db,{originCountry:'China',entries});
 assert.equal(batch.size,1000);
 assert.equal(calls.filter(x=>x==='trade_agreement_rates').length,3);
 assert.equal(calls.length,5);
 const unknown=await lookupTradeAgreementBatch(db,{originCountry:'No China',entries:entries.slice(0,1)});
 assert.equal(unknown.get(0).found,false);
 assert.equal(calls.length,6);
 console.log('OK · Excel real, compra 100 + IVA 15 = 115, importación, edición manual y 450 códigos distintos en 3 lotes.');
}
