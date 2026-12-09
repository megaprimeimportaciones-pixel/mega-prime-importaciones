import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { calculateEstimate } from '../frontend/estimador/calculator.mjs';
import {evaluateChinaFtaRecord,normalizeTariffCode} from '../frontend/estimador/tariff-reference.mjs';
import {findResolution0112023,listResolution0112023} from '../frontend/estimador/legal-amendments.mjs';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' != '+expected);

const imp = calculateEstimate({
  mode:'importacion',originCountry:'China',operationDate:'2026-12-08',
  items:[{name:'Lote importado',qty:2,unit:100,duty:5,preferential:0,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffOriginCountry:'China',tariffOperationDate:'2026-12-08',vat:15,ice:10,other:0}],
  costs:{freight:40,insurance:10,freightVat:6,fodinfa:0.5,specialRate:2,local:20,localVat:3,otherLocal:0},
  vatCredit:true,specialInVatBase:true,saleVat:15,otherSaleTax:3,method:'margin',
  margins:{wholesale:20,occasional:25,retail:35}
});
assert.equal(imp.results[0].cif,250);
assert.equal(imp.results[0].duty,0);
assert.equal(imp.results[0].fod,1.25);
assert.equal(imp.results[0].special,5);
assert.equal(imp.results[0].importVatBase,266.25);
assert.equal(imp.results[0].impVat,39.9375);
assert.equal(imp.cash,335.1875);
assert.equal(imp.base,286.25);
assert.equal(imp.results[0].cost,143.125);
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
near(local.results[0].prices[0].net,14.95);

assert.throws(()=>calculateEstimate({mode:'importacion',items:[{qty:0,unit:10}]}),/cantidad/);
assert.throws(()=>calculateEstimate({mode:'otra',items:[{qty:1,unit:1}]}),/Modalidad/);
assert.throws(()=>calculateEstimate({mode:'compra_local',items:[{qty:1,unit:1,vat:0}],vatCredit:false,method:'margin',margins:{wholesale:100}}),/menor que 100/);
console.log('OK: importación, compra local, IVA separado, márgenes, recargos y validaciones.');

const html=await readFile(new URL('../frontend/estimador/index.html',import.meta.url),'utf8');
assert.match(html,/function show\(message\)/);
assert.match(html,/from '\.\/calculator\.mjs'/);
assert.match(html,/ICE total línea USD/);
assert.match(html,/Otros tributos total línea USD/);
assert.match(html,/Otros impuestos trasladados/);
assert.match(html,/vat:15/);
const moduleStart=html.indexOf('<script type="module">')+'<script type="module">'.length;
const moduleEnd=html.indexOf('</script>',moduleStart);
const moduleSource=html.slice(moduleStart,moduleEnd);
assert.ok(moduleSource.includes("import {calculateEstimate}"));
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
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { calculateEstimate } from '../frontend/estimador/calculator.mjs';
import {evaluateChinaFtaRecord,normalizeTariffCode} from '../frontend/estimador/tariff-reference.mjs';
import {findResolution0112023,listResolution0112023} from '../frontend/estimador/legal-amendments.mjs';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' != '+expected);

const imp = calculateEstimate({
  mode:'importacion',originCountry:'China',operationDate:'2026-12-08',
  items:[{name:'Lote importado',qty:2,unit:100,duty:5,preferential:0,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffOriginCountry:'China',tariffOperationDate:'2026-12-08',vat:15,ice:10,other:0}],
  costs:{freight:40,insurance:10,freightVat:6,fodinfa:0.5,specialRate:2,local:20,localVat:3,otherLocal:0},
  vatCredit:true,specialInVatBase:true,saleVat:15,otherSaleTax:3,method:'margin',
  margins:{wholesale:20,occasional:25,retail:35}
});
assert.equal(imp.results[0].cif,250);
assert.equal(imp.results[0].duty,0);
assert.equal(imp.results[0].fod,1.25);
assert.equal(imp.results[0].special,5);
assert.equal(imp.results[0].importVatBase,266.25);
assert.equal(imp.results[0].impVat,39.9375);
assert.equal(imp.cash,335.1875);
assert.equal(imp.base,286.25);
assert.equal(imp.results[0].cost,143.125);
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
near(local.results[0].prices[0].net,14.95);

assert.throws(()=>calculateEstimate({mode:'importacion',items:[{qty:0,unit:10}]}),/cantidad/);
assert.throws(()=>calculateEstimate({mode:'otra',items:[{qty:1,unit:1}]}),/Modalidad/);
assert.throws(()=>calculateEstimate({mode:'compra_local',items:[{qty:1,unit:1,vat:0}],vatCredit:false,method:'margin',margins:{wholesale:100}}),/menor que 100/);
console.log('OK: importación, compra local, IVA separado, márgenes, recargos y validaciones.');

const html=await readFile(new URL('../frontend/estimador/index.html',import.meta.url),'utf8');
assert.match(html,/function show\(message\)/);
assert.match(html,/from '\.\/calculator\.mjs'/);
assert.match(html,/ICE total línea USD/);
assert.match(html,/Otros tributos total línea USD/);
assert.match(html,/Otros impuestos trasladados/);
assert.match(html,/vat:15/);
const moduleSource=html.match(/<script type="module">([\\s\\S]*?)<\\/script>/)?.[1]||'';
assert.ok(moduleSource.length>0,'El módulo principal debe estar presente.');
assert.doesNotMatch(moduleSource,/\\\\nimport/,'Los imports del módulo no deben contener secuencias \\n literales.');
assert.match(html,/id="saleVat"[^>]*value="15"/);
assert.match(html,/numberOr\(get\(r,'iva_pct','iva'\),15\)/);
assert.match(html,/id=\"specialInVatBase\"/);
assert.match(html,/Corrige los datos para mostrar resultados/);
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
const zeroWeightNoExpense=calculateEstimate({mode:'importacion',items:[{qty:1,unit:10,weight:0,vat:0}],logistics:[{amount:0,treatment:'sin',rate:15,proration:'weight'}],costs:{fodinfa:0}});
near(zeroWeightNoExpense.results[0].cost,10);
console.log('OK: seis criterios de prorrateo conservan el total y los gastos en cero no bloquean el cálculo.');


assert.equal(normalizeTariffCode('3925.90 00-00'),'3925900000');
const pendingRecord={tariff_code:'3925900000',base_rate:20,base_rate_raw:'20',category_code:'A20',annual_rates:Array.from({length:20},(_,i)=>19-i),annual_schedule_raw:Array.from({length:20},(_,i)=>String(19-i)),effective_from:'2024-05-01',effective_to:'2044-04-30',validation_status:'pending_official_validation'};
const pendingFta=evaluateChinaFtaRecord(pendingRecord,{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(pendingFta.scheduleYear,3);
assert.equal(pendingFta.rate,17);
assert.equal(pendingFta.official,false);
assert.equal(pendingFta.eligibleForPreference,false);
const verifiedFta=evaluateChinaFtaRecord({...pendingRecord,validation_status:'verified'},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(verifiedFta.eligibleForPreference,true);
const noCertificate=evaluateChinaFtaRecord({...pendingRecord,validation_status:'verified'},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:false,originRequirementsConfirmed:true});
assert.equal(noCertificate.eligibleForPreference,false);
const excluded=evaluateChinaFtaRecord({...pendingRecord,category_code:'E',annual_schedule_raw:['E',...pendingRecord.annual_schedule_raw.slice(1)]},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(excluded.rate,null);
const mixed=evaluateChinaFtaRecord({...pendingRecord,annual_schedule_raw:[...pendingRecord.annual_schedule_raw.slice(0,2),'1/2',...pendingRecord.annual_schedule_raw.slice(3)]},{originCountry:'China',operationDate:'2026-12-08',certificatePresent:true,originRequirementsConfirmed:true});
assert.equal(mixed.rate,null);
const otherOrigin=evaluateChinaFtaRecord(pendingRecord,{originCountry:'Colombia',operationDate:'2026-12-08'});
assert.equal(otherOrigin.found,false);
const pendingCalc=calculateEstimate({mode:'importacion',items:[{qty:1,unit:100,duty:20,preferential:0,certificate:true,originRequirementsConfirmed:true,preferenceVerified:false,tariffReferenceStatus:'pending_official_validation',vat:0}],costs:{fodinfa:0},vatCredit:false});
assert.equal(pendingCalc.results[0].duty,20);
assert.equal(pendingCalc.results[0].usedPreferential,false);
const verifiedCalc=calculateEstimate({mode:'importacion',originCountry:'China',operationDate:'2026-12-08',items:[{qty:1,unit:100,duty:20,preferential:5,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffOriginCountry:'China',tariffOperationDate:'2026-12-08',vat:0}],costs:{fodinfa:0},vatCredit:false});
assert.equal(verifiedCalc.results[0].duty,5);
assert.equal(verifiedCalc.results[0].usedPreferential,true);
console.log('OK: consulta TLC por origen/fecha, cronograma, categoría E, tasas mixtas y bloqueo de preferencias no verificadas.');

const changedOriginCalc=calculateEstimate({mode:'importacion',originCountry:'Colombia',operationDate:'2026-12-08',items:[{qty:1,unit:100,duty:20,preferential:5,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffOriginCountry:'China',tariffOperationDate:'2026-12-08',vat:0}],costs:{fodinfa:0},vatCredit:false});
assert.equal(changedOriginCalc.results[0].duty,20);
assert.equal(changedOriginCalc.results[0].usedPreferential,false);
const changedDateCalc=calculateEstimate({mode:'importacion',originCountry:'China',operationDate:'2027-01-01',items:[{qty:1,unit:100,duty:20,preferential:5,certificate:true,originRequirementsConfirmed:true,preferenceVerified:true,tariffReferenceStatus:'verified',tariffOriginCountry:'China',tariffOperationDate:'2026-12-08',vat:0}],costs:{fodinfa:0},vatCredit:false});
assert.equal(changedDateCalc.results[0].duty,20);
assert.equal(changedDateCalc.results[0].usedPreferential,false);
console.log('OK: la preferencia queda invalidada al cambiar país de origen o fecha de operación.');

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
