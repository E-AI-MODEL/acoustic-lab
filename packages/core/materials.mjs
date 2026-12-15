// Pure functions. No solver coupling or automatic activation of imported values.
export const BANDS=Object.freeze([63,125,250,500,1000,2000,4000,8000]);
export const BASIS=Object.freeze(['simulation-reference','iso354-apparent','unspecified']);
export const LIBRARY_KEY='eai.acoustic-lab.materials.v1';
export const LIMITS=Object.freeze({records:100,text:100000,fileBytes:15*1024*1024});
function boundedText(value,max,label,required=true){
 if(typeof value!=='string'||value.length>max||required&&!value.trim())throw Error('Ongeldig veld: '+label);
 return value.trim();
}
export function decimal(value){
 if(typeof value==='number')return Number.isFinite(value)?value:null;
 if(typeof value!=='string'||!/^\d+(?:[.,]\d+)?$/.test(value.trim()))return null;
 const n=Number(value.trim().replace(',','.'));return Number.isFinite(n)?n:null;
}
export function validateRecord(p){
 if(!p||p.schemaVersion!==1||p.quantity!=='absorption-coefficient'||p.bandType!=='octave'||!BASIS.includes(p.basis))throw Error('Niet-ondersteund materiaalrecord.');
 const id=boundedText(p.id,100,'ID');if(!/^[a-zA-Z0-9_-]+$/.test(id))throw Error('Ongeldig ID.');
 if(!Array.isArray(p.bands)||p.bands.length<1||p.bands.length>BANDS.length)throw Error('Voeg minimaal één en maximaal acht octaafwaarden toe.');
 const seen=new Set(),bands=p.bands.map(b=>{
   if(!BANDS.includes(b?.hz)||seen.has(b.hz)||typeof b.value!=='number'||!Number.isFinite(b.value)||b.value<0)throw Error('Ongeldige of dubbele frequentie/absorptie.');
   if(p.basis==='simulation-reference'&&b.value>1)throw Error('Een energieabsorptiecoëfficiënt voor een model mag niet boven 1 liggen.');
   seen.add(b.hz);return {hz:b.hz,value:b.value,evidence:boundedText(b.evidence??'',500,'bronregel',false)};
 }).sort((a,b)=>a.hz-b.hz);
 if(!['published-reference','user-confirmed'].includes(p.status))throw Error('Gegevens zijn nog niet bevestigd.');
 return {schemaVersion:1,id,name:boundedText(p.name,150,'materiaal'),configuration:boundedText(p.configuration,500,'montage/configuratie'),quantity:'absorption-coefficient',bandType:'octave',basis:p.basis,status:p.status,bands,provenance:{reference:boundedText(p.provenance?.reference,500,'bron'),locator:boundedText(p.provenance?.locator,200,'pagina/tabel/regel'),method:boundedText(p.provenance?.method,200,'meet-/extractiemethode'),license:boundedText(p.provenance?.license??'Niet vastgesteld',200,'licentie'),sha256:typeof p.provenance?.sha256==='string'&&/^[a-f0-9]{64}$/.test(p.provenance.sha256)?p.provenance.sha256:null}};
}
export function warnings(p){const r=validateRecord(p),out=[];if(r.bands.some(b=>b.value>1))out.push('Waarde boven 1 bewaard zoals opgegeven. Bij ISO 354 kan schijnbare absorptie > 1 voorkomen; niet als energiecoëfficiënt gebruiken.');if(r.basis==='unspecified')out.push('Meetbasis onbekend; niet als energiecoëfficiënt gebruiken.');if(r.bands.length<BANDS.length)out.push('Ontbrekende banden blijven leeg; geen interpolatie.');return out;}
export function validateLibrary(p){if(p?.schemaVersion!==1||!Array.isArray(p.records)||p.records.length>LIMITS.records)throw Error('Ongeldige materiaalbibliotheek.');
 const records=p.records.map(validateRecord);if(records.some(r=>r.status!=='user-confirmed')||new Set(records.map(r=>r.id)).size!==records.length)throw Error('Alleen unieke, door gebruiker bevestigde records kunnen worden geïmporteerd.');return {schemaVersion:1,records};}
export function parseLibrary(text){if(typeof text!=='string'||text.length>2e6)throw Error('Bibliotheekbestand is te groot.');return validateLibrary(JSON.parse(text));}
// Narrow grammar, deliberately rejects ambiguous numbers, units and tables.
// Explicitly labelled rows or a strict two-column table with a recognised header.
const header=/^\s*(?:frequentie|frequency|f)(?:\s*\(\s*hz\s*\)|\s+hz)?[\s;\t|]+(?:absorptie(?:co[eë]ffici[eë]nt)?|absorption(?:\s+coefficient)?|alpha|α(?:s|p)?)(?:\s*\(-\))?\s*$/i;
const explicit=/^\s*(\d{2,4})\s*(?:hz)?\s*[:;|\t ]+\s*(?:alpha|α(?:s|p)?|absorptie|absorption)\s*[:=]?\s*(\d+(?:[.,]\d+)?)\s*$/i;
const tableRow=/^\s*(\d{2,4})\s*(?:hz)?[\s;\t|]+(\d+(?:[.,]\d+)?)\s*$/i;
export function extractCandidates(text){
 if(typeof text!=='string'||text.length>LIMITS.text)throw Error('Tekst is te groot.');
 const rows=[],lines=text.replace(/\r\n?/g,'\n').split('\n');let inTable=false;
 for(let i=0;i<lines.length;i++){
   const line=lines[i];if(header.test(line)){inTable=true;continue;}
   const m=explicit.exec(line)||(inTable?tableRow.exec(line):null);
   if(!m){if(line.trim())inTable=false;continue;}
   const hz=Number(m[1]),value=decimal(m[2]);
   if(BANDS.includes(hz)&&value!==null)rows.push({hz,value,line:i+1,evidence:line.trim().slice(0,500)});
 }
 const grouped=new Map();for(const r of rows){const a=grouped.get(r.hz)??[];a.push(r);grouped.set(r.hz,a);}
 return [...grouped].sort((a,b)=>a[0]-b[0]).map(([hz,entries])=>({hz,entries,conflict:new Set(entries.map(e=>e.value)).size>1}));
}
// Explicit length recognition only; never infers geometry or units from numbers alone.
export function extractDimensions(text){
 if(typeof text!=='string'||text.length>LIMITS.text)throw Error('Tekst is te groot.');
 const out=[];for(const [i,line] of text.replace(/\r\n?/g,'\n').split('\n').entries()){
   const m=/^\s*(?:lengte|length|breedte|width|hoogte|height|afstand|distance)\s*[:=]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)\s*$/i.exec(line);
   if(m){const n=decimal(m[1]),u=m[2].toLowerCase();if(n>0)out.push({line:i+1,value:n,unit:u,metres:n*({mm:.001,cm:.01,m:1}[u]),evidence:line.trim()});}
 }
 return out;
}
export function calibration(a,b,metres){
 if(![a?.x,a?.y,b?.x,b?.y,metres].every(Number.isFinite)||metres<=0)throw Error('Geef twee punten en een positieve afstand.');
 const pixels=Math.hypot(a.x-b.x,a.y-b.y);if(pixels<1)throw Error('Kies twee verschillende beeldpunten.');
 return {pixels,metres,metresPerPixel:metres/pixels};
}
