import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.js':'text/javascript','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!path.startsWith(root+sep))throw Error('invalid path');res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(await readFile(path));}catch{res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 await mkdir('artifacts/atelier',{recursive:true});
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:1440,height:900}]){
  const ctx=await browser.newContext({viewport,reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[],external=[];
  p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url());});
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
  await p.locator('#product-data-dialog>div form button').click();
  await p.locator('#scene-select').click();await p.locator('#scene-reference').click();await check();
  assert.ok(await p.locator('#listen-tab').isEnabled());assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  await ctx.close();console.log('Unified product passed',viewport.width,viewport.height);
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
