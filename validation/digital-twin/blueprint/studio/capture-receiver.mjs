import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
import {mkdir} from "node:fs/promises";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,
  args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try {
  const dir=process.argv[3];await mkdir(dir,{recursive:true});
  const p=await browser.newPage({viewport:{width:414,height:810},hasTouch:true,reducedMotion:"reduce"});
  const errors=[];p.on("pageerror",e=>errors.push(String(e)));
  await p.goto(pathToFileURL(process.argv[2]).href);
  const click=id=>p.locator("#"+id).click();
  let i=0;
  const shot=()=>p.screenshot({path:dir+"/"+String(i++).padStart(3,"0")+".png",animations:"disabled"});
  await click("sound");
  await p.locator("#wavebar").waitFor({state:"visible"});
  await click("probe-toggle");
  await click("compare");
  await p.locator("#time").fill("19");
  await p.screenshot({path:dir+"/meetpunt.png"});
  for(let frame=10;frame<=29;frame++){await p.locator("#time").fill(String(frame));await shot();}
  await click("compare");await click("axis");
  for(let frame=10;frame<=29;frame++){await p.locator("#time").fill(String(frame));await shot();}
  if(errors.length)throw Error(errors.join("\n"));
  console.log(`${i} browserframes uit de berekende drukdata`);
} finally {await browser.close();}
