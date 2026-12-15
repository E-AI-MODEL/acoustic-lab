import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
import {mkdir} from "node:fs/promises";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,
  args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
  const path=process.argv[3];await mkdir(path,{recursive:true});
  const p=await browser.newPage({viewport:{width:720,height:900}});
  await p.clock.install();
  await p.clock.pauseAt(new Date(Date.now()+300));
  await p.goto(pathToFileURL(process.argv[2]).href);
  await p.clock.runFor(90);
  let frame=0;
  const shot=async n=>{
    for(let i=0;i<n;++i){
      await p.clock.runFor(84);
      await p.screenshot({path:`${path}/${String(frame++).padStart(3,"0")}.jpg`,quality:92,timeout:6000});
    }
  };
  await shot(10);
  await p.locator("#toggle").evaluate(b=>b.click());
  await shot(30);
  await p.locator("#eye").evaluate(b=>b.click());
  await shot(12);
  await p.locator("#angle").evaluate(b=>b.click());
  await p.locator("#sound").evaluate(b=>b.click());
  await p.locator("#wavebar").waitFor({state:"visible"});
  await p.locator("#axis").evaluate(b=>b.click());
  for(const k of [3,6,9,12,15,18,21,24,27,30]){
    await p.locator("#time").evaluate((b,t)=>{b.value=t;b.dispatchEvent(new Event("input"));},k);
    await shot(2);
  }
  await p.locator("#b").evaluate(b=>b.click());
  await shot(8);
}finally{await browser.close();}
