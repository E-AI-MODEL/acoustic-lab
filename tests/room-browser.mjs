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
 browser=await chromium.launch();await mkdir('artifacts',{recursive:true});
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  const ctx=await browser.newContext({viewport,acceptDownloads:true});const errors=[],outside=[];
  await ctx.route('**/*',r=>{const url=r.request().url();if(url.startsWith(base)||url.startsWith('blob:')||url.startsWith('data:'))return r.continue();outside.push(url);return r.abort();});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
  try{
   // Use actual data-import UI, not direct storage injection.
   await page.goto(base+'data.html');await page.locator('#library-count').getByText(/6 van 6/).waitFor();
   await page.getByRole('button',{name:'+ Eigen materiaal'}).click();await page.locator('#material-name').fill('Synthetisch testpaneel');
   await page.locator('#material-config').fill('Uitsluitend wiskundige testfixture, geen product');await page.locator('#material-basis').selectOption('simulation-reference');
   await page.locator('#material-source').fill('Synthetische testfixture');await page.locator('#material-locator').fill('Fixture 500 Hz');await page.locator('#material-method').fill('Modelinvoer, niet gemeten');
   await page.locator('#alpha-500').fill('0,60');await page.locator('#check-500').check();await page.locator('#confirm-context').check();await page.getByRole('button',{name:'Bewaar gecontroleerd materiaal'}).click();
   await page.locator('#record-name').getByText('Synthetisch testpaneel',{exact:true}).waitFor();
   await page.getByRole('link',{name:'05 · Ruimteakoestiek'}).click();await page.waitForURL('**/room.html');await page.locator('#work-area').waitFor();
   assert.equal(await page.locator('#rt').textContent(),'4,29 s');assert.equal(await page.locator('#volume').textContent(),'144 m³');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'room overflow');
   if(viewport.width===390){assert.ok(await page.locator('#mobile-rt').isVisible());assert.equal(await page.locator('#mobile-rt').textContent(),'4,29 s');}
   await page.getByRole('button',{name:'Leg vast als referentie'}).click();
   await page.locator('#patch-material').selectOption({label:'Synthetisch testpaneel'});await page.locator('#coverage').focus();await page.locator('#coverage').press('End');
   await page.getByRole('button',{name:'Pas materialen toe'}).click();assert.ok((await page.locator('#apply-status').textContent()).includes('bevestig'));assert.equal(await page.locator('#rt').textContent(),'4,29 s');
   await page.locator('#confirm-material').check();await page.getByRole('button',{name:'Pas materialen toe'}).click();
   const treated=await page.locator('#rt').textContent();assert.equal(treated,'0,71 s');
   await page.screenshot({path:'artifacts/room-'+viewport.width+'.png',fullPage:true});
   await page.getByRole('tab',{name:'Vergelijken'}).click();const row=page.locator('#compare-rows tr').filter({hasText:'500 Hz'});assert.match(await row.textContent(),/4,29.*0,71.*-3,59/);
   await page.locator('#compare-model').selectOption('eyring');assert.notEqual(await row.textContent(),'500 Hz————');
   await page.screenshot({path:'artifacts/room-compare-'+viewport.width+'.png',fullPage:true});
   await page.getByRole('button',{name:'Terug naar ruimte'}).click();await page.locator('#frequency').selectOption('1000');assert.equal(await page.locator('#rt').textContent(),'—');assert.ok((await page.locator('#result-warning').textContent()).includes('Ontbrekende'));
   await page.locator('#frequency').selectOption('500');assert.equal(await page.locator('#rt').textContent(),treated);
   await page.locator('#length').fill('10');await page.locator('#length').press('Tab');assert.equal(await page.locator('#volume').textContent(),'180 m³');await page.getByRole('button',{name:'Ongedaan maken'}).click();assert.equal(await page.locator('#volume').textContent(),'144 m³');
   await page.getByRole('button',{name:/Lange wand A/}).click();assert.equal(await page.locator('#face-name').textContent(),'Lange wand A');
   await page.reload();await page.locator('#work-area').waitFor();assert.equal(await page.locator('#rt').textContent(),treated);
   const download=page.waitForEvent('download');await page.getByRole('button',{name:'Bewaar bestand'}).click();const data=await readFile(await (await download).path(),'utf8');const saved=JSON.parse(data);
   assert.ok(saved.scene.materials.some(r=>r.name==='Synthetisch testpaneel'&&r.provenance.reference==='Synthetische testfixture'));assert.equal(saved.baseline.surfaces.floor.treatment,null);
   await page.evaluate(()=>localStorage.removeItem('eai.acoustic-lab.materials.v1'));await page.reload();await page.locator('#work-area').waitFor();assert.equal(await page.locator('#rt').textContent(),treated);
   await page.locator('#file').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.locator('#feedback').getByText(/Import niet gelukt/).waitFor();assert.equal(await page.locator('#rt').textContent(),treated);
   await page.locator('#file').setInputFiles({name:'room.json',mimeType:'application/json',buffer:Buffer.from(data)});await page.locator('#feedback').getByText(/Project geïmporteerd/).waitFor();
   await page.getByRole('tab',{name:'Model & bronnen'}).click();assert.ok((await page.locator('#panel-model').textContent()).includes('geen empirische validatie'));
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);console.log('Room user route passed:',viewport.width);
  }catch(e){console.log('Room failure',viewport.width,await page.locator('#load-status').textContent().catch(()=>''),errors);await page.screenshot({path:'artifacts/room-error-'+viewport.width+'.png',fullPage:true}).catch(()=>{});throw e;}finally{await ctx.close();}
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
