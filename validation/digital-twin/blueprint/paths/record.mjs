// Optional phone-friendly capture of the tested viewer. Frames are sampled on the same timeline.
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const [file,output]=process.argv.slice(2);
if(!file||!output)throw Error('Provide viewer and frame directory.');
await mkdir(output,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
try {
 const page=await browser.newPage({viewport:{width:1160,height:760}});
 await page.goto(pathToFileURL(resolve(file)).href);
 const duration=84;
 for(let i=0;i<duration;i++){
  const t=Math.max(0,Math.min(42,(i-5)/1.52));
  await page.locator('#scrub').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}));},String(t));
  await page.screenshot({path:join(output,String(i).padStart(3,'0')+'.jpg'),quality:91});
 }
}finally{await browser.close();}
