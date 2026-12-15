import {mountRoomRenderer} from './room-renderer.mjs';
import {readSettings} from './settings.mjs';
import {TYPES,validateLayout,createObject,moveObject,duplicateObject,nextId,corners,preset} from './lib/layout.mjs';
export function mountLayout({getProject,commit,undo,hasUndo,notify}){
 const $=id=>document.getElementById(id),root=$('layout-map'),drawing=$('layout-drawing'),ns='http://www.w3.org/2000/svg';
 let selected=null,view='both',drag=null,projection=null;
 const renderCanvas=$('layout-render'),fallback=$('layout-preview-map');
 let renderer=mountRoomRenderer(renderCanvas,{onRotate:angle=>{const a=((angle+180)%360+360)%360-180;$('layout-yaw').value=Math.round(a/5)*5;$('layout-yaw-value').textContent=$('layout-yaw').value+'°';draw();},onSelect:id=>choose(id)});
 function showFallback(){renderer=null;renderCanvas.hidden=true;fallback.hidden=false;$('layout-render-label').textContent='3D · Schematisch (WebGL 2 niet beschikbaar)';}
 if(!renderer)showFallback();renderCanvas.addEventListener('atelier:unavailable',()=>{showFallback();draw();});
 const fmt=n=>new Intl.NumberFormat('nl-NL',{maximumFractionDigits:2}).format(n);
 const el=(tag,attrs={},text=null)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==null)n.textContent=text;return n;};
 const scene=()=>getProject()?.scene,object=()=>scene()?.layout.find(o=>o.id===selected);
 function action(fn){try{fn();$('layout-status').textContent='';}catch(e){$('layout-status').textContent=e.message;notify(e.message);}}
 function update(layout){const p=getProject();commit({...p,scene:{...p.scene,layout:validateLayout(layout,p.scene.dimensions)}});}
 function choose(id){selected=id;render();}
 function patch(values){const o=object();if(!o)return;update(scene().layout.map(x=>x.id===o.id?{...x,...values}:x));}
 for(const [type,t] of Object.entries(TYPES)){const option=document.createElement('option');option.value=type;option.textContent=t.label;$('layout-type').append(option);}
 $('layout-preset-apply').onclick=()=>action(()=>{const s=scene();if(s.layout.length&&!confirm('Huidige opstelling vervangen? Ongedaan maken blijft mogelijk.'))return;selected=null;update(preset($('layout-preset').value,s.dimensions));});
 $('layout-add').onclick=()=>action(()=>{const s=scene(),id=nextId(s.layout);const o=createObject($('layout-type').value,s.dimensions,id);selected=id;update([...s.layout,o]);});
 $('layout-copy').onclick=()=>action(()=>{const s=scene(),o=object();if(!o)return;const copy=duplicateObject(o,s.layout,s.dimensions);selected=copy.id;update([...s.layout,copy]);});
 $('layout-remove').onclick=()=>action(()=>{const s=scene();update(s.layout.filter(x=>x.id!==selected));});
 $('layout-undo').onclick=()=>action(undo);
 $('layout-selection').onchange=e=>choose(e.target.value);
 $('layout-edit-selected').onclick=()=>document.dispatchEvent(new CustomEvent('acoustic:show-pane',{detail:{panel:'panel-layout',pane:'edit'}}));
 for(const k of ['length','width','height'])$('layout-'+k).onchange=e=>{const p=getProject();action(()=>commit({...p,scene:{...p.scene,dimensions:{...p.scene.dimensions,[k]:e.target.valueAsNumber}}}));render();};
 for(const k of ['x','y','z','w','d','h','rotation'])$('layout-'+k).onchange=e=>{const value=e.target.valueAsNumber;action(()=>patch({[k]:value}));render();};
 $('layout-turn').onclick=()=>action(()=>{const o=object();if(o&&!TYPES[o.type].point)patch({rotation:((o.rotation+90+180)%360)-180});});
 $('layout-both').onclick=()=>setView('both');$('layout-plan').onclick=()=>setView('plan');$('layout-3d').onclick=()=>setView('3d');$('layout-yaw').oninput=()=>{$('layout-yaw-value').textContent=$('layout-yaw').value+'°';draw();};
 function setView(v){view=v;$('layout-views').dataset.view=v;$('layout-both').setAttribute('aria-pressed',String(v==='both'));$('layout-plan').setAttribute('aria-pressed',String(v==='plan'));$('layout-3d').setAttribute('aria-pressed',String(v==='3d'));$('layout-preview').hidden=v==='plan';$('layout-map').parentElement.hidden=v==='3d';$('layout-primary-caption').textContent='2D · Plattegrond';$('layout-yaw-label').hidden=v==='plan';draw();}
 const colors={desk:'#4f8296',chair:'#6c8198',cabinet:'#978e70',partition:'#a3b2bb',panel:'#8e75a5',sofa:'#6b9b8c',source:'#f3b974',receiver:'#77dfe8'};
 function projectPlan(d){
  const k=Math.min(620/d.length,360/d.width),x0=360-d.length*k/2,y0=215-d.width*k/2;
  projection={k,x0,y0};return p=>[x0+p.x*k,y0+p.y*k];
 }
 function project3d(d){
  const a=Number($('layout-yaw').value)*Math.PI/180,e=Math.atan(1/Math.sqrt(2)),raw=p=>{const x=p.x-d.length/2,y=p.y-d.width/2,z=p.z-d.height/2;return [x*Math.cos(a)-y*Math.sin(a),-(x*Math.sin(a)+y*Math.cos(a))*Math.sin(e)-z*Math.cos(e)];};
  const bounds=[0,d.length].flatMap(x=>[0,d.width].flatMap(y=>[0,d.height].map(z=>raw({x,y,z}))));
  const minX=Math.min(...bounds.map(p=>p[0])),maxX=Math.max(...bounds.map(p=>p[0])),minY=Math.min(...bounds.map(p=>p[1])),maxY=Math.max(...bounds.map(p=>p[1])),k=Math.min(620/(maxX-minX),350/(maxY-minY));
  return p=>{const [u,v]=raw(p);return [360+(u-(minX+maxX)/2)*k,215+(v-(minY+maxY)/2)*k];};
 }
 function draw(preview=null){
  projection=null;drawView(drawing,'plan',preview,true);
  if(view!=='plan'){const s=scene();if(!s)return;if(renderer)renderer.render({...s,layout:s.layout.map(o=>preview?.id===o.id?preview:o)},selected,Number($('layout-yaw').value));else drawView($('layout-preview-drawing'),'3d',preview,false);}
 }
 function drawView(drawing,kind,preview,interactive){
  const s=scene();if(!s)return;const d=s.dimensions,p=kind==='plan'?projectPlan(d):project3d(d),q=(x,y,z=0)=>p({x,y,z});
  drawing.replaceChildren();const line=(a,b,stroke='#426074',width=1,dash='')=>el('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke,'stroke-width':width,'stroke-dasharray':dash});
  const polygon=(points,fill,stroke='#6c8c9e',opacity=1,width=1)=>el('polygon',{points:points.map(p=>p.join(',')).join(' '),fill,stroke,'fill-opacity':opacity,'stroke-width':width});
  const label=(a,t,fill='#c9dce6',size=12)=>el('text',{x:a[0],y:a[1],fill,'font-size':size,'paint-order':'stroke',stroke:'#091a28','stroke-width':2,'pointer-events':'none'},t);
  drawing.append(polygon([q(0,0),q(d.length,0),q(d.length,d.width),q(0,d.width)],'#102839'));
  const step=Math.max(d.length,d.width)>20?2:1;
  for(let x=step;x<d.length;x+=step)drawing.append(line(q(x,0),q(x,d.width),'#2d4d60',.7));
  for(let y=step;y<d.width;y+=step)drawing.append(line(q(0,y),q(d.length,y),'#2d4d60',.7));
  if(kind==='3d'){for(const [x,y] of [[0,0],[d.length,0],[d.length,d.width],[0,d.width]])drawing.append(line(q(x,y),q(x,y,d.height),'#627b8a',1,'4 4'));drawing.append(polygon([q(0,0,d.height),q(d.length,0,d.height),q(d.length,d.width,d.height),q(0,d.width,d.height)],'none','#627b8a',0));}
  const objects=s.layout.map(o=>preview?.id===o.id?preview:o);
  if(kind==='3d'){const a=Number($('layout-yaw').value)*Math.PI/180;const depth=o=>o.x*Math.sin(a)+o.y*Math.cos(a)-o.z*.6;objects.sort((a,b)=>depth(b)-depth(a));}
  for(const o of objects){
   const t=TYPES[o.type],active=o.id===selected,c=colors[o.type],stroke=active?'#ffe6b4':'#9cb9ca',g=el('g',{[interactive?'data-layout-object':'data-preview-object']:o.id,class:'layout-object'+(active?' selected':'')});
   if(t.point){const a=p(o);if(kind==='3d')g.append(line(q(o.x,o.y),a,c,1,'4 3'));g.append(el('circle',{cx:a[0],cy:a[1],r:12,fill:c,'fill-opacity':.25}),el('circle',{cx:a[0],cy:a[1],r:6,fill:c,stroke:active?'#fff':c,'stroke-width':2}));g.append(label([a[0]+10,a[1]-8],o.id,c));}
   else {const pts=corners(o),bottom=pts.map(a=>p({...a,z:o.z})),top=pts.map(a=>p({...a,z:o.z+o.h}));
    if(kind==='plan')g.append(polygon(bottom,c,stroke,.88,active?2.5:1));
    else {for(let i=0;i<4;i++){const j=(i+1)%4;const a=bottom[i],b=bottom[j],c0=top[j];const cross=(b[0]-a[0])*(c0[1]-a[1])-(b[1]-a[1])*(c0[0]-a[0]);if(cross<0){const shade=i%2===0?.73:.51;const rgb=c.slice(1).match(/../g).map(v=>Math.round(parseInt(v,16)*shade).toString(16).padStart(2,'0')).join('');g.append(polygon([a,b,c0,top[i]],'#'+rgb,stroke,1,active?1.8:1));}}g.append(polygon(top,c,stroke,1,active?2.5:1));}
    const a=p({...o,z:kind==='plan'?o.z:o.z+o.h});g.append(label([a[0]-9,a[1]+4],o.id,'#f1f7fa',11));}
   drawing.append(g);
  }
  drawing.append(label([25,25],fmt(d.length)+' × '+fmt(d.width)+' × '+fmt(d.height)+' m'));
  if(kind==='plan')drawing.append(label([25,414],'Raster '+step+' m · sleep een object'));
 }
 function render(){
  const s=scene();if(!s)return;for(const k of ['length','width','height'])$('layout-'+k).value=s.dimensions[k];if(!s.layout.some(o=>o.id===selected))selected=s.layout[0]?.id??null;const o=object(),select=$('layout-selection');
  select.replaceChildren();if(!s.layout.length){const opt=document.createElement('option');opt.textContent='Nog geen objecten';opt.value='';select.append(opt);}
  for(const x of s.layout){const opt=document.createElement('option');opt.value=x.id;opt.textContent=x.id+' · '+TYPES[x.type].label;select.append(opt);}select.value=selected??'';
  $('layout-count').textContent=s.layout.length+' objecten';$('layout-selected-summary').textContent=o?o.id+' · '+TYPES[o.type].label:'Geen object geselecteerd';$('layout-fields').hidden=!o;$('layout-copy').disabled=!o||s.layout.length>=100;$('layout-remove').disabled=!o;$('layout-add').disabled=s.layout.length>=100;$('layout-undo').disabled=!hasUndo();
  if(o){const point=TYPES[o.type].point;$('layout-size-fields').hidden=!!point;$('layout-turn').disabled=!!point;$('layout-z-label').textContent=point?'Hoogte punt (m)':'Onderkant (m)';for(const k of ['x','y','z','w','d','h','rotation'])$('layout-'+k).value=o[k]??'';}
  $('layout-distance').textContent='';if(o&&TYPES[o.type].point){const other=s.layout.filter(x=>TYPES[x.type].point&&x.type!==o.type);if(other.length)$('layout-distance').textContent='Afstanden (geometrie): '+other.map(x=>x.id+' '+fmt(Math.hypot(x.x-o.x,x.y-o.y,x.z-o.z))+' m').join(' · ');}
  draw();
 }
 root.addEventListener('pointerdown',e=>{const target=e.target.closest('[data-layout-object]');if(!target||e.button!==0||drag)return;e.preventDefault();selected=target.dataset.layoutObject;render();if(view!=='3d'&&projection){const o=object();const matrix=root.getScreenCTM();if(!matrix)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());drag={id:o.id,original:o,pointer:e.pointerId,x:p.x,y:p.y,preview:o};root.setPointerCapture(e.pointerId);}});
 $('layout-preview-map').addEventListener('click',e=>{const target=e.target.closest('[data-preview-object]');if(target)choose(target.dataset.previewObject);});
 root.addEventListener('pointermove',e=>{if(!drag||drag.pointer!==e.pointerId||!projection)return;const matrix=root.getScreenCTM();if(!matrix)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()),o=drag.original,k=projection.k,step=readSettings().snapM;drag.preview=moveObject(o,scene().dimensions,Math.round((o.x+(p.x-drag.x)/k)/step)*step,Math.round((o.y+(p.y-drag.y)/k)/step)*step);draw(drag.preview);});
 function finish(e){if(!drag||e.pointerId!==drag.pointer)return;const d=drag;drag=null;if(e.type==='pointerup'&&(d.preview.x!==d.original.x||d.preview.y!==d.original.y))action(()=>update(scene().layout.map(o=>o.id===d.id?d.preview:o)));render();}
 for(const event of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(event,finish);
 return render;
}
