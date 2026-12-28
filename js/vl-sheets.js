// Haqiqiy VL kitoblaridagi varaqlar: bo'ylama profil, o'tishlar hisobi, kesishmalar vedomosti,
// guruhlangan tayanchlar, ankerli uchastkalar, spetsifikatsiya. Ustunlar sarlavha markazi bo'yicha aniqlanadi.
import { cyr } from './extract.js';
import { kindOf } from './vl-norms.js';

const n = t => { const m = String(t).trim().replace(',', '.').match(/^-?\d+(?:\.\d+)?$/); return m ? +m[0] : null; };
const flat = cells => cells.filter(c => c.a === 0 || c.a === 360);
const near = (list, f) => list.reduce((a, c) => !a || f(c) < f(a) ? c : a, null);
const PK = /^ПК ?(\d+) ?\+ ?(\d{1,2}(?:[.,]\d+)?)$/i, pk = t => { const m = t.trim().match(PK); return m ? +m[1] * 100 + +m[2].replace(',', '.') : null; };
export const markKey = t => cyr(String(t)).replace(/Y/g, 'У').replace(/^СТОЙКА /, '').replace(/[^А-Я\d.,/+-]/g, '').replace(/,/g, '.');
export const typeKey = t => String(t || '').replace(/(\d{2,3})[ТT]?(-\d+)[ТT]?/, '$1$2'); // "т" (trosostoykali) belgisi hamma varaqda ham yozilmaydi
/** Kesishma turi. Yerosti quvuri va kabelga gabarit me'yori yo'q. */
export function crossKind(t) {
  if (/кабел|kabel/i.test(t)) return 'cable';
  if (/chuq|глуб|подзем/i.test(t) && /газ|нефт|вод|труб|G[Yy]u/i.test(t)) return 'pipeU';
  if (/^\+?\d*\s*газ\.?$/i.test(t.trim())) return 'pipe';
  if (/асф/i.test(t)) return 'road';
  if (/ж\.? ?д(?:ор|\.|$)/i.test(t)) return 'rail';
  if (/воздушн\S* лини/i.test(t)) return 'vl';
  return kindOf(t);
}
export const kv = t => +(cyr(t).match(/(\d+(?:[.,]\d+)?) ?КV|(\d+(?:[.,]\d+)?) ?КВ/)?.slice(1).find(Boolean) || '').replace(',', '.') || null;
const fam = k => /^pipe/.test(k) ? 'pipe' : /^rail/.test(k) ? 'rail' : k;
export const sameKind = (a, b) => fam(a) === fam(b);

/** Bo'ylama profil: "№5" ostida shifr, tik yozilgan "ПК 09+20", oraliqda "190m", pastda "+44 ВЛ 0.4 kV". */
export function profile(cells, typeOf) {
  const F = flat(cells), V = cells.filter(c => c.a === 90), S = [];
  for (const c of F) {
    const m = c.t.match(/^№ ?(\d+[а-яa-z]?)$/i); if (!m) continue;
    const t = near(F.filter(o => typeOf(o.t) && Math.abs(o.x - c.x) < 2 * c.h && c.y - o.y > .5 * c.h && c.y - o.y < 2.5 * c.h), o => Math.abs(o.x - c.x));
    if (t) S.push({ num: m[1], type: typeOf(t.t), x: c.x, h: c.h });
  }
  if (S.length < 2) return null;
  S.sort((a, b) => a.x - b.x);
  const P = V.map(c => ({ x: c.x, v: pk(c.t), h: c.h })).filter(p => p.v != null);
  for (const s of S) { const p = near(P, q => Math.abs(q.x + .5 * q.h - s.x)); s.pk = p && Math.abs(p.x + .5 * p.h - s.x) < 3 * s.h ? p.v : null; }
  if (S.filter(s => s.pk != null).length < 2) return null;
  const M = F.map(c => ({ x: c.x, h: c.h, v: +(c.t.match(/^(\d{2,3}(?:[.,]\d)?) ?[mм]$/)?.[1] || 0) })).filter(c => c.v && c.h > .7 * S[0].h);
  S.forEach((s, i) => { const b = S[i + 1]; s.span = b ? near(M.filter(m => m.x > s.x && m.x < b.x), m => Math.abs(m.x - (s.x + b.x) / 2))?.v ?? null : null; });
  const K = S.filter(s => s.pk != null), at = x => { let i = K.findIndex(s => s.x > x); i = i < 0 ? K.length - 1 : Math.max(i, 1); const a = K[i - 1], b = K[i]; return a.pk + (x - a.x) / (b.x - a.x) * (b.pk - a.pk); };
  const X = [];
  for (const c of V) {
    const m = c.t.match(/^\+ ?(\d\d)(?:[.,]\d)? ?(.+)$/); if (!m || /^(Уг|н\. ?тр|к\. ?тр)/i.test(m[2])) continue;
    const e = at(c.x + .3 * c.h), v = Math.round((e - +m[1]) / 100) * 100 + +m[1];
    X.push({ pk: v, name: m[2], kind: crossKind(m[2]), U2: kv(m[2]) });
  }
  for (const t of turns(cells)) { const q = near(S, s => Math.abs(s.x - t.x - .5 * s.h)); if (q && Math.abs(q.x - t.x) < 2 * q.h) q.ang = t.ang; }
  const T = F.flatMap(c => { const m = c.t.match(/^Переход ?№ ?(\d+)$/i); if (!m) return []; const i = S.findIndex(s => s.x > c.x); return i > 0 ? [{ n: +m[1], a: S[i - 1], b: S[i] }] : []; });
  return { sup: S.map(({ num, type, pk, span }) => ({ num, type, pk, span })), turns: S.filter(s => s.ang).map(s => ({ num: s.num, ang: s.ang })), cross: X.sort((a, b) => a.pk - b.pk), trans: [...new Map(T.map(t => [t.n, { n: t.n, a: t.a.num, b: t.b.num, pa: t.a.pk, pb: t.b.pk }])).values()] };
}

/** "Результаты расчетов": o'tish, obyekt, x, f, hisobiy va talab qilingan gabarit; yonidagi dastlabki ma'lumotlar. */
export function calc(cells) {
  const F = flat(cells), head = F.find(c => /^Пересекаем\S* объект/i.test(c.t)), title = F.find(c => /Результаты расч/i.test(c.t));
  if (!head || !title) return null;
  const H = head.h, col = re => F.filter(c => re.test(c.t) && Math.abs(c.y - head.y) < 4 * H && c.x > head.x - 20 * H && c.x < head.x + 50 * H);
  const no = col(/перехода$|^№$/i)[0], dx = col(/^Расстояни|[xх] ?\[/i)[0], ff = col(/Стрела/i)[0], all = col(/Требуем/i)[0];
  if (!no || !dx || !ff || !all) return null;
  const R = F.filter(c => c.y < head.y - 2 * H && c.x > no.x - 3 * H && c.x < head.x + 45 * H), objs = R.filter(c => Math.abs(c.x - head.x) < 8 * H && crossKind(c.t)).sort((a, b) => b.y - a.y);
  const nums = objs.map(o => R.filter(c => Math.abs(c.y - o.y) < .4 * H && c.x > o.x && n(c.t) != null).sort((a, b) => a.x - b.x));
  const rows = objs.map((o, i) => { const v = nums[i].map(c => n(c.t)); return v.length < 5 ? null : { y: o.y, name: o.t, kind: crossKind(o.t), U2: kv(o.t), x: v[0], dh: v[1], f: v[2], gab: v[3], req: v[4] }; }).filter(Boolean);
  // o'tish raqami bir necha satrga birlashtirilgan katak: tartib o'zgarmaydi va raqam satrlar markazida turadi
  const N = R.filter(c => Math.abs(c.x - no.x) < 2 * H && /^\d+$/.test(c.t)).sort((a, b) => b.y - a.y);
  let k = 0;
  for (const c of N) { let best = null; for (let e = k + 1; e <= rows.length; e++) { const d = Math.abs((rows[k].y + rows[e - 1].y) / 2 - c.y); if (!best || d < best.d) best = { d, e }; } if (!best) break; for (; k < best.e; k++) rows[k].n = +c.t; }
  // dastlabki ma'lumotlar: ustun = o'tish
  const tn = F.find(c => /^Переход ?№$/.test(c.t)), inp = {};
  if (tn) {
    const hs = F.filter(c => /^\d+$/.test(c.t) && tn.y - c.y > .5 * H && tn.y - c.y < 3 * H), left = Math.min(...hs.map(c => c.x));
    for (const h of hs) inp[h.t] = { sig: [] };
    const row = (l, f) => { for (const c of F) if (Math.abs(c.y - l.y) < .3 * H && c.x > left - 1.5 * H && n(c.t) != null) { const h = near(hs, q => Math.abs(q.x - c.x)); if (h && Math.abs(h.x - c.x) < 1.5 * H) f(inp[h.t], n(c.t)); } };
    for (const c of F) if (c.x < left && c.y < tn.y && c.y > title.y) { if (/^σ/.test(c.t)) row(c, (o, v) => o.sig.push(v)); else if (/^Приведен/.test(c.t)) row(c, (o, v) => o.lpr = v); else if (/^Расчетн/.test(c.t)) row(c, (o, v) => o.l = v); else if (/^Δh$/.test(c.t)) row(c, (o, v) => o.dh = v); }
  }
  const g = F.map(c => c.t.match(/^(\d+(?:[.,]\d+)?)[×xх]10$/)).filter(Boolean).map(m => +m[1].replace(',', '.') / 1000);
  return { rows: rows.map(({ y, ...r }) => r), inp, g: g.length ? Math.min(...g) : null };
}

/** "Ведомость пересечений": nom, piket, tayanchlar jufti. */
export function register(cells) {
  const F = flat(cells), h = F.find(c => /^Пикет/i.test(c.t)), num = F.find(c => /^Номер$/i.test(c.t));
  if (!h || !num || !F.some(c => /пересекаем/i.test(c.t))) return null;
  const H = h.h, P = F.filter(c => Math.abs(c.x - h.x) < 3 * H && /^\d+ ?\+ ?\d\d$/.test(c.t) && c.y < h.y);
  const names = F.filter(c => c.x < h.x - 3 * H && c.y < num.y && (crossKind(c.t) || /лини|провод|дорог/i.test(c.t)));
  const list = P.map(c => { const o = near(names, q => Math.abs(q.y - c.y)); return o && Math.abs(o.y - c.y) < 1.2 * H ? { y: c.y, pk: +c.t.split('+')[0] * 100 + +c.t.split('+')[1], name: o.t, kind: crossKind(o.t), U2: kv(o.t) } : null; }).filter(Boolean);
  const N = F.filter(c => Math.abs(c.x - num.x) < 2 * H && /^\d+[а-я]?$/.test(c.t) && c.y < num.y).sort((a, b) => b.y - a.y), pairs = [];
  for (let i = 0; i + 1 < N.length; i += 2) pairs.push([N[i].t, N[i + 1].t]);
  const types = N.map(c => ({ num: c.t, t: near(F.filter(o => o.x > c.x + 2 * H && Math.abs(o.y - c.y) < .6 * H && /\d{2,3}/.test(o.t)), o => o.x - c.x)?.t || '' }));
  return { list: list.sort((a, b) => b.y - a.y).map(({ y, ...r }) => r), pairs, types };
}

const LIST = /^\d{1,3}[а-яa-z]?(?:\s*[-–,;]\s*\d{1,3}[а-яa-z]?)*[,;]?$/i;
export function expand(t) {
  return t.split(/[,;]/).flatMap(q => { const m = q.trim().match(/^(\d+) ?[-–] ?(\d+)$/); if (m && +m[2] > +m[1] && m[2] - m[1] < 500) return Array.from({ length: m[2] - m[1] + 1 }, (_, i) => String(+m[1] + i)); const z = cyr(q.trim()).toLowerCase(); return z ? [z] : []; });
}
/** Tayanchlar turi bo'yicha guruhlangan jadval: "ПСБ220-1т | 3-8, 11-16, 19-26 | 22". */
export function groups(cells, typeOf) {
  const F = flat(cells), h = F.find(c => /^Номера? опор[ыа]?$/i.test(c.t) || (/^Номера?$/i.test(c.t) && F.some(o => /^опор[ыа]?$/i.test(o.t) && Math.abs(o.x - c.x) < c.h && c.y - o.y > 0 && c.y - o.y < 2 * c.h)));
  if (!h) return null;
  const H = h.h, B = [];
  for (const c of F.filter(c => Math.abs(c.x - h.x) < 2.5 * H && c.y < h.y - H && LIST.test(c.t.trim())).sort((a, b) => b.y - a.y)) {
    const q = B[B.length - 1];
    if (q && /[,;]$/.test(q.t) && q.lo - c.y < 1.8 * H) { q.t += ' ' + c.t.trim(); q.lo = c.y; } else B.push({ t: c.t.trim(), hi: c.y, lo: c.y });
  }
  const kol = near(F.filter(c => /^Кол(?:\.|-во|ичество)?,? ?(?:шт\.?|опор)?$/i.test(c.t) && Math.abs(c.y - h.y) < 3 * H), c => Math.abs(c.x - h.x));
  const types = F.flatMap(c => { const t = typeOf(c.t) || (/^СК\d+-ОКГТ/i.test(cyr(c.t)) ? cyr(c.t) : ''); return t ? [{ t, x: c.x, y: c.y }] : []; });
  const mount = F.some(c => /подве(?:сок|ски|-)/i.test(c.t) && Math.abs(c.y - h.y) < 4 * H), rows = [];
  for (const b of B) {
    const y = (b.hi + b.lo) / 2, r = (b.hi - b.lo) / 2 + 1.8 * H, w = o => Math.abs(o.y - y), t = near(types.filter(o => w(o) < r && Math.abs(o.x - h.x) < 40 * H), o => w(o) + .02 * Math.abs(o.x - h.x));
    const q = kol && near(F.filter(o => Math.abs(o.x - kol.x) < 2 * H && /^\d+$/.test(o.t) && w(o) < r), w), fd = near(F.filter(o => w(o) < r && /^(Ф\d|Ф-|Пробур|Копан)/.test(o.t)), w);
    const L = mount ? F.filter(o => w(o) < .6 * H && o.x > h.x + 10 * H && /^\d+(?: ?; ?\d+)*$/.test(o.t)).sort((a, c) => a.x - c.x).slice(-2).map(o => o.t.split(';').map(Number)) : [];
    const sh = [...new Set(F.filter(o => w(o) < r && (!kol || o.x < kol.x)).flatMap(o => (o.t.match(/^ОФ[.,]? ?л\.? ?(\d+)$/i) || []).slice(1).map(Number)).filter(v => v))];
    rows.push({ sheets: sh, type: t?.t || '', nums: expand(b.t), text: b.t.replace(/[,;]$/, ''), qty: q ? +q.t : null, found: fd?.t || '', per: L[1] ? L[0] : null, all: L[1] || null });
  }
  if (!rows.length) return null;
  const title = F.filter(c => /^Ведомость/i.test(c.t)).sort((a, b) => a.y - b.y)[0]?.t || '';
  const portals = F.filter(c => /^Портал/i.test(c.t) && c.y < h.y).length;
  return { title, portals, earth: /зазем/i.test(F.map(c => c.t).join(' ').slice(0, 900)) && !rows.some(r => r.type), mount, rows };
}

/** Ankerli uchastkalar: "2-9 | 7 | 7.26 | 1.3427 | 42". */
export function sections(cells) {
  const F = flat(cells), h = F.find(c => /^анкерн\S* прол/i.test(c.t)), g = F.find(c => /^вибрации, шт/i.test(c.t)); if (!h) return null;
  const H = h.h, rows = F.filter(c => Math.abs(c.x - h.x) < 2.5 * H && c.y < h.y && /^\d+ ?[-–] ?\d+$/.test(c.t)).sort((a, b) => b.y - a.y).map(c => {
    const v = F.filter(o => Math.abs(o.y - c.y) < .5 * H && o.x > c.x && n(o.t) != null).sort((a, b) => a.x - b.x), [a, b] = c.t.split(/[-–]/).map(Number);
    return { a, b, n: v[0] ? n(v[0].t) : null, q: g ? n(near(v, o => Math.abs(o.x - g.x))?.t ?? '') : null, y: c.y };
  });
  if (!rows.length) return null;
  const last = rows[rows.length - 1].y, tot = g && F.filter(c => c.y < last - .5 * H && Math.abs(c.x - g.x) < 2 * H && /^\d+$/.test(c.t)).sort((a, b) => b.y - a.y)[0];
  return { rows: rows.map(({ y, ...r }) => r), total: tot ? +tot.t : null, okgt: F.some(c => /ОКГТ/.test(c.t)) };
}

const UNIT = /^(шт|компл|km|км|m|м|kg|кг)\.?$/i;
/** Spetsifikatsiya: o'lchov birligi katagidan o'ngdagi son miqdor, chapdagi matn marka va nom. */
export function spec(cells) {
  const F = flat(cells); if (!F.some(c => /^Наименование/i.test(c.t)) || !F.some(c => /^(Коли-|Кол-во|Кол\.|Количество)$/i.test(c.t))) return null;
  const U = F.filter(c => UNIT.test(c.t) && F.some(o => o.x > c.x && o.x < c.x + 9 * c.h && Math.abs(o.y - c.y) < .5 * c.h && n(o.t) != null)); if (!U.length) return null;
  const ps = F.find(c => /^(Поз|№)/i.test(c.t)), pos = ps ? F.filter(c => Math.abs(c.x - ps.x) < 2 * ps.h && c.y < ps.y && /^\d+$/.test(c.t) && !U.some(u => Math.abs(u.y - c.y) < .5 * c.h)) : []; // birligi yozilmagan qatorlar
  const ux = U.map(c => c.x).sort((a, b) => a - b)[U.length >> 1], out = [];
  const qx = U.map(u => near(F.filter(o => o.x > u.x && Math.abs(o.y - u.y) < .5 * u.h && n(o.t) != null), o => o.x - u.x).x).sort((a, b) => a - b)[U.length >> 1];
  const bare = pos.flatMap(c => F.some(o => Math.abs(o.x - qx) < 2 * c.h && Math.abs(o.y - c.y) < .5 * c.h && /^\d+$/.test(o.t)) && F.some(o => o.x > c.x + 2 * c.h && o.x < ux - 2 * c.h && Math.abs(o.y - c.y) < .5 * c.h && /[А-Я]{4}/i.test(o.t)) ? [{ ...c, x: ux, t: '' }] : []);
  for (const u of [...U, ...bare]) {
    if (Math.abs(u.x - ux) > 2 * u.h) continue;
    const q = near(F.filter(o => o.x > u.x && Math.abs(o.y - u.y) < .5 * u.h && n(o.t) != null), o => o.x - u.x);
    const T = F.filter(o => o.x < u.x - 2 * u.h && /[А-Яа-яA-Za-z]{1}/.test(o.t) && Math.abs(o.y - u.y) < 1.9 * u.h && Math.abs(near([...U, ...pos], z => Math.abs(z.y - o.y)).y - u.y) < .5).sort((a, b) => b.x - a.x || b.y - a.y);
    const ms = near(F.filter(o => o.x > q.x + u.h && Math.abs(o.y - u.y) < .5 * u.h && n(o.t) != null), o => o.x - q.x);
    out.push({ mass: ms ? n(ms.t) : null, unit: u.t.replace('.', '').toLowerCase().replace('km', 'км').replace(/^m$/, 'м').replace('kg', 'кг'), qty: n(q.t), y: u.y, t: T.map(o => o.t) });
  }
  return out;
}
/** Kitobdagi yakuniy miqdorlar: "Шифр ... Кол. шт." yoki "ГПГ-... 192". Spetsifikatsiya bilan solishtiriladi. */
export function items(cells) {
  const F = flat(cells), out = [];
  for (const h of F.filter(c => /^Кол\. ?шт\.?$/i.test(c.t))) {
    const s = near(F.filter(c => /^Шифр$/i.test(c.t) && c.x < h.x && Math.abs(c.y - h.y) < 2 * h.h), c => h.x - c.x); if (!s) continue;
    for (const q of F.filter(c => Math.abs(c.x - h.x) < 2 * h.h && c.y < h.y && /^\d+$/.test(c.t))) {
      const m = near(F.filter(c => Math.abs(c.x - s.x) < 6 * h.h && c.y < s.y && /[А-Я]\S*\d/i.test(c.t)), c => Math.abs(c.y - q.y));
      if (m && Math.abs(m.y - q.y) < .6 * h.h) out.push({ mark: m.t, qty: +q.t });
    }
  }
  for (const c of F) { const m = c.t.match(/(ГПГ|ПЗС|ГВ)-\S+/); const q = m && near(F.filter(o => o.x > c.x + 8 * c.h && Math.abs(o.y - c.y) < .95 * c.h && /^\d+$/.test(o.t)), o => Math.abs(o.y - c.y)); if (q && F.some(o => /анкерн\S* прол/i.test(o.t))) out.push({ mark: m[0], qty: +q.t, min: true }); }
  return out;
}
/** "2-5 ... 3 л." kabi nomuvofiqliklar. */
export function sheetList(cells) {
  const F = flat(cells); if (!F.some(c => /^(Ведомость рабочих чертежей|Перечень спецификаций)/i.test(c.t))) return [];
  return F.flatMap(c => { const m = c.t.match(/^(\d+) ?[-–] ?(\d+)$/), l = m && F.find(o => o.x > c.x && Math.abs(o.y - c.y) < .8 * c.h && /^\d+ ?л\.?$/.test(o.t)); return l && parseInt(l.t) !== m[2] - m[1] + 1 ? [{ t: c.t, n: m[2] - m[1] + 1, w: parseInt(l.t) }] : []; });
}
/** Matni faqat shtampda bo'lgan bet: jadval rasm qilib qo'yilgan bo'lishi mumkin. */
export function blank(cells, H) {
  const F = flat(cells); if (!H || !F.length || F.some(c => c.y > .3 * H)) return '';
  return F.filter(c => /^(Таблица|Ведомость|Схема|План|Спецификация)/i.test(c.t)).sort((a, b) => a.y - b.y)[0]?.t || 'matnsiz varaq';
}

const DOC = /^(ТУ|ГОСТ|РСТ|РБИД|ОФ|на данном|-\/\/|\d{2,4}(тм|\.))/i;
/** Varaqdagi "Поз. | Обозначение | Наименование | Кол." jadvali: bitta podveska yoki bitta tayanch tarkibi. */
export function assembly(cells) {
  const F = flat(cells), out = [];
  for (const h of F.filter(c => /^Кол\.$/.test(c.t))) {
    const row = c => Math.abs(c.y - h.y) < .6 * h.h && c.x < h.x, d = near(F.filter(c => row(c) && /^Обозначен/i.test(c.t)), c => h.x - c.x), nm = near(F.filter(c => row(c) && /^Наименован/i.test(c.t)), c => h.x - c.x);
    if (!d || !nm) continue;
    const low = Math.max(-1e9, ...F.filter(c => /^№ ?оп\.?$/i.test(c.t) && c.y < h.y && Math.abs(c.x - d.x) < 20 * h.h).map(c => c.y));
    for (const q of F.filter(c => Math.abs(c.x - h.x) < 1.5 * h.h && c.y < h.y && c.y > low && /^\d+$/.test(c.t))) {
      const row = F.filter(c => Math.abs(c.y - q.y) < .7 * h.h && c.x < q.x && /[А-ЯA-Z]/i.test(c.t)), at = x => near(row.filter(c => Math.abs(c.x - x.x) < 7 * h.h), c => Math.abs(c.x - x.x)), a = at(d), b = near(row.filter(c => c !== a && c.x > d.x + 4 * h.h), c => Math.abs(c.x - nm.x)); if (!a || /^ГОСТ/.test(a.t)) continue; // standart metiz hisobga olinmaydi
      const code = t => (t?.match(/(?:^|\s)([А-ЯA-Z]{1,4}[- ]?\d[^\s(]*)$/) || [])[1], swap = !/\d/.test(a.t) && /\d/.test(b?.t), m = DOC.test(a.t) ? code(b?.t) : swap ? b.t : a.t, ms = near(F.filter(c => c.x > q.x + h.h && c.x < q.x + 6 * h.h && Math.abs(c.y - q.y) < .5 * h.h && n(c.t) != null), c => c.x - q.x);
      if (m && !out.some(o => o.mark === m)) out.push({ mark: m, name: (swap ? a.t : b?.t) || '', qty: +q.t, mass: ms ? n(ms.t) : null });
    }
  }
  return out.length ? out : null;
}
/** Girlyanda chizmasidagi o'lchamlar: "2х490", "h=17×127=2159" va umumiy uzunlik. `len` – umumiy uzunlikdan chiqqan 490 mm li zvenolar soni. */
export function dims(cells) {
  const F = flat(cells), r = { link: null, len: null, total: null, ins: null }, val = c => { let m = c.t.match(/= ?(\d+)$/); if (m) return +m[1]; m = c.t.match(/^(\d) ?[xх×] ?(\d+)$/); return m ? m[1] * m[2] : /^\d{2,3}( \d{2,3})*$/.test(c.t) ? c.t.split(' ').reduce((a, v) => a + +v, 0) : null; };
  for (const c of cells) { const m = c.t.match(/(\d+) ?[xх×] ?(\d+) ?= ?(\d+)$/); if (m) { const [a, b] = [+m[1], +m[2]]; r.ins = { n: Math.min(a, b), h: Math.max(a, b), sum: +m[3] }; } }
  const k = F.find(c => /^(\d ?[xх×] ?)?490$/.test(c.t)); if (!k) return r;
  r.link = val(k) / 490;
  let sum = 0; const pre = F.filter(c => Math.abs(c.y - k.y) < .6 * k.h && val(c) != null).sort((a, b) => a.x - b.x).map(c => sum += val(c));
  for (const T of F.filter(c => /^\d{4}$/.test(c.t)).map(c => +c.t)) { const q = pre.slice(-3).map(v => (T - v) / 490 + r.link).find(v => Number.isInteger(v) && v > 0 && v < 9); if (q) { r.len = q; r.total = T; } }
  return r;
}
/** Varaqlarga havolalar va soni: podveskalar vedomostida "ЭВЛ л.4 и 7, 9" ↔ "6; 12; 6", tayanchlar vedomostida "ОФ. л 3" ↔ 1. */
export function usage(cells, g) {
  const F = flat(cells), out = [];
  if (g.mount) {
    for (const c of F) {
      const m = c.t.match(/^ЭВ\S+ л\. ?(\d.*)$/); if (!m) continue;
      const below = F.find(o => Math.abs(o.x - c.x) < 2 * c.h && c.y - o.y > .5 * c.h && c.y - o.y < 1.7 * c.h && /^\d[\d, ]*$/.test(o.t) && /[,и]$/.test(m[1])), nums = (m[1] + ' ' + (below?.t || '')).match(/\d+/g).map(Number), y = below ? (c.y + below.y) / 2 : c.y;
      const tot = F.filter(o => o.x > c.x + 2 * c.h && Math.abs(o.y - y) < .7 * c.h && /^\d+(?: ?; ?\d+)*$/.test(o.t)).sort((a, b) => b.x - a.x)[0]?.t.split(';').map(Number);
      if (tot?.length === nums.length) nums.forEach((s, i) => out.push({ sheet: s, qty: tot[i] }));
    }
  } else for (const r of g.rows) for (const s of r.sheets || []) out.push({ sheet: s, qty: r.qty ?? r.nums.length, group: r.text });
  return out;
}
const ang = t => { const m = t.match(/(лево|право) *(\d+) ?° ?(\d+)/i); return m ? { side: m[1].toLowerCase(), deg: +m[2] + m[3] / 60, t: `${m[1].toLowerCase()} ${m[2]}°${m[3]}'` } : null; };
/** ОФ: "Данные по опорам" – raqam, shifr, burilish burchagi, massa. */
export function footing(cells, typeOf) {
  const F = flat(cells), h = F.find(c => /^№ ?оп\.?$/i.test(c.t)), a = F.map(c => ({ c, v: ang(c.t) })).find(o => o.v); if (!h || !a) return null;
  const n1 = near(F.filter(c => Math.abs(c.x - h.x) < 2 * h.h && c.y < h.y && Math.abs(c.y - a.c.y) < 4 * h.h && /^\d+$/.test(c.t)), c => Math.abs(c.y - a.c.y)), t = near(F.filter(c => typeOf(c.t) && Math.abs(c.y - a.c.y) < 3 * h.h && c.x > h.x), c => Math.abs(c.y - a.c.y));
  const m = near(F.filter(c => c.x > a.c.x && Math.abs(c.y - a.c.y) < 3 * h.h && /^\d{4,5}$/.test(c.t)), c => Math.abs(c.y - a.c.y));
  return n1 && t ? { num: n1.t, type: typeOf(t.t), ang: a.v, mass: m ? +m.t : null } : null;
}
/** Profildagi burilish burchaklari: "Уг-4 лево 62°57'". */
export function turns(cells) {
  const F = flat(cells), out = [];
  for (const c of F) { const m = c.t.match(/^Уг-? ?(\d+)/); if (!m) continue; const v = ang(c.t) || near(F.filter(o => ang(o.t) && !/^Уг/.test(o.t) && o.x > c.x && o.x < c.x + 9 * c.h && Math.abs(o.y - c.y) < c.h), o => o.x - c.x); if (v) out.push({ n: +m[1], ang: v.deg != null ? v : ang(v.t) }); }
  const pos = cells.filter(c => c.a === 90).flatMap(c => { const m = c.t.match(/^\+ ?(\d\d) Уг-? ?(\d+)$/); return m ? [{ n: +m[2], x: c.x, h: c.h }] : []; });
  return out.flatMap(o => { const p = pos.find(p => p.n === o.n); return p ? [{ ...o, x: p.x }] : []; });
}
/** Ishchi chizmalar ro'yxati: varaq raqami va nomi. */
export function index(cells) {
  const F = flat(cells), h = F.find(c => /^Ведомость рабочих чертежей/i.test(c.t)), l = h && near(F.filter(c => /^Лист$/.test(c.t) && c.y < h.y), c => h.y - c.y + Math.abs(h.x - c.x) / 9); if (!l) return [];
  return F.filter(c => Math.abs(c.x - l.x) < 2 * l.h && c.y < l.y && /^\d+$/.test(c.t)).flatMap(c => { const t = near(F.filter(o => o.x > c.x + l.h && o.x < c.x + 45 * l.h && Math.abs(o.y - c.y) < 1.3 * l.h && /[А-Я]{4}/i.test(o.t)), o => Math.abs(o.y - c.y)); return t ? [{ n: +c.t, t: t.t }] : []; });
}

/** Podveska nomini solishtirish kaliti: "Натяжная* изолирующая одноцепная подвеска провода АС 240/32" -> "натяжная*изолирующаяодноцепная". */
export const hangKey = t => t.toLowerCase().replace(/ё/g, 'е').split(/подвеск/)[0].replace(/[^а-я*]/g, '');
/** Vedomost ostidagi yakun: "4 | Натяжная ... подвеска ... | 32". */
export function totals(cells) {
  const F = flat(cells);
  return F.filter(c => /подвеска/i.test(c.t) && !/^Ведомость/i.test(c.t)).flatMap(c => { const q = near(F.filter(o => o.x > c.x + 5 * c.h && Math.abs(o.y - c.y) < .6 * c.h && /^\d+$/.test(o.t)), o => o.x - c.x); return q && F.some(o => o.x < c.x && Math.abs(o.y - c.y) < .6 * c.h && /^\d{1,2}$/.test(o.t)) ? [{ name: c.t, qty: +q.t }] : []; });
}
/** Girlyanda varag'ining sarlavhasi. */
export const hangTitle = cells => flat(cells).filter(c => /подвеска/i.test(c.t) && /натяжн|поддерж/i.test(c.t)).sort((a, b) => b.y - a.y)[0]?.t || '';
/** ОФ: "Количество опор" jamlamasidagi "Всего". */
export function supTotal(cells) {
  const F = flat(cells), h = F.find(c => /^Всего$/i.test(c.t)), q = h && near(F.filter(o => o.x > h.x && Math.abs(o.y - h.y) < .6 * h.h && /^\d+$/.test(o.t)), o => o.x - h.x); return q ? +q.t : null;
}

/** Bir necha varaqqa bo'lingan profil bitta profilga yig'iladi. Boshqa liniya varag'i (raqami bir xil, piketi butunlay boshqa) qo'shilmaydi. */
export function mergeProfiles(list) {
  const L = [...list].sort((a, b) => b.sup.length - a.sup.length), used = [], other = [], clash = new Map(), M = new Map();
  for (const p of L) {
    const both = p.sup.filter(s => M.has(s.num) && s.pk != null && M.get(s.num).pk != null), bad = both.filter(s => Math.abs(s.pk - M.get(s.num).pk) > 1.5);
    if (both.length > 1 && bad.length > both.length / 2) { other.push(p); continue; }
    for (const s of bad) clash.set(s.num, { num: s.num, a: M.get(s.num).pk, as: M.get(s.num).src, b: s.pk, bs: p.src });
    for (const s of p.sup) { const o = M.get(s.num); if (!o) M.set(s.num, { ...s, src: p.src }); else { o.pk ??= s.pk; o.span ??= s.span; } }
    used.push(p);
  }
  if (!used.length) return null;
  const first = p => Math.min(...p.sup.map(s => s.pk ?? Infinity)), O = used.sort((a, b) => first(a) - first(b)), sup = [...new Set(O.flatMap(p => p.sup.map(s => s.num)))].map(k => M.get(k));
  const cross = []; for (const c of O.flatMap(p => p.cross.map(c => ({ ...c, src: p.src }))).sort((a, b) => a.pk - b.pk)) if (!cross.some(o => o.src !== c.src && o.kind === c.kind && o.U2 === c.U2 && Math.abs(o.pk - c.pk) <= 2)) cross.push(c);
  const uniq = (l, k) => [...new Map(l.map(v => [v[k], v])).values()];
  return { sup, cross, trans: uniq(O.flatMap(p => p.trans), 'n'), turns: uniq(O.flatMap(p => p.turns), 'num'), src: srcs(O), sheets: O.map(p => ({ src: p.src, a: p.sup[0].num, b: p.sup[p.sup.length - 1].num })), clash: [...clash.values()], other: other.map(p => ({ src: p.src, a: p.sup[0].num, b: p.sup[p.sup.length - 1].num })) };
}
const srcs = l => l[0].src.replace(/[^,]*$/, '') + ' ' + [...new Set(l.map(p => parseInt(p.src.split(', ').pop()) || p.src.split(', ').pop()))].sort((a, b) => a - b).join(', ') + (l.every(p => /-bet$/.test(p.src)) ? '-bet' : '');
/** Bir necha varaqdagi gabarit hisoblari. */
export const mergeCalcs = l => l.length ? { ...l[0], rows: l.flatMap(c => c.rows), inp: Object.assign({}, ...l.map(c => c.inp)), src: l.length > 1 ? srcs(l) : l[0].src } : null;
/** Profilga o'xshaydi (piketlar ko'p), lekin tayanchlari o'qilmadi. */
export const likeProfile = cells => cells.filter(c => c.a === 90 && pk(c.t) != null).length > 3 && cells.some(c => /профил|пикет|отметк[аи] земли/i.test(c.t));

/** Asosiy yozuv (shtamp): kitob belgisi, varaq raqami, varaqlar soni va nomi. O'lchamlar bosqich ("РП") katagiga nisbatan. */
export function stamp(cells) {
  const F = flat(cells), at = F.filter(c => /^Стадия$/i.test(c.t));
  for (const s of F.filter(c => /^(РП|РД|Р|П)$/.test(c.t)).sort((a, b) => a.y - b.y)) {
    const h = s.h, X = c => (c.x - s.x) / h, Y = c => (c.y - s.y) / h;
    if (at.length && !at.some(c => Math.abs(X(c)) < 2 && Y(c) > 0 && Y(c) < 4)) continue;
    const v = near(F.filter(c => X(c) > 1.5 && X(c) < 7 && Math.abs(Y(c)) < .6 && /^\d+(\.\d+)?$/.test(c.t)), X), all = near(F.filter(c => X(c) >= 7 && X(c) < 13 && Math.abs(Y(c)) < .6 && /^\d+$/.test(c.t)), X);
    const code = F.find(c => Y(c) > 5 && Y(c) < 14 && Math.abs(X(c) + 5) < 8 && /^(\S*[-\d.]*)?(ЭВ|ОФ)\S*$/.test(c.t.replace(/\s/g, '')));
    const title = F.filter(c => X(c) > -22 && X(c) < -1.5 && Y(c) < -1.6 && Y(c) > -6.5 && /[А-Яа-я]{3}/.test(c.t) && !/^Формат/i.test(c.t) && c.h > .6 * h).sort((a, b) => b.y - a.y || a.x - b.x).filter((c, i, l) => Math.abs(X(c) - X(l[0])) < 6).map(c => c.t).join(' ');
    const ln = F.filter(c => X(c) > -22 && X(c) < -1.5 && Y(c) > -1.6 && Y(c) < 3.6).map(c => { const m = c.t.match(/(?:ВЛ|КЛ|лини\S*)([^"«“”]*)["«“”]+([^"»“”]+)/i); return m && (kv(m[1]) ? kv(m[1]) + ' kV ' : '') + m[2].trim(); }).find(Boolean);
    if (v || title) return { line: ln || '', no: v ? +v.t : null, of: all ? +all.t : null, code: code?.t || '', title };
  }
  return null;
}

/** Shtampdagi varaq nomi bo'yicha varaq turi: [tur, o'zbekcha nomi]. Tartib muhim: aniqrog'i oldin. */
const KIND = [['over', "o'tishlar profili", /профил\S* .*переход|переход\S* .*профил/i], ['prof', "bo'ylama profil", /профил/i], ['reg', 'kesishmalar vedomosti', /ведомость.*пересеч/i], ['spec', 'spetsifikatsiya', /спецификаци/i], ['table', 'vedomost', /ведомость.*(опор|подвес|гасител|заземл|фундамент)/i], ['asm', 'varaq tarkibi', /комплектаци|установочн|монтажная схема/i]];
export const kindBy = t => KIND.find(k => k[2].test(t || ''))?.[0] || '';
export const kindName = k => KIND.find(q => q[0] === k)?.[1] || '';
/** Shtamplar ketma-ketligi: ikki marta ustma-ust chizilgan raqam ("1" + "1" = 11) tuzatiladi, takror va tushib qolgan raqamlar topiladi. */
export function numbering(list) {
  const L = list.filter(s => s.no);
  L.forEach((s, i) => { const m = String(s.no).match(/^(\d+)\1$/), a = L[i - 1]?.no, b = L[i + 1]?.no; if (m && (a == null || a === m[1] - 1) && (b == null || b === +m[1] + 1) && (a != null || b != null)) s.no = +m[1]; });
  const N = L.map(s => s.no), max = Math.max(0, ...N), of = L.find(s => s.no === 1)?.of || null;
  return { max, of, dup: [...new Set(N.filter((v, i) => N.indexOf(v) !== i))], gap: Array.from({ length: max }, (_, i) => i + 1).filter(v => !N.includes(v)) };
}
