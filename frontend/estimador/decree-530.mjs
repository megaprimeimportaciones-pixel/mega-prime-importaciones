// SENAE Bulletin 134-2026 / MAE-MAE-2026-0121-AM, Annex 1.
// 77 tariff subheadings. 0% VAT and 0% ISD apply only to goods described in Annex 1
// and within Article 194 / Executive Decree 530. A matching code alone is not sufficient.
// Effective from 2026-11-26, day after SENAE bulletin publication 2026-11-25.
const CODES=new Set(["8406810000","8406820000","8406900000","8410130000","8410900010","8410900090","8411810000","8411820000","8411990000","8481809990","8501313000","8501324000","8501333000","8501343000","8501611000","8501612000","8501619000","8501620000","8501630000","8501640000","8501710000","8501720010","8501720020","8501720030","8501720090","8501800010","8501800090","8502111000","8502119000","8502121000","8502129000","8502131000","8502139000","8502201000","8502209000","8502310000","8502391000","8502399000","8503000000","8504230000","8504343000","8504409000","8504509000","8504900000","8507300090","8507500090","8507600029","8507600099","8507800090","8532100000","8532900000","8535100000","8535210000","8535290000","8535300000","8535402000","8535901000","8535909090","8536109000","8536209000","8536309000","8536491100","8536491900","8536499000","8536690090","8536909000","8537101000","8537200000","8541420000","8541430000","8546100000","8546200000","8546901000","8546909000","8547109000","8547200000","8547909000"]);
const SOURCE={
  resolution:'MAE-MAE-2026-0121-AM',
  decree:'Decreto Ejecutivo 530',
  senaeBulletin:'134-2026',
  annex:'Anexo 1',
  publishedOn:'2026-11-25',
  effectiveFrom:'2026-11-26',
  ivaRate:0,
  isdRate:0,
  code:'TPNG 0530',
  officialUrl:'https://www.aduana.gob.ec/gacnorm/data/2026/11/25/12/anexo_1_202611170707650001794974046.pdf',
  agreementUrl:'https://www.aduana.gob.ec/gacnorm/data/2026/11/25/12/MAE-MAE-2026-0121-AM.pdf',
  status:'official_list_goods_scope_required'
};
export function normalizeDecree530Code(value){return String(value??'').replace(/\\D/g,'');}
export function findDecree530Benefit(value,operationDate){
 const code=normalizeDecree530Code(value);
 if(!/^\\d{10}$/.test(code)||!CODES.has(code))return null;
 return {...SOURCE,tariffCode:code,dateApplicable:!!operationDate&&operationDate>=SOURCE.effectiveFrom,
 warning:'Código incluido en el Anexo 1, pero el beneficio solo corresponde si el bien coincide exactamente con la descripción y alcance del artículo 194 del Reglamento LRTI. Confirma en SENAE el código TPNG 0530 y los requisitos del proyecto. No se extiende a otros bienes de un kit o factura.'};
}
export function isDecree530Code(value){return CODES.has(normalizeDecree530Code(value));}
export function listDecree530Codes(){return [...CODES];}
