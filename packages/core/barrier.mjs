import { pointLevel } from './physics.mjs';

// Empirical single-edge Maekawa-Tatge approximation, shadow side only.
// Sources and explicit application guard: docs/solver-audit.md.
export const BARRIER_MODEL=Object.freeze({
  id:'maekawa-tatge-single-edge', version:'1.0.0', speedMps:343,
  source:'https://www.mdpi.com/2079-3197/9/12/129',
  geometrySource:'https://www.fhwa.dot.gov/ENVIRonment/noise/noise_barriers/design_construction/design/design03.cfm',
  maxFresnel:10
});
export const FREQUENCIES=Object.freeze([63,125,250,500,1000,2000,4000,8000]);
export function defaultBarrierScene(){return {sourceDistanceM:5,receiverDistanceM:10,sourceHeightM:1.5,receiverHeightM:1.5,barrierHeightM:3,frequencyHz:500,referenceDb:80};}
const ranges={sourceDistanceM:[1,30],receiverDistanceM:[1,30],sourceHeightM:[0,5],receiverHeightM:[0,5],barrierHeightM:[0,8],frequencyHz:[63,8000],referenceDb:[0,120]};
export function validateBarrierScene(s){
  const out={};
  for(const [key,[min,max]] of Object.entries(ranges)){
    const value=s?.[key];
    if(!Number.isFinite(value)||value<min||value>max)throw new Error('Ongeldige invoer: '+key);
    out[key]=value;
  }
  return out;
}
export function barrierGeometry(s){
  const p=validateBarrierScene(s);
  const x=p.sourceDistanceM, y=p.receiverDistanceM;
  const losHeight=p.sourceHeightM+(p.receiverHeightM-p.sourceHeightM)*x/(x+y);
  const directM=Math.hypot(x+y,p.receiverHeightM-p.sourceHeightM);
  const sourceToEdgeM=Math.hypot(x,p.barrierHeightM-p.sourceHeightM);
  const edgeToReceiverM=Math.hypot(y,p.barrierHeightM-p.receiverHeightM);
  const diffractedM=sourceToEdgeM+edgeToReceiverM;
  return {directM,diffractedM,pathDifferenceM:Math.max(0,diffractedM-directM),losHeightM:losHeight,clearanceM:p.barrierHeightM-losHeight,blocked:p.barrierHeightM>losHeight+1e-9};
}
export function maekawaTatge(fresnel){
  if(!Number.isFinite(fresnel)||fresnel<0||fresnel>BARRIER_MODEL.maxFresnel)return null;
  return 10*Math.log10(3+20*fresnel);
}
export function evaluateBarrier(input){
  const s=validateBarrierScene(input),g=barrierGeometry(s);
  const wavelengthM=BARRIER_MODEL.speedMps/s.frequencyHz;
  const fresnel=2*g.pathDifferenceM/wavelengthM;
  const reference=pointLevel(s.referenceDb,g.directM);
  // No result outside the strictly blocked line-of-sight domain.
  const reason=!g.blocked?'clear-line-of-sight':fresnel>BARRIER_MODEL.maxFresnel?'demo-domain-limit':null;
  const attenuationDb=reason?null:maekawaTatge(fresnel);
  return {...g,wavelengthM,fresnel:g.blocked?fresnel:null,withoutBarrierDb:reference?.levelDb??null,
    attenuationDb,withBarrierDb:attenuationDb===null||!reference?null:reference.levelDb-attenuationDb,
    reason,modelId:BARRIER_MODEL.id,modelVersion:BARRIER_MODEL.version};
}
export function defaultBarrierProject(){return {schemaVersion:1,modelId:BARRIER_MODEL.id,modelVersion:BARRIER_MODEL.version,scene:defaultBarrierScene()};}
export function parseBarrierProject(text){
  if(typeof text!=='string'||text.length>100000)throw new Error('Bestand te groot.');
  const p=JSON.parse(text);
  if(p?.schemaVersion!==1||p.modelId!==BARRIER_MODEL.id||p.modelVersion!==BARRIER_MODEL.version)throw new Error('Dit is geen ondersteund afschermingsproject.');
  return {...defaultBarrierProject(),scene:validateBarrierScene(p.scene)};
}
