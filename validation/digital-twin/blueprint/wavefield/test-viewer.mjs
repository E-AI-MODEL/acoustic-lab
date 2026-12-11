import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM || undefined,
  args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
  const path=pathToFileURL(process.argv[2]).href;
  for(const [width,height] of [[1440,900],[390,844],[667,375],[320,460]]){
    const page=await browser.newPage({viewport:{width,height}});
    const errors=[], external=[];
    page.on("pageerror",err=>errors.push(err.message));
    page.on("request",r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
    await page.goto(path);
    await page.waitForFunction(()=>!document.querySelector("#play").disabled);
    const canvases=async()=>await page.locator("canvas").evaluateAll(els=>els.map(e=>e.toDataURL()));
    const start=await canvases();
    const slider=page.getByRole("slider");
    await slider.focus();
    await slider.press("End");
    await slider.press("ArrowLeft");
    assert.match(await page.locator("#clock").textContent(),/39,8 ms/);
    const late=await canvases();
    assert.notEqual(late[0],start[0]);assert.notEqual(late[1],start[1]);assert.notEqual(late[0],late[1]);
    await page.getByText("Wat zie ik?",{exact:true}).click();
    assert.equal(await page.locator("#trace polyline").count(),2);
    assert.ok(await page.locator("aside").isVisible());
    await page.getByText("Wat zie ik?",{exact:true}).click();
    await page.getByRole("button",{name:"Begin"}).click();
    assert.deepEqual(await canvases(),start);
    await page.getByRole("button",{name:"Afspelen"}).click();
    await page.waitForFunction(()=>document.querySelector("#pos").valueAsNumber>1);
    await page.getByRole("button",{name:"Pauze"}).click();
    const value=await slider.inputValue();
    await page.waitForTimeout(90);
    assert.equal(await slider.inputValue(),value);
    const fit=await page.evaluate(()=>({
      page:document.documentElement.scrollHeight,h:innerHeight,
      footer:document.querySelector("footer").getBoundingClientRect().bottom,
      rendered:[...document.querySelectorAll("canvas")].map(e=>e.getBoundingClientRect().height)
    }));
    assert.equal(fit.page,fit.h);assert.ok(fit.footer<=height);
    assert.ok(fit.rendered.every(h=>h>90));
    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
    await page.close();
    console.log(`${width}×${height}: synchronized scrubbing, start/reset/pause, pressure graph and no network/scroll`);
  }
} finally { await browser.close(); }
