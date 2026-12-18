import {normalizeTariffCode} from './tariff-reference.mjs';

function countryKey(value){
 const raw=String(value||'').trim();
 const key=raw.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[.,]/g,' ').replace(/\s+/g,' ').trim();
 const compact=key.replace(/[()]/g,' ').replace(/\s+/g,' ').trim();
 const known={
  'CHINA':'CN','CHINA (REPUBLICA POPULAR)':'CN','CHINA (PEOPLES REPUBLIC)':'CN','CN':'CN','PRC':'CN','P R CHINA':'CN','CHINA PRC':'CN','CHINA PEOPLE REPUBLIC':'CN',
  'PEOPLES REPUBLIC OF CHINA':'CN','PEOPLE S REPUBLIC OF CHINA':'CN','REPUBLICA POPULAR CHINA':'CN',
  'CHINA REPUBLICA POPULAR':'CN','CHINA REPUBLIC POPULAR':'CN','REPUBLICA POPULAR DE CHINA':'CN',
  'COLOMBIA':'CO','CO':'CO','PERU':'PE','PE':'PE','MEXICO':'MX','MX':'MX','CHILE':'CL','CL':'CL',
  'ESTADOS UNIDOS':'US','UNITED STATES':'US','USA':'US','US':'US','UNION EUROPEA':'EU','EU':'EU'
 };
 if(known[key])return known[key];
 if(known[compact])return known[compact];
 if(compact.includes('CHINA')||compact.includes('PEOPLES REPUBLIC'))return 'CN';
 return /^[A-Z]{2,3}$/.test(key)?key:key;
}
function numericRaw(value){
 const raw=String(value??'').trim().replace(',','.');
 return /^\d+(?:\.\d+)?$/.test(raw)?Number(raw):null;
}

export function parseTariffComponents(value){
 const raw=String(value??'').trim().replace(/\s+/g,' ');
 if(!raw||/^E$/i.test(raw))return {adValoremRate:null,specificAmount:null,specificUnit:null,raw};
 const simple=raw.replace(/%/g,'').replace(',','.');
 if(/^[-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?$/i.test(simple)){
  const n=Number(simple);
  if(n < -1e-10 || n > 100)return {adValoremRate:null,specificAmount:null,specificUnit:null,raw,unsupported:true};
  return {adValoremRate:Math.abs(n)<1e-10?0:n,specificAmount:0,specificUnit:null,raw};
 }
 const combined=raw.match(/^([-+]?\d+(?:[.,]\d+)?)\s*%?\s*\+\s*(?:(?:USD|US\$)\s*)?([-+]?\d+(?:[.,]\d+)?)\s*(.*)$/i);
 if(raw.includes('+')&&!combined)return {adValoremRate:null,specificAmount:null,specificUnit:null,raw,unsupported:true};
 const pure=combined||raw.match(/^(?:(?:USD|US\$)\s*)?([-+]?\d+(?:[.,]\d+)?)\s*(.*)$/i);
 if(!pure)return {adValoremRate:null,specificAmount:null,specificUnit:null,raw,unsupported:true};
 const ad=combined?Number(combined[1].replace(',','.')):0;
 const amount=Number((combined?combined[2]:pure[1]).replace(',','.'));
 if(!Number.isFinite(ad)||!Number.isFinite(amount)||ad < -1e-10||ad>100||amount < -1e-10)return {adValoremRate:null,specificAmount:null,specificUnit:null,raw,unsupported:true};
 const tail=String(combined?combined[3]:pure[2]).toLowerCase().replace(/\.$/,'').trim();
 const unitCompact=tail.replace(/[^a-z]/g,'');
 let unit=null;
 if(unitCompact.includes('kg')||unitCompact.includes('kilo'))unit='kg';
 else if(unitCompact.includes('gal'))unit='gal';
 else if(unitCompact.includes('litro')||unitCompact==='l')unit='liter';
 else if(unitCompact.includes('par'))unit='pair';
 else if(unitCompact==='cu'||unitCompact.includes('unidad'))unit='unit';
 if(!unit)return {adValoremRate:null,specificAmount:null,specificUnit:null,raw,unsupported:true};
 return {adValoremRate:Math.abs(ad)<1e-10?0:ad,specificAmount:Math.abs(amount)<1e-10?0:amount,specificUnit:unit,raw};
}
function dateValid(value){
 const s=String(value||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
 const d=new Date(s+'T00:00:00Z');
 return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===s;
}
function agreementYear(from,operationDate){
 const start=new Date(from+'T00:00:00Z'),date=new Date(operationDate+'T00:00:00Z');
 let elapsed=date.getUTCFullYear()-start.getUTCFullYear();
 if(date.getUTCMonth()<start.getUTCMonth()||(date.getUTCMonth()===start.getUTCMonth()&&date.getUTCDate()<start.getUTCDate()))elapsed--;
 return Math.max(1,Math.min(20,elapsed+1));
}
function annualResult(record,version,agreement,{originCountry,operationDate,certificatePresent,originRequirementsConfirmed}){
 const baseRaw=String(record.base_rate_raw??'').trim();
 const baseComponents=parseTariffComponents(baseRaw);
 const base=baseComponents.adValoremRate;
 const from=String(record.effective_from||version.effective_from||''),to=String(record.effective_to||version.effective_to||'');
 if(!dateValid(operationDate))return {found:true,official:version.source_verified===true,eligibleForPreference:false,rate:null,baseRate:base,baseRateRaw:record.base_rate_raw,baseComponents,preferentialComponents:null,category:record.category_code,agreementCode:agreement.agreement_code,agreementTitle:agreement.title,versionNo:version.version_no,versionId:version.id,sourceStatus:version.status,warning:'Se recuperó la tarifa normal base del TLC. Indica una fecha válida para consultar el cronograma preferencial.'};
 if(!dateValid(from)||!dateValid(to)||operationDate<from||operationDate>to)return {found:true,official:true,eligibleForPreference:false,rate:null,baseRate:base,baseRateRaw:record.base_rate_raw,baseComponents,preferentialComponents:null,category:record.category_code,effectiveFrom:from,effectiveTo:to,agreementTitle:agreement.title,versionNo:version.version_no,warning:'La fecha de operación está fuera de la vigencia de esta versión del acuerdo. Se conserva como referencia la tarifa normal base.'};
 const year=agreementYear(from,operationDate);
 const raw=record.annual_schedule_raw?.[year-1]??null;
 const preferentialComponents=parseTariffComponents(raw);
 const category=String(record.category_code||'');
 let rate=preferentialComponents.adValoremRate;
 if(category.toUpperCase()==='P'&&base!==null){
  rate=base*0.5;preferentialComponents.adValoremRate=rate;
  preferentialComponents.specificAmount=(baseComponents.specificAmount||0)*0.5;
  preferentialComponents.specificUnit=baseComponents.specificUnit;
 }
 let warning=null;
 if(category.toUpperCase()==='E'||String(raw??'').toUpperCase()==='E')warning='Categoría E: excluida del cronograma preferencial.';
 else if(rate===null||preferentialComponents.unsupported)warning='La tasa preferencial tiene una estructura no reconocida; no se aplicará automáticamente hasta validar sus componentes.';
 else if(version.status!=='published'||version.source_verified!==true)warning='La tasa se muestra únicamente como referencia de un borrador. No se aplica al cálculo hasta que el propietario publique la versión oficial.';
 else if(!certificatePresent||!originRequirementsConfirmed)warning='Para aplicar la preferencia deben verificarse el certificado, las reglas de origen y el transporte directo.';
 const sameSpecificUnit=(preferentialComponents.specificUnit||null)===(baseComponents.specificUnit||null);
 const specificReduced=Number(preferentialComponents.specificAmount||0)<=Number(baseComponents.specificAmount||0);
 const componentsReduced=rate!==null&&base!==null&&rate<=base&&specificReduced&&(rate<base||Number(preferentialComponents.specificAmount||0)<Number(baseComponents.specificAmount||0));
 const eligibleForPreference=version.source_verified===true&&category.toUpperCase()!=='E'&&String(raw??'').toUpperCase()!=='E'&&!preferentialComponents.unsupported&&sameSpecificUnit&&componentsReduced&&certificatePresent===true&&originRequirementsConfirmed===true;
 return {found:true,official:version.source_verified===true,eligibleForPreference,rate,baseRate:base,baseRateRaw:record.base_rate_raw,baseComponents,preferentialComponents,category,scheduleYear:year,rawRate:raw,effectiveFrom:from,effectiveTo:to,sourceStatus:version.status,agreementCode:agreement.agreement_code,agreementTitle:agreement.title,versionNo:version.version_no,versionId:version.id,warning:warning||'Versión publicada y verificada. Conserva la documentación de origen para sustentar la preferencia.'};
}
function fixedResult(record,version,agreement,{operationDate,certificatePresent,originRequirementsConfirmed}){
 const from=version.effective_from,to=version.effective_to,baseComponents=parseTariffComponents(record.base_rate_raw),preferentialComponents=parseTariffComponents(record.fixed_preferential_rate),base=baseComponents.adValoremRate,rate=preferentialComponents.adValoremRate;
 const inDate=dateValid(operationDate)&&operationDate>=from&&operationDate<=to;
 const category=String(record.category_code||'');
 const sameSpecificUnit=(preferentialComponents.specificUnit||null)===(baseComponents.specificUnit||null);const specificReduced=Number(preferentialComponents.specificAmount||0)<=Number(baseComponents.specificAmount||0);const eligibleForPreference=version.source_verified===true&&inDate&&category.toUpperCase()!=='E'&&!preferentialComponents.unsupported&&sameSpecificUnit&&rate!==null&&base!==null&&rate<=base&&specificReduced&&(rate<base||Number(preferentialComponents.specificAmount||0)<Number(baseComponents.specificAmount||0))&&certificatePresent===true&&originRequirementsConfirmed===true;
 return {found:true,official:version.source_verified===true,eligibleForPreference,rate:Number.isFinite(rate)?rate:null,baseRate:base,baseRateRaw:record.base_rate_raw,baseComponents,preferentialComponents,category,effectiveFrom:from,effectiveTo:to,sourceStatus:version.status,agreementCode:agreement.agreement_code,agreementTitle:agreement.title,versionNo:version.version_no,versionId:version.id,warning:!inDate?'La fecha está fuera de la vigencia del acuerdo.':category.toUpperCase()==='E'?'Categoría excluida del beneficio.':!certificatePresent||!originRequirementsConfirmed?'Verifica el certificado, las reglas de origen y el transporte directo.':'Preferencia fija publicada y verificada.'};
}

export async function lookupTradeAgreementBatch(db,{entries=[],originCountry,operationDate}={}){
 const normalized=(entries||[]).map((entry,index)=>({...entry,index,code:normalizeTariffCode(entry.tariffCode)})).filter(entry=>/^\d{10}$/.test(entry.code));
 const results=new Map();
 if(!normalized.length)return results;
 const country=countryKey(originCountry);
 const missing=message=>{for(const entry of normalized)results.set(entry.index,{found:false,official:false,eligibleForPreference:false,rate:null,warning:message});return results;};
 if(!country)return missing('Indica el país de origen/procedencia para consultar el acuerdo comercial.');
 const {data:agreements,error:agreementError}=await db.from('trade_agreements').select('id,agreement_code,title,origin_country,origin_country_name,destination_country,calculation_method,active_version_id').eq('destination_country','EC');
 if(agreementError)throw new Error('No se pudo consultar el registro de acuerdos comerciales: '+agreementError.message);
 const agreement=(agreements||[]).find(a=>String(a.origin_country||'').toUpperCase()===country||countryKey(a.origin_country_name)===country);
 if(!agreement)return missing('No existe un acuerdo comercial registrado para el país de origen indicado. No se aplicará preferencia.');
 if(!agreement.active_version_id)return missing('El acuerdo comercial no tiene una versión activa publicada.');
 const {data:version,error:versionError}=await db.from('trade_agreement_versions').select('id,version_no,status,source_verified,effective_from,effective_to,calculation_method').eq('id',agreement.active_version_id).eq('status','published').maybeSingle();
 if(versionError)throw new Error('No se pudo leer la versión publicada: '+versionError.message);
 if(!version||version.source_verified!==true)return missing('El acuerdo no tiene una versión oficial publicada y verificada.');
 const codes=[...new Set(normalized.map(entry=>entry.code))];
 const records=[];
 for(let offset=0;offset<codes.length;offset+=200){
  const batch=codes.slice(offset,offset+200);
  const {data,error:rateError}=await db.from('trade_agreement_rates').select('tariff_code,description,category_code,base_rate_raw,annual_schedule_raw,fixed_preferential_rate').eq('version_id',version.id).in('tariff_code',batch);
  if(rateError)throw new Error('No se pudieron consultar las subpartidas del acuerdo: '+rateError.message);
  records.push(...(data||[]));
 }
 const byCode=new Map(records.map(record=>[record.tariff_code,record]));
 for(const entry of normalized){
  const record=byCode.get(entry.code);
  if(!record){results.set(entry.index,{found:false,official:true,eligibleForPreference:false,rate:null,agreementCode:agreement.agreement_code,agreementTitle:agreement.title,versionNo:version.version_no,warning:'La subpartida '+entry.code+' no aparece en la versión publicada de este acuerdo.'});continue;}
  const args={originCountry,operationDate,certificatePresent:entry.certificatePresent===true,originRequirementsConfirmed:entry.originRequirementsConfirmed===true};
  results.set(entry.index,version.calculation_method==='fixed_rate'?fixedResult(record,version,agreement,args):annualResult(record,version,agreement,args));
 }
 return results;
}

export async function lookupTradeAgreement(db,{tariffCode,originCountry,operationDate,certificatePresent=false,originRequirementsConfirmed=false}={}){
 const code=normalizeTariffCode(tariffCode),country=countryKey(originCountry);
 if(!/^\d{10}$/.test(code))return {found:false,official:false,eligibleForPreference:false,rate:null,warning:'Ingresa una subpartida nacional de 10 dígitos.'};
 const {data:agreements,error:agreementError}=await db.from('trade_agreements').select('id,agreement_code,title,origin_country,origin_country_name,destination_country,calculation_method,active_version_id').eq('destination_country','EC');
 if(agreementError)throw new Error('No se pudo consultar el registro de acuerdos comerciales: '+agreementError.message);
 const agreement=(agreements||[]).find(a=>String(a.origin_country||'').toUpperCase()===country||countryKey(a.origin_country_name)===country);
 if(!agreement)return {found:false,official:false,eligibleForPreference:false,rate:null,warning:'No existe una versión TLC publicada para el país de origen indicado. No se aplica preferencia.'};
 if(!agreement.active_version_id)return {found:false,official:false,eligibleForPreference:false,rate:null,warning:'El acuerdo no tiene una versión activa publicada.'};
 const {data:version,error:versionError}=await db.from('trade_agreement_versions').select('id,version_no,status,source_verified,effective_from,effective_to,calculation_method').eq('id',agreement.active_version_id).eq('status','published').maybeSingle();
 if(versionError)throw new Error('No se pudo leer la versión publicada: '+versionError.message);
 if(!version||version.source_verified!==true)return {found:false,official:false,eligibleForPreference:false,rate:null,warning:'El acuerdo no tiene una versión oficial publicada y verificada.'};
 const {data:record,error:rateError}=await db.from('trade_agreement_rates').select('tariff_code,description,category_code,base_rate_raw,annual_schedule_raw,fixed_preferential_rate').eq('version_id',version.id).eq('tariff_code',code).maybeSingle();
 if(rateError)throw new Error('No se pudo consultar la subpartida en el acuerdo: '+rateError.message);
 if(!record)return {found:false,official:true,eligibleForPreference:false,rate:null,agreementCode:agreement.agreement_code,agreementTitle:agreement.title,versionNo:version.version_no,warning:'La subpartida no aparece en la versión publicada de este acuerdo.'};
 const args={originCountry,operationDate,certificatePresent,originRequirementsConfirmed};
 return version.calculation_method==='fixed_rate'?fixedResult(record,version,agreement,args):annualResult(record,version,agreement,args);
}
export {normalizeTariffCode,annualResult as evaluateAnnualAgreementRecord};
