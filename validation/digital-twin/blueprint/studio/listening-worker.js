"use strict";
let engine;
async function boot(encoded) {
  const packed=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate"));
  const wasm=await new Response(stream).arrayBuffer();
  const go=new Go();
  const {instance}=await WebAssembly.instantiate(wasm,go.importObject);
  go.run(instance).catch(err=>self.postMessage({fatal:String(err)}));
  if(typeof solveEarlyRoom!=="function")throw Error("De rekenmodule start niet.");
}
self.onmessage=async({data:{revision,cases,wasm}})=>{
  try{
    if(!engine)engine=boot(wasm);
    await engine;
    const results=[];
    for(const input of cases){
      const start=performance.now();
      const raw=JSON.parse(solveEarlyRoom(input));
      if(raw.error)throw Error(raw.error);
      const samples=Float32Array.from(raw.samples);
      results.push({...raw,samples,ms:performance.now()-start});
    }
    self.postMessage({revision,results},results.map(r=>r.samples.buffer));
  }catch(err){
    self.postMessage({revision,error:String(err)});
  }
};
