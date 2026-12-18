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
  return String(value ?? '').trim().toLowerCase().normalize('NFD')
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
  } else if (comma >= 0) {
    const decimals = raw.length - comma - 1;
    raw = decimals > 0 && decimals <= 4 ? raw.replace(',', '.') : raw.replace(/,/g, '');
  } else if (dot >= 0) {
    const decimals = raw.length - dot - 1;
    if (decimals > 4) raw = raw.replace(/\./g, '');
  }
  const result = Number(raw);
  if (!Number.isFinite(result)) throw new Error(label + ' no es un número válido: ' + value);
  return result;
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
    const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    for (let rowIndex = 0; rowIndex < Math.min(matrix.length, 20); rowIndex++) {
      const score = scoreHeader(matrix[rowIndex] || []);
      if (score > (best?.score ?? -1)) best = { sheet, sheetName, headerRow: rowIndex, score };
    }
  }
  if (!best) throw new Error('No se encontró una hoja con encabezados de productos, cantidad y precio. Revisa la plantilla.');
  return best;
}

function cell(row, aliases) {
  for (const alias of aliases) {
    const key = normalizeImportHeader(alias);
    if (Object.prototype.hasOwnProperty.call(row, key) && row[key] !== '') return row[key];
  }
  return undefined;
}

function textCell(row, aliases) {
  const value = cell(row, aliases);
  return value === undefined || value === null ? '' : String(value).trim();
}

export function mapProductRows(rows, mode = 'importacion') {
  const local = mode === 'compra_local';
  const imported = [];
  rows.forEach((sourceRow, index) => {
    const row = Object.fromEntries(Object.entries(sourceRow).map(([key, value]) => [normalizeImportHeader(key), value]));
    const sku = textCell(row, HEADER_ALIASES.sku);
    const name = textCell(row, HEADER_ALIASES.name);
    const qtyRaw = cell(row, HEADER_ALIASES.qty);
    const unitRaw = cell(row, HEADER_ALIASES.unit);
    const subpartida = local ? '' : textCell(row, HEADER_ALIASES.subpartida).replace(/\\D/g,'');
    const active = Boolean(sku || name || subpartida || (qtyRaw !== undefined && qtyRaw !== '') || (unitRaw !== undefined && unitRaw !== ''));
    if (!active) return;
    if (qtyRaw === undefined || qtyRaw === '') throw new Error('Fila ' + (index + 2) + ': falta Cantidad comercial.');
    if (unitRaw === undefined || unitRaw === '') throw new Error('Fila ' + (index + 2) + ': falta FOB / precio unitario.');
    if (!name) throw new Error('Fila ' + (index + 2) + ': falta Producto / descripción. No se asignará un nombre genérico.');
    const n = (key, fallback = 0) => parseImportNumber(cell(row, HEADER_ALIASES[key]), fallback, 'Fila ' + (index + 2) + ' · ' + key);
    const certificate = textCell(row, HEADER_ALIASES.certificate).toLowerCase();
    imported.push({
      sku, name,
      acquisitionType: local ? 'Compra local' : (textCell(row, HEADER_ALIASES.acquisitionType) || 'Importado'),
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
      vat: n('vat', 15),
      ice: n('ice'),
      other: n('other')
    });
  });
  if (!imported.length) throw new Error('No se encontraron productos. Completa al menos una fila con nombre, cantidad y precio.');
  if (imported.some(p => !Number.isFinite(p.qty) || p.qty <= 0 || !Number.isFinite(p.unit) || p.unit <= 0
    || ![p.vat,p.ice,p.other,p.weight,p.netWeight,p.packages,p.fobPerPackage,p.volume,p.preferential].every(Number.isFinite) || (!local && p.duty!==null && !Number.isFinite(p.duty)))) {
    throw new Error('Hay valores numéricos no válidos. Revisa cantidades, precios, IVA y tributos.');
  }
  if (!local && imported.some(p => p.subpartida && !/^(?:\d{6}|\d{10})$/.test(p.subpartida.replace(/\D/g,'')))) {
    throw new Error('Cada código debe contener 6 dígitos de partida o 10 dígitos de subpartida nacional. Para calcular tarifas se requiere el código nacional de 10 dígitos.');
  }
  return imported;
}

export function parseProductWorkbook(XLSX, workbook, mode = 'importacion') {
  const selected = selectProductWorksheet(XLSX, workbook);
  const rows = XLSX.utils.sheet_to_json(selected.sheet, { range: selected.headerRow, defval: '', raw: false, cellDates: false, dateNF: 'dd/mm/yyyy' });
  const headers = Object.keys(rows[0] || {}).map(normalizeImportHeader);
  const isLocalTemplate = selected.sheetName.toLowerCase().includes('compra local') || headers.includes('precio_neto_unitario_usd');
  if (mode === 'compra_local' && !isLocalTemplate && headers.some(k => ['subpartida','arancel_normal_pct','certificado_origen'].includes(k))) {
    throw new Error('Seleccionaste Compra local, pero el archivo corresponde a una plantilla de importación. Descarga la plantilla de compra local.');
  }
  if (mode === 'importacion' && isLocalTemplate) {
    throw new Error('Seleccionaste Importación, pero el archivo corresponde a una plantilla de compra local.');
  }
  if (selected.sheetName.toLowerCase().includes('rentabilidad') || headers.includes('costo_unitario')
    || headers.some(k => ['mayorista_neto','eventual_neto','pvp_neto','mayorista_margen_real_pct'].includes(k))) {
    throw new Error('El archivo es un reporte de resultados, no una plantilla de carga. Descarga la plantilla correspondiente a la modalidad seleccionada.');
  }
  return { sheetName: selected.sheetName, headerRow: selected.headerRow, products: mapProductRows(rows, mode) };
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
