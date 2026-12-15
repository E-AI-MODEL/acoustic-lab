import {BANDS,validateRecord} from './materials.mjs';
import {validateLayout} from './layout.mjs';
export const ROOM_MODEL=Object.freeze({id:'statistical-room-decay',version:'1.0.0',factor:0.161});
export const ROOM_KEY='eai.acoustic-lab.room.v1';
export const FACES=Object.freeze(['floor','ceiling','north','south','east','west']);
export const LABELS=Object.freeze({floor:'Vloer',ceiling:'Plafond',north:'Lange wand A',south:'Lange wand B',east:'Korte wand A',west:'Korte wand B'});
const EPS=1e-10;
function num(v,lo,hi,label){if(!Number.isFinite(v)||v<lo||v>hi)throw Error(label+' moet tussen '+lo+' en '+hi+' liggen.');return v;}
export function roomGeometry(d){
 const length=num(d?.length,1,40,'Lengte'),width=num(d?.width,1,40,'Breedte'),height=num(d?.height,1,15,'Hoogte');
 const areas={floor:length*width,ceiling:length*width,north:length*height,south:length*height,east:width*height,west:width*height};
 return {dimensions:{length,width,height},volume:length*width*height,surfaceArea:Object.values(areas).reduce((a,b)=>a+b,0),areas};
}
export function eligible(record){try{return validateRecord(record).basis!=='unspecified';}catch{return false;}}
function validMaterials(records){
 if(!Array.isArray(records)||!records.length||records.length>12)throw Error('Gebruik 1 tot 12 materiaalrecords per scenario.');
 const clean=records.map(validateRecord);
 if(clean.some(r=>r.basis==='unspecified')||new Set(clean.map(r=>r.id)).size!==clean.length)throw Error('Onbekende meetbasis of dubbele materiaal-ID.');
 return clean;
}
export function validateScene(scene){
 const geometry=roomGeometry(scene?.dimensions),materials=validMaterials(scene?.materials),ids=new Set(materials.map(r=>r.id));
 if(!scene.surfaces||Object.keys(scene.surfaces).length!==FACES.length||!FACES.every(f=>Object.hasOwn(scene.surfaces,f)))throw Error('Een rechthoekige ruimte heeft precies zes vlakken.');
 const surfaces={};
 for(const face of FACES){
  const r=scene.surfaces[face];if(!ids.has(r?.baseId))throw Error('Materiaal ontbreekt voor '+LABELS[face]+'.');
  let treatment=null;if(r.treatment!==null){if(!ids.has(r.treatment?.materialId))throw Error('Behandelingsmateriaal ontbreekt.');treatment={materialId:r.treatment.materialId,coverage:num(r.treatment.coverage,0,100,'Bedekking')};}
  surfaces[face]={baseId:r.baseId,treatment};
 }
 const used=new Set(FACES.flatMap(f=>[surfaces[f].baseId,...(surfaces[f].treatment?[surfaces[f].treatment.materialId]:[])]));
 return {dimensions:geometry.dimensions,materials:materials.filter(r=>used.has(r.id)),surfaces,layout:validateLayout(scene.layout,geometry.dimensions)};
}
export function defaultScene(references,treated=false){
 const base=references.find(r=>r.id==='pra-hard_surface');if(!base)throw Error('Gepubliceerde startreferentie ontbreekt.');
 const carpet=references.find(r=>r.id==='pra-carpet_thin');
 if(treated&&!carpet)throw Error('Tapijtreferentie ontbreekt.');
 const surfaces=Object.fromEntries(FACES.map(f=>[f,{baseId:base.id,treatment:treated&&f==='floor'?{materialId:carpet.id,coverage:100}:null}]));
 return validateScene({dimensions:{length:8,width:6,height:3},materials:treated?[base,carpet]:[base],surfaces});
}
export function makeProject(scene){return {schemaVersion:1,modelId:ROOM_MODEL.id,modelVersion:ROOM_MODEL.version,scene:validateScene(scene),baseline:null};}
export function validateProject(p){
 if(p?.schemaVersion!==1||p.modelId!==ROOM_MODEL.id||p.modelVersion!==ROOM_MODEL.version)throw Error('Dit is geen ondersteund nagalmproject.');
 return {...makeProject(p.scene),baseline:p.baseline===null?null:validateScene(p.baseline)};
}
export function parseProject(text){if(typeof text!=='string'||text.length>1000000)throw Error('Projectbestand te groot.');return validateProject(JSON.parse(text));}
export function setSurface(scene,face,baseRecord,treatmentRecord,coverage){
 if(!FACES.includes(face))throw Error('Ongeldig vlak.');
 const s=validateScene(scene),base=validateRecord(baseRecord);
 const percentage=num(coverage,0,100,'Bedekking');
 const treatment=treatmentRecord?validateRecord(treatmentRecord):null;
 if(percentage>0&&!treatment)throw Error('Kies het behandelingsmateriaal.');
 const pool=new Map(s.materials.map(r=>[r.id,r]));
 // Material IDs in a scene are immutable snapshots. No silent replacement.
 for(const r of [base,treatment].filter(Boolean)){if(!eligible(r))throw Error('Materiaal met onbekende meetbasis is niet inzetbaar.');if(pool.has(r.id)&&JSON.stringify(pool.get(r.id))!==JSON.stringify(r))throw Error('Dit materiaal-ID heeft andere gegevens in het project. Kies de projectsnapshot.');pool.set(r.id,r);}
 const surfaces={...s.surfaces,[face]:{baseId:base.id,treatment:treatment&&percentage>0?{materialId:treatment.id,coverage:percentage}:null}};
 const ids=new Set(FACES.flatMap(f=>[surfaces[f].baseId,...(surfaces[f].treatment?[surfaces[f].treatment.materialId]:[])]));
 return validateScene({...s,surfaces,materials:[...pool.values()].filter(r=>ids.has(r.id))});
}
function calculateBand(s,g,hz){
 const pieces=[],missing=[];
 for(const face of FACES){
  const surface=s.surfaces[face],area=g.areas[face],coverage=(surface.treatment?.coverage??0)/100;
  for(const [id,fraction,part] of [[surface.baseId,1-coverage,'basis'],[surface.treatment?.materialId,coverage,'behandeling']]){
   if(fraction<=0)continue;
   const record=s.materials.find(r=>r.id===id),alpha=record.bands.find(b=>b.hz===hz)?.value,partArea=area*fraction;
   if(alpha===undefined)missing.push({face,part,materialId:id});
   pieces.push({face,part,materialId:id,area:partArea,alpha:alpha??null,basis:record.basis,absorptionArea:alpha===undefined?null:alpha*partArea});
  }
 }
 if(missing.length)return {hz,pieces,missing,absorptionArea:null,meanAlpha:null,sabine:null,eyring:null,reason:'missing-band',eyringReason:'missing-band',warnings:['Ontbrekende materiaalwaarden; geen schatting.']};
 const absorptionArea=pieces.reduce((sum,p)=>sum+p.absorptionArea,0),meanAlpha=absorptionArea/g.surfaceArea;
 const apparent=pieces.some(p=>p.basis==='iso354-apparent'),energy=pieces.some(p=>p.basis==='simulation-reference');
 const warnings=[];
 if(apparent)warnings.push('Gerapporteerde ISO 354-absorptie gebruikt als equivalente absorptie voor Sabine; geen omzetting naar Eyring.');
 if(apparent&&energy)warnings.push('Verschillende absorptiebases gecombineerd; slechts een verkennende Sabine-schatting.');
 if(pieces.some(p=>p.alpha>1))warnings.push('Schijnbare absorptie boven 1 behouden; geen energiecoëfficiënt.');
 if(pieces.some(p=>p.alpha>.2))warnings.push('Hogere absorptie: de eenvoudige statistische aannames verdienen extra controle.');
 if(Math.max(...pieces.map(p=>p.alpha))-Math.min(...pieces.map(p=>p.alpha))>.2)warnings.push('Sterk verschillende absorptiewaarden; een diffuus veld is niet aangetoond.');
 if(hz>=2000)warnings.push('Luchtabsorptie ontbreekt; dit kan de schatting bij deze frequentie beïnvloeden.');
 if(hz<=250)warnings.push('Lage frequentie: ruimtemodi kunnen de diffuse-veldbenadering beperken.');
 const numerator=ROOM_MODEL.factor*g.volume;
 const sabine=absorptionArea>0&&Number.isFinite(numerator/absorptionArea)?numerator/absorptionArea:null;
 const eyringReason=apparent?'apparent-absorption':meanAlpha<=0?'zero-absorption':meanAlpha>=1-EPS?'perfect-absorption-limit':null;
 const denominator=eyringReason?null:-g.surfaceArea*Math.log1p(-meanAlpha);
 const eyring=denominator>0&&Number.isFinite(numerator/denominator)?numerator/denominator:null;
 return {hz,pieces,missing,absorptionArea,meanAlpha,sabine,eyring,reason:sabine===null?'zero-or-unbounded-absorption':null,eyringReason:eyring===null?(eyringReason??'numeric-limit'):null,warnings};
}
export function evaluateScene(scene){const s=validateScene(scene),geometry=roomGeometry(s.dimensions);return {geometry,bands:BANDS.map(hz=>calculateBand(s,geometry,hz))};}
export function capture(project){const p=validateProject(project);return {...p,baseline:validateScene(p.scene)};}
export function compare(project){
 const p=validateProject(project),current=evaluateScene(p.scene),baseline=p.baseline?evaluateScene(p.baseline):null;
 return {current,baseline,bands:current.bands.map((r,i)=>{const b=baseline?.bands[i];return {...r,baselineSabine:b?.sabine??null,baselineEyring:b?.eyring??null,deltaSabine:r.sabine!==null&&b?.sabine!=null?r.sabine-b.sabine:null,deltaEyring:r.eyring!==null&&b?.eyring!=null?r.eyring-b.eyring:null};})};
}
