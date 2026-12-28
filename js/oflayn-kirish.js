// Sahifa fayldan (file://) ochilganda ishlaydigan yig'ma: brauzer modul, worker va fetch ga ruxsat bermaydi.
import * as worker from '../vendor/pdf.worker.min.js';
globalThis.pdfjsWorker = worker;
globalThis.vlWasm = () => new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = new URL('oflayn-dwg.js', globalThis.OFLAYN).href; s.onerror = () => no(Error('js/oflayn-dwg.js topilmadi'));
  s.onload = () => { const b = Uint8Array.from(atob(globalThis.vlWasm64), c => c.charCodeAt(0)); globalThis.vlWasm64 = null; new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(ok, no); };
  document.head.append(s);
});
if (document.getElementById('cross')) import('./vl.js'); else import('./app.js');
