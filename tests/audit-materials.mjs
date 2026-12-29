import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = file => readFileSync(new URL('../frontend/' + file, import.meta.url), 'utf8');
const html = read('calculadora-mpi/Calculadora_Mega_Prime_Unificada.html');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
const find = marker => {
  const script = scripts.find(src=>src.includes(marker));
  assert.ok(script, marker);
  return script;
};

// Referencia exhaustiva independiente. Comparar en milímetros para que un empate
// matemático (4,161 + 3,066 frente a 7,227) prefiera la opción sin empalme.
const roof = {};
vm.runInNewContext(find('function fourHip('), roof);
function originalOptions(lengths, lap, joints) {
  const all = [];
  function visit(parts, start, total) {
    if (parts.length) {
      const exact=Number(total.toFixed(3));
      all.push({parts,total:exact,coverage:exact-(parts.length-1)*lap});
    }
    if (parts.length === (joints ? 4 : 1)) return;
    for (let i=start;i<lengths.length;i++) visit([...parts,lengths[i]],i,total+lengths[i]);
  }
  visit([],0,0);
  return all.sort((a,b)=>a.total-b.total||a.parts.length-b.parts.length);
}
let checked = 0;
for (const model of [roof.MPIRoof.MODELS.espanola, roof.MPIRoof.MODELS.roma1050,
                      {lengths:[2,3,3.25,4,4.5,6],lap:0.6,totalWidth:1,width:0.85}]) {
  for (const joints of [false,true]) {
    const opts = originalOptions(model.lengths,model.lap,joints);
    const planes = ['rectangle','trapezoid','triangle'].flatMap(shape=>
      [0,15,35].map(slope=>({name:shape,shape,base:16,top:6,run:joints?12:4,slope,unit:'pct'})));
    const result = roof.MPIRoof.calculate({...model,joints,planes});
    for (const plane of result.planes) for (const strip of plane.strips) {
      const prior=opts.find(o=>o.coverage+1e-9>=strip.required);
      assert.deepEqual([...strip.parts],prior.parts);
      assert.equal(strip.coverage,prior.coverage);
      checked++;
    }
  }
}
console.log('Cubiertas: '+checked+' franjas verificadas por enumeración exhaustiva.');

const roofForm=find('function planeState()');
const form={
  model:()=>roof.MPIRoof.MODELS.espanola,
  catalogRowData:()=>[],accessories:()=>[],
  planeState:()=>[{name:'Faldón',shape:'rectangle',base:6,run:4,slope:0,unit:'pct'}],
  el:id=>({value:id==='r45Density'?form.density:''})
};
vm.runInNewContext(roofForm.slice(roofForm.indexOf('function state()'),roofForm.indexOf('function render(r,s,totals)')),form);
for (const value of ['', '0', '0.0', '0.00', '2.5']) {
  form.density=value;
  assert.equal(roof.MPIRoof.calculate(form.state()).screws, value==='2.5'?60:null);
}
form.density='-1';
assert.throws(()=>roof.MPIRoof.calculate(form.state()),/fijaciones/);

// Ejecutamos las funciones reales sin iniciar el editor visual de ambientes.
const material = find('function calcularAmbiente(');
const logic = material.slice(0,material.indexOf("  get('agregarAmbiente').onclick")) + material.slice(material.indexOf('  function redondearSPC('));
const context = vm.createContext({});
vm.runInContext(logic,context);
function room({area=4, altura=2.8, wpcModo='ml'}={}) {
  const fields = {area:{valueAsNumber:area},altura:{valueAsNumber:altura},wpcModo:{value:wpcModo}};
  return {querySelector:selector=>fields[selector.split('"')[1]]};
}
for (const [tipo,code,count] of [['wpc_interior','MPI00045',27],['wpc_exterior','MPI00050',20]]) {
  vm.runInContext('tipoActivo="'+tipo+'"',context);
  const ml = context.calcularAmbiente(room());
  const m2 = context.calcularAmbiente(room({area:11.2,wpcModo:'m2'}));
  assert.equal(ml.area,11.2);
  assert.deepEqual(ml.items,m2.items);
  assert.equal(ml.items.find(i=>i.code===code).qty,count);
  assert.equal(ml.items.find(i=>i.code==='MPI00048').qty,count*8);
  assert.equal(context.calcularAmbiente(room({altura:2})).items.find(i=>i.code===code).qty,count);
  const otra=context.calcularAmbiente(room({altura:2.9}));
  const clips=context.consolidar([ml,otra]).find(i=>i.code==='MPI00048');
  assert.equal(clips.qty,count*(8+9));
  assert.doesNotMatch(clips.name,/8 líneas de soporte/i);
  assert.match(ml.note,/8 líneas de soporte/i);
  assert.match(otra.note,/9 líneas de soporte/i);
}
console.log('WPC: equivalencia entre 4 m lineales de altura 2,80 m y 11,20 m².');
// Reutilizar el mismo formulario al cambiar de unidad y familia, como en la tienda.
for (const tipo of ['wpc_interior','wpc_exterior']) {
  vm.runInContext('tipoActivo="'+tipo+'"',context);
  const area={value:'11.2',get valueAsNumber(){return this.value===''?NaN:Number(this.value)}};
  const fields={area,altura:{valueAsNumber:2.8},wpcModo:{value:'m2'}};
  for(const input of Object.values(fields))Object.assign(input,{parentElement:{firstChild:{}},dataset:{}});
  const current={querySelector:selector=>fields[selector.split('"')[1]]??{parentElement:{}}};
  context.actualizarRoom(current);
  const original=context.calcularAmbiente(current);
  for (const mode of ['ml','m2','ml']){
    fields.wpcModo.value=mode;
    context.actualizarRoom(current);
    context.actualizarRoom(current);
    assert.equal(area.valueAsNumber,mode==='ml'?4:11.2);
    assert.deepEqual(context.calcularAmbiente(current),original);
  }
  vm.runInContext('tipoActivo="marmoleado"',context);
  context.actualizarRoom(current);
  assert.equal(area.valueAsNumber,11.2);
  fields.altura.valueAsNumber=NaN;
  vm.runInContext('tipoActivo="'+tipo+'"',context);
  context.actualizarRoom(current);
  assert.equal(area.value,'');
}
console.log('WPC: al cambiar de unidad o familia se conserva la superficie de la pared.');
const reserveRule=material.slice(material.indexOf('    const adicionalGeneral='),material.indexOf('    const v=variantes[tipoActivo]',material.indexOf('    const adicionalGeneral=')));
for (const [percent,expected] of [[0,100],[10,110],[10.01,111]]) {
  const items=[{code:'MPI00001',qty:100}];
  vm.runInNewContext('(()=>{'+reserveRule+'})()',{items,mp:()=>percent});
  assert.equal(items[0].qty,expected);
}

// Datos sintéticos. Sin cuentas, red ni cambios en Supabase.
const manager = find('function loadQuotePhone(');
async function openCalculator({admin=false,show=false,embedded=false}={}) {
  const calls=[];
  const elements = new Map();
  const element = key=>{
    if (!elements.has(key)) elements.set(key, {
      children:[],style:{},rows:[],classList:{contains:()=>false},
      addEventListener(){},removeAttribute(){},setAttribute(){},querySelectorAll(){return []},
      append(...args){this.children.push(...args)},replaceChildren(){this.children=[]}
    });
    return elements.get(key);
  };
  const url='https://example.test';
  const cfg={url:'https://data.example.test',publishableKey:'sb_publishable_'+('0'.repeat(24))};
  const config={typography:{materialsBodyPx:17},whatsapp:{number:'123456789'}};
  const sandbox={
    URL,structuredClone,Event,console,Option:class {constructor(text,value){Object.assign(this,{text,value})}},
    location:new URL(url+'/calculadora?web'+(admin?'&admin':'')),
    document:{head:element('head'),documentElement:{dataset:{}},getElementById:element,
      querySelector:element,createElement:()=>element(Symbol())},
    localStorage:{getItem:()=>null,setItem(){}},dispatchEvent(){},
    fetch:async (path,request)=>{
      const name = new URL(path).pathname.split('/').pop();
      calls.push({name,request});
      const data = {
        'conexion.json':cfg,
        public_content:{config},
        mpi_materiales_config:[{revision:4,config:{}}],
        mpi_material_price_settings:show||admin?[{show_prices:show,vat_rate:15}]:[],
        mpi_material_prices:[{code:'MPI00042',price:9,unit:'unidad'}],
        save_mpi_material_calculator:{revision:5}
      };
      assert.ok(Object.hasOwn(data,name),name);
      return {ok:true,status:200,json:async ()=>data[name]};
    }
  };
  sandbox.window=sandbox;
  sandbox.parent=embedded||admin?{location:{origin:url},MP_CONFIG:cfg,MPI_CMS_ACTIVE:config,
    MP_can:()=>admin,mpiCalculadoraSesion:async ()=>'test-owner'}:sandbox;
  const ctx = vm.createContext(sandbox);
  const catalog=find('let CAT_ACCESSORIES=');
  const defaults=catalog.slice(catalog.indexOf('let CAT_ACCESSORIES='),catalog.indexOf('function catalogRowData('));
  for (const js of [logic,find('function fourHip('),defaults,manager]) vm.runInContext(js,ctx);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(element('.container').inert,false,element('mpiServiceStatus').textContent);
  const requests=name=>calls.filter(c=>c.name===name);
  assert.equal(requests('public_content').length,embedded||admin?0:1);
  assert.equal(requests('mpi_material_prices').length,show||admin?1:0);
  assert.equal(sandbox.MPI_SHOW_PRICES,show);
  if (admin) {
    assert.equal(requests('mpi_material_prices')[0].request.headers.Authorization,'Bearer test-owner');
    const tab=element('mpiNav').children.find(item=>item.textContent==='Precios');
    tab.onclick();
    const products=element('mpiFields').children.filter(item=>item.children[0]?.textContent?.startsWith('MPI'));
    assert.equal(products.length,73);
    await element('mpiEditor').onsubmit({preventDefault(){}});
    const saved=JSON.parse(requests('save_mpi_material_calculator')[0].request.body);
    assert.equal(saved.p_config.pricing,undefined);
    assert.equal(saved.p_expected_revision,4);
    assert.equal(saved.p_prices.find(row=>row.code==='MPI00042').price,9);
    assert.equal(saved.p_prices.length,73);
    assert.ok(saved.p_prices.every(row=>['unidad','metro_lineal','metro_cuadrado','caja','cartucho','barra','tira'].includes(row.unit)));
    assert.equal(saved.p_show_prices,false);
  }
}
for(const args of [{},{embedded:true},{show:true},{admin:true}]) await openCalculator(args);
// Integración del catálogo público: solo perfiles explícitamente habilitados y confirmados calculan cantidades.
{
 const source=find('function catalogRoofProfiles(');
 const context={structuredClone};
 vm.runInNewContext(source+';this.catalogRoofProfiles=catalogRoofProfiles;',context);
 const base=[{id:'espanola',name:'Teja española'},{id:'roma1050',name:'Teja Roma'}];
 const master=[{id:'cumbrera',code:'MPI00061',name:'Cumbrera',active:true,method:'linear',unit:'tira',length:2.4,useful:0.2}];
 const catalog={accessoryCatalog:master,products:[
  {id:100,name:'Teja española PVC',category:'Cubiertas',subcategory:'espanola',published:true,presets:[{label:'2,5 mm',width:'1,05',usefulWidth:'0,96',length:'3,00',thickness:'2,5',calculator:{managed:true,enabled:true,verified:true,totalWidth:'1,05',lap:'0,219',lengths:'3,00; 3,50',accessoryCodes:['MPI00061']}}]},
  {id:101,name:'Teja Roma',category:'Cubiertas',subcategory:'roma',published:true,presets:[{label:'Roma 2 mm',width:'1,05',usefulWidth:'0,96',length:'3,00',calculator:{managed:true,enabled:true,verified:false,totalWidth:'1,05',lap:'0,2',lengths:'3',accessoryCodes:[]}}]},
  {id:102,name:'Producto no publicado',category:'Cubiertas',subcategory:'roma',published:false,presets:[{calculator:{enabled:true,verified:true}}]}
 ]};
 const result=context.catalogRoofProfiles(base,catalog);
 const spanish=result.find(x=>x.id==='espanola');
 const roma=result.find(x=>x.id==='roma1050');
 assert.equal(spanish.verified,true);
 assert.equal(spanish.totalWidth,'1.05');
 const fallback=context.catalogRoofProfiles(base,{products:[{id:104,name:'Cubierta',category:'Cubiertas',subcategory:'otra',published:true,presets:[{width:'1,20',usefulWidth:'1,10',length:'3,00',calculator:{managed:true,enabled:true,verified:true,totalWidth:'',lap:'0,1',lengths:''}}]}]});
 assert.equal(fallback.find(x=>x.id==='catalog_104_0').totalWidth,'1.20');
 assert.equal(fallback.find(x=>x.id==='catalog_104_0').lengths,'3.00');
 assert.equal(spanish.usefulWidth,'0.96');
 assert.equal(spanish.lengths,'3.00; 3.50');
 assert.deepEqual(spanish.accessories.map(x=>x.id),['cumbrera']);
 assert.equal(roma.verified,false);
 assert.equal(result.some(x=>String(x.id).includes('102')),false);
 const disabled=context.catalogRoofProfiles(base,{products:[{id:100,name:'Teja española',category:'Cubiertas',subcategory:'espanola',published:true,presets:[{calculator:{managed:true,enabled:false}}]}]});
 assert.equal(disabled.some(x=>x.id==='espanola'),true);
 const parsed=context.catalogRoofProfiles(base,{accessoryCatalog:master,products:[{id:103,name:'Cubierta',category:'Cubiertas',subcategory:'otra',published:true,presets:[{width:'1,2',usefulWidth:'1,1',length:'3,00',calculator:{managed:true,enabled:true,verified:true,totalWidth:'1,2',lap:'0,1',lengths:'3,00\\n4,00',accessoryCodes:'MPI00061'}}]}]});
 assert.equal(parsed.find(x=>x.id==='catalog_103_0').accessories.length,1);
 assert.equal(parsed.find(x=>x.id==='catalog_103_0').lengths,'3.00; 4.00');
}
assert.match(cat,/Incluir este modelo en la calculadora de materiales/);
assert.match(cat,/Accesorios compatibles de la calculadora/);

console.log('Materiales: configuración vacía, contenido compartido, precios ocultos, públicos y publicación simulada del propietario.');

// Verificar que los cambios del borrador no generan solicitudes de rol por pulsación.
const events={},controls=[];
let role='owner',requests=0;
const panel={
  MP_can:()=>true,MP_enabledModules:new Set(['calculators']),
  MP:{session:{user:{id:'a'}},request:async()=>{requests++;return role}},
  document:{querySelector:()=>({append:c=>controls.push(c)})},
  button:()=>({dataset:{}}),addEventListener:(name,handler)=>events[name]=()=>handler({type:name})
};
panel.window=panel;
vm.runInNewContext(read('admin-calculator.js'),panel);
await new Promise(resolve=>setImmediate(resolve));
assert.ok(controls.every(c=>!c.hidden));
for(let i=0;i<30;i++)await events['mp:draft-changed']();
panel.MP_enabledModules.clear();
await events['mpi:admin-modules-updated']();
assert.ok(controls.every(c=>c.hidden));
assert.equal(requests,1);
panel.MP_enabledModules.add('calculators');
role='editor';
await events['mp:permissions']();
assert.equal(requests,2);
assert.ok(controls.every(c=>c.hidden));
console.log('Panel: 30 actualizaciones del borrador sin volver a consultar el rol, revocación aplicada.');
