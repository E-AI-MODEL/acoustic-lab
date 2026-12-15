import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
const require = createRequire(import.meta.url);
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const target = pathToFileURL(resolve(process.argv[2] || 'artifacts/blueprint-output/lokaal01.html')).href;
const browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined,args:['--no-sandbox','--autoplay-policy=no-user-gesture-required']});
try {
 for(const [width,height] of [[1440,900],[390,844],[667,375],[320,460]]){
  const page=await browser.newPage({viewport:{width,height}});
  const remote=[],errors=[];
  page.on('request',req=>{if(/^https?:/.test(req.url()))remote.push(req.url());});
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(target);
  await page.locator('#scene').evaluate(im=>im.decode());
  assert.equal(await page.getByRole('button',{name:'A · Ertussen'}).getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'Luister naar A'}).click();
  await page.getByRole('status').filter({hasText:'Speelt A'}).waitFor();
  await page.getByRole('button',{name:'B · Opzij'}).click();
  await page.locator('#scene').evaluate(im=>im.decode());
  await page.getByRole('button',{name:'Luister naar B'}).click();
  await page.getByRole('status').filter({hasText:'Speelt B'}).waitFor();
  await page.getByRole('button',{name:'Plattegrond'}).click();
  await page.locator('#scene').evaluate(im=>im.decode());
  assert.equal(await page.getByRole('button',{name:'Kies A of B'}).isDisabled(),true);
  const sizes=await page.evaluate(()=>[document.documentElement.scrollHeight,innerHeight,
    document.documentElement.scrollWidth,innerWidth,document.querySelector('footer').getBoundingClientRect().bottom]);
  assert.ok(sizes[0]<=sizes[1] && sizes[2]<=sizes[3] && sizes[4]<=sizes[1],String(sizes));
  assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
  await page.close();
 }
 console.log('4/4: vaste viewport, plattegrond, A/B-beeld, beide audios en geen netwerkverkeer.');
} finally { await browser.close(); }
