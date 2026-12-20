/* Fichas técnicas. Solo se reempaquetan objetos y se comprimen bytes sin filtro.
   El panel conserva el archivo original ante cualquier error o duda. */
'use strict';

function check(ok) {
  if (!ok) throw new Error('Conservar PDF original');
}

function inspectLayout(buffer) {
  check(buffer instanceof ArrayBuffer && buffer.byteLength <= 10 * 1024 * 1024);
  // Un carácter por byte para comprobar el desplazamiento de la tabla xref.
  const text = new TextDecoder('latin1').decode(buffer);
  check(/^%PDF-1\.[0-7][\r\n]/.test(text));
  const end = /startxref\s+(\d+)\s+%%EOF\s*$/.exec(text);
  check(end && text.indexOf('startxref') === end.index &&
        text.indexOf('%%EOF') === text.lastIndexOf('%%EOF'));
  const xref = text.slice(Number(end[1]), end.index);
  check(/^xref\s/.test(xref));
  const trailer = /\btrailer\s*<<([\s\S]*?)>>\s*$/.exec(xref);
  check(trailer && /\/Root\s+\d+\s+0\s+R\b/.test(trailer[1]));
  check(!trailer[1].replace(/\/(Root|Info)\s+\d+\s+0\s+R\b|\/Size\s+\d+\b|\/ID\s*\[\s*<[a-f\d]+>\s*<[a-f\d]+>\s*\]/gi, '').trim());
  const count = (xref.slice(0, trailer.index).match(/\b\d{10}\s+\d{5}\s+n\b/g) || []).length;
  check(count > 0 && count <= 6000);
  // No descomprimir contenedores de objetos provenientes de terceros.
  check(!/\/(?:ObjStm|XRef|XRefStm|Encrypt|Linearized|Prev|ByteRange|DocMDP|AcroForm|XFA|Sig|JavaScript|EmbeddedFiles?)\b/.test(
    text.replace(/#([a-f\d]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))));
  return count;
}

const restricted = new Set(('Encrypt Crypt Linearized Prev XRef XRefStm ObjStm Sig SigFlags ByteRange Perms DocMDP FieldMDP DocTimeStamp DSS ' +
  'AcroForm XFA Widget Annot OpenAction AA JS JavaScript Launch RichMedia EmbeddedFile EmbeddedFiles Filespec EF AF ' +
  'Collection Names Metadata OutputIntents StructTreeRoot PieceInfo Outlines OCProperties Extensions').split(' '));
const types = new Set('Catalog Pages Page Font FontDescriptor Encoding XObject ExtGState CMap Group Pattern Shading'.split(' '));
const catalogKeys = new Set('Type Pages Lang Version PageLayout PageMode'.split(' '));

function inspectObjects(lib, doc, objects) {
  const { PDFName, PDFDict, PDFArray, PDFRawStream, PDFRef, PDFInvalidObject, PDFNumber } = lib;
  const key = PDFName.of;
  const context = doc.context;
  check(!doc.isEncrypted && !context.trailerInfo.Encrypt);
  check(doc.catalog.keys().every(k => catalogKeys.has(k.decodeText())));
  let budget = 160000;
  function visit(value, depth = 0) {
    check(--budget >= 0 && depth <= 40 && !(value instanceof PDFInvalidObject));
    if (value instanceof PDFName) check(!restricted.has(value.decodeText()));
    if (value instanceof PDFRef) check(context.lookup(value) !== undefined);
    if (value instanceof PDFArray) value.asArray().forEach(item => visit(item, depth + 1));
    if (value instanceof PDFRawStream) {
      const dict = value.dict;
      const length = dict.get(key('Length'));
      check(length instanceof PDFNumber && length.asNumber() === value.getContents().length);
      check(!dict.has(key('F')) && !dict.has(key('FFilter')) && !dict.has(key('FDecodeParms')));
      if (dict.has(key('Filter'))) {
        const filter = dict.get(key('Filter'));
        check(filter instanceof PDFName && ['FlateDecode', 'DCTDecode', 'ASCII85Decode', 'ASCIIHexDecode'].includes(filter.decodeText()));
      } else check(!dict.has(key('DecodeParms')));
      visit(dict, depth + 1);
    }
    if (value instanceof PDFDict) {
      for (const [k, item] of value.entries()) {
        const name = k.decodeText();
        check(!restricted.has(name));
        if (name === 'Type') check(item instanceof PDFName && types.has(item.decodeText()));
        if (name === 'Annots') check(item instanceof PDFArray && item.size() === 0);
        visit(item, depth + 1);
      }
    }
  }
  for (const [ref, obj] of objects) {
    check(ref.generationNumber === 0);
    visit(obj);
  }
}

function equalBytes(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; ++i) if (a[i] !== b[i]) return false;
  return true;
}

async function optimize(buffer) {
  const count = inspectLayout(buffer);
  if (!self.PDFLib) importScripts('./vendor/pdf-lib-1.17.1.min.js');
  const lib = self.PDFLib;
  const { PDFDocument, PDFRawStream, PDFName, PDFNumber, decodePDFRawStream } = lib;
  const options = { updateMetadata: false, throwOnInvalidObject: true };
  const doc = await PDFDocument.load(buffer, options);
  const context = doc.context;
  const input = context.enumerateIndirectObjects();
  check(input.length === count);
  inspectObjects(lib, doc, input);
  const pages = doc.getPageCount();
  check(pages > 0 && pages <= 300);
  const flated = new Set();
  for (const [ref, object] of input) {
    if (!(object instanceof PDFRawStream) || object.dict.has(PDFName.of('Filter'))) continue;
    const bytes = object.getContents();
    if (bytes.length < 128) continue;
    const compressed = context.flateStream(bytes).getContents();
    if (compressed.length + 32 >= bytes.length) continue;
    const dict = object.dict.clone();
    dict.set(PDFName.of('Filter'), PDFName.of('FlateDecode'));
    dict.set(PDFName.of('Length'), PDFNumber.of(compressed.length));
    context.assign(ref, PDFRawStream.of(dict, compressed));
    flated.add(ref);
  }
  const output = await doc.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false });
  if (output.length >= buffer.byteLength) return null;
  const copy = await PDFDocument.load(output, options);
  check(copy.getPageCount() === pages && copy.context.enumerateIndirectObjects().length === input.length);
  for (const key of ['Root', 'Info', 'ID']) {
    check(String(context.trailerInfo[key]) === String(copy.context.trailerInfo[key]));
  }
  for (const [ref, original] of input) {
    const saved = copy.context.lookup(ref);
    if (original instanceof PDFRawStream) {
      check(saved instanceof PDFRawStream && String(saved.dict) === String(context.lookup(ref).dict));
      // Solo se inflan los datos que el propio worker acaba de comprimir.
      const data = flated.has(ref) ? decodePDFRawStream(saved).decode() : saved.getContents();
      check(equalBytes(data, original.getContents()));
    } else check(saved !== undefined && String(saved) === String(original));
  }
  return output.buffer.slice(output.byteOffset, output.byteOffset + output.byteLength);
}

self.onmessage = async event => {
  try {
    const output = await optimize(event.data);
    self.postMessage(output, output ? [output] : []);
  } catch {
    self.postMessage(null);
  }
};
