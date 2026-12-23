(()=>{'use strict';
async function render(){
 try{
  if(!window.MP||!MP_CONFIG?.url||!MP_CONFIG?.anonKey)return;
  const rows=await MP.table('mp_business_identity_public','?select=legal_name,trade_name,activity_type,site_url,visibility_mode&visible=eq.true&id=eq.1');
  if(!rows.length)return;
  const data=rows[0],host=document.querySelector('#pieCorporativo .wrap')||document.querySelector('footer');
  if(!host||document.getElementById('mpBusinessLegalInfo'))return;
  const style=document.createElement('style');style.textContent='#mpBusinessLegalInfo{margin:18px auto 0;padding:10px 0;border-top:1px solid rgba(128,128,128,.25);font-size:12px;opacity:.86}#mpBusinessLegalInfo .mp-legal-visible-line{text-align:center;font-size:11px;line-height:1.5;margin:0 0 5px;opacity:.75}#mpBusinessLegalInfo summary{cursor:pointer;list-style:none;text-align:center}#mpBusinessLegalInfo summary::-webkit-details-marker{display:none}#mpBusinessLegalInfo .mp-legal-body{max-width:720px;margin:12px auto 0;text-align:center;line-height:1.7}#mpBusinessLegalInfo strong{font-weight:700}';document.head.append(style);
  const details=document.createElement('section');details.id='mpBusinessLegalInfo';
  const visibleLine=document.createElement('p');visibleLine.className='mp-legal-visible-line';
  if(data.visibility_mode!=='full'){
   visibleLine.textContent=data.trade_name+' · Titular legal: '+data.legal_name+' · Persona natural';
   details.append(visibleLine);
  }
  const more=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Información legal';more.append(summary);
  const body=document.createElement('div');body.className='mp-legal-body';
  const add=(label,value)=>{const p=document.createElement('p'),b=document.createElement('strong');b.textContent=label+': ';p.append(b,document.createTextNode(value));body.append(p)};
  add('Nombre comercial',data.trade_name);add('Titular legal',data.legal_name);add('Tipo de actividad',data.activity_type);add('Sitio web',data.site_url);
  more.append(body);if(data.visibility_mode==='full')more.open=true;details.append(more);host.append(details);
 }catch(e){/* La información legal es opcional; no debe afectar la tienda si falla la consulta. */}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',render,{once:true});else render();
})();
