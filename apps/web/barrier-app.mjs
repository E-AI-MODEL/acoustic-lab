import {BARRIER_MODEL,FREQUENCIES,defaultBarrierScene,defaultBarrierProject,validateBarrierScene,evaluateBarrier,parseBarrierProject} from './lib/barrier.mjs';
const $=id=>document.getElementById(id);
const fmt=(n,d=1)=>n==null?'—':new Intl.NumberFormat('nl-NL',{minimumFractionDigits:d,maximumFractionDigits:d}).format(n);
const unit=(n,u,d=1)=>n==null?'—':fmt(n,d)+' '+u;
const storageKey='eai.acoustic-lab.barrier.v1';
let project=defaultBarrierProject();
try {const saved=localStorage.getItem(storageKey);if(saved)project=parseBarrierProject(saved);$('storage-status').textContent='Project blijft lokaal.';}catch{$('storage-status').textContent='Lokaal herstel niet beschikbaar.';}
function save(){try{localStorage.setItem(storageKey,JSON.stringify(project));$('storage-status').textContent='Project lokaal bewaard.';}catch{$('storage-status').textContent='Opslag niet beschikbaar; exporteer je project.';}}
function notify(s){$('feedback').textContent=s;$('feedback').hidden=false;}
function update(changes){project={...project,scene:validateBarrierScene({...project.scene,...changes})};render();save();}
const controls=[['sourceDistanceM','Bron tot scherm',1,30,.5],['receiverDistanceM','Scherm tot meetpunt',1,30,.5],['sourceHeightM','Hoogte bron',0,5,.1],['receiverHeightM','Hoogte meetpunt',0,5,.1],['barrierHeightM','Schermhoogte',0,8,.1]];
for(const [key,label,min,max,step] of controls){const l=document.createElement('label');l.htmlFor=key;l.textContent=label;const o=document.createElement('output');o.id=key+'-value';o.setAttribute('for',key);l.append(o);const input=document.createElement('input');Object.assign(input,{id:key,type:'range',min:String(min),max:String(max),step:String(step)});input.addEventListener('input',()=>update({[key]:Number(input.value)}));$('position-controls').append(l,input);}
for(const f of FREQUENCIES){const option=document.createElement('option');option.value=f;option.textContent=f+' Hz';$('frequency').append(option);}
$('frequency').addEventListener('change',()=>update({frequencyHz:Number($('frequency').value)}));
$('reference').addEventListener('input',()=>update({referenceDb:Number($('reference').value)}));
function svg(tag,attrs={},text=null){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==null)n.textContent=text;return n;}
function draw(s,r){
  const group=$('cross-content');group.replaceChildren();
  const total=s.sourceDistanceM+s.receiverDistanceM;
  const high=Math.max(3,s.sourceHeightM,s.receiverHeightM,s.barrierHeightM)+.5;
  const scale=Math.min(580/total,225/high);
  const x0=360-total*scale/2,z0=270;
  const xy=(x,z)=>[x0+x*scale,z0-z*scale];
  const line=(a,b,stroke,dash='',width=2)=>svg('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke,'stroke-width':width,'stroke-dasharray':dash});
  const label=(p,t,color='#bed4e0',anchor='middle')=>svg('text',{x:p[0],y:p[1],fill:color,'font-size':13,'text-anchor':anchor},t);
  const a=xy(0,s.sourceHeightM),b=xy(s.sourceDistanceM,s.barrierHeightM),c=xy(total,s.receiverHeightM),floor=xy(s.sourceDistanceM,0);
  group.append(line(xy(0,0),xy(total,0),'#527181'),line(a,c,'#cedde6','6 6'));
  if(r.blocked){group.append(line(a,b,'#f3b974'),line(b,c,'#f3b974'));}
  group.append(line(floor,b,'#89a8b7','',7),svg('circle',{cx:a[0],cy:a[1],r:6,fill:'#f3b974',stroke:'#fff1d7'}),svg('circle',{cx:c[0],cy:c[1],r:6,fill:'#77dfe8',stroke:'#e2fcff'}));
  group.append(label([a[0],a[1]-12],'S1','#f3b974'),label([c[0],c[1]-12],'M1','#77dfe8'),label([b[0],b[1]-15],fmt(s.barrierHeightM)+' m'),label([x0+s.sourceDistanceM*scale/2,z0+22],fmt(s.sourceDistanceM)+' m'),label([x0+(s.sourceDistanceM+s.receiverDistanceM/2)*scale,z0+22],fmt(s.receiverDistanceM)+' m'));
  group.append(label([18,23],'Zijaanzicht · schaal: 1 m = '+fmt(scale,1)+' px in tekenvlak','#a9bfce','start'));
}
function row(name,value){const tr=document.createElement('tr');const th=document.createElement('th');th.scope='row';th.textContent=name;const td=document.createElement('td');td.textContent=value;tr.append(th,td);return tr;}
function render(){
  const s=project.scene,r=evaluateBarrier(s);$('frequency').value=s.frequencyHz;
  // Imported non-standard frequencies are not accepted by the UI; validator for project below.
  $('reference').value=s.referenceDb;$('reference-value').textContent=unit(s.referenceDb,'dB',0);
  for(const [k] of controls){$(k).value=s[k];$(k+'-value').textContent=unit(s[k],'m');}
  $('attenuation').textContent=unit(r.attenuationDb,'dB');$('without').textContent=unit(r.withoutBarrierDb,'dB');$('with').textContent=unit(r.withBarrierDb,'dB');$('frequency-label').textContent=s.frequencyHz+' Hz · geen meting';
  $('warning').textContent=r.reason==='clear-line-of-sight'?'Geen afschermingsberekening: het scherm steekt niet boven de directe zichtlijn uit.':r.reason==='demo-domain-limit'?'Geen afschermingsberekening: Fresnelgetal boven de gekozen onderwijsgrens (10).':'Schatting voor één ideaal scherm zonder grond, zijranden, transmissie of reflecties.';
  draw(s,r);
  const list=$('bands');list.replaceChildren();
  for(const f of FREQUENCIES){const result=evaluateBarrier({...s,frequencyHz:f});const div=document.createElement('div');div.className='band-row';div.setAttribute('aria-current',String(f===s.frequencyHz));const label=document.createElement('span');label.textContent=f+' Hz';const track=document.createElement('div');track.className='band-track';track.setAttribute('aria-hidden','true');const fill=document.createElement('div');fill.className='band-fill';fill.style.width=result.attenuationDb==null?'0%':Math.min(100,result.attenuationDb/25*100)+'%';track.append(fill);const o=document.createElement('output');o.textContent=unit(result.attenuationDb,'dB');div.append(label,track,o);list.append(div);}
  $('derivation').replaceChildren(row('Direct pad d',unit(r.directM,'m',3)),row('Bron → rand a',unit(Math.hypot(s.sourceDistanceM,s.barrierHeightM-s.sourceHeightM),'m',3)),row('Rand → ontvanger b',unit(Math.hypot(s.receiverDistanceM,s.barrierHeightM-s.receiverHeightM),'m',3)),row('Omweg δ',r.blocked?unit(r.pathDifferenceM,'m',4):'Niet van toepassing'),row('Golflengte λ',unit(r.wavelengthM,'m',4)),row('Fresnelgetal N',fmt(r.fresnel,4)),row('Afscherming A',unit(r.attenuationDb,'dB',3)));
}
const tabs=[...document.querySelectorAll('[role=tab]')];function tab(id,focus=false){for(const t of tabs){const active=t.id===id;t.setAttribute('aria-selected',String(active));t.tabIndex=active?0:-1;$(t.getAttribute('aria-controls')).hidden=!active;if(active&&focus)t.focus();}}
for(const [i,t] of tabs.entries()){t.addEventListener('click',()=>tab(t.id));t.addEventListener('keydown',e=>{if(['ArrowRight','ArrowLeft','Home','End'].includes(e.key)){e.preventDefault();tab(tabs[e.key==='Home'?0:e.key==='End'?tabs.length-1:1-i].id,true);}});}
$('reset').addEventListener('click',()=>{project=defaultBarrierProject();render();save();notify('Voorbeeld hersteld.');});
$('export-button').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='acoustic-lab-scherm.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);notify('Project aangeboden om te downloaden.');});
$('import-button').addEventListener('click',()=>$('import-file').click());
$('import-file').addEventListener('change',async e=>{try{const f=e.target.files?.[0];if(!f)return;if(f.size>100000)throw Error('Bestand te groot.');const p=parseBarrierProject(await f.text());if(!FREQUENCIES.includes(p.scene.frequencyHz))throw Error('Frequentie niet beschikbaar in de interface.');project=p;render();save();tab('tab-lab');notify('Project geïmporteerd.');}catch(err){notify('Import niet gelukt: '+err.message);}finally{e.target.value='';}});
if(!FREQUENCIES.includes(project.scene.frequencyHz))project=defaultBarrierProject();
render();
