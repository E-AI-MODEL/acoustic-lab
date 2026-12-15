import test from 'node:test';
import assert from 'node:assert/strict';
import {visualParts} from '../packages/core/atelier-geometry.mjs';
const dim={length:8,width:6,height:3},desk={id:'O1',type:'desk',x:3,y:2,z:.2,w:1.2,d:.6,h:.75,rotation:90};
test('blueprint decomposition creates tabletop and four legs in the rotated measured envelope',()=>{
 const parts=visualParts(dim,[desk]);assert.equal(parts.length,5);assert.equal(parts.filter(p=>p.material==='metal').length,4);
 const points=parts.flatMap(p=>p.triangles.flat());
 for(let i=0;i<3;i++){const a=points.map(p=>p[i]),expected=[[2.7,3.3],[3.4,4.6],[.2,.95]][i];assert.ok(Math.abs(Math.min(...a)-expected[0])<1e-8);assert.ok(Math.abs(Math.max(...a)-expected[1])<1e-8);}
 assert.equal(visualParts(dim,[{...desk,type:'chair'}]).length,6);
});
test('source and receiver preserve metric coordinates; no invented geometry',()=>{
 assert.deepEqual(visualParts(dim,[{id:'O1',type:'source',x:1,y:2,z:1.4}]),[{id:'O1',kind:'source',point:[1,4,1.4]}]);
 assert.throws(()=>visualParts(dim,[{...desk,x:100}]));
});
