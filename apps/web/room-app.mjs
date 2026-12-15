import {mountPhotoRoom} from './photo-room.mjs';
import {mountLayout} from './layout-app.mjs';
import {BANDS,LIBRARY_KEY,parseLibrary,validateRecord} from './lib/materials.mjs';
import {FACES,LABELS,ROOM_KEY,defaultScene,makeProject,validateProject,parseProject,eligible,setSurface,evaluateScene,capture,compare,roomGeometry} from './lib/room.mjs';
const $=id=>document.getElementById(id);
const fmt=(n,d=2)=>n==null?'—':new Intl.NumberFormat('nl-NL',{maximumFractionDigits:d,minimumFractionDigits:0}).format(n);
const unit=(n,u,d=2)=>n==null?'—':fmt(n,d)+' '+u;
const node=(tag,text,attrs={})=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
let seeds=[],userRecords=[],project=null,previous=null,face='floor',frequency=500,timer;
const typeLabel={'simulation-reference':'Modelenergiecoëfficiënt / modelreferentie','iso354-apparent':'ISO 354 · gerapporteerde equivalente absorptie','unspecified':'Onbekende meetbasis'};
const reasons={'missing-band':'Ontbrekende frequentieband','zero-or-unbounded-absorption':'Geen positieve eindige equivalente absorptie','zero-absorption':'Nulabsorptie','apparent-absorption':'ISO 354-basis is niet geschikt voor deze Eyring-berekening','perfect-absorption-limit':'Grensgeval van perfecte absorptie','numeric-limit':'Geen eindige schatting'};
function notify(s){$('feedback').textContent=s;$('feedback').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('feedback').hidden=true,6000);}
function store(){try{localStorage.setItem(ROOM_KEY,JSON.stringify(project));$('storage').textContent='Project lokaal bewaard.';}catch{$('storage').textContent='Lokale opslag niet beschikbaar; bewaar een bestand.';}}
function commit(p,undo=true){const valid=validateProject(p);if(undo)previous=project;project=valid;render();store();}
function action(fn){try{fn();}catch(e){notify(e.message);}}
function loadUsers(){try{const raw=localStorage.getItem(LIBRARY_KEY);userRecords=raw?parseLibrary(raw).records:[];}catch{userRecords=[];notify('Eigen materiaalbibliotheek kon niet worden geladen.');}}
function catalog(){const records=new Map([...seeds,...userRecords].filter(eligible).map(r=>[r.id,r]));for(const r of project?.scene.materials??[])records.set(r.id,r);return [...records.values()];}
function lookup(id){return catalog().find(r=>r.id===id);}
function recordName(id){return project.scene.materials.find(r=>r.id===id)?.name??id;}
const tabs=[...document.querySelectorAll('[role=tab]')];function tab(id,focus=false){for(const t of tabs){const on=t.id===id;t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;$(t.getAttribute('aria-controls')).hidden=!on;if(on&&focus)t.focus();}}
for(const [i,t] of tabs.entries()){t.onclick=()=>tab(t.id);t.onkeydown=e=>{let n;if(e.key==='ArrowRight')n=(i+1)%tabs.length;else if(e.key==='ArrowLeft')n=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=tabs.length-1;else return;e.preventDefault();tab(tabs[n].id,true);};}
for(const hz of BANDS){$('frequency').append(node('option',hz+' Hz',{value:hz}));}
$('frequency').onchange=()=>{frequency=Number($('frequency').value);renderResults();};
$('compare-model').onchange=()=>renderCompare();
for(const k of ['length','width','height'])$(k).onchange=e=>action(()=>{try{commit({...project,scene:{...project.scene,dimensions:{...project.scene.dimensions,[k]:e.target.valueAsNumber}}});}catch(err){$(k).value=project.scene.dimensions[k];throw err;}});
function materialPreset(treated){const s=defaultScene(seeds,treated);commit({...project,scene:{...project.scene,surfaces:s.surfaces,materials:s.materials}});}
$('preset-hard').onclick=()=>action(()=>materialPreset(false));$('preset-carpet').onclick=()=>action(()=>materialPreset(true));
$('undo').onclick=()=>action(()=>{if(previous){const p=previous;previous=null;commit(p,false);notify('Vorige toestand hersteld.');}});
$('capture').onclick=()=>action(()=>{commit(capture(project));notify('Referentie vastgelegd. Wijzig de ruimte en open Vergelijken.');});
$('clear-baseline').onclick=()=>action(()=>commit({...project,baseline:null}));$('back').onclick=()=>tab('tab-lab',true);
function sourceInfo(id,el){const r=lookup(id);el.replaceChildren();if(!r){el.textContent='Geen behandeling geselecteerd.';return;}el.append(node('strong',r.configuration),node('p',typeLabel[r.basis]+' · '+(r.status==='published-reference'?'Gepubliceerde referentie':'Door gebruiker bevestigd')),node('p',r.provenance.locator));try{const url=new URL(r.provenance.reference);if(!['http:','https:'].includes(url.protocol))throw Error();el.append(node('a','Bekijk bron',{href:url.href,target:'_blank',rel:'noopener noreferrer'}));}catch{el.append(node('p','Bron: '+r.provenance.reference));}el.append(node('p',r.provenance.method));}
function choices(select,id,allowEmpty){select.replaceChildren();if(allowEmpty)select.append(node('option','Geen behandeling',{value:''}));for(const r of catalog())select.append(node('option',r.name+(project.scene.materials.some(x=>x.id===r.id)?' · project':''),{value:r.id}));select.value=id??'';}
function editPreview(){const selectedPatch=$('patch-material').value;if(!selectedPatch)$('coverage').value=0;$('coverage').disabled=!selectedPatch;const pct=Number($('coverage').value),area=roomGeometry(project.scene.dimensions).areas[face];$('coverage-value').textContent=pct+'%';$('coverage-area').textContent=unit(area*pct/100,'m²')+' behandeld · '+unit(area*(1-pct/100),'m²')+' basis';sourceInfo($('base-material').value,$('base-source'));sourceInfo(selectedPatch,$('patch-source'));}
for(const id of ['base-material','patch-material','coverage'])$(id).oninput=()=>{$('confirm-material').checked=false;editPreview();$('apply-status').textContent='Nog niet toegepast.';};
$('apply').onclick=()=>{try{if(!$('confirm-material').checked)throw Error('Controleer de bron, montage en meetbasis en bevestig dit.');const base=lookup($('base-material').value),patch=lookup($('patch-material').value),pct=Number($('coverage').value);commit({...project,scene:setSurface(project.scene,face,base,patch,pct)});$('apply-status').textContent='Oppervlak aangepast. Resultaten opnieuw berekend.';}catch(e){$('apply-status').textContent=e.message;}};
$('refresh-materials').onclick=()=>action(()=>{loadUsers();renderEditor();notify('Materiaalkeuze vernieuwd. Bestaande projectsnapshots zijn behouden.');});
function renderEditor(){const s=project.scene,g=roomGeometry(s.dimensions),surface=s.surfaces[face];$('face-name').textContent=LABELS[face];$('face-area').textContent=unit(g.areas[face],'m²');
 choices($('base-material'),surface.baseId,false);choices($('patch-material'),surface.treatment?.materialId??'',true);$('coverage').value=surface.treatment?.coverage??0;$('confirm-material').checked=false;$('apply-status').textContent='';editPreview();
 const excluded=[...seeds,...userRecords].filter(r=>!eligible(r)).length;$('excluded').textContent=excluded?excluded+' record(s) met onbekende meetbasis zijn niet inzetbaar.':'Projectmaterialen zijn snapshots. Wijzigingen in de bibliotheek veranderen ze niet automatisch.';}
function renderSurfaces(){const s=project.scene,g=roomGeometry(s.dimensions);$('surface-list').replaceChildren(...FACES.map(f=>{const sf=s.surfaces[f],b=node('button',undefined,{class:'face-button','aria-pressed':String(f===face),'data-face':f});b.append(node('strong',LABELS[f]+' · '+fmt(g.areas[f])+' m²'),node('small',recordName(sf.baseId)),...(sf.treatment?[node('small',fmt(sf.treatment.coverage)+'% '+recordName(sf.treatment.materialId))]:[]));b.onclick=()=>{face=f;renderSurfaces();renderEditor();draw();$('surface-list').querySelector('[data-face="'+f+'"]')?.focus();};return b;}));}
const ns='http://www.w3.org/2000/svg';function svg(tag,attrs={},text=null){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==null)n.textContent=text;return n;}
function draw(){
 const s=project.scene,{length:L,width:W,height:H}=s.dimensions,g=$('room-drawing');g.replaceChildren();
 const elevation=Math.atan(1/Math.sqrt(2));const raw=(x,y,z)=>[(x-y)*Math.SQRT1_2,(x+y)*Math.SQRT1_2*Math.sin(elevation)-z*Math.cos(elevation)];
 const vertices=[0,L].flatMap(x=>[0,W].flatMap(y=>[0,H].map(z=>raw(x,y,z))));
 const xs=vertices.map(v=>v[0]),ys=vertices.map(v=>v[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
 const scale=Math.min(570/(maxX-minX),290/(maxY-minY)),p=(x,y,z)=>{const a=raw(x,y,z);return [360+(a[0]-(minX+maxX)/2)*scale,205+(a[1]-(minY+maxY)/2)*scale];};
 const shape={floor:[p(0,0,0),p(L,0,0),p(L,W,0),p(0,W,0)],ceiling:[p(0,0,H),p(L,0,H),p(L,W,H),p(0,W,H)],north:[p(0,0,0),p(L,0,0),p(L,0,H),p(0,0,H)],south:[p(0,W,0),p(L,W,0),p(L,W,H),p(0,W,H)],east:[p(0,0,0),p(0,W,0),p(0,W,H),p(0,0,H)],west:[p(L,0,0),p(L,W,0),p(L,W,H),p(L,0,H)]};
 const polygon=(f,fill,opacity,stroke='#587a8c',w=1.3,dash='')=>svg('polygon',{points:shape[f].map(a=>a.join(',')).join(' '),fill,'fill-opacity':opacity,stroke,'stroke-width':w,'stroke-dasharray':dash});
 const label=(a,text,color='#b5cad7')=>svg('text',{x:a[0],y:a[1],fill:color,'font-size':14,'paint-order':'stroke',stroke:'#091a28','stroke-width':3},text);
 for(const f of ['north','east','floor'])g.append(polygon(f,f==='floor'?'#254151':'#2b5364',.6));
 for(const f of ['south','west','ceiling'])g.append(polygon(f,'none',0,'#557383',1,'5 5'));
 g.append(polygon(face,'#d7a45e',.16,'#f3b974',2.4));
 const centre=shape[face].reduce((a,b)=>[a[0]+b[0]/4,a[1]+b[1]/4],[0,0]);
 const treatment=s.surfaces[face].treatment;if(treatment){const q=treatment.coverage/100,ps=shape[face],a=ps[0],b=ps[1],c=ps[2],d=ps[3],inter=(a,b)=>[a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q];const pts=[a,inter(a,b),inter(d,c),d];const defs=svg('defs'),pattern=svg('pattern',{id:'hatch-room',patternUnits:'userSpaceOnUse',width:8,height:8});pattern.append(svg('path',{d:'M0 8 8 0',stroke:'#f3b974','stroke-width':1.4}));defs.append(pattern);g.append(defs,svg('polygon',{points:pts.map(a=>a.join(',')).join(' '),fill:'url(#hatch-room)',stroke:'#f3b974','stroke-width':1}));}
 g.append(label([centre[0]-30,centre[1]],LABELS[face]+(treatment?' · '+fmt(treatment.coverage)+'%':''),'#f8cb94'));
 const mid=(a,b,dx,dy)=>[(a[0]+b[0])/2+dx,(a[1]+b[1])/2+dy];
 g.append(label(mid(p(0,W,0),p(L,W,0),-12,24),fmt(L)+' m'),label(mid(p(L,0,0),p(L,W,0),10,20),fmt(W)+' m'),label(mid(p(0,0,0),p(0,0,H),-49,0),fmt(H)+' m'));
}
function tableRow(values){const tr=node('tr');values.forEach((v,i)=>tr.append(node(i===0?'th':'td',v,i===0?{scope:'row'}:{})));return tr;}
function renderResults(){const r=evaluateScene(project.scene),band=r.bands.find(b=>b.hz===frequency),g=r.geometry;$('frequency').value=frequency;$('volume').textContent=unit(g.volume,'m³');$('area').textContent='Totaal oppervlak: '+unit(g.surfaceArea,'m²');
 $('result-label').textContent='Sabine · '+frequency+' Hz';$('mobile-label').textContent='Sabine · '+frequency+' Hz';$('rt').textContent=unit(band.sabine,'s');$('mobile-rt').textContent=unit(band.sabine,'s');$('eyring').textContent=unit(band.eyring,'s');$('abs-area').textContent=unit(band.absorptionArea,'m²');
 const warning=band.reason?reasons[band.reason]+'.':band.eyringReason?'Eyring niet beschikbaar: '+reasons[band.eyringReason]+'.':'Schattingen met dezelfde modelcoëfficiënten; geen gemeten verval.';
 $('result-warning').textContent=warning;$('room-warnings').replaceChildren(...band.warnings.map(w=>node('p',w)));
 const max=Math.max(1,...r.bands.flatMap(b=>[b.sabine??0,b.eyring??0]));$('chart-scale').textContent='Schaal: 0 – '+fmt(max)+' s';
 $('band-chart').replaceChildren(...r.bands.map(b=>{const row=node('div',undefined,{class:'rt-row'+(b.hz===frequency?' selected':'')}),pair=node('div',undefined,{class:'rt-pair'});row.append(node('strong',b.hz+' Hz'),pair);for(const [kind,value] of [['sabine',b.sabine],['eyring',b.eyring]]){const line=node('div',undefined,{class:'rt-line'}),track=node('div',undefined,{class:'rt-track','aria-hidden':'true'}),bar=node('div',undefined,{class:'rt-bar '+kind});bar.style.width=value===null?'0%':value/max*100+'%';track.append(bar);line.append(track,node('span',unit(value,'s'),{'aria-label':kind+' '+b.hz+' Hz '+unit(value,'seconden')}));pair.append(line);}return row;}));
 $('contributions').replaceChildren(...band.pieces.map(p=>tableRow([LABELS[p.face]+' / '+p.part,recordName(p.materialId),fmt(p.area),fmt(p.alpha,4),fmt(p.absorptionArea)])));
 $('substitution').textContent=band.sabine===null?'Geen volledige berekening voor '+frequency+' Hz.':'Bij '+frequency+' Hz: 0,161 × '+fmt(g.volume)+' / '+fmt(band.absorptionArea,4)+' = '+unit(band.sabine,'s',4)+' (Sabine; afgeronde weergave).';
}
function renderCompare(){const c=compare(project),base=project.baseline,key=$('compare-model').value,baselineKey=key==='sabine'?'baselineSabine':'baselineEyring',deltaKey=key==='sabine'?'deltaSabine':'deltaEyring';
 $('baseline-summary').textContent=base?'Referentie: '+[base.dimensions.length,base.dimensions.width,base.dimensions.height].join(' × ')+' m; huidig: '+[project.scene.dimensions.length,project.scene.dimensions.width,project.scene.dimensions.height].join(' × ')+' m.':'Leg eerst een referentie vast in Onderzoeken.';
 $('compare-rows').replaceChildren(...c.bands.map(b=>tableRow([b.hz+' Hz',fmt(b[baselineKey]),fmt(b[key]),b[deltaKey]===null?'—':(b[deltaKey]>0?'+':'')+fmt(b[deltaKey])])));
}
const renderLayout=mountLayout({getProject:()=>project,commit:p=>commit(p),undo:()=>{if(previous){const p=previous;previous=null;commit(p,false);}},hasUndo:()=>!!previous,notify});
function render(){const s=project.scene;for(const k of ['length','width','height'])$(k).value=s.dimensions[k];$('undo').disabled=!previous;$('clear-baseline').disabled=!project.baseline;$('capture').textContent=project.baseline?'Vervang referentie':'Leg vast als referentie';renderSurfaces();renderEditor();draw();renderResults();renderCompare();renderLayout();}
mountPhotoRoom({getProject:()=>project,onApply:({dimensions,layout})=>{commit({...project,scene:{...project.scene,dimensions,layout},baseline:null});tab('tab-layout',true);notify('Fotogeometrie geplaatst. Bestaande oppervlaktematerialen behouden; objecten zijn niet doorgerekend.');}});
function activate(){render();$('work-area').hidden=false;$('export').disabled=false;$('load-status').hidden=true;}
$('open').onclick=()=>$('file').click();$('file').onchange=async e=>{try{const file=e.target.files?.[0];if(!file)return;if(file.size>1000000)throw Error('Projectbestand te groot.');commit(parseProject(await file.text()));activate();tab('tab-lab');notify('Project geïmporteerd. De materiaalgegevens zitten in het project.');}catch(err){notify('Import niet gelukt: '+err.message);}finally{e.target.value='';}};
$('export').onclick=()=>{if(!project)return;const url=URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'})),a=node('a',undefined,{href:url,download:'acoustic-lab-room.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);notify('Projectbestand aangeboden om te downloaden.');};
try{loadUsers();const res=await fetch('./data/materials/references.json');if(!res.ok)throw Error('HTTP '+res.status);const data=await res.json();seeds=data.records.map(validateRecord);if(seeds.some(r=>r.status!=='published-reference'))throw Error('Referenties niet geldig.');
 try{const saved=localStorage.getItem(ROOM_KEY);project=saved?parseProject(saved):makeProject(defaultScene(seeds));$('storage').textContent='Project blijft lokaal.';}catch{project=makeProject(defaultScene(seeds));notify('Lokaal project kon niet worden hersteld. Voorbeeld geopend.');}
 activate();}catch(e){$('load-status').textContent='Bibliotheek niet geladen: '+e.message+'. Je kunt nog een eerder geëxporteerd project openen.';}
