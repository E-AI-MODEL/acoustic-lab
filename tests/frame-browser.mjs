import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {pane,settings,assertFrame} from './frame-helpers.mjs';
const root=resolve('dist'),types={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.json':'application/json','.js':'text/javascript'};
const server=createServer(async(req,res)=>{try{let path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(path===root)path=resolve(root,'index.html');if(!path.startsWith(root+sep))throw Error('invalid path');const data=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
let browser;
try{
 browser=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});await mkdir('artifacts',{recursive:true});
 for(const viewport of [{width:320,height:568},{width:844,height:390},{width:768,height:1024},{width:1440,height:900}]){
  const ctx=await browser.newContext({viewport}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  for(const name of ['index.html','barrier.html','spatial.html','room.html','data.html']){
   await page.goto(base+name);if(name==='room.html')await page.locator('#work-area').waitFor();if(name==='data.html')await page.locator('#library-count').getByText(/6 van 6/).waitFor();
   await assertFrame(page);assert.equal(await page.locator('.app-footer nav a').count(),4);assert.ok(await page.getByRole('link',{name:'Terug naar Acoustic Lab'}).isVisible());assert.equal(await page.locator('.frame-tabbar:not(.extras-open) [data-extra-tab][aria-selected=false]:visible').count(),0);assert.ok(await page.getByRole('button',{name:'Instellingen',exact:true}).isVisible());
   for(const tab of await page.locator('[role=tab]').all()){
    if(!await tab.isVisible())await page.getByRole('button',{name:'Meer',exact:true}).click();
    await tab.click();await assertFrame(page);
    const buttons=await page.locator('[role=tabpanel]:visible .pane-nav button:visible').all();
    for(const button of buttons){await button.click();await assertFrame(page);const active=page.locator('[role=tabpanel]:visible .app-pane[data-active=true]');assert.equal(await active.count(),1);assert.ok(await active.isVisible());}
   }
   await settings(page);await page.locator('#settings-dialog').getByRole('button',{name:'Sluit instellingen'}).click();await assertFrame(page);
   if(name==='room.html'){await page.getByRole('tab',{name:'Opstelling'}).click();await page.locator('#layout-preset').selectOption('groups');await page.locator('#layout-preset-apply').click();await pane(page,'scene');await page.screenshot({path:'artifacts/fixed-room-'+viewport.width+'x'+viewport.height+'.png'});await assertFrame(page);
    await page.waitForFunction(()=>document.getElementById('layout-render').dataset.renderer==='webgl2');
    const geometry=await page.evaluate(()=>[...document.querySelectorAll('.layout-viewport')].map(v=>{const box=v.getBoundingClientRect(),node=v.querySelector('canvas:not([hidden]),svg:not([hidden])'),svg=node.getBoundingClientRect(),g=node.querySelector('g')?.getBoundingClientRect()||svg;return {width:svg.width,height:svg.height,boxBottom:box.bottom,svgBottom:svg.bottom,geometryTop:g.top,geometryBottom:g.bottom,svgTop:svg.top};}));
    for(const view of geometry){assert.ok(view.height>=(viewport.width===844?90:32)&&view.width>=90&&view.svgBottom<=view.boxBottom+1&&view.geometryTop>=view.svgTop-1&&view.geometryBottom<=view.svgBottom+1,'unclipped geometry: '+JSON.stringify(view));}
    await page.locator('#layout-3d').click();assert.ok(await page.locator('#layout-render').isVisible());await page.locator('#layout-both').click();}
  }
  await page.goto(base+'room.html');await page.getByRole('link',{name:'Terug naar Acoustic Lab'}).click();await page.waitForURL('**/home.html');
  assert.equal(await page.locator('.tiles a').count(),4);assert.ok(await page.evaluate(()=>{window.scrollTo(0,100);return scrollY===0&&document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth+1;}));
  await page.screenshot({path:'artifacts/home-'+viewport.width+'x'+viewport.height+'.png'});await page.getByRole('button',{name:'Over het lab'}).click();assert.ok(await page.locator('#about').isVisible());await page.getByRole('button',{name:'Sluiten'}).click();await page.getByRole('link',{name:'Eigen ruimte Plattegrond, 3D en foto’s'}).click();await page.waitForURL('**/room.html');await page.locator('#work-area').waitFor();await page.getByRole('link',{name:'Camera en OCR'}).click();await page.waitForURL('**/data.html#camera');assert.equal(await page.locator('#tab-import').getAttribute('aria-selected'),'true');assert.ok(await page.getByRole('button',{name:'Maak foto'}).isVisible());assert.equal(await page.locator('#camera-file').getAttribute('capture'),'environment');await assertFrame(page);
  assert.deepEqual(errors,[]);await ctx.close();console.log('Fixed viewport passed:',viewport.width,viewport.height);
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
