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
  const ctx=await browser.newContext({viewport,reducedMotion:'reduce',hasTouch:viewport.width<=390}),p=await ctx.newPage(),errors=[],external=[];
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
   // Test actual control and text bounds: hiding document overflow is not sufficient.
   const violations=await p.evaluate(()=>{
    const failures=[],rect=e=>e.getBoundingClientRect();
    const within=(a,b)=>a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
    const overlaps=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
    const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden';
    const viewport={left:0,top:0,right:innerWidth,bottom:innerHeight};
    const checkGroup=(elements,bounds)=>{
     const items=[...elements].filter(visible);
     for(const e of items){
      const box=rect(e);
      if(!within(box,bounds))failures.push((e.id||e.textContent)+' outside group: '+JSON.stringify(box.toJSON()));
      for(const node of e.querySelectorAll('span,svg')){
       if(!visible(node))continue;
       if(!within(rect(node),box))failures.push((e.id||e.textContent)+' clipped child');
      }
      const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);
      for(let node=walker.nextNode();node;node=walker.nextNode()){
       if(!node.textContent.trim()||!visible(node.parentElement))continue;
       const range=document.createRange();range.selectNodeContents(node);
       for(const r of range.getClientRects())if(!within(r,box))failures.push((e.id||e.textContent)+' clipped text: '+node.textContent);
      }
     }
     for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++)if(overlaps(rect(items[i]),rect(items[j])))failures.push((items[i].id||items[i].textContent)+' overlaps '+(items[j].id||items[j].textContent));
    };
    checkGroup(document.querySelectorAll('.product-header h1,.product-header button,#product-back'),viewport);
    const footer=document.querySelector('#acoustic-product footer');
    checkGroup(footer.querySelectorAll('button'),rect(footer));
    const roomPanel=document.getElementById('room-panel');
    if(visible(roomPanel)){
     checkGroup(roomPanel.querySelectorAll('#a,#b,#less,#more,#offset,#offset-m,.adjust label'),rect(roomPanel));
    }
    const host=document.querySelector('[data-kind=room]');
    if(visible(host)){
     const root=host.shadowRoot;
     for(const selector of ['.layout-toolbar','.layout-stage .view-switch','.pane-nav']){
      for(const group of root.querySelectorAll(selector))if(visible(group))checkGroup(group.querySelectorAll('button,select'),rect(host));
     }
    }
    return failures;
   });
   assert.deepEqual(violations,[],'Visible controls must fit without overlapping');
   assert.equal(p.url(),base+'product.html');
  };
  await check();
  await p.locator('#toggle').click();await p.waitForFunction(()=>document.getElementById('view').dataset.mode==='room');await check();
  await p.screenshot({path:'artifacts/atelier/product-reference-'+viewport.width+'.png'});
  await p.locator('#sound').click();await p.locator('#wavebar').waitFor({state:'visible'});await check();
  // Real touch input on compact mobile viewports; pointer input on larger ones.
  await p.locator('#eye').click();
  const camera=p.locator('#view'),oldPos=await camera.getAttribute('data-eye-position'),oldFrame=await camera.getAttribute('data-wave-frame');
  const move=p.getByRole('button',{name:'Loop vooruit',exact:true});
  if(viewport.width<=390)await move.tap();else await move.click();
  assert.notEqual(await camera.getAttribute('data-eye-position'),oldPos);
  assert.equal(await camera.getAttribute('data-wave-frame'),oldFrame);
  const controls=await p.evaluate(()=>{
   const stage=document.getElementById('stage').getBoundingClientRect();
   const elements=[...document.querySelectorAll('#eye-walk button,#view-tools button')].filter(e=>e.getClientRects().length);
   const bounds=elements.map(e=>({id:e.id||e.getAttribute('aria-label'),r:e.getBoundingClientRect()}));
   const outside=bounds.filter(({r})=>!(r.left>=stage.left-1&&r.top>=stage.top-1&&r.right<=stage.right+1&&r.bottom<=stage.bottom+1)).map(({id})=>id);
   const overlap=bounds.flatMap(({id,r},i)=>bounds.slice(i+1).filter(({r:b})=>Math.min(r.right,b.right)-Math.max(r.left,b.left)>1&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>1).map(b=>[id,b.id]));
   return {outside,overlap,stage:stage.toJSON(),bounds:bounds.map(({id,r})=>({id,rect:r.toJSON()}))};
  });
  await p.screenshot({path:'artifacts/atelier/product-eye-'+viewport.width+'.png'});
  assert.deepEqual({outside:controls.outside,overlap:controls.overlap},{outside:[],overlap:[]},JSON.stringify(controls));
  const badgeOverlap=await p.evaluate(()=>{
   const badge=document.getElementById('state'),clock=document.getElementById('wave-clock'),walk=[...document.querySelectorAll('#eye-walk button')];
   const shown=e=>e.getClientRects().length&&getComputedStyle(e).clipPath==='none';
   const crosses=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
   return [badge,clock].filter(shown).flatMap(e=>walk.filter(b=>crosses(e.getBoundingClientRect(),b.getBoundingClientRect())).map(b=>e.id+':'+b.getAttribute('aria-label')));
  });
  assert.deepEqual(badgeOverlap,[],'Visible scene labels must not be covered by walk controls');
  if(viewport.width<=390){
   const session=await ctx.newCDPSession(p),r=await camera.boundingBox(),x=Math.round(r.x+r.width*.72),y=Math.round(r.y+r.height*.42),yaw=await camera.getAttribute('data-eye-yaw');
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-28,y:y+8}]});
   await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   assert.notEqual(await camera.getAttribute('data-eye-yaw'),yaw);
   await session.detach();
  }
  await p.screenshot({path:'artifacts/atelier/product-eye-'+viewport.width+'.png'});
  await p.locator('#angle').click();assert.equal(await p.locator('#eye-walk').isVisible(),false);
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
