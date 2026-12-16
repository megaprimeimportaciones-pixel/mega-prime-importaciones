import {evaluateChinaFtaRecord,normalizeTariffCode,} from './tariff-reference.mjs';

function countryKey(value){
 const raw=String(value||'').trim();
 const key=raw.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
 const known={'CHINA':'CN','CHINA (REPUBLICA POPULAR)':'CN','CHINA (REPÚBLICA POPULAR)':'CN','COLOMBIA':'CO','PERU':'PE','PERÚ':'PE','MEXICO':'MX','MÉXICO':'MX','CHILE':'CL','ESTADOS UNIDOS':'US','USA':'US','UNION EUROPEA':'EU','UNIÓN EUROPEA':'EU'};
 return known[key]||(/^[A-Z]{2,3}$/.test(key)?key:key);
}
function numericRaw(value){
 const raw=String(value??'').trim().replace(',','.');
 return /^\d+(?:\.\d+)?$/.test(raw)?Number(raw):null;
}
function dateValid(value){return /^\d{4}-\d{2}-\d{2}$/.test(String(value||''))&&!Number.isNaN(Date.parse(value+'T00:00:00Z'));}
function annualResult(record,version,agreement,{originCountry,operationDate,certificatePresent,originRequirementsConfirmed}){
 const from=String(record.effective_from||version.effective_from||''),to=String(record.effective_to||version.effective_to||'');
 if(!dateValid(operationDate))return {found:true,official:version.source_verified===true,eligibleForPreference:false,rate:null,baseRate:numericRaw(record.base_rate_raw),baseRateRaw:record.base_rate_raw,category:record.category_code,agreementCode:agreement.agreement_code,agreementTitle:agreement.title,versionNo:version.version_no,versionId:version.id,sourceStatus:version.status,warning:'Se recuperó el arancel base del registro TLC. Indica una fecha de operación válida para consultar la tasa preferencial anual.'};
 if(!dateValid(from)||!dateValid(to)||operationDate<from||operationDate>to)return {found:true,official:true,eligibleForPreference:false,rate:null,baseRate:numericRaw(record.base_rate_raw),category:record.category_code,effectiveFrom:from,effectiveTo:to,agreementTitle:agreement.title,versionNo:version.version_no,warning:'La fecha de operación está fuera de la vigencia de esta versión del acuerdo.'};
 const start=new Date(from+'T00:00:00Z'),date=new Date(operationDate+'T00:00:00Z');
 // El año 1 es el año calendario de entrada en vigor; desde el año 2 cada etapa inicia el 1 de enero.
 const year=Math.max(1,Math.min(20,date.getUTCFullYear()-start.getUTCFullYear()+1));
 const raw=record.annual_schedule_raw?.[year-1]??null;
 const baseRaw=String(record.base_rate_raw??'').trim(),base=numericRaw(baseRaw);
 const category=String(record.category_code||'');
 let rate=raw===null?null:numericRaw(raw);
 if(category.toUpperCase()==='P'&&base!==null)rate=base*0.5;
 let warning=null;
 if(category.toUpperCase()==='E'||String(raw||'').toUpperCase()==='E')warning='Categoría excluida del cronograma preferencial.';
 else if(rate===null)warning='La tasa del año es mixta, específica o no numérica. Requiere revisión manual.';
 else if(version.status!=='published'||version.source_verified!==true)warning='La tasa se muestra únicamente como referencia de un borrador. No se aplica al cálculo hasta que el propietario publique la versión oficial.';
 else if(!certificatePresent||!originRequirementsConfirmed)warning='Para aplicar la preferencia deben verificarse el certificado, las reglas de origen y el transporte directo.';
 const eligibleForPreference=version.source_verified===true&&rate!==null&&base!==null&&rate<base&&certificatePresent===true&&originRequirementsConfirmed===true;
 return {found:true,official:version.source_verified===true,eligibleForPreference,rate,baseRate:base,baseRateRaw:record.base_rate_raw,category,scheduleYear:year,rawRate:raw,effectiveFrom:from,effectiveTo:to,sourceStatus:version.status,agreementCode:agreement.agreement_code,agreementTitle:agreement.title,versionNo:version.version_no,versionId:version.id,warning:warning||'Versión publicada y verificada. Conserva la documentación de origen para sustentar la preferencia.'};
}
function fixedResult(record,version,agreement,{operationDate,certificatePresent,originRequirementsConfirmed}){
 const from=version.effective_from,to=version.effective_to,base=numericRaw(record.base_rate_raw),rate=Number(record.fixed_preferential_rate);
 const inDate=dateValid(operationDate)&&operationDate>=from&&operationDate<=to;
 const category=String(record.category_code||'');
 const eligibleForPreference=version.source_verified===true&&inDate&&category.toUpperCase()!=='E'&&Number.isFinite(rate)&&base!==null&&rate<base&&certificatePresent===true&&originRequirementsConfirmed===true;
 return {found:true,official:version.source_verified===true,eligibleForPreference,rate:Number.isFinite(rate)?rate:null,baseRate:base,baseRateRaw:record.base_rate_raw,category,effectiveFrom:from,effectiveTo:to,sourceStatus:version.status,agreementCode:agreement.agreement_code,agreementTitle:agreement.title,versionNo:version.version_no,versionId:version.id,warning:!inDate?'La fecha está fuera de la vigencia del acuerdo.':category.toUpperCase()==='E'?'Categoría excluida del beneficio.':!certificatePresent||!originRequirementsConfirmed?'Verifica el certificado, las reglas de origen y el transporte directo.':'Preferencia fija publicada y verificada.'};
}

export async function lookupTradeAgreement(db,{tariffCode,originCountry,operationDate,certificatePresent=false,originRequirementsConfirmed=false}={}){
 const code=normalizeTariffCode(tariffCode),country=countryKey(originCountry);
 if(!/^\d{10}$/.test(code))return {found:false,official:false,eligibleForPreference:false,rate:null,warning:'Ingresa una subpartida nacional de 10 dígitos.'};
 const {data:agreements,error:agreementError}=await db.from('trade_agreements').select('id,agreement_code,title,origin_country,origin_country_name,destination_country,calculation_method,active_version_id').eq('destination_country','EC');
 if(agreementError)throw new Error('No se pudo consultar el registro de acuerdos comerciales: '+agreementError.message);
 const matchedAgreement=(agreements||[]).find(a=>String(a.origin_country||'').toUpperCase()===country||countryKey(a.origin_country_name)===country);
 const agreement=matchedAgreement||(agreements||[]).find(a=>String(a.agreement_code||'').toUpperCase()==='EC-CHINA');
 if(!agreement)return {found:false,official:false,eligibleForPreference:false,rate:null,warning:'No existe una referencia arancelaria registrada. Confirma la tasa nacional vigente en SENAE.'};
 let version=null,versionError=null;
 if(agreement.active_version_id){const result=await db.from('trade_agreement_versions').select('id,version_no,status,source_verified,effective_from,effective_to,calculation_method').eq('id',agreement.active_version_id).eq('status','published').maybeSingle();version=result.data;versionError=result.error;}
 else{const result=await db.from('trade_agreement_versions').select('id,version_no,status,source_verified,effective_from,effective_to,calculation_method,total_rows,valid_rows,invalid_rows,source_storage_path,source_file,source_sha256').eq('agreement_id',agreement.id).eq('status','draft').eq('total_rows',8260).eq('valid_rows',8260).eq('invalid_rows',0).order('version_no',{ascending:false}).limit(1).maybeSingle();version=result.data;versionError=result.error;}
 if(versionError)throw new Error('No se pudo leer la versión del acuerdo: '+versionError.message);
 if(!version)return {found:false,official:false,eligibleForPreference:false,rate:null,warning:'El acuerdo no tiene un borrador ni una versión oficial para consultar.'};
 const {data:record,error:rateError}=await db.from('trade_agreement_rates').select('tariff_code,description,category_code,base_rate_raw,annual_schedule_raw,fixed_preferential_rate').eq('version_id',version.id).eq('tariff_code',code).maybeSingle();
 if(rateError)throw new Error('No se pudo consultar la subpartida en el acuerdo: '+rateError.message);
 if(!record)return {found:false,official:true,eligibleForPreference:false,rate:null,agreementCode:agreement.agreement_code,agreementTitle:agreement.title,versionNo:version.version_no,warning:'La subpartida no aparece en la versión publicada de este acuerdo.'};
 if(!matchedAgreement){const base=numericRaw(record.base_rate_raw);return {found:true,official:false,eligibleForPreference:false,rate:null,baseRate:base,baseRateRaw:record.base_rate_raw,category:record.category_code,agreementCode:agreement.agreement_code,agreementTitle:agreement.title,versionNo:version.version_no,versionId:version.id,sourceStatus:version.status,warning:'Se muestra únicamente la tasa base del cronograma Ecuador–China como referencia general. No es una consulta en tiempo real de SENAE ni una preferencia para este origen; confirma el arancel nacional vigente.'};}
 const args={originCountry,operationDate,certificatePresent,originRequirementsConfirmed};
 return version.calculation_method==='fixed_rate'?fixedResult(record,version,agreement,args):annualResult(record,version,agreement,args);
}
export {normalizeTariffCode,annualResult as evaluateAnnualAgreementRecord};
