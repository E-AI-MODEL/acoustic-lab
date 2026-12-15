import {createAtelierCore} from './atelier-render-core.mjs';
import {visualParts} from './lib/atelier-geometry.mjs';
import {corners,TYPES} from './lib/layout.mjs';
// Same shaders, triangle mesh builder and lighting as the fixed studio.
// No acoustic calculation, inferred openings, or fixed A/B pressure data here.
export function mountRoomRenderer(canvas,{onRotate,onSelect}){
 let gl,core;
 try{
  gl=canvas.getContext('webgl2',{alpha:false,antialias:true,preserveDrawingBuffer:true});
  if(!gl)return null;
  core=createAtelierCore(gl);
 }catch(e){canvas.dataset.renderer='unavailable';return null;}
 const {u,faces,box,rect,cross,dot,sub,add}=core;
 const palette={oak:[[.75,.565,.363,1],2],metal:[[.24,.322,.292,1],5],fabric:[[.352,.415,.465,1],3],wall:[[.95,.912,.823,1],4],floor:[[.833,.714,.521,1],1],slab:[[.76,.736,.665,1],4],source:[[1,.71,.26,1],7],receiver:[[.31,.72,.82,1],7]};
 let model=null,key='',meshes=[],azimuth=-35,hit=[],drag=null;
 function deleteMeshes(){for(const o of meshes){gl.deleteBuffer(o.geom.buffer);gl.deleteVertexArray(o.geom.vao);}meshes=[];}
 function rebuild(scene,selected){
  deleteMeshes();const {length:L,width:W,height:H}=scene.dimensions;
  const buckets=new Map();
  function append(material,triangles,kind='object',side='',active=false){
   const id=material+'|'+kind+'|'+side+'|'+active,entry=buckets.get(id)||{material,kind,side,active,triangles:[]};
   entry.triangles.push(...triangles);buckets.set(id,entry);
  }
  append('slab',box([-.10,-.10,-.11],[L+.10,W+.10,-.015]),'base');
  append('floor',rect([0,0,0],[L,0,0],[L,W,0],[0,W,0]),'base');
  for(const [side,a,b] of [['north',[0,W,0],[L,W+.06,H]],['south',[0,-.06,0],[L,0,H]],['west',[-.06,0,0],[0,W,H]],['east',[L,0,0],[L+.06,W,H]]])append('wall',box(a,b),'wall',side);
  for(const p of visualParts(scene.dimensions,scene.layout)){
   if(p.point){
    const r=Math.max(.035,Math.min(.11,Math.min(L,W,H)*.045)),t=add(p.point,[0,0,r]),b=add(p.point,[0,0,-r]);
    const ring=[[r,0,0],[0,r,0],[-r,0,0],[0,-r,0]].map(q=>add(p.point,q));
    append(p.kind,ring.flatMap((v,i)=>[[t,v,ring[(i+1)%4]],[b,ring[(i+1)%4],v]]),'object','',p.id===selected);
   }else append(p.material,p.triangles,'object','',p.id===selected);
  }
  meshes=[...buckets.values()].map(({triangles,...o})=>({...o,geom:faces(triangles)}));
  canvas.dataset.objects=String(scene.layout.length);canvas.dataset.triangles=String(meshes.reduce((n,o)=>n+o.geom.count/3,0));
 }
 function draw(){
  if(!model||gl.isContextLost())return;
  const w=Math.round(canvas.clientWidth*Math.min(devicePixelRatio||1,2)),h=Math.round(canvas.clientHeight*Math.min(devicePixelRatio||1,2));
  if(w<2||h<2)return;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  gl.useProgram(core.pr);gl.viewport(0,0,w,h);gl.clearColor(.91,.88,.82,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);
  const {length:L,width:W,height:H}=model.dimensions,angle=azimuth*Math.PI/180-Math.PI/2,el=.62;
  const f=[-Math.cos(angle)*Math.cos(el),-Math.sin(angle)*Math.cos(el),-Math.sin(el)],r=[-Math.sin(angle),Math.cos(angle),0],up=cross(r,f),target=[L/2,W/2,H*.40];
  const bounds=[0,L].flatMap(x=>[0,W].flatMap(y=>[0,H].map(z=>sub([x,y,z],target))));
  const sx0=Math.max(...bounds.map(p=>Math.abs(dot(p,r)))),sy0=Math.max(...bounds.map(p=>Math.abs(dot(p,up))));
  const sy=Math.max(sy0,sx0/(w/h))*1.13,sx=sy*w/h,dist=Math.hypot(L,W,H)*2+1;
  for(const [k,v] of [['Target',target],['R',r],['U',up],['F',f]])gl.uniform3fv(u[k],v);
  gl.uniform2f(u.Size,sx,sy);gl.uniform1f(u.Dist,dist);gl.uniform1f(u.Persp,0);gl.uniform1f(u.Grow,1);gl.uniform1f(u.Depth,0);gl.uniform1f(u.PanelShift,0);gl.uniform1f(u.Draft,0);
  gl.uniform2f(u.RoomSize,L,W);gl.uniform2f(u.Window,-1e5,-1e5);gl.uniform1i(u.Map,0);
  // A complete texture avoids incomplete sampler bindings in the shared shader.
  const feet=model.layout.filter(o=>!TYPES[o.type].point).slice(0,6).flatMap(o=>{const p=corners(o);return [Math.min(...p.map(v=>v.x)),W-Math.max(...p.map(v=>v.y)),Math.max(...p.map(v=>v.x)),W-Math.min(...p.map(v=>v.y))];});
  while(feet.length<24)feet.push(-1e5,-1e5,-1e5,-1e5);gl.uniform4fv(u['Foot[0]'],feet);
  const far=new Set([Math.sin(angle)<0?'north':'south',Math.cos(angle)<0?'east':'west']);
  for(const o of meshes){
   if(o.kind==='wall'&&!far.has(o.side))continue;
   const [c,surface]=palette[o.material];const color=o.active?[Math.min(1,c[0]*.78+.22),Math.min(1,c[1]*.83+.13),c[2]*.8,1]:c;
   gl.uniform1i(u.Surface,surface);gl.uniform4fv(u.Color,color);gl.bindVertexArray(o.geom.vao);gl.drawArrays(gl.TRIANGLES,0,o.geom.count);
  }
  canvas.dataset.renderer='webgl2';
  canvas.dataset.glError=String(gl.getError());
  hit=model.layout.map(o=>{const p=sub([o.x,W-o.y,o.z+(o.h||0)/2],target);return {id:o.id,x:(dot(p,r)/sx+1)/2,y:(1-dot(p,up)/sy)/2,z:dot(p,f)};});
 }
 const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
 function render(scene,selected,angle){model=scene;azimuth=angle;const next=JSON.stringify([scene.dimensions,scene.layout,selected]);if(next!==key){rebuild(scene,selected);key=next;}draw();}
 const resize=new ResizeObserver(draw);resize.observe(canvas);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();canvas.dataset.renderer='lost';canvas.dispatchEvent(new CustomEvent('atelier:unavailable'));});
 canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,angle:azimuth,moved:false};canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const delta=e.clientX-drag.x;if(Math.abs(delta)>4)drag.moved=true;if(drag.moved)onRotate(drag.angle+delta*.5);});
 canvas.addEventListener('pointerup',e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;if(!d.moved){const b=canvas.getBoundingClientRect(),x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;const p=hit.map(q=>({...q,distance:Math.hypot((q.x-x)*b.width,(q.y-y)*b.height)})).filter(q=>q.distance<22).sort((a,b)=>a.distance-b.distance||a.z-b.z)[0];if(p)onSelect(p.id);}});
 canvas.addEventListener('pointercancel',()=>drag=null);
 canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();onRotate(azimuth+(e.key==='ArrowLeft'?-5:5));}});
 return {render,dispose(){resize.disconnect();deleteMeshes();gl.deleteTexture(tex);gl.deleteProgram(core.pr);}};
}
