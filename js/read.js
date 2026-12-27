// Faylni sahifalarga ajratilgan matn bo'laklariga aylantiradi. Fayl brauzerdan chiqmaydi.
let pdfjs;
async function readPdf(buf, step) {
  if (!pdfjs) {
    pdfjs = await import('../vendor/pdf.min.js');
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.js', import.meta.url).href;
  }
  const task = pdfjs.getDocument({ data: buf, isEvalSupported: false }), doc = await task.promise, pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    step(`${n}/${doc.numPages}-bet`);
    const pg = await doc.getPage(n), rot = pg.rotate * Math.PI / 180, c = Math.cos(-rot), s = Math.sin(-rot);
    const items = (await pg.getTextContent()).items.filter(i => i.str?.trim()).map(i => {
      const [a, b, , , x, y] = i.transform;
      return { t: i.str, x: x * c - y * s, y: x * s + y * c, w: i.width, h: Math.hypot(a, b) || i.height || 1, r: ((Math.atan2(b, a) - rot) * 180 / Math.PI + 720) % 360 };
    });
    const [x0, y0, , y1] = pg.view;
    pages.push({ name: n + '-bet', items, H: rot || Math.abs(x0) + Math.abs(y0) > 5 ? 0 : y1 }); // H: faqat burilmagan betlarda
    pg.cleanup();
  }
  await task.destroy();
  return pages;
}

function cad(buf, ext) {
  return new Promise((ok, no) => {
    const direct = () => import('./cad.js').then(m => m.readCad(buf, ext)).then(ok, no);
    let w; try { w = new Worker(new URL('./cad-worker.js', import.meta.url), { type: 'module' }); } catch { return direct(); }
    w.onmessage = e => { w.terminate(); e.data.error ? no(Error(e.data.error)) : ok(e.data.pages); };
    w.onerror = () => { w.terminate(); direct(); };
    w.postMessage({ buf, ext });
  });
}

export async function readFile(file, step = () => {}) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (!['pdf', 'dwg', 'dxf'].includes(ext)) throw Error('Faqat PDF, DWG va DXF fayllar o\'qiladi.');
  const buf = await file.arrayBuffer();
  if (ext === 'pdf') {
    try { return await readPdf(buf, step); }
    catch (e) { throw Error(e?.name === 'PasswordException' ? 'PDF parol bilan himoyalangan.' : 'PDF o\'qilmadi: ' + (e?.message || e)); }
  }
  step('chizma o\'qilmoqda');
  return cad(buf, ext);
}
