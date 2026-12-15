import {calibrationWithSign,objectFromFootprint,checkDistance,validatePhotoLayout} from './lib/photo-geometry.mjs';
import {TYPES} from './lib/layout.mjs';
const $=id=>document.getElementById(id);
const fmt=n=>Number(n.toFixed(3)).toLocaleString('nl-NL');
const finiteInput=id=>$(id).value.trim()===''?NaN:$(id).valueAsNumber;
const dimensions=()=>({length:finiteInput('photo-length'),width:finiteInput('photo-width'),height:finiteInput('photo-height')});
const reference=()=>({x:finiteInput('photo-rx'),y:finiteInput('photo-ry'),length:finiteInput('photo-rl'),width:finiteInput('photo-rw')});
const label=(tag,value)=>{const el=document.createElement(tag);el.textContent=value;return el;};
export function mountPhotoRoom({getProject,onApply}){
 const dialog=$('photo-dialog'),canvas=$('photo-canvas'),ctx=canvas.getContext('2d'),preview=$('photo-plan'),pctx=preview.getContext('2d');
 let dim=null,photos=[],index=-1,objects=[],mode='anchors',pending=[],busy=false,worker=null,serial=0;
 const current=()=>photos[index];
 const say=s=>$('photo-status').textContent=s;
 const safe=fn=>{try{fn();}catch(e){say(e.message);}render();};
 const invalidate=()=>{$('photo-confirm').checked=false;};
 const isReady=()=>!!dim&&photos.some(p=>p.calibration)&&objects.every(e=>e.photo.calibration&&e.photo.check)&&photos.filter(p=>p.calibration).every(p=>p.check);
 function jump(id){$(id).scrollIntoView({block:'start',behavior:'instant'});}
 for(const b of dialog.querySelectorAll('[data-photo-jump]'))b.onclick=()=>jump(b.dataset.photoJump);
 function clearPhotos(){serial++;worker?.terminate();worker=null;busy=false;photos=[];index=-1;objects=[];pending=[];mode='anchors';$('photo-confirm').checked=false;}
 function saveDim(){
  const next=validatePhotoLayout(dimensions(),[]).dimensions;
  if(dim&&JSON.stringify(dim)!==JSON.stringify(next)&&(photos.length||objects.length)){if(!confirm('Ruimtematen wijzigen? De fotokalibraties en conceptobjecten worden gewist.'))return;clearPhotos();}
  dim=next;invalidate();say('Ruimtematen vastgelegd. Open een foto met zichtbare vloerpunten.');
 }
 function setMode(m){mode=m;pending=[];$('photo-mode').value=m;}
 function selectPhoto(i){
  if(!photos[i])return;index=i;pending=[];const p=current();
  if(p.ref){for(const [id,key] of [['photo-rx','x'],['photo-ry','y'],['photo-rl','length'],['photo-rw','width']])$(id).value=p.ref[key];}
  else{$('photo-rx').value='0';$('photo-ry').value='0';$('photo-rl').value='';$('photo-rw').value='';}
  setMode(p.calibration?'object':'anchors');say(p.calibration?'Foto is gekalibreerd. Kies vloerpunten van een object of controlemaat.':'Kies een gemeten rechthoek op de vloer.');
 }
 async function loadFiles(list){
  if(busy)return;if(!dim){say('Leg eerst de gemeten ruimtematen vast.');return;}
  if(!list.length)return;busy=true;render();const job=++serial;
  let added=0,errors=[];
  for(const file of [...list].slice(0,8-photos.length)){
   try{
    if(file.size>15*1024*1024||!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Gebruik JPEG, PNG of WebP tot 15 MB.');
    const bitmap=await createImageBitmap(file);try{
     if(job!==serial)return;if(bitmap.width*bitmap.height>40000000)throw Error('Foto groter dan 40 megapixel.');
     const s=Math.min(1,1024/Math.max(bitmap.width,bitmap.height)),c=document.createElement('canvas');c.width=Math.round(bitmap.width*s);c.height=Math.round(bitmap.height*s);
     if(c.width<12||c.height<12)throw Error('Afbeelding te klein.');
     c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);photos.push({name:file.name,image:c,anchors:[],ref:null,calibration:null,corners:[],check:null});added++;
    }finally{bitmap.close();}
   }catch(e){errors.push(file.name+': '+e.message);}
  }
  if(job!==serial)return;busy=false;if(added){invalidate();selectPhoto(photos.length-added);}say(added+' foto(s) toegevoegd. '+errors.join(' '));render();
 }
 function draw(){
  const p=current();if(!p){canvas.width=640;canvas.height=300;ctx.fillStyle='#081421';ctx.fillRect(0,0,640,300);ctx.fillStyle='#a9bfce';ctx.font='16px system-ui';ctx.fillText('Open een foto van de vloer',20,35);return;}
  canvas.width=p.image.width;canvas.height=p.image.height;ctx.drawImage(p.image,0,0);const W=canvas.width-1,H=canvas.height-1;
  function marks(points,color,close=false){ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=3;ctx.beginPath();points.forEach((v,i)=>i?ctx.lineTo(v.x*W,v.y*H):ctx.moveTo(v.x*W,v.y*H));if(close)ctx.closePath();ctx.stroke();points.forEach((v,i)=>{const x=v.x*W,y=v.y*H;ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();ctx.font='bold 15px system-ui';ctx.strokeStyle='#071421';ctx.lineWidth=4;ctx.strokeText(String(i+1),x+8,y-7);ctx.fillText(String(i+1),x+8,y-7);});}
  ctx.fillStyle='#8fe5eb';for(const v of p.corners){ctx.beginPath();ctx.arc(v.x*W,v.y*H,3,0,Math.PI*2);ctx.fill();}
  marks(p.anchors,'#f3b974',p.anchors.length===4);marks(pending,'#91f6dd');
 }
 function drawPlan(){
  const w=preview.width=600,h=preview.height=230;pctx.fillStyle='#081421';pctx.fillRect(0,0,w,h);if(!dim)return;
  const s=Math.min((w-52)/dim.length,(h-40)/dim.width),ox=(w-dim.length*s)/2,oy=(h-dim.width*s)/2;
  pctx.strokeStyle='#a9bfce';pctx.strokeRect(ox,oy,dim.length*s,dim.width*s);
  for(const {object:o} of objects){pctx.save();pctx.translate(ox+o.x*s,oy+o.y*s);pctx.rotate(o.rotation*Math.PI/180);pctx.fillStyle='#21566a';pctx.strokeStyle='#8fe5eb';pctx.fillRect(-o.w*s/2,-o.d*s/2,o.w*s,o.d*s);pctx.strokeRect(-o.w*s/2,-o.d*s/2,o.w*s,o.d*s);pctx.restore();pctx.fillStyle='#eaf4fb';pctx.font='12px system-ui';pctx.fillText(o.id,ox+o.x*s+3,oy+o.y*s-3);}
 }
 function render(){
  const p=current(),cal=!!p?.calibration;
  $('photo-select').replaceChildren(...photos.map((v,i)=>{const o=label('option',(i+1)+' · '+v.name+(v.calibration?' ✓':''));o.value=i;return o;}));if(p)$('photo-select').value=String(index);
  for(const id of ['photo-files','photo-camera'])$(id).disabled=!dim||busy||photos.length>=8;
  $('photo-select').disabled=!p||busy;$('photo-detect').disabled=!p||busy;$('photo-mode').disabled=!cal;$('photo-add-point').disabled=!p||busy||mode==='anchors'&&cal;
  $('photo-undo-point').disabled=!p||!(mode==='anchors'?p.anchors.length&&!cal:pending.length);
  $('photo-calibrate').disabled=!p||cal||p.anchors.length!==4||busy;$('photo-reset-cal').disabled=!p||busy;
  for(const id of ['photo-rx','photo-ry','photo-rl','photo-rw','photo-full-floor'])$(id).disabled=!p||cal||busy;
  $('photo-add-object').disabled=!cal||mode!=='object'||pending.length!==3||busy;
  $('photo-check-distance').disabled=!cal||mode!=='check'||pending.length!==2||busy;
  $('photo-object-controls').hidden=mode!=='object';$('photo-check-controls').hidden=mode!=='check';
  $('photo-point-label').textContent=!p?'Geen foto':mode==='anchors'?'Vloerpunten '+p.anchors.length+'/4 · A, B, C, D':mode==='object'?'Voetafdruk '+pending.length+'/3 · A, B, C':'Controlepunten '+pending.length+'/2';
  $('photo-count').textContent=photos.length+'/8 foto’s · '+photos.filter(x=>x.calibration).length+' gekalibreerd';
  $('photo-check-result').textContent=p?.check?'Controle: '+fmt(p.check.estimated)+' m uit foto; gemeten '+fmt(p.check.known)+' m; verschil '+fmt(p.check.errorMeters)+' m.':'Nog geen onafhankelijke controlemaat.';
  $('photo-object-list').replaceChildren(...objects.map(entry=>{const o=entry.object,li=label('li',o.id+' · '+TYPES[o.type].label+' · '+fmt(o.w)+' × '+fmt(o.d)+' × '+fmt(o.h)+' m'),b=label('button','Verwijder');b.type='button';b.setAttribute('aria-label','Verwijder '+o.id);b.onclick=()=>safe(()=>{objects=objects.filter(e=>e!==entry);invalidate();say('Object verwijderd.');});li.append(b);return li;}));
  $('photo-apply').disabled=busy||!isReady()||!$('photo-confirm').checked;
  $('photo-ready').textContent=isReady()?'Elke gekalibreerde foto heeft een controleafstand. Beoordeel de afwijkingen zelf.':'Controleer eerst een onafhankelijke vloerafstand per gekalibreerde foto.';
  $('photo-clear').disabled=!photos.length&&!busy;
  $('photo-report').disabled=!dim||!photos.some(x=>x.calibration);
  draw();drawPlan();
 }
 function addPoint(v,snap=false){
  const p=current();if(!p||busy)throw Error('Open eerst een foto.');if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||v.x<0||v.x>1||v.y<0||v.y>1)throw Error('Kies percentages tussen 0 en 100.');
  if(snap&&$('photo-snap').checked){let best=null,d=14;for(const q of p.corners){const distance=Math.hypot((q.x-v.x)*canvas.width,(q.y-v.y)*canvas.height);if(distance<d){best=q;d=distance;}}if(best)v={x:best.x,y:best.y};}
  if(mode==='anchors'){if(p.calibration)throw Error('Reset eerst de kalibratie.');if(p.anchors.length>=4)throw Error('Vier punten gekozen. Kalibreer of maak een punt ongedaan.');p.anchors.push(v);}
  else{if(!p.calibration)throw Error('Kalibreer eerst de foto.');const max=mode==='object'?3:2;if(pending.length>=max)throw Error('Alle punten gekozen. Bevestig of maak een punt ongedaan.');pending.push(v);}
  say('Punt toegevoegd.');
 }
 $('photo-open').onclick=()=>{dialog.showModal();render();};$('photo-close').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{$('photo-open').focus({preventScroll:true});});
 $('photo-save-dim').onclick=()=>safe(saveDim);$('photo-current-dim').onclick=()=>safe(()=>{const d=getProject().scene.dimensions;for(const k of ['length','width','height'])$('photo-'+k).value=d[k];say('Huidige projectmaten ingevuld. Controleer ze met de echte ruimte en leg ze vast.');});
 for(const id of ['photo-files','photo-camera'])$(id).onchange=e=>{const list=[...e.target.files];e.target.value='';void loadFiles(list);};
 $('photo-select').onchange=e=>safe(()=>selectPhoto(Number(e.target.value)));
 $('photo-full-floor').onclick=()=>safe(()=>{$('photo-rx').value=0;$('photo-ry').value=0;$('photo-rl').value=dim.length;$('photo-rw').value=dim.width;say('Volledige gemeten vloer als referentie. Alle vier de hoeken moeten zichtbaar zijn.');});
 $('photo-detect').onclick=()=>{const p=current();if(!p||busy)return;busy=true;say('Beeldhoeken zoeken…');render();try{worker=new Worker('./photo-worker.mjs',{type:'module'});const task=worker,job=serial;const data=p.image.getContext('2d').getImageData(0,0,p.image.width,p.image.height).data;
  const done=()=>{task.terminate();if(worker===task)worker=null;if(job===serial){busy=false;render();}};
  task.onmessage=e=>{if(job===serial){p.corners=e.data.corners??[];say(e.data.error??p.corners.length+' beeldhoeken gevonden. Dit zijn geen automatisch herkende muren of meubels.');}done();};
  task.onerror=()=>{say('Beeldhoekdetectie kon niet worden gestart. Handmatige punten blijven mogelijk.');done();};task.postMessage({rgba:data.buffer,width:p.image.width,height:p.image.height},[data.buffer]);
 }catch(e){busy=false;say(e.message);render();}};
 canvas.onclick=e=>safe(()=>{const r=canvas.getBoundingClientRect(),scale=Math.min(r.width/canvas.width,r.height/canvas.height),w=canvas.width*scale,h=canvas.height*scale;addPoint({x:(e.clientX-r.left-(r.width-w)/2)/w,y:(e.clientY-r.top-(r.height-h)/2)/h},true);});
 $('photo-add-point').onclick=()=>safe(()=>addPoint({x:finiteInput('photo-px')/100,y:finiteInput('photo-py')/100}));
 $('photo-undo-point').onclick=()=>safe(()=>{if(mode==='anchors')current().anchors.pop();else pending.pop();say('Laatste punt verwijderd.');});
 $('photo-mode').onchange=e=>safe(()=>setMode(e.target.value));
 $('photo-calibrate').onclick=()=>safe(()=>{const p=current(),ref=reference(),cal=calibrationWithSign(p.anchors,ref,dim);p.calibration=cal;p.ref=ref;invalidate();setMode('check');say('Perspectiefcorrectie berekend. Controleer een onafhankelijke vloerafstand voordat je de maten vertrouwt.');});
 $('photo-reset-cal').onclick=()=>safe(()=>{const p=current();if(objects.some(e=>e.photo===p)&&!confirm('Ook de conceptobjecten van deze foto verwijderen?'))return;objects=objects.filter(e=>e.photo!==p);p.anchors=[];p.calibration=null;p.check=null;invalidate();setMode('anchors');say('Kalibratie en bijbehorende conceptobjecten gewist.');});
 $('photo-add-object').onclick=()=>safe(()=>{if(objects.length>=100)throw Error('Maximaal 100 objecten.');const p=current(),result=objectFromFootprint({calibration:p.calibration,points:pending,type:$('photo-type').value,height:finiteInput('photo-object-height'),dimensions:dim,layout:objects.map(e=>e.object)});objects.push({...result,photo:p,points:pending.map(x=>({...x})),calibration:p.calibration,anchors:p.anchors.map(x=>({...x}))});pending=[];invalidate();say('Object toegevoegd. Rechthoekcorrectie: '+fmt(result.adjustmentMeters)+' m. Controleer de plattegrond.');});
 $('photo-check-distance').onclick=()=>safe(()=>{const p=current();p.check={...checkDistance(p.calibration,pending,finiteInput('photo-known')),points:pending.map(x=>({...x}))};pending=[];invalidate();say('Onafhankelijke afstandscontrole berekend. Beoordeel de afwijking vóór je verdergaat.');});
 $('photo-confirm').onchange=render;
 $('photo-clear').onclick=()=>safe(()=>{if(!confirm('Alle foto’s en niet-toegepaste conceptobjecten wissen?'))return;clearPhotos();say('Foto’s en conceptobjecten gewist.');});
 $('photo-apply').onclick=()=>safe(()=>{const data=validatePhotoLayout(dim,objects.map(e=>e.object));if(!isReady()||!$('photo-confirm').checked)throw Error('Controleer elke gekalibreerde foto en bevestig de geometrie en materialen opnieuw.');if(!confirm('Vervang de huidige afmetingen en objecten? De referentie wordt gewist; de huidige oppervlaktematerialen blijven behouden.'))return;onApply(data);clearPhotos();dialog.close();say('Geometrie geplaatst in de 2D/3D-editor.');});
 $('photo-report').onclick=()=>safe(()=>{const report={schemaVersion:1,method:'confirmed-planar-homography@1',dimensions:dim,photos:photos.map((p,i)=>({index:i+1,name:p.name,anchors:p.anchors,reference:p.ref,calibration:p.calibration,check:p.check})),objects:objects.map(e=>({object:e.object,photo:photos.indexOf(e.photo)+1,points:e.points,anchors:e.anchors,calibration:e.calibration,angle:e.angle,adjustmentMeters:e.adjustmentMeters})),limitations:['User-measured room and object heights','Only points on the same flat floor; no automatic semantic recognition','No empirical accuracy claim','No object acoustics in statistical room model']};const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='acoustic-photo-geometrie.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);say('Controleverslag aangeboden als JSON.');});
 render();
}
