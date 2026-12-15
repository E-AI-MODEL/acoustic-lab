// Explicit synthetic acoustic assumptions; no product or measured values.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {defaultScene,validateScene,FACES,makeProject} from '../../packages/core/room.mjs';
import {createObject,corners} from '../../packages/core/layout.mjs';
const seed=JSON.parse(await readFile(new URL('../../data/materials/references.json',import.meta.url),'utf8')).records;
const output=resolve(process.argv[2]??'artifacts/twin-fixtures');await mkdir(output,{recursive:true});
const frequencies=[125,250,500,1000,2000,4000];
const synthetic=(id,alpha)=>({ ...seed[0],id,name:id,configuration:'Synthetic uniform energy absorption; ideal opaque surfaces',basis:'simulation-reference',status:'user-confirmed',bands:frequencies.map(hz=>({hz,value:alpha,evidence:'Synthetic solver feasibility fixture'})),provenance:{reference:'Synthetic mathematical fixture',locator:'validation/digital-twin/fixtures.mjs',method:'Explicit assumed energy coefficient, not measured',license:'Repository fixture',sha256:null}});
const wall=synthetic('fixture-wall',.25),panel=synthetic('fixture-panel',.45);
const base=defaultScene(seed),d=base.dimensions;
const source={...createObject('source',d,'O1'),x:2,y:3,z:1.5};
const receiver={...createObject('receiver',d,'O2'),x:6,y:3,z:1.5};
const screen={...createObject('partition',d,'O3'),x:4,y:3,z:.2,w:.1,d:2.5,h:2.4,rotation:0};
const surfaces=Object.fromEntries(FACES.map(f=>[f,{baseId:wall.id,treatment:null}]));
const vector=p=>({X:p.x,Y:p.y,Z:p.z});
const Q={W:1,X:0,Y:0,Z:0};
// Closed outer envelope with inward normals; closed inner obstacle reversed so
// its normals face the air. Distinct shells deliberately test upstream volume
// and occlusion assumptions. No coincident/overlapping surfaces in this fixture.
const faces=[[0,3,4],[3,7,4],[1,5,2],[2,5,6],[0,4,1],[1,4,5],[3,2,7],[2,6,7],[0,1,3],[1,2,3],[4,7,5],[5,7,6]];
function boxTriangles(foot,z,h,reverse=false){const v=[...foot.map(p=>vector({...p,z})),...foot.map(p=>vector({...p,z:z+h}))];return faces.map(([a,b,c])=>({V0:v[a],V1:v[reverse?c:b],V2:v[reverse?b:c]}));}
function exchange(scene){
 const s=validateScene(scene),d=s.dimensions;
 const outer=boxTriangles([{x:0,y:0},{x:d.length,y:0},{x:d.length,y:d.width},{x:0,y:d.width}],0,d.height);
 const objects=s.layout.filter(o=>o.type!=='source'&&o.type!=='receiver');
 const triangles=[...outer],materialIds=outer.map(()=>wall.id);
 for(const o of objects){triangles.push(...boxTriangles(corners(o),o.z,o.h,true));materialIds.push(...Array(12).fill(panel.id));}
 const material=r=>({name:r.name,absorptionByBand:frequencies.map(hz=>r.bands.find(b=>b.hz===hz).value),scatteringByBand:frequencies.map(()=>.15)});
 const src=s.layout.find(o=>o.type==='source'),rec=s.layout.find(o=>o.type==='receiver');
 return {room:{kind:'mesh',mesh:{Triangles:triangles},meshMaterial:wall.id,triangleMaterials:materialIds},materials:{[wall.id]:material(wall),[panel.id]:material(panel)},sources:[{position:vector(src),orientation:Q,gainDb:0,directivity:{type:'omni'}}],receivers:[{position:vector(rec),orientation:Q,type:'omni'}],bandSpec:{CenterFreqs:frequencies,LowerEdges:frequencies.map(f=>f/Math.SQRT2),UpperEdges:frequencies.map(f=>f*Math.SQRT2)},sampleRate:24000};
}
for(const [name,layout] of [['clear',[source,receiver]],['blocked',[source,receiver,screen]],['moved',[source,receiver,{...screen,y:1.5}]]]){
 const scene=validateScene({...base,materials:[wall],surfaces,layout});
 await writeFile(resolve(output,name+'.project.json'),JSON.stringify(makeProject(scene),null,2)+'\n');
 await writeFile(resolve(output,name+'.scene.json'),JSON.stringify(exchange(scene),null,2)+'\n');
}
await writeFile(resolve(output,'provenance.json'),JSON.stringify({scope:'Synthetic fixture only; geometry comes from actual room scene and layout package',materialSnapshots:[wall,panel],scattering:{value:.15,basis:'Explicit synthetic fixture; not a measured value'},sourceGain:'relative, uncalibrated',soundSpeedMps:343,expected:{clearDirect:true,blockedDirect:false,movedDirect:true,distanceM:4,delayS:4/343},limitations:['One source/receiver','One detached, opaque rectangular obstacle','No floor-contact/overlap/complex furniture mesh','No wall treatment geometry','No material library transfer or UI activation']},null,2)+'\n');
