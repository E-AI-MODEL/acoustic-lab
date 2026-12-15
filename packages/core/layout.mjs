// Metric geometry only. No furnishing, source, receiver or obstacle is a solver input.
export const TYPES=Object.freeze({
 desk:{label:'Tafel',w:1.2,d:.6,h:.75},chair:{label:'Stoel',w:.45,d:.45,h:.85},
 cabinet:{label:'Kast',w:1,d:.45,h:1.8},partition:{label:'Scheidingswand',w:1.5,d:.1,h:1.8},
 panel:{label:'Paneel',w:1.2,d:.08,h:1.2},sofa:{label:'Bank',w:1.8,d:.8,h:.85},
 source:{label:'Geluidsbron',point:true},receiver:{label:'Meetpunt',point:true}
});
const EPS=1e-8;
const number=(n,min,max,name)=>{if(!Number.isFinite(n)||n<min-EPS||n>max+EPS)throw Error(name+' past niet binnen de ruimte.');return Math.min(max,Math.max(min,n));};
export function extents(o){if(TYPES[o.type]?.point)return {x:0,y:0};const a=o.rotation*Math.PI/180;return {x:(Math.abs(Math.cos(a))*o.w+Math.abs(Math.sin(a))*o.d)/2,y:(Math.abs(Math.sin(a))*o.w+Math.abs(Math.cos(a))*o.d)/2};}
export function validateObject(o,dim){
 if(!Object.hasOwn(TYPES,o?.type)||typeof o.id!=='string'||!/^O[1-9][0-9]{0,5}$/.test(o.id))throw Error('Ongeldig object.');
 const t=TYPES[o.type],base={id:o.id,type:o.type,x:number(o.x,0,dim.length,'X'),y:number(o.y,0,dim.width,'Y'),z:number(o.z,0,dim.height,'Hoogte')};
 if(t.point)return base;
 const clean={...base,w:number(o.w,.05,dim.length,'Breedte'),d:number(o.d,.05,dim.width,'Diepte'),h:number(o.h,.05,dim.height,'Objecthoogte'),rotation:number(o.rotation,-180,180,'Rotatie')};
 const e=extents(clean);if(clean.x<e.x-EPS||clean.x>dim.length-e.x+EPS||clean.y<e.y-EPS||clean.y>dim.width-e.y+EPS||clean.z+clean.h>dim.height+EPS)throw Error('Object '+o.id+' valt buiten de ruimte. Verplaats of verklein het object eerst.');
 return clean;
}
export function validateLayout(layout,dim){
 if(layout===undefined)return []; // migrate earlier project exports without layout.
 if(!Array.isArray(layout)||layout.length>100)throw Error('Maximaal 100 objecten.');
 const clean=layout.map(o=>validateObject(o,dim));if(new Set(clean.map(o=>o.id)).size!==clean.length)throw Error('Dubbele object-ID.');return clean;
}
export function nextId(layout){const used=new Set(layout.map(o=>o.id));for(let i=1;i<=999999;i++)if(!used.has('O'+i))return 'O'+i;throw Error('Geen vrij object-ID.');}
export function createObject(type,dim,id,x=dim.length/2,y=dim.width/2){
 const t=TYPES[type];if(!t)throw Error('Onbekend objecttype.');
 if(t.point)return validateObject({id,type,x,y,z:Math.min(1.5,dim.height)},dim);
 return validateObject({id,type,x,y,z:0,w:Math.min(t.w,dim.length),d:Math.min(t.d,dim.width),h:Math.min(t.h,dim.height),rotation:0},dim);
}
export function moveObject(o,dim,x,y){
 const e=extents(o);return validateObject({...o,x:Math.min(dim.length-e.x,Math.max(e.x,x)),y:Math.min(dim.width-e.y,Math.max(e.y,y))},dim);
}
export function duplicateObject(o,layout,dim){
 const e=extents(o),id=nextId(layout);for(const [dx,dy] of [[e.x*2+.15,0],[-e.x*2-.15,0],[0,e.y*2+.15],[0,-e.y*2-.15],[.3,.3]]){
  try{const copy=validateObject({...o,id,x:o.x+dx,y:o.y+dy},dim);return copy;}catch{}
 }throw Error('Geen ruimte naast dit object; verplaats of verklein het eerst.');
}
export function corners(o){const a=o.rotation*Math.PI/180;return [[-o.w/2,-o.d/2],[o.w/2,-o.d/2],[o.w/2,o.d/2],[-o.w/2,o.d/2]].map(([x,y])=>({x:o.x+x*Math.cos(a)-y*Math.sin(a),y:o.y+x*Math.sin(a)+y*Math.cos(a)}));}
export function preset(name,dim){
 if(name==='empty')return [];
 if(!['rows','groups','u','meeting'].includes(name))throw Error('Onbekende opstelling.');
 if(dim.length<4||dim.width<4||dim.height<1.8)throw Error('Deze opstelling vereist minimaal 4 × 4 × 1,8 m. Kies een lege opstelling voor kleinere ruimtes.');
 const out=[],L=dim.length,W=dim.width;
 function add(type,x,y,patch={}){out.push(validateObject({...createObject(type,dim,nextId(out),L*x,W*y),...patch},dim));}
 const desk=(x,y,rotation=0)=>add('desk',x,y,{w:Math.min(1.2,L*.22),d:Math.min(.6,W*.14),rotation});
 const chair=(x,y,rotation=0)=>add('chair',x,y,{rotation});
 if(name==='rows'){for(const y of [.35,.68])for(const x of [.22,.5,.78]){desk(x,y);chair(x,y+.135);}}
 if(name==='groups'){for(const x of [.27,.73])for(const y of [.27,.68]){desk(x,y);chair(x,y-.15);chair(x,y+.15);}}
 if(name==='u'){for(const y of [.32,.66]){desk(.2,y,90);chair(.33,y,90);desk(.8,y,90);chair(.67,y,-90);}desk(.5,.2);chair(.5,.33);}
 if(name==='meeting'){add('desk',.5,.5,{w:Math.min(2.4,L*.6),d:Math.min(1.2,W*.3)});for(const x of [.33,.5,.67]){chair(x,.25);chair(x,.75,180);}}
 add('source',.5,.1);add('receiver',.5,.9);return validateLayout(out,dim);
}
