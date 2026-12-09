import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { calculateEstimate } from '../frontend/estimador/calculator.mjs';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' != '+expected);

const imp = calculateEstimate({
  mode:'importacion',
  items:[{name:'Lote importado',qty:2,unit:100,duty:5,preferential:0,certificate:true,vat:15,ice:10,other:0}],
  costs:{freight:40,insurance:10,freightVat:6,fodinfa:0.5,specialRate:2,local:20,localVat:3,otherLocal:0},
  vatCredit:true,saleVat:15,otherSaleTax:3,method:'margin',
  margins:{wholesale:20,occasional:25,retail:35}
});
assert.equal(imp.results[0].cif,250);
assert.equal(imp.results[0].duty,0);
assert.equal(imp.results[0].fod,1.25);
assert.equal(imp.results[0].special,5);
assert.equal(imp.results[0].impVat,39.1875);
assert.equal(imp.cash,334.4375);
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
const capped=calculateEstimate({mode:'compra_local',items:[{qty:1,unit:1,vat:0}],vatCredit:false,method:'margin',margins:{wholesale:100}});
assert.ok(Number.isFinite(capped.results[0].prices[0].net));
console.log('OK: importación, compra local, IVA separado, márgenes, recargos y validaciones.');

const html=await readFile(new URL('../frontend/estimador/index.html',import.meta.url),'utf8');
assert.match(html,/function show\(message\)/);
assert.match(html,/from '\.\/calculator\.mjs'/);
assert.match(html,/ICE total línea USD/);
assert.match(html,/Otros tributos total línea USD/);
assert.match(html,/Otros impuestos trasladados/);
const normalDuty=calculateEstimate({mode:'importacion',items:[{qty:1,unit:100,duty:10,preferential:0,certificate:false,vat:0}],costs:{fodinfa:0},vatCredit:false,margins:{wholesale:10}});
assert.equal(normalDuty.results[0].duty,10);
const nonRecoverable=calculateEstimate({mode:'compra_local',items:[{qty:1,unit:100,vat:15}],costs:{},vatCredit:false,margins:{wholesale:10}});
assert.equal(nonRecoverable.base,115);
console.log('OK: UI, etiquetas, importación normal/preferencial, IVA recuperable y no recuperable.');

const logisticsCase=calculateEstimate({mode:'importacion',items:[{name:'A',qty:1,unit:100,duty:0,preferential:0,certificate:false,vat:0,weight:10,volume:2}],logistics:[{name:'Flete local',amount:115,treatment:'incluye',rate:15,proration:'weight'}],costs:{fodinfa:0},vatCredit:false,margins:{wholesale:20}});
near(logisticsCase.results[0].localNet,100);
near(logisticsCase.results[0].localTax,15);\nnear(logisticsCase.taxes,15);
near(logisticsCase.results[0].cost,215);
assert.equal(logisticsCase.results[0].prices[0].profit,53.75);
