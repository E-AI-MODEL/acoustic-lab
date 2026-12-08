// All inputs are local File/ArrayBuffer/canvas values. No CDN or network services.
const asset=p=>new URL('./vendor/'+p,import.meta.url).href;
let pdfModule,tessPromise;
const loadingTasks=new WeakMap();
async function pdfApi(){
 if(!pdfModule){pdfModule=await import('./vendor/pdf/pdf.min.mjs');pdfModule.GlobalWorkerOptions.workerSrc=asset('pdf/pdf.worker.min.mjs');}
 return pdfModule;
}
export async function openPDF(bytes){
 const pdf=await pdfApi();
 const task=pdf.getDocument({data:new Uint8Array(bytes),isEvalSupported:false,enableXfa:false,disableAutoFetch:true,disableStream:true,disableRange:true,cMapUrl:asset('pdf/cmaps/'),cMapPacked:true,standardFontDataUrl:asset('pdf/standard_fonts/'),wasmUrl:asset('pdf/wasm/'),iccUrl:asset('pdf/iccs/'),useSystemFonts:true,stopAtErrors:true,maxImageSize:16000000});
 try{const doc=await task.promise;if(doc.numPages>100)throw Error('PDF telt meer dan 100 pagina’s. Splits het bestand eerst.');loadingTasks.set(doc,task);return doc;}catch(err){await task.destroy().catch(()=>{});throw err;}
}
export async function closePDF(doc){const task=loadingTasks.get(doc);if(task){loadingTasks.delete(doc);await task.destroy();}}
export async function readPDFPage(doc,pageNumber){
 const page=await doc.getPage(pageNumber);try{const text=await page.getTextContent({includeMarkedContent:false});let out='',lastY=null;
 for(const item of text.items){if(typeof item.str!=='string')continue;const y=item.transform?.[5];if(lastY!==null&&Number.isFinite(y)&&Math.abs(y-lastY)>3&&!out.endsWith('\n'))out+='\n';out+=item.str+(item.hasEOL?'\n':' ');lastY=Number.isFinite(y)?y:null;if(out.length>100000)throw Error('Pagina bevat te veel tekst.');}return out.trim();}finally{page.cleanup();}
}
export async function renderPDFPage(doc,pageNumber,canvas){
 const page=await doc.getPage(pageNumber);try{const v=page.getViewport({scale:1});const scale=Math.min(3,2400/Math.max(v.width,v.height));const viewport=page.getViewport({scale});
 canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await page.render({canvas,canvasContext:canvas.getContext('2d',{alpha:false}),viewport,background:'white'}).promise;}finally{page.cleanup();}
}
export async function decodeImage(file,canvas){
 const image=await createImageBitmap(file);try{if(image.width*image.height>40000000)throw Error('Afbeelding is te groot (maximaal 40 megapixels).');
 const scale=Math.min(1,2400/Math.max(image.width,image.height));canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);}finally{image.close();}
}
function tesseract(){
 if(!tessPromise)tessPromise=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=asset('ocr/tesseract.min.js');s.onload=()=>window.Tesseract?resolve(window.Tesseract):reject(Error('OCR-bibliotheek niet geladen.'));s.onerror=()=>reject(Error('Lokale OCR-bibliotheek ontbreekt.'));document.head.append(s);}).catch(e=>{tessPromise=null;throw e;});
 return tessPromise;
}
export async function classicOCR(canvas,lang,progress){
 if(!['nld','eng'].includes(lang))throw Error('OCR-taal niet beschikbaar.');
 const T=await tesseract();let worker;
 try{
 // OEM 0 only. No fallback or mode switch to LSTM.
 worker=await T.createWorker(lang,0,{legacyCore:true,legacyLang:true,workerBlobURL:false,cacheMethod:'none',workerPath:asset('ocr/worker.min.js'),corePath:asset('ocr/core/'),langPath:asset('ocr/lang'),logger:m=>progress?.(m.status,m.progress)});
 await worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'});
 const r=await worker.recognize(canvas);return {text:r.data.text,confidence:r.data.confidence,engine:'Tesseract.js 6.0.1 · OEM 0 · '+lang};
 }finally{if(worker)await worker.terminate();}
}
