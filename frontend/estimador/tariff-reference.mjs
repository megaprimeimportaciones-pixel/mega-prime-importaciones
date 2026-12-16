export function normalizeTariffCode(value){
  return String(value ?? '').replace(/\D/g,'');
}

function validDate(value){
  if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(String(value||''))) throw new Error('La fecha de operación debe tener formato AAAA-MM-DD.');
  const d=new Date(value+'T00:00:00Z');
  if(Number.isNaN(d.valueOf())||d.toISOString().slice(0,10)!==value) throw new Error('La fecha de operación no es válida.');
  return d;
}
function agreementYear(start,date){
  let elapsed=date.getUTCFullYear()-start.getUTCFullYear();
  if(date.getUTCMonth()<start.getUTCMonth()||(date.getUTCMonth()===start.getUTCMonth()&&date.getUTCDate()<start.getUTCDate()))elapsed--;
  return Math.max(1,Math.min(20,elapsed+1));
}

export function evaluateChinaFtaRecord(record,{originCountry,operationDate,certificatePresent=false,originRequirementsConfirmed=false}={}){
  const origin=String(originCountry||'').trim().toUpperCase();
  if(!['CN','CHINA','CHINA (REPÚBLICA POPULAR)'].includes(origin)){
    return {found:false,eligibleForPreference:false,official:false,rate:null,warning:'El cronograma Ecuador–China solo corresponde a mercancías originarias de China.'};
  }
  if(!record) return {found:false,eligibleForPreference:false,official:false,rate:null,warning:'No existe una referencia Ecuador–China para esta subpartida.'};
  const date=validDate(operationDate);
  const from=String(record.effective_from||''),to=String(record.effective_to||'');
  if(!from||!to||operationDate<from||operationDate>to){
    return {found:true,eligibleForPreference:false,official:record.validation_status==='verified',rate:null,baseRate:record.base_rate,category:record.category_code,warning:'La fecha está fuera de la vigencia del cronograma registrado.'};
  }
  const start=validDate(from);
  const year=agreementYear(start,date);
  const idx=year-1;
  const raw=record.annual_schedule_raw?.[idx]??null;
  const numeric=record.annual_rates?.[idx];
  const official=record.validation_status==='verified';
  const category=String(record.category_code||'');
  const baseRaw=String(record.base_rate_raw??'').trim();
  const baseIsSimple=/^\d+(?:[.,]\d+)?$/.test(baseRaw);
  const rateIsSimple=raw!==null&&/^\d+(?:[.,]\d+)?$/.test(String(raw).trim())&&numeric!==null&&numeric!==undefined&&Number.isFinite(Number(numeric));
  let warning=null,rate=null;
  if(category==='E'||raw==='E') warning='Categoría E: excluida del cronograma preferencial.';
  else if(!rateIsSimple) warning='La tasa del año contiene una fórmula mixta, específica o no numérica. Requiere revisión manual.';
  else rate=Number(numeric);
  if(!official) warning=(warning?warning+' ':'')+'Registro pendiente de validación oficial; no se aplica como tarifa preferencial.';
  else if(!certificatePresent||!originRequirementsConfirmed) warning=(warning?warning+' ':'')+'Para aplicar el beneficio también deben verificarse el certificado, la regla de origen y el transporte directo.';
  const numericBaseRate=Number(record.base_rate);
  const eligibleForPreference=official&&rate!==null&&Number.isFinite(numericBaseRate)&&baseIsSimple&&certificatePresent&&originRequirementsConfirmed&&rate<numericBaseRate;
  return {
    found:true,official,eligibleForPreference,rate,baseRate:baseIsSimple?Number(record.base_rate):null,
    baseRateRaw:record.base_rate_raw??null,category,scheduleYear:year,rawRate:raw,
    effectiveFrom:from,effectiveTo:to,sourceStatus:record.validation_status,
    warning:warning||'Referencia verificada. Confirma los documentos de respaldo antes de presentar la DAI.'
  };
}

export async function lookupChinaFta(db,{tariffCode,originCountry,operationDate,certificatePresent=false,originRequirementsConfirmed=false}={}){
  const code=normalizeTariffCode(tariffCode);
  if(!['CN','CHINA','CHINA (REPÚBLICA POPULAR)'].includes(String(originCountry||'').trim().toUpperCase())){
    return {found:false,eligibleForPreference:false,official:false,rate:null,warning:'El origen indicado no corresponde al TLC Ecuador–China.'};
  }
  if(!/^\d{10}$/.test(code)) return {found:false,eligibleForPreference:false,official:false,rate:null,warning:'Ingresa una subpartida nacional de 10 dígitos.'};
  const {data,error}=await db.from('china_fta_tariff_reference')
    .select('tariff_code,base_rate,base_rate_raw,category_code,annual_rates,annual_schedule_raw,effective_from,effective_to,validation_status')
    .eq('tariff_code',code).maybeSingle();
  if(error) throw new Error('No se pudo consultar el catálogo Ecuador–China: '+error.message);
  return evaluateChinaFtaRecord(data,{originCountry,operationDate,certificatePresent,originRequirementsConfirmed});
}
