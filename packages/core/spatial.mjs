import {pointLevel} from './physics.mjs';
import {BARRIER_MODEL,FREQUENCIES,maekawaTatge} from './barrier.mjs';
export const MODEL=Object.freeze({id:'spatial-incoherent-point-sources-single-edge',version:'1.0.0',width:30,depth:20,height:8,limit:8,material:'ideal-opaque-screen'});
export const KEY='eai.acoustic-lab.spatial.v1';
const EPS=1e-9;
function number(v,min,max,label){if(!Number.isFinite(v)||v<min||v>max)throw Error(label+' moet tussen '+min+' en '+max+' liggen.');return v;}
function pos(p){return {x:number(p?.x,0,30,'X'),y:number(p?.y,0,20,'Y'),z:number(p?.z,0,8,'Z')};}
function list(a,source){if(!Array.isArray(a)||a.length<1||a.length>MODEL.limit)throw Error('Gebruik 1 tot 8 '+(source?'bronnen':'meetpunten')+'.');
 const out=a.map(p=>{if(typeof p?.id!=='string'||!(source?/^S[1-9][0-9]{0,5}$/:/^M[1-9][0-9]{0,5}$/).test(p.id))throw Error('Ongeldig punt-ID.');return {...pos(p),id:p.id,...(source?{referenceDb:number(p.referenceDb,0,120,'Referentieniveau')}:{})};});
 if(new Set(out.map(p=>p.id)).size!==out.length)throw Error('Dubbel punt-ID.');return out;}
export function defaultScene(screen=false){return {frequencyHz:500,sources:[{id:'S1',x:5,y:7,z:1.5,referenceDb:80},{id:'S2',x:7,y:13,z:1.5,referenceDb:75}],receivers:[{id:'M1',x:20,y:7,z:1.5},{id:'M2',x:23,y:13,z:1.5}],screen:screen?{x:12,heightM:3,materialId:MODEL.material}:null};}
export function validateScene(s){
 if(!FREQUENCIES.includes(s?.frequencyHz))throw Error('Frequentie niet ondersteund.');
 if(s.objects!==undefined||s.walls!==undefined||s.screens!==undefined)throw Error('Extra objecten zijn nog niet ondersteund.');
 const screen=s.screen===null?null:{x:number(s.screen?.x,1,29,'Schermpositie'),heightM:number(s.screen?.heightM,.1,8,'Schermhoogte'),materialId:s.screen?.materialId};
 if(screen&&screen.materialId!==MODEL.material)throw Error('Alleen een ideaal ondoorlatend scherm wordt ondersteund.');
 return {frequencyHz:s.frequencyHz,sources:list(s.sources,true),receivers:list(s.receivers,false),screen};
}
export function defaultProject(screen=false){return {schemaVersion:1,modelId:MODEL.id,modelVersion:MODEL.version,scene:defaultScene(screen),baseline:null};}
export function validateProject(p){if(p?.schemaVersion!==1||p.modelId!==MODEL.id||p.modelVersion!==MODEL.version)throw Error('Dit is geen ondersteund Spatial Lab-project.');return {...defaultProject(),scene:validateScene(p.scene),baseline:p.baseline===null?null:validateScene(p.baseline)};}
export function parseProject(text){if(typeof text!=='string'||text.length>100000)throw Error('Projectbestand is te groot.');return validateProject(JSON.parse(text));}
export function distance3(a,b){const p=pos(a),q=pos(b);return Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z);}
export function sumDb(levels){if(!Array.isArray(levels)||!levels.length||!levels.every(Number.isFinite))return null;const m=Math.max(...levels);return m+10*Math.log10(levels.reduce((sum,v)=>sum+10**((v-m)/10),0));}
// Infinite top edge along y. Unfold the two perpendicular offsets to find the shortest path.
export function edgeGeometry(s,r,b){const a=Math.hypot(s.x-b.x,s.z-b.heightM),c=Math.hypot(r.x-b.x,r.z-b.heightM);const edge={x:b.x,y:s.y+(r.y-s.y)*a/(a+c),z:b.heightM};const directM=distance3(s,r),diffractedM=Math.hypot(a+c,r.y-s.y);return {edge,directM,diffractedM,pathDifferenceM:Math.max(0,diffractedM-directM)};}
function path(s,r,scene){const distanceM=distance3(s,r),direct=pointLevel(s.referenceDb,distanceM);
 const base={sourceId:s.id,distanceM,withoutDb:direct?.levelDb??null,levelDb:null,edge:null,reason:null,kind:'direct'};
 if(!direct)return {...base,reason:'near-source'};
 if(!scene.screen)return {...base,levelDb:direct.levelDb};
 const b=scene.screen,u=s.x-b.x,v=r.x-b.x;
 if(Math.abs(u)<EPS||Math.abs(v)<EPS)return {...base,reason:'on-screen-plane'};
 if(u*v>0)return {...base,levelDb:direct.levelDb,kind:'same-side-direct-only'};
 const crossing=s.z+(r.z-s.z)*(b.x-s.x)/(r.x-s.x);
 if(b.heightM<=crossing+EPS)return {...base,reason:'clear-line-of-sight'};
 const g=edgeGeometry(s,r,b),fresnel=2*g.pathDifferenceM*scene.frequencyHz/BARRIER_MODEL.speedMps,attenuationDb=maekawaTatge(fresnel);
 if(attenuationDb===null)return {...base,...g,fresnel,reason:'demo-domain-limit'};
 return {...base,...g,fresnel,attenuationDb,levelDb:direct.levelDb-attenuationDb,kind:'top-edge'};
}
function at(scene,r){const paths=scene.sources.map(s=>path(s,r,scene)),withoutDb=sumDb(paths.map(p=>p.withoutDb)),levelDb=sumDb(paths.map(p=>p.levelDb));return {receiverId:r.id,paths,withoutDb,levelDb,deltaDb:levelDb===null||withoutDb===null?null:levelDb-withoutDb};}
export function evaluateAt(scene,r){return at(validateScene(scene),{...pos(r),id:r.id??'map'});}
export function evaluateScene(scene){const s=validateScene(scene);return s.receivers.map(r=>at(s,r));}
export function evaluateGrid(scene,z){const s=validateScene(scene);number(z,0,8,'Kaarthoogte');const cells=[];for(let y=0;y<20;y++)for(let x=0;x<30;x++){const r={x:x+.5,y:y+.5,z,id:'map'};cells.push({...r,levelDb:at(s,r).levelDb});}return cells;}
export function capture(project){const p=validateProject(project);return {...p,baseline:validateScene(p.scene)};}
export function compare(project){const p=validateProject(project),old=p.baseline?evaluateScene(p.baseline):[];return evaluateScene(p.scene).map(r=>{const b=old.find(x=>x.receiverId===r.receiverId),oldPoint=p.baseline?.receivers.find(x=>x.id===r.receiverId),newPoint=p.scene.receivers.find(x=>x.id===r.receiverId);const frequencyChanged=!!p.baseline&&p.baseline.frequencyHz!==p.scene.frequencyHz;return {...r,baselineDb:b?.levelDb??null,baselineDeltaDb:b?.levelDb!=null&&r.levelDb!==null&&!frequencyChanged?r.levelDb-b.levelDb:null,frequencyChanged,positionChanged:!!oldPoint&&distance3(oldPoint,newPoint)>EPS};});}
export function nextId(project,source){const p=validateProject(project),key=source?'sources':'receivers',prefix=source?'S':'M';const used=new Set([...p.scene[key],...(p.baseline?.[key]??[])].map(x=>x.id));for(let i=1;i<=999999;i++)if(!used.has(prefix+i))return prefix+i;throw Error('Geen vrij ID.');}
