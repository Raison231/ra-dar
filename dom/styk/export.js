/* Стык: запись файлов. STL, 3MF, STEP (AP214), DXF R12, SVG, OBJ, OpenSCAD, макрос FreeCAD, CSV, ZIP */
(function(root){
const S=root.Styk||require('./engine.js');const enc=new TextEncoder();
const n6=x=>{const v=+x.toFixed(6);return Object.is(v,-0)?'0':String(v)},n3=x=>{const v=+x.toFixed(3);return Object.is(v,-0)?'0':String(v)};
const KIND={strut:'Стержень',hub:'Диск узла',base:'Опора',panel:'Панель',splice:'Накладка',item:'Предмет'};
const eng=M=>M.engrave||0;
const xml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const CT=(()=>{const t=new Uint32Array(256);for(let i=0;i<256;i++){let c=i;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[i]=c>>>0}return t})();
const crc=b=>{let c=~0>>>0;for(let i=0;i<b.length;i++)c=CT[(c^b[i])&255]^(c>>>8);return(~c)>>>0};
/* архив со сжатием, если браузер умеет; иначе без сжатия */
async function zipSmall(files){if(typeof CompressionStream==='undefined')return zip(files);const F=[];for(const f of files){const b=typeof f.data==='string'?enc.encode(f.data):f.data;try{const z=new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());F.push(z.length<b.length?{name:f.name,data:z,raw:b.length,crc:crc(b)}:{name:f.name,data:b})}catch{F.push({name:f.name,data:b})}}return zip(F)}
function zip(files){const parts=[],cen=[];let off=0;const d=new Date(),dt=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate(),tm=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1);
 for(const f of files){const nm=enc.encode(f.name),b=typeof f.data==='string'?enc.encode(f.data):new Uint8Array(f.data.buffer||f.data,f.data.byteOffset||0,f.data.byteLength),c=f.raw?f.crc:crc(b),raw=f.raw||b.length,mt=f.raw?8:0;
  const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x800,true);h.setUint16(8,mt,true);h.setUint16(10,tm,true);h.setUint16(12,dt,true);h.setUint32(14,c,true);h.setUint32(18,b.length,true);h.setUint32(22,raw,true);h.setUint16(26,nm.length,true);
  parts.push(new Uint8Array(h.buffer),nm,b);const e=new DataView(new ArrayBuffer(46));e.setUint32(0,0x02014b50,true);e.setUint16(4,20,true);e.setUint16(6,20,true);e.setUint16(8,0x800,true);e.setUint16(10,mt,true);e.setUint16(12,tm,true);e.setUint16(14,dt,true);e.setUint32(16,c,true);e.setUint32(20,b.length,true);e.setUint32(24,raw,true);e.setUint16(28,nm.length,true);e.setUint32(42,off,true);cen.push(new Uint8Array(e.buffer),nm);off+=30+nm.length+b.length}
 const cs=cen.reduce((s,x)=>s+x.length,0),z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,files.length,true);z.setUint16(10,files.length,true);z.setUint32(12,cs,true);z.setUint32(16,off,true);
 const all=[...parts,...cen,new Uint8Array(z.buffer)],out=new Uint8Array(all.reduce((s,x)=>s+x.length,0));let o=0;for(const x of all){out.set(x,o);o+=x.length}return out}

function stl(tris){const b=new DataView(new ArrayBuffer(84+tris.length*50));b.setUint32(80,tris.length,true);let o=84;for(const t of tris){const u=S.V.sub(t[1],t[0]),v=S.V.sub(t[2],t[0]),n=S.V.nrm(S.V.cross(u,v));for(const p of[n,...t])for(let i=0;i<3;i++){b.setFloat32(o,p[i],true);o+=4}o+=2}return new Uint8Array(b.buffer)}
const placed=(p,M,e)=>S.mesh(p.type,e).map(t=>t.map(v=>S.world(p.m,v[0],v[1],v[2])));
function stlAll(R){const T=[];for(const p of R.parts)for(const t of placed(p,R.M,0))T.push(t);return stl(T)}
function indexed(tris){const m=new Map(),v=[],f=[];for(const t of tris){const ix=t.map(p=>{const k=n6(p[0])+' '+n6(p[1])+' '+n6(p[2]);if(!m.has(k)){m.set(k,v.length);v.push(p)}return m.get(k)});if(ix[0]!==ix[1]&&ix[1]!==ix[2]&&ix[0]!==ix[2])f.push(ix)}return{v,f}}
function tmf(objs,items,title){ // objs:[{name,tris}] items:[{obj,m:12 чисел}]
 let o='';objs.forEach((x,i)=>{const{v,f}=indexed(x.tris);o+=`<object id="${i+1}" type="model" name="${xml(x.name)}"><mesh><vertices>${v.map(p=>`<vertex x="${n6(p[0])}" y="${n6(p[1])}" z="${n6(p[2])}"/>`).join('')}</vertices><triangles>${f.map(t=>`<triangle v1="${t[0]}" v2="${t[1]}" v3="${t[2]}"/>`).join('')}</triangles></mesh></object>\n`});
 const model=`<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="ru-RU" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Title">${xml(title)}</metadata><metadata name="Application">Styk</metadata><resources>${o}</resources><build>${items.map(i=>`<item objectid="${i.obj+1}" transform="${i.m.map(n6).join(' ')}"/>`).join('')}</build></model>`;
 return zip([{name:'[Content_Types].xml',data:'<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'},{name:'_rels/.rels',data:'<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'},{name:'3D/3dmodel.model',data:model}])}
function plate3mf(s,M,title){const ts=[...new Set(s.items.map(i=>i.t))];return tmf(ts.map(t=>({name:`${t.label} ${KIND[t.kind]}`,tris:S.mesh(t,eng(M))})),s.items.map(i=>{const c=Math.cos(i.a),q=Math.sin(i.a);return{obj:ts.indexOf(i.t),m:[c,q,0,-q,c,0,0,0,1,i.x,i.y,0]}}),title)}
function assembly3mf(R,title){const ts=[...new Set(R.parts.map(p=>p.type))];return tmf(ts.map(t=>({name:t.label,tris:S.mesh(t,0)})),R.parts.map(p=>({obj:ts.indexOf(p.type),m:[...p.m.X,...p.m.Y,...p.m.W,p.m.o[0],p.m.o[1],p.m.o[2]-R.floor]})),title)}
function obj(R){let o='# Styk, mm\n',k=1;for(const p of R.parts){const{v,f}=indexed(placed(p,R.M,0));o+=`o ${p.type.label}_${p.id}\n`+v.map(a=>`v ${n3(a[0])} ${n3(a[2]-R.floor)} ${n3(-a[1])}\n`).join('')+f.map(t=>`f ${t[0]+k} ${t[1]+k} ${t[2]+k}\n`).join('');k+=v.length}return o}

/* раскладка листа в координатах заготовки */
function sheetGeo(s){return s.items.map(i=>{const tr=P=>S.rot2(P,i.a).map(p=>[p[0]+i.x,p[1]+i.y]);return{t:i.t,out:tr(i.t.prof.out),holes:i.t.prof.holes.map(h=>h.r?{c:tr([h.c])[0],r:h.r}:{pts:tr(h.pts)}),marks:(i.t.marks||[]).map(tr)}})}
function dxf(geo,st){const L=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1009','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','TABLES','0','TABLE','2','LAYER','70','3'];
 for(const[n,c]of[['CUT',1],['ENGRAVE',5],['SHEET',8]])L.push('0','LAYER','2',n,'70','0','62',''+c,'6','CONTINUOUS');L.push('0','ENDTAB','0','ENDSEC','0','SECTION','2','ENTITIES');
 const poly=(P,ly)=>{L.push('0','POLYLINE','8',ly,'66','1','10','0','20','0','30','0','70','1');for(const p of P)L.push('0','VERTEX','8',ly,'10',n3(p[0]),'20',n3(p[1]),'30','0');L.push('0','SEQEND','8',ly)};
 if(st)poly([[0,0],[st[0],0],[st[0],st[1]],[0,st[1]]],'SHEET');
 for(const g of geo){for(const h of g.holes)h.r?L.push('0','CIRCLE','8','CUT','10',n3(h.c[0]),'20',n3(h.c[1]),'30','0','40',n3(h.r)):poly(h.pts,'CUT');poly(g.out,'CUT');g.marks.forEach(m=>poly(m,'ENGRAVE'))}
 L.push('0','ENDSEC','0','EOF');return L.join('\r\n')+'\r\n'}
const d=(P,H)=>'M'+P.map(p=>n3(p[0])+' '+n3(H-p[1])).join('L')+'Z';
function svg(geo,st,opt={}){const H=st[1];return`<svg xmlns="http://www.w3.org/2000/svg" width="${st[0]}mm" height="${st[1]}mm" viewBox="0 0 ${st[0]} ${st[1]}"><g id="CUT" fill="${opt.fill||'none'}" fill-rule="evenodd" stroke="${opt.stroke||'#f00'}" stroke-width="${opt.sw||.1}">${geo.map((g,i)=>`<path data-t="${xml(g.t.label)}" d="${d(g.out,H)}${g.holes.map(h=>d(S.holePts(h,48),H)).join('')}"/>`).join('')}</g><g id="ENGRAVE" fill="${opt.mark||'none'}" stroke="${opt.mark?'none':'#00f'}" stroke-width=".1">${geo.map(g=>g.marks.map(m=>`<path d="${d(m,H)}"/>`).join('')).join('')}</g></svg>`}

/* STEP: точные твёрдые тела, круглые отверстия настоящими цилиндрами */
function step(bodies,name){const L=[];const e=s=>{L.push(s);return'#'+L.length};const F=(x,k=8)=>{let s=String(+(+x).toFixed(k));if(s.includes('e')||s==='-0')s='0';return s.includes('.')?s:s+'.'};
 const P=p=>e(`CARTESIAN_POINT('',(${p.map(x=>F(x)).join(',')}))`),D=p=>e(`DIRECTION('',(${p.map(x=>F(x,11)).join(',')}))`),A=(o,z,x)=>e(`AXIS2_PLACEMENT_3D('',${P(o)},${D(z)},${D(x)})`);
 const solids=[];
 for(const b of bodies){const m=b.m,T=b.type.T,W=(x,y,z)=>S.world(m,x,y,z),neg=v=>v.map(c=>-c);const out=S.area2(b.type.prof.out)>0?b.type.prof.out:[...b.type.prof.out].reverse();
  const loops=[out,...b.type.prof.holes.filter(h=>h.pts).map(h=>S.area2(h.pts)<0?h.pts:[...h.pts].reverse())],cir=b.type.prof.holes.filter(h=>h.r),faces=[],bot=[],top=[];
  const edge=(v1,v2,p,q)=>{const l=S.V.len(S.V.sub(q,p));return e(`EDGE_CURVE('',${v1},${v2},${e(`LINE('',${P(p)},${e(`VECTOR('',${D(S.V.nrm(S.V.sub(q,p)))},${F(l)})`)})`)},.T.)`)},oe=(c,s)=>e(`ORIENTED_EDGE('',*,*,${c},${s?'.T.':'.F.'})`);
  loops.forEach((l,li)=>{const n=l.length,b3=l.map(p=>W(p[0],p[1],0)),t3=l.map(p=>W(p[0],p[1],T)),vb=b3.map(p=>e(`VERTEX_POINT('',${P(p)})`)),vt=t3.map(p=>e(`VERTEX_POINT('',${P(p)})`));
   const eb=l.map((_,i)=>edge(vb[i],vb[(i+1)%n],b3[i],b3[(i+1)%n])),et=l.map((_,i)=>edge(vt[i],vt[(i+1)%n],t3[i],t3[(i+1)%n])),ev=l.map((_,i)=>edge(vb[i],vt[i],b3[i],t3[i]));
   l.forEach((_,i)=>{const j=(i+1)%n,x=S.V.nrm(S.V.sub(b3[j],b3[i])),nn=S.V.cross(x,m.W);const lp=e(`EDGE_LOOP('',(${oe(eb[i],1)},${oe(ev[j],1)},${oe(et[i],0)},${oe(ev[i],0)}))`);faces.push(e(`ADVANCED_FACE('',(${e(`FACE_OUTER_BOUND('',${lp},.T.)`)}),${e(`PLANE('',${A(b3[i],nn,x)})`)},.T.)`))});
   const lt=e(`EDGE_LOOP('',(${et.map(c=>oe(c,1)).join(',')}))`),lb=e(`EDGE_LOOP('',(${[...eb].reverse().map(c=>oe(c,0)).join(',')}))`),K=li?'FACE_BOUND':'FACE_OUTER_BOUND';top.push(e(`${K}('',${lt},.T.)`));bot.push(e(`${K}('',${lb},.T.)`))});
  for(const h of cir){const c0=W(h.c[0],h.c[1],0),c1=W(h.c[0],h.c[1],T),p0=W(h.c[0]+h.r,h.c[1],0),p1=W(h.c[0]+h.r,h.c[1],T),v0=e(`VERTEX_POINT('',${P(p0)})`),v1=e(`VERTEX_POINT('',${P(p1)})`);
   const k0=e(`EDGE_CURVE('',${v0},${v0},${e(`CIRCLE('',${A(c0,m.W,m.X)},${F(h.r)})`)},.T.)`),k1=e(`EDGE_CURVE('',${v1},${v1},${e(`CIRCLE('',${A(c1,m.W,m.X)},${F(h.r)})`)},.T.)`),sm=edge(v0,v1,p0,p1);
   const lp=e(`EDGE_LOOP('',(${oe(k0,0)},${oe(sm,1)},${oe(k1,1)},${oe(sm,0)}))`);faces.push(e(`ADVANCED_FACE('',(${e(`FACE_OUTER_BOUND('',${lp},.T.)`)}),${e(`CYLINDRICAL_SURFACE('',${A(c0,m.W,m.X)},${F(h.r)})`)},.F.)`));
   top.push(e(`FACE_BOUND('',${e(`EDGE_LOOP('',(${oe(k1,0)}))`)},.T.)`));bot.push(e(`FACE_BOUND('',${e(`EDGE_LOOP('',(${oe(k0,1)}))`)},.T.)`))}
  faces.push(e(`ADVANCED_FACE('',(${top.join(',')}),${e(`PLANE('',${A(W(0,0,T),m.W,m.X)})`)},.T.)`),e(`ADVANCED_FACE('',(${bot.join(',')}),${e(`PLANE('',${A(W(0,0,0),neg(m.W),m.X)})`)},.T.)`));
  solids.push(e(`MANIFOLD_SOLID_BREP('${b.name}',${e(`CLOSED_SHELL('',(${faces.join(',')}))`)})`))}
 const ac=e("APPLICATION_CONTEXT('core data for automotive mechanical design processes')");e(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${ac})`);
 const pc=e(`PRODUCT_CONTEXT('',${ac},'mechanical')`),pr=e(`PRODUCT('${name}','${name}','',(${pc}))`);e(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${pr}))`);const pf=e(`PRODUCT_DEFINITION_FORMATION('','',${pr})`),pd=e(`PRODUCT_DEFINITION('design','',${pf},${e(`PRODUCT_DEFINITION_CONTEXT('part definition',${ac},'design')`)})`),ps=e(`PRODUCT_DEFINITION_SHAPE('','',${pd})`);
 const lu=e('(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))'),au=e('(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))'),su=e('(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())'),un=e(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-04),${lu},'distance_accuracy_value','')`);
 const cx=e(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${un}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${lu},${au},${su}))REPRESENTATION_CONTEXT('',''))`);
 const sr=e(`ADVANCED_BREP_SHAPE_REPRESENTATION('',(${[A([0,0,0],[0,0,1],[1,0,0]),...solids].join(',')}),${cx})`);e(`SHAPE_DEFINITION_REPRESENTATION(${ps},${sr})`);
 return`ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('Styk assembly'),'2;1');\nFILE_NAME('${name}.step','${new Date().toISOString().slice(0,19)}',(''),(''),'Styk','Styk','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n${L.map((s,i)=>`#${i+1}=${s};`).join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`}
const up=(R,p)=>({...p.m,o:[p.m.o[0],p.m.o[1],p.m.o[2]-R.floor]});
const stepAll=R=>step(R.parts.filter(p=>p.type.prof).map(p=>({type:p.type,m:up(R,p),name:`${p.type.label}_${p.id}`})),'styk_model');
const stepPart=t=>step([{type:t,name:t.label,m:{o:[0,0,0],X:[1,0,0],Y:[0,1,0],W:[0,0,1]}}],'part_'+t.label);

const pj=R=>{const ts=R.types.filter(t=>t.prof);return{types:ts.map(t=>({label:t.label,kind:t.kind,t:+t.T.toFixed(3),out:t.prof.out.map(p=>p.map(x=>+x.toFixed(4))),holes:t.prof.holes.map(h=>h.r?{c:h.c.map(x=>+x.toFixed(4)),r:+h.r.toFixed(4)}:{pts:h.pts.map(p=>p.map(x=>+x.toFixed(4)))})})),parts:R.parts.filter(p=>p.type.prof).map(p=>{const m=up(R,p);return[ts.indexOf(p.type),[m.X[0],m.Y[0],m.W[0],m.o[0],m.X[1],m.Y[1],m.W[1],m.o[1],m.X[2],m.Y[2],m.W[2],m.o[2]].map(x=>+x.toFixed(7))]})}};
function fcmacro(R){return`# -*- coding: utf-8 -*-
# Styk: FreeCAD macro. Macro > Macros > Execute. Builds every part as a native solid.
import json
import FreeCAD as App, Part
DATA = json.loads(r'''${JSON.stringify(pj(R))}''')
NAMES = {'strut': 'Struts', 'hub': 'Hubs', 'base': 'Bases', 'panel': 'Panels', 'splice': 'Splices', 'item': 'Items'}
doc = App.newDocument('Styk')
V = App.Vector
def wire(pts):
    v = [V(p[0], p[1], 0) for p in pts]
    return Part.Wire(Part.makePolygon(v + [v[0]]))
shapes, groups = [], {}
for t in DATA['types']:
    face = Part.Face(wire(t['out']))
    solid = face.extrude(V(0, 0, t['t']))
    tools = []
    for h in t['holes']:
        if 'r' in h:
            tools.append(Part.makeCylinder(h['r'], t['t'] + 2, V(h['c'][0], h['c'][1], -1)))
        else:
            f = Part.Face(wire(h['pts'])); f.translate(V(0, 0, -1)); tools.append(f.extrude(V(0, 0, t['t'] + 2)))
    if tools:
        solid = solid.cut(Part.makeCompound(tools))
    shapes.append(solid.Solids[0])
for i, (k, m) in enumerate(DATA['parts']):
    t = DATA['types'][k]
    if t['kind'] not in groups:
        groups[t['kind']] = doc.addObject('App::DocumentObjectGroup', NAMES[t['kind']])
    o = doc.addObject('Part::Feature', 'P_%s_%d' % (t['label'], i)); o.Label = '%s #%d' % (t['label'], i)
    o.Shape = shapes[k].copy()
    o.Placement = App.Placement(App.Matrix(*(m + [0, 0, 0, 1])))
    groups[t['kind']].addObject(o)
doc.recompute()
if App.GuiUp:
    import FreeCADGui as Gui
    Gui.activeDocument().activeView().viewIsometric(); Gui.SendMsgToActiveView('ViewFit')
`}
function scad(R){const D=pj(R),a=P=>'['+P.map(p=>`[${p[0]},${p[1]}]`).join(',')+']';return`// Styk: OpenSCAD, mm. explode=0 собрано, 1 разнесено\nexplode=0;\n$fn=48;\n`+D.types.map((t,i)=>`module t${i}(){ // ${t.label}\n linear_extrude(${t.t}) difference(){ polygon(${a(t.out)}); ${t.holes.map(h=>h.r?`translate([${h.c}]) circle(r=${h.r});`:`polygon(${a(h.pts)});`).join(' ')} }\n}\n`).join('')+D.parts.map(([k,m])=>`translate([${n3(m[3]*.6)},${n3(m[7]*.6)},${n3(m[11]*.6)}]*explode) multmatrix([[${m.slice(0,4)}],[${m.slice(4,8)}],[${m.slice(8,12)}],[0,0,0,1]]) t${k}();`).join('\n')+'\n'}
function csv(R,st){const q=s=>`"${String(s).replace(/"/g,'""')}"`,n=x=>String(+x.toFixed(2)).replace('.',',');const M=R.M;const W=[['Обозначение','Вид','Кол-во','Толщина, мм','Длина, мм','Ширина, мм','Площадь, см²','Масса 1 шт., г']];
 for(const t of R.types){if(!t.prof){W.push([t.label,t.meta.name||'Модель',t.n,'','','','','']);continue}const b=S.bbox2(t.prof.out),w=[b[2]-b[0],b[3]-b[1]].sort((a,c)=>c-a);W.push([t.label,t.kind==='item'?t.meta.name:KIND[t.kind],t.n,n(t.T),n(w[0]),n(w[1]),n(t.area/100),n(t.vol*M.rho*M.fill/1000)])}
 W.push([]);W.push(['Крепёж','Болт узла с гайкой и двумя шайбами',st.bolts,st.bolt]);if(st.spBolts)W.push(['Крепёж','Болт накладки с гайкой',st.spBolts,st.spBolt]);return'\ufeff'+W.map(r=>r.map(q).join(';')).join('\r\n')}
root.StykX={zip,zipSmall,stl,stlAll,tmf,plate3mf,assembly3mf,obj,dxf,svg,sheetGeo,step,stepAll,stepPart,fcmacro,scad,csv,placed,KIND,xml,indexed,crc};
if(typeof module!=='undefined')module.exports=root.StykX;
})(typeof window!=='undefined'?window:globalThis);
