"use strict";
(() => {
const $=id=>document.getElementById(id);
const m=JSON.parse($("meta").textContent), plan=m.plan, data=m.wave;
const [L,W,H]=plan.dimensions;
const canvas=$("view"), fig=$("stage");
const gl=canvas.getContext("webgl2",{alpha:false,antialias:true,preserveDrawingBuffer:true});
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
let shiftCM=0,revision=0,screenDrag=null,planHalf=null;
let activePanel="room",panelRev=0;
let setup=0,mode="plan",tween=0,growth=0,orient="front",slice=14,frame=14,waveError=false;
let playRun=0, compare=false, probeOpen=false;
let bytes=null,loading=false,wave=false,playing=false,animating=false,eye=false;
let az=-Math.PI/2,el=Math.PI/2,zoom=1,drag=null;
const eyeStart=[7.55,.51,1.58],eyeGoal=[2.6,4.2,1.36];
const eyeDelta=eyeGoal.map((v,i)=>v-eyeStart[i]);
let eyePosition=[...eyeStart],eyeYaw=Math.atan2(eyeDelta[1],eyeDelta[0]),eyePitch=Math.atan2(eyeDelta[2],Math.hypot(...eyeDelta.slice(0,2)));
let walkTimer=null,walkDelay=null,walkPointer=null;
function stopWalk(){clearInterval(walkTimer);clearTimeout(walkDelay);walkTimer=walkDelay=null;walkPointer=null;}
function walk(dx,dy){
  if(mode!=="room"||!eye)return;
  // Camera movement, not an acoustic source/receiver displacement.
  const forward=[Math.cos(eyeYaw),Math.sin(eyeYaw)],right=[Math.sin(eyeYaw),-Math.cos(eyeYaw)];
  const movement=[forward[0]*dy+right[0]*dx,forward[1]*dy+right[1]*dx];
  const margin=.16;
  const blocked=(x,y)=>Object.entries(plan.items).some(([id,item])=>{
    const [a,b,z,w,d,h]=item.box,shift=id==="panel"?shiftCM/100:0,r=.07;
    return eyePosition[2]>=z-r&&eyePosition[2]<=z+h+r&&x>a-r&&x<a+w+r&&y>b-shift-r&&y<b-shift+d+r;
  });
  const x=clamp(eyePosition[0]+movement[0],margin,L-margin),y=clamp(eyePosition[1]+movement[1],margin,W-margin);
  // Separate axes allow sliding along an obstacle at camera height.
  if(!blocked(x,eyePosition[1]))eyePosition[0]=x;
  if(!blocked(eyePosition[0],y))eyePosition[1]=y;
  draw();
}
const viewAngle=[-1.11,.63], bg=[.91,.88,.82];
const [nf,nz,ny,nx]=data.shape;
const step=data.spacing_m,org=data.origin_m;
const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]);
const multiply=(a,n)=>a.map(v=>v*n);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), normal=a=>multiply(a,1/(Math.hypot(...a)||1));
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,t)=>a+(b-a)*t;
const number=n=>n.toFixed(1).replace(".",",");
function ackState() {
  const full=mode==="room";
  $("toggle").textContent=mode==="plan"?"Bekijk in 3D":"Terug naar 2D";
  $("sound").disabled=loading||setup<0||waveError||typeof DecompressionStream!=="function";$("axis").hidden=!full||!wave;
  $("angle").disabled=!full;$("eye").disabled=!full;
  $("camera").hidden=!full;
  $("eye-walk").hidden=!full||!eye;
  if(!full||!eye)stopWalk();
  $("angle").setAttribute("aria-pressed",full&&!eye);$("eye").setAttribute("aria-pressed",full&&eye);
  $("phase").hidden=mode!=="build";
  $("less").disabled=shiftCM<=0;$("more").disabled=shiftCM>=135;
  $("context").textContent=waveError?"Golfdata konden niet worden geopend.":setup<0?"Golven zijn berekend voor A en B.":"";
  $("wave-clock").hidden=!wave;
  $("probe-toggle").hidden=!wave;$("probe-toggle").setAttribute("aria-expanded",wave&&probeOpen);
  $("receiver-panel").hidden=!(wave&&probeOpen);
  document.querySelector(".app").dataset.probe=wave&&probeOpen?"yes":"no";
  $("state").hidden=wave&&compare;$("compare-labels").hidden=!(wave&&compare);
  $("compare").setAttribute("aria-pressed",wave&&compare);
  $("scale").hidden=wave;
  document.querySelector(".app").dataset.wave=wave?"yes":"no";
  $("listen-selection").textContent="Scherm: "+$("offset-m").textContent+" opzij";
  $("offset").setAttribute("aria-valuetext",$("offset-m").textContent);
  $("state").textContent=mode==="plan"?"Plattegrond":mode==="build"?"Opbouw vanuit het maatplan":wave?(orient==="front"?"3D-golffronten":orient==="horizontal"?"Horizontale snede":"Verticale snede"):eye?"Ooghoogte":"3D-lokaal";
  $("scale").textContent=mode==="plan"?"8 × 6 m · bovenaanzicht":wave?"Relatieve druk · berekend volume":eye?"Ooghoogte":"Sleep om te draaien";
  $("phase").textContent=mode==="plan"?"01 / Maatplan":mode==="build"?(growth<.35?"02 / Vloer":growth<.69?"02 / Wanden & kozijnen":"02 / Inrichting"):"03 / Lokaal";
  canvas.setAttribute("aria-label",mode==="plan"?"Plattegrond van het lokaal, met bron links en meetpunt rechts":eye?"Vrij bewegen: sleep om rond te kijken, WASD om te lopen, pijltjes om te kijken":"Draaibaar 3D-lokaal, gebruik de pijltjestoetsen");
  $("a").setAttribute("aria-pressed",setup===0);$("b").setAttribute("aria-pressed",setup===1);
}
function showPanel(next){
  panelRev++;activePanel=next;
  if(next!=="wave"){wave=false;playing=false;compare=false;}
  $("room-panel").hidden=next!=="room";$("listen-panel").hidden=next!=="listen";$("wavebar").hidden=next!=="wave";
  $("panel-title").textContent=next==="room"?"Scherm verplaatsen":next==="listen"?"Geluid vergelijken":"Geluidsgolven bekijken";
  const controls=next==="wave"?$("wavebar"):$("room-panel"), presets=$("presets");
  if(presets.parentElement!==controls)controls.prepend(presets);
  for(const [id,key] of [["room-tab","room"],["listen-tab","listen"],["sound","wave"]])
    $(id).setAttribute("aria-pressed",next===key);
}
function fallback(){
  const s=$("fallback");
  let txt='<rect width="800" height="600" fill="#f3ebda" stroke="#698378" stroke-width="8"/>';
  for(const [name,item] of Object.entries(plan.items)){
    let [x,y,,w,h]=item.box;if(name==="panel"&&setup)y-=item.shift;
    txt+='<rect x="'+(x*100)+'" y="'+((W-y-h)*100)+'" width="'+(w*100)+'" height="'+(h*100)+'" fill="'+(name==="panel"?"#546776":"#c3a887")+'" stroke="#796a50" stroke-width="2"/>';
  }
  s.innerHTML=txt;
}
if(!gl){
  fig.classList.add("sceneNoGL");fallback();$("toggle").disabled=true;
  $("listen-state").textContent="De interactieve proef vereist WebGL 2.";$("phase").textContent="3D vereist WebGL 2";$("explain").textContent="Dit apparaat toont het maatplan zonder WebGL 2.";
  $("context").textContent="3D vereist WebGL 2";
  $("listen-tab").onclick=()=>showPanel("listen");$("room-tab").onclick=()=>showPanel("room");
  $("a").onclick=()=>{setup=0;fallback();$("a").setAttribute("aria-pressed",true);$("b").setAttribute("aria-pressed",false)};
  $("b").onclick=()=>{setup=1;fallback();$("a").setAttribute("aria-pressed",false);$("b").setAttribute("aria-pressed",true)};
  return;
}
const vertex=`#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
uniform vec3 uTarget,uR,uU,uF;
uniform vec2 uSize;
uniform float uDist,uGrow,uPersp,uDepth,uPanelShift;
out vec3 pos;out vec3 n;out vec2 uv;
void main(){
  pos=vec3(aPos.x,aPos.y+uPanelShift,aPos.z*uGrow);
  n=normalize(aNormal);
  uv=aUV;
  vec3 r=pos-uTarget;
  float cx=dot(r,uR),cy=dot(r,uU),cz=dot(r,uF)+uDist;
  float w=mix(1.,cz/uDist,uPersp);
  gl_Position=vec4(cx/uSize.x,cy/uSize.y,mix((cz-17.)/20.,cz/uDist-.024,uPersp)+uDepth,w);
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 pos;in vec3 n;in vec2 uv;
uniform vec4 uColor;
uniform int uSurface;
uniform sampler2D uMap;
uniform vec2 uWindow;
uniform vec4 uFoot[6];
uniform float uDraft;
uniform vec3 uF;
out vec4 fragColor;
float rnd(vec2 p){return fract(sin(dot(p,vec2(23.17,71.43)))*47631.894);}
void main(){
  if(uSurface==8){
    float p=(texture(uMap,uv).r*255.-127.)*(1.35/127.);
    float a=abs(p),w=max(fwidth(p)*.78,.008);
    float threads=0.;
    for(int i=0;i<3;i++){
      float value=.18*exp2(float(i));
      threads=max(threads,1.-smoothstep(w*.27,w,abs(a-value)));
    }
    vec3 ink=p>0.?vec3(.62,.247,.152):vec3(.14,.37,.52);
    float opacity=threads*.83*smoothstep(.06,.17,a)+.09*smoothstep(.07,.38,a);
    if(opacity<.012)discard;
    fragColor=vec4(ink,opacity);return;
  }
  if(uSurface==10){
    vec2 p=pos.xy-vec2(4.,3.);
    float d=length(max(abs(p)-vec2(4.05,3.05),0.));
    float glow=exp(-length(p)*.15);
    vec3 field=mix(vec3(.84,.814,.771),vec3(.981,.968,.932),glow);
    fragColor=vec4(field*(.79+.21*smoothstep(0.,1.1,d)),1.);return;
  }
  if(uSurface==9){
    vec3 f=normalize(n);
    float rim=1.-abs(dot(f,normalize(uF)));
    float a=.12+.48*smoothstep(.52,.98,rim);
    fragColor=vec4(uColor.rgb,a);return;
  }
  vec3 light=normalize(vec3(-.44,.83,.88));
  float shading=.71+.29*max(dot(normalize(n),light),0.);
  vec3 c=uColor.rgb;
  if(uSurface==1){
    float row=floor(pos.y/.225),x=pos.x+mod(row*1.73,2.1);
    float seam=max(float(fract(pos.y/.225)<.02),float(fract(x/2.1)<.006));
    float tint=rnd(vec2(floor(x/2.1),row));
    float grain=sin(pos.y*261.+sin(pos.x*12.+row)*1.3)*.008;
    c*=.98+.065*(tint-.5)+grain-.082*seam;
    float y=(6.-pos.y);
    float p=pos.x-y*.53;
    float beam=smoothstep(uWindow.x-.12,uWindow.x+.12,p)*(1.-smoothstep(uWindow.y-.12,uWindow.y+.12,p))*(1.-smoothstep(3.,4.7,y));
    c=mix(c,vec3(1.,.945,.799),beam*.21);
    float edge=min(min(pos.x,8.-pos.x),min(pos.y,6.-pos.y));
    c*=(.84+.16*smoothstep(0.,.31,edge));
    float ao=0.;
    for(int i=0;i<6;i++){
      vec4 f=uFoot[i];
      float dist=length(max(max(f.xy-pos.xy,pos.xy-f.zw),0.));
      ao=max(ao,1.-smoothstep(0.,i==5?.42:.28,dist));
    }
    c*=1.-ao*.17;
    vec2 grid=abs(fract(pos.xy*2.-.5)-.5);
    float ruled=1.-smoothstep(.003,.011,min(grid.x,grid.y));
    c=mix(c,mix(vec3(.964,.949,.897),vec3(.785,.798,.746),ruled*.57),uDraft);
    shading=mix(shading,1.,uDraft);
  } else if(uSurface==2){
    c*=.95+.045*sin(pos.y*207.+sin(pos.x*22.))+.03*rnd(floor(pos.xy*155.));
  } else if(uSurface==3){
    c*=.98+.045*sin(pos.z*241.+pos.y*165.);
  } else if(uSurface==4){
    c*=.992+.017*rnd(floor(vec2(pos.x+pos.y,pos.z)*170.));
  } else if(uSurface==5){
    c*=.84+.16*abs(dot(n,light));
  } else if(uSurface==7){
    shading=1.;
  }
  if(uSurface==2||uSurface==3||uSurface==5){
    c=mix(c,uSurface==3?vec3(.61,.67,.71):vec3(.86,.835,.753),uDraft);
    shading=mix(shading,1.,uDraft);
  }
  fragColor=vec4(clamp(c*shading,0.,1.),uColor.a);
}`;
function shader(kind,src) {
  const sh=gl.createShader(kind);gl.shaderSource(sh,src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  return sh;
}
const pr=gl.createProgram();gl.attachShader(pr,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(pr,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(pr);
if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
gl.useProgram(pr);
const u=Object.fromEntries(["Target","R","U","F","Size","Dist","Grow","Persp","Depth","Surface","Color","Map","Window","PanelShift","Draft","Foot[0]"].map(x=>[x,gl.getUniformLocation(pr,"u"+x)]));
gl.uniform1i(u.Map,0);gl.uniform2f(u.Window,plan.openings.north.x0,plan.openings.north.x1);
const cream=[.95,.912,.823,1], metal=[.24,.322,.292,1], board=[.75,.565,.363,1], panel=[.352,.415,.465,1], pale=[.618,.719,.685,.30];
function mesh(verts){
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
  for(const [i,n,start] of [[0,3,0],[1,3,12],[2,2,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,start);}
  return {vao,count:verts.length/8,buffer};
}
function faces(tris,uv){
  let v=[];
  for(const [k,t] of tris.entries()){
    const n=normal(cross(sub(t[1],t[0]),sub(t[2],t[0])));
    for(const [i,p] of t.entries())v.push(...p,...n,...(uv?uv[k][i]:[0,0]));
  }
  return mesh(v);
}
function rect(a,b,c,d){return [[a,b,c],[a,c,d]]}
function box(a,b){
  const [x,y,z]=a,[X,Y,Z]=b;
  const q=[[x,y,z],[X,y,z],[X,Y,z],[x,Y,z],[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]];
  return [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]].flatMap(x=>rect(...x.map(i=>q[i])));
}
function object(tris,color,surface=0,start=0,end=1,kind=""){
  return {geom:faces(tris),color,surface,start,end,kind};
}
function cube(lo,hi,color,shader,start,end,kind){return object(box(lo,hi),color,shader,start,end,kind)}
const scenes=m.parts.map((parts,k)=>{
  const d=[];
  d.push(cube([-.13,-.13,-.14],[L+.13,W+.13,-.013],[.76,.736,.665,1],4,0,.42,"slab"));
  for(const p of parts){
    const id=p.id,g=p.group;
    if(id==="ceiling"){d.push(object(p.triangles,[.97,.949,.889,1],4,0,1,"ceiling"));continue;}
    if(id==="floor"){d.push(object(p.triangles,[.833,.714,.521,1],1,0,.35,"ground"));continue;}
    if(id==="east"||id.startsWith("south-")||id==="door")continue;
    if(g==="panel"){d.push(object(p.triangles,panel,3,.72,.95,"panel"));continue;}
    if(g==="furniture"){d.push(object(p.triangles,p.material==="metal"?metal:board,p.material==="metal"?5:2,.65,.95,"furniture"));continue;}
    if(id==="window"){d.push(object(p.triangles,pale,5,.46,.74,"glass"));continue;}
    d.push(object(p.triangles,cream,4,.26,.68,"wall"));
  }
  const o=plan.openings.north;
  // Architectural finish outside the room envelope or explicitly display-only.
  const frame=[.429,.46,.364,1], stone=[.746,.74,.675,1];
  for(const x of [o.x0,(o.x0+o.x1)/2,o.x1]){
    d.push(cube([x-.025,W-.014,o.z],[x+.025,W+.025,o.z+o.h],frame,5,.47,.77,"detail"));
  }
  for(const z of [o.z,o.z+o.h]){
    d.push(cube([o.x0-.018,W-.028,z-.026],[o.x1+.018,W+.03,z+.026],frame,5,.47,.77,"detail"));
  }
  d.push(cube([o.x0-.055,W-.075,o.z-.045],[o.x1+.055,W+.08,o.z-.015],stone,4,.48,.78,"detail"));
  d.push(cube([-.09,W,0],[L+.09,W+.09,.095],stone,4,.34,.70,"detail"));
  d.push(cube([-.09,-.09,0],[0,W+.09,.095],stone,4,.34,.70,"detail"));
  d.push(cube([0,-.055,0],[L+.055,0,.035],stone,4,.34,.70,"detail"));
  d.push(cube([L,0,0],[L+.055,W,.035],stone,4,.34,.70,"detail"));
  const door=plan.openings.south;
  d.push(cube([door.x0,-.104,0],[door.x1,0,.018],[.5,.57,.47,1],5,.53,.8,"detail"));
  return d;
});
const probes=[plan.source,plan.receiver].map((p,i)=>{
  const r=.088, t=add(p,[0,0,r]), b=add(p,[0,0,-r]);
  const ring=[[r,0,0],[0,r,0],[-r,0,0],[0,-r,0]].map(q=>add(p,q));
  return object(ring.flatMap((v,k)=>[[t,v,ring[(k+1)%4]],[b,ring[(k+1)%4],v]]),
      i?[.40,.86,.92,1]:[1.,.85,.54,1],7);
});
const floorGround=object(rect([-90,-90,-.17],[90,-90,-.17],[90,90,-.17],[-90,90,-.17]),[...bg,1],10);
const bright=[.29,.34,.36,1];
const outline=[];
function line(x,y,z,X,Y,Z){outline.push(x,y,z,0,0,1,0,0,X,Y,Z,0,0,1,0,0);}
for(const [x,y,X,Y] of [[0,0,L,0],[L,0,L,W],[L,W,0,W],[0,W,0,0]])line(x,y,.002,X,Y,.002);
const door=plan.openings.south;
const windowSpan=plan.openings.north;
for(const [a,b,y,sy] of [[door.x0,door.x1,0,.048],[windowSpan.x0,windowSpan.x1,W,-.048]]){
  line(a,y+sy,.017,b,y+sy,.017);
  line(a,y,.017,a,y+sy,.017);line(b,y,.017,b,y+sy,.017);
}
line(0,-.31,.002,L,-.31,.002);line(0,-.43,.002,0,-.20,.002);line(L,-.43,.002,L,-.20,.002);
line(-.29,0,.002,-.29,W,.002);line(-.41,0,.002,-.18,0,.002);line(-.41,W,.002,-.18,W,.002);
const feet=[];
const [px,py,,pw,pd]=plan.items.panel.box;
const n=outline.length;
for(const [id,p] of Object.entries(plan.items)){
  const [x,y,,w,h]=p.box;feet.push(x,y,x+w,y+h);
  if(id==="panel")continue;
  for(const [a,b,c,d] of [[x,y,x+w,y],[x+w,y,x+w,y+h],[x+w,y+h,x,y+h],[x,y+h,x,y]])line(a,b,.017,c,d,.017);
}
const planOutline=mesh(outline);
outline.length=n;
const n2=outline.length;
for(const [a,b,c,d] of [[px,py,px+pw,py],[px+pw,py,px+pw,py+pd],[px+pw,py+pd,px,py+pd],[px,py+pd,px,py]])line(a,b,.018,c,d,.018);
const panelOutline=mesh(outline.slice(n2));
const panelFoot=Object.keys(plan.items).indexOf("panel")*4;
const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
const plane=mesh(new Float32Array(6*8));
function changeScene(value){
  if(wave&&compare){compare=false;if(setup===value){ackState();if(probeOpen)updateProbe();draw();return;}}
  setShift(value?135:0);
}
function setShift(cm){
  cm=clamp(Math.round(cm),0,135);
  if(cm===shiftCM)return;
  shiftCM=cm;setup=cm===0?0:cm===135?1:-1;revision++;
  invalidate();
  $("offset").value=cm;$("offset-m").textContent=(cm/100).toFixed(2).replace(".",",")+" m";
  if(setup<0&&wave)showPanel("room");
  $("sound").title=setup<0?"Drukdoorsneden bestaan alleen voor A en B.":"";
  ackState();if(wave)waveImage();draw();
}
$("a").onclick=()=>changeScene(0);$("b").onclick=()=>changeScene(1);
function drawMesh(obj,amount=1,depth=0,cm=shiftCM){
  gl.uniform1f(u.PanelShift,obj.kind==="panel"?-cm/100:0);gl.uniform1f(u.Grow,amount);gl.uniform1i(u.Surface,obj.surface);
  gl.uniform4fv(u.Color,obj.color);gl.uniform1f(u.Depth,depth);
  gl.bindVertexArray(obj.geom.vao);
  gl.drawArrays(gl.TRIANGLES,0,obj.geom.count);
}
function draw(){
  const dpr=Math.min(devicePixelRatio||1,2);const w=Math.round(fig.clientWidth*dpr),h=Math.round(fig.clientHeight*dpr);
  if(w<2||h<2)return;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const split=wave&&compare, stacked=split&&fig.clientWidth<590;
  fig.dataset.compare=split?(stacked?"stack":"side"):"none";
  if(split){
    gl.disable(gl.SCISSOR_TEST);gl.clearColor(.968,.947,.90,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const gap=Math.max(2,Math.round(3*dpr));
    const half=Math.floor(((stacked?h:w)-gap)/2);
    if(stacked){drawScene(0,h-half,w,half,0,0);drawScene(0,0,w,half,1,135);}
    else{drawScene(0,0,half,h,0,0);drawScene(w-half,0,half,h,1,135);}
  }else drawScene(0,0,w,h,setup,shiftCM);
  gl.disable(gl.SCISSOR_TEST);
  canvas.dataset.shiftCm=shiftCM;canvas.dataset.mode=mode;canvas.dataset.view=eye?"eye":"orbit";
  canvas.dataset.az=az.toFixed(3);
  canvas.dataset.eyePosition=eyePosition.map(v=>v.toFixed(4)).join(",");
  canvas.dataset.eyeYaw=eyeYaw.toFixed(4);
  canvas.dataset.eyePitch=eyePitch.toFixed(4);
}
function drawScene(left,bottom,w,h,scene,cm){
  gl.enable(gl.SCISSOR_TEST);gl.scissor(left,bottom,w,h);
  gl.viewport(left,bottom,w,h);gl.clearColor(...bg,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  let forward=[-Math.cos(az)*Math.cos(el),-Math.sin(az)*Math.cos(el),-Math.sin(el)];
  let right=[-Math.sin(az),Math.cos(az),0],up=cross(right,forward);
  let target=[L/2,W/2,mode==="plan"?0:mix(0,1.08,smooth(growth))];
  const aspect=w/h;const halfH=Math.max(mode==="plan"?3.61:4.26,(mode==="plan"?4.76:5.64)/aspect)/zoom;
  let sx=halfH*aspect,sy=halfH,dist=17,persp=mode==="plan"?0:smooth(growth)*.64;
  if(eye){
    const from=eyePosition;
    forward=[Math.cos(eyeYaw)*Math.cos(eyePitch),Math.sin(eyeYaw)*Math.cos(eyePitch),Math.sin(eyePitch)];
    right=normal(cross(forward,[0,0,1]));up=cross(right,forward);
    dist=2.9;target=add(from,multiply(forward,dist));persp=1;
    sy=1.60;sx=sy*aspect;
  }
  for(const [k,value] of [["Target",target],["R",right],["U",up],["F",forward]])gl.uniform3fv(u[k],value);
  gl.uniform2f(u.Size,sx,sy);gl.uniform1f(u.Dist,dist);gl.uniform1f(u.Persp,persp);
  $("plan-marks").hidden=mode!=="plan";
  if(mode==="plan"){
    const label=(id,x,y,dy=0)=>{
      const el=$(id);el.style.left=(50+(x-L/2)*50/sx)+"%";
      el.style.top="calc("+(50-(y-W/2)*50/sy)+"% + "+dy+"px)";
    };
    label("mark-source",...plan.source.slice(0,2),7);
    label("mark-receiver",...plan.receiver.slice(0,2),7);
    label("mark-width",L/2,-.32);label("mark-depth",-.30,W/2);
    $("mark-width").textContent=L+" m";$("mark-depth").textContent=W+" m";
  }
  planHalf=[sx,sy];const displacedFeet=[...feet];
  displacedFeet[panelFoot+1]-=cm/100;displacedFeet[panelFoot+3]-=cm/100;
  gl.uniform1f(u.Draft,1-smooth(growth/.72));gl.uniform4fv(u["Foot[0]"],displacedFeet);
  // A floor backdrop is stable through the orthographic-to-oblique transformation.
  if(!eye)drawMesh({...floorGround,surface:mode==="plan"?7:10});
  const objects=scenes[0];
  for(const obj of objects){
    if(obj.kind==="glass"||obj.kind==="ceiling"&&!eye)continue;
    if(mode==="plan"&&!["ground","furniture","panel","slab"].includes(obj.kind))continue;
    const rise=mode==="plan"?.002:obj.kind==="slab"||obj.kind==="ground"?1:smooth((growth-obj.start)/(obj.end-obj.start));
    if(rise>0)drawMesh(obj,rise,0,cm);
  }
  if(mode==="plan"||growth<.5){
    gl.uniform1f(u.Grow,1);gl.uniform1i(u.Surface,7);gl.uniform4fv(u.Color,bright);
    gl.uniform1f(u.PanelShift,0);gl.uniform1f(u.Depth,-.002);
    gl.bindVertexArray(planOutline.vao);gl.drawArrays(gl.LINES,0,planOutline.count);
    gl.uniform1f(u.PanelShift,-shiftCM/100);
    gl.bindVertexArray(panelOutline.vao);gl.drawArrays(gl.LINES,0,panelOutline.count);
    gl.uniform1f(u.PanelShift,0);
  } else {
    gl.depthMask(false);
    for(const o of objects)if(o.kind==="glass")drawMesh(o,smooth((growth-o.start)/(o.end-o.start)));
    if(wave&&bytes&&orient!=="front"){
      updateWaveShape(scene);drawMesh({geom:plane,color:cream,surface:8},1,-.00015);
    }
    if(wave&&orient==="front"){
      updateWaveShape(scene);
      gl.enable(gl.CULL_FACE);
      drawMesh({geom:frontMeshes[0],color:[.69,.26,.16,1],surface:9});
      drawMesh({geom:frontMeshes[1],color:[.18,.43,.57,1],surface:9});
      gl.disable(gl.CULL_FACE);
    }
    gl.depthMask(true);
    if(wave)for(const probe of probes)drawMesh(probe,1,-.0002);
  }
}

function finish(){
  eye=false;growth=1;[az,el]=viewAngle;zoom=1;mode="room";animating=false;ackState();draw();
}
$("toggle").onclick=()=>{
  if(mode==="plan"){
    if(reduced.matches){finish();return;}
    mode="build";eye=false;animating=true;const mine=++tween,start=performance.now();
    function tick(now){
      if(mine!==tween)return;
      growth=clamp((now-start)/2100);
      az=mix(-Math.PI/2,viewAngle[0],smooth(growth));el=mix(Math.PI/2,viewAngle[1],smooth(growth));
      if(growth>=1){finish();return;}
      draw();ackState();requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }else{
    tween++;mode="plan";growth=0;wave=false;eye=false;animating=false;playing=false;zoom=1;
    az=-Math.PI/2;el=Math.PI/2;if(activePanel==="wave")showPanel("room");
    ackState();draw();
  }
};
$("angle").onclick=finish;
$("eye").onclick=()=>{if(mode==="room"){eye=true;ackState();draw();}};
canvas.onpointerdown=e=>{
  if(mode==="plan"&&planHalf){
    const r=canvas.getBoundingClientRect();
    const x=L/2+((e.clientX-r.left)*2/r.width-1)*planHalf[0];
    const y=W/2+(1-(e.clientY-r.top)*2/r.height)*planHalf[1];
    const padX=12*2*planHalf[0]/r.width;
    if(x>=px-padX&&x<=px+pw+padX&&y>=py-shiftCM/100-.09&&y<=py+pd-shiftCM/100+.09){
      screenDrag=[e.pointerId,e.clientY,shiftCM,200*planHalf[1]/r.height];
      canvas.dataset.grab="yes";canvas.setPointerCapture(e.pointerId);e.preventDefault();
    }
    return;
  }
  if(mode!=="room"||animating)return;
  drag=[e.pointerId,e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
  if(screenDrag&&screenDrag[0]===e.pointerId){
    setShift(screenDrag[2]+(e.clientY-screenDrag[1])*screenDrag[3]);return;
  }
  if(!drag||drag[0]!==e.pointerId)return;
  if(eye){
    eyeYaw+=(drag[1]-e.clientX)*.006;
    eyePitch=clamp(eyePitch+(e.clientY-drag[2])*.006,-1.35,1.35);
  }else{
    az+=(drag[1]-e.clientX)*.009;el=clamp(el+(e.clientY-drag[2])*.007,.23,1.44);
  }
  drag=[e.pointerId,e.clientX,e.clientY];draw();
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;screenDrag=null;delete canvas.dataset.grab};
canvas.onwheel=e=>{if(mode==="room"&&!eye){e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.67,1.65);draw();}};
canvas.onkeydown=e=>{
  if(mode!=="room")return;
  if(eye){
    const key=e.key.toLowerCase(),moves={w:[0,.16],s:[0,-.16],a:[-.16,0],d:[.16,0]};
    if(moves[key])walk(...moves[key]);
    else if(key==="arrowleft")eyeYaw+=.14;
    else if(key==="arrowright")eyeYaw-=.14;
    else if(key==="arrowup")eyePitch=clamp(eyePitch+.12,-1.35,1.35);
    else if(key==="arrowdown")eyePitch=clamp(eyePitch-.12,-1.35,1.35);
    else return;
    e.preventDefault();draw();return;
  }
  if(e.key==="ArrowLeft")az-=.15;else if(e.key==="ArrowRight")az+=.15;
  else if(e.key==="ArrowUp")el=clamp(el+.1,.23,1.44);else if(e.key==="ArrowDown")el=clamp(el-.1,.23,1.44);else return;
  e.preventDefault();draw();
};
// Touch, pointer and keyboard movement share the same bounded camera step.
for(const button of $("eye-walk").querySelectorAll("[data-walk]")){
  const [dx,dy]=button.dataset.walk.split(",").map(Number);
  const step=()=>walk(dx*.12,dy*.12);
  button.onpointerdown=e=>{
    if(e.button!==0||walkPointer!==null||!eye)return;
    e.preventDefault();walkPointer=e.pointerId;button.setPointerCapture(e.pointerId);
    step();walkDelay=setTimeout(()=>{if(walkPointer!==null)walkTimer=setInterval(step,65);},200);
  };
  button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>{if(e.pointerId===walkPointer)stopWalk();};
  button.onclick=e=>{if(e.detail===0)step();};
}
window.addEventListener("blur",stopWalk);
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopWalk();});
// Marching tetrahedra on every other sample of the same precomputed 3D pressure volume.
const iso=.36, frontMeshes=[mesh([]),mesh([])], frontCache=new Map();
const corner=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
const tetra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
const stride=2, pitch=step*stride;
const deltas=corner.map(([x,y,z])=>stride*((z*ny+y)*nx+x));
function frontData(base){
  const limit=127*iso/data.val_max,out=[[],[]],value=new Float32Array(8);
  const emit=(o,a,b,c,face)=>{
    // Give each contour consistent winding based on which side is outside the pressure lobe.
    if(dot(cross(sub(b[0],a[0]),sub(c[0],a[0])),face)<0)[b,c]=[c,b];
    for(const [pt,n] of [a,b,c])o.push(...pt,...n,0,0);
  };
  for(let z=0;z<nz-stride;z+=stride)for(let y=0;y<ny-stride;y+=stride)for(let x=0;x<nx-stride;x+=stride){
    const from=base+(z*ny+y)*nx+x;
    let lo=127,hi=-127;
    for(let i=0;i<8;i++){const v=bytes[from+deltas[i]]-127;value[i]=v;if(v<lo)lo=v;if(v>hi)hi=v;}
    if(lo>=-limit&&hi<=limit)continue;
    for(const [k,target] of [[0,limit],[1,-limit]]){
      if(target>=hi||target<=lo)continue;
      const edge=(a,b)=>{
        const t=(target-value[a])/(value[b]-value[a]);
        const g=(i)=>{
          const [vx,vy,vz]=corner[i],X=x+vx*stride,Y=y+vy*stride,Z=z+vz*stride,Q=from+deltas[i];
          return [bytes[Q+(X+1<nx?1:0)]-bytes[Q-(X>0?1:0)],
                  bytes[Q+(Y+1<ny?nx:0)]-bytes[Q-(Y>0?nx:0)],
                  bytes[Q+(Z+1<nz?nx*ny:0)]-bytes[Q-(Z>0?nx*ny:0)]];
        };
        const ga=g(a),gb=g(b),n=normal(ga.map((v,i)=>mix(v,gb[i],t)));
        return [[org+x*step+pitch*mix(corner[a][0],corner[b][0],t),
          org+y*step+pitch*mix(corner[a][1],corner[b][1],t),
          org+z*step+pitch*mix(corner[a][2],corner[b][2],t)],Math.hypot(...n)>0?n:[0,0,1]];
      };
      for(const t of tetra){
        const inside=[],outside=[];
        for(const v of t)(value[v]>target?inside:outside).push(v);
        if(inside.length===0||inside.length===4)continue;
        const center=points=>multiply(points.map(i=>corner[i]).reduce(add,[0,0,0]),1/points.length);
        const face=k===0?sub(center(outside),center(inside)):sub(center(inside),center(outside));
        if(inside.length===1||outside.length===1){
          const one=inside.length===1?inside:outside,many=inside.length===1?outside:inside;
          emit(out[k],...many.map(b=>edge(one[0],b)),face);
        }else{
          const a=edge(inside[0],outside[0]),b=edge(inside[0],outside[1]),
                c=edge(inside[1],outside[0]),d=edge(inside[1],outside[1]);
          emit(out[k],a,b,c,face);emit(out[k],b,d,c,face);
        }
      }
    }
  }
  return out.map(v=>new Float32Array(v));
}
let uploadedFront=-1, uploadedSlice="";
function updateFronts(base){
  if(base===uploadedFront)return;
  uploadedFront=base;
  let positions=frontCache.get(base);
  if(!positions){
    positions=frontData(base);frontCache.set(base,positions);
    if(frontCache.size>4)frontCache.delete(frontCache.keys().next().value);
  }
  for(const [i,geom] of frontMeshes.entries()){
    gl.bindBuffer(gl.ARRAY_BUFFER,geom.buffer);gl.bufferData(gl.ARRAY_BUFFER,positions[i],gl.DYNAMIC_DRAW);
    geom.count=positions[i].length/8;
  }
  canvas.dataset.frontTriangles=frontMeshes.map(g=>g.count/3).join(",");
}
const point=data.receiver, traces=point.traces.map(t=>t.pressure);
const maxAbs=Math.max(.001,...traces.flat().map(Math.abs)), traceY=p=>35-p/maxAbs*29;
const traceX=i=>360*i/(traces[0].length-1);
for(const [i,key] of ["a","b"].entries()){
  $("trace-"+key).setAttribute("d",traces[i].map((p,j)=>(j?"L":"M")+traceX(j).toFixed(2)+" "+traceY(p).toFixed(2)).join(""));
  $("probe-mark-"+key).textContent=key.toUpperCase()+" · "+number(point.arrival_indices[i]*point.sample_ms)+" ms";
}
for(const [id,p] of [["threshold-top",point.threshold],["threshold-bottom",-point.threshold]]){
  for(const end of ["y1","y2"])$(id).setAttribute(end,traceY(p));
}
function updateProbe(){
  const index=Math.min(traces[0].length-1,Math.round(frame*data.frame_ms/point.sample_ms)), x=traceX(index);
  const marker=$("trace-clock");marker.setAttribute("x1",x);marker.setAttribute("x2",x);
  for(const [i,key] of ["a","b"].entries()){
    const circle=$("probe-"+key);circle.setAttribute("cx",x);circle.setAttribute("cy",traceY(traces[i][index]));
    for(const id of ["trace-"+key,"probe-"+key])$(id).classList.toggle("plot-muted",!compare&&i!==setup);
  }
  $("probe-pressure").textContent=number(frame*data.frame_ms)+" milliseconden, relatieve druk A "+
    traces[0][index].toFixed(3).replace(".",",")+", B "+traces[1][index].toFixed(3).replace(".",",");
  $("receiver-plot").dataset.index=String(index);
}
function seek(newFrame){
  playing=false;$("play").textContent="Speel golf af";
  frame=clamp(Math.round(newFrame),0,nf-1);waveImage();draw();
}
$("receiver-plot").onpointerdown=e=>{
  const plot=e.currentTarget, r=plot.getBoundingClientRect();
  plot.setPointerCapture(e.pointerId);
  seek((e.clientX-r.left)/r.width*(nf-1));
};
$("receiver-plot").onpointermove=e=>{
  if(!e.currentTarget.hasPointerCapture(e.pointerId))return;
  const r=e.currentTarget.getBoundingClientRect();
  seek((e.clientX-r.left)/r.width*(nf-1));
};
$("probe-toggle").onclick=()=>{probeOpen=!probeOpen;ackState();updateProbe();draw();};
function waveImage(){
  if(!bytes||setup<0)return;
  $("ms").textContent=number(frame*data.frame_ms)+" ms";$("time").value=frame;
  $("wave-clock").textContent=$("ms").textContent;
  $("time").setAttribute("aria-valuetext",$("ms").textContent);
  if(probeOpen)updateProbe();
  canvas.dataset.waveFrame=frame;canvas.dataset.waveSetup=setup;canvas.dataset.waveView=orient;
  if(orient==="front")return;
  const fixed=org+slice*step;
  $("pos").textContent=number(fixed)+" m";$("cut").value=slice;
  $("cut").setAttribute("aria-valuetext",$("pos").textContent);
}
function updateWaveShape(scene){
  const base=(scene*nf+frame)*nz*ny*nx;
  if(orient==="front"){updateFronts(base);return;}
  const key=[base,slice,orient].join("/");
  if(uploadedSlice===key)return;
  uploadedSlice=key;
  const [w,h]=orient==="horizontal"?[nx,ny]:[nx,nz];
  const im=new Uint8Array(w*h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const offset=orient==="horizontal"?(slice*ny+j)*nx+i:(j*ny+slice)*nx+i;
    im[j*w+i]=bytes[base+offset];
  }
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,w,h,0,gl.RED,gl.UNSIGNED_BYTE,im);
  // GPU interpolation of the transparent texture; grid centers match volume samples.
  const maxX=org+(nx-1)*step, fixed=org+slice*step;
  const corners=orient==="horizontal"?[[org,org,fixed],[maxX,org,fixed],[maxX,org+(ny-1)*step,fixed],[org,org+(ny-1)*step,fixed]]:
       [[org,fixed,org],[maxX,fixed,org],[maxX,fixed,org+(nz-1)*step],[org,fixed,org+(nz-1)*step]];
  const uv=[[.5/w,.5/h],[1-.5/w,.5/h],[1-.5/w,1-.5/h],[.5/w,1-.5/h]];
  gl.bindBuffer(gl.ARRAY_BUFFER,plane.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array([0,1,2,0,2,3].flatMap(i=>[...corners[i],0,0,1,...uv[i]])));
}

async function loadWave(){
  if(bytes||loading)return;
  loading=true;
  try{
    const b64=$("data").textContent, raw=new Uint8Array(b64.length*3/4);
    const decoded=atob(b64);
    for(let i=0;i<decoded.length;i++)raw[i]=decoded.charCodeAt(i);
    const stream=new Blob([raw.subarray(0,decoded.length)]).stream().pipeThrough(new DecompressionStream("deflate"));
    const out=new Uint8Array(await new Response(stream).arrayBuffer());
    if(out.length!==2*nf*nz*ny*nx)throw Error("drukvelddata heeft een ongeldige grootte");
    bytes=out;
  }finally{loading=false;}
}
$("sound").onclick=async()=>{
  if(loading||setup<0||wave||waveError)return;
  const requested=panelRev, b=$("sound");
  $("sound-label").textContent="Laden…";b.disabled=true;
  try{await loadWave();}catch(_){waveError=true;ackState();$("sound-label").textContent="Niet beschikbaar";return;}
  $("sound-label").textContent="Geluidsgolven";
  if(setup<0||panelRev!==requested){ackState();return;}
  if(mode!=="room"){tween++;finish();}
  stopAudio();showPanel("wave");wave=true;$("time").max=nf-1;
  $("play").textContent="Speel golf af";waveImage();ackState();draw();
};
$("axis").onclick=()=>{
  orient=orient==="front"?"horizontal":orient==="horizontal"?"vertical":"front";
  if(orient!=="front")slice=orient==="horizontal"?14:29;
  $("axis").textContent=orient==="front"?"Horizontale snede":orient==="horizontal"?"Verticale snede":"3D-golffronten";
  $("cut-control").hidden=orient==="front";
  $("cutlabel").textContent=orient==="horizontal"?"Hoogte":"Diepte";
  $("cut").max=(orient==="horizontal"?nz:ny)-1;
  waveImage();ackState();draw();
};
$("compare").onclick=()=>{compare=!compare;ackState();if(probeOpen)updateProbe();draw();};
$("cut").oninput=e=>{slice=+e.target.value;waveImage();draw();};
$("time").oninput=e=>seek(+e.target.value);
$("play").onclick=()=>{
  playing=!playing;const run=++playRun;
  $("play").textContent=playing?"Pauze":"Speel golf af";
  if(!playing)return;
  const start=performance.now(),at=frame===14||frame===nf-1?0:frame;
  function tick(now){
    if(run!==playRun||!playing||!wave)return;
    const i=Math.min(nf-1,at+Math.floor((now-start)/130));
    if(i!==frame){frame=i;waveImage();draw();}
    if(i>=nf-1){playing=false;$("play").textContent="Speel golf af";return;}
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
};
// The displayed screen and solver input use the same centimetre edit.
let worker=null, audio=null, source=null, fresh=null, timer=null, inFlight=null,playToken=0;
const status=$("listen-state");
const supported=typeof Worker==="function"&&typeof DecompressionStream==="function"&&typeof WebAssembly==="object";
const Audio=window.AudioContext||window.webkitAudioContext;
$("offset").disabled=false;
$("calculate").disabled=!supported;
if(!supported)status.textContent="Dit apparaat kan de luisterberekening niet uitvoeren.";
function stopAudio(){
  playToken++;
  if(source){const s=source;source=null;try{s.stop();}catch(_){}s.disconnect();}
  $("stop-listen").disabled=true;
}
function invalidate(){
  stopAudio();fresh=null;
  $("listen-a").disabled=true;$("listen-current").disabled=true;
  $("calculate").disabled=!supported||inFlight!==null;
  status.textContent=supported?"Scherm verplaatst. Bereken het geluid opnieuw.":"Dit apparaat kan de luisterberekening niet uitvoeren.";
}
function asSolver(cm){
  const sc=JSON.parse(JSON.stringify(m.listening.solver));
  for(const i of m.listening.panelTriangles)for(const v of Object.values(sc.room.mesh.Triangles[i]))v.Y-=cm/100;
  return JSON.stringify(sc);
}
function cancelWorker(reason){
  clearTimeout(timer);timer=null;inFlight=null;
  if(worker){worker.terminate();worker=null;}
  $("calculate").disabled=!supported;
  status.textContent=reason;
}
function attachWorker(){
  const url=URL.createObjectURL(new Blob([$("worker").textContent],{type:"text/javascript"}));
  try{
    const w=new Worker(url);
    w.onmessage=({data:r})=>{
      if(r.fatal){cancelWorker("De rekenmodule stopte. Probeer opnieuw.");return;}
      if(r.revision!==inFlight)return;
      clearTimeout(timer);timer=null;inFlight=null;$("calculate").disabled=!supported;
      if(r.revision!==revision)return;
      if(r.error){cancelWorker("Het geluid kon niet worden berekend. Probeer opnieuw.");return;}
      if(r.results?.length!==2||r.results.some(x=>x.rate!==24000||x.samples.length!==1920||!x.samples.every(Number.isFinite))){
        cancelWorker("De rekenmodule gaf geen geldig luistersignaal.");return;
      }
      fresh=r.results;
      const b=fresh[1], reached=b.direct?"Direct geluid na "+b.directMs.toFixed(2).replace(".",",")+" ms.":"Geen onbelemmerd direct pad.";
      status.textContent=reached+" "+b.reflections+" vroege weerkaatsingen. "+(Audio?"Vergelijk de testtikjes.":"Audio wordt hier niet ondersteund.");
      $("listen-a").disabled=!Audio;$("listen-current").disabled=!Audio;
      for(const [k,v] of Object.entries({solveSha:b.sha256,solveDirect:b.direct,solveMs:b.ms,solveRevision:r.revision,referenceSha:fresh[0].sha256}))
        $("calculate").dataset[k]=String(v);
    };
    w.onerror=()=>cancelWorker("De browser kon de rekenmodule niet openen.");
    return w;
  }finally{setTimeout(()=>URL.revokeObjectURL(url),2000);}
}
$("calculate").onclick=()=>{
  if(!supported||inFlight!==null)return;
  invalidate();const started=revision;
  status.textContent="Geluid berekenen voor A en deze stand…";
  $("calculate").disabled=true;
  try{
    const first=!worker;
    if(first)worker=attachWorker();
    inFlight=started;
    worker.postMessage({revision:started,cases:[asSolver(0),asSolver(shiftCM)],wasm:first?$("wasm").textContent:null});
    timer=setTimeout(()=>cancelWorker("Berekening duurde te lang. Probeer opnieuw."),30000);
  }catch(_){cancelWorker("De browser kon de rekenmodule niet openen.");}
};
async function listen(i){
  if(!fresh||!Audio||activePanel!=="listen")return;
  stopAudio();const pair=fresh,requested=playToken;
  try{
    if(!audio)audio=new Audio();
    await audio.resume();if(fresh!==pair||requested!==playToken)return;
    const rate=24000, ir=pair[i].samples, duration=1.36;
    const out=audio.createBuffer(1,Math.round(duration*rate),rate),left=out.getChannelData(0);
    // One deterministic broadband dry test sound and one gain for both renders.
    const ref=audio.createBuffer(1,left.length,rate),right=ref.getChannelData(0);
    const noise=new Float32Array(400);let seed=741;
    for(let n=0;n<noise.length;n++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;noise[n]=(seed/2147483648-1)*Math.sin(Math.PI*n/noise.length)**2;}
    const write=(a,response)=>{
      for(const t of [.09,.52,.96]){
        const idx=Math.round(t*rate);
        for(let n=0;n<noise.length;n++)for(let j=0;j<response.length;j++)a[idx+n+j]+=noise[n]*response[j];
      }
    };
    write(left,ir);write(right,pair[1-i].samples);
    let peak=.0001;for(let j=0;j<left.length;j++)peak=Math.max(peak,Math.abs(left[j]),Math.abs(right[j]));
    const gain=Math.min(2,.50/peak);for(let j=0;j<left.length;j++)left[j]*=gain;
    const s=audio.createBufferSource();s.buffer=out;s.connect(audio.destination);
    source=s;s.onended=()=>{s.disconnect();if(source===s){source=null;$("stop-listen").disabled=true;}};
    s.start();$("stop-listen").disabled=false;
  }catch(_){status.textContent="De browser blokkeert afspelen. Tik opnieuw of controleer je geluid.";}
}
$("listen-a").onclick=()=>listen(0);
$("listen-current").onclick=()=>listen(1);
$("stop-listen").onclick=stopAudio;
$("offset").oninput=e=>setShift(+e.target.value);
$("less").onclick=()=>setShift(shiftCM-1);
$("more").onclick=()=>setShift(shiftCM+1);
$("room-tab").onclick=()=>{stopAudio();showPanel("room");ackState();draw();};
$("listen-tab").onclick=()=>{showPanel("listen");ackState();draw();};
// No continuous render in the idle plan.
new ResizeObserver(draw).observe(fig);
ackState();draw();
})();
