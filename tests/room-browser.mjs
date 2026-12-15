import {pane,settings,assertFrame} from './frame-helpers.mjs';
import {clickTab,revealTab} from './frame-helpers.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.js':'text/javascript'};
const server=createServer(async(req,res)=>{try{let path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(path===root)path=resolve(root,'index.html');if(!path.startsWith(root+sep))throw Error('invalid path');const data=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});await mkdir('artifacts',{recursive:true});
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  const ctx=await browser.newContext({viewport,acceptDownloads:true});const errors=[],outside=[];
  await ctx.route('**/*',r=>{const url=r.request().url();if(url.startsWith(base)||url.startsWith('blob:')||url.startsWith('data:'))return r.continue();outside.push(url);return r.abort();});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
  try{
   // Use actual data-import UI, not direct storage injection.
   await page.goto(base+'data.html');await page.locator('#library-count').getByText(/6 van 6/).waitFor();
   await page.getByRole('button',{name:'+ Eigen materiaal'}).click();await pane(page,'review');await page.locator('#material-name').fill('Synthetisch testpaneel');
   await page.locator('#material-config').fill('Uitsluitend wiskundige testfixture, geen product');await page.locator('#material-basis').selectOption('simulation-reference');
   await page.locator('#material-source').fill('Synthetische testfixture');await page.locator('#material-locator').fill('Fixture 500 Hz');await page.locator('#material-method').fill('Modelinvoer, niet gemeten');
   await page.locator('#alpha-500').fill('0,60');await page.locator('#check-500').check();await page.locator('#confirm-context').check();await page.getByRole('button',{name:'Bewaar gecontroleerd materiaal'}).click();
   await page.locator('#record-name').getByText('Synthetisch testpaneel',{exact:true}).waitFor();
   await page.getByRole('link',{name:'05 · Ruimteakoestiek'}).click();await page.waitForURL('**/room.html');await page.locator('#work-area').waitFor();await page.getByRole('tab',{name:'Onderzoeken'}).click();await pane(page,'edit');
   assert.equal(await page.locator('#rt').textContent(),'4,29 s');assert.equal(await page.locator('#volume').textContent(),'144 m³');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'room overflow');
   if(viewport.width===390){assert.ok(await page.locator('#mobile-rt').isVisible());assert.equal(await page.locator('#mobile-rt').textContent(),'4,29 s');}
   await page.getByRole('button',{name:'Leg vast als referentie'}).click();
   await page.locator('#patch-material').selectOption({label:'Synthetisch testpaneel'});await page.locator('#coverage').focus();await page.locator('#coverage').press('End');
   await page.getByRole('button',{name:'Pas materialen toe'}).click();assert.ok((await page.locator('#apply-status').textContent()).includes('bevestig'));assert.equal(await page.locator('#rt').textContent(),'4,29 s');
   await page.locator('#confirm-material').check();await page.getByRole('button',{name:'Pas materialen toe'}).click();
   const treated=await page.locator('#rt').textContent();assert.equal(treated,'0,71 s');
   await page.screenshot({path:'artifacts/room-'+viewport.width+'.png',fullPage:true});
   await clickTab(page,'Vergelijken');const row=page.locator('#compare-rows tr').filter({hasText:'500 Hz'});assert.match(await row.textContent(),/4,29.*0,71.*-3,59/);
   await page.locator('#compare-model').selectOption('eyring');assert.notEqual(await row.textContent(),'500 Hz————');
   await page.screenshot({path:'artifacts/room-compare-'+viewport.width+'.png',fullPage:true});
   await page.getByRole('button',{name:'Terug naar ruimte'}).click();await pane(page,'results');await page.locator('#frequency').selectOption('1000');assert.equal(await page.locator('#rt').textContent(),'—');assert.ok((await page.locator('#result-warning').textContent()).includes('Ontbrekende'));
   await page.locator('#frequency').selectOption('500');assert.equal(await page.locator('#rt').textContent(),treated);
   await pane(page,'edit');await page.locator('#length').fill('10');await page.locator('#length').press('Tab');assert.equal(await page.locator('#volume').textContent(),'180 m³');await page.getByRole('button',{name:'Ongedaan maken'}).click();assert.equal(await page.locator('#volume').textContent(),'144 m³');
   await pane(page,'scene');await page.getByRole('button',{name:/Lange wand A/}).click();assert.equal(await page.locator('#face-name').textContent(),'Lange wand A');
   await page.reload();await page.locator('#work-area').waitFor();assert.equal(await page.locator('#rt').textContent(),treated);
   await settings(page);const download=page.waitForEvent('download');await page.getByRole('button',{name:'Bewaar bestand'}).click();const data=await readFile(await (await download).path(),'utf8');const saved=JSON.parse(data);
   assert.ok(saved.scene.materials.some(r=>r.name==='Synthetisch testpaneel'&&r.provenance.reference==='Synthetische testfixture'));assert.equal(saved.baseline.surfaces.floor.treatment,null);
   await page.evaluate(()=>localStorage.removeItem('eai.acoustic-lab.materials.v1'));await page.reload();await page.locator('#work-area').waitFor();assert.equal(await page.locator('#rt').textContent(),treated);
   await page.locator('#file').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.locator('#feedback').getByText(/Import niet gelukt/).waitFor();assert.equal(await page.locator('#rt').textContent(),treated);
   await page.locator('#file').setInputFiles({name:'room.json',mimeType:'application/json',buffer:Buffer.from(data)});await page.locator('#feedback').getByText(/Project geïmporteerd/).waitFor();
   await page.getByRole('tab',{name:'Opstelling'}).click();await page.locator('#layout-preset').selectOption('rows');await page.locator('#layout-preset-apply').click();await pane(page,'scene');
   assert.equal(await page.locator('[data-layout-object]').count(),14);await page.waitForFunction(()=>document.getElementById('layout-render').dataset.renderer==='webgl2');assert.equal(await page.locator('#layout-render').getAttribute('data-objects'),'14');assert.equal(await page.locator('#layout-render').getAttribute('data-gl-error'),'0');assert.ok(await page.locator('#layout-render').isVisible());assert.equal(await page.locator('#layout-both').getAttribute('aria-pressed'),'true');await assertFrame(page);
   await page.screenshot({path:'artifacts/layout-plan-'+viewport.width+'.png',fullPage:true});
   await pane(page,'edit');await page.locator('#layout-selection').selectOption('O1');
   await pane(page,'scene');const previewBefore=await page.locator('#layout-render').evaluate(c=>c.toDataURL());await pane(page,'edit');await page.locator('#layout-x').fill('3');await page.locator('#layout-x').press('Tab');assert.equal(await page.locator('#layout-x').inputValue(),'3');await pane(page,'scene');await page.waitForFunction(before=>document.getElementById('layout-render').toDataURL()!==before,previewBefore);await pane(page,'edit');
   await page.locator('#layout-turn').click();assert.equal(await page.locator('#layout-rotation').inputValue(),'90');
   await page.locator('#layout-copy').click();assert.equal(await page.locator('#layout-count').textContent(),'15 objecten');
   await page.locator('#layout-remove').click();assert.equal(await page.locator('#layout-count').textContent(),'14 objecten');
   await page.locator('#layout-type').selectOption('cabinet');await page.locator('#layout-add').click();assert.equal(await page.locator('#layout-count').textContent(),'15 objecten');
   await page.locator('#layout-undo').click();assert.equal(await page.locator('#layout-count').textContent(),'14 objecten');
   await page.screenshot({path:'artifacts/layout-edit-'+viewport.width+'.png',fullPage:true});
   await pane(page,'scene');await page.locator('#layout-3d').click();assert.equal(await page.locator('#layout-3d').getAttribute('aria-pressed'),'true');await page.locator('#layout-yaw').focus();await page.locator('#layout-yaw').press('ArrowRight');await assertFrame(page);
   await page.screenshot({path:'artifacts/layout-3d-'+viewport.width+'.png',fullPage:true});
   if(viewport.width===1440){await page.locator('#layout-plan').click();const object=page.locator('[data-layout-object="O1"]');const box=await object.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+20,box.y+box.height/2,{steps:4});await page.mouse.up();assert.notEqual(await page.locator('#layout-x').inputValue(),'3');}
   await settings(page);await page.locator('#setting-snap').selectOption('0.25');await page.locator('#setting-large').check();await page.getByRole('button',{name:'Sluit instellingen'}).click();assert.equal(await page.locator('html').evaluate(x=>x.classList.contains('large-controls')),true);
   await page.reload();await page.locator('#work-area').waitFor();await page.getByRole('tab',{name:'Opstelling'}).click();assert.equal(await page.locator('#layout-count').textContent(),'14 objecten');assert.equal(await page.locator('#rt').textContent(),treated);
   await settings(page);assert.equal(await page.locator('#setting-snap').inputValue(),'0.25');await page.getByRole('button',{name:'Herstel weergave-instellingen'}).click();await page.getByRole('button',{name:'Sluit instellingen'}).click();
   await settings(page);const layoutDL=page.waitForEvent('download');await page.getByRole('button',{name:'Bewaar bestand'}).click();const layoutSaved=JSON.parse(await readFile(await (await layoutDL).path(),'utf8'));assert.equal(layoutSaved.scene.layout.length,14);
   await clickTab(page,'Model & bronnen');assert.ok((await page.locator('#panel-model').textContent()).includes('geen empirische validatie'));await assertFrame(page);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);console.log('Room user route passed:',viewport.width);
  }catch(e){console.log('Room failure',viewport.width,await page.locator('#load-status').textContent().catch(()=>''),errors);await page.screenshot({path:'artifacts/room-error-'+viewport.width+'.png',fullPage:true}).catch(()=>{});throw e;}finally{await ctx.close();}
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
