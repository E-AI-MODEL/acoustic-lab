import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {pathToFileURL} from "node:url";
import {writeFile} from "node:fs/promises";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||"playwright");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,
  args:["--no-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]});
const output=[];
try{
  for(const [width,height] of [[1440,900],[390,844],[667,375],[320,460]]){
    const p=await browser.newPage({viewport:{width,height},reducedMotion:"reduce",hasTouch:width===390});
    const errors=[],network=[];
    p.on("pageerror",e=>errors.push(String(e)));
    p.on("request",r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
    await p.addInitScript(()=>{
      window.started=[];
      const original=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        original.apply(this,args);const v=this.buffer.getChannelData(0);
        let peak=0,energy=0,sum=0;
        for(let i=0;i<v.length;i++){peak=Math.max(peak,Math.abs(v[i]));energy+=v[i]*v[i];sum+=v[i]*i}
        window.started.push({peak,energy,sum,duration:this.buffer.duration,rate:this.buffer.sampleRate});
      };
    });
    await p.goto(pathToFileURL(process.argv[2]).href);
    const canvas=p.locator("canvas"),offset=p.getByRole("slider",{name:"Scherm opzij"});
    const calculate=p.getByRole("button",{name:"Bereken geluid"});
    const listen=p.locator("#listen-current");
    const status=p.locator("#listen-state");
    await canvas.waitFor();
    await p.getByRole("button",{name:"Luisteren",exact:true}).click();
    assert.equal(await listen.isEnabled(),false);
    await calculate.click();
    await listen.waitFor();
    await p.waitForFunction(()=>!document.getElementById("listen-current").disabled);
    const first=await calculate.getAttribute("data-solve-sha");
    const reference=await calculate.getAttribute("data-reference-sha");
    const cold=Number(await calculate.getAttribute("data-solve-ms"));
    assert.equal(first,reference);
    assert.equal(await calculate.getAttribute("data-solve-direct"),"0");
    assert.match(await status.textContent(),/Geen onbelemmerd direct pad/);
    await p.getByRole("button",{name:"Ruimte",exact:true}).click();
    if(width===1440){
      const r=await canvas.boundingBox();
      const pageY=r.y+r.height/2;
      const half=Math.max(3.61,4.76/(r.width/r.height));
      await p.mouse.move(r.x+r.width/2,pageY);
      await p.mouse.down();
      await p.mouse.move(r.x+r.width/2,pageY+1.25*r.height/(2*half),{steps:7});
      await p.mouse.up();
    }else{
      await offset.focus();await offset.press("End");
      for(let i=0;i<10;i++)await offset.press("ArrowLeft");
    }
    const cm=Number(await offset.inputValue());
    assert.ok(cm>=123&&cm<=127,cm);
    assert.equal(await canvas.getAttribute("data-shift-cm"),String(cm));
    assert.equal(await listen.isEnabled(),false);
    assert.match(await status.textContent(),/opnieuw/);
    const geometry=await p.evaluate(cm=>{
      const m=JSON.parse(document.getElementById("meta").textContent);
      for(const i of m.listening.panelTriangles)for(const v of Object.values(m.listening.solver.room.mesh.Triangles[i]))v.Y-=cm/100;
      return JSON.stringify(m.listening.solver);
    },cm);
    const expected=createHash("sha256").update(geometry).digest("hex");
    await p.getByRole("button",{name:"Luisteren",exact:true}).click();
    await p.getByRole("button",{name:"Bekijk in 3D"}).click();
    assert.equal(await canvas.getAttribute("data-shift-cm"),String(cm));
    assert.equal(await p.getByRole("button",{name:"Geluidsgolven"}).isEnabled(),false);
    await calculate.click();
    await p.waitForFunction(()=>!document.getElementById("listen-current").disabled);
    const warm=Number(await calculate.getAttribute("data-solve-ms"));
    assert.equal(await calculate.getAttribute("data-solve-sha"),expected);
    assert.equal(await calculate.getAttribute("data-reference-sha"),reference);
    assert.notEqual(expected,first);
    assert.equal(await calculate.getAttribute("data-solve-direct"),"1");
    assert.match(await status.textContent(),/Direct geluid na 11,66 ms/);
    await p.getByRole("button",{name:"Luister A"}).click();
    await p.waitForFunction(()=>window.started.length===1);
    await listen.click();
    await p.waitForFunction(()=>window.started.length===2);
    const [a,b]=await p.evaluate(()=>window.started);
    for(const result of [a,b]){
      assert.ok(result.peak>0&&result.peak<=.501);
      assert.equal(result.rate,24000);assert.equal(result.duration,1.36);
    }
    assert.notEqual(a.sum,b.sum);
    await p.getByRole("button",{name:"Stop",exact:true}).click();
    assert.equal(await p.getByRole("button",{name:"Stop",exact:true}).isEnabled(),false);
    // Stale output cannot reappear when geometry changes while a compute is queued.
    await p.evaluate(()=>{
      document.getElementById("calculate").click();
      const f=document.getElementById("offset");f.value="87";f.dispatchEvent(new Event("input"));
    });
    await p.waitForFunction(()=>!document.getElementById("calculate").disabled);
    assert.equal(await listen.isEnabled(),false);
    assert.match(await status.textContent(),/opnieuw/);
    const layout=await p.evaluate(()=>({h:innerHeight,total:document.documentElement.scrollHeight,
      footer:document.querySelector("footer").getBoundingClientRect().bottom,canvas:document.querySelector("canvas").getBoundingClientRect().height}));
    assert.equal(layout.h,layout.total);assert.ok(layout.footer<=height,JSON.stringify(layout));assert.ok(layout.canvas>=120,JSON.stringify(layout));
    if(width===1440||width===390)await p.screenshot({path:"/tmp/ac-studio/listening-"+width+".png"});
    assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
    output.push({viewport:[width,height],adjustmentCm:cm,coldSecondSolveMs:cold,warmSecondSolveMs:warm,AudioA:a,AudioEdited:b,
      inputSHA:expected,directDelayMs:11.66,directEvents:{A:0,edit:1},networkRequests:network.length,staleResultBlocked:true});
    console.log(JSON.stringify(output.at(-1)));
    await p.close();
  }
}finally{await browser.close();}
if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(output,null,2)+"\n");
