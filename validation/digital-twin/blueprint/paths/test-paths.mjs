import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const target=pathToFileURL(resolve(process.argv[2]||'artifacts/blueprint-output/geluidsroutes.html')).href;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
async function set(page,t) {
  await page.locator('#scrub').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}));},String(t));
}
try {
 for(const [width,height] of [[1440,900],[390,844],[667,375],[320,460]]){
  const page=await browser.newPage({viewport:{width,height}});
  const remote=[],errors=[];
  page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(target);
  assert.equal(await page.locator('#pathA option').count(),13);
  assert.equal(await page.locator('#pathB option').count(),20);
  assert.equal(await page.locator('#pathA option').filter({hasText:/^Direct/}).count(),0);
  assert.equal(await page.locator('#pathB option').filter({hasText:/^Direct/}).count(),1);
  await page.locator('#pathA').selectOption({label:'Stopt bij scherm · 5,54 ms'});
  await page.locator('#pathB').selectOption({label:'Direct · 11,66 ms'});
  await set(page,12);
  assert.match(await page.locator('#blocked .pathinfo').textContent(),/1,90 m · 5,54 ms tot het scherm/);
  assert.match(await page.locator('#moved .pathinfo').textContent(),/4,00 m · 11,66 ms tot het meetpunt/);
  assert.match(await page.locator('#clock').textContent(),/^12,00/);
  const x = await page.locator('.plot > line[stroke="#fbfbff"]').evaluateAll(es=>es.map(e=>e.getAttribute('x1')));
  assert.equal(x.length,2);assert.equal(x[0],x[1]);
  await page.getByRole('button',{name:'Speel puls af'}).click();
  await page.waitForFunction(()=>Number(document.querySelector('#scrub').value)>12.5);
  await page.getByRole('button',{name:'Pauze'}).click();
  await page.getByRole('button',{name:'Opnieuw'}).click();
  assert.equal(await page.locator('#scrub').inputValue(),'0');
  await page.locator('#pathA').selectOption('early');await page.locator('#pathB').selectOption('early');
  if(width===1440&&process.env.PREVIEW){await set(page,11.3);await page.screenshot({path:process.env.PREVIEW});}
  const sizes=await page.evaluate(()=>[document.documentElement.scrollHeight,innerHeight,
    document.documentElement.scrollWidth,innerWidth,document.querySelector('footer').getBoundingClientRect().bottom]);
  assert.ok(sizes[0]<=sizes[1] && sizes[2]<=sizes[3] && sizes[4]<=sizes[1],String(sizes));
  assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('4/4: bron- en meetpuntpaden, blokkade, gedeelde cursor, afspelen en geen netwerkverkeer.');
} finally { await browser.close(); }
