import { GRID, MODEL } from './lib/physics.mjs';
import { defaultProject, defaultScene, validateScene, parseProject, captureBaseline, compare, STORAGE_KEY } from './lib/project.mjs';
const $ = id => document.getElementById(id);
const fmt = (n, digits=1) => new Intl.NumberFormat('nl-NL',{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(n);
const unit = (v, suffix) => v == null ? '—' : fmt(v) + ' ' + suffix;
let project = defaultProject();
let feedbackTimer;
function notify(message, error=false) {
  const el=$('feedback'); el.textContent=message; el.hidden=false; el.classList.toggle('error',error);
  clearTimeout(feedbackTimer); feedbackTimer=setTimeout(()=>{el.hidden=true;},6500);
}
function restore() {
  try {
    const saved=localStorage.getItem(STORAGE_KEY);
    if(saved) { project=parseProject(saved); $('storage-status').textContent='Lokaal project hersteld.'; }
    else $('storage-status').textContent='Wijzigingen worden lokaal bewaard.';
  } catch { $('storage-status').textContent='Lokaal herstel niet mogelijk. Exporteer je project om het te bewaren.'; }
}
function persist() {
  try { localStorage.setItem(STORAGE_KEY,JSON.stringify(project)); $('storage-status').textContent='Project lokaal bewaard.'; }
  catch { $('storage-status').textContent='Lokale opslag niet beschikbaar. Exporteer je project.'; }
}
const controls=[
  ['reference',s=>s.referenceDb,(s,v)=>{s.referenceDb=v},'dB',0],
  ['source-x',s=>s.source.x,(s,v)=>{s.source.x=v},'m',1],
  ['source-y',s=>s.source.y,(s,v)=>{s.source.y=v},'m',1],
  ['receiver-x',s=>s.receiver.x,(s,v)=>{s.receiver.x=v},'m',1],
  ['receiver-y',s=>s.receiver.y,(s,v)=>{s.receiver.y=v},'m',1]
];
const px=p=>({x:p.x*60,y:(GRID.heightM-p.y)*60});
const position=(p)=>fmt(p.x)+'; '+fmt(p.y)+' m';
function setScene(scene, save=true) { project={...project,scene:validateScene(scene)}; render(); if(save)persist(); }
function tableRow(label, base, current) {
  const tr=document.createElement('tr'); const th=document.createElement('th');th.scope='row';th.textContent=label;tr.append(th);
  for(const value of [base,current]) {const td=document.createElement('td');td.textContent=value;tr.append(td);}
  return tr;
}
function render() {
  const scene=project.scene; const c=compare(project); const r=c.current.result; const b=c.baseline?.result;
  $('level').textContent=unit(r?.levelDb,'dB'); $('distance').textContent=unit(c.current.distanceM,'m'); $('attenuation').textContent=unit(r?.attenuationDb,'dB');
  $('model-warning').textContent=r?'Ideaal puntbronmodel; geen wanden, afscherming of nagalm.':'Geen berekening: bron en meetpunt moeten minimaal 1 m uit elkaar liggen.';
  $('baseline').disabled=!r;
  $('baseline').textContent=project.baseline?'Vervang referentie':'Leg vast als referentie';
  $('clear-baseline').disabled=!project.baseline;
  for(const [id,read,,u,digits] of controls) {$(id).value=read(scene);$(id+'-value').textContent=fmt(read(scene),digits)+' '+u;}
  const a=px(scene.source),z=px(scene.receiver);
  $('source-marker').setAttribute('transform','translate('+a.x+' '+a.y+')');
  $('receiver-marker').setAttribute('transform','translate('+z.x+' '+z.y+')');
  for(const [attr,v] of Object.entries({x1:a.x,y1:a.y,x2:z.x,y2:z.y})) $('path').setAttribute(attr,v);
  const rings=$('rings'); rings.replaceChildren();
  for(const d of [1,2,4,8]) {
    const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');
    for(const [k,v] of Object.entries({cx:a.x,cy:a.y,r:d*60})) circle.setAttribute(k,v);
    rings.append(circle);
  }
  $('baseline-level').textContent=unit(b?.levelDb,'dB');$('current-level').textContent=unit(r?.levelDb,'dB');
  $('delta').textContent=c.deltaDb===null?'—':(c.deltaDb>0?'+':'')+unit(c.deltaDb,'dB');
  $('compare-hint').textContent=!project.baseline?'Leg eerst een geldige referentiesituatie vast in Onderzoeken.':c.deltaDb===null?'Minstens één situatie ligt buiten het modelbereik. Er is geen verschil berekend.':'Negatief betekent een lager berekend niveau; positief een hoger niveau. Alleen onder de aannames van dit model.';
  const base=project.baseline;
  $('comparison-rows').replaceChildren(
    tableRow('Bron (x; y)',base?position(base.source):'—',position(scene.source)),
    tableRow('Meetpunt (x; y)',base?position(base.receiver):'—',position(scene.receiver)),
    tableRow('Niveau op 1 m',unit(base?.referenceDb,'dB'),unit(scene.referenceDb,'dB')),
    tableRow('Afstand',unit(c.baseline?.distanceM,'m'),unit(c.current.distanceM,'m')),
    tableRow('Afstandsverlies',unit(b?.attenuationDb,'dB'),unit(r?.attenuationDb,'dB')));
  $('substitution').textContent=r?'Huidige berekening: '+fmt(scene.referenceDb)+' − 20 × log₁₀('+fmt(c.current.distanceM,2)+') = '+unit(r.levelDb,'dB')+'. Afgeronde weergave; berekening gebruikt ongeronde waarden.':'Huidige invoer ligt buiten het ondersteunde afstandsbereik.';
}
for(const [id,,write] of controls) $(id).addEventListener('input',e=>{const s=validateScene(project.scene);write(s,Number(e.target.value));setScene(s);});
const tabs=Array.from(document.querySelectorAll('[role=tab]'));
function selectTab(id,focus=false) {
  for(const t of tabs) {const active=t.id===id;t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1;$(t.getAttribute('aria-controls')).hidden=!active;if(active&&focus)t.focus();}
}
for(const [i,t] of tabs.entries()) {
  t.addEventListener('click',()=>selectTab(t.id));
  t.addEventListener('keydown',e=>{let n;if(e.key==='ArrowRight')n=(i+1)%tabs.length;else if(e.key==='ArrowLeft')n=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=tabs.length-1;else return;e.preventDefault();selectTab(tabs[n].id,true);});
}
$('baseline').addEventListener('click',()=>{try{project=captureBaseline(project);render();persist();notify('Referentie vastgelegd. Pas de situatie aan en vergelijk.');}catch(e){notify(e.message,true);}});
$('show-compare').addEventListener('click',()=>selectTab('tab-compare',true));
$('back-lab').addEventListener('click',()=>selectTab('tab-lab',true));
$('clear-baseline').addEventListener('click',()=>{project={...project,baseline:null};render();persist();notify('Referentie verwijderd.');});
$('reset').addEventListener('click',()=>{setScene(defaultScene());notify('Voorbeeld hersteld. Een eventuele referentie blijft behouden.');});
$('export-button').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(project,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='acoustic-lab-project.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);notify('Projectbestand aangeboden om te downloaden.');});
$('import-button').addEventListener('click',()=>$('import-file').click());
$('import-file').addEventListener('change',async e=>{const input=e.target;const file=input.files?.[0];try{if(!file)return;if(file.size>100000)throw new Error('Projectbestand is te groot.');const imported=parseProject(await file.text());project=imported;render();persist();selectTab('tab-lab');notify('Project geïmporteerd.');}catch(err){notify('Import niet gelukt: '+err.message,true);}finally{input.value='';}});
let drag=null;
const map=$('map');
function move(e) {
  if(!drag||drag.pointer!==e.pointerId)return;
  const matrix=map.getScreenCTM();if(!matrix)return;
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
  const round=(n,max)=>Math.round(Math.max(0,Math.min(max,n))*10)/10;
  const scene=validateScene(project.scene);
  scene[drag.key]={x:round(p.x/60,GRID.widthM),y:round(GRID.heightM-p.y/60,GRID.heightM)};
  setScene(scene,false);
}
map.addEventListener('pointerdown',e=>{const marker=e.target.closest('[data-marker]');if(!marker||drag||e.button!==0)return;e.preventDefault();drag={key:marker.dataset.marker,pointer:e.pointerId};map.setPointerCapture(e.pointerId);});
map.addEventListener('pointermove',move);
function finish(e){if(drag?.pointer===e.pointerId){drag=null;persist();}}
map.addEventListener('pointerup',finish);map.addEventListener('pointercancel',finish);map.addEventListener('lostpointercapture',finish);
$('assumptions').textContent=MODEL.assumptions;$('source-fhwa').href=MODEL.source;$('source-osha').href=MODEL.secondarySource;
restore();render();
