import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const dist=new URL('dist/',root);
await rm(dist,{recursive:true,force:true});
await mkdir(dist,{recursive:true});
await cp(new URL('apps/web/',root),dist,{recursive:true});
await cp(new URL('packages/core/',root),new URL('lib/',dist),{recursive:true});
await writeFile(new URL('release.json',dist),JSON.stringify({name:'eai-acoustic-lab',version:'0.3.0',models:['free-field-point-source@1.0.0','maekawa-tatge-single-edge@1.0.0','spatial-incoherent-point-sources-single-edge@1.0.0'],status:'spatial-lab-candidate',empiricallyValidated:false},null,2)+'\n');
console.log('Static artifact ready in dist/');
