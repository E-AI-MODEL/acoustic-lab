import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile,mkdir } from 'node:fs/promises';
import { resolve,extname,sep } from 'node:path';
const root=resolve('dist');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(path===root)path=resolve(root,'index.html');if(!path.startsWith(root+sep))throw Error('invalid path');const data=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try {
  browser=await chromium.launch();
  await mkdir('artifacts',{recursive:true});
  for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
    const context=await browser.newContext({viewport,acceptDownloads:true});
    const page=await context.newPage();const errors=[];const outside=[];
    page.on('pageerror',e=>errors.push(String(e)));
    const url='http://127.0.0.1:'+server.address().port+'/';
    page.on('request',r=>{if(!r.url().startsWith(url)&&!r.url().startsWith('blob:'))outside.push(r.url());});
    await page.goto(url);await page.locator('#level').getByText('68,0 dB',{exact:true}).count();assert.equal(await page.locator('#level').textContent(),'68,0 dB');
    await page.screenshot({path:'artifacts/lab-'+viewport.width+'.png',fullPage:true});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
    await page.getByRole('button',{name:'Leg vast als referentie'}).click();
    await page.locator('#receiver-x').focus();await page.locator('#receiver-x').press('Home');for(let i=0;i<100;i++)await page.locator('#receiver-x').press('ArrowRight');
    assert.equal(await page.locator('#distance').textContent(),'8,0 m');
    await page.getByRole('button',{name:'Bekijk vergelijking'}).click();assert.equal(await page.locator('#delta').textContent(),'-6,0 dB');
    await page.screenshot({path:'artifacts/compare-'+viewport.width+'.png',fullPage:true});
    await page.reload();assert.equal(await page.locator('#distance').textContent(),'8,0 m');
    await page.getByRole('tab',{name:'Vergelijken'}).click();assert.equal(await page.locator('#delta').textContent(),'-6,0 dB');
    const download=page.waitForEvent('download');await page.getByRole('button',{name:'Exporteer project'}).click();const downloaded=await download;const exportPath=await downloaded.path();const saved=await readFile(exportPath,'utf8');assert.equal(JSON.parse(saved).scene.receiver.x,10);
    await page.locator('#import-file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.getByRole('status').filter({hasText:'Import niet gelukt'}).waitFor();assert.equal(await page.locator('#delta').textContent(),'-6,0 dB');
    await page.locator('#import-file').setInputFiles({name:'project.json',mimeType:'application/json',buffer:Buffer.from(saved)});await page.getByRole('status').filter({hasText:'Project geïmporteerd'}).waitFor();assert.equal(await page.locator('#distance').textContent(),'8,0 m');
    await page.getByRole('tab',{name:'Model & bronnen'}).focus();await page.keyboard.press('ArrowRight');assert.equal(await page.getByRole('tab',{name:'Ontwikkelstatus'}).getAttribute('aria-selected'),'true');
    await page.getByRole('tab',{name:'Onderzoeken'}).click();await page.locator('#receiver-x').focus();await page.locator('#receiver-x').press('Home');for(let i=0;i<20;i++)await page.locator('#receiver-x').press('ArrowRight');
    assert.equal(await page.locator('#level').textContent(),'—');assert.ok(await page.locator('#baseline').isDisabled());
    await page.getByRole('link',{name:'02 · Geluidsscherm'}).click();await page.waitForURL('**/barrier.html');
    await page.locator('#attenuation').waitFor();await page.locator('#frequency').selectOption('125');const low=await page.locator('#attenuation').textContent();
    await page.locator('#frequency').selectOption('1000');const high=await page.locator('#attenuation').textContent();
    assert.ok(parseFloat(high.replace(',','.'))>parseFloat(low.replace(',','.')));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'barrier horizontal overflow');
    await page.screenshot({path:'artifacts/barrier-'+viewport.width+'.png',fullPage:true});
    await page.getByRole('tab',{name:'Model & bronnen'}).click();assert.ok((await page.locator('#derivation').textContent()).includes('Fresnelgetal'));
    await page.getByRole('tab',{name:'Onderzoeken'}).click();await page.locator('#barrierHeightM').focus();await page.locator('#barrierHeightM').press('Home');assert.equal(await page.locator('#attenuation').textContent(),'—');assert.ok((await page.locator('#warning').textContent()).includes('zichtlijn'));
    await page.reload();assert.equal(await page.locator('#attenuation').textContent(),'—');await page.getByRole('button',{name:'Voorbeeld herstellen'}).click();assert.notEqual(await page.locator('#attenuation').textContent(),'—');
    assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);await context.close();
    console.log('Browser user route passed:',viewport.width);
  }
} finally {await browser?.close();await new Promise(r=>server.close(r));}
