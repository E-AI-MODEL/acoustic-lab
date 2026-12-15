import {readSettings,saveSettings,DEFAULTS} from './settings.mjs';
const $=id=>document.getElementById(id);
const dialog=$('settings-dialog'),opener=$('settings-open');
let prefs=readSettings();
function syncPrefs(){document.documentElement.classList.toggle('large-controls',prefs.large);$('setting-large').checked=prefs.large;$('setting-snap').value=String(prefs.snapM);}
syncPrefs();
$('setting-large').onchange=e=>{prefs=saveSettings({...prefs,large:e.target.checked});syncPrefs();};
$('setting-snap').onchange=e=>{prefs=saveSettings({...prefs,snapM:Number(e.target.value)});syncPrefs();};
$('settings-reset').onclick=()=>{prefs=saveSettings(DEFAULTS);syncPrefs();};
opener.onclick=()=>dialog.showModal();$('settings-close').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>opener.focus({preventScroll:true}));
for(const button of dialog.querySelectorAll('.settings-project button'))button.addEventListener('click',()=>dialog.close());
const definitions=[
 ['panel-lab','.workspace',[['scene','.scene','Beeld'],['edit','.inspector','Bewerken'],['bands','.barrier-left>.section','Frequenties']]],
 ['panel-lab','.sp-workspace',[['scene','.sp-scene','Beeld'],['edit','.sp-inspector','Bewerken'],['results','.sp-results','Resultaten']]],
 ['panel-lab','.room-workspace',[['scene','.room-scene','Beeld'],['edit','.room-inspector','Bewerken'],['results','.room-results','Resultaten']]],
 ['panel-layout','.layout-workspace',[['scene','.layout-stage','Beeld'],['edit','.layout-editor','Objecten']]],
 ['panel-materials','.data-grid',[['list','.library-panel','Bibliotheek'],['detail','.record-panel','Details']]],
 ['panel-import','.import-grid',[['document',':scope>section:first-child','Document'],['review',':scope>section:last-child','Controleren']]],
 ['panel-geometry','.data-grid',[['catalog',':scope>section:first-child','PDOK'],['geo',':scope>section:last-child','GeoJSON']]]
];
const modes=new Map();
for(const [id,selector,definitionsOfPanes] of definitions){
 const panel=$(id),workspace=panel?.querySelector(selector);if(!workspace)continue;
 const panes=definitionsOfPanes.map(([key,sel,label])=>({key,label,element:workspace.querySelector(sel)})).filter(p=>p.element);
 if(panes.length<2)continue;
 workspace.classList.add('fixed-workspace');workspace.dataset.mode=id;
 const nav=document.createElement('div');nav.className='pane-nav';nav.setAttribute('role','group');nav.setAttribute('aria-label','Werkvlak');
 function choose(key){if(!panes.some(p=>p.key===key))return;for(const p of panes){p.element.dataset.active=String(p.key===key);p.button.setAttribute('aria-pressed',String(p.key===key));}}
 for(const p of panes){p.element.classList.add('app-pane');p.element.dataset.pane=p.key;const b=document.createElement('button');b.type='button';b.textContent=p.label;b.dataset.paneTarget=p.key;b.setAttribute('aria-pressed','false');b.onclick=()=>choose(p.key);p.button=b;nav.append(b);}
 workspace.before(nav);modes.set(id,choose);choose(panes[0].key);
 // Local instructions belong inside their relevant pane; no extra document height.
 const learning=panel.querySelector(':scope>.learning');if(learning){const model=$('panel-model');if(model)model.append(learning);}
 if(id==='panel-import'){const note=panel.querySelector(':scope>.import-notice');if(note)panes[0].element.prepend(note);}
}
function showPane(id,pane){modes.get(id)?.(pane);}
document.addEventListener('acoustic:show-pane',e=>showPane(e.detail?.panel,e.detail?.pane));
if($('new-record'))$('new-record').addEventListener('click',()=>{showPane('panel-import','review');$('material-name').focus();});
if($('library-list'))$('library-list').addEventListener('click',e=>{if(e.target.closest('.library-item'))showPane('panel-materials','detail');});
if($('save-record'))$('save-record').addEventListener('click',()=>{if($('tab-materials').getAttribute('aria-selected')==='true')showPane('panel-materials','detail');});
if($('surface-list'))$('surface-list').addEventListener('click',e=>{if(e.target.closest('[data-face]'))showPane('panel-lab','edit');});
if(location.hash==='#camera'&&$('tab-import')){$('tab-import').click();showPane('panel-import','document');$('take-photo').focus({preventScroll:true});}

// Physical room is the primary editable workspace. The statistical model remains one tab away.
if($('tab-layout'))$('tab-layout').click();

// Keep the primary task visible; reveal comparison and method tabs only on request.
// Selected secondary tabs stay visible, including when reached by keyboard.
const tabList=document.querySelector('.tabs[role=tablist]');
if(tabList?.querySelector('[data-extra-tab]')){
 const bar=document.createElement('div');bar.className='frame-tabbar';
 tabList.before(bar);bar.append(tabList);tabList.id=tabList.id||'acoustic-tablist';
 const more=document.createElement('button');more.type='button';more.className='frame-more';more.textContent='Meer';more.setAttribute('aria-expanded','false');more.setAttribute('aria-controls',tabList.id);
 function expand(on){bar.classList.toggle('extras-open',on);more.setAttribute('aria-expanded',String(on));more.textContent=on?'Minder':'Meer';}
 more.onclick=()=>expand(more.getAttribute('aria-expanded')!=='true');
 tabList.addEventListener('click',e=>{if(e.target.closest('[role=tab]'))expand(false);});
 bar.addEventListener('keydown',e=>{if(e.key==='Escape'){expand(false);more.focus();}});
 bar.append(more);
}
// The website mounts the portable workbench under its public landing route.
const back=document.querySelector('.frame-back');
if(back&&location.pathname.includes('/tools/science-observatory/labs/akoestiek/app/'))back.href='../';
