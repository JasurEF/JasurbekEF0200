// VL kitoblaridan umumiy ma'lumot, tayanchlar, kesishmalar va spetsifikatsiyani ajratish.
import { norm, cyr, toCells } from './extract.js';
import { kindOf } from './vl-norms.js';

export const BOOKS = ['ЭВР', 'ЭВП', 'ЭВЛ', 'ЭВЛ.С', 'ЭВОЛС', 'ЭВОЛС.С', 'ОФ', 'ОФ.С'];
const N = '(?<![А-ЯA-Z])', E = '(?![А-Яа-яA-Za-z])';
const CODE = new RegExp(`${N}(ЭВОЛС|ЭВЛ|ЭВР|ЭВП|ОФ)(?:[ ]?[.,_-][ ]?(С)${E})?${E}`, 'g');
/** Kitob markasi: avval fayl nomidan, keyin burchak shtampidan (eng ko'p uchragani). */
export function bookOf(name, text = '') {
  const pick = t => { const c = {}; for (const m of cyr(t).matchAll(CODE)) { const k = m[1] + (m[2] ? '.С' : ''); c[k] = (c[k] || 0) + 1; } return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || ''; };
  return pick(name.replace(/\.[a-z]+$/i, '')) || pick(text);
}

const up = t => cyr(norm(t)).replace(/Y/g, 'У').replace(/[–—]/g, '-');
const TYPE = /(?<![А-Я\d])(\d?(?:ПБ|УБ|ПМ|УМ|ПС|УС|КБ|П|У|К|А)[А-Я]?(35|110|220)(?:\/\d+)?-\d+[А-Я]{0,2}(?:-\d+)?(?: ?[+-] ?\d+(?:\.\d+)?)?)(?![\d])/;
export const typeOf = t => { const m = up(t).match(TYPE); return m ? m[1].replace(/ /g, '') : ''; };
export const typeU = t => +(up(t || '').match(TYPE) || [])[2] || null;
export const isAnchor = t => /^\d?(У|К|А)/.test(up(t || ''));
export const wireOf = t => { const m = up(t).match(/(?<![А-Я])(АС(?:КУ|КС|КП|К|П)?)[ -]*(\d{2,3})(?: ?\/ ?(\d+(?:\.\d+)?))?(?!\d)/); return m && +m[2] >= 25 && +m[2] <= 700 ? { mark: `${m[1]} ${m[2]}${m[3] ? '/' + m[3] : ''}`, S: +m[2] } : null; };
export const okgtOf = t => (up(t).match(/ОКГТ[-А-Я\d.,/()x* ]*[\dА-Я)]/) || [''])[0].replace(/ /g, '').slice(0, 60);
const num = t => { const m = norm(t).match(/^[≥>~]? ?(\d+(?:\.\d+)?) ?(?:м|m|Ом)?$/); return m ? +m[1] : null; };
export const pkOf = t => { const m = norm(t).match(/(\d+) ?\+ ?(\d{1,2}(?:\.\d+)?)(?!\d)/); return m ? +m[1] * 100 + +m[2] : null; };

const top = list => { const c = {}; for (const x of list) if (x) c[x] = (c[x] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || null; };
export function factsOf(lines) {
  const all = lines.join('\n'), t = norm(all), U = up(all);
  const us = [...U.matchAll(/ВЛ[^\n]{0,25}?(?<!\d)(35|110|220) ?КВ/g)].map(m => m[1]);
  const L = t.match(/(?:протяж[её]нност|длин)\S*(?: \S+){0,6}?[^\d\n]{0,25}(\d+(?:\.\d+)?) ?км/i) || t.match(/uzunli\S*[^\d\n]{0,40}(\d+(?:\.\d+)?) ?km/i);
  const n = t.match(/(?:количеств\S*|кол-во|всего) опор\S*[^\d\n]{0,15}(\d+)/i), lim = t.match(/габаритн\S* прол[её]т\S*[^\d\n]{0,25}(\d{2,3}(?:\.\d+)?)/i);
  return {
    U: +(top(us) || top([...U.matchAll(/(?<!\d)(35|110|220) ?КВ/g)].map(m => m[1]))) || null,
    wire: top(lines.map(l => wireOf(l)?.mark)), okgt: top(lines.map(okgtOf)), L: L ? +L[1] : null, n: n ? +n[1] : null, lim: lim ? +lim[1] : null,
    tros: /ТРОС|ОКГТ/.test(U), circuits: /ДВУХЦЕПН/.test(U) ? 2 : /ОДНОЦЕПН/.test(U) ? 1 : null,
  };
}

/** Sarlavhasi bo'yicha jadvallarni topadi. keys: {nom: regexp}, need: shart bo'lgan kalitlar. */
export function tables(cells, keys, need) {
  const heads = cells.flatMap(c => { const t = c.t.length < 90 ? c.t : '', k = Object.keys(keys).find(k => keys[k].test(t)); return k ? [{ c, k }] : []; });
  const seeds = heads.filter(h => h.k === need[0]).sort((a, b) => b.c.y - a.c.y), out = [];
  const used = [];
  for (const s of seeds) {
    const H = s.c.h, band = c => Math.abs(c.y - s.c.y) < 9 * H && Math.abs(c.x - s.c.x) < 150 * H;
    if (used.some(u => Math.abs(u.x - s.c.x) < 150 * H && Math.abs(u.y - s.c.y) < 9 * H)) continue;
    const far = c => Math.abs(c.x - s.c.x) + 20 * Math.abs(c.y - s.c.y); // varaq sarlavhasidagi so'z ustun nomi deb olinmasin
    const hs = {}; for (const h of heads) if (band(h.c) && (!hs[h.k] || far(h.c) < far(hs[h.k]))) hs[h.k] = h.c;
    if (!need.every(k => hs[k])) continue;
    used.push(s.c);
    const bottom = Math.min(...Object.values(hs).map(c => c.y));
    const next = Math.max(-Infinity, ...seeds.filter(q => q.c.y < bottom - 9 * H && Math.abs(q.c.x - s.c.x) < 40 * H).map(q => q.c.y));
    // barcha ustun markazlari (nomi bizga kerak bo'lmaganlari ham), qo'shni ustun katagi adashmasligi uchun
    const cols = Object.entries(hs).map(([k, c]) => ({ k, x: c.x }));
    for (const c of cells) if (c.y >= bottom - H && band(c) && cols.every(o => Math.abs(o.x - c.x) > 3 * H)) cols.push({ k: '', x: c.x });
    const xs = cols.map(c => c.x), lo = Math.min(...xs) - 25 * H, hi = Math.max(...xs) + 25 * H, rows = [];
    // shu ustunlar ostida boshqa jadval sarlavhasi boshlansa, shu yerda to'xtaymiz
    const under = cells.filter(c => c.y < bottom - 4 * H && c.x > lo && c.x < hi && ANY.some(re => re.test(c.t)));
    const stop = Math.max(next, ...under.filter(c => under.some(q => q !== c && Math.abs(q.y - c.y) < H && q.t !== c.t)).map(c => c.y + .5 * H));
    for (const c of cells.filter(c => c.a === 0 && c.y < bottom - .8 * H && c.y > stop && c.x > lo && c.x < hi).sort((a, b) => b.y - a.y)) {
      let r = rows[rows.length - 1];
      if (!r || r.y - c.y > .6 * c.h) rows.push(r = { y: c.y, all: [] });
      const k = cols.reduce((a, b) => Math.abs(b.x - c.x) < Math.abs(a.x - c.x) ? b : a).k;
      r.all.push(c.t); if (k) r[k] = r[k] ? r[k] + ' ' + c.t : c.t;
    }
    out.push(rows);
  }
  return out;
}

const SUP = { num: /^(№|n[º°o]?\.?|номер)\.? ?(п\/п ?)?(опор\S*)?$|^(№|номер)\S* ?опор|tayanch raqam/i, type: /(тип|шифр|марка|обозначение) ?(опор\S*)?$|tayanch turi/i, pk: /пикет|^ПК/i,
  span: /(?<!габ\S* )(?:длина )?прол[её]т/i, gab: /габарит/i, rho: /удельн|ρ/i, R: /сопротивлен\S* (?:ЗУ|зазем|раст)|^R/i, found: /фундамент|закреплен/i };
export function findSupports(cells, src) {
  const out = [];
  for (const rows of tables(cells, SUP, ['type'])) {
    const got = [];
    for (const r of rows) {
      const type = typeOf(r.type || '') || (r.num ? typeOf(r.all.join(' | ')) : ''), last = got[got.length - 1];
      const nums = (r.num || '').match(/\d+[а-яa-z]?(?: ?[-–] ?\d+)?/gi) || [];
      if (type && nums.length) {
        for (const q of nums) { // "1, 2, 5-8" ko'rinishidagi ro'yxatlar
          const m = q.match(/^(\d+) ?[-–] ?(\d+)$/), list = m && +m[2] > +m[1] && m[2] - m[1] < 500 ? Array.from({ length: m[2] - m[1] + 1 }, (_, i) => String(+m[1] + i)) : [q.replace(/ /g, '')];
          for (const n of list) got.push({ num: n, type, pk: pkOf(r.pk || ''), span: num(r.span || ''), gab: num(r.gab || ''), rho: num(r.rho || ''), R: num(r.R || ''), found: (r.found || '').slice(0, 60), src });
        }
      } else if (last && !type) for (const k of ['span', 'gab', 'rho', 'R']) if (last[k] == null && num(r[k] || '') != null) last[k] = num(r[k]); // oraliq satrlar orasida yozilgan
    }
    // ba'zi jadvallarda oraliq keyingi tayanch satrida yoziladi: piket bo'yicha aniqlanadi
    const fit = d => got.filter((g, i) => got[i + 1] && g.pk != null && got[i + 1].pk != null && got[i + d]?.span != null && Math.abs(got[i + 1].pk - g.pk - got[i + d].span) < 1).length;
    if (fit(1) > fit(0)) got.forEach((g, i) => { g.span = got[i + 1]?.span ?? null; });
    out.push(...got);
  }
  return out;
}

const CRS = { obj: /пересека|наименование (?:объект|препятств|сооруж)|kesish/i, gab: /габарит|расстояни\S* (?:по верт|от пров)|факт/i, sup: /опор|прол[её]т/i, ang: /угол/i, dist: /до (?:ближайшей )?опоры/i };
export function findCrossings(cells, src) {
  return tables(cells, CRS, ['obj']).flatMap(rows => rows.flatMap(r => {
    const t = r.obj || '', kind = kindOf(t); if (!kind) return [];
    const m = norm(r.sup || '').match(/(\d+) ?[-–] ?(\d+)/), g = norm(r.gab || '').match(/\d+(?:\.\d+)?/), a = norm(r.ang || '').match(/\d+(?:\.\d+)?/);
    return [{ name: t.slice(0, 90), kind, from: m ? m[1] : '', to: m ? m[2] : '', gab: g ? +g[0] : null, dist: num(r.dist || ''), ang: a ? +a[0] : null, U2: +(up(t).match(/(\d+) ?КВ/) || [])[1] || null, src }];
  }));
}

const SPEC = { qty: /^кол(?:-во|ич|\.|$)|^miqdor|^soni$/i, name: /наименование|^nomi/i, mark: /тип|марка|обозначение/i, unit: /^ед|изм|birlik/i };
export function findSpec(cells, src) {
  return tables(cells, SPEC, ['qty']).flatMap(rows => rows.flatMap(r => {
    const q = norm(r.qty || '').match(/^\d+(?:\.\d+)?/), t = r.all.join(' '); if (!q) return [];
    const w = wireOf(t), type = typeOf(t), okgt = okgtOf(t);
    return w || type || okgt ? [{ what: okgt ? 'okgt' : type ? 'sup' : 'wire', key: okgt || type || w.mark, unit: norm(r.unit || '').replace(/\./g, '').toLowerCase(), qty: +q[0], src }] : [];
  }));
}

export function readBook(name, pages) {
  const b = { lines: [], sup: [], cross: [], spec: [] };
  for (const p of pages) {
    const cells = toCells(p.items), src = `${name}, ${p.name}`;
    b.lines.push(...cells.map(c => c.t));
    b.sup.push(...findSupports(cells, src)); b.cross.push(...findCrossings(cells, src)); b.spec.push(...findSpec(cells, src));
  }
  return { book: bookOf(name, b.lines.join('\n')), facts: factsOf(b.lines), sup: b.sup, cross: b.cross, spec: b.spec, chars: b.lines.join('').length };
}
const ANY = [SUP, CRS, SPEC].flatMap(o => Object.values(o)).filter(re => re !== SUP.R && re !== SUP.pk && re !== SPEC.unit && re !== CRS.gab);
