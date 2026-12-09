// Historical legal amendments from Ecuador COMEX Resolution 011-2023.
// Effective 2023-09-01. This is NOT a complete or consolidated national tariff.
// Do not use these entries to overwrite current rates until later resolutions and SENAE tariff data are checked.
const SOURCE={
  resolution:'COMEX 011-2023',
  effectiveFrom:'2023-09-01',
  sourceFile:'2.__Resolución_011-2023.pdf',
  status:'pending_current_consolidation',
  sourceType:'legal_amendment'
};

const AMENDMENTS=[
 {codes:['0306990000'],action:'description_change',page:5,description:'La descripción de la subpartida se modifica a “Los demás”.',rateRaw:'30',unit:'Kg'},
 {codes:['1001190000'],action:'observation_change',page:5,description:'Se aclara que el 0% aplica también para el Sistema Andino de Franja de Precios (SAFP).',rateRaw:'0',unit:'Kg'},
 {codes:['2202990010','2207200010'],action:'national_subheading_notes',page:6,description:'Se modifica la nota nacional del capítulo 22; se incorpora la definición de alcohol carburante para la subpartida 2207.20.00.10.'},
 {codes:['2304000000'],action:'observation_change',page:6,description:'Se aclara que el 0% aplica también para el Sistema Andino de Franja de Precios (SAFP).',rateRaw:'0',unit:'Kg'},
 {codes:['2900000000'],action:'chapter_note_change',page:7,description:'Se corrige la numeración de la nota del capítulo 29: la referencia pasa a numeral 2.'},
 {codes:['4015120010','4015120090','4015191000','4015199000','4015901000','4015902000','4015909000'],action:'subheading_restructure',page:7,description:'Se reorganizan las subpartidas de la partida 40.15. Las subpartidas nacionales resultantes y sus aranceles se detallan en el Anexo I.',rates:{'4015120010':'15','4015120090':'0','4015191000':'5','4015199000':'0','4015901000':'5','4015902000':'30','4015909000':'20'},unit:'2u / u'},
 {codes:['5001000000','5002000000','5003000000'],action:'subheading_deleted',page:8,description:'Se eliminan las subpartidas 5001.00.00.00, 5002.00.00.00 y 5003.00.00.00 del capítulo 51.'},
 {codes:['6907300010'],action:'description_hyphen_change',page:9,description:'Se modifica el nivel de guion de la descripción; arancel aplicado indicado: 25.',rateRaw:'25',unit:'m²'},
 {codes:['6907300090'],action:'mixed_rate_description',page:9,description:'Se conserva arancel mixto: 5 + USD 0,14/kg.',rateRaw:'5 + USD 0.14/Kg',unit:'m²'},
 {codes:['6907400010'],action:'description_hyphen_change',page:10,description:'Se modifica el nivel de guion de la descripción; arancel aplicado indicado: 25.',rateRaw:'25',unit:'m²'},
 {codes:['6907400090'],action:'mixed_rate_description',page:10,description:'Se conserva arancel mixto: 5 + USD 0,14/kg.',rateRaw:'5 + USD 0.14/Kg',unit:'m²'},
 {codes:['7019900010'],action:'description_hyphen_change',page:10,description:'Se modifica el nivel de guion de la descripción nacional.',rateRaw:'10',unit:'Kg'},\n {codes:['7019900090'],action:'description_hyphen_change',page:11,description:'Se modifica el nivel de guion de la descripción nacional.',rateRaw:'0',unit:'Kg'},
 {codes:['8422110000'],action:'description_change',page:11,description:'La descripción cambia de “De uso doméstico” a “De tipo doméstico”.',rateRaw:'15',unit:'u'},
 {codes:['8541000000'],action:'chapter_note_change',page:11,description:'Se incorpora definición de diodos emisores de luz (LED) en la nota 12 del capítulo 85.'},
 {codes:['8528710021'],action:'national_complementary_note_change',page:12,description:'Se modifica la nota complementaria nacional para la aplicación de la subpartida 8528.71.00.21, relativa a decodificadores satelitales.'},
 {codes:['8506809000'],action:'observation_deleted',page:14,description:'Se elimina la observación “0% solamente para pilas recargables”; el arancel aplicado indicado es 25.',rateRaw:'25',unit:'u'},
 {codes:['8507600010'],action:'observation_change',page:14,description:'Se limita la observación de 0% a acumuladores eléctricos para vehículos eléctricos; el arancel aplicado indicado es 25.',rateRaw:'25',unit:'u'},
 {codes:['8711600000'],action:'rate_change',page:15,description:'El arancel aplicado cambia de 30 a 0 para la subpartida 8711.60.00.00.',rateRaw:'0',previousRateRaw:'30',unit:'u'},
 {codes:['chapters-1-3-5-14-16-20'],action:'nomenclature_text_format',page:15,description:'Se modifica el texto en itálica de las denominaciones latinas (nombres científicos) de las subpartidas que correspondan.'}
];

export function normalizeLegalTariffCode(value){
 return String(value??'').replace(/\D/g,'');
}

export function findResolution0112023(code){
 const normalized=normalizeLegalTariffCode(code);
 if(!/^\d{10}$/.test(normalized)) return null;
 const entry=AMENDMENTS.find(x=>x.codes.includes(normalized));
 if(!entry) return null;
 return {...SOURCE,...entry,code:normalized};
}

export function listResolution0112023(){
 return AMENDMENTS.map(x=>({...SOURCE,...x}));
}
