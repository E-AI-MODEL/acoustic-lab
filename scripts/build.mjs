import {buildComponents} from './build-components.mjs';
import {generateRenderer} from './atelier-render-core.mjs';
import {cp,mkdir,rm,writeFile,readdir,readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),dist=new URL('dist/',root),modules=new URL('node_modules/',root);
await rm(dist,{recursive:true,force:true});await mkdir(dist,{recursive:true});
await cp(new URL('apps/web/',root),dist,{recursive:true});await cp(new URL('packages/core/',root),new URL('lib/',dist),{recursive:true});await cp(new URL('data/',root),new URL('data/',dist),{recursive:true});
const atelierSource=await readFile(new URL('validation/digital-twin/blueprint/studio/studio.js',root),'utf8');
await writeFile(new URL('atelier-render-core.mjs',dist),generateRenderer(atelierSource));
await buildComponents(root,dist);
const vendor=new URL('vendor/',dist);await mkdir(vendor,{recursive:true});
const manifest={schemaVersion:1,packages:[],files:[]};
async function metadata(name){const p=new URL(name+'/',modules);const data=JSON.parse(await readFile(new URL('package.json',p),'utf8'));manifest.packages.push({name,version:data.version,license:data.license??'Unspecified'});const dir=new URL('notices/'+name.replaceAll('/','_').replace('@','')+'/',vendor);await mkdir(dir,{recursive:true});for(const f of await readdir(p)){if(/^(license|copying|notice|readme)(\.|$)/i.test(f)&&(await stat(new URL(f,p))).isFile())await cp(new URL(f,p),new URL(f,dir));}return p;}
const pdf=await metadata('pdfjs-dist');const pdfOut=new URL('pdf/',vendor);await mkdir(pdfOut,{recursive:true});
// Copy all minified build modules (same version) and all auxiliary font/decoder assets.
for(const f of await readdir(new URL('legacy/build/',pdf)))if(/\.min\.mjs$/.test(f))await cp(new URL('legacy/build/'+f,pdf),new URL(f,pdfOut));
for(const f of ['cmaps','standard_fonts','wasm','iccs']){const from=new URL(f+'/',pdf);try{await cp(from,new URL(f+'/',pdfOut),{recursive:true});}catch(e){if(e.code!=='ENOENT')throw e;}}
const tess=await metadata('tesseract.js'),core=await metadata('tesseract.js-core');const ocr=new URL('ocr/',vendor),coreOut=new URL('core/',ocr),langOut=new URL('lang/',ocr);await mkdir(coreOut,{recursive:true});await mkdir(langOut,{recursive:true});
for(const f of ['tesseract.min.js','worker.min.js'])await cp(new URL('dist/'+f,tess),new URL(f,ocr));
// Only full cores needed for classic OEM 0; do not ship the separate LSTM-only cores.
for(const f of await readdir(core))if(/^tesseract-core(?:-simd)?\.wasm(?:\.js)?$/.test(f))await cp(new URL(f,core),new URL(f,coreOut));
for(const f of ['tesseract-core.wasm.js','tesseract-core-simd.wasm.js'])await stat(new URL(f,coreOut));
for(const lang of ['eng','nld']){const p=await metadata('@tesseract.js-data/'+lang);await cp(new URL('4.0.0/'+lang+'.traineddata.gz',p),new URL(lang+'.traineddata.gz',langOut));}
await stat(new URL('pdf.min.mjs',pdfOut));await stat(new URL('pdf.worker.min.mjs',pdfOut));
async function walk(dir,prefix=''){for(const name of (await readdir(dir)).sort()){const child=new URL(name,dir),s=await stat(child);if(s.isDirectory())await walk(new URL(name+'/',dir),prefix+name+'/');else{const bytes=await readFile(child);manifest.files.push({path:'vendor/'+prefix+name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}}}
await walk(vendor);await writeFile(new URL('vendor-manifest.json',dist),JSON.stringify(manifest,null,2)+'\n');
await writeFile(new URL('release.json',dist),JSON.stringify({name:'eai-acoustic-lab',version:'0.6.0',models:['free-field-point-source@1.0.0','maekawa-tatge-single-edge@1.0.0','spatial-incoherent-point-sources-single-edge@1.0.0','statistical-room-decay@1.0.0'],status:'fixed-workbench-candidate',empiricallyValidated:false,documentEngine:'PDF.js 6.5.438 / Tesseract.js 6.0.1 OEM 0',materialSolverActive:true,materialSolverScope:'statistical room decay only; Spatial Lab unchanged',layoutScope:'metric visual geometry only; no furniture acoustics'},null,2)+'\n');
console.log('Static artifact ready in dist/; vendor asset manifest:',manifest.files.length,'files.');
