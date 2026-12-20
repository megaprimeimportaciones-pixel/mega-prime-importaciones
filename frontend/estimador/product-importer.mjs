const HEADER_ALIASES = {
  sku: ['codigo_sku','sku','codigo'],
  name: ['producto','producto_descripcion','producto_descripcion_comercial','descripcion','descripcion_producto','nombre','product','product_description','description'],
  acquisitionType: ['tipo_adquisicion','tipo_de_adquisicion','tipo_adquisicion_producto'],
  subpartida: ['subpartida','subpartida_10_digitos','partida','codigo_hs','codigo_arancelario'],
  qty: ['cantidad','cantidad_comercial','quantity'],
  unitLabel: ['unidad','unidad_comercial','unit'],
  packages: ['numero_paquetes','numero_de_paquetes','paquetes','packages'],
  unit: ['costo_unitario_usd','costo_unitario','fob_unitario_usd','fob_unitario','precio_fob_unitario_usd','precio_neto_unitario_usd','precio_neto_unitario','net_unit_price','net_price','precio_unitario','precio_unitario_usd','unit'],
  fobPerPackage: ['fob_por_paquete_usd','fob_por_paquete'],
  weight: ['peso_bruto_total_kg','peso_total_kg','peso_kg'],
  netWeight: ['peso_neto_total_kg','peso_neto'],
  volume: ['volumen_total_m3','volumen_m3'],
  duty: ['arancel_normal_pct','arancel_general_pct','arancel_general','arancel_normal'],
  preferential: ['arancel_preferencial_pct','arancel_preferencial'],
  certificate: ['certificado_origen','certificado_de_origen','certificado_origen_si_no'],
  vat: ['iva_pct','iva_compra_pct','iva_compra','iva'],
  ice: ['ice_total_linea_usd','ice_total_linea','ice'],
  other: ['otros_tributos_linea_usd','otros_tributos_linea','otros_tributos']
};

export function normalizeImportHeader(value) {
  return String(value ?? '').trim().toLowerCase().normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

export function parseImportNumber(value, fallback = 0, label = 'valor') {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'number') {
    if (Number.isFinite(value)) return value;
    throw new Error(label + ' no es un número válido.');
  }
  let raw = String(value).trim().replace(/[\s\u00a0$]/g, '');
  if (!raw) return fallback;
  raw = raw.replace(/\.$/, '').replace(/,$/, '');
  const comma = raw.lastIndexOf(','), dot = raw.lastIndexOf('.');
  if (comma >= 0 && dot >= 0) {
    if (comma > dot) raw = raw.replace(/\./g, '').replace(',', '.');
    else raw = raw.replace(/,/g, '');
  } else if (/^\d{1,3}([.,])\d{3}(?:\1\d{3})+$/.test(raw)) {
    raw = raw.replace(/[.,]/g, '');
  } else if (comma >= 0) {
    raw = raw.replace(',', '.');
  }
  const result = Number(raw);
  if (!Number.isFinite(result)) throw new Error(label + ' no es un número válido: ' + value);
  return result;
}

// Las tasas están expresadas en puntos porcentuales. SheetJS con raw:false
// entrega "15%" si Excel guarda 0,15 en una celda con formato porcentaje.
export function parseImportRate(value, fallback, label) {
  const text = String(value ?? '').trim();
  if (!text) return fallback;
  const rate = parseImportNumber(text.replace(/%$/, ''), NaN, label);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    throw new Error(label + ' debe estar entre 0 y 100 %.');
  }
  return rate;
}

function scoreHeader(row) {
  const keys = row.map(normalizeImportHeader).filter(Boolean);
  const has = aliases => aliases.some(alias => keys.includes(alias));
  const name = has(HEADER_ALIASES.name), sku = has(HEADER_ALIASES.sku);
  const qty = has(HEADER_ALIASES.qty), unit = has(HEADER_ALIASES.unit);
  if ((!name && !sku) || (!qty && !unit)) return -1;
  return (name ? 12 : 0) + (sku ? 5 : 0) + (qty ? 4 : 0) + (unit ? 3 : 0)
    + (has(HEADER_ALIASES.subpartida) ? 2 : 0)
    + (has(HEADER_ALIASES.acquisitionType) ? 1 : 0);
}

export function selectProductWorksheet(XLSX, workbook) {
  let best = null;
  for (const sheetName of workbook.SheetNames || []) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet || ['ejemplo','instrucciones'].includes(normalizeImportHeader(sheetName))) continue;
    // Para identificar la plantilla basta con las primeras 20 filas utilizadas.
    const range = sheet['!ref'] ? XLSX.utils.decode_range(sheet['!ref']) : undefined;
    if (range) range.e.r = Math.min(range.e.r, range.s.r + 19);
    const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', range });
    for (let rowIndex = 0; rowIndex < Math.min(matrix.length, 20); rowIndex++) {
      const score = scoreHeader(matrix[rowIndex] || []);
      if (score > (best?.score ?? -1)) best = { sheet, sheetName, headerRow: rowIndex + (range?.s.r ?? 0), score };
    }
  }
  if (!best) throw new Error('No se encontró una hoja con encabezados de productos, cantidad y precio. Revisa la plantilla.');
  return best;
}

function cell(row, aliases) {
  for (const key of aliases) {
    if (Object.hasOwn(row, key) && row[key] != null && String(row[key]).trim() !== '') return row[key];
  }
  return undefined;
}

function textCell(row, aliases) {
  const value = cell(row, aliases);
  return value === undefined || value === null ? '' : String(value).trim();
}

export function mapProductRows(rows, mode = 'importacion', defaultVat = 15) {
  const local = mode === 'compra_local';
  const imported = [];
  rows.forEach((sourceRow, index) => {
    const row = Object.fromEntries(Object.entries(sourceRow).map(([key, value]) => [normalizeImportHeader(key), value]));
    const sku = textCell(row, HEADER_ALIASES.sku);
    const name = textCell(row, HEADER_ALIASES.name);
    const qtyRaw = cell(row, HEADER_ALIASES.qty);
    const unitRaw = cell(row, HEADER_ALIASES.unit);
    const subpartida = local ? '' : textCell(row, HEADER_ALIASES.subpartida).replace(/[\s.-]/g,'');
    const active = Boolean(sku || name || subpartida || (qtyRaw !== undefined && qtyRaw !== '') || (unitRaw !== undefined && unitRaw !== ''));
    if (!active) return;
    const line = 'Fila ' + ((sourceRow.__rowNum__ ?? index + 1) + 1);
    if (qtyRaw === undefined) throw new Error(line + ': falta Cantidad comercial.');
    if (unitRaw === undefined) throw new Error(line + ': falta FOB / precio unitario.');
    if (!name) throw new Error(line + ': falta Producto / descripción. No se asignará un nombre genérico.');
    const declared = normalizeImportHeader(textCell(row, HEADER_ALIASES.acquisitionType));
    const matches = local ? ['nacional','compra_local','local','compra_nacional'] : ['importado','importada','importacion'];
    if (declared && !matches.includes(declared)) throw new Error(line + ': el tipo de adquisición no corresponde a la modalidad seleccionada. Separa las compras locales de las importaciones.');
    const n = (key, fallback = 0) => {
      const value = cell(row, HEADER_ALIASES[key]), label = line + ' · ' + key;
      return ['duty','preferential','vat'].includes(key) ? parseImportRate(value, fallback, label) : parseImportNumber(value, fallback, label);
    };
    const certificate = textCell(row, HEADER_ALIASES.certificate).toLowerCase();
    imported.push({
      sku, name,
      acquisitionType: local ? 'Compra local' : 'Importado',
      subpartida,
      qty: n('qty', 1),
      unitLabel: textCell(row, HEADER_ALIASES.unitLabel) || 'unidad',
      packages: local ? 0 : n('packages'),
      unit: n('unit'),
      fobPerPackage: local ? 0 : n('fobPerPackage'),
      weight: local ? 0 : n('weight'),
      grossWeight: local ? 0 : n('weight'),
      netWeight: local ? 0 : n('netWeight'),
      volume: local ? 0 : n('volume'),
      duty: local ? 0 : (cell(row, HEADER_ALIASES.duty) === undefined ? null : n('duty')),
      dutyManual: !local && cell(row, HEADER_ALIASES.duty) !== undefined && cell(row, HEADER_ALIASES.duty) !== '',
      preferential: local ? 0 : n('preferential'),
      certificate: !local && ['si','sí','true','1','yes'].includes(certificate),
      vat: n('vat', defaultVat),
      ice: n('ice'),
      other: n('other')
    });
  });
  if (!imported.length) throw new Error('No se encontraron productos. Completa al menos una fila con nombre, cantidad y precio.');
  if (imported.some(p => !Number.isFinite(p.qty) || p.qty <= 0 || !Number.isFinite(p.unit) || p.unit <= 0
    || ![p.vat,p.ice,p.other,p.weight,p.netWeight,p.packages,p.fobPerPackage,p.volume,p.preferential].every(Number.isFinite) || (!local && p.duty!==null && !Number.isFinite(p.duty)))) {
    throw new Error('Hay valores numéricos no válidos. Revisa cantidades, precios, IVA y tributos.');
  }
  if (!local && imported.some(p => p.subpartida && !/^(?:\d{6}|\d{10})$/.test(p.subpartida))) {
    throw new Error('Cada código debe contener 6 dígitos de partida o 10 dígitos de subpartida nacional. Para calcular tarifas se requiere el código nacional de 10 dígitos.');
  }
  return imported;
}

export function parseProductWorkbook(XLSX, workbook, mode = 'importacion', defaultVat = 15) {
  const selected = selectProductWorksheet(XLSX, workbook);
  const rows = XLSX.utils.sheet_to_json(selected.sheet, { range: selected.headerRow, defval: '', raw: false, cellDates: false, dateNF: 'dd/mm/yyyy' });
  const headers = Object.keys(rows[0] || {}).map(normalizeImportHeader);
  const isLocalTemplate = selected.sheetName.toLowerCase().includes('compra local') || headers.some(k => ['precio_neto_unitario_usd','precio_neto_unitario','net_unit_price','net_price'].includes(k));
  if (mode === 'compra_local' && headers.some(k => [...HEADER_ALIASES.subpartida,...HEADER_ALIASES.duty,...HEADER_ALIASES.certificate,'fob_unitario','fob_unitario_usd','precio_fob_unitario_usd'].includes(k))) {
    throw new Error('Seleccionaste Compra local, pero el archivo corresponde a una plantilla de importación. Descarga la plantilla de compra local.');
  }
  if (mode === 'importacion' && isLocalTemplate) {
    throw new Error('Seleccionaste Importación, pero el archivo corresponde a una plantilla de compra local.');
  }
  if (selected.sheetName.toLowerCase().includes('rentabilidad') || headers.includes('costo_unitario')
    || headers.some(k => ['mayorista_neto','eventual_neto','pvp_neto','mayorista_margen_real_pct'].includes(k))) {
    throw new Error('El archivo es un reporte de resultados, no una plantilla de carga. Descarga la plantilla correspondiente a la modalidad seleccionada.');
  }
  return { sheetName: selected.sheetName, headerRow: selected.headerRow, products: mapProductRows(rows, mode, defaultVat) };
}


export function createProductSku(existingSkus = [], now = new Date(), random = Math.random) {
  const date = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10).replace(/-/g, '');
  const used = new Set(Array.from(existingSkus || []).map(value => String(value || '').trim().toUpperCase()).filter(Boolean));
  const seed = Math.floor(random() * 2176782336);
  for (let attempt = 0; attempt < 1000; attempt++) {
    const suffix = ((seed + attempt) % 2176782336).toString(36).toUpperCase().padStart(6, '0').slice(-6);
    const sku = 'MPI-' + date + '-' + suffix;
    if (!used.has(sku)) return sku;
  }
  throw new Error('No se pudo generar un código SKU único. Inténtalo nuevamente.');
}
