// Assemble the product around the original, hash-verified atelier.
import {readFile,writeFile} from 'node:fs/promises';
const [source,output]=process.argv.slice(2);
if(!source||!output)throw Error('Usage: build-product.mjs atelier.html product.html');
let html=await readFile(source,'utf8');
function replace(a,b){if(!html.includes(a))throw Error('Product assembly marker missing: '+a);html=html.replace(a,b);}
replace('<title>Atelier voor akoestiek · Lokaal 01</title>','<title>Acoustic Lab</title><link rel="stylesheet" href="./product-shell.css">');
replace('<main class="app">','<main class="app" id="acoustic-product" data-scene="reference">');
const start=html.indexOf('<header><div class="atelier-identity">'),end=html.indexOf('</header>',start);
if(start<0||end<0)throw Error('Atelier header missing');
html=html.slice(0,start)+
 '<header class="product-header"><div class="product-brand"><a id="product-back" class="product-icon" href="/tools/science-observatory/" aria-label="Terug naar Science Observatory" title="Science Observatory"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7M8 12h13"/></svg></a><h1>Acoustic Lab</h1></div><div class="product-actions"><button id="scene-select" type="button" aria-haspopup="dialog">Voorbeeld</button><button id="product-settings" class="product-icon" type="button" aria-label="Instellingen en bronnen" title="Instellingen en bronnen"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/></svg></button></div></header>'+
 html.slice(end+9);
replace('<section class="stage">','<section class="stage" id="reference-stage">');
replace('</section>\n<footer>','</section><section id="project-stage" hidden aria-label="Eigen ruimte"></section>\n<footer>');
replace('<span>Ruimte</span></button>','<span>Bouwen</span></button>');
replace('<button id="listen-tab"','<button id="product-materials" type="button"><svg class="navmark" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h14v12H3zM3 8h14M7 8v8M13 8v8"/></svg><span>Materialen</span></button><button id="listen-tab"');
replace('<span id="sound-label">Geluidsgolven</span>','<span id="sound-label">Golven</span>');
replace('</nav>\n<div class="master">','</nav><div class="quick-actions"><button id="product-photo" type="button" disabled>Foto</button><button id="product-ocr" type="button" disabled>OCR</button></div>\n<div class="master">');
replace('if(location.pathname.includes("/tools/science-observatory/labs/akoestiek/app/"))document.querySelector(".atelier-back").href="../";','');
replace('</html>', '<dialog id="product-scene-dialog" class="product-dialog"><div class="product-dialog-head"><h2>Ruimte kiezen</h2><form method="dialog"><button>Sluiten</button></form></div><div class="product-dialog-body scene-options"><button id="scene-reference">Proeflokaal · 8 × 6 × 3 m</button><button id="scene-project" disabled>Mijn ruimte</button><p class="product-note">Golven en luisteren horen bij het doorgerekende proeflokaal. Voor eigen ruimten is er een statistisch nagalmmodel.</p></div></dialog><dialog id="product-tools-dialog" class="product-dialog"><div class="product-dialog-head"><h2>Instellingen en verdieping</h2><form method="dialog"><button>Sluiten</button></form></div><div class="product-dialog-body scene-options"><button id="product-project-settings">Project openen of bewaren</button><button id="product-library">Materiaalbibliotheek</button><button id="product-proofs">Afstand, afscherming en buiten</button><button id="product-model">Model, bronnen en licenties</button></div></dialog><dialog id="product-data-dialog" class="product-dialog product-wide"><div class="product-dialog-head"><h2>Documenten en materialen</h2><form method="dialog"><button>Sluiten</button></form></div><div id="product-data-host" class="component-host"></div></dialog><dialog id="product-proofs-dialog" class="product-dialog product-wide"><div class="product-dialog-head"><h2>Verdiepende proeven</h2><form method="dialog"><button>Sluiten</button></form></div><div class="proof-select"><button data-proof="index">Afstand</button><button data-proof="barrier">Afscherming</button><button data-proof="spatial">Buiten</button></div><div id="product-proof-host" class="component-host"></div></dialog><div id="product-status" role="status" aria-live="polite"></div><script type="module" src="./product-shell.mjs"></script></html>');
// Keep the navigation label stable after the original asynchronous wave load.
replace('$("sound-label").textContent="Geluidsgolven";','$("sound-label").textContent="Golven";');
// Stop original reference audio/wave playback when a different scene is active.
replace('// No continuous render in the idle plan.','document.addEventListener("acoustic:leave-reference",()=>{stopAudio();showPanel("room");ackState();draw();});\n// No continuous render in the idle plan.');
await writeFile(output,html);
