import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {assertFrame,pane} from './frame-helpers.mjs';
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.js':'text/javascript'};
const server=createServer(async(req,res)=>{try{let path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(path===root)path=resolve(root,'index.html');if(!path.startsWith(root+sep))throw Error();res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(await readFile(path));}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});await mkdir('artifacts',{recursive:true});
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  const context=await browser.newContext({viewport,acceptDownloads:true});const outside=[],errors=[];await context.route('**/*',r=>{const u=r.request().url();if(u.startsWith(base)||u.startsWith('blob:')||u.startsWith('data:'))return r.continue();outside.push(u);return r.abort();});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
  await page.goto(base+'room.html');await page.locator('#work-area').waitFor();await page.getByRole('tab',{name:'Opstelling'}).click();await page.locator('#photo-open').click();
  for(const [k,v] of [['length','8'],['width','6'],['height','3']])await page.locator('#photo-'+k).fill(v);
  await page.locator('#photo-save-dim').click();
  const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=400;c.height=300;const ctx=c.getContext('2d');ctx.fillStyle='#202020';ctx.fillRect(0,0,400,300);ctx.fillStyle='#eeeeee';ctx.fillRect(40,30,320,240);return c.toDataURL('image/png').split(',')[1];});
  await page.locator('#photo-files').setInputFiles([{name:'synthetische-vloer-a.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')},{name:'synthetische-vloer-b.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')}]);
  await page.locator('#photo-count').getByText(/2\/8/).waitFor();
  await page.locator('#photo-detect').click();await page.locator('#photo-status').getByText(/beeldhoeken gevonden/).waitFor();
  const points=async pairs=>{for(const [x,y] of pairs){await page.locator('#photo-px').fill(String(x));await page.locator('#photo-py').fill(String(y));await page.locator('#photo-add-point').click();}};
  const calibrate=async()=>{await page.locator('#photo-full-floor').click();await points([[10,10],[90,10],[90,90],[10,90]]);await page.locator('#photo-calibrate').click();await page.locator('#photo-status').getByText(/Perspectiefcorrectie berekend/).waitFor();};
  await calibrate();await page.locator('#photo-mode').selectOption('check');await points([[20,30],[50,30]]);await page.locator('#photo-known').fill('3');await page.locator('#photo-check-distance').click();assert.match(await page.locator('#photo-check-result').textContent(),/verschil 0 m/);
  await page.locator('#photo-mode').selectOption('object');await points([[30,30],[40,30],[40,40]]);await page.locator('#photo-object-height').fill('0.75');await page.locator('#photo-add-object').click();await page.locator('#photo-object-list').getByText(/O1/).waitFor();
  await page.locator('#photo-select').selectOption('1');await calibrate();await points([[20,30],[50,30]]);await page.locator('#photo-known').fill('3');await page.locator('#photo-check-distance').click();await page.locator('#photo-mode').selectOption('object');await points([[50,50],[55,50],[55,60]]);await page.locator('#photo-type').selectOption('cabinet');await page.locator('#photo-object-height').fill('1.5');await page.locator('#photo-add-object').click();await page.locator('#photo-object-list').getByText(/O2/).waitFor();
  await page.locator('#photo-confirm').check();await page.locator('#photo-object-list').getByRole('button',{name:'Verwijder O2'}).click();assert.equal(await page.locator('#photo-confirm').isChecked(),false);await points([[50,50],[55,50],[55,60]]);await page.locator('#photo-add-object').click();
  const download=page.waitForEvent('download');await page.locator('#photo-report').click();assert.equal((await download).suggestedFilename(),'acoustic-photo-geometrie.json');await page.screenshot({path:'artifacts/photo-room-'+viewport.width+'.png'});
  await page.locator('#photo-confirm').check();await page.locator('#photo-apply').click();await page.locator('#photo-dialog').waitFor({state:'hidden'});await pane(page,'scene');
  const p=await page.evaluate(()=>JSON.parse(localStorage.getItem('eai.acoustic-lab.room.v1')));assert.equal(p.scene.layout.length,2);assert.equal(p.baseline,null);assert.equal(p.scene.layout[0].type,'desk');assert.ok(Math.abs(p.scene.layout[0].w-1)<1e-7);assert.equal(p.scene.layout[1].type,'cabinet');assert.equal(await page.locator('[data-layout-object]').count(),2);await page.waitForFunction(()=>document.getElementById('layout-render').dataset.renderer==='webgl2');assert.equal(await page.locator('#layout-render').getAttribute('data-objects'),'2');assert.equal(await page.locator('#layout-render').getAttribute('data-gl-error'),'0');assert.ok(await page.locator('#layout-render').isVisible());
  await page.locator('#layout-3d').click();assert.equal(await page.locator('#layout-3d').getAttribute('aria-pressed'),'true');await assertFrame(page);await page.reload();await page.locator('#work-area').waitFor();assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('eai.acoustic-lab.room.v1')).scene.layout.length),2);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);await context.close();console.log('Photo-room workflow passed:',viewport.width,viewport.height);
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
