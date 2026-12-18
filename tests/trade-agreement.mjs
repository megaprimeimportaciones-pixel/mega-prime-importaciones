import assert from 'node:assert/strict';
import {lookupTradeAgreementBatch} from '../frontend/preliquidacion-site/trade-agreement-reference.mjs';

const agreement={id:'agreement-1',agreement_code:'EC-CHINA',title:'Tratado de Libre Comercio Ecuador–China',origin_country:'CN',origin_country_name:'China',destination_country:'EC',calculation_method:'annual_schedule',active_version_id:'version-1'};
const version={id:'version-1',version_no:1,status:'published',source_verified:true,effective_from:'2024-05-01',effective_to:'2044-04-30',calculation_method:'annual_schedule'};
function mockDb(rates){
 const calls=[];
 const db={from(table){
  calls.push({table,filters:[]});
  const call=calls[calls.length-1];
  const q={
   select(){return this;},
   eq(key,value){call.filters.push([key,value]);return this;},
   in(key,value){call.filters.push([key,value]);return this;},
   maybeSingle:async()=>({data:version,error:null}),
   then(resolve,reject){
    let data=[];
    if(table==='trade_agreements')data=[agreement];
    if(table==='trade_agreement_rates')data=rates;
    resolve({data,error:null});
   }
  };
  return q;
 }};
 return {db,calls};
}
const zeroRow={tariff_code:'3920610000',description:'Policarbonatos',category_code:'A0',base_rate_raw:'0',annual_schedule_raw:Array(20).fill('0'),fixed_preferential_rate:null};
const reducedRow={tariff_code:'3920620000',description:'PET',category_code:'A20',base_rate_raw:'20',annual_schedule_raw:['20','19','18',...Array(17).fill('18')],fixed_preferential_rate:null};
{
 const {db,calls}=mockDb([zeroRow,reducedRow]);
 const results=await lookupTradeAgreementBatch(db,{originCountry:'China (República Popular)',operationDate:'2026-12-18',entries:[
  {tariffCode:'3920610000',certificatePresent:false,originRequirementsConfirmed:false},
  {tariffCode:'3920620000',certificatePresent:true,originRequirementsConfirmed:true}
 ]});
 const zero=results.get(0),reduced=results.get(1);
 assert.equal(zero.found,true);
 assert.equal(zero.baseRate,0);
 assert.equal(zero.rate,0);
 assert.equal(zero.eligibleForPreference,false);
 assert.equal(reduced.found,true);
 assert.equal(reduced.baseRate,20);
 assert.equal(reduced.rate,18);
 assert.equal(reduced.eligibleForPreference,true);
 assert.equal(calls.filter(x=>x.table==='trade_agreement_rates').length,1,'La consulta de tarifas debe agruparse en una sola solicitud.');
}
{
 const {db,calls}=mockDb([zeroRow]);
 const results=await lookupTradeAgreementBatch(db,{originCountry:'',operationDate:'2026-12-18',entries:[{tariffCode:'3920610000'}]});
 assert.equal(results.get(0).found,false);
 assert.match(results.get(0).warning,/país de origen/i);
 assert.equal(calls.length,0,'No debe consultar tarifas sin país de origen.');
}
{
 const {db,calls}=mockDb([zeroRow]);
 const entries=Array.from({length:450},(_,index)=>({tariffCode:String(1000000000+index)}));
 const results=await lookupTradeAgreementBatch(db,{originCountry:'China',operationDate:'2026-12-18',entries});
 assert.equal(results.size,450,'La consulta debe devolver estado para los 450 códigos.');
 const rateCalls=calls.filter(x=>x.table==='trade_agreement_rates');
 assert.equal(rateCalls.length,3,'450 subpartidas deben dividirse en tres solicitudes para evitar URL demasiado largas.');
 assert.deepEqual(rateCalls.map(call=>call.filters.find(([key])=>key==='tariff_code')?.[1].length),[200,200,50]);
}
{
 const {db,calls}=mockDb([zeroRow]);
 const entries=Array.from({length:1000},(_,index)=>({tariffCode:String(1000000000+index)}));
 const results=await lookupTradeAgreementBatch(db,{originCountry:'China',operationDate:'2026-12-18',entries});
 assert.equal(results.size,1000,'La consulta debe devolver estado para 1000 productos.');
 const rateCalls=calls.filter(x=>x.table==='trade_agreement_rates');
 assert.equal(rateCalls.length,5,'1000 subpartidas deben procesarse en cinco lotes para proteger el límite de URL y Supabase.');
 assert.deepEqual(rateCalls.map(call=>call.filters.find(([key])=>key==='tariff_code')?.[1].length),[200,200,200,200,200]);
}
console.log('Pruebas TLC agrupado: país de origen, tarifa cero, preferencia anual y consulta única aprobadas.');
