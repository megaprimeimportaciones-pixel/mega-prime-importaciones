export function calculateEstimate({mode,items,logistics=[],costs={},vatCredit=true,saleVat=15,otherSaleTax=0,method='margin',margins={}}){
  if(!['importacion','compra_local'].includes(mode)) throw new Error('Modalidad no válida');
  if(!Array.isArray(items)||items.length===0) throw new Error('Añade al menos un producto');
  const safeItems=items.map((p,i)=>{const qty=Number(p.qty),unit=Number(p.unit);if(!Number.isFinite(qty)||qty<=0)throw new Error('La cantidad del producto '+(i+1)+' debe ser mayor que cero');if(!Number.isFinite(unit)||unit<0)throw new Error('El costo unitario no puede ser negativo');return {...p,qty,unit};});
  const val=(k)=>Math.max(0,Number(costs[k])||0),pct=(v)=>Math.min(100,Math.max(0,Number(v)||0)),rateSale=Math.min(100,Math.max(0,Number(saleVat)||0)),rateOther=Math.min(100,Math.max(0,Number(otherSaleTax)||0));
  let products=[],taxes=0,vatPaid=0,cash=0;
  const logParts=safeItems.map(()=>({net:0,vat:0}));
  for(const row of logistics){const amount=Math.max(0,Number(row.amount)||0),rate=pct(row.rate),base=row.treatment==='incluye'?amount/(1+rate/100):amount,vat=row.treatment==='incluye'?amount-base:row.treatment==='mas'?base*rate/100:0;let basis=safeItems.map(p=>row.proration==='qty'?p.qty:row.proration==='weight'?Number(p.weight)||0:row.proration==='volume'?Number(p.volume)||0:row.proration==='equal'?1:row.proration==='cif'?(p.qty*p.unit+((val('freight')+val('insurance'))*(p.qty*p.unit/Math.max(1,safeItems.reduce((a,z)=>a+z.qty*z.unit,0))))):p.qty*p.unit);let total=basis.reduce((a,v)=>a+v,0);if(total<=0){basis=safeItems.map(p=>p.qty*p.unit);total=basis.reduce((a,v)=>a+v,0);}if(total<=0){basis=safeItems.map(()=>1);total=basis.length;}basis.forEach((v,i)=>{logParts[i].net+=base*v/total;logParts[i].vat+=vat*v/total;});}
  if(mode==='importacion'){
    const fobTotal=safeItems.reduce((a,p)=>a+p.qty*p.unit,0);
    const share=p=>fobTotal>0?(p.qty*p.unit)/fobTotal:1/safeItems.length;
    const freight=val('freight'),insurance=val('insurance'),freightVat=val('freightVat');
    const localNet=val('local')+val('otherLocal'),localVat=val('localVat'),fodinfaRate=pct(val('fodinfa')),specialRate=pct(val('specialRate'));
    products=safeItems.map(p=>{
      const allocation=share(p),fob=p.qty*p.unit,cif=fob+(freight+insurance)*allocation;
      const duty=cif*pct(p.certificate?p.preferential:p.duty)/100;
      const fod=cif*fodinfaRate/100,special=cif*specialRate/100,ice=valLine(p.ice),other=valLine(p.other);
      const importVatBase=cif+duty+fod+ice+other,impVat=importVatBase*pct(p.vat)/100;
      const localExpense=localNet*allocation+logParts[safeItems.indexOf(p)].net,localExpenseVat=localVat*allocation+logParts[safeItems.indexOf(p)].vat,freightExpenseVat=freightVat*allocation;
      const cashLine=fob+(freight+insurance)*allocation+duty+fod+special+ice+other+impVat+localExpense+localExpenseVat+freightExpenseVat;
      const economic=cashLine-(vatCredit?(impVat+localExpenseVat+freightExpenseVat):0);
      return {...p,share:allocation,cif,duty,fod,special,ice,other,impVat,localNet:localExpense,localTax:localExpenseVat,freightTax:freightExpenseVat,cash:cashLine,cost:economic/p.qty};
    });
    taxes=products.reduce((a,p)=>a+p.duty+p.fod+p.special+p.ice+p.other+p.impVat,0)+localVat+freightVat+logParts.reduce((s,x)=>s+x.vat,0);
    vatPaid=products.reduce((a,p)=>a+p.impVat+p.localTax+p.freightTax,0);
    cash=products.reduce((a,p)=>a+p.cash,0);
  }else{
    const purchaseTotal=safeItems.reduce((a,p)=>a+p.qty*p.unit,0),expenseTotal=val('localExpenses'),expenseVat=val('localExpenseVat');
    const share=p=>purchaseTotal>0?(p.qty*p.unit)/purchaseTotal:1/safeItems.length;
    products=safeItems.map(p=>{
      const purchase=p.qty*p.unit,allocation=share(p),purchaseVat=purchase*pct(p.vat)/100;
      const localExpense=expenseTotal*allocation+logParts[safeItems.indexOf(p)].net,localExpenseVat=expenseVat*allocation+logParts[safeItems.indexOf(p)].vat;
      const cashLine=purchase+purchaseVat+localExpense+localExpenseVat;
      const economic=cashLine-(vatCredit?(purchaseVat+localExpenseVat):0);
      return {...p,share:allocation,impVat:purchaseVat,localNet:localExpense,localTax:localExpenseVat,cash:cashLine,cost:economic/p.qty};
    });
    vatPaid=products.reduce((a,p)=>a+p.impVat+p.localTax,0);taxes=vatPaid;cash=products.reduce((a,p)=>a+p.cash,0);
  }
  const base=products.reduce((a,p)=>a+p.cost*p.qty,0);
  const results=products.map(p=>({...p,prices:['wholesale','occasional','retail'].map(key=>{
    const rate=Math.min(99.99,pct(margins[key])),net=method==='markup'?p.cost*(1+rate/100):p.cost/(1-rate/100);
    const vatAmount=net*rateSale/100,otherTaxAmount=net*rateOther/100;
    return {label:key,net,vat:vatAmount,otherTax:otherTaxAmount,gross:net+vatAmount+otherTaxAmount,profit:net-p.cost,actualMargin:net>0?100*(net-p.cost)/net:0};
  })}));
  return {mode,base,taxes,vatPaid,cash,results,vatCredit,method,saleTaxes:results.reduce((sum,p)=>sum+p.prices.reduce((s,x)=>s+x.vat+x.otherTax,0)*p.qty,0)};
}
function valLine(v){return Math.max(0,Number(v)||0);}
