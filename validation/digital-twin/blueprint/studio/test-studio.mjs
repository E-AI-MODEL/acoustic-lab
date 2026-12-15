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
    const cmp=p.getByRole("button",{name:"Vergelijk A/B"});
    await cmp.click();
    assert.equal(await cmp.getAttribute("aria-pressed"),"true");
    assert.equal(await p.locator("#stage").getAttribute("data-compare"),w===1440?"side":"stack");
    assert.ok(await p.locator("#compare-labels").isVisible());
    const comparison=await data();
    assert.notEqual(comparison,b);
    await slider.press("ArrowLeft");
    assert.notEqual(await data(),comparison);
    assert.equal(await p.locator("#wave-clock").textContent(),"38,4 ms");
    await slider.press("ArrowRight");
    await cmp.click();
    assert.equal(await canvas.getAttribute("data-wave-setup"),"1");
    assert.equal(await data(),b);
    await p.getByRole("button",{name:"Horizontale snede"}).click();
    await p.getByRole("button",{name:"Verticale snede"}).click();
    const vert=await data();assert.notEqual(vert,b);
    await p.getByRole("slider",{name:"Diepte"}).press("ArrowRight");assert.notEqual(await data(),vert);
    if(w===1440)await p.screenshot({path:cwd+"/05-snededruk.png"});
    await cmp.click();
    assert.notEqual(await data(),vert);
    await cmp.click();
    await p.getByRole("button",{name:"Model",exact:true}).click();
    assert.ok(await p.getByRole("dialog",{name:"Over dit model"}).isVisible());
    await p.getByRole("button",{name:"Sluiten"}).click();
    assert.equal(await p.getByRole("dialog").count(),0);
    const layout=await p.evaluate(()=>({h:innerHeight,full:document.documentElement.scrollHeight,
      footer:document.querySelector("footer").getBoundingClientRect().bottom,
      vis:document.querySelector("canvas").getBoundingClientRect().height}));
    assert.equal(layout.h,layout.full);assert.ok(layout.footer<=h,JSON.stringify(layout));assert.ok(layout.vis>=120,JSON.stringify(layout));
    const probe=p.getByRole("button",{name:"Meetpunt",exact:true});
    await probe.click();
    assert.ok(await p.locator("#receiver-panel").isVisible());
    assert.match(await p.locator("#probe-mark-a").textContent(),/14,8 ms/);
    assert.match(await p.locator("#probe-mark-b").textContent(),/13,2 ms/);
    await slider.fill("19");
    assert.equal(await canvas.getAttribute("data-wave-frame"),"19");
    assert.equal(await p.locator("#receiver-plot").getAttribute("data-index"),"38");
    assert.equal(await p.locator("#trace-clock").getAttribute("x1"),"136.8");
    const chosen=await p.evaluate(()=>{
      const point=JSON.parse(document.getElementById("meta").textContent).wave.receiver;
      const max=Math.max(...point.traces.flatMap(x=>x.pressure.map(Math.abs)));
      return point.traces.map(x=>35-x.pressure[38]/max*29);
    });
    for(const [i,key] of ["a","b"].entries())
      assert.ok(Math.abs(+(await p.locator("#probe-"+key).getAttribute("cy"))-chosen[i])<1e-10);
    await cmp.click();assert.equal(await p.locator("#receiver-plot").getAttribute("data-index"),"38");
    const plot=await p.locator("#receiver-plot").boundingBox();
    await p.mouse.click(plot.x+plot.width/2,plot.y+plot.height/2);
    assert.equal(await p.locator("#ms").textContent(),"20,0 ms");
    assert.equal(await p.locator("#receiver-plot").getAttribute("data-index"),"50");
    await cmp.click();
    if(w===390)await p.screenshot({path:cwd+"/06-meetpunt.png"});
    const plotLayout=await canvas.boundingBox();
    assert.ok(plotLayout.height>=95,JSON.stringify(plotLayout));
    assert.equal(await p.evaluate(()=>document.documentElement.scrollHeight),h);
    await probe.click();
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
    const menu=await p.evaluate(()=>{
      const view=document.querySelector("#stage").getBoundingClientRect();
      const bounds=["probe-toggle","toggle","angle","eye"].map(id=>document.getElementById(id).getBoundingClientRect());
      const nav=[...document.querySelectorAll("nav.modes button")];
      return {view:view.toJSON(),bounds:bounds.map(b=>b.toJSON()),viewport:[innerWidth,innerHeight],within:bounds.every(b=>b.left>=view.left&&b.right<=view.right&&b.top>=view.top&&b.bottom<=view.bottom),
        readable:nav.every(b=>b.scrollWidth<=b.clientWidth+1), icons:nav.every(b=>b.querySelector("svg")),
        selection:nav.filter(b=>b.getAttribute("aria-pressed")==="true").map(b=>b.id),clickable:bounds.every((b,i)=>!!document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest("button"))};
    });
    assert.ok(menu.within&&menu.readable&&menu.icons&&menu.clickable,JSON.stringify(menu));
    assert.deepEqual(menu.selection,["sound"]);
    assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
    console.log(`${w}×${h}: selection, 2D→3D, orbit, eye level, same time A/B, adjustable pressure plane, return; offline/no scroll`);
    await p.close();
  }
}finally{await browser.close();}
