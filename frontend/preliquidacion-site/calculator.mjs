const ALLOWED_MODES = new Set(['importacion','compra_local']);
const ALLOWED_PRORATION = new Set(['fob','cif','qty','weight','volume','equal']);
const ALLOWED_TREATMENTS = new Set(['sin','incluye','mas']);

function finiteNonNegative(value,label){
  const n=Number(value ?? 0);
  if(!Number.isFinite(n)||n<0) throw new Error(label+' debe ser un número válido igual o mayor que cero');
  return n;
}
export function resolveInsuranceCost({mode='presumptive',fobValue=0,value=0,rate=1}={}){
  const fob=finiteNonNegative(fobValue,'El valor FOB para calcular el seguro');
  if(mode==='presumptive')return Math.round((fob*0.01+Number.EPSILON)*10000)/10000;
  if(mode==='usd')return Math.round((finiteNonNegative(value,'El seguro contratado')+Number.EPSILON)*10000)/10000;
  if(mode==='percent'){
    const pct=percentage(rate,'El porcentaje de seguro');
    return Math.round((fob*pct/100+Number.EPSILON)*10000)/10000;
  }
  throw new Error('El modo de seguro no es válido');
}

export function formatMoney(value){
 const numeric=Number(value);
 if(!Number.isFinite(numeric))return '$0,00';
 const scaled=Math.round((numeric+Math.sign(numeric)*Number.EPSILON)*10000);
 const absolute=Math.abs(scaled);
 const whole=Math.trunc(absolute/10000);
 const rawFraction=String(absolute%10000).padStart(4,'0');
 const fraction=rawFraction.replace(/0+$/,'').padEnd(2,'0');
 const integer=new Intl.NumberFormat('es-EC',{maximumFractionDigits:0}).format(whole);
 return (scaled<0?'-':'')+'$'+integer+','+fraction;
}
function roundMoney(value){
 const n=Number(value)||0;
 return Math.round((n+Math.sign(n)*Number.EPSILON)*10000)/10000;
}
function percentage(value,label){
  const n=finiteNonNegative(value,label);
  if(n>100) throw new Error(label+' no puede superar el 100%');
  return n;
}
function allocate(total,basis){
  const sum=basis.reduce((a,v)=>a+v,0);
  if(!(sum>0)) throw new Error('No se puede prorratear: la suma del criterio seleccionado es cero');
  return basis.map(v=>total*v/sum);
}

export function resolveAppliedDuty(product,{originCountry='',operationDate=''}={}){
  const code=String(product?.subpartida||'').replace(/\D/g,'');
  const usePreferential=product?.certificate===true
    &&product?.originRequirementsConfirmed===true
    &&product?.preferenceVerified===true
    &&product?.tariffReferenceStatus==='verified'
    &&product?.tariffVerifiedCode===code
    &&String(product?.tariffOriginCountry||'').trim().toUpperCase()===String(originCountry||'').trim().toUpperCase()
    &&product?.tariffOperationDate===operationDate
    &&Boolean(product?.tariffAgreementCode)
    &&product?.preferential!==null&&product?.preferential!==undefined
    &&Number.isFinite(Number(product?.preferential));
  if(usePreferential)return {source:'preferential',sourceLabel:'Preferencial TLC',rate:Number(product.preferential),components:product.tariffPreferentialComponents||{adValoremRate:Number(product.preferential),specificAmount:0,specificUnit:null},reason:'Preferencia verificada para esta subpartida, origen y fecha.'};
  if(product?.duty!==null&&product?.duty!==undefined&&product?.duty!==''){
    return {source:'normal',sourceLabel:'Normal · base TLC',rate:Number(product.duty),components:product.dutyManual?{...(product.tariffBaseComponents||{}),adValoremRate:Number(product.duty)}:(product.tariffBaseComponents||{adValoremRate:Number(product.duty),specificAmount:0,specificUnit:null}),reason:product?.preferenceVerified?'No se cumplieron todos los controles de aplicación TLC; se conserva el arancel normal.':'No hay preferencia TLC elegible para esta línea; se utiliza la tarifa normal base del TLC precargado.'};
  }
  return {source:'missing',sourceLabel:'Pendiente de tarifa normal',rate:null,reason:'No hay preferencia TLC aplicable ni arancel normal ingresado.'};
}

export function calculateEstimate({mode,items,logistics=[],costs={},vatCredit=true,specialInVatBase=false,saleVat=15,otherSaleTax=0,method='margin',margins={},originCountry='',operationDate=''}){
  if(!ALLOWED_MODES.has(mode)) throw new Error('Modalidad no válida');
  if(!Array.isArray(items)||items.length===0) throw new Error('Añade al menos un producto');
  if(!Array.isArray(logistics)) throw new Error('La lista de gastos logísticos no es válida');

  const safeItems=items.map((p,i)=>{
    const qty=finiteNonNegative(p.qty,'La cantidad del producto '+(i+1));
    const unit=finiteNonNegative(p.unit,'El costo unitario del producto '+(i+1));
    if(qty<=0) throw new Error('La cantidad del producto '+(i+1)+' debe ser mayor que cero');
    if(unit<=0) throw new Error('El costo unitario del producto '+(i+1)+' debe ser mayor que cero');
    return {
      ...p,qty,unit:roundMoney(unit),
      weight:finiteNonNegative(p.weight,'El peso total del producto '+(i+1)),
      volume:finiteNonNegative(p.volume,'El volumen total del producto '+(i+1)),
      duty:p.duty===null||p.duty===undefined||p.duty===''?null:percentage(p.duty,'El arancel normal del producto '+(i+1)),
      preferential:percentage(p.preferential,'El arancel preferencial del producto '+(i+1)),
      vat:percentage(p.vat??15,'El IVA del producto '+(i+1)),
      ice:roundMoney(finiteNonNegative(p.ice,'El ICE del producto '+(i+1))),
      other:roundMoney(finiteNonNegative(p.other,'Los otros tributos del producto '+(i+1)))
    };
  });

  const costKeys=['freight','freightVat','insurance','fodinfa','specialRate','local','localVat','otherLocal','localExpenses','localExpenseVat'];
  const cleanCosts=Object.fromEntries(costKeys.map(k=>[k,['fodinfa','specialRate'].includes(k)?finiteNonNegative(costs[k],'El valor '+k):roundMoney(finiteNonNegative(costs[k],'El valor '+k))]));
  const val=k=>cleanCosts[k]||0;
  const rateSale=percentage(saleVat,'El IVA de venta');
  const rateOther=percentage(otherSaleTax,'Los otros impuestos trasladados');
  if(!['margin','markup'].includes(method)) throw new Error('El método de precio no es válido');
  const cleanMargins=Object.fromEntries(['wholesale','occasional','retail'].map(k=>{
    const n=percentage(margins[k], 'El margen '+k);
    if(n>=100) throw new Error('El margen '+k+' debe ser menor que 100%');
    return [k,n];
  }));

  const fobTotal=safeItems.reduce((a,p)=>a+p.qty*p.unit,0);
  const fobShares=fobTotal>0?safeItems.map(p=>p.qty*p.unit/fobTotal):safeItems.map(()=>1/safeItems.length);
  const freight=mode==='importacion'?val('freight'):0;
  const insurance=mode==='importacion'?val('insurance'):0;
  const cifValues=safeItems.map((p,i)=>p.qty*p.unit+(freight+insurance)*fobShares[i]);
  const logParts=safeItems.map(()=>({net:0,vat:0}));

  for(let rowIndex=0;rowIndex<logistics.length;rowIndex++){
    const row=logistics[rowIndex]||{};
    const amount=roundMoney(finiteNonNegative(row.amount,'El importe del gasto logístico '+(rowIndex+1)));
    if(amount===0) continue;
    const rate=percentage(row.rate??15,'La tarifa IVA del gasto logístico '+(rowIndex+1));
    const treatment=row.treatment||'sin';
    if(!ALLOWED_TREATMENTS.has(treatment)) throw new Error('El tratamiento IVA del gasto logístico '+(rowIndex+1)+' no es válido');
    const proration=row.proration||'fob';
    if(!ALLOWED_PRORATION.has(proration)) throw new Error('El criterio de prorrateo del gasto logístico '+(rowIndex+1)+' no es válido');
    const base=treatment==='incluye'?amount/(1+rate/100):amount;
    const vat=treatment==='incluye'?amount-base:treatment==='mas'?base*rate/100:0;
    let basis;
    if(proration==='weight'){
      if(safeItems.some(p=>p.weight<=0)) throw new Error('Completa el peso total de todos los productos para prorratear el gasto '+(rowIndex+1)+' por peso');
      basis=safeItems.map(p=>p.weight);
    }else if(proration==='volume'){
      if(safeItems.some(p=>p.volume<=0)) throw new Error('Completa el volumen total de todos los productos para prorratear el gasto '+(rowIndex+1)+' por volumen');
      basis=safeItems.map(p=>p.volume);
    }else if(proration==='qty') basis=safeItems.map(p=>p.qty);
    else if(proration==='equal') basis=safeItems.map(()=>1);
    else if(proration==='cif') basis=mode==='importacion'?cifValues:safeItems.map(p=>p.qty*p.unit);
    else basis=safeItems.map(p=>p.qty*p.unit);
    const netParts=allocate(base,basis),vatParts=allocate(vat,basis);
    netParts.forEach((v,i)=>{logParts[i].net+=v;logParts[i].vat+=vatParts[i];});
  }

  let products=[],taxes=0,vatPaid=0,cash=0;
  if(mode==='importacion'){
    const fodinfaRate=percentage(val('fodinfa'),'FODINFA');
    const specialRate=percentage(val('specialRate'),'La tasa especial adicional');
    const localNet=val('local')+val('otherLocal'),localVat=val('localVat'),freightVat=val('freightVat');
    products=safeItems.map((p,i)=>{
      const fob=p.qty*p.unit,cif=cifValues[i],share=fobShares[i];
      const dutyDecision=resolveAppliedDuty(p,{originCountry,operationDate});
      const usePreferential=dutyDecision.source==='preferential';
      if(dutyDecision.rate===null)throw new Error('Ingresa el arancel normal del producto '+(i+1)+' cuando no corresponda aplicar una preferencia TLC verificada.');
      const dutyComponents=dutyDecision.components||{adValoremRate:dutyDecision.rate,specificAmount:0,specificUnit:null};
      if(dutyComponents.unsupported)throw new Error('La tarifa del producto '+(i+1)+' contiene una fórmula mixta no reconocida. No se calculará como porcentaje simple; valida todos sus componentes en el arancel oficial.');
      const adValoremRate=Number(dutyComponents.adValoremRate??dutyDecision.rate);
      const specificAmount=Number(dutyComponents.specificAmount??0);
      if(!Number.isFinite(adValoremRate)||adValoremRate<0||adValoremRate>100||!Number.isFinite(specificAmount)||specificAmount<0)throw new Error('La tarifa del producto '+(i+1)+' contiene componentes arancelarios inválidos.');
      const specificUnit=dutyComponents.specificUnit||null;
      if(specificAmount>0&&!['kg','gal','liter','unit','pair'].includes(specificUnit))throw new Error('La unidad del componente específico de la tarifa del producto '+(i+1)+' no está reconocida.');
      const adValoremDuty=cif*adValoremRate/100;
      let specificQuantity=0;
      if(specificUnit==='kg')specificQuantity=p.netWeight||0;
      else if(specificUnit==='unit'||specificUnit==='pair')specificQuantity=p.tariffSpecificQuantity>0?p.tariffSpecificQuantity:p.qty;
      else if(specificUnit==='liter'||specificUnit==='gal')specificQuantity=finiteNonNegative(p.tariffSpecificQuantity,'La cantidad específica gravada del producto '+(i+1));
      if(Number(dutyComponents.specificAmount||0)>0&&!(specificQuantity>0))throw new Error('La subpartida del producto '+(i+1)+' tiene un componente específico '+specificUnit+'. Ingresa la cantidad específica gravada correspondiente; no se calculará ese tributo como si fuera solo un porcentaje.');
      const specificDuty=Number(dutyComponents.specificAmount||0)*specificQuantity;
      const duty=adValoremDuty+specificDuty;
      const fod=cif*fodinfaRate/100,special=cif*specialRate/100,ice=p.ice,other=p.other;
      // The generic additional rate is treated as a surcharge in the import VAT base.
      // Confirm its inclusion against the actual DAI for the tariff line and operation.
      const importVatBase=cif+duty+fod+(specialInVatBase?special:0)+ice+other;
      const decree530Applies=p.decree530Listed===true&&p.decree530EligibleConfirmed===true&&p.decree530DateApplicable===true&&p.decree530ConfirmedCode===p.decree530Code&&p.decree530Code===String(p.subpartida||'').replace(/\D/g,'')&&p.decree530ConfirmedDate===operationDate;
      const effectiveVatRate=decree530Applies?0:p.vat;
      const impVat=importVatBase*effectiveVatRate/100;
      const localExpense=localNet*share+logParts[i].net;
      const localExpenseVat=localVat*share+logParts[i].vat;
      const freightExpenseVat=freightVat*share;
      const cashLine=fob+(freight+insurance)*share+duty+fod+special+ice+other+impVat+localExpense+localExpenseVat+freightExpenseVat;
      const economic=cashLine-(vatCredit?(impVat+localExpenseVat+freightExpenseVat):0);
      return {...p,share,cif,duty,appliedDutyRate:dutyDecision.rate,appliedDutyComponents:dutyComponents,adValoremDuty,specificDuty,specificQuantity,specificUnit,appliedDutySource:dutyDecision.source,appliedDutyLabel:dutyDecision.sourceLabel,appliedDutyReason:dutyDecision.reason,usedPreferential:usePreferential,usedDecree530:decree530Applies,effectiveVatRate,fod,special,ice,other,importVatBase,impVat,localNet:localExpense,localTax:localExpenseVat,freightTax:freightExpenseVat,cash:cashLine,cost:economic/p.qty};
    });
    taxes=products.reduce((a,p)=>a+p.duty+p.fod+p.special+p.ice+p.other+p.impVat,0)+localVat+freightVat+logParts.reduce((a,x)=>a+x.vat,0);
    vatPaid=products.reduce((a,p)=>a+p.impVat+p.localTax+p.freightTax,0);
    cash=products.reduce((a,p)=>a+p.cash,0);
  }else{
    const purchaseTotal=safeItems.reduce((a,p)=>a+p.qty*p.unit,0);
    const expenseTotal=val('localExpenses'),expenseVat=val('localExpenseVat');
    const shares=purchaseTotal>0?safeItems.map(p=>p.qty*p.unit/purchaseTotal):safeItems.map(()=>1/safeItems.length);
    products=safeItems.map((p,i)=>{
      const purchase=p.qty*p.unit,allocation=shares[i],purchaseVat=purchase*p.vat/100;
      const localExpense=expenseTotal*allocation+logParts[i].net;
      const localExpenseVat=expenseVat*allocation+logParts[i].vat;
      const additionalTaxes=finiteNonNegative(p.ice,'El ICE del producto '+(i+1))+finiteNonNegative(p.other,'Los otros tributos del producto '+(i+1));
      const cashLine=purchase+purchaseVat+additionalTaxes+localExpense+localExpenseVat;
      const economic=cashLine-(vatCredit?(purchaseVat+localExpenseVat):0);
      return {...p,share:allocation,impVat:purchaseVat,ice:p.ice||0,other:p.other||0,additionalTaxes,localNet:localExpense,localTax:localExpenseVat,cash:cashLine,cost:economic/p.qty};
    });
    vatPaid=products.reduce((a,p)=>a+p.impVat+p.localTax,0);
    taxes=vatPaid+products.reduce((a,p)=>a+p.additionalTaxes,0);
    cash=products.reduce((a,p)=>a+p.cash,0);
  }

  const monetaryKeys=['unit','cif','duty','adValoremDuty','specificDuty','fod','special','ice','other','importVatBase','impVat','localNet','localTax','freightTax','cash','cost','additionalTaxes'];
  products=products.map(product=>{const rounded={...product};for(const key of monetaryKeys)if(rounded[key]!==undefined&&rounded[key]!==null)rounded[key]=roundMoney(rounded[key]);return rounded;});
  if(mode==='importacion'){
    taxes=roundMoney(products.reduce((sum,p)=>sum+p.duty+p.fod+p.special+p.ice+p.other+p.impVat+p.localTax+p.freightTax,0));
    vatPaid=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax+p.freightTax,0));
  }else{
    taxes=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax+p.additionalTaxes,0));
    vatPaid=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax,0));
  }
  cash=roundMoney(products.reduce((sum,p)=>sum+p.cash,0));
  const base=roundMoney(products.reduce((sum,p)=>sum+p.cost*p.qty,0));
  const results=products.map(p=>({...p,prices:['wholesale','occasional','retail'].map(key=>{
    const rate=cleanMargins[key];
    const net=roundMoney(method==='markup'?p.cost*(1+rate/100):p.cost/(1-rate/100));
    const vatAmount=roundMoney(net*rateSale/100),otherTaxAmount=roundMoney(net*rateOther/100);
    return {label:key,net,vat:vatAmount,otherTax:otherTaxAmount,gross:roundMoney(net+vatAmount+otherTaxAmount),profit:roundMoney(net-p.cost),actualMargin:net>0?roundMoney(100*(net-p.cost)/net):0};
  })}));
  const saleTaxes=roundMoney(results.reduce((sum,p)=>sum+p.prices.reduce((a,x)=>a+x.vat+x.otherTax,0)*p.qty,0));
  return {mode,base,taxes,vatPaid,cash,results,vatCredit,specialInVatBase,method,saleTaxes};
}
+integer+','+fraction;
}
function roundMoney(value){const n=Number(value)||0;return Math.round((n+Math.sign(n)*Number.EPSILON)*10000)/10000;}
function percentage(value,label){
  const n=finiteNonNegative(value,label);
  if(n>100) throw new Error(label+' no puede superar el 100%');
  return n;
}
function allocate(total,basis){
  const sum=basis.reduce((a,v)=>a+v,0);
  if(!(sum>0)) throw new Error('No se puede prorratear: la suma del criterio seleccionado es cero');
  return basis.map(v=>total*v/sum);
}

export function resolveAppliedDuty(product,{originCountry='',operationDate=''}={}){
  const code=String(product?.subpartida||'').replace(/\D/g,'');
  const usePreferential=product?.certificate===true
    &&product?.originRequirementsConfirmed===true
    &&product?.preferenceVerified===true
    &&product?.tariffReferenceStatus==='verified'
    &&product?.tariffVerifiedCode===code
    &&String(product?.tariffOriginCountry||'').trim().toUpperCase()===String(originCountry||'').trim().toUpperCase()
    &&product?.tariffOperationDate===operationDate
    &&Boolean(product?.tariffAgreementCode)
    &&product?.preferential!==null&&product?.preferential!==undefined
    &&Number.isFinite(Number(product?.preferential));
  if(usePreferential)return {source:'preferential',sourceLabel:'Preferencial TLC',rate:Number(product.preferential),components:product.tariffPreferentialComponents||{adValoremRate:Number(product.preferential),specificAmount:0,specificUnit:null},reason:'Preferencia verificada para esta subpartida, origen y fecha.'};
  if(product?.duty!==null&&product?.duty!==undefined&&product?.duty!==''){
    return {source:'normal',sourceLabel:'Normal · base TLC',rate:Number(product.duty),components:product.dutyManual?{...(product.tariffBaseComponents||{}),adValoremRate:Number(product.duty)}:(product.tariffBaseComponents||{adValoremRate:Number(product.duty),specificAmount:0,specificUnit:null}),reason:product?.preferenceVerified?'No se cumplieron todos los controles de aplicación TLC; se conserva el arancel normal.':'No hay preferencia TLC elegible para esta línea; se utiliza la tarifa normal base del TLC precargado.'};
  }
  return {source:'missing',sourceLabel:'Pendiente de tarifa normal',rate:null,reason:'No hay preferencia TLC aplicable ni arancel normal ingresado.'};
}

export function calculateEstimate({mode,items,logistics=[],costs={},vatCredit=true,specialInVatBase=false,saleVat=15,otherSaleTax=0,method='margin',margins={},originCountry='',operationDate=''}){
  if(!ALLOWED_MODES.has(mode)) throw new Error('Modalidad no válida');
  if(!Array.isArray(items)||items.length===0) throw new Error('Añade al menos un producto');
  if(!Array.isArray(logistics)) throw new Error('La lista de gastos logísticos no es válida');

  const safeItems=items.map((p,i)=>{
    const qty=finiteNonNegative(p.qty,'La cantidad del producto '+(i+1));
    const unit=finiteNonNegative(p.unit,'El costo unitario del producto '+(i+1));
    if(qty<=0) throw new Error('La cantidad del producto '+(i+1)+' debe ser mayor que cero');
    if(unit<=0) throw new Error('El costo unitario del producto '+(i+1)+' debe ser mayor que cero');
    return {
      ...p,qty,unit:roundMoney(unit),
      weight:finiteNonNegative(p.weight,'El peso total del producto '+(i+1)),
      volume:finiteNonNegative(p.volume,'El volumen total del producto '+(i+1)),
      duty:p.duty===null||p.duty===undefined||p.duty===''?null:percentage(p.duty,'El arancel normal del producto '+(i+1)),
      preferential:percentage(p.preferential,'El arancel preferencial del producto '+(i+1)),
      vat:percentage(p.vat??15,'El IVA del producto '+(i+1)),
      ice:roundMoney(finiteNonNegative(p.ice,'El ICE del producto '+(i+1))),
      other:roundMoney(finiteNonNegative(p.other,'Los otros tributos del producto '+(i+1)))
    };
  });

  const costKeys=['freight','freightVat','insurance','fodinfa','specialRate','local','localVat','otherLocal','localExpenses','localExpenseVat'];
  const cleanCosts=Object.fromEntries(costKeys.map(k=>[k,['fodinfa','specialRate'].includes(k)?finiteNonNegative(costs[k],'El valor '+k):roundMoney(finiteNonNegative(costs[k],'El valor '+k))]));
  const val=k=>cleanCosts[k]||0;
  const rateSale=percentage(saleVat,'El IVA de venta');
  const rateOther=percentage(otherSaleTax,'Los otros impuestos trasladados');
  if(!['margin','markup'].includes(method)) throw new Error('El método de precio no es válido');
  const cleanMargins=Object.fromEntries(['wholesale','occasional','retail'].map(k=>{
    const n=percentage(margins[k], 'El margen '+k);
    if(n>=100) throw new Error('El margen '+k+' debe ser menor que 100%');
    return [k,n];
  }));

  const fobTotal=safeItems.reduce((a,p)=>a+p.qty*p.unit,0);
  const fobShares=fobTotal>0?safeItems.map(p=>p.qty*p.unit/fobTotal):safeItems.map(()=>1/safeItems.length);
  const freight=mode==='importacion'?val('freight'):0;
  const insurance=mode==='importacion'?val('insurance'):0;
  const cifValues=safeItems.map((p,i)=>p.qty*p.unit+(freight+insurance)*fobShares[i]);
  const logParts=safeItems.map(()=>({net:0,vat:0}));

  for(let rowIndex=0;rowIndex<logistics.length;rowIndex++){
    const row=logistics[rowIndex]||{};
    const amount=roundMoney(finiteNonNegative(row.amount,'El importe del gasto logístico '+(rowIndex+1)));
    if(amount===0) continue;
    const rate=percentage(row.rate??15,'La tarifa IVA del gasto logístico '+(rowIndex+1));
    const treatment=row.treatment||'sin';
    if(!ALLOWED_TREATMENTS.has(treatment)) throw new Error('El tratamiento IVA del gasto logístico '+(rowIndex+1)+' no es válido');
    const proration=row.proration||'fob';
    if(!ALLOWED_PRORATION.has(proration)) throw new Error('El criterio de prorrateo del gasto logístico '+(rowIndex+1)+' no es válido');
    const base=treatment==='incluye'?amount/(1+rate/100):amount;
    const vat=treatment==='incluye'?amount-base:treatment==='mas'?base*rate/100:0;
    let basis;
    if(proration==='weight'){
      if(safeItems.some(p=>p.weight<=0)) throw new Error('Completa el peso total de todos los productos para prorratear el gasto '+(rowIndex+1)+' por peso');
      basis=safeItems.map(p=>p.weight);
    }else if(proration==='volume'){
      if(safeItems.some(p=>p.volume<=0)) throw new Error('Completa el volumen total de todos los productos para prorratear el gasto '+(rowIndex+1)+' por volumen');
      basis=safeItems.map(p=>p.volume);
    }else if(proration==='qty') basis=safeItems.map(p=>p.qty);
    else if(proration==='equal') basis=safeItems.map(()=>1);
    else if(proration==='cif') basis=mode==='importacion'?cifValues:safeItems.map(p=>p.qty*p.unit);
    else basis=safeItems.map(p=>p.qty*p.unit);
    const netParts=allocate(base,basis),vatParts=allocate(vat,basis);
    netParts.forEach((v,i)=>{logParts[i].net+=v;logParts[i].vat+=vatParts[i];});
  }

  let products=[],taxes=0,vatPaid=0,cash=0;
  if(mode==='importacion'){
    const fodinfaRate=percentage(val('fodinfa'),'FODINFA');
    const specialRate=percentage(val('specialRate'),'La tasa especial adicional');
    const localNet=val('local')+val('otherLocal'),localVat=val('localVat'),freightVat=val('freightVat');
    products=safeItems.map((p,i)=>{
      const fob=p.qty*p.unit,cif=cifValues[i],share=fobShares[i];
      const dutyDecision=resolveAppliedDuty(p,{originCountry,operationDate});
      const usePreferential=dutyDecision.source==='preferential';
      if(dutyDecision.rate===null)throw new Error('Ingresa el arancel normal del producto '+(i+1)+' cuando no corresponda aplicar una preferencia TLC verificada.');
      const dutyComponents=dutyDecision.components||{adValoremRate:dutyDecision.rate,specificAmount:0,specificUnit:null};
      if(dutyComponents.unsupported)throw new Error('La tarifa del producto '+(i+1)+' contiene una fórmula mixta no reconocida. No se calculará como porcentaje simple; valida todos sus componentes en el arancel oficial.');
      const adValoremRate=Number(dutyComponents.adValoremRate??dutyDecision.rate);
      const specificAmount=Number(dutyComponents.specificAmount??0);
      if(!Number.isFinite(adValoremRate)||adValoremRate<0||adValoremRate>100||!Number.isFinite(specificAmount)||specificAmount<0)throw new Error('La tarifa del producto '+(i+1)+' contiene componentes arancelarios inválidos.');
      const specificUnit=dutyComponents.specificUnit||null;
      if(specificAmount>0&&!['kg','gal','liter','unit','pair'].includes(specificUnit))throw new Error('La unidad del componente específico de la tarifa del producto '+(i+1)+' no está reconocida.');
      const adValoremDuty=cif*adValoremRate/100;
      let specificQuantity=0;
      if(specificUnit==='kg')specificQuantity=p.netWeight||0;
      else if(specificUnit==='unit'||specificUnit==='pair')specificQuantity=p.tariffSpecificQuantity>0?p.tariffSpecificQuantity:p.qty;
      else if(specificUnit==='liter'||specificUnit==='gal')specificQuantity=finiteNonNegative(p.tariffSpecificQuantity,'La cantidad específica gravada del producto '+(i+1));
      if(Number(dutyComponents.specificAmount||0)>0&&!(specificQuantity>0))throw new Error('La subpartida del producto '+(i+1)+' tiene un componente específico '+specificUnit+'. Ingresa la cantidad específica gravada correspondiente; no se calculará ese tributo como si fuera solo un porcentaje.');
      const specificDuty=Number(dutyComponents.specificAmount||0)*specificQuantity;
      const duty=adValoremDuty+specificDuty;
      const fod=cif*fodinfaRate/100,special=cif*specialRate/100,ice=p.ice,other=p.other;
      // The generic additional rate is treated as a surcharge in the import VAT base.
      // Confirm its inclusion against the actual DAI for the tariff line and operation.
      const importVatBase=cif+duty+fod+(specialInVatBase?special:0)+ice+other;
      const decree530Applies=p.decree530Listed===true&&p.decree530EligibleConfirmed===true&&p.decree530DateApplicable===true&&p.decree530ConfirmedCode===p.decree530Code&&p.decree530Code===String(p.subpartida||'').replace(/\D/g,'')&&p.decree530ConfirmedDate===operationDate;
      const effectiveVatRate=decree530Applies?0:p.vat;
      const impVat=importVatBase*effectiveVatRate/100;
      const localExpense=localNet*share+logParts[i].net;
      const localExpenseVat=localVat*share+logParts[i].vat;
      const freightExpenseVat=freightVat*share;
      const cashLine=fob+(freight+insurance)*share+duty+fod+special+ice+other+impVat+localExpense+localExpenseVat+freightExpenseVat;
      const economic=cashLine-(vatCredit?(impVat+localExpenseVat+freightExpenseVat):0);
      return {...p,share,cif,duty,appliedDutyRate:dutyDecision.rate,appliedDutyComponents:dutyComponents,adValoremDuty,specificDuty,specificQuantity,specificUnit,appliedDutySource:dutyDecision.source,appliedDutyLabel:dutyDecision.sourceLabel,appliedDutyReason:dutyDecision.reason,usedPreferential:usePreferential,usedDecree530:decree530Applies,effectiveVatRate,fod,special,ice,other,importVatBase,impVat,localNet:localExpense,localTax:localExpenseVat,freightTax:freightExpenseVat,cash:cashLine,cost:economic/p.qty};
    });
    taxes=products.reduce((a,p)=>a+p.duty+p.fod+p.special+p.ice+p.other+p.impVat,0)+localVat+freightVat+logParts.reduce((a,x)=>a+x.vat,0);
    vatPaid=products.reduce((a,p)=>a+p.impVat+p.localTax+p.freightTax,0);
    cash=products.reduce((a,p)=>a+p.cash,0);
  }else{
    const purchaseTotal=safeItems.reduce((a,p)=>a+p.qty*p.unit,0);
    const expenseTotal=val('localExpenses'),expenseVat=val('localExpenseVat');
    const shares=purchaseTotal>0?safeItems.map(p=>p.qty*p.unit/purchaseTotal):safeItems.map(()=>1/safeItems.length);
    products=safeItems.map((p,i)=>{
      const purchase=p.qty*p.unit,allocation=shares[i],purchaseVat=purchase*p.vat/100;
      const localExpense=expenseTotal*allocation+logParts[i].net;
      const localExpenseVat=expenseVat*allocation+logParts[i].vat;
      const additionalTaxes=finiteNonNegative(p.ice,'El ICE del producto '+(i+1))+finiteNonNegative(p.other,'Los otros tributos del producto '+(i+1));
      const cashLine=purchase+purchaseVat+additionalTaxes+localExpense+localExpenseVat;
      const economic=cashLine-(vatCredit?(purchaseVat+localExpenseVat):0);
      return {...p,share:allocation,impVat:purchaseVat,ice:p.ice||0,other:p.other||0,additionalTaxes,localNet:localExpense,localTax:localExpenseVat,cash:cashLine,cost:economic/p.qty};
    });
    vatPaid=products.reduce((a,p)=>a+p.impVat+p.localTax,0);
    taxes=vatPaid+products.reduce((a,p)=>a+p.additionalTaxes,0);
    cash=products.reduce((a,p)=>a+p.cash,0);
  }

  const monetaryKeys=['unit','cif','duty','adValoremDuty','specificDuty','fod','special','ice','other','importVatBase','impVat','localNet','localTax','freightTax','cash','cost','additionalTaxes'];
  products=products.map(product=>{const rounded={...product};for(const key of monetaryKeys)if(rounded[key]!==undefined&&rounded[key]!==null)rounded[key]=roundMoney(rounded[key]);return rounded;});
  if(mode==='importacion'){
    taxes=roundMoney(products.reduce((sum,p)=>sum+p.duty+p.fod+p.special+p.ice+p.other+p.impVat+p.localTax+p.freightTax,0));
    vatPaid=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax+p.freightTax,0));
  }else{
    taxes=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax+p.additionalTaxes,0));
    vatPaid=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax,0));
  }
  cash=roundMoney(products.reduce((sum,p)=>sum+p.cash,0));
  const base=roundMoney(products.reduce((sum,p)=>sum+p.cost*p.qty,0));
  const results=products.map(p=>({...p,prices:['wholesale','occasional','retail'].map(key=>{
    const rate=cleanMargins[key];
    const net=roundMoney(method==='markup'?p.cost*(1+rate/100):p.cost/(1-rate/100));
    const vatAmount=roundMoney(net*rateSale/100),otherTaxAmount=roundMoney(net*rateOther/100);
    return {label:key,net,vat:vatAmount,otherTax:otherTaxAmount,gross:roundMoney(net+vatAmount+otherTaxAmount),profit:roundMoney(net-p.cost),actualMargin:net>0?roundMoney(100*(net-p.cost)/net):0};
  })}));
  const saleTaxes=roundMoney(results.reduce((sum,p)=>sum+p.prices.reduce((a,x)=>a+x.vat+x.otherTax,0)*p.qty,0));
  return {mode,base,taxes,vatPaid,cash,results,vatCredit,specialInVatBase,method,saleTaxes};
}
+integer+','+fraction;
}
function roundMoney(value){const n=Number(value)||0;return Math.round((n+Math.sign(n)*Number.EPSILON)*10000)/10000;}
function percentage(value,label){
  const n=finiteNonNegative(value,label);
  if(n>100) throw new Error(label+' no puede superar el 100%');
  return n;
}
function allocate(total,basis){
  const sum=basis.reduce((a,v)=>a+v,0);
  if(!(sum>0)) throw new Error('No se puede prorratear: la suma del criterio seleccionado es cero');
  return basis.map(v=>total*v/sum);
}

export function resolveAppliedDuty(product,{originCountry='',operationDate=''}={}){
  const code=String(product?.subpartida||'').replace(/\D/g,'');
  const usePreferential=product?.certificate===true
    &&product?.originRequirementsConfirmed===true
    &&product?.preferenceVerified===true
    &&product?.tariffReferenceStatus==='verified'
    &&product?.tariffVerifiedCode===code
    &&String(product?.tariffOriginCountry||'').trim().toUpperCase()===String(originCountry||'').trim().toUpperCase()
    &&product?.tariffOperationDate===operationDate
    &&Boolean(product?.tariffAgreementCode)
    &&product?.preferential!==null&&product?.preferential!==undefined
    &&Number.isFinite(Number(product?.preferential));
  if(usePreferential)return {source:'preferential',sourceLabel:'Preferencial TLC',rate:Number(product.preferential),components:product.tariffPreferentialComponents||{adValoremRate:Number(product.preferential),specificAmount:0,specificUnit:null},reason:'Preferencia verificada para esta subpartida, origen y fecha.'};
  if(product?.duty!==null&&product?.duty!==undefined&&product?.duty!==''){
    return {source:'normal',sourceLabel:'Normal · base TLC',rate:Number(product.duty),components:product.dutyManual?{...(product.tariffBaseComponents||{}),adValoremRate:Number(product.duty)}:(product.tariffBaseComponents||{adValoremRate:Number(product.duty),specificAmount:0,specificUnit:null}),reason:product?.preferenceVerified?'No se cumplieron todos los controles de aplicación TLC; se conserva el arancel normal.':'No hay preferencia TLC elegible para esta línea; se utiliza la tarifa normal base del TLC precargado.'};
  }
  return {source:'missing',sourceLabel:'Pendiente de tarifa normal',rate:null,reason:'No hay preferencia TLC aplicable ni arancel normal ingresado.'};
}

export function calculateEstimate({mode,items,logistics=[],costs={},vatCredit=true,specialInVatBase=false,saleVat=15,otherSaleTax=0,method='margin',margins={},originCountry='',operationDate=''}){
  if(!ALLOWED_MODES.has(mode)) throw new Error('Modalidad no válida');
  if(!Array.isArray(items)||items.length===0) throw new Error('Añade al menos un producto');
  if(!Array.isArray(logistics)) throw new Error('La lista de gastos logísticos no es válida');

  const safeItems=items.map((p,i)=>{
    const qty=finiteNonNegative(p.qty,'La cantidad del producto '+(i+1));
    const unit=finiteNonNegative(p.unit,'El costo unitario del producto '+(i+1));
    if(qty<=0) throw new Error('La cantidad del producto '+(i+1)+' debe ser mayor que cero');
    if(unit<=0) throw new Error('El costo unitario del producto '+(i+1)+' debe ser mayor que cero');
    return {
      ...p,qty,unit:roundMoney(unit),
      weight:finiteNonNegative(p.weight,'El peso total del producto '+(i+1)),
      volume:finiteNonNegative(p.volume,'El volumen total del producto '+(i+1)),
      duty:p.duty===null||p.duty===undefined||p.duty===''?null:percentage(p.duty,'El arancel normal del producto '+(i+1)),
      preferential:percentage(p.preferential,'El arancel preferencial del producto '+(i+1)),
      vat:percentage(p.vat??15,'El IVA del producto '+(i+1)),
      ice:roundMoney(finiteNonNegative(p.ice,'El ICE del producto '+(i+1))),
      other:roundMoney(finiteNonNegative(p.other,'Los otros tributos del producto '+(i+1)))
    };
  });

  const costKeys=['freight','freightVat','insurance','fodinfa','specialRate','local','localVat','otherLocal','localExpenses','localExpenseVat'];
  const cleanCosts=Object.fromEntries(costKeys.map(k=>[k,['fodinfa','specialRate'].includes(k)?finiteNonNegative(costs[k],'El valor '+k):roundMoney(finiteNonNegative(costs[k],'El valor '+k))]));
  const val=k=>cleanCosts[k]||0;
  const rateSale=percentage(saleVat,'El IVA de venta');
  const rateOther=percentage(otherSaleTax,'Los otros impuestos trasladados');
  if(!['margin','markup'].includes(method)) throw new Error('El método de precio no es válido');
  const cleanMargins=Object.fromEntries(['wholesale','occasional','retail'].map(k=>{
    const n=percentage(margins[k], 'El margen '+k);
    if(n>=100) throw new Error('El margen '+k+' debe ser menor que 100%');
    return [k,n];
  }));

  const fobTotal=safeItems.reduce((a,p)=>a+p.qty*p.unit,0);
  const fobShares=fobTotal>0?safeItems.map(p=>p.qty*p.unit/fobTotal):safeItems.map(()=>1/safeItems.length);
  const freight=mode==='importacion'?val('freight'):0;
  const insurance=mode==='importacion'?val('insurance'):0;
  const cifValues=safeItems.map((p,i)=>p.qty*p.unit+(freight+insurance)*fobShares[i]);
  const logParts=safeItems.map(()=>({net:0,vat:0}));

  for(let rowIndex=0;rowIndex<logistics.length;rowIndex++){
    const row=logistics[rowIndex]||{};
    const amount=roundMoney(finiteNonNegative(row.amount,'El importe del gasto logístico '+(rowIndex+1)));
    if(amount===0) continue;
    const rate=percentage(row.rate??15,'La tarifa IVA del gasto logístico '+(rowIndex+1));
    const treatment=row.treatment||'sin';
    if(!ALLOWED_TREATMENTS.has(treatment)) throw new Error('El tratamiento IVA del gasto logístico '+(rowIndex+1)+' no es válido');
    const proration=row.proration||'fob';
    if(!ALLOWED_PRORATION.has(proration)) throw new Error('El criterio de prorrateo del gasto logístico '+(rowIndex+1)+' no es válido');
    const base=treatment==='incluye'?amount/(1+rate/100):amount;
    const vat=treatment==='incluye'?amount-base:treatment==='mas'?base*rate/100:0;
    let basis;
    if(proration==='weight'){
      if(safeItems.some(p=>p.weight<=0)) throw new Error('Completa el peso total de todos los productos para prorratear el gasto '+(rowIndex+1)+' por peso');
      basis=safeItems.map(p=>p.weight);
    }else if(proration==='volume'){
      if(safeItems.some(p=>p.volume<=0)) throw new Error('Completa el volumen total de todos los productos para prorratear el gasto '+(rowIndex+1)+' por volumen');
      basis=safeItems.map(p=>p.volume);
    }else if(proration==='qty') basis=safeItems.map(p=>p.qty);
    else if(proration==='equal') basis=safeItems.map(()=>1);
    else if(proration==='cif') basis=mode==='importacion'?cifValues:safeItems.map(p=>p.qty*p.unit);
    else basis=safeItems.map(p=>p.qty*p.unit);
    const netParts=allocate(base,basis),vatParts=allocate(vat,basis);
    netParts.forEach((v,i)=>{logParts[i].net+=v;logParts[i].vat+=vatParts[i];});
  }

  let products=[],taxes=0,vatPaid=0,cash=0;
  if(mode==='importacion'){
    const fodinfaRate=percentage(val('fodinfa'),'FODINFA');
    const specialRate=percentage(val('specialRate'),'La tasa especial adicional');
    const localNet=val('local')+val('otherLocal'),localVat=val('localVat'),freightVat=val('freightVat');
    products=safeItems.map((p,i)=>{
      const fob=p.qty*p.unit,cif=cifValues[i],share=fobShares[i];
      const dutyDecision=resolveAppliedDuty(p,{originCountry,operationDate});
      const usePreferential=dutyDecision.source==='preferential';
      if(dutyDecision.rate===null)throw new Error('Ingresa el arancel normal del producto '+(i+1)+' cuando no corresponda aplicar una preferencia TLC verificada.');
      const dutyComponents=dutyDecision.components||{adValoremRate:dutyDecision.rate,specificAmount:0,specificUnit:null};
      if(dutyComponents.unsupported)throw new Error('La tarifa del producto '+(i+1)+' contiene una fórmula mixta no reconocida. No se calculará como porcentaje simple; valida todos sus componentes en el arancel oficial.');
      const adValoremRate=Number(dutyComponents.adValoremRate??dutyDecision.rate);
      const specificAmount=Number(dutyComponents.specificAmount??0);
      if(!Number.isFinite(adValoremRate)||adValoremRate<0||adValoremRate>100||!Number.isFinite(specificAmount)||specificAmount<0)throw new Error('La tarifa del producto '+(i+1)+' contiene componentes arancelarios inválidos.');
      const specificUnit=dutyComponents.specificUnit||null;
      if(specificAmount>0&&!['kg','gal','liter','unit','pair'].includes(specificUnit))throw new Error('La unidad del componente específico de la tarifa del producto '+(i+1)+' no está reconocida.');
      const adValoremDuty=cif*adValoremRate/100;
      let specificQuantity=0;
      if(specificUnit==='kg')specificQuantity=p.netWeight||0;
      else if(specificUnit==='unit'||specificUnit==='pair')specificQuantity=p.tariffSpecificQuantity>0?p.tariffSpecificQuantity:p.qty;
      else if(specificUnit==='liter'||specificUnit==='gal')specificQuantity=finiteNonNegative(p.tariffSpecificQuantity,'La cantidad específica gravada del producto '+(i+1));
      if(Number(dutyComponents.specificAmount||0)>0&&!(specificQuantity>0))throw new Error('La subpartida del producto '+(i+1)+' tiene un componente específico '+specificUnit+'. Ingresa la cantidad específica gravada correspondiente; no se calculará ese tributo como si fuera solo un porcentaje.');
      const specificDuty=Number(dutyComponents.specificAmount||0)*specificQuantity;
      const duty=adValoremDuty+specificDuty;
      const fod=cif*fodinfaRate/100,special=cif*specialRate/100,ice=p.ice,other=p.other;
      // The generic additional rate is treated as a surcharge in the import VAT base.
      // Confirm its inclusion against the actual DAI for the tariff line and operation.
      const importVatBase=cif+duty+fod+(specialInVatBase?special:0)+ice+other;
      const decree530Applies=p.decree530Listed===true&&p.decree530EligibleConfirmed===true&&p.decree530DateApplicable===true&&p.decree530ConfirmedCode===p.decree530Code&&p.decree530Code===String(p.subpartida||'').replace(/\D/g,'')&&p.decree530ConfirmedDate===operationDate;
      const effectiveVatRate=decree530Applies?0:p.vat;
      const impVat=importVatBase*effectiveVatRate/100;
      const localExpense=localNet*share+logParts[i].net;
      const localExpenseVat=localVat*share+logParts[i].vat;
      const freightExpenseVat=freightVat*share;
      const cashLine=fob+(freight+insurance)*share+duty+fod+special+ice+other+impVat+localExpense+localExpenseVat+freightExpenseVat;
      const economic=cashLine-(vatCredit?(impVat+localExpenseVat+freightExpenseVat):0);
      return {...p,share,cif,duty,appliedDutyRate:dutyDecision.rate,appliedDutyComponents:dutyComponents,adValoremDuty,specificDuty,specificQuantity,specificUnit,appliedDutySource:dutyDecision.source,appliedDutyLabel:dutyDecision.sourceLabel,appliedDutyReason:dutyDecision.reason,usedPreferential:usePreferential,usedDecree530:decree530Applies,effectiveVatRate,fod,special,ice,other,importVatBase,impVat,localNet:localExpense,localTax:localExpenseVat,freightTax:freightExpenseVat,cash:cashLine,cost:economic/p.qty};
    });
    taxes=products.reduce((a,p)=>a+p.duty+p.fod+p.special+p.ice+p.other+p.impVat,0)+localVat+freightVat+logParts.reduce((a,x)=>a+x.vat,0);
    vatPaid=products.reduce((a,p)=>a+p.impVat+p.localTax+p.freightTax,0);
    cash=products.reduce((a,p)=>a+p.cash,0);
  }else{
    const purchaseTotal=safeItems.reduce((a,p)=>a+p.qty*p.unit,0);
    const expenseTotal=val('localExpenses'),expenseVat=val('localExpenseVat');
    const shares=purchaseTotal>0?safeItems.map(p=>p.qty*p.unit/purchaseTotal):safeItems.map(()=>1/safeItems.length);
    products=safeItems.map((p,i)=>{
      const purchase=p.qty*p.unit,allocation=shares[i],purchaseVat=purchase*p.vat/100;
      const localExpense=expenseTotal*allocation+logParts[i].net;
      const localExpenseVat=expenseVat*allocation+logParts[i].vat;
      const additionalTaxes=finiteNonNegative(p.ice,'El ICE del producto '+(i+1))+finiteNonNegative(p.other,'Los otros tributos del producto '+(i+1));
      const cashLine=purchase+purchaseVat+additionalTaxes+localExpense+localExpenseVat;
      const economic=cashLine-(vatCredit?(purchaseVat+localExpenseVat):0);
      return {...p,share:allocation,impVat:purchaseVat,ice:p.ice||0,other:p.other||0,additionalTaxes,localNet:localExpense,localTax:localExpenseVat,cash:cashLine,cost:economic/p.qty};
    });
    vatPaid=products.reduce((a,p)=>a+p.impVat+p.localTax,0);
    taxes=vatPaid+products.reduce((a,p)=>a+p.additionalTaxes,0);
    cash=products.reduce((a,p)=>a+p.cash,0);
  }

  const monetaryKeys=['unit','cif','duty','adValoremDuty','specificDuty','fod','special','ice','other','importVatBase','impVat','localNet','localTax','freightTax','cash','cost','additionalTaxes'];
  products=products.map(product=>{const rounded={...product};for(const key of monetaryKeys)if(rounded[key]!==undefined&&rounded[key]!==null)rounded[key]=roundMoney(rounded[key]);return rounded;});
  if(mode==='importacion'){
    taxes=roundMoney(products.reduce((sum,p)=>sum+p.duty+p.fod+p.special+p.ice+p.other+p.impVat+p.localTax+p.freightTax,0));
    vatPaid=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax+p.freightTax,0));
  }else{
    taxes=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax+p.additionalTaxes,0));
    vatPaid=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax,0));
  }
  cash=roundMoney(products.reduce((sum,p)=>sum+p.cash,0));
  const base=roundMoney(products.reduce((sum,p)=>sum+p.cost*p.qty,0));
  const results=products.map(p=>({...p,prices:['wholesale','occasional','retail'].map(key=>{
    const rate=cleanMargins[key];
    const net=roundMoney(method==='markup'?p.cost*(1+rate/100):p.cost/(1-rate/100));
    const vatAmount=roundMoney(net*rateSale/100),otherTaxAmount=roundMoney(net*rateOther/100);
    return {label:key,net,vat:vatAmount,otherTax:otherTaxAmount,gross:roundMoney(net+vatAmount+otherTaxAmount),profit:roundMoney(net-p.cost),actualMargin:net>0?roundMoney(100*(net-p.cost)/net):0};
  })}));
  const saleTaxes=roundMoney(results.reduce((sum,p)=>sum+p.prices.reduce((a,x)=>a+x.vat+x.otherTax,0)*p.qty,0));
  return {mode,base,taxes,vatPaid,cash,results,vatCredit,specialInVatBase,method,saleTaxes};
}
+integer+','+fraction;
}
function roundMoney(value){const n=Number(value)||0;return Math.round((n+Math.sign(n)*Number.EPSILON)*10000)/10000;}
function percentage(value,label){
  const n=finiteNonNegative(value,label);
  if(n>100) throw new Error(label+' no puede superar el 100%');
  return n;
}
function allocate(total,basis){
  const sum=basis.reduce((a,v)=>a+v,0);
  if(!(sum>0)) throw new Error('No se puede prorratear: la suma del criterio seleccionado es cero');
  return basis.map(v=>total*v/sum);
}

export function resolveAppliedDuty(product,{originCountry='',operationDate=''}={}){
  const code=String(product?.subpartida||'').replace(/\D/g,'');
  const usePreferential=product?.certificate===true
    &&product?.originRequirementsConfirmed===true
    &&product?.preferenceVerified===true
    &&product?.tariffReferenceStatus==='verified'
    &&product?.tariffVerifiedCode===code
    &&String(product?.tariffOriginCountry||'').trim().toUpperCase()===String(originCountry||'').trim().toUpperCase()
    &&product?.tariffOperationDate===operationDate
    &&Boolean(product?.tariffAgreementCode)
    &&product?.preferential!==null&&product?.preferential!==undefined
    &&Number.isFinite(Number(product?.preferential));
  if(usePreferential)return {source:'preferential',sourceLabel:'Preferencial TLC',rate:Number(product.preferential),components:product.tariffPreferentialComponents||{adValoremRate:Number(product.preferential),specificAmount:0,specificUnit:null},reason:'Preferencia verificada para esta subpartida, origen y fecha.'};
  if(product?.duty!==null&&product?.duty!==undefined&&product?.duty!==''){
    return {source:'normal',sourceLabel:'Normal · base TLC',rate:Number(product.duty),components:product.dutyManual?{...(product.tariffBaseComponents||{}),adValoremRate:Number(product.duty)}:(product.tariffBaseComponents||{adValoremRate:Number(product.duty),specificAmount:0,specificUnit:null}),reason:product?.preferenceVerified?'No se cumplieron todos los controles de aplicación TLC; se conserva el arancel normal.':'No hay preferencia TLC elegible para esta línea; se utiliza la tarifa normal base del TLC precargado.'};
  }
  return {source:'missing',sourceLabel:'Pendiente de tarifa normal',rate:null,reason:'No hay preferencia TLC aplicable ni arancel normal ingresado.'};
}

export function calculateEstimate({mode,items,logistics=[],costs={},vatCredit=true,specialInVatBase=false,saleVat=15,otherSaleTax=0,method='margin',margins={},originCountry='',operationDate=''}){
  if(!ALLOWED_MODES.has(mode)) throw new Error('Modalidad no válida');
  if(!Array.isArray(items)||items.length===0) throw new Error('Añade al menos un producto');
  if(!Array.isArray(logistics)) throw new Error('La lista de gastos logísticos no es válida');

  const safeItems=items.map((p,i)=>{
    const qty=finiteNonNegative(p.qty,'La cantidad del producto '+(i+1));
    const unit=finiteNonNegative(p.unit,'El costo unitario del producto '+(i+1));
    if(qty<=0) throw new Error('La cantidad del producto '+(i+1)+' debe ser mayor que cero');
    if(unit<=0) throw new Error('El costo unitario del producto '+(i+1)+' debe ser mayor que cero');
    return {
      ...p,qty,unit:roundMoney(unit),
      weight:finiteNonNegative(p.weight,'El peso total del producto '+(i+1)),
      volume:finiteNonNegative(p.volume,'El volumen total del producto '+(i+1)),
      duty:p.duty===null||p.duty===undefined||p.duty===''?null:percentage(p.duty,'El arancel normal del producto '+(i+1)),
      preferential:percentage(p.preferential,'El arancel preferencial del producto '+(i+1)),
      vat:percentage(p.vat??15,'El IVA del producto '+(i+1)),
      ice:roundMoney(finiteNonNegative(p.ice,'El ICE del producto '+(i+1))),
      other:roundMoney(finiteNonNegative(p.other,'Los otros tributos del producto '+(i+1)))
    };
  });

  const costKeys=['freight','freightVat','insurance','fodinfa','specialRate','local','localVat','otherLocal','localExpenses','localExpenseVat'];
  const cleanCosts=Object.fromEntries(costKeys.map(k=>[k,['fodinfa','specialRate'].includes(k)?finiteNonNegative(costs[k],'El valor '+k):roundMoney(finiteNonNegative(costs[k],'El valor '+k))]));
  const val=k=>cleanCosts[k]||0;
  const rateSale=percentage(saleVat,'El IVA de venta');
  const rateOther=percentage(otherSaleTax,'Los otros impuestos trasladados');
  if(!['margin','markup'].includes(method)) throw new Error('El método de precio no es válido');
  const cleanMargins=Object.fromEntries(['wholesale','occasional','retail'].map(k=>{
    const n=percentage(margins[k], 'El margen '+k);
    if(n>=100) throw new Error('El margen '+k+' debe ser menor que 100%');
    return [k,n];
  }));

  const fobTotal=safeItems.reduce((a,p)=>a+p.qty*p.unit,0);
  const fobShares=fobTotal>0?safeItems.map(p=>p.qty*p.unit/fobTotal):safeItems.map(()=>1/safeItems.length);
  const freight=mode==='importacion'?val('freight'):0;
  const insurance=mode==='importacion'?val('insurance'):0;
  const cifValues=safeItems.map((p,i)=>p.qty*p.unit+(freight+insurance)*fobShares[i]);
  const logParts=safeItems.map(()=>({net:0,vat:0}));

  for(let rowIndex=0;rowIndex<logistics.length;rowIndex++){
    const row=logistics[rowIndex]||{};
    const amount=roundMoney(finiteNonNegative(row.amount,'El importe del gasto logístico '+(rowIndex+1)));
    if(amount===0) continue;
    const rate=percentage(row.rate??15,'La tarifa IVA del gasto logístico '+(rowIndex+1));
    const treatment=row.treatment||'sin';
    if(!ALLOWED_TREATMENTS.has(treatment)) throw new Error('El tratamiento IVA del gasto logístico '+(rowIndex+1)+' no es válido');
    const proration=row.proration||'fob';
    if(!ALLOWED_PRORATION.has(proration)) throw new Error('El criterio de prorrateo del gasto logístico '+(rowIndex+1)+' no es válido');
    const base=treatment==='incluye'?amount/(1+rate/100):amount;
    const vat=treatment==='incluye'?amount-base:treatment==='mas'?base*rate/100:0;
    let basis;
    if(proration==='weight'){
      if(safeItems.some(p=>p.weight<=0)) throw new Error('Completa el peso total de todos los productos para prorratear el gasto '+(rowIndex+1)+' por peso');
      basis=safeItems.map(p=>p.weight);
    }else if(proration==='volume'){
      if(safeItems.some(p=>p.volume<=0)) throw new Error('Completa el volumen total de todos los productos para prorratear el gasto '+(rowIndex+1)+' por volumen');
      basis=safeItems.map(p=>p.volume);
    }else if(proration==='qty') basis=safeItems.map(p=>p.qty);
    else if(proration==='equal') basis=safeItems.map(()=>1);
    else if(proration==='cif') basis=mode==='importacion'?cifValues:safeItems.map(p=>p.qty*p.unit);
    else basis=safeItems.map(p=>p.qty*p.unit);
    const netParts=allocate(base,basis),vatParts=allocate(vat,basis);
    netParts.forEach((v,i)=>{logParts[i].net+=v;logParts[i].vat+=vatParts[i];});
  }

  let products=[],taxes=0,vatPaid=0,cash=0;
  if(mode==='importacion'){
    const fodinfaRate=percentage(val('fodinfa'),'FODINFA');
    const specialRate=percentage(val('specialRate'),'La tasa especial adicional');
    const localNet=val('local')+val('otherLocal'),localVat=val('localVat'),freightVat=val('freightVat');
    products=safeItems.map((p,i)=>{
      const fob=p.qty*p.unit,cif=cifValues[i],share=fobShares[i];
      const dutyDecision=resolveAppliedDuty(p,{originCountry,operationDate});
      const usePreferential=dutyDecision.source==='preferential';
      if(dutyDecision.rate===null)throw new Error('Ingresa el arancel normal del producto '+(i+1)+' cuando no corresponda aplicar una preferencia TLC verificada.');
      const dutyComponents=dutyDecision.components||{adValoremRate:dutyDecision.rate,specificAmount:0,specificUnit:null};
      if(dutyComponents.unsupported)throw new Error('La tarifa del producto '+(i+1)+' contiene una fórmula mixta no reconocida. No se calculará como porcentaje simple; valida todos sus componentes en el arancel oficial.');
      const adValoremRate=Number(dutyComponents.adValoremRate??dutyDecision.rate);
      const specificAmount=Number(dutyComponents.specificAmount??0);
      if(!Number.isFinite(adValoremRate)||adValoremRate<0||adValoremRate>100||!Number.isFinite(specificAmount)||specificAmount<0)throw new Error('La tarifa del producto '+(i+1)+' contiene componentes arancelarios inválidos.');
      const specificUnit=dutyComponents.specificUnit||null;
      if(specificAmount>0&&!['kg','gal','liter','unit','pair'].includes(specificUnit))throw new Error('La unidad del componente específico de la tarifa del producto '+(i+1)+' no está reconocida.');
      const adValoremDuty=cif*adValoremRate/100;
      let specificQuantity=0;
      if(specificUnit==='kg')specificQuantity=p.netWeight||0;
      else if(specificUnit==='unit'||specificUnit==='pair')specificQuantity=p.tariffSpecificQuantity>0?p.tariffSpecificQuantity:p.qty;
      else if(specificUnit==='liter'||specificUnit==='gal')specificQuantity=finiteNonNegative(p.tariffSpecificQuantity,'La cantidad específica gravada del producto '+(i+1));
      if(Number(dutyComponents.specificAmount||0)>0&&!(specificQuantity>0))throw new Error('La subpartida del producto '+(i+1)+' tiene un componente específico '+specificUnit+'. Ingresa la cantidad específica gravada correspondiente; no se calculará ese tributo como si fuera solo un porcentaje.');
      const specificDuty=Number(dutyComponents.specificAmount||0)*specificQuantity;
      const duty=adValoremDuty+specificDuty;
      const fod=cif*fodinfaRate/100,special=cif*specialRate/100,ice=p.ice,other=p.other;
      // The generic additional rate is treated as a surcharge in the import VAT base.
      // Confirm its inclusion against the actual DAI for the tariff line and operation.
      const importVatBase=cif+duty+fod+(specialInVatBase?special:0)+ice+other;
      const decree530Applies=p.decree530Listed===true&&p.decree530EligibleConfirmed===true&&p.decree530DateApplicable===true&&p.decree530ConfirmedCode===p.decree530Code&&p.decree530Code===String(p.subpartida||'').replace(/\D/g,'')&&p.decree530ConfirmedDate===operationDate;
      const effectiveVatRate=decree530Applies?0:p.vat;
      const impVat=importVatBase*effectiveVatRate/100;
      const localExpense=localNet*share+logParts[i].net;
      const localExpenseVat=localVat*share+logParts[i].vat;
      const freightExpenseVat=freightVat*share;
      const cashLine=fob+(freight+insurance)*share+duty+fod+special+ice+other+impVat+localExpense+localExpenseVat+freightExpenseVat;
      const economic=cashLine-(vatCredit?(impVat+localExpenseVat+freightExpenseVat):0);
      return {...p,share,cif,duty,appliedDutyRate:dutyDecision.rate,appliedDutyComponents:dutyComponents,adValoremDuty,specificDuty,specificQuantity,specificUnit,appliedDutySource:dutyDecision.source,appliedDutyLabel:dutyDecision.sourceLabel,appliedDutyReason:dutyDecision.reason,usedPreferential:usePreferential,usedDecree530:decree530Applies,effectiveVatRate,fod,special,ice,other,importVatBase,impVat,localNet:localExpense,localTax:localExpenseVat,freightTax:freightExpenseVat,cash:cashLine,cost:economic/p.qty};
    });
    taxes=products.reduce((a,p)=>a+p.duty+p.fod+p.special+p.ice+p.other+p.impVat,0)+localVat+freightVat+logParts.reduce((a,x)=>a+x.vat,0);
    vatPaid=products.reduce((a,p)=>a+p.impVat+p.localTax+p.freightTax,0);
    cash=products.reduce((a,p)=>a+p.cash,0);
  }else{
    const purchaseTotal=safeItems.reduce((a,p)=>a+p.qty*p.unit,0);
    const expenseTotal=val('localExpenses'),expenseVat=val('localExpenseVat');
    const shares=purchaseTotal>0?safeItems.map(p=>p.qty*p.unit/purchaseTotal):safeItems.map(()=>1/safeItems.length);
    products=safeItems.map((p,i)=>{
      const purchase=p.qty*p.unit,allocation=shares[i],purchaseVat=purchase*p.vat/100;
      const localExpense=expenseTotal*allocation+logParts[i].net;
      const localExpenseVat=expenseVat*allocation+logParts[i].vat;
      const additionalTaxes=finiteNonNegative(p.ice,'El ICE del producto '+(i+1))+finiteNonNegative(p.other,'Los otros tributos del producto '+(i+1));
      const cashLine=purchase+purchaseVat+additionalTaxes+localExpense+localExpenseVat;
      const economic=cashLine-(vatCredit?(purchaseVat+localExpenseVat):0);
      return {...p,share:allocation,impVat:purchaseVat,ice:p.ice||0,other:p.other||0,additionalTaxes,localNet:localExpense,localTax:localExpenseVat,cash:cashLine,cost:economic/p.qty};
    });
    vatPaid=products.reduce((a,p)=>a+p.impVat+p.localTax,0);
    taxes=vatPaid+products.reduce((a,p)=>a+p.additionalTaxes,0);
    cash=products.reduce((a,p)=>a+p.cash,0);
  }

  const monetaryKeys=['unit','cif','duty','adValoremDuty','specificDuty','fod','special','ice','other','importVatBase','impVat','localNet','localTax','freightTax','cash','cost','additionalTaxes'];
  products=products.map(product=>{const rounded={...product};for(const key of monetaryKeys)if(rounded[key]!==undefined&&rounded[key]!==null)rounded[key]=roundMoney(rounded[key]);return rounded;});
  if(mode==='importacion'){
    taxes=roundMoney(products.reduce((sum,p)=>sum+p.duty+p.fod+p.special+p.ice+p.other+p.impVat+p.localTax+p.freightTax,0));
    vatPaid=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax+p.freightTax,0));
  }else{
    taxes=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax+p.additionalTaxes,0));
    vatPaid=roundMoney(products.reduce((sum,p)=>sum+p.impVat+p.localTax,0));
  }
  cash=roundMoney(products.reduce((sum,p)=>sum+p.cash,0));
  const base=roundMoney(products.reduce((sum,p)=>sum+p.cost*p.qty,0));
  const results=products.map(p=>({...p,prices:['wholesale','occasional','retail'].map(key=>{
    const rate=cleanMargins[key];
    const net=roundMoney(method==='markup'?p.cost*(1+rate/100):p.cost/(1-rate/100));
    const vatAmount=roundMoney(net*rateSale/100),otherTaxAmount=roundMoney(net*rateOther/100);
    return {label:key,net,vat:vatAmount,otherTax:otherTaxAmount,gross:roundMoney(net+vatAmount+otherTaxAmount),profit:roundMoney(net-p.cost),actualMargin:net>0?roundMoney(100*(net-p.cost)/net):0};
  })}));
  const saleTaxes=roundMoney(results.reduce((sum,p)=>sum+p.prices.reduce((a,x)=>a+x.vat+x.otherTax,0)*p.qty,0));
  return {mode,base,taxes,vatPaid,cash,results,vatCredit,specialInVatBase,method,saleTaxes};
}
