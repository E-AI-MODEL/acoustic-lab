// The original blueprint tabletop / four legs / chair-back decomposition,
// adapted to the user's measured envelope and rotation. Visual geometry only.
import {validateLayout,TYPES} from './layout.mjs';
export function visualParts(dimensions,layout){
 const objects=validateLayout(layout,dimensions),parts=[];
 for(const o of objects){
  if(TYPES[o.type].point){parts.push({id:o.id,kind:o.type,point:[o.x,dimensions.width-o.y,o.z]});continue;}
  const a=o.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const transform=([x,y,z])=>[o.x+c*x-s*y,dimensions.width-(o.y+s*x+c*y),o.z+z];
  function box(kind,material,x,y,z,w,d,h){
   if(!(w>0&&d>0&&h>0))return;
   const q=[[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z],[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]].map(transform);
   // Reflection of the plan Y axis reverses face orientation.
   const triangles=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]].flatMap(([a,b,c,d])=>[[q[a],q[c],q[b]],[q[a],q[d],q[c]]]);
   parts.push({id:o.id,kind,material,triangles});
  }
  const {w,d,h}=o,x=-w/2,y=-d/2;
  if(o.type==='desk'||o.type==='chair'){
   const seat=o.type==='desk'?h:Math.min(.45,h*.55);
   const top=Math.min(.045,seat*.22),leg=Math.min(.035,w*.13,d*.13),inset=Math.min(.045,w*.10,d*.10);
   box('furniture','oak',x,y,seat-top,w,d,top);
   for(const dx of [inset,w-inset-leg])for(const dy of [inset,d-inset-leg])box('furniture','metal',x+dx,y+dy,0,leg,leg,seat-top);
   if(o.type==='chair'){const thick=Math.min(.038,d*.15);box('furniture','oak',x,y+d-thick,seat,w,thick,h-seat);}
  }else if(o.type==='panel'||o.type==='partition')box('panel','fabric',x,y,0,w,d,h);
  else if(o.type==='sofa'){
   const seat=h*.48,arm=Math.min(.11,w*.12,d*.22);
   box('furniture','fabric',x,y,0,w,d,seat);
   box('furniture','fabric',x,y+d-arm,seat,w,arm,h-seat);
   box('furniture','fabric',x,y,seat,arm,d-arm,(h-seat)*.65);
   box('furniture','fabric',x+w-arm,y,seat,arm,d-arm,(h-seat)*.65);
  }else box('furniture','oak',x,y,0,w,d,h);
 }
 return parts;
}
