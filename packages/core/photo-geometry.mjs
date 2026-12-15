import {validateLayout,validateObject,TYPES,nextId} from './layout.mjs';
import {roomGeometry} from './room.mjs';
const eps=1e-9;
const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const cross=(a,b,c)=>(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);
function solve(a,b){
 const n=b.length,m=a.map((r,i)=>[...r,b[i]]);
 for(let j=0;j<n;j++){
  let k=j;for(let i=j+1;i<n;i++)if(Math.abs(m[i][j])>Math.abs(m[k][j]))k=i;
  if(Math.abs(m[k][j])<eps)throw Error('De fotohoeken geven geen stabiele perspectiefcorrectie.');
  [m[j],m[k]]=[m[k],m[j]];const q=m[j][j];for(let c=j;c<=n;c++)m[j][c]/=q;
  for(let i=0;i<n;i++)if(i!==j){const f=m[i][j];for(let c=j;c<=n;c++)m[i][c]-=f*m[j][c];}
 }
 return m.map(r=>r[n]);
}
export function projectPoint(h,p){
 if(!finite(p)||!Array.isArray(h)||h.length!==9||!h.every(Number.isFinite))throw Error('Ongeldig projectiepunt.');
 const d=h[6]*p.x+h[7]*p.y+h[8];
 if(Math.abs(d)<1e-6)throw Error('Punt ligt te dicht bij de perspectiefhorizon.');
 const x=(h[0]*p.x+h[1]*p.y+h[2])/d,y=(h[3]*p.x+h[4]*p.y+h[5])/d;
 if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('Projectie niet mogelijk.');
 return {x,y};
}
export function calibrateFloor(points,reference,dimensions){
 const dim=roomGeometry(dimensions).dimensions;
 if(!Array.isArray(points)||points.length!==4||!points.every(p=>finite(p)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1))throw Error('Selecteer vier vloerpunten in de juiste volgorde.');
 const turns=points.map((p,i)=>cross(p,points[(i+1)%4],points[(i+2)%4]));
 if(turns.some(v=>Math.abs(v)<.0002)||!(turns.every(v=>v>0)||turns.every(v=>v<0)))throw Error('De vier punten moeten een niet-kruisende, zichtbare vierhoek vormen.');
 const {x,y,length,width}=reference??{};
 if(![x,y,length,width].every(Number.isFinite)||x<0||y<0||length<.2||width<.2||x+length>dim.length+eps||y+width>dim.width+eps)throw Error('Het gemeten referentievlak moet binnen de ruimte liggen en minimaal 20 cm per zijde zijn.');
 const target=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}],a=[],b=[];
 for(let i=0;i<4;i++){const {x:u,y:v}=points[i],{x:X,y:Y}=target[i];a.push([u,v,1,0,0,0,-u*X,-v*X],[0,0,0,u,v,1,-u*Y,-v*Y]);b.push(X,Y);}
 const h=[...solve(a,b),1];
 const denominators=points.map(p=>h[6]*p.x+h[7]*p.y+1);
 if(denominators.some(d=>Math.abs(d)<1e-5)||!(denominators.every(d=>d>0)||denominators.every(d=>d<0)))throw Error('Onstabiele projectie; kies duidelijk gespreide vloerpunten.');
 return {h,reference:{x,y,length,width}};
}
export function floorPoint(calibration,p){
 if(!calibration||!finite(p)||p.x<0||p.x>1||p.y<0||p.y>1)throw Error('Kies een zichtbaar punt op de vloer.');
 const q=projectPoint(calibration.h,p),r=calibration.reference;
 const d=calibration.h[6]*p.x+calibration.h[7]*p.y+calibration.h[8];
 // Reject mapping to the opposite side of the horizon by checking the signed denominator
 // against that at the center of the image reference via inverse-free reference sign storage.
 if(calibration.sign!==undefined&&Math.sign(d)!==calibration.sign)throw Error('Punt ligt buiten de bruikbare perspectiefhelft.');
 return {x:r.x+q.x*r.length,y:r.y+q.y*r.width};
}
export function calibrationWithSign(points,reference,dimensions){
 const c=calibrateFloor(points,reference,dimensions);
 return {...c,sign:Math.sign(c.h[6]*points[0].x+c.h[7]*points[0].y+1)};
}
export function objectFromFootprint({calibration,points,type,height,dimensions,layout=[]}){
 const dim=roomGeometry(dimensions).dimensions;
 if(!Object.hasOwn(TYPES,type)||TYPES[type].point)throw Error('Kies een rechthoekig meubel of scherm.');
 if(!Array.isArray(points)||points.length!==3)throw Error('Selecteer drie opeenvolgende hoeken van de voetafdruk.');
 if(!Number.isFinite(height)||height<.05||height>dim.height)throw Error('Vul de gemeten objecthoogte in.');
 const [a,b,c]=points.map(p=>floorPoint(calibration,p));
 const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-b.x,ey=c.y-b.y,w=Math.hypot(dx,dy),depth=Math.hypot(ex,ey);
 if(w<.05||depth<.05)throw Error('De voetafdruk is te klein.');
 const dot=(dx*ex+dy*ey)/(w*depth),angle=Math.acos(Math.max(-1,Math.min(1,dot)))*180/Math.PI;
 if(Math.abs(angle-90)>10)throw Error('De hoeken wijken meer dan 10 graden af van een rechthoek. Kies opnieuw.');
 const sign=Math.sign(dx*ey-dy*ex),d=sign*(-dy/w)*ex+sign*(dx/w)*ey;
 const center={x:(a.x+b.x)/2-sign*dy/w*d/2,y:(a.y+b.y)/2+sign*dx/w*d/2};
 const object=validateObject({id:nextId(layout),type,x:center.x,y:center.y,z:0,w,d,h:height,rotation:Math.atan2(dy,dx)*180/Math.PI},dim);
 return {object,angle,adjustmentMeters:Math.abs(dot)*depth};
}
export function checkDistance(calibration,points,known){
 if(!Number.isFinite(known)||known<=0||!Array.isArray(points)||points.length!==2)throw Error('Selecteer twee vloerpunten en geef hun onafhankelijk gemeten afstand.');
 const [a,b]=points.map(p=>floorPoint(calibration,p)),estimated=Math.hypot(a.x-b.x,a.y-b.y);
 return {known,estimated,errorMeters:estimated-known,relativeError:(estimated-known)/known};
}
export function validatePhotoLayout(dimensions,layout){
 const dim=roomGeometry(dimensions).dimensions;
 return {dimensions:dim,layout:validateLayout(layout,dim)};
}
