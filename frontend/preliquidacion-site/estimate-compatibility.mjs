// El historial, los respaldos y los borradores se leen sin modificar su origen.
// Retirar los campos ya convertidos evita que se sumen de nuevo al reabrir.
export function normalizeEstimate(payload) {
  if (!payload || !Array.isArray(payload.items)) {
    throw new Error('El expediente no contiene una lista de productos válida.');
  }
  const mode = payload.mode || 'importacion';
  if (!['importacion','compra_local'].includes(mode)) throw new Error('Modalidad de expediente no válida.');
  const {specialInVatBase, ...data} = payload;
  const {freightVat, local, localVat, otherLocal, specialRate, ...costs} = payload.costs || {};
  const originalEstimator = !payload.insurance?.mode && !Array.isArray(payload.customSurcharges)
    && (specialInVatBase !== undefined || freightVat !== undefined || specialRate !== undefined);
  const preservePrecision = payload.preservePrecision === true || originalEstimator;
  const copyRows = rows => Array.isArray(rows) ? rows.map(row => ({...row})) : [];
  const logistics = copyRows(payload.logistics);
  const customSurcharges = copyRows(payload.customSurcharges);
  const result = {...data, mode, costs, logistics, customSurcharges, preservePrecision,
    items:copyRows(payload.items), payments:copyRows(payload.payments), insurance:null};
  if (mode === 'compra_local') return result;

  function amount(value, label) {
    const n = Number(value ?? 0);
    if (!Number.isFinite(n) || n < 0) throw new Error('Importe no válido en el expediente. Revisa '+label+'.');
    return n;
  }
  // Cada rubro original se reparte por FOB. Un IVA registrado por separado
  // conserva su importe y no genera ningún IVA adicional.
  for (const [name, value, treatment] of [
    ['Gastos de nacionalización', local, 'sin'],
    ['Otros gastos locales', otherLocal, 'sin'],
    ['IVA de gastos locales', localVat, 'iva'],
    ['IVA del flete', freightVat, 'iva']
  ]) {
    const n = amount(value, name);
    if (n) logistics.push({name:name+' (expediente anterior)', amount:n, rate:0, treatment, proration:'fob'});
  }
  const rate = amount(specialRate, 'la tasa adicional');
  if (rate && !customSurcharges.length) {
    customSurcharges.push({name:'Recargo aduanero anterior', type:'percent_cif', amount:rate,
      proration:'cif', includeInVatBase:specialInVatBase === true});
  }

  const policy = payload.insurance;
  if (policy?.mode) {
    if (!['usd','percent','presumptive'].includes(policy.mode)) throw new Error('Modalidad de seguro no válida.');
    result.insurance = {mode:policy.mode, value:policy.mode === 'presumptive' ? 1 : amount(policy.value,'el seguro')};
  } else if (costs.insurance != null) {
    // Un seguro manual de cero no equivale a seleccionar el seguro automático.
    result.insurance = {mode:'usd', value:amount(costs.insurance,'el seguro')};
  } else {
    result.insurance = {mode:'presumptive', value:1};
  }
  return result;
}
