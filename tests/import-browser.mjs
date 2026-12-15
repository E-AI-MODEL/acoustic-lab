import {pane,settings,assertFrame} from './frame-helpers.mjs';
import {clickTab,revealTab} from './frame-helpers.mjs';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('dist');
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.wasm':'application/wasm','.gz':'application/gzip','.png':'image/png','.bcmap':'application/octet-stream','.ttf':'font/ttf','.otf':'font/otf','.pfb':'application/octet-stream'};
const server=createServer(async(req,res)=>{try{let path=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(path===root)path=resolve(root,'index.html');if(!path.startsWith(root+sep))throw Error('invalid path');const data=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end('Not found');}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/';
const catalog='https://api.pdok.nl/kadaster/3d-geluid/ogc/v1/collections?f=json';
const polygon={type:'FeatureCollection',features:[{type:'Feature',geometry:{type:'Polygon',coordinates:[[[4.4,51.9],[4.41,51.9],[4.41,51.91],[4.4,51.9]]]},properties:{height:7}}]};
let browser;
try{
 browser=await chromium.launch();await mkdir('artifacts',{recursive:true});
 // Synthetic fixtures only, not claims about real product data.
 const fixture=await browser.newPage();
 await fixture.setContent('<html><body style="font:24px Arial"><p>Frequency (Hz) Absorption</p><p>125 0.10</p><p>250 0.35</p><p>width: 450 cm</p></body></html>');
 const pdf=await fixture.pdf({format:'A4'});await fixture.close();
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  const context=await browser.newContext({viewport,acceptDownloads:true});const outside=[],errors=[];let pdokRequests=0;
  await context.route('**/*',async route=>{
   const url=route.request().url();
   if(url===catalog){pdokRequests++;assert.equal(route.request().method(),'GET');assert.equal(route.request().postData(),null);return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({collections:[{id:'gebouwen',title:'Gebouwen (testfixture)',description:'Mock metadata'},{id:'bodemvlakken',title:'Bodemvlakken'},{id:'tin',title:'TIN'}]})});}
   if(url.startsWith(base)||url.startsWith('blob:')||url.startsWith('data:'))return route.continue();
   outside.push(url);return route.abort();
  });
  const page=await context.newPage();page.on('pageerror',e=>{errors.push(String(e));console.log('Page error:',String(e));});page.on('console',m=>{if(m.type()==='error')console.log('Browser console:',m.text());});page.on('dialog',d=>d.accept());
  await page.goto(base+'data.html');await page.locator('#library-count').getByText(/6 van 6/).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'material library overflow');
  await page.locator('#search').fill('beton');assert.ok((await page.locator('#library-count').textContent()).includes('van 6'));
  await page.locator('#search').fill('');await page.screenshot({path:'artifacts/data-library-'+viewport.width+'.png',fullPage:true});
  await page.getByRole('tab',{name:'Documentimport'}).click();
  await page.locator('#doc-file').setInputFiles({name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from('Frequentie (Hz); absorptie\n125;0,1\n250;0,35\n500;0,4\n500;0,8\nbreedte: 450 cm')});
  await page.locator('#doc-status').getByText('Tekstbestand geopend.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Zoek kandidaatwaarden'}).click();
  assert.equal(await page.locator('#alpha-125').inputValue(),'0,1');assert.equal(await page.locator('#alpha-500').inputValue(),'');
  assert.ok((await page.locator('#scan-summary').textContent()).includes('1 conflict(en)'));assert.ok((await page.locator('#dimension-rows').textContent()).includes('4,5'));
  await pane(page,'review');await page.locator('#material-name').fill('Synthetische testwaarde');await page.locator('#material-config').fill('Uitsluitend testfixture');await page.locator('#material-locator').fill('Regels 2–3');
  await page.getByRole('button',{name:'Bewaar gecontroleerd materiaal'}).click();assert.ok((await page.locator('#save-status').textContent()).includes('Controleer'));
  await page.locator('#check-125').check();await page.locator('#check-250').check();await page.locator('#confirm-context').check();
  await page.getByRole('button',{name:'Bewaar gecontroleerd materiaal'}).click();assert.equal(await page.locator('#record-name').textContent(),'Synthetische testwaarde');
  assert.ok((await page.locator('#library-count').textContent()).includes('7 van 7'));
  await settings(page);const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Bewaar eigen records'}).click();const saved=await readFile(await (await dl).path(),'utf8');const lib=JSON.parse(saved);
  assert.equal(lib.records.length,1);assert.equal(lib.records[0].bands.length,2);assert.equal(lib.records[0].provenance.sha256.length,64);
  await page.reload();await page.locator('#library-count').getByText(/7 van 7/).waitFor();
  await page.locator('#library-file').setInputFiles({name:'materials.json',mimeType:'application/json',buffer:Buffer.from(saved)});await page.locator('#feedback').getByText('Eigen bibliotheek geopend.').waitFor();
  await page.getByRole('tab',{name:'Documentimport'}).click();await page.locator('#doc-file').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:pdf});
  await page.locator('#doc-status').getByText(/Tekst van pagina 1 uitgelezen/).waitFor({timeout:60000});
  assert.ok((await page.locator('#raw-text').inputValue()).includes('125'));
  await page.getByRole('button',{name:'Zoek kandidaatwaarden'}).click();assert.equal(await page.locator('#alpha-125').inputValue(),'0,1');assert.equal(await page.locator('#alpha-250').inputValue(),'0,35');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'document import overflow');
  await page.screenshot({path:'artifacts/data-import-'+viewport.width+'.png',fullPage:true});
  if(viewport.width===1440){
   await page.getByRole('button',{name:'Toon pagina'}).click();await page.locator('#doc-status').getByText(/Pagina 1 weergegeven/).waitFor({timeout:60000});
   assert.ok(await page.locator('#preview').evaluate(c=>c.width>500&&c.height>500));
   // Render a clean image in the browser to exercise the actual legacy OCR engine.
   const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=1400;c.height=500;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,c.width,c.height);g.fillStyle='black';g.font='72px Arial';g.fillText('125 Hz 0.25',90,150);g.fillText('250 Hz 0.50',90,275);return c.toDataURL('image/png').split(',')[1];});
   const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Camera en OCR'}).click();await (await chooser).setFiles({name:'fixture.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});try{await page.locator('#doc-status').getByText(/Afbeelding lokaal geopend|Niet gelukt:/).waitFor({timeout:30000});assert.match(await page.locator('#doc-status').textContent(),/Afbeelding lokaal geopend/);}catch(e){console.log('Image import status:',await page.locator('#doc-status').textContent());await page.screenshot({path:'artifacts/image-import-error.png',fullPage:true});throw e;}
   await page.locator('#ocr-language').selectOption('eng');await page.getByRole('button',{name:'Lees beeld (klassieke OCR)'}).click();
   try{await page.locator('#doc-status').getByText(/OCR voltooid|Niet gelukt:/).waitFor({timeout:120000});assert.match(await page.locator('#doc-status').textContent(),/OCR voltooid/);}catch(e){console.log('OCR status:',await page.locator('#doc-status').textContent());await page.screenshot({path:'artifacts/ocr-error.png',fullPage:true});throw e;}
   const recognized=await page.locator('#raw-text').inputValue();assert.match(recognized,/125\s+Hz\s+0[.,]25/i);assert.match(recognized,/250\s+Hz\s+0[.,]50/i);
   assert.ok((await page.locator('#material-method').inputValue()).includes('OEM 0'));
   await page.locator('#preview-tools details summary').click();for(const [id,value] of [['ax','0'],['ay','0'],['bx','300'],['by','400'],['known-distance','5']])await page.locator('#'+id).fill(value);
   await page.getByRole('button',{name:'Bereken schaal'}).click();assert.ok((await page.locator('#calibration-result').textContent()).includes('0,01 m/px'));
   await page.screenshot({path:'artifacts/data-ocr-'+viewport.width+'.png',fullPage:true});
  }
  await clickTab(page,'Omgevingsdata');assert.equal(pdokRequests,0);
  await page.getByRole('button',{name:'Haal actuele collecties op'}).click();await page.locator('#pdok-status').getByText(/3 collecties opgehaald/).waitFor();assert.equal(pdokRequests,1);
  await pane(page,'geo');await page.locator('#geo-file').setInputFiles({name:'fixture.geojson',mimeType:'application/geo+json',buffer:Buffer.from(JSON.stringify(polygon))});await page.locator('#geo-status').getByText(/lokaal gelezen/).waitFor();assert.equal(await page.locator('#geo-preview path').count(),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'geometry overflow');await page.screenshot({path:'artifacts/data-geodata-'+viewport.width+'.png',fullPage:true});
  await assertFrame(page);assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);await context.close();console.log('Data import user route passed:',viewport.width);
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));}
