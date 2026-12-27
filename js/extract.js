// Matn bo'laklaridan kabel, avtomat, yuklama va hokazolarni ajratib olish.
import { SECTIONS, RATINGS } from './norms.js';

const LAT = { A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х' };
export const norm = t => String(t).replace(/[\u00a0\u2009\u202f\t]+/g, ' ').replace(/(\d),(\d)/g, '$1.$2')
  .replace(/(\d|\))\s*[xхXХ×*]\s*(?=[\d(])/g, '$1x').replace(/мм²|мм2|mm²|mm2|кв\.\s*мм/gi, ' ').replace(/ +/g, ' ').trim();
export const cyr = t => t.toUpperCase().replace(/[A-Z]/g, c => LAT[c] || c);

const BRAND = /(АПВПУ?Г|АПВБ|ААБЛ|ААШВ|АСБ|АВВГ|АВБ|АПВ|АVVG|СИП|SIР|ПВВНГ|ПВВГ|ПВБ|ВВГ|ВБ[БШ]|ВБ|VVG|ППГ|КППГ|КВВГ|КГ|NYМ|NYY|ПВС|ПУГ?В|РUGV|РV[13]|ПВ ?-?[1-4]|ПРППМ|ШВВП|Н0[57])/;
const SIZE = /(\d+)x?\s?\((\d)x(\d+(?:\.\d+)?)((?:\s?\+\s?(?:\dx)?\d+(?:\.\d+)?)*)\)|(\d)x(\d+(?:\.\d+)?)((?:\s?\+\s?(?:\dx)?\d+(?:\.\d+)?)*)/g;
const okS = s => SECTIONS.includes(s);

export function parseCable(raw, loose = false) {
  const t = norm(raw), b = cyr(t).match(BRAND);
  if (!b && !loose) return null;
  if (b && /^(КВВГ|КППГ|ПРППМ)/.test(b[0])) return null; // nazorat va aloqa kabellari
  for (const m of t.matchAll(SIZE)) {
    if (/[\dx.]/.test(t[m.index - 1] || '') || /^[\dx]/.test(t.slice(m.index + m[0].length))) continue;
    let par = 1, cores, S, extra;
    if (m[1]) {
      if (+m[1] > 12) continue;
      cores = +m[2]; S = +m[3]; extra = m[4];
      if (cores === 1) { cores = +m[1]; } else par = +m[1];
    } else { cores = +m[5]; S = +m[6]; extra = m[7]; }
    if (!okS(S) || cores < 1 || cores > 5) continue;
    const ex = [...(extra || '').matchAll(/(?:(\d)x)?(\d+(?:\.\d+)?)/g)].flatMap(e => Array(+(e[1] || 1)).fill(+e[2])).filter(okS);
    const brand = b ? b[0] : '';
    return { par, cores: cores + ex.length, S, Sx: ex.length ? Math.min(...ex) : null, nx: ex.length,
      mat: /^(АП|АВ|АА|АС|АV|СИП|SIР)/.test(brand) ? 'Al' : 'Cu', text: m[0], brand };
  }
  return null;
}

export function parseBreaker(raw) {
  const t = norm(raw), out = {};
  let m = t.match(/(?:^|[^A-Za-zА-Яа-яЁё0-9.])([BCDВСД]|[Хх]ар\.? ?[BCDВСД])[ -]?(\d{1,3})(?:\s?[АA])?(?![\d.xA-Za-zА-Яа-я-])/);
  if (m && RATINGS.includes(+m[2]) && +m[2] >= 6) {
    out.In = +m[2];
    out.curve = { В: 'B', С: 'C', Д: 'D' }[m[1].slice(-1)] || m[1].slice(-1);
  } else {
    m = t.match(/(?:I ?[nн]|Iном|Iн\.?р?|I ?nom)\.? ?= ?(\d+(?:\.\d+)?) ?[АA]?(?![\d.])/i)
      || (/ВА ?-?\d|АВДТ|ДИФ|АВТОМАТ|AVTOMAT|ВЫКЛ|MCB|MCCB|IC60|S20\d|^\d+ ?А$/.test(cyr(t)) && t.match(/(?:^|[^\d.])(\d{1,4}) ?[АA](?![A-Za-zА-Яа-я0-9])/));
    if (m && RATINGS.includes(+m[1])) out.In = +m[1];
  }
  m = t.match(/(?:^|[^\d.])(10|30|100|300|500) ?(?:mA|мА|ма|MA|МА)(?![A-Za-zа-яА-Я])/) || t.match(/(?:IΔn?|I∆n?) ?= ?(0\.01|0\.03|0\.1|0\.3|0\.5) ?[АA]/);
  if (m) out.rcd = +m[1] < 1 ? +m[1] * 1000 : +m[1];
  return out;
}

export function parseLoad(raw) {
  const t = norm(raw), out = {};
  let m = t.match(/(\d+(?:\.\d+)?) ?(?:кВт|kVt|kW)(?![A-Za-zа-я])/i) || t.match(/(?:^|\s)[РP][рpуy]?\.? ?= ?(\d+(?:\.\d+)?)(?!\d| ?(?:Вт|W))/);
  if (m) out.P = +m[1];
  m = t.match(/(?:^|[\s,;(])(?:L|l|длина|uzunlik|uzunligi)\.? ?[=:]? ?(\d+(?:\.\d+)?) ?(?:м|m)?(?![\w.а-я])/i) || t.match(/^(\d+(?:\.\d+)?) ?(?:м|m)$/);
  if (m) out.L = +m[1];
  m = t.match(/cos ?[φϕfф]? ?= ?(0\.\d+|1)/i); if (m && +m[1] > .3) out.cos = +m[1];
  return out;
}

const KINDS = [
  ['socket', /розет|rozet/i], ['light', /освещ|светильн|yorit|ёрит|chiroq/i],
  ['feeder', /ВРУ|ГРЩ|(?<![А-Яа-я])Щ[А-Я]{0,3}[-\d ]|щит|стояк|(?<![а-яё])ввод|этажн|shchit|shit\b|kirish/i],
  ['power', /кондиц|насос|двигат|вентил|лифт|плита|бойлер|водонагр|станок|nasos|motor|dvigatel|ventil|konditsioner|plita|stanok/i],
];
export const kindOf = t => (KINDS.find(k => k[1].test(t)) || ['', 0])[0];
export const methodOf = t => /транше|в земле|в грунте|yer osti|yerda|траншея/i.test(t) ? 'ground' : /труб|гофр|quvur|truba|gofr/i.test(t) ? 'pipe' : '';

/** items: {t,x,y,h,w,r} (y yuqoriga). Bir satrdagi yaqin bo'laklarni birlashtiradi. */
export function toCells(items) {
  const cells = [], groups = {};
  for (const i of items) if (String(i.t).trim()) (groups[Math.round((i.r || 0) / 5) * 5] ||= []).push(i);
  for (const [a, g] of Object.entries(groups)) {
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
    const p = g.map(i => ({ t: String(i.t), h: i.h || 1, w: i.w || String(i.t).length * (i.h || 1) * .6, u: i.x * c + i.y * s, v: -i.x * s + i.y * c }));
    p.sort((m, n) => n.v - m.v);
    const lines = [];
    for (const i of p) {
      const l = lines[lines.length - 1];
      if (l && Math.abs(l.v - i.v) < .35 * Math.min(l.h, i.h)) l.it.push(i); else lines.push({ v: i.v, h: i.h, it: [i] });
    }
    for (const l of lines) {
      l.it.sort((m, n) => m.u - n.u);
      let q = null;
      const push = () => { if (q) { const u = (q.u + q.e) / 2, v = q.v + q.h / 2; cells.push({ t: q.t.trim(), h: q.h, a: +a, x: u * c - v * s, y: u * s + v * c }); } };
      for (const i of l.it) {
        const gap = q ? i.u - q.e : 0;
        if (q && gap < .7 * i.h && gap > -1.5 * i.h) { q.t += (gap > .15 * i.h ? ' ' : '') + i.t; q.e = Math.max(q.e, i.u + i.w); }
        else { push(); q = { ...i, e: i.u + i.w }; }
      }
      push();
    }
  }
  return cells;
}

const median = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;

/** Varaqdagi har bir kabel uchun yonidagi avtomat, quvvat, uzunlik va nomni topadi. */
export function findCircuits(items, src) {
  const cells = toCells(items), rows = [];
  const cab = cells.map(c => ({ c, k: parseCable(c.t) })).filter(o => o.k);
  // markasiz "3x2.5": faqat avtomat ham bor satrda
  for (const c of cells) if (!cab.some(o => o.c === c) && parseBreaker(c.t).In) { const k = parseCable(c.t, true); if (k) cab.push({ c, k }); }
  for (const { c, k } of cab) {
    const rad = c.a * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
    const loc = o => ({ u: (o.x - c.x) * cs + (o.y - c.y) * sn, v: -(o.x - c.x) * sn + (o.y - c.y) * cs });
    const sib = cab.filter(o => o.c !== c && o.c.a === c.a).map(o => loc(o.c));
    const H = c.h;
    const hor = sib.filter(p => Math.abs(p.v) < 1.2 * H && Math.abs(p.u) < 150 * H).map(p => Math.abs(p.u));
    const ver = sib.filter(p => Math.abs(p.u) < 8 * H && Math.abs(p.v) < 60 * H).map(p => Math.abs(p.v)).filter(d => d > .5 * H);
    const column = hor.length > ver.length;
    const step = Math.min(...(column ? hor : ver), column ? 30 * H : 6 * H);
    const half = Math.max(.6 * H, step * .5);
    const near = cells.map(o => ({ o, ...loc(o) })).filter(p => column
      ? Math.abs(p.u) < half && Math.abs(p.v) < 90 * H
        && !sib.some(q => Math.abs(q.u) < half && Math.sign(q.v) === Math.sign(p.v) && Math.abs(q.v) > 1.5 * H && Math.abs(p.v) > Math.abs(q.v) / 2)
      : Math.abs(p.v) < Math.min(half, 3 * H) && Math.abs(p.u) < 200 * H
        && !sib.some(q => Math.abs(q.v) < H && Math.sign(q.u) === Math.sign(p.u) && Math.abs(p.u) > Math.abs(q.u) / 2))
      .sort((a, b) => (column ? Math.abs(a.v) - Math.abs(b.v) : Math.abs(a.v) * 6 + Math.abs(a.u) - Math.abs(b.v) * 6 - Math.abs(b.u)));
    const got = {};
    for (const { o } of near) for (const f of [parseBreaker, parseLoad]) for (const [n, v] of Object.entries(f(o.t))) {
      if (n === 'curve' && got.In !== undefined && got.curve === undefined && !got._c) continue;
      if (got[n] === undefined) { got[n] = v; if (n === 'In') got._c = 1; }
    }
    const texts = near.map(p => p.o.t), all = texts.join(' | ');
    const named = texts.find(t => kindOf(t) && !parseCable(t));
    const name = named || texts.filter(t => !parseCable(t, true) && !parseBreaker(t).In && !parseLoad(t).P && /[A-Za-zА-Яа-яЁё]{3}/.test(t)).sort((a, b) => b.length - a.length)[0] || '';
    if (k.cores === 1 && !got.In) continue; // potensial tenglashtirish simi
    rows.push({
      src, name: name.slice(0, 80), kind: kindOf(all), In: got.In ?? null, curve: got.In ? got.curve || '' : '', rcd: got.rcd ?? null,
      mat: k.mat, brand: k.brand, par: k.par, cores: k.cores, S: k.S, Sx: k.Sx, nx: k.nx, method: methodOf(all) || 'air',
      phases: k.cores >= 4 || /380|400 ?В|3Р|3Ф/.test(cyr(all)) ? 3 : 1, L: got.L ?? null, P: got.P ?? null, cos: got.cos ?? null,
      snippet: all.slice(0, 240),
    });
  }
  return rows;
}
