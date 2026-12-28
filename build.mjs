// js/oflayn.js va js/oflayn-dwg.js ni yig'adi: npm run build (js/ o'zgargandan keyin)
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
await build({ entryPoints: ['js/oflayn-kirish.js'], outfile: 'js/oflayn.js', bundle: true, format: 'iife', minify: true, target: 'chrome109', legalComments: 'none', define: { 'import.meta.url': 'OFLAYN' }, external: ['node:*'], logOverride: { 'empty-import-meta': 'silent' },
  banner: { js: '/* js/ va vendor/ dan yig\'ilgan, qo\'lda tahrirlanmaydi. Litsenziyalar: LICENSE, vendor/LICENSE-pdfjs */var OFLAYN=document.currentScript.src;' } });
writeFileSync('js/oflayn-dwg.js', 'globalThis.vlWasm64="' + gzipSync(readFileSync('vendor/libredwg/wasm/libredwg-web.wasm'), { level: 9 }).toString('base64') + '";\n');
