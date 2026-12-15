// Classical Harris detector. Candidates are image features, NOT recognized walls or furniture.
export function detectCorners(rgba,width,height,{limit=100,minDistance=12}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<12||height<12||width*height>1100000||rgba.length!==width*height*4)throw Error('Afbeelding buiten de detectielimiet.');
 if(!Number.isInteger(limit)||limit<1||limit>200||!Number.isFinite(minDistance)||minDistance<4)throw Error('Ongeldige detectorinstelling.');
 const n=width*height,g=new Float32Array(n),xx=new Float32Array(n),yy=new Float32Array(n),xy=new Float32Array(n),r=new Float32Array(n);
 for(let i=0;i<n;i++)g[i]=.299*rgba[4*i]+.587*rgba[4*i+1]+.114*rgba[4*i+2];
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){const i=y*width+x;
  const dx=g[i-width+1]+2*g[i+1]+g[i+width+1]-g[i-width-1]-2*g[i-1]-g[i+width-1];
  const dy=g[i+width-1]+2*g[i+width]+g[i+width+1]-g[i-width-1]-2*g[i-width]-g[i-width+1];
  xx[i]=dx*dx;yy[i]=dy*dy;xy[i]=dx*dy;
 }
 let max=0;
 for(let y=3;y<height-3;y++)for(let x=3;x<width-3;x++){const i=y*width+x;let a=0,b=0,c=0;
  for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){const j=i+v*width+u;a+=xx[j];b+=yy[j];c+=xy[j];}
  const score=a*b-c*c-.04*(a+b)**2;r[i]=score;max=Math.max(max,score);
 }
 if(max<=0)return [];
 const candidates=[];
 for(let y=4;y<height-4;y++)for(let x=4;x<width-4;x++){const i=y*width+x,score=r[i];if(score<max*.012||score<=0)continue;let peak=true;
  for(let v=-1;v<=1&&peak;v++)for(let u=-1;u<=1;u++)if((v||u)&&(r[i+v*width+u]>score||(r[i+v*width+u]===score&&(v<0||v===0&&u<0)))){peak=false;break;}
  if(peak)candidates.push({x,y,score});
 }
 candidates.sort((a,b)=>b.score-a.score);const selected=[];
 for(const p of candidates){if(selected.every(q=>Math.hypot(p.x-q.x,p.y-q.y)>=minDistance))selected.push(p);if(selected.length===limit)break;}
 return selected.map(p=>({x:p.x/(width-1),y:p.y/(height-1),strength:p.score/max}));
}
