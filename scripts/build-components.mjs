// Scope the existing controllers without duplicating their model logic.
import {readFile,writeFile} from 'node:fs/promises';
const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Missing component marker: '+a);return s.replace(a,b);};
export async function buildComponents(root,dist){
 const source=name=>readFile(new URL('apps/web/'+name+'.mjs',root),'utf8');
 const write=async(name,s)=>writeFile(new URL(name+'-component.mjs',dist),s);
 const scoped=s=>s.replaceAll('document.getElementById','scope.getElementById').replaceAll('document.querySelectorAll','scope.querySelectorAll').replaceAll('document.querySelector','scope.querySelector').replaceAll('document.dispatchEvent','scope.dispatchEvent').replaceAll('document.addEventListener','scope.addEventListener');
 for(const name of ['app','barrier-app','spatial-app','room-app','data-app','frame']){
  let s=await source(name),i=s.indexOf('const $');
  if(i<0)throw Error('Missing controller marker: '+name);
  let head=s.slice(0,i),body=scoped(s.slice(i));
  if(name==='room-app'){
   head=head.replace('./photo-room.mjs','./photo-room-component.mjs').replace('./layout-app.mjs','./layout-app-component.mjs');
   body=replace(body,'mountLayout({getProject','mountLayout({scope,getProject');
   body=replace(body,'mountPhotoRoom({getProject','mountPhotoRoom({scope,getProject');
   body=replace(body,"$(t.getAttribute('aria-controls')).hidden=!on;","$(t.getAttribute('aria-controls')).hidden=options.integrated&&t.id==='tab-layout'?false:!on;");
   body+="\nreturn {getProject:()=>project,tab,refreshMaterials:()=>{loadUsers();if(project)renderEditor();}};\n";
  }
  if(name==='data-app'){
   body=replace(body,"await readPage();}\n else if","await readPage();if(options.autoOCR){if(!$('raw-text').value.trim()){await renderPage();await recognize();}else{$('scan-text').onclick();scope.dispatchEvent(new CustomEvent('acoustic:show-pane',{detail:{panel:'panel-import',pane:'review'}}));}}}\n else if");
   body=replace(body,"$('doc-status').textContent='Afbeelding lokaal geopend. Gebruik OCR of ijk een maatlijn.';","$('doc-status').textContent='Afbeelding lokaal geopend. Gebruik OCR of ijk een maatlijn.';if(options.autoOCR)await recognize();");
   body=replace(body,"$('ocr').onclick=()=>task(async()=>{","async function recognize(){");
   body=replace(body,"Controleer het origineel.';});","Controleer het origineel.';if(options.autoOCR){$('scan-text').onclick();scope.dispatchEvent(new CustomEvent('acoustic:show-pane',{detail:{panel:'panel-import',pane:'review'}}));}}\n$('ocr').onclick=()=>task(recognize);");
   body=replace(body,"$('doc-status').textContent='Tekstbestand geopend.';","$('doc-status').textContent='Tekstbestand geopend.';if(options.autoOCR){$('scan-text').onclick();scope.dispatchEvent(new CustomEvent('acoustic:show-pane',{detail:{panel:'panel-import',pane:'review'}}));}");
   body+="\nreturn {tab};\n";
  }
  if(name==='frame')body=replace(body,"document.documentElement.classList.toggle('large-controls',prefs.large)","(scope.querySelector('.app-frame')||document.documentElement).classList.toggle('large-controls',prefs.large)");
  await write(name,head+'\nexport async function mount(scope,options={}){\n'+body+'\n}\n');
 }
 let layout=await source('layout-app');
 layout=replace(layout,'mountLayout({getProject','mountLayout({scope,getProject');
 await write('layout-app',scoped(layout));
 let photo=await source('photo-room'),begin=photo.indexOf('const $='),end=photo.indexOf('export function mountPhotoRoom');
 if(begin<0||end<0)throw Error('Photo controller markers missing');
 photo=photo.slice(0,begin)+photo.slice(end).replace('mountPhotoRoom({getProject,onApply}){','mountPhotoRoom({scope,getProject,onApply}){\n'+scoped(photo.slice(begin,end)));
 await write('photo-room',photo);
 for(const name of ['style','barrier','room','layout','photo-room','data','spatial','frame']){
  let css=await readFile(new URL('apps/web/'+name+'.css',root),'utf8');
  css=css.replace(/:root\b/g,':host').replace(/\bbody\.app-frame\b/g,'.app-frame').replace(/\bhtml,\.app-frame\b/g,'.app-frame').replace(/\bbody(?=\s*[{.])/g,'.app-frame');
  await writeFile(new URL(name+'-component.css',dist),css);
 }
}
