// Cantidades y unidades de compra. Pruebas aisladas del motor que carga la tienda.
const {readFileSync}=require('node:fs');
const html=readFileSync(require('node:path').join(__dirname,'../frontend/calculadora-mpi/Calculadora_Mega_Prime_Unificada.html'),'utf8');
const assert=require('node:assert/strict'),vm=require('node:vm');
for(const [,attrs,src] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(/type=["']application\/ld\+json["']/i.test(attrs))continue;new vm.Script(src);}
const take=(a,b)=>{ const i=html.indexOf(a),j=html.indexOf(b,i+1);assert(i>=0&&j>i,a);return html.slice(i,j); };

{
const start = html.indexOf('/* Motor geométrico:');
assert(start > 0);
const context = {};
vm.runInNewContext(html.slice(start, html.indexOf('</script>', start)), context);
const {MODELS,calculate,fourHip}=context.MPIRoof;
const roof=(base=11.4,run=4,slope=1,shape='rectangle',unit='rise')=>({name:'A',shape,base,run,slope,unit});
const run=(plane,config={})=>calculate({...MODELS.espanola,planes:Array.isArray(plane)?plane:[plane],...config});
const sum=values=>Object.values(values).reduce((a,b)=>a+b,0);
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' vs '+b);
for(const [value,unit] of [[1,'rise'],[25,'pct'],[Math.atan(.25)*180/Math.PI,'deg']]){
 const r=run(roof(11.4,4,value,'rectangle',unit));
 assert.equal(r.count,12);
 assert.equal(r.bom['4.161'],12);
 close(r.totalArea,11.4*Math.hypot(4,1));
 close(r.totalWidthArea,4.161*1.05*12);
 assert.equal(r.reserveCount,0);
}
const t=run(roof(6,4,1,'triangle'),{reserve:5});
assert.equal(t.count,7);
assert.equal(sum(t.totals),8);
assert.equal(t.reserveCount,1);
assert.equal(t.totals['2.409'],4);
assert.equal(t.bom['2.409'],3);
const tie=run([roof(1,3,0),roof(1,4,0)],{width:1,totalWidth:1.05,lengths:[3,4],reserve:5});
assert.equal(tie.totals['4.000'],2);
assert.equal(tie.totals['3.000'],1);
for(const [length,count] of [[10,36],[12,40]]){
 const d={length,width:6,ridge:4,rise:1};
 const h=fourHip(d),r=run(h.planes);
 assert.equal(r.count,count);
 close(r.totalArea,(length+4)*Math.hypot(3,1)+6*Math.hypot((length-4)/2,1));
 close(h.hip,Math.hypot(3,(length-4)/2,1));
 assert.throws(()=>fourHip({...d,hip:2}),/limatesa/);
 assert.throws(()=>fourHip({...d,ridge:length}),/cumbrera/);
 assert.throws(()=>fourHip({...d,ridge:length-.01}),/recorridos/);
}
const cfg={lengths:[3],width:1,totalWidth:1.05,lap:.25,joints:true};
for(let n=1;n<=4;n++){
 const dist=3*n-(n-1)*.25;
 const r=run(roof(1,dist,0),cfg);
 assert.equal(r.count,n);
 close(r.jointArea,.25*(n-1));
 close(r.cutArea,0);
 if(n>1)assert.throws(()=>run(roof(1,dist,0),{...cfg,joints:false}),/empalmes/);
}
assert.throws(()=>run(roof(1,11.251,0),cfg),/4 piezas/);
assert.equal(run(roof(1,5.1,0),{...cfg,lengths:[5.1,2.3,2.8],lap:0}).count,1);
const multi=run([roof(.1,1,0),roof(.2,1,0)],{
    density:10,accessories:[{name:'Tapa',length:.3,useful:.1},{name:'Tapa',length:.31,useful:.1}]});
assert.equal(multi.screws,3);
assert.equal(multi.accessories[0].count,3);
assert.equal(multi.accessories[1].count,4);
for(const c of [{totalWidth:.9},{lap:2,lengths:[1]},{lengths:[3.0002]},{reserve:-1},{reserve:'51'},{lengths:[]},{lengths:Array(31).fill(3)},{planes:[]},{planes:Array(51).fill(roof())},{density:300},{accessories:[{length:1,useful:0}]},{width:.01,totalWidth:1},{lap:''}]){
 assert.throws(()=>run(roof(),c));
}
for(const p of [roof(-1),roof(1,0),roof(1,1,-1),roof(1,1,90,'rectangle','deg'),roof(1,1,301,'rectangle','pct'),{...roof(2,3,1,'trapezoid'),top:3}])assert.throws(()=>run(p));
for(const k of ['cresta1080','t1130']) {
 assert.throws(()=>run(roof(),MODELS[k]));
 const r=run(roof(1,5.7,0),{...MODELS[k],lengths:[3],lap:.27,joints:true});
 assert.equal(r.count,2);
}
let cases=0;
for(const m of [MODELS.espanola,MODELS.roma1050]){
 for(const shape of ['rectangle','triangle','trapezoid']){
  for(let i=1;i<=30;i++){
   const base=1.05*i,runM=1+i/7,rise=i/8;
   const input={...roof(base,runM,rise,shape),top:base/2};
   const weighted=shape==='rectangle'?1:shape==='triangle'?.5:.75;
   for(const reserve of [0,1,5,7.5,10,25,50]){
    const r=run(input,{...m,reserve,joints:false});
    const expected=Math.ceil(base/m.width-1e-10);
    assert.equal(r.count,expected);
    assert.equal(sum(r.bom),expected);
    assert.equal(sum(r.totals),Math.ceil(expected*(1+reserve/100)-1e-10));
    close(r.totalArea,weighted*base*Math.hypot(runM,rise));
    close(r.purchased,r.totalArea+r.cutArea+r.jointArea);
    for(const strip of r.planes[0].strips){
      assert(strip.coverage>=strip.required-1e-9);
      assert(strip.cut>=0);
      assert.equal(strip.parts[0],Math.min(...m.lengths.filter(l=>l>=strip.required-1e-9)));
    }
    cases++;
   }
  }
 }
}
console.log('PASS cubiertas, controles de límites, reservas, empalmes, pendientes, accesorios y '+cases+' combinaciones de medidas.');
}

{
const body=html.substring(html.indexOf('const MPI_FIELDS='),html.indexOf('  function calcCieloPVC('));
const ctx={};
vm.runInNewContext(body+`
Object.assign(this,{calcTumbadoGypsum,calcCieloEstructura,calcParedDoble,calcParedUnaCaraGypsum,calcFibrocemento,calcPegadoPlancha,perfilesPared,params:mpiConfig.params,setSep:(s)=>sepStuds=s});`,ctx);
const {calcTumbadoGypsum:t,calcCieloEstructura:c,calcParedDoble:d,calcParedUnaCaraGypsum:u,calcFibrocemento:f,calcPegadoPlancha:p,perfilesPared:per,params:cfg,setSep}=ctx;
const item=(xs,n)=>xs.find(x=>x.code==='MPI'+String(n).padStart(5,'0'));
const q=(xs,n)=>item(xs,n).qty;
const variants=[['regular_12',1],['exterior_12',2],['regular_58',3],['humedad_12',4],['humedad_58',5]];
const walls=[['light_12',1],['fire_c_12',6],['fire_x_58',7],['RH_12',4],['RH_58',5]];
for(const [v,k] of variants){
 const r=t(20,v);
 assert.equal(q(r,k),8); assert.equal(q(r,13),320);
 assert.equal(q(r,11),12*q(r,9)); assert.equal(q(r,12),q(r,11));
 assert.equal(q(r,17),4*q(r,8)); assert.equal(item(r,11).lote,100);
 assert.equal(q(r,16),15*q(r,10)); assert(q(r,10)*3>=4*Math.sqrt(20));
 assert(item(r,v.startsWith('regular')?18:19));
}
for(const s of [.61,.407,.305]){
 setSep(s);
 const last=per(2.44*1.83,2.44,s);
 assert(last.stud>=Math.ceil(Number((1.83/s).toPrecision(15)))+1);
 for(const [v,k] of walls){
   if(s===.61 && v==='RH_58')continue;
   const r=d(20,2.44,v);
   assert.equal(q(r,k),15); assert.equal(q(r,13),15*(s===.61?40:s===.407?50:60));
   assert.equal(item(r,11).lote,100);
   assert(item(r,v.startsWith('RH')?19:18));
   if(v.startsWith('fire_'))continue;
   const one=u(20,2.44,v);
   assert.equal(q(one,k),8); assert.equal(q(one,13),8*(s===.61?40:s===.407?50:60));
   assert.equal(q(one,32),q(r,30)); assert.equal(q(one,33),q(r,31));
   assert.equal(q(one,14)*2,q(r,14)); assert.equal(q(one,22),q(r,22));
 }
 for(const width of [.65,1,2.44,4,10,20,31]){
   let prevF=0,prevG=0, prevS=0;
   for(const height of [.5,1,1.22,1.33,2,2.4,2.44,2.45,2.59,2.60,3,3.01,3.66,3.67,4.5]){
     const area=height*width;
     const r=f(area,height),g=u(area,height,'light_12');
     const trackF=q(r,36), trackG=q(g,33), stud=q(r,35);
     assert(stud>=prevS && trackF>=prevF && trackG>=prevG, JSON.stringify({s,width,height,prevF,trackF,prevG,trackG,prevS,stud}));
     assert(stud*cfg.perfiles+1e-10 >= (Math.ceil(Number((width/s).toPrecision(15)))+1)*height);
     assert(trackF*cfg.perfiles+1e-10 >= (height<=2.44?3:height<=3.66?4:5)*width);
     assert.equal(q(r,37),q(r,34)*(s===.61?60:s===.407?70:80));
     assert.equal(item(r,37).lote,100);
     prevF=trackF; prevG=trackG; prevS=stud;
   }
 }
}
setSep(.61);
assert.equal(q(f(36.6,3.66),36),21);
assert.equal(q(f(36.7,3.67),36),25);
assert.equal(q(f(8.75,2.44),38),0.0224*26*8.75/5);
assert.equal(q(c(20),23),29);
for(const a of [.01,.72,1,4,10,20,40,60,80,120,500]){
 const r=c(a);
 assert.equal(q(r,26),'NO APLICA'); assert(q(r,17)>0 && q(r,29)>0);
 assert(q(r,27)*3>=4*Math.sqrt(a));
 assert.equal(item(r,17).lote,100); assert.equal(item(r,29).lote,100);
}
cfg.yesoReserva=0;
assert.equal(q(p(2.978,'regular'),1),2);
assert.equal(q(p(2.9768,'humedad'),4),1);
cfg.yesoA=1;cfg.yesoL=2;cfg.yesoReserva=10;
assert.equal(q(p(16,'regular'),1),9);
assert.equal(Math.ceil(q(p(16,'regular'),41)),2);
assert.equal(q(t(16,'humedad_12'),4),9);
cfg.vistaReserva=0;cfg.vistaA=.5;cfg.vistaL=1;
assert.equal(q(c(20),23),40);
cfg.perfiles=3;
assert.equal(q(u(6,3,'light_12'),32),5);
console.log('PASS: tumbado (5 variantes), estructura vista, pared doble (5), una cara (3), fibrocemento, pegado (2), alturas, separación, consumibles y parámetros.');
}

{
const settings={caja:2.2,merma:0,barra:2.4,pasoMetros:0.4};
const src=html;
const input=n=>({value:String(n??''),checked:n===true,valueAsNumber:Number(n),focus(){},parentElement:{firstChild:{textContent:'Medida'}}});
const cfg={spcCaja:settings.caja,spcMerma:settings.merma,spcBarra:settings.barra,spcPaso:settings.pasoMetros};
const document={getElementById:id=>input(cfg[id])};
const context=vm.createContext({document});
const logic=take('const MPI_FIELDS=','function actualizarSepStuds')+take('const codigosMPI =','const descripcionProductosMPI')+take('const get=id=>','const numero=(key')+take('  nuevoAmbiente();\n','  function calcular(){').replace(/^  nuevoAmbiente\(\);/,'');
vm.runInContext(logic+"\ntipoActivo='spc';",context);
function room(data){return {querySelector:s=>input(data[s.split('"')[1]]),querySelectorAll:s=>{assert.equal(s,'.tramo');return(data.tramos||[]).map(longitud=>room({longitud}));}}}
const calc=opts=>context.calcularAmbiente(room({modo:'area',area:1,bordes:'ninguno',...opts}));
const quantities=details=>Object.fromEntries(context.consolidar(details).map(({code,qty})=>[code,qty]));
const solo=n=>({MPI00053:n});
assert.deepEqual(quantities([calc({modo:'dim',largo:4,ancho:3}),calc({area:3})]),solo(7));
assert.deepEqual(quantities(Array.from({length:44},()=>calc({area:3.65}))),solo(73));
assert.deepEqual(quantities([calc({area:2.20001})]),solo(2));
assert.deepEqual(quantities([calc({area:2.20})]),solo(1));
cfg.spcMerma=10;
assert.deepEqual(quantities([calc({area:2}),calc({area:4})]),solo(3));
assert.deepEqual(quantities([calc({area:2.001})]),solo(2));
cfg.spcMerma=0;
const auto={modo:'dim',ancho:3,largo:4,bordes:'auto'};
const rect=calc(auto), descontada=calc({...auto,descontarPuerta:true,paredPuerta:'ancho',puerta:.6});
assert.equal(rect.spc.neto,14);assert.equal(descontada.spc.neto,13.4);
assert.deepEqual(quantities([rect]),{MPI00053:6,MPI00054:8,MPI00055:44});
assert.deepEqual(quantities([descontada,calc({area:3})]),{MPI00053:7,MPI00054:7,MPI00055:41});
assert.throws(()=>calc({...auto,descontarPuerta:true,paredPuerta:'ancho',puerta:3.1}),/supera/);
assert.equal(calc({...auto,descontarPuerta:true,paredPuerta:'ancho',puerta:3}).spc.neto,11);
const medido=tramos=>calc({bordes:'medido',tramos});
assert.throws(()=>medido([]),/tramo/);
assert.throws(()=>medido([0]),/positivo/);
assert.deepEqual(quantities([medido([14.8])]),{MPI00053:1,MPI00054:7,MPI00055:44});
assert.deepEqual(quantities([medido([.4,.4])]),{MPI00053:1,MPI00054:2,MPI00055:4});
assert.deepEqual(quantities([medido([.40001])]),{MPI00053:1,MPI00054:1,MPI00055:3});
assert.deepEqual(quantities([medido([2.40001])]),{MPI00053:1,MPI00054:2,MPI00055:9});
assert.deepEqual(quantities([medido([2.40])]),{MPI00053:1,MPI00054:1,MPI00055:7});
for (const key of ['spcCaja','spcMerma','spcBarra','spcPaso']){
  const value=cfg[key];cfg[key]=key==='spcMerma'?-1:0;
  assert.throws(()=>medido([1]),/Revisa/); cfg[key]=value;
}
let total=0;
for(const [barra,paso] of [[240,40],[245,41],[215,35],[300,30],[123,17]]){
  cfg.spcBarra=barra/100;cfg.spcPaso=paso/100;
  for(let cm=1;cm<=5000;++cm){
    const {spc}=medido([cm/100]);
    let clavos=0,barras=0;
    for(let left=cm;left>0;left-=barra){clavos+=Math.ceil(Math.min(left,barra)/paso)+1;++barras;}
    assert.equal(spc.barras,barras,[barra,paso,cm]);assert.equal(spc.clavos,clavos,[barra,paso,cm]);++total;
  }
}
console.log('OK · SPC · cajas, reservas, puertas, tramos y '+total+' combinaciones de largo, barra y separación.');
}

{
const part=take;
const src=[part('const MPI_FIELDS=', 'function actualizarSepStuds'),part('const codigosMPI =', 'const numero='),part('const fmtMetros=', 'function refrescarAmbientes'),part('function calcPisoSPC','function calcular(){')].join('\n');
const val=n=>({value:String(n),checked:n===true,valueAsNumber:Number(n)}),elem={marmolMerma:22};
const ctx={document:{getElementById:id=>val(elem[id])}};
vm.runInNewContext(src+`

globalThis.params=mpiConfig.params;
globalThis.formats=mpiConfig.formats;
globalThis.run=(tipo,v,room)=>{tipoActivo=tipo;variantes[tipo]=v;return calcularAmbiente(room);};
`,ctx);
let n=0;
const run=(tipo,v,datos)=>{n++;return ctx.run(tipo,v,{querySelector:s=>val(datos[s.split('"')[1]])});};
const get=(r,c)=>{const item=r.items.find(it=>it.code===('MPI'+String(c).padStart(5,'0')));if(item){const l=item.lote||1;return Math.ceil(item.qty/l)*l;}};
const pvc=(l,b,v='0.25')=>run('cielo_pvc',v,{area:l*b,largoPVC:l,usarLargoPVC:true});
const wpc=(v,l,h,mode='ml')=>run(v.includes('_')?'wpc_interior':'wpc_exterior',v,{altura:h,area:mode==='ml'?l:l*h,wpcModo:mode});
assert.equal(ctx.params.pvcClipSep,.6,'Cielo PVC debe tener separación propia de clips.');
let r=pvc(4,4);
assert.equal(get(r,42),16);assert.equal(get(r,73),128);
ctx.params.pvcOmegaSep=.3;
assert.equal(get(pvc(4,4),73),128,'Cambiar omegas no debe alterar clips de cielo PVC.');
ctx.params.pvcOmegaSep=.6;assert.equal(get(r,43),3);assert.equal(get(r,44),undefined);assert.match(r.note,/16 tiras/);
assert.equal(get(pvc(4,4,'0.30'),56),14);
assert.equal(get(pvc(5.95,4),42),16);
assert.equal(get(pvc(2.7,4),42),8);
assert.equal(get(pvc(2.7,4.1),42),9);
assert.equal(get(pvc(3,4),42),16);
assert.equal(get(pvc(11.9,4),42),32);
assert.equal(get(pvc(11.9,4),44),1);
assert.equal(get(pvc(12,6),44),4);
assert.equal(get(pvc(7.95,4),42),24);
assert.equal(get(pvc(.2,.2),29),100);
assert.equal(get(pvc(4,6),10),7);
assert.equal(get(pvc(4,6),43),4);
assert.equal(get(pvc(4,6),11),400);
r=run('cielo_pvc','0.25',{area:16});assert.equal(get(r,42),11);assert.match(r.note,/Estimación por superficie/);
ctx.formats.push({system:'cielo_pvc',id:'fmt_cielo',code:'MPI10001',name:'Prueba',length:4,width:.2,thickness:7});
assert.equal(get(pvc(4,4,'fmt_cielo'),10001),20);
assert.equal(ctx.params.wpcIntSep,undefined,'WPC interior no debe usar separación independiente de clips.');
assert.equal(ctx.params.wpcExtSep,undefined,'WPC exterior no debe usar separación independiente de clips.');
assert.equal(ctx.params.wpcIntFixings,3);assert.equal(ctx.params.wpcExtFixings,3);
assert.equal(ctx.params.wpcIntScrews,undefined);assert.equal(ctx.params.wpcIntAnchors,undefined);
assert.equal(ctx.params.wpcExtScrews,undefined);assert.equal(ctx.params.wpcExtAnchors,undefined);
assert.equal(ctx.params.wpcIntOmegaSep,undefined,'WPC interior no debe configurar omegas.');
assert.equal(ctx.params.wpcExtOmegaSep,undefined,'WPC exterior no debe configurar omegas.');
for(const [variant,code,qty] of [['16_mecanica',45,27],['195_mecanica',46,22],['mecanica',50,20]]){
  for(const mode of ['ml','m2']){
    const r=wpc(variant,4,2.9,mode);assert.equal(get(r,code),qty);
    assert.equal(get(r,13),qty*3);assert.equal(get(r,47),qty*3);assert.equal(get(r,48),get(r,47),'Debe haber un clip por cada taco Fisher.');
    assert.doesNotMatch(r.items[0].desglose,/omega|soporte/i);
    const adh=wpc(variant.replace('mecanica','adhesiva'),4,2.9,mode);
    assert.equal(get(adh,49),2);assert.equal(get(adh,48),undefined);assert.equal(get(adh,code),qty);
    assert.throws(()=>wpc(variant,4,3.5,mode),/empalmes/);
  }
}
ctx.params.wpcReserva=0;
r=wpc('16_mecanica',4,1.4);assert.equal(get(r,45),13);assert.equal(get(r,48),75);assert.equal(get(r,13),75);
assert.equal(get(wpc('16_mecanica',4,2.95),45),25);
ctx.params.extReserva=0;
assert.equal(get(wpc('mecanica',2.19,2.9),50),10);
const independent=wpc('16_mecanica',4,2.5);
assert.equal(get(independent,48),get(independent,47),'La cantidad de clips debe coincidir con tacos Fisher.');
assert.doesNotMatch(independent.items[0].desglose,/omega|soporte/i);
ctx.params.wpcIntScrews=2;ctx.params.wpcIntAnchors=4;
const customInterior=wpc('16_mecanica',4,2.9);
assert.equal(get(customInterior,13),50);assert.equal(get(customInterior,47),100,'Tacos Fisher deben calcularse con las tiras efectivas.');assert.equal(get(customInterior,48),100,'Clips interiores deben igualar tacos Fisher.');
ctx.params.wpcExtScrews=5;ctx.params.wpcExtAnchors=1;
const customExterior=wpc('mecanica',4,2.9);
assert.equal(get(customExterior,13),95);assert.equal(get(customExterior,47),19,'WPC exterior debe usar sus propios valores de fijación.');assert.equal(get(customExterior,48),19,'Clips exteriores deben igualar tacos Fisher.');
ctx.params.wpcIntScrews=3;ctx.params.wpcIntAnchors=3;ctx.params.wpcExtScrews=3;ctx.params.wpcExtAnchors=3;
for(const [v,c,l] of [['2.44',51,2.44],['2.9',52,2.9]]){
  elem.marmolMerma=0;
  assert.equal(get(run('marmoleado',v,{area:1.22*l}),c),1);
  elem.marmolMerma=22;
  assert.equal(get(run('marmoleado',v,{area:1.22*l}),c),2);
  assert.equal(get(run('marmoleado',v,{area:8.93}),49),1);
  elem.marmolMerma=-5;
  assert.throws(()=>run('marmoleado',v,{area:8.93}),/reserva/);
}
elem.marmolMerma=0;
ctx.formats.push({system:'marmoleado',id:'fmt_marm',code:'MPI10002',name:'Prueba',length:2,width:1,thickness:4});
assert.equal(get(run('marmoleado','fmt_marm',{area:6}),10002),3);
for(const largo of [.01,.1,.25,1,1.5,1.95,2,3,4,5.95,6,7,8,11.9,12,17.85,20,34.5]){
  for(const ancho of [.1,.25,.3,1,2,3,4.25,6,7,11.9,13.7]){
    for(const [v,c,b] of [['0.25',42,.25],['0.30',56,.3]]){
      const r=pvc(largo,ancho,v);
      assert(get(r,c)*b*5.95>=largo*ancho-1e-10);
      assert.equal(get(r,44)??0,(Math.ceil(largo/5.95-1e-9)-1)*Math.ceil(ancho/5.95-1e-9));
      assert(r.items.every(it=>Number.isSafeInteger(it.qty)&&it.qty>=0));
    }
  }
}
console.log('PASS',n,'casos PVC, WPC interior y exterior, marmoleados.');
}

{
const extract=take;
const ctx={
 assert, console, get:k=>({valueAsNumber:({spcCaja:2.2,spcBarra:2.4})[k]}),
};
ctx.window=ctx;
vm.runInNewContext(extract('const MPI_FIELDS=','  // ── Helpers matemáticos')+extract('  function mpiPresentacion(','  function calcular(){')+
   extract('const fmt=(n,d=3)','const num=(id)')+
   extract('const ROOF_MODEL_CODES=','let CAT_ACCESSORIES=')+
   extract('function render(r,s,totals){','function calculate(){')+`
 const line=(code,qty,unit,price=1)=>mpiPrecioLinea({code:'MPI'+String(code).padStart(5,'0'),qty},{unit,price});
 const check=(expected,...args)=>assert.equal(line(...args).centavos,expected,JSON.stringify(args));
 check(1500,13,40,'caja',15);check(3000,13,101,'caja',15);check(160,13,40,'unidad',0.04);
 check(3000,53,3,'caja',10);check(15400,53,7,'metro_cuadrado',10);check(7000,53,7,'unidad',10);
 check(3360,54,7,'metro_lineal',2);
 check(1437,45,29,'metro_cuadrado',1.05);
 check(4465,1,15,'metro_cuadrado');check(432,23,6,'metro_cuadrado');
 check(2380,42,16,'metro_cuadrado');check(1785,56,10,'metro_cuadrado');
 check(595,44,1,'metro_lineal');check(2440,35,10,'metro_lineal');check(1415,52,4,'metro_cuadrado');
 check(0,13,1,'unidad',0.004);check(1,13,1,'unidad',0.005);
 check(101,13,1,'unidad',1.005);
 check(undefined,13,1,'metro_lineal');check(undefined,13,1,'unidad',0);check(undefined,71,25,'caja');
 check(undefined,14,10,'metro_cuadrado',100);check(undefined,14,0,'unidad',50);
 check(undefined,18,10,'caja',10);check(undefined,35,4,'cartucho',12);
 mpiConfig.formats=[{code:'MPI00456',length:2.5,width:1.42}];
 check(710,456,2,'metro_cuadrado');
 mpiConfig.familyAccessories=[{system:'pared_doble',code:'MPI00756',unit:'metro_lineal',commercialLength:5}];
 tipoActivo='pared_doble';
 check(1300,756,13,'metro_lineal');check(undefined,756,13,'unidad');
 assert.equal(mpiImportes([{},{}],15)[0][0],'Importes por confirmar');
 const suma=mpiImportes([line(53,7,'metro_cuadrado',10),line(54,7,'metro_lineal',2),line(55,0,'unidad',0)],15);
 assert.equal(suma[0][1],'$187,60');assert.equal(suma[1][1],'$28,14');assert.equal(suma[2][1],'$215,74');
 assert.equal(suma[2][0],'Total con IVA');
 assert.equal(mpiImportes([line(13,40,'caja',15),line(14,2,'unidad',0)],15)[2][0],'Total parcial con IVA');
 const cent=mpiImportes([line(13,1,'unidad',1.005),line(13,1,'unidad',1.005)],15);
 assert.equal(cent[0][1],'$2,02');assert.equal(cent[2][1],'$2,32');
 const red=mpiImportes([line(13,1,'unidad',0.1)],15);
 assert.equal(red[1][1],'$0,02');
 const engine={modelLabel:()=> 'Teja española'},target={},el=()=>target,prepared={catalogItems:[]};
 const CAT_ACCESSORIES=[{id:'ridge',length:2.5}];
 const s={model:'espanola',project:'Prueba',totalWidth:1.05,width:.96,reserve:0};
 const r={accessories:[],totalArea:47,screws:null,count:12,reserveCount:0};
 const roof=()=>{render(r,s,{'4.161':12});return target.innerHTML;};
 window.MPI_PRICE_CATALOG={MPI00057:{price:10,unit:'metro_cuadrado'},MPI00061:{price:5,unit:'metro_lineal'}};
 window.MPI_PRICE_VAT_RATE=15;window.MPI_SHOW_PRICES=false;
 assert(!roof().includes('$'));
 window.MPI_SHOW_PRICES=true;
 assert(roof().includes('$524,29'));assert(roof().includes('$602,93'));assert(roof().includes('Total con IVA'));
 window.MPI_PRICE_CATALOG.MPI00057.unit='metro_lineal';
 assert(roof().includes('$499,32'));
 window.MPI_PRICE_CATALOG.MPI00057.unit='unidad';
 assert(roof().includes('$120,00'));assert(roof().includes('$138,00'));
 prepared.catalogItems.push({id:'ridge',code:'MPI00061',name:'Cumbrera',method:'linear',length:8,useful:2.15,unit:'pieza',qty:4});
 assert(roof().includes('$50,00'));assert(roof().includes('$195,50'));
 delete window.MPI_PRICE_CATALOG.MPI00057;
 assert(roof().includes('Por cotizar'));assert(roof().includes('Total parcial con IVA'));
 window.MPI_PRICE_CATALOG={};
 assert(roof().includes('Importes por confirmar'));
 console.log('PASS precios de materiales y cubiertas, unidades comerciales, redondeo e IVA, subtotales parciales y precios ocultos.');
`,ctx);
}
