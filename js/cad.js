// DWG/DXF fayldan matnlarni o'qish. Natija: [{name, items:[{t,x,y,h,r}]}]
const uni = s => s.replace(/\\U\+([0-9A-F]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/%%c/gi, 'Ø').replace(/%%d/gi, '°').replace(/%%p/gi, '±').replace(/%%[uok]/gi, '');
const mtext = s => uni(s).replace(/\\\\/g, '\u0001').replace(/\\P/g, '\n').replace(/\\~/g, ' ').replace(/\\S([^;]*?)[\^#/]([^;]*);/g, '$1/$2')
  .replace(/\\[ACFHQTWfpC][^;\\]*;/g, '').replace(/\\[LlOoKk]/g, '').replace(/[{}]/g, '').replace(/\u0001/g, '\\');

function decode(buf) {
  const head = new TextDecoder('latin1').decode(buf.slice(0, 40000));
  if (head.startsWith('AutoCAD Binary DXF')) throw Error('Ikkilik (binary) DXF o\'qilmaydi. AutoCAD\'da oddiy ASCII DXF qilib saqlang.');
  const ver = +(head.match(/\$ACADVER\s+1\s+AC(\d+)/) || [])[1] || 0, cp = (head.match(/\$DWGCODEPAGE\s+3\s+\S*?(\d{3,4})/i) || [])[1];
  if (ver >= 1021) return new TextDecoder('utf-8').decode(buf);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { /* eski kodirovka */ }
  return new TextDecoder(cp && /^125\d$/.test(cp) ? 'windows-' + cp : 'windows-1251').decode(buf);
}

function readDxf(buf) {
  const ln = decode(buf).split(/\r\n|\r|\n/), blocks = {}, model = [], paper = [];
  if (!ln.some((l, i) => i < 4000 && l.trim() === 'SECTION')) throw Error('Fayl DXF formatida emas.');
  let sec = '', blk = null, e = null, ins = null;
  const flush = () => {
    if (!e) return;
    const k = e.k, g = e.g, n = c => +(g[c] ?? 0);
    const put = o => { if (blk) blk.ents.push(o); else if (sec === 'ENTITIES') (g[67] === '1' ? paper : model).push(o); };
    if (k === 'BLOCK') { blk = blocks[(g[2] || '').toUpperCase()] = { bx: n(10), by: n(20), ents: [] }; }
    else if (k === 'ENDBLK') blk = null;
    else if (k === 'TEXT' || k === 'ATTRIB') {
      const al = (n(72) || n(73) || n(74)) && g[11] !== undefined;
      if (!(k === 'ATTRIB' && n(70) & 1)) put({ t: uni(g[1] || ''), x: n(al ? 11 : 10), y: n(al ? 21 : 20), h: n(40) || 1, r: n(50), c: al ? n(72) : 0 });
    } else if (k === 'MTEXT') put({ t: mtext((e.g3 || '') + (g[1] || '')), x: n(10), y: n(20), h: n(40) || 1, r: g[11] !== undefined ? Math.atan2(n(21), n(11)) * 180 / Math.PI : n(50), m: n(71) || 1 });
    else if (k === 'INSERT') put({ ref: (g[2] || '').toUpperCase(), x: n(10), y: n(20), sx: +(g[41] ?? 1), sy: +(g[42] ?? 1), r: n(50) });
    else if (k === 'ACAD_TABLE') put({ ref: (g[2] || '').toUpperCase(), x: n(10), y: n(20), sx: 1, sy: 1, r: 0 }); // jadval matni anonim blokda
    e = null;
  };
  for (let i = 0; i + 1 < ln.length; i += 2) {
    const c = +ln[i], v = ln[i + 1];
    if (c === 0) { flush(); const k = v.trim(); if (k === 'ENDSEC') sec = ''; e = { k, g: {} }; }
    else if (e) {
      if (e.k === 'SECTION' && c === 2) sec = v.trim();
      if (c === 3 && e.k === 'MTEXT') e.g3 = (e.g3 || '') + v; else if (e.g[c] === undefined || c === 1) e.g[c] = c === 1 || c === 3 ? v : v.trim();
    }
  }
  flush();
  return { blocks, spaces: [['Model', model], ['Layout', paper]] };
}

let lib;
async function readDwg(buf) {
  const { LibreDwg, Dwg_File_Type, createModule } = await import('../vendor/libredwg/dist/libredwg-web.js');
  lib ||= globalThis.vlWasm ? LibreDwg.createByWasmInstance(await createModule({ wasmBinary: await globalThis.vlWasm() })) : await LibreDwg.create();
  const ptr = lib.dwg_read_data(buf, Dwg_File_Type.DWG);
  if (!ptr) throw Error('DWG fayl o\'qilmadi. AutoCAD\'da DXF qilib saqlab, qayta yuklang.');
  let db; try { db = lib.convert(ptr); } finally { lib.dwg_free(ptr); }
  const D = 180 / Math.PI;
  const conv = list => (list || []).flatMap(e => {
    const txt = b => { const al = (b.halign || b.valign) && b.endPoint; const p = al ? b.endPoint : b.startPoint; return { t: uni(b.text || ''), x: p?.x || 0, y: p?.y || 0, h: b.textHeight || 1, r: (b.rotation || 0) * D, c: al ? b.halign : 0 }; };
    if (e.type === 'TEXT') return [txt(e)];
    if (e.type === 'MTEXT') return [{ t: mtext(e.text || ''), x: e.insertionPoint.x, y: e.insertionPoint.y, h: e.textHeight || 1, r: e.direction ? Math.atan2(e.direction.y, e.direction.x) * D : 0, m: e.attachmentPoint || 1 }];
    if (e.type === 'INSERT') return [{ ref: (e.name || '').toUpperCase(), x: e.insertionPoint.x, y: e.insertionPoint.y, sx: e.xScale || 1, sy: e.yScale || 1, r: (e.rotation || 0) * D },
      ...(e.attribs || []).filter(a => !(a.flags & 1)).map(a => txt(typeof a.text === 'object' ? a.text : a))];
    if (e.type === 'ACAD_TABLE' && e.name) return [{ ref: e.name.toUpperCase(), x: e.startPoint?.x || 0, y: e.startPoint?.y || 0, sx: 1, sy: 1, r: 0 }];
    return [];
  });
  const blocks = {}, spaces = [];
  for (const b of db.tables.BLOCK_RECORD.entries) {
    const n = (b.name || '').toUpperCase(), ents = conv(b.entities);
    if (/^\*(MODEL|PAPER)_SPACE/.test(n)) spaces.push([n.startsWith('*M') ? 'Model' : 'Layout ' + (spaces.length || 1), ents]);
    else blocks[n] = { bx: b.origin?.x ?? b.basePoint?.x ?? 0, by: b.origin?.y ?? b.basePoint?.y ?? 0, ents };
  }
  if (!spaces.some(s => s[1].length)) spaces.push(['Model', conv(db.entities)]);
  return { blocks, spaces };
}

function flatten({ blocks, spaces }) {
  return spaces.map(([name, ents]) => {
    const items = [];
    const walk = (list, T, depth) => {
      for (const o of list) {
        if (items.length > 60000) return;
        const [x, y] = T.p(o.x, o.y);
        if (o.ref !== undefined) {
          const b = blocks[o.ref]; if (!b || depth > 5) continue;
          const a = o.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
          walk(b.ents, { r: T.r + o.r, k: T.k * Math.abs(o.sy), p: (u, v) => { const X = (u - b.bx) * o.sx, Y = (v - b.by) * o.sy; return T.p(o.x + X * c - Y * s, o.y + X * s + Y * c); } }, depth + 1);
        } else {
          const h = o.h * T.k, r = T.r + o.r, a = r * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), ls = o.t.split('\n');
          const col = o.m ? (o.m - 1) % 3 : o.c === 1 || o.c === 4 ? 1 : o.c === 2 ? 2 : 0, row = o.m ? Math.floor((o.m - 1) / 3) : 0;
          ls.forEach((t, i) => {
            if (!t.trim()) return;
            const w = t.length * h * .7, off = o.m ? h + i * h * 1.6 - row * ls.length * h * .8 : 0, sh = -w * col / 2;
            items.push({ t, x: x + dx * off + Math.cos(a) * sh, y: y + dy * off + Math.sin(a) * sh, h, w, r: ((r % 360) + 360) % 360 });
          });
        }
      }
    };
    walk(ents, { r: 0, k: 1, p: (x, y) => [x, y] }, 0);
    return { name, items };
  }).filter(p => p.items.length);
}

export async function readCad(buf, ext) {
  return flatten(ext === 'dwg' ? await readDwg(buf) : readDxf(buf));
}
