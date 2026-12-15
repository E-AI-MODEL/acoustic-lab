import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.js':'text/javascript','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+sep))throw Error('invalid path');const bytes=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(bytes);}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 await mkdir('artifacts/atelier',{recursive:true});
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:1440,height:900}]){
  const ctx=await browser.newContext({viewport,reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[],external=[];
  p.on('pageerror',e=>{errors.push(String(e));console.log('Page error:',String(e));});p.on('console',m=>{if(m.type()==='error')console.log('Browser console:',m.text());});p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url());});
  p.on('dialog',d=>d.accept());
  await p.goto(base+'product.html');
  await p.waitForFunction(()=>document.getElementById('acoustic-product').dataset.ready==='true',null,{timeout:60000});
  assert.equal(await p.title(),'Acoustic Lab');
  assert.equal(await p.locator('iframe').count(),0);
  assert.equal(await p.locator('h1:visible').count(),1);
  const check=async()=>{
   const q=await p.evaluate(()=>{const a=document.getElementById('acoustic-product'),r=a.querySelector('footer').getBoundingClientRect(),b=document.getElementById('product-back').getBoundingClientRect(),icon=document.querySelector('#product-back svg').getBoundingClientRect();return {w:innerWidth,h:innerHeight,full:document.documentElement.scrollHeight,wide:document.documentElement.scrollWidth,footer:r.bottom,back:b.width,icon:icon.width,visible:[...a.querySelectorAll('#reference-stage,#project-stage')].filter(s=>!s.hidden).length};});
   assert.ok(q.full<=q.h+1&&q.wide<=q.w+1&&q.footer<=q.h+1&&q.back<=40.5&&q.icon<=21.5&&q.visible===1,JSON.stringify(q));
   assert.equal(p.url(),base+'product.html');
  };
  await check();
  await p.locator('#toggle').click();await p.waitForFunction(()=>document.getElementById('view').dataset.mode==='room');await check();
  await p.screenshot({path:'artifacts/atelier/product-reference-'+viewport.width+'.png'});
  await p.locator('#sound').click();await p.locator('#wavebar').waitFor({state:'visible'});await check();
  await p.locator('#product-photo').click();await p.locator('#photo-dialog').waitFor({state:'visible'});assert.equal(await p.locator('#acoustic-product').getAttribute('data-scene'),'project');
  await p.locator('#photo-close').click();await check();assert.ok(await p.locator('#sound').isDisabled());assert.ok(await p.locator('#listen-tab').isDisabled());
  await p.locator('#layout-render').waitFor({state:'visible'});await p.waitForFunction(()=>document.querySelector('[data-kind=room]').shadowRoot.getElementById('layout-render').dataset.renderer==='webgl2');
  await p.screenshot({path:'artifacts/atelier/product-project-'+viewport.width+'.png'});
  await p.locator('#product-materials').click();await p.locator('#integrated-material-dialog').waitFor({state:'visible'});assert.ok(await p.locator('#base-material').count());await p.locator('#integrated-material-dialog form button').click();
  const chooser=p.waitForEvent('filechooser');await p.locator('#product-ocr').click();const fc=await chooser;await fc.setFiles({name:'material.txt',mimeType:'text/plain',buffer:Buffer.from('125 Hz 0,25\n250 Hz 0,50')});
  await p.waitForFunction(()=>document.querySelector('[data-kind=data]').shadowRoot.getElementById('raw-text').value.includes('125 Hz'));
  // A bare frequency/value pair has no established absorption context.
  await p.waitForFunction(()=>document.querySelector('[data-kind=data]').shadowRoot.getElementById('scan-summary').textContent.includes('0 frequentieband(en)'));
  assert.equal(await p.locator('#alpha-125').inputValue(),'');
  await p.locator('#product-data-dialog>div form button').click();
  const explicitChooser=p.waitForEvent('filechooser');await p.locator('#product-ocr').click();await (await explicitChooser).setFiles({name:'absorption.txt',mimeType:'text/plain',buffer:Buffer.from('Frequency (Hz) Absorption\n125 Hz 0,25\n250 Hz 0,50')});
  await p.waitForFunction(()=>document.querySelector('[data-kind=data]').shadowRoot.getElementById('alpha-125').value==='0,25');
  assert.equal(await p.locator('#alpha-250').inputValue(),'0,5');
  assert.equal(await p.locator('#check-125').isChecked(),false);
  if(viewport.width===1440){
   const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=1400;c.height=500;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='72px Arial';g.fillText('Frequency (Hz) Absorption',60,90);g.fillText('125 Hz 0.25',90,220);g.fillText('250 Hz 0.50',90,350);return c.toDataURL('image/png').split(',')[1];});
   await p.evaluate(()=>document.querySelector('[data-kind=data]').shadowRoot.getElementById('ocr-language').value='eng');
   const imageChooser=p.waitForEvent('filechooser');await p.locator('#product-data-dialog>div form button').click();await p.locator('#product-ocr').click();await (await imageChooser).setFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
   await p.locator('#doc-status').getByText(/OCR voltooid|Niet gelukt:/).waitFor({timeout:120000,state:'attached'});assert.match(await p.locator('#doc-status').textContent(),/OCR voltooid/);
   assert.match(await p.locator('#raw-text').inputValue(),/125\s+Hz\s+0[.,]25/i);
   assert.equal(await p.locator('#alpha-125').inputValue(),'0,25');
   assert.equal(await p.locator('#check-125').isChecked(),false);
   assert.match(await p.locator('#material-method').inputValue(),/OEM 0/);
  }
  await p.locator('#product-data-dialog>div form button').click();
  await p.locator('#scene-select').click();await p.locator('#scene-reference').click();await check();
  assert.ok(await p.locator('#listen-tab').isEnabled());assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  await ctx.close();console.log('Unified product passed',viewport.width,viewport.height);
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
