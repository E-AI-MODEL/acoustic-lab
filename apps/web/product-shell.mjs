// One document, one visible scene, one header and footer. Controllers and
// their tested model libraries are reused rather than reimplemented.
const $=id=>document.getElementById(id);
const app=$('acoustic-product'), status=$('product-status');
let room=null,data=null,active='reference',timer=0;
const proofs=new Map();
const msg=s=>{status.textContent=s;clearTimeout(timer);timer=setTimeout(()=>status.textContent='',5500);};
const guarded=fn=>async(...args)=>{try{await fn(...args);}catch(e){msg('Niet gelukt: '+e.message);console.error(e);}};
const close=id=>{if($(id).open)$(id).close();};
function show(id){if(!$(id).open)$(id).showModal();}
const modules={room:'room-app',data:'data-app',index:'app',barrier:'barrier-app',spatial:'spatial-app'};
async function mount(host,kind){
 const url='./'+kind+'.html',res=await fetch(url);
 if(!res.ok)throw Error('Onderdeel niet geladen: '+kind);
 const doc=new DOMParser().parseFromString(await res.text(),'text/html');
 const holder=document.createElement('div');holder.style.cssText='width:100%;height:100%;min-height:0;min-width:0';holder.dataset.kind=kind;
 host.append(holder);const root=holder.attachShadow({mode:'open'});
 const links=[...doc.querySelectorAll('link[rel=stylesheet]')].map(l=>l.getAttribute('href').replace('.css','-component.css'));
 const styles=await Promise.all([...links,'./product-component.css'].map(async path=>{const r=await fetch(path);if(!r.ok)throw Error('Vormgeving ontbreekt: '+path);return r.text();}));
 const style=document.createElement('style');style.textContent=styles.join('\n');root.append(style);
 const frame=document.createElement('div');frame.className='app-frame';frame.innerHTML=doc.body.innerHTML;root.append(frame);
 // The HTML contains controls and documentation, not executable scripts.
 for(const s of frame.querySelectorAll('script,noscript'))s.remove();
 const c=await import('./'+modules[kind]+'-component.mjs');
 const f=await import('./frame-component.mjs');
 let dialog;
 if(kind==='room'){
  dialog=document.createElement('dialog');dialog.id='integrated-material-dialog';dialog.setAttribute('aria-label','Materialen en nagalm');
  dialog.innerHTML='<header><h2>Materialen en nagalm</h2><form method="dialog"><button>Sluiten</button></form></header><div class="material-content"><div class="material-tools"><button data-room-tab="tab-lab">Materialen</button><button data-room-tab="tab-compare">Vergelijken</button><button data-room-tab="tab-model">Model</button><button id="integrated-library">Bibliotheek</button></div></div>';
  for(const id of ['panel-lab','panel-compare','panel-model'])dialog.querySelector('.material-content').append(root.getElementById(id));
  frame.append(dialog);
 }
 const api=await c.mount(root,{autoOCR:kind==='data',integrated:kind==='room'});
 await f.mount(root);
 if(kind==='room'){
  for(const b of dialog.querySelectorAll('[data-room-tab]'))b.onclick=()=>api.tab(b.dataset.roomTab);
  dialog.addEventListener('close',()=>api.tab('tab-layout'));
  root.getElementById('integrated-library').onclick=()=>openData('tab-materials');
  root.querySelector('a[href="./data.html"]').onclick=e=>{e.preventDefault();openData('tab-materials');};
  // Every surface edit and photo import still writes the same original project.
  root.getElementById('layout-3d').click();
  root.getElementById('photo-current-dim').click();
 }
 return {root,holder,api,dialog};
}
function syncMode(){
 app.dataset.scene=active;
 $('reference-stage').hidden=active!=='reference';$('project-stage').hidden=active!=='project';
 $('scene-select').textContent=active==='reference'?'Voorbeeld':'Mijn ruimte';
 if(active==='project'){
  for(const id of ['sound','listen-tab']){$(id).disabled=true;$(id).title='Alleen berekend voor het proeflokaal';$(id).setAttribute('aria-pressed','false');}
  $('room-tab').setAttribute('aria-pressed','true');$('product-materials').setAttribute('aria-pressed','false');
  $('context').textContent='Eigen ruimte · nog geen objectakoestiek';
 }else{
  $('listen-tab').disabled=false;$('listen-tab').title='';$('sound').title='';
  $('room-tab').click();$('product-materials').setAttribute('aria-pressed','false');
 }
}
function select(which){
 if(which==='project'&&!room)return;
 if(which===active)return;
 if(active==='reference')document.dispatchEvent(new CustomEvent('acoustic:leave-reference'));
 active=which;syncMode();
}
async function openData(tab){
 if(!data)throw Error('Documentmodule wordt nog geladen.');
 show('product-data-dialog');data.api.tab(tab);
 if(tab==='tab-import')data.root.dispatchEvent(new CustomEvent('acoustic:show-pane',{detail:{panel:'panel-import',pane:'document'}}));
}
function directOCR(){
 if(!data)return;
 // Synchronous click preserves the browser's file-picker user activation.
 show('product-data-dialog');data.api.tab('tab-import');
 data.root.dispatchEvent(new CustomEvent('acoustic:show-pane',{detail:{panel:'panel-import',pane:'document'}}));
 data.root.getElementById('doc-file').click();
}
$('scene-select').onclick=()=>show('product-scene-dialog');
$('scene-reference').onclick=()=>{close('product-scene-dialog');select('reference');};
$('scene-project').onclick=()=>{close('product-scene-dialog');select('project');};
$('product-settings').onclick=()=>show('product-tools-dialog');
$('product-model').onclick=()=>{close('product-tools-dialog');if(active==='reference')$('model-dialog').showModal();else if(room){room.api.tab('tab-model');room.dialog.showModal();}};
$('product-project-settings').onclick=()=>{close('product-tools-dialog');if(!room)return;select('project');room.root.getElementById('settings-dialog').showModal();};
$('product-library').onclick=guarded(async()=>{close('product-tools-dialog');await openData('tab-materials');});
$('product-ocr').onclick=directOCR;
$('product-photo').onclick=()=>{if(!room)return;select('project');room.root.getElementById('photo-current-dim').click();room.root.getElementById('photo-open').click();};
$('product-materials').onclick=()=>{if(!room)return;if(active==='reference'){select('project');msg('Mijn ruimte · het proeflokaal blijft bewaard.');}room.api.refreshMaterials();room.api.tab('tab-lab');room.dialog.showModal();};
$('room-tab').addEventListener('click',e=>{if(active==='project'){e.stopImmediatePropagation();room?.api.tab('tab-layout');syncMode();}},true);
$('product-data-dialog').addEventListener('close',()=>room?.api.refreshMaterials());
async function proof(kind){
 let p=proofs.get(kind);
 if(!p){p=await mount($('product-proof-host'),kind);proofs.set(kind,p);}
 for(const [key,value] of proofs)value.holder.hidden=key!==kind;
 for(const b of document.querySelectorAll('[data-proof]'))b.setAttribute('aria-pressed',String(b.dataset.proof===kind));
}
$('product-proofs').onclick=guarded(async()=>{close('product-tools-dialog');show('product-proofs-dialog');await proof('index');});
for(const b of document.querySelectorAll('[data-proof]'))b.onclick=guarded(()=>proof(b.dataset.proof));
// Preload local controllers so click-and-go can open the OS file chooser
// synchronously. The heavy PDF/OCR engines themselves remain lazy.
Promise.all([
 mount($('project-stage'),'room').then(r=>{room=r;$('scene-project').disabled=false;$('product-photo').disabled=false;}),
 mount($('product-data-host'),'data').then(r=>{data=r;$('product-ocr').disabled=false;})
]).then(()=>{app.dataset.ready='true';}).catch(e=>{app.dataset.ready='error';msg('Onderdeel niet geladen: '+e.message);console.error(e);});
