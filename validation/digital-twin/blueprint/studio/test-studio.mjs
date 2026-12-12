import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
import {mkdir} from "node:fs/promises";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,
  args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
try{
  const cwd=process.argv[3]||"/tmp/ac-studio";await mkdir(cwd,{recursive:true});
  for(const [w,h] of [[1440,900],[390,844],[667,375],[320,460]]){
    const p=await browser.newPage({viewport:{width:w,height:h},reducedMotion:w===1440?"no-preference":"reduce"});
    const errors=[],network=[];
    p.on("pageerror",e=>errors.push(String(e)));
    p.on("request",r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
    await p.goto(pathToFileURL(process.argv[2]).href);
    const canvas=p.locator("canvas"), data=()=>canvas.evaluate(c=>c.toDataURL());
    await p.waitForFunction(()=>document.querySelector("canvas").dataset.mode==="plan");
    assert.ok(await p.locator("#mark-source").isVisible());
    assert.ok(await p.getByRole("button",{name:"Scherm 1 cm terug"}).isDisabled());
    await p.getByRole("button",{name:"Scherm 1 cm opzij"}).click();
    assert.equal(await canvas.getAttribute("data-shift-cm"),"1");
    await p.getByRole("button",{name:"Scherm 1 cm terug"}).click();
    assert.equal(await canvas.getAttribute("data-shift-cm"),"0");
    const plan=await data();
    assert.ok(plan.length>2000);
    if(w===1440)await p.screenshot({path:cwd+"/01-plan.png"});
    await p.getByRole("button",{name:"Bekijk in 3D"}).click();
    if(w===1440){
      await p.waitForFunction(()=>document.querySelector("canvas").dataset.mode==="build");
      await p.waitForTimeout(875);assert.notEqual(await data(),plan);
      await p.screenshot({path:cwd+"/02-opbouw.png"});
    }
    await p.waitForFunction(()=>document.querySelector("canvas").dataset.mode==="room");
    assert.equal(await p.locator("#mark-source").isVisible(),false);
    const room=await data();
    assert.notEqual(room,plan);
    if(w===1440)await p.screenshot({path:cwd+"/03-overzicht.png"});
    if(w===390)await p.screenshot({path:cwd+"/mobiel.png"});
    await canvas.focus();const direction=await canvas.getAttribute("data-az");
    await canvas.press("ArrowRight");assert.notEqual(await canvas.getAttribute("data-az"),direction);
    await p.getByRole("button",{name:"Ooghoogte"}).click();
    assert.equal(await canvas.getAttribute("data-view"),"eye");
    const inside=await data();assert.notEqual(inside,room);
    if(w===1440)await p.screenshot({path:cwd+"/04-ooghoogte.png"});
    await p.getByRole("button",{name:"Overzicht"}).click();
    assert.equal(await data(),room);
    await p.getByRole("button",{name:"Geluidsgolven"}).click();
    await p.locator("#wavebar").waitFor({state:"visible"});
    assert.equal(await p.locator("#room-panel").isVisible(),false);
    assert.ok(await p.getByRole("button",{name:"B · Opzij"}).isVisible());
    assert.equal(await canvas.getAttribute("data-wave-view"),"front");
    assert.ok((await canvas.getAttribute("data-front-triangles")).split(",").every(n=>+n>0));
    assert.equal(await p.locator("#wave-clock").textContent(),"11,2 ms");
    const slider=p.getByRole("slider",{name:"Tijd"});
    await slider.focus();await slider.press("End");await slider.press("ArrowLeft");
    assert.equal(await p.locator("#ms").textContent(),"39,2 ms");
    const a=await data();assert.notEqual(a,room);
    await p.getByRole("button",{name:"B · Opzij"}).click();
    assert.equal(await p.locator("#ms").textContent(),"39,2 ms");
    const b=await data();assert.notEqual(a,b);
    await p.getByRole("button",{name:"Horizontale snede"}).click();
    await p.getByRole("button",{name:"Verticale snede"}).click();
    const vert=await data();assert.notEqual(vert,b);
    await p.getByRole("slider",{name:"Diepte"}).press("ArrowRight");assert.notEqual(await data(),vert);
    if(w===1440)await p.screenshot({path:cwd+"/05-snededruk.png"});
    await p.getByRole("button",{name:"Model",exact:true}).click();
    assert.ok(await p.getByRole("dialog",{name:"Over dit model"}).isVisible());
    await p.getByRole("button",{name:"Sluiten"}).click();
    assert.equal(await p.getByRole("dialog").count(),0);
    const layout=await p.evaluate(()=>({h:innerHeight,full:document.documentElement.scrollHeight,
      footer:document.querySelector("footer").getBoundingClientRect().bottom,
      vis:document.querySelector("canvas").getBoundingClientRect().height}));
    assert.equal(layout.h,layout.full);assert.ok(layout.footer<=h,JSON.stringify(layout));assert.ok(layout.vis>=120,JSON.stringify(layout));
    await p.getByRole("button",{name:"Terug naar 2D"}).click();
    assert.equal(await canvas.getAttribute("data-mode"),"plan");
    assert.equal(await p.locator("#b").getAttribute("aria-pressed"),"true");
    await p.getByRole("button",{name:"Geluidsgolven"}).click();
    await p.locator("#wavebar").waitFor({state:"visible"});
    assert.equal(await canvas.getAttribute("data-mode"),"room");
    await p.locator("#time").fill("0");
    await p.getByRole("button",{name:"3D-golffronten"}).click();
    assert.equal(await canvas.getAttribute("data-front-triangles"),"0,0");
    await p.getByRole("button",{name:"Speel golf af"}).click();
    await p.waitForFunction(()=>+document.querySelector("canvas").dataset.waveFrame>=9);
    assert.ok((await canvas.getAttribute("data-front-triangles")).split(",").some(n=>+n>0));
    await p.getByRole("button",{name:"Speel golf af"}).click();
    assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
    console.log(`${w}×${h}: selection, 2D→3D, orbit, eye level, same time A/B, adjustable pressure plane, return; offline/no scroll`);
    await p.close();
  }
}finally{await browser.close();}
