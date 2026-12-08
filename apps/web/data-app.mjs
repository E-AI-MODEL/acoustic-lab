import {BANDS,LIBRARY_KEY,LIMITS,decimal,validateRecord,validateLibrary,parseLibrary,warnings,extractCandidates,extractDimensions,calibration} from './lib/materials.mjs';
import {PDOK_CATALOG,parseCatalog,inspectGeoJSON} from './lib/geodata.mjs';
import {openPDF,readPDFPage,renderPDFPage,decodeImage,classicOCR} from './document-engine.mjs';
const $=id=>document.getElementById(id);
const fmt=(n,d=2)=>new Intl.NumberFormat('nl-NL',{maximumFractionDigits:d}).format(n);
const elt=(tag,text,attrs={})=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
let builtins=[],library={schemaVersion:1,records:[]},selected=null,feedbackTimer;
let documentState=null,pdf=null,previewReady=false,previewPage=null,busy=false,pickCount=0,candidateEvidence=new Map();
const canvas=$('preview');
function notify(text){$('feedback').textContent=text;$('feedback').hidden=false;clearTimeout(feedbackTimer);feedbackTimer=setTimeout(()=>$('feedback').hidden=true,6500);}
function store(){try{localStorage.setItem(LIBRARY_KEY,JSON.stringify(library));$('storage-status').textContent='Eigen records lokaal bewaard.';}catch{$('storage-status').textContent='Lokale opslag niet beschikbaar. Bewaar een bestand.';}}
try{const saved=localStorage.getItem(LIBRARY_KEY);if(saved)library=parseLibrary(saved);$('storage-status').textContent='Eigen records blijven lokaal.';}catch{$('storage-status').textContent='Lokaal herstel niet beschikbaar.';}
const tabs=[...document.querySelectorAll('[role=tab]')];
function tab(id,focus=false){for(const t of tabs){const on=t.id===id;t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;$(t.getAttribute('aria-controls')).hidden=!on;if(on&&focus)t.focus();}}
for(const [i,t] of tabs.entries()){t.onclick=()=>tab(t.id);t.onkeydown=e=>{let n;if(e.key==='ArrowRight')n=(i+1)%tabs.length;else if(e.key==='ArrowLeft')n=(i+tabs.length-1)%tabs.length;else if(e.key==='Home')n=0;else if(e.key==='End')n=tabs.length-1;else return;e.preventDefault();tab(tabs[n].id,true);};}
const basisLabels={'simulation-reference':'Energieabsorptie / modelreferentie','iso354-apparent':'ISO 354 · schijnbare absorptie','unspecified':'Meetbasis onbekend / gerapporteerd'};
const records=()=>[...builtins,...library.records];
function renderLibrary(){
 const query=$('search').value.toLowerCase().trim(),filter=$('library-filter').value;
 const visible=records().filter(r=>(filter==='all'||r.status===filter)&&[r.name,r.configuration,r.provenance.locator].some(s=>s.toLowerCase().includes(query)));
 if(!visible.some(r=>r.id===selected))selected=visible[0]?.id??null;
 $('library-count').textContent=visible.length+' van '+records().length+' records · '+library.records.length+' eigen';
 $('library-list').replaceChildren(...visible.map(r=>{const b=elt('button',undefined,{type:'button','aria-pressed':String(r.id===selected),class:'library-item'});b.append(elt('strong',r.name),elt('small',r.status==='published-reference'?'Gepubliceerde referentie':'Door jou gecontroleerd'));b.onclick=()=>{selected=r.id;renderLibrary();[...$('library-list').children].find(x=>x.getAttribute('aria-pressed')==='true')?.focus();};return b;}));
 const r=visible.find(x=>x.id===selected);$('record-empty').hidden=!!r;$('record-detail').hidden=!r;$('remove-record').hidden=!r||r.status!=='user-confirmed';
 if(!r){$('record-name').textContent='Geen resultaten';$('record-status').textContent='MATERIAAL';$('record-config').textContent='';return;}
 $('record-name').textContent=r.name;$('record-status').textContent=r.status==='published-reference'?'GEPUBLICEERDE REFERENTIE':'DOOR GEBRUIKER GECONTROLEERD';$('record-config').textContent=r.configuration;
 const max=Math.max(1,...r.bands.map(b=>b.value));const chart=$('abs-chart');chart.replaceChildren(elt('p','Schaal: 0 – '+fmt(max),{class:'abs-axis'}));
 for(const hz of BANDS){const v=r.bands.find(b=>b.hz===hz)?.value;const row=elt('div',undefined,{class:'abs-row'}),track=elt('div',undefined,{class:'track','aria-hidden':'true'}),bar=elt('div',undefined,{class:'fill'});bar.style.width=v===undefined?'0%':(v/max*100)+'%';track.append(bar);row.append(elt('span',hz+' Hz'),track,elt('output',v===undefined?'—':fmt(v,4)));chart.append(row);}
 $('record-warnings').replaceChildren(...warnings(r).map(w=>elt('p',w)));
 const source=r.provenance.reference,dl=$('record-provenance');dl.replaceChildren();
 for(const [label,value] of [['Soort waarde',basisLabels[r.basis]],['Bron',source],['Vindplaats',r.provenance.locator],['Meetbasis / methode',r.provenance.method],['Hergebruik',r.provenance.license],['SHA-256',r.provenance.sha256??'Niet vastgelegd']]){
  const dd=elt('dd');if(label==='Bron'&&/^https?:\/\//i.test(value)){try{const u=new URL(value);if(!['http:','https:'].includes(u.protocol))throw Error();dd.append(elt('a',value,{href:u.href,target:'_blank',rel:'noopener noreferrer'}));}catch{dd.textContent=value;}}else dd.textContent=value;
  dl.append(elt('dt',label),dd);
 }
}
$('search').oninput=renderLibrary;$('library-filter').onchange=renderLibrary;
$('remove-record').onclick=()=>{if(!library.records.some(r=>r.id===selected))return;if(!confirm('Dit eigen record verwijderen?'))return;library=validateLibrary({...library,records:library.records.filter(r=>r.id!==selected)});selected=null;store();renderLibrary();notify('Materiaal verwijderd.');};
$('open-library').onclick=()=>$('library-file').click();
$('library-file').onchange=async e=>{try{const f=e.target.files?.[0];if(!f)return;if(f.size>2e6)throw Error('Bibliotheekbestand is te groot.');const incoming=parseLibrary(await f.text());if(incoming.records.some(r=>builtins.some(b=>b.id===r.id)))throw Error('Record-ID botst met gepubliceerde referentie.');if(!confirm('Je huidige eigen bibliotheek vervangen door '+incoming.records.length+' record(s)?'))return;library=incoming;selected=null;store();renderLibrary();notify('Eigen bibliotheek geopend.');}catch(err){notify('Import niet gelukt: '+err.message);}finally{e.target.value='';}};
$('export-library').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(library,null,2)],{type:'application/json'}));const a=elt('a',undefined,{href:url,download:'acoustic-lab-materials.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);notify('Bibliotheek aangeboden om te downloaden.');};
$('new-record').onclick=()=>{tab('tab-import',true);$('material-name').focus();};
const reviewRows=new Map();
for(const hz of BANDS){
 const tr=elt('tr'),th=elt('th',String(hz),{scope:'row'}),value=elt('input',undefined,{type:'text',inputmode:'decimal',id:'alpha-'+hz,'aria-label':'Absorptie '+hz+' Hz',maxlength:'16',autocomplete:'off'}),evidence=elt('td','—'),check=elt('input',undefined,{type:'checkbox',id:'check-'+hz,'aria-label':hz+' Hz gecontroleerd'}),td=elt('td'),cd=elt('td');
 value.oninput=()=>{check.checked=false;$('confirm-context').checked=false;};td.append(value);cd.append(check);tr.append(th,td,evidence,cd);$('review-rows').append(tr);reviewRows.set(hz,{value,check,evidence});
}
function clearReview(){candidateEvidence=new Map();for(const r of reviewRows.values()){r.value.value='';r.check.checked=false;r.evidence.textContent='—';}$('confirm-context').checked=false;}
function unconfirm(){for(const r of reviewRows.values())r.check.checked=false;$('confirm-context').checked=false;}
function setRaw(text,method,page=null){if(text.length>LIMITS.text)throw Error('Tekst is te groot.');$('raw-text').value=text;clearReview();$('scan-summary').textContent='Zoek opnieuw naar kandidaatwaarden.';$('dimensions').hidden=true;$('material-method').value=method;if(documentState){documentState.textPage=page;documentState.extraction=method;}$('material-locator').value=page?'Pagina '+page:'';}
$('raw-text').oninput=()=>{unconfirm();candidateEvidence=new Map();for(const r of reviewRows.values())r.evidence.textContent='Tekst gewijzigd; zoek opnieuw of controleer handmatig.';$('scan-summary').textContent='Tekst gewijzigd. Zoek opnieuw naar kandidaten.';$('dimensions').hidden=true;if(documentState)documentState.extraction='Door gebruiker bewerkte tekst';};
for(const id of ['material-name','material-config','material-source','material-locator','material-method','material-license','material-basis'])$(id).addEventListener('change',()=>{$('confirm-context').checked=false;});
$('scan-text').onclick=()=>{try{const text=$('raw-text').value,found=extractCandidates(text),dims=extractDimensions(text);if([...reviewRows.values()].some(r=>r.value.value)&&!confirm('Huidige kandidaatwaarden vervangen door de nieuwe herkenning?'))return;clearReview();let conflicts=0;
 for(const c of found){const r=reviewRows.get(c.hz);candidateEvidence.set(c.hz,c.entries);r.evidence.textContent=c.entries.map(e=>'r. '+e.line+': '+e.evidence).join(' | ');if(c.conflict){conflicts++;r.evidence.textContent='CONFLICT · '+r.evidence.textContent;}else r.value.value=String(c.entries[0].value).replace('.',',');}
 $('scan-summary').textContent=found.length+' frequentieband(en) herkend, '+conflicts+' conflict(en), '+dims.length+' maat/maten. Nog niets opgeslagen.';
 $('candidate-note').textContent=found.length?'Controleer de bronregels en alle waarden; conflicten zijn niet ingevuld.':'Geen ondubbelzinnige absorptieregels gevonden. Voer de waarden handmatig in na controle.';
 $('dimensions').hidden=!dims.length;$('dimension-rows').replaceChildren(...dims.map(d=>{const tr=elt('tr');tr.append(elt('td','r. '+d.line+': '+d.evidence),elt('td',fmt(d.metres,6)));return tr;}));
 }catch(e){$('scan-summary').textContent=e.message;}};
$('save-record').onclick=()=>{try{
 const bands=[];for(const [hz,r] of reviewRows){if(!r.value.value.trim())continue;const value=decimal(r.value.value);if(value===null||!r.check.checked)throw Error('Controleer de waarde bij '+hz+' Hz.');const e=candidateEvidence.get(hz);bands.push({hz,value,evidence:e?.length?e.map(x=>'r. '+x.line+': '+x.evidence).join(' | ').slice(0,500):'Handmatige invoer; zie bron/vindplaats'});}
 if(!$('confirm-context').checked)throw Error('Bevestig de herkomst, octaafbanden en montage.');
 const ref=$('material-source').value.trim(),id='user-'+(crypto.randomUUID?.()??(Date.now()+'-'+Math.random().toString(36).slice(2)));
 const record=validateRecord({schemaVersion:1,id,name:$('material-name').value,configuration:$('material-config').value,quantity:'absorption-coefficient',bandType:'octave',basis:$('material-basis').value,status:'user-confirmed',bands,provenance:{reference:ref,locator:$('material-locator').value,method:$('material-method').value,license:$('material-license').value,sha256:documentState&&ref===documentState.name?documentState.sha256:null}});
 library=validateLibrary({...library,records:[...library.records,record]});selected=record.id;store();$('search').value='';$('library-filter').value='all';renderLibrary();clearReview();$('save-status').textContent='Gecontroleerd record bewaard.';tab('tab-materials',true);notify('Materiaal opgeslagen. Niet geactiveerd in een rekenmodel.');
 }catch(e){$('save-status').textContent=e.message;}};
const busyIds=['choose-doc','read-page','render-page','ocr','clear-doc','clear-preview','scan-text','save-record','page','ocr-language','pick-calibration','calibrate'];
function setBusy(on){busy=on;for(const id of busyIds)$(id).disabled=on;$('ocr').disabled=on||!previewReady;}
async function task(fn){if(busy)return;setBusy(true);try{await fn();}catch(e){$('doc-status').textContent='Niet gelukt: '+e.message;}finally{setBusy(false);}}
function clearCalibration(){pickCount=0;canvas.classList.remove('picking');for(const id of ['ax','ay','bx','by'])$(id).value='';$('calibration-result').textContent='';}
function hidePreview(){previewReady=false;previewPage=null;$('preview-tools').hidden=true;canvas.width=1;canvas.height=1;clearCalibration();}
async function clearDocument(){if(pdf){await pdf.destroy().catch(()=>{});pdf=null;}documentState=null;hidePreview();$('page-tools').hidden=true;$('doc-name').textContent='Geen bestand geopend. Je kunt ook tekst plakken.';$('doc-status').textContent='';$('raw-text').value='';$('scan-summary').textContent='';$('dimensions').hidden=true;clearReview();for(const id of ['material-name','material-config','material-source','material-locator','material-method'])$(id).value='';$('material-basis').value='unspecified';$('material-license').value='Niet vastgesteld';$('save-status').textContent='';$('candidate-note').textContent='Je kunt ook waarden handmatig invoeren.';}
function pageNumber(){const n=$('page').valueAsNumber;if(!pdf||!Number.isInteger(n)||n<1||n>pdf.numPages)throw Error('Kies een geldige PDF-pagina.');return n;}
async function readPage(){const n=pageNumber();if(previewPage!==n)hidePreview();const text=await readPDFPage(pdf,n);setRaw(text,'PDF.js tekstextractie',n);$('doc-status').textContent=text?'Tekst van pagina '+n+' uitgelezen. Controleer volgorde en waarden.':'Geen tekstlaag gevonden. Toon de pagina en gebruik klassieke OCR.';}
async function renderPage(){const n=pageNumber();hidePreview();await renderPDFPage(pdf,n,canvas);previewReady=true;previewPage=n;$('preview-tools').hidden=false;clearCalibration();$('doc-status').textContent='Pagina '+n+' weergegeven. OCR is optioneel.';}
$('choose-doc').onclick=()=>$('doc-file').click();
$('doc-file').onchange=e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;if(busy)return;if(($('raw-text').value||[...reviewRows.values()].some(r=>r.value.value))&&!confirm('Huidige documenttekst en kandidaatwaarden vervangen?'))return;task(async()=>{
 if(f.size>LIMITS.fileBytes)throw Error('Bestand is te groot (maximaal 15 MB).');
 const bytes=await f.arrayBuffer(),sha256=crypto.subtle?[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join(''):null;
 await clearDocument();documentState={name:f.name,sha256,textPage:null,extraction:null};$('doc-name').textContent=f.name+' · '+fmt(f.size/1024,0)+' kB';$('material-source').value=f.name;
 if(/\.pdf$/i.test(f.name)||f.type==='application/pdf'){$('doc-status').textContent='PDF lokaal openen…';pdf=await openPDF(bytes);$('page-tools').hidden=false;$('page').max=pdf.numPages;$('page').value=1;$('page-count').textContent='van '+pdf.numPages;await readPage();}
 else if(/\.(png|jpe?g|webp)$/i.test(f.name)){await decodeImage(f,canvas);previewReady=true;$('preview-tools').hidden=false;$('doc-status').textContent='Afbeelding lokaal geopend. Gebruik OCR of ijk een maatlijn.';}
 else if(/\.(txt|csv)$/i.test(f.name)){setRaw(new TextDecoder().decode(bytes),'Lokale tekstimport');$('doc-status').textContent='Tekstbestand geopend.';}
 else throw Error('Bestandstype niet ondersteund.');
 });};
$('read-page').onclick=()=>task(async()=>{if($('raw-text').value&&!confirm('Huidige tekst vervangen door deze PDF-pagina?'))return;await readPage();});$('render-page').onclick=()=>task(renderPage);
$('page').onchange=()=>{if(pdf&&previewPage!==$('page').valueAsNumber)hidePreview();};
$('clear-preview').onclick=()=>{if(!busy){hidePreview();setBusy(false);}};
$('clear-doc').onclick=()=>task(async()=>{if(confirm('Document, tekst en kandidaatwaarden wissen?'))await clearDocument();});
$('ocr').onclick=()=>task(async()=>{if(!previewReady)throw Error('Toon eerst een afbeelding of PDF-pagina.');if($('raw-text').value&&!confirm('De huidige tekst vervangen door OCR-resultaat?'))return;
 $('doc-status').textContent='Klassieke OCR wordt lokaal geladen…';const result=await classicOCR(canvas,$('ocr-language').value,(stage,p)=>{$('doc-status').textContent='OCR · '+stage+(Number.isFinite(p)?' · '+Math.round(p*100)+'%':'');});setRaw(result.text,result.engine,previewPage);
 $('doc-status').textContent='OCR voltooid. Herkenningsscore '+(Number.isFinite(result.confidence)?fmt(result.confidence,1):'onbekend')+'; dit is geen garantie op correcte cijfers. Controleer het origineel.';});
$('pick-calibration').onclick=()=>{pickCount=1;canvas.classList.add('picking');$('calibration-result').textContent='Kies punt A op de afbeelding.';canvas.scrollIntoView({block:'nearest'});};
canvas.addEventListener('click',e=>{if(!pickCount)return;const r=canvas.getBoundingClientRect(),x=Math.round((e.clientX-r.left)*canvas.width/r.width),y=Math.round((e.clientY-r.top)*canvas.height/r.height),prefix=pickCount===1?'a':'b';$(prefix+'x').value=x;$(prefix+'y').value=y;if(pickCount===1){pickCount=2;$('calibration-result').textContent='Kies punt B.';}else{pickCount=0;canvas.classList.remove('picking');$('calibration-result').textContent='Twee punten gekozen. Vul de bekende afstand in.';}});
$('calibrate').onclick=()=>{try{if(!previewReady)throw Error('Open eerst een beeld.');const a={x:$('ax').valueAsNumber,y:$('ay').valueAsNumber},b={x:$('bx').valueAsNumber,y:$('by').valueAsNumber};for(const p of [a,b])if(p.x<0||p.y<0||p.x>canvas.width||p.y>canvas.height)throw Error('Punt ligt buiten het getoonde beeld.');const r=calibration(a,b,$('known-distance').valueAsNumber);$('calibration-result').textContent=fmt(r.pixels,2)+' px = '+fmt(r.metres,4)+' m · '+fmt(r.metresPerPixel,8)+' m/px op dit raster. Niet automatisch toegepast.';}catch(e){$('calibration-result').textContent=e.message;}};
$('pdok-load').onclick=async()=>{const button=$('pdok-load');button.disabled=true;$('pdok-status').textContent='Catalogus ophalen…';try{const response=await fetch(PDOK_CATALOG,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});if(!response.ok)throw Error('HTTP '+response.status);const rows=parseCatalog(await response.json());$('pdok-collections').replaceChildren(...rows.map(r=>{const card=elt('div',undefined,{class:'pdok-card'});card.append(elt('h3',r.title),elt('p',r.description),elt('a','Bekijk collectie en downloads',{href:r.url,target:'_blank',rel:'noopener noreferrer'}));return card;}));$('pdok-status').textContent=rows.length+' collecties opgehaald. Geen geometrie geïmporteerd.';}catch(e){$('pdok-status').textContent='Catalogus niet bereikbaar: '+e.message+'. Gebruik de bronlink.';}finally{button.disabled=false;}};
$('geo-open').onclick=()=>$('geo-file').click();
$('geo-file').onchange=async e=>{try{const f=e.target.files?.[0];if(!f)return;if(f.size>5e6)throw Error('Bestand is te groot.');const data=inspectGeoJSON(await f.text()),[a,b,c,d]=data.bounds,scale=Math.min(550/(c-a),290/(d-b)),project=p=>[(p[0]-(a+c)/2)*scale+300,170-(p[1]-(b+d)/2)*scale];const svg=$('geo-preview');svg.replaceChildren();
 for(const polygon of data.polygons){const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',polygon.map(r=>'M'+r.map(p=>project(p).map(v=>v.toFixed(2)).join(' ')).join(' L')+' Z').join(' '));path.setAttribute('fill','#386c83');path.setAttribute('fill-rule','evenodd');path.setAttribute('stroke','#9de1e7');path.setAttribute('stroke-width','1');svg.append(path);}
 svg.hidden=false;$('geo-status').textContent=f.name+' lokaal gelezen.';$('geo-summary').textContent=data.featureCount+' features · '+data.coordinateCount+' coördinaten · bereik '+data.bounds.map(x=>fmt(x,6)).join(' / ')+' graden. Geen rekenmodel.';}catch(err){$('geo-preview').hidden=true;$('geo-summary').textContent='';$('geo-status').textContent='Import niet gelukt: '+err.message;}finally{e.target.value='';}};
try{const r=await fetch('./data/materials/references.json');if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();builtins=data.records.map(validateRecord);if(builtins.some(b=>b.status!=='published-reference')||new Set(builtins.map(b=>b.id)).size!==builtins.length)throw Error('Ongeldige referentierecords.');if(library.records.some(r=>builtins.some(b=>b.id===r.id))){library={schemaVersion:1,records:library.records.filter(r=>!builtins.some(b=>b.id===r.id))};notify('Botsende lokale record-ID niet geladen.');}}catch(e){notify('Referentiebibliotheek niet geladen: '+e.message);}
renderLibrary();
