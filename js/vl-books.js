// Kitoblar ichidagi va oralaridagi nomuvofiqliklar (varaqlardan o'qilgan ma'lumot bo'yicha).
import { typeKey, markKey, sameKind, hangKey } from './vl-sheets.js';
import { CROSS, minVL } from './vl-norms.js';
import { isAnchor, isCross, bookOf } from './vl-extract.js';

const f = (v, d = 2) => String(+(+v).toFixed(d)).replace('.', ',');
const P = v => `${Math.floor(v / 100)}+${String(Math.round(v % 100)).padStart(2, '0')}`;
const pg = s => String(s || '').split(', ').pop();
const isAux = n => /[а-яa-z]$/i.test(n); // 30а, 31б: OKGT uchun alohida ustunlar

export function books(files, S, U, L, add) {
  const main = new Map(S.map(s => [s.num, s])), of = b => b.x || {}, E = files.find(b => of(b).prof || of(b).reg || of(b).calc);
  const last = Math.max(0, ...S.map(s => parseInt(s.num)));

  if (E) {
    const { prof, over, reg, calc } = E.x;
    if (prof?.clash?.length) add('error', '', `${E.book}: tayanch piketi profil varaqlarida har xil`, prof.clash.map(c => `№${c.num}: ${pg(c.as)} da ${P(c.a)}, ${pg(c.bs)} da ${P(c.b)}`).join('; ') + '.');
    if (prof?.other?.length) add('warn', '', `${E.book}: profil varag'i tekshirilmadi`, prof.other.map(o => `${pg(o.src)} (№${o.a}–${o.b})`).join(', ') + ": tayanch raqamlari bir xil, piketlari boshqa. Boshqa liniya bo'lsa, uning kitobini alohida yuklab tekshiring.");
    if (E.x.noProf?.length) add('warn', '', `${E.book}: profil varag'i o'qilmadi`, `${E.x.noProf.map(q => { const s = E.x.list?.find(s => s.src === q); return s?.no ? `${s.no}-varaq (${pg(q)})` : pg(q); }).join(', ')}: bu profil, lekin tayanch raqami va shifri topilmadi. Bu varaqlar tekshirilmagan.`);
    if (prof) {
      const N = prof.sup.map(s => parseInt(s.num)).filter(v => v), gap = [...new Set(N)].sort((a, b) => a - b).flatMap((v, i, l) => i && v - l[i - 1] > 1 ? [v - l[i - 1] === 2 ? `№${v - 1}` : `№${l[i - 1] + 1}–${v - 1}`] : []);
      if (gap.length) add('warn', '', `${E.book}: profilda tayanch raqamlari uzilgan`, `${gap.join(', ')} topilmadi. Profilda bo'lsa, dastur o'sha varaqni o'qiy olmagan, qo'lda tekshiring.`);
    }
    if (prof && over) {
      const bad = prof.trans.filter(t => { const o = over.trans.find(q => q.n === t.n); return !o || o.a !== t.a || o.b !== t.b; });
      if (bad.length) add('error', '', `${E.book}: o'tishlar profilida tayanch raqami yoki piketi noto'g'ri`, `${pg(over.src)}: ${bad.map(t => `${t.n}-o'tish №${t.a}–${t.b} (ПК ${P(t.pa)} – ${P(t.pb)}) bo'lishi kerak`).join('; ')}. Asosiy profil bilan solishtiring.`);
    }
    if (prof && reg) {
      const eq = (a, b, d) => sameKind(a.kind, b.kind) && Math.abs(a.pk - b.pk) <= d;
      const noReg = prof.cross.filter(c => c.kind && !reg.list.some(r => eq(r, c, 7))), noProf = reg.list.filter(r => r.kind && !prof.cross.some(c => eq(r, c, 7)));
      const moved = noProf.flatMap(r => { const i = noReg.findIndex(c => sameKind(c.kind, r.kind) && c.U2 === r.U2 && Math.abs(c.pk - r.pk) < 300); return i < 0 ? [] : [[r, noReg.splice(i, 1)[0]]]; });
      const rest = noProf.filter(r => !moved.some(m => m[0] === r));
      if (moved.length) add('error', '', `${E.book}: kesishma piketi vedomost va profilda har xil`, moved.map(([r, c]) => `${r.name}: vedomostda ${P(r.pk)}, profilda ${P(c.pk)}`).join('; ') + '.');
      if (noReg.length) add('warn', '', `${E.book}: profildagi kesishma vedomostda yo'q`, noReg.map(c => `${c.name} (${P(c.pk)})`).join(', ') + '.');
      if (rest.length) add('warn', '', `${E.book}: vedomostdagi kesishma profilda yo'q`, rest.map(c => `${c.name} (${P(c.pk)})`).join(', ') + '.');
    }
    if (reg) {
      const T = reg.types.filter(t => t.t && main.has(t.num)), bad = T.filter(t => typeKey(t.t.toUpperCase()) !== typeKey(main.get(t.num).type)), name = T.filter(t => !bad.includes(t) && /\d-\d+[тТ]/.test(main.get(t.num).type) && !/[тТ]/.test(t.t));
      if (bad.length) add('error', '', `${E.book}: kesishmalar vedomostida tayanch turi boshqacha`, bad.map(t => `№${t.num}: ${t.t}, profilda ${main.get(t.num).type}`).join('; ') + '.');
      if (name.length) add('info', '', `${E.book}: tayanch shifri bir xil yozilmagan`, `Kesishmalar vedomostida «т» belgisi yo'q: ${[...new Set(name.map(t => `№${t.num} ${t.t}`))].join(', ')}.`);
    }
    if (calc) {
      const low = [], at = pg(calc.src);
      for (const r of calc.rows) {
        const t = prof?.trans.find(t => t.n === r.n), i = calc.inp[r.n] || {}, l = i.l || (t && t.pb - t.pa), who = `${r.n}-o'tish, ${r.name}`;
        const need = r.kind === 'vl' ? (l ? minVL(Math.max(U, r.U2 || 0), l, Math.min(r.x, l - r.x)) : null) : CROSS[r.kind]?.[2]?.(U)?.min;
        if (need && r.req < need) low.push(`${who}: ${f(r.req)} m yozilgan, PUE da ${f(need)} m`);
        if (!l) continue;
        const dhx = i.dh != null ? i.dh * r.x / l : null, wrongX = r.x > l || (dhx != null && Math.abs(dhx - r.dh) > Math.max(.06, .1 * dhx));
        const sag = calc.g && i.sig?.length ? i.sig.map(s => calc.g * r.x * (l - r.x) / 2 / s + r.dh) : [];
        const fBad = sag.length && !sag.some(v => Math.abs(v - r.f) <= Math.max(.12, .05 * r.f));
        if (wrongX && fBad) add('error', '', `${E.book}: gabarit hisobida masofa xato`, `${at}, ${who}: x = ${f(r.x)} m bilan Δh·x/l va f jadvaldagidek chiqmaydi (${f(r.dh)} va ${f(r.f)} m). Chizmadagi masofa bilan solishtiring.`);
        else if (fBad) add('warn', '', `${E.book}: salqilik qayta hisobda chiqmadi`, `${at}, ${who}: jadvalda f = ${f(r.f)} m, qayta hisobda ${sag.map(v => f(v)).join(' / ')} m.`);
        if (r.kind === 'vl' && r.U2 && r.U2p && r.U2 !== r.U2p) add('error', '', `${E.book}: kesiladigan liniya kuchlanishi har xil`, `${at}, ${who}: hisobda ${f(r.U2)} kV, profilda shu joyda (${P(r.pk)}) ${f(r.U2p)} kV.`);
      }
      if (low.length) add('warn', '2.5.139, 2.5.144, 2.5.119', `${E.book}: talab qilingan gabarit kam yozilgan`, `${at}: ${low.join('; ')}.`);
      for (const [k, i] of Object.entries(calc.inp)) {
        const t = prof?.trans.find(t => t.n === +k); if (!t) continue;
        if (i.l && Math.abs(i.l - (t.pb - t.pa)) > 1) add('error', '', `${E.book}: hisobdagi oraliq profilga mos emas`, `${at}, ${k}-o'tish: ${f(i.l)} m, profilda ${f(t.pb - t.pa)} m.`);
        if (i.lpr && i.l && isAnchor(main.get(t.a)?.type) && isAnchor(main.get(t.b)?.type) && Math.abs(i.lpr - i.l) > 1) add('error', '', `${E.book}: keltirilgan oraliq xato`, `${at}, ${k}-o'tish: ikki ankerli tayanch orasida bitta oraliq, shuning uchun lпр = ${f(i.l)} m bo'lishi kerak, ${f(i.lpr)} m yozilgan.`);
      }
    }
  }

  for (const b of files) {
    const x = of(b);
    for (const g of x.groups || []) {
      const at = `${g.title || 'Tayanchlar jadvali'} (${pg(g.src)})`;
      const cnt = g.rows.filter(r => r.qty != null && r.qty !== r.nums.length); if (cnt.length) add('error', '', `${b.book}: tayanchlar soni raqamlar ro'yxatiga mos emas`, `${at}: ${cnt.map(r => `«${r.text}» ${r.nums.length} ta tayanch, ${r.qty} ta yozilgan`).join('; ')}.`);
      const all = g.rows.flatMap(r => r.nums).filter(n => !isAux(n)), dup = all.filter((n, i) => all.indexOf(n) !== i);
      if (dup.length) add('error', '', `${b.book}: tayanch jadvalda ikki marta yozilgan`, `${at}: №${[...new Set(dup)].join(', ')}.`);
      if (S.length > 2 && g.earth) {
        const no = S.filter(s => !all.includes(s.num)).map(s => s.num), ex = all.filter(n => !main.has(n));
        if (no.length) add('error', '', `${b.book}: jadvalda tayanch yo'q`, `${at}: №${no.join(', ')}.`);
        if (ex.length) add('error', '', `${b.book}: jadvalda mavjud bo'lmagan tayanch`, `${at}: №${ex.join(', ')}. Profilda oxirgi tayanch №${last}.`);
        for (const r of g.rows) { const k = r.nums.filter(n => main.has(n)), an = k.filter(n => isAnchor(main.get(n).type)), odd = an.length * 2 > k.length ? k.filter(n => !an.includes(n)) : an; if (odd.length && odd.length < k.length / 3) add('error', '', `${b.book}: tayanch boshqa turdagi guruhga tushgan`, `${at}: «${r.text}» ro'yxatida №${odd.map(n => `${n} (${main.get(n).type})`).join(', ')}, qolganlari ${main.get(k.find(n => !odd.includes(n))).type.replace(/[+].*/, '')} turida.`); }
      }
      for (const r of g.rows) if (r.per && r.all) { const q = r.qty ?? r.nums.length; if (r.per.length !== r.all.length || r.per.some((v, i) => v * q !== r.all[i])) add('error', '', `${b.book}: osma (podveska) soni xato`, `${at}: №${r.text}, ${r.per.join('; ')} × ${q} tayanch, jami ${r.all.join('; ')} yozilgan.`); }
    }
    for (const s of x.sections || []) {
      const at = pg(s.src), what = s.okgt ? 'OKGT' : 'provod', anc = n => isAnchor(main.get(String(n))?.type);
      const rate = s.rows.filter(r => r.q && r.n).map(r => r.q / r.n).sort((a, c) => a - c)[s.rows.length >> 1];
      for (const r of s.rows) {
        const id = `${at}, ${r.a}–${r.b} uchastka (${what})`;
        if (r.n != null && r.n !== r.b - r.a) add('error', '', `${b.book}: ankerli uchastkada oraliqlar soni xato`, `${id}: ${r.b - r.a} ta bo'lishi kerak, ${r.n} ta yozilgan.`);
        if (r.q != null && r.n && rate && r.q !== rate * r.n) add('error', '', `${b.book}: vibratsiya so'ndirgichlar soni xato`, `${id}: ${f(rate)} × ${r.n} = ${f(rate * r.n)} ta kerak, ${r.q} ta yozilgan.`);
        if (S.length < 3) continue;
        const mid = []; for (let n = r.a + 1; n < r.b; n++) if (anc(n)) mid.push(n);
        const no = [r.a, r.b].filter(n => !main.has(String(n))), pr = [r.a, r.b].filter(n => main.has(String(n)) && !anc(n));
        if (mid.length) add('error', '', `${b.book}: ankerli uchastka chegarasi noto'g'ri`, `${id}: ichida ankerli tayanch bor: №${mid.map(n => `${n} (${main.get(String(n)).type})`).join(', ')}. Uchastka shu tayanchda bo'linishi kerak${no.length ? `. №${no.join(', ')} profilda yo'q (portal bo'lsa, shunday yozing)` : ''}.`);
        else if (no.length) add('warn', '', `${b.book}: uchastkada mavjud bo'lmagan tayanch`, `${id}: №${no.join(', ')} profilda yo'q.`);
        if (pr.length) add('error', '', `${b.book}: uchastka oraliq tayanchda tugagan`, `${id}: №${pr.join(', ')} ankerli emas.`);
      }
      const sum = s.rows.reduce((a, r) => a + (r.q || 0), 0); if (s.total != null && sum && sum !== s.total) add('error', '', `${b.book}: so'ndirgichlar jami soni xato`, `${at}: qatorlar yig'indisi ${sum}, jami ${s.total} yozilgan.`);
      const gap = s.rows.slice(1).filter((r, i) => r.a !== s.rows[i].b).map(r => `${s.rows[s.rows.indexOf(r) - 1].b}–${r.a}`); if (gap.length) add('info', '', `${b.book}: jadvalda uchastka tushib qolgan`, `${at} (${what}): №${gap.join(', ')} oralig'i yo'q. OKGT alohida ustunlarga o'tkazilgan bo'lsa, izohda ko'rsating.`);
    }
    // fundament shifridagi "+4хПК-1А" yig'indisi
    const need = {}; for (const g of x.groups || []) for (const r of g.rows) for (const m of (r.found || '').matchAll(/\+ ?(\d+) ?[хx×] ?([А-ЯA-Z]+-?\d+\S*)/gi)) need[markKey(m[2])] = (need[markKey(m[2])] || 0) + m[1] * r.nums.length;
    for (const i of x.items || []) { const q = need[markKey(i.mark)]; if (q && q !== i.qty) add('error', '', `${b.book}: element soni xato`, `${i.mark}: tayanchlar bo'yicha ${q} ta, jamlamada ${i.qty} ta.`); }
    if (x.list) {
      const { max, of, dup, gap } = x.num, L = x.list, bad = [];
      if (dup.length) bad.push(`takrorlangan: ${dup.map(n => `${n}-varaq (${L.filter(s => s.no === n).map(s => pg(s.src)).join(', ')})`).join(', ')}`);
      if (gap.length) bad.push(`yo'q: ${gap.reduce((l, v) => { const e = l[l.length - 1]; if (e && e[1] === v - 1) e[1] = v; else l.push([v, v]); return l; }, []).map(([a, b]) => a === b ? a : `${a}–${b}`).join(', ')}-varaq`);
      if (of && of !== max) bad.push(`1-varaqda «Листов ${of}» yozilgan, oxirgi varaq raqami ${max}`);
      if (bad.length) add('warn', '', `${b.book}: shtampdagi varaq raqamlari mos emas`, bad.join('; ') + '.');
      const alien = L.filter(s => s.code && bookOf(s.code) && bookOf(s.code) !== b.book); if (alien.length && b.book) add('warn', '', `${b.book}: shtampda boshqa kitob belgisi`, alien.map(s => `${pg(s.src)}: ${s.code}`).join(', ') + '.');
      const lost = L.filter(s => missed(s) && !['prof', 'over'].includes(s.kind) && !x.blank?.some(q => q.src === s.src)); if (lost.length) add('warn', '', `${b.book}: varaq o'qilmadi`, lost.map(s => `${s.no ? s.no + '-varaq' : pg(s.src)} «${s.title}»`).join('; ') + ". Shtampga ko'ra jadval bo'lishi kerak, lekin u topilmadi. Qo'lda tekshiring.");
    }
    if (x.sheets?.length) add('info', '', `${b.book}: varaqlar ro'yxatida nomuvofiqlik`, x.sheets.map(s => `«${s.t}» ${s.n} varaq, ${s.w} л. yozilgan`).join('; ') + '.');
    if (x.blank?.length) add('info', '', `${b.book}: o'qib bo'lmagan betlar`, `${x.blank.map(p => `${pg(p.src)} («${p.t}»)`).join(', ')}. Jadval rasm qilib qo'yilgan, qo'lda tekshiring.`);
  }

  // kitoblardagi jamlama va spetsifikatsiya
  const specs = files.filter(b => /\.С$/.test(b.book) && !isCross(b) && b.spec.length);
  for (const sp of specs) for (const b of files) {
    if (b === sp) continue;
    const bad = [];
    for (const i of of(b).items || []) {
      if (typeKey(markKey(i.mark)) && S.some(s => typeKey(markKey(s.type)) === typeKey(markKey(i.mark)))) continue; // tayanchlar alohida sanaladi
      const k = markKey(i.mark), r = sp.spec.filter(s => s.what !== 'wire' && (s.marks || []).some(m => m === k || typeKey(m) === typeKey(k) || (m.startsWith(k) && m.length - k.length < 2))); if (!r.length) continue;
      const q = r.reduce((a, s) => a + s.qty, 0); if (i.min ? q < i.qty : q !== i.qty) bad.push(`${i.mark}: ${b.book} da ${i.qty}, ${sp.book} da ${f(q)}`);
    }
    if (bad.length) add('error', '', `${sp.book}: miqdor ${b.book} kitobiga mos emas`, bad.join('; ') + '.');
  }
}

const SKIP = /^(ГОСТ|ТУ|М\d|Ø|Сталь)/i;
/** Shtamp nomiga ko'ra ma'lumot bo'lishi kerak edi, lekin o'qilmadi. */
export const missed = s => !!s.kind && !s.read?.length;
/** Spetsifikatsiyani qayta hisoblash: varaqdagi tarkib × shu varaqning loyihadagi soni. */
/** Fundament komplektida keladi, spetsifikatsiyada alohida yozilmaydi. */
const KIT = /оголов|анкерн\S* болт/i;
export const RES = 3; // zaxira, %
export function recount(files, res = RES) {
  const sp = files.find(b => b.book === 'ЭВЛ.С' && b.spec.length) || files.find(b => /\.С$/.test(b.book) && !isCross(b) && b.spec.length); if (!sp) return null;
  const portals = Math.max(0, ...files.map(b => b.x?.portals || 0)), need = new Map(), used = new Set();
  for (const b of files) {
    if (b === sp || isCross(b) || !b.x?.asm?.length) continue;
    // bitta tayanch guruhiga bir necha varaq tegishli bo'lsa (sxema va mahkamlash), takror element bir marta olinadi
    const by = {};
    for (const a of b.x.asm) {
      const U = b.x.use.filter(u => u.sheet === a.sheet), gs = a.portal ? [['portal', portals]] : U.map((u, i) => [u.group || a.sheet + ':' + i, u.qty]);
      for (const [g, k] of gs) for (const i of a.items) { if (SKIP.test(i.mark) || !k) continue; const key = markKey(i.mark); by[key] ||= { mark: i.mark, name: i.name, g: {} }; const o = by[key].g[g]; if (!o || o.v < i.qty * k) by[key].g[g] = { v: i.qty * k, sheet: a.sheet, n: k, per: i.qty }; }
    }
    for (const [key, v] of Object.entries(by)) { const e = need.get(key) || { key, mark: v.mark, name: v.name, by: {}, need: 0, src: [] }, q = Object.values(v.g).reduce((a, c) => a + c.v, 0);
      for (const c of Object.values(v.g)) { const z = e.src.find(o => o.book === b.book && o.sheet === c.sheet && o.per === c.per); if (z) z.n += c.n; else e.src.push({ book: b.book, sheet: c.sheet, n: c.n, per: c.per }); }
      e.by[b.book] = q; e.need += q; e.name ||= v.name; need.set(key, e); }
  }
  if (!need.size) return null;
  const like = (m, k) => m === k || (Math.min(m.length, k.length) > 4 && Math.abs(m.length - k.length) < 2 && (m.startsWith(k) || k.startsWith(m)));
  const base = sp.spec.some(s => (s.marks || []).some(m => /^Ф\d/.test(m))); // fundamentning o'zi spetsifikatsiyada bormi
  // yaxlitlash har xil bo'lishi mumkin, shuning uchun 1 donagacha farq ortiqcha hisoblanmaydi
  const want = e => Math.ceil(e.need * (1 + res / 100) - 1e-9), rows = [...need.values()].map(e => { const r = sp.spec.filter(s => /^(шт)?$/.test(s.unit) && (s.marks || []).some(m => like(m, e.key))); r.forEach(q => used.add(q)); const have = r.length ? r.reduce((a, q) => a + q.qty, 0) : null; return { ...e, have, st: have == null ? (KIT.test(e.name) && base ? 'kit' : 'none') : have < e.need ? 'less' : have > want(e) + 1 ? 'more' : 'ok', want: want(e) }; });
  const items = new Set(files.flatMap(b => (b.x?.items || []).map(i => markKey(i.mark))));
  return { book: sp.book, rows, rest: sp.spec.filter(s => s.unit === 'шт' && s.what !== 'sup' && !used.has(s) && !(s.marks || []).some(m => items.has(m))).map(s => s.key) };
}

/** Girlyandalar: har varaq bo'yicha vedomostdagi soni va vedomost ostidagi yakun. */
export function hangers(files) {
  return files.flatMap(b => {
    const x = b.x; if (isCross(b) || !x?.use?.length || !x.groups.some(g => g.mount)) return [];
    const m = new Map(); for (const u of x.use) m.set(u.sheet, (m.get(u.sheet) || 0) + u.qty);
    const rows = [...m].sort((a, c) => a[0] - c[0]).map(([sheet, n]) => { const a = x.asm.find(a => a.sheet === sheet); return { book: b.book, sheet, n, name: a?.title || '', miss: !a }; });
    const left = [...(x.tot || [])]; // bir xil nomli podveskalarda soni teng bo'lgani olinadi
    const take = (r, ok) => { const i = left.findIndex(t => ok(t, r)); if (i >= 0) r.tot = left.splice(i, 1)[0].qty; };
    const same = (t, r) => r.name && hangKey(t.name) === hangKey(r.name);
    for (const r of rows) take(r, (t, r) => same(t, r) && t.qty === r.n);
    for (const r of rows) if (r.tot == null) take(r, (t, r) => t.qty === r.n);
    for (const r of rows) if (r.tot == null) take(r, same);
    const un = rows.filter(r => r.tot == null); if (un.length === left.length) un.forEach((r, i) => { r.tot = left[i].qty; }); // nomi o'qilmasa, tartib bo'yicha
    return rows.map(r => ({ ...r, st: r.tot == null || r.miss ? 'info' : r.tot === r.n ? 'ok' : 'error' }));
  });
}
/** Tayanchlar: ОФ vedomostidagi ro'yxat, uning yakuni, ЭВР profili va spetsifikatsiya. */
export function supports(files, S) {
  const of = files.find(b => b.x?.groups?.some(g => !g.mount && g.rows.some(r => r.sheets?.length))); if (!of) return null;
  const sp = files.find(b => b.book === 'ЭВЛ.С' && b.spec.length) || files.find(b => /\.С$/.test(b.book) && !isCross(b) && b.spec.length), m = new Map(), K = t => typeKey(markKey(t));
  for (const r of of.x.groups.flatMap(g => g.mount || g.earth ? [] : g.rows)) { if (!r.type) continue; const k = K(r.type), e = m.get(k) || { type: r.type, nums: [], n: 0 }; e.nums.push(...r.text.split(/,\s*/)); e.n += r.nums.length; m.set(k, e); }
  if (sp) for (const s of sp.spec) if (s.what === 'sup' || /^СК\d+-ОКГТ/.test(s.key || '')) { const k = K(s.key); if (!m.has(k)) m.set(k, { type: s.key, nums: [], n: 0 }); }
  const sum = (l, k, q) => { const r = l.filter(k); return r.length ? r.reduce((a, c) => a + q(c), 0) : null; };
  const rows = [...m].map(([k, e]) => {
    const tot = sum(of.x.items || [], i => K(i.mark) === k, i => i.qty), have = sp ? sum(sp.spec.filter(s => /^(шт)?$/.test(s.unit)), s => K(s.key || '') === k, s => s.qty) : null, main = isAux(e.nums[0] || '') || !S.length ? null : S.filter(s => K(s.type) === k).length;
    return { ...e, nums: e.nums.sort((a, b) => parseInt(a) - parseInt(b)).join(', '), tot, have, main, st: (sp && have !== e.n) || (main != null && main !== e.n) || (tot != null && tot !== e.n) ? 'error' : 'ok' };
  });
  return { book: of.book, spec: sp?.book, rows, total: of.x.supTot };
}

export function details(all, S, add, res) {
  const files = all.filter(b => !isCross(b));
  const main = new Map(S.map(s => [s.num, s])), R = recount(files, res), E = files.find(b => b.x?.prof), at = r => Object.entries(r.by).map(([b, q]) => `${b} ${q}`).join(' + '), nm = r => r.mark + (r.name ? ` (${r.name.split(',')[0].slice(0, 48)})` : '');
  if (R) {
    const g = st => R.rows.filter(r => r.st === st);
    if (g('less').length) add('error', '', `${R.book}: miqdor yetmaydi`, g('less').map(r => `${nm(r)}: ${r.need} ta kerak (${at(r)}), ${f(r.have)} ta yozilgan`).join('; ') + '.');
    if (g('none').length) add('error', '', `${R.book}: element spetsifikatsiyada yo'q`, g('none').map(r => `${nm(r)}: ${r.need} ta kerak (${at(r)})`).join('; ') + '.');
    // zaxira faqat armatura va izolyatorlarga qaraladi, tayanch va fundament elementlariga emas
    const few = R.rows.filter(r => r.st === 'ok' && r.src.some(s => s.book !== 'ОФ') && r.have + 1 < r.want); if (few.length) add('info', '', `${R.book}: zaxira ${f(res ?? RES)}% dan kam`, few.map(r => `${r.mark}: ${r.need} ta kerak, zaxira bilan ${r.want} ta, ${f(r.have)} ta yozilgan`).join('; ') + '.');
    if (g('more').length) add('warn', '', `${R.book}: miqdor ortiqcha`, g('more').map(r => `${nm(r)}: ${r.need} ta kerak (${at(r)}), ${f(res ?? RES)}% zaxira bilan ${r.want} ta, ${f(r.have)} ta yozilgan`).join('; ') + '.');
  }
  const G = hangers(files), Q = supports(files, S), hb = G.filter(r => r.st === 'error'), hm = G.filter(r => r.miss);
  if (hb.length) add('error', '', 'Girlyandalar yakuni vedomostga mos emas', hb.map(r => `${r.book} л.${r.sheet}${r.name ? ` (${r.name})` : ''}: qatorlar bo'yicha ${r.n} ta, yakunda ${r.tot} ta`).join('; ') + '.');
  if (hm.length) add('warn', '', "Girlyanda varag'i o'qilmadi", hm.map(r => `${r.book} л.${r.sheet}: ${r.n} ta girlyanda, varaq tarkibi topilmadi`).join('; ') + ". Materiallar hisobiga kirmagan.");
  if (Q) {
    const bad = Q.rows.filter(r => r.st === 'error'), t = Q.rows.reduce((a, r) => a + (r.tot || 0), 0), no = Q.rows.filter(r => r.n && r.tot == null), any = Q.rows.some(r => r.tot != null);
    if (bad.length) add('error', '', 'Tayanchlar soni mos emas', bad.map(r => `${r.type}: ${Q.book} ro'yxatida ${r.n} ta${r.tot != null ? `, ${Q.book} yakunida ${r.tot} ta` : ''}${r.main != null ? `, ЭВР da ${r.main} ta` : ''}${Q.spec ? `, ${Q.spec} da ${r.have == null ? "yo'q" : r.have + ' ta'}` : ''}`).join('; ') + '.');
    if (any && Q.total != null && Q.total !== t) add('error', '', `${Q.book}: tayanchlar yakuni xato`, `Turlar yig'indisi ${t} ta, «Всего» da ${Q.total} ta.`);
    if (any && no.length) add('info', '', `${Q.book}: tayanch yakuniy jadvalda yo'q`, `«Количество опор» jadvaliga kirmagan: ${no.map(r => `${r.type} (${r.nums}), ${r.n} ta`).join('; ')}.`);
  }
  for (const b of files) for (const r of (b.x?.groups || []).flatMap(g => g.rows)) {
    const m = r.found?.match(/^(\S+?)(?:\+(\d)[хx×](\S+))?$/), a = m && r.sheets?.length === 1 && b.x.asm.find(a => a.sheet === r.sheets[0]); if (!a || !/^Ф\d/.test(m[1])) continue;
    const q = k => a.items.find(i => markKey(i.mark) === markKey(k))?.qty || 0, pl = a.items.find(i => /^ПК-/.test(i.mark));
    if (!q(m[1]) || (m[3] ? q(m[3]) !== +m[2] : pl)) add('error', '', `${b.book}: fundament turi varaqqa mos emas`, `№${r.text}: vedomostda ${r.found}, ${a.sheet}-varaqda ${a.items.slice(0, 4).map(i => `${i.qty}×${i.mark}`).join(', ')}.`);
  }
  for (const b of files) {
    const nu = (/\.С$/.test(b.book) ? b.spec : []).filter(s => s.unit === '' && s.text); if (nu.length) add('info', '', `${b.book}: o'lchov birligi yozilmagan`, nu.map(s => `${s.text.split(' | ')[0]}: ${f(s.qty)}`).join('; ') + '.');
    const x = b.x || {}, bad = [];
    for (const a of x.asm || []) {
      const first = a.items[0], n = first && /^КГ[НП]/.test(first.mark) ? first.qty : 0, id = `${a.sheet || pg(a.src)}-varaq`; if (!n) continue;
      const link = a.items.find(i => /^ПРР-12/.test(i.mark)), ins = a.items.find(i => /^ПС[ДВ]?\d/.test(i.mark));
      const L = a.dims.len || a.dims.link, z = n > 1 ? `, ${n} zanjir` : '';
      if (a.dims.len && a.dims.len !== a.dims.link) bad.push(`${id}: o'lcham ${a.dims.link} × 490 yozilgan, umumiy uzunlik ${a.dims.total} mm uchun ${a.dims.len} × 490 bo'lishi kerak`);
      if (link && L && link.qty !== L * n) { bad.push(`${id}: ${link.mark} chizma bo'yicha ${L} × 490 mm${z}, ya'ni ${L * n} ta kerak, jadvalda ${link.qty} ta`); const q = x.use.filter(u => u.sheet === a.sheet).reduce((s, u) => s + u.qty, 0) * (L * n - link.qty), r = R?.rows.find(r => r.key === markKey(link.mark)); if (r && r.have != null && q) bad.push(`shunga ko'ra ${R.book} da ${link.mark} ${r.need + q} ta bo'lishi kerak, ${f(r.have)} ta yozilgan`); }
      const d = a.dims.ins; if (d && d.n * d.h !== d.sum) bad.push(`${id}: ${d.n} × ${d.h} = ${d.n * d.h}, ${d.sum} yozilgan`);
      if (d && ins && ins.qty !== d.n * n) bad.push(`${id}: izolyator chizmada ${d.n} ta${n > 1 ? ` × ${n} zanjir` : ''}, jadvalda ${ins.qty} ta`);
    }
    if (bad.length) add('error', '', `${b.book}: girlyanda chizmasi va jadvali mos emas`, bad.join('; ') + '.');
    const T = new Map((E?.x.prof.turns || []).map(t => [t.num, t.ang])), ft = x.foot || [], wrong = [];
    for (const q of ft) {
      const t = T.get(q.num), m = main.get(q.num), id = `${q.sheet || pg(q.src)}-varaq, №${q.num}`;
      if (t && (t.side !== q.ang.side || Math.abs(t.deg - q.ang.deg) > .005)) wrong.push(`${id}: burilish burchagi ${q.ang.t}, profilda ${t.t}`);
      if (m && typeKey(m.type) !== typeKey(q.type)) wrong.push(`${id}: ${q.type}, profilda ${m.type}`);
      const ms = R && files.find(z => z.book === R.book).spec.find(s => s.what === 'sup' && typeKey(s.key) === typeKey(q.type))?.mass; if (ms && q.mass && ms !== q.mass) wrong.push(`${id}: tayanch massasi ${q.mass} kg, spetsifikatsiyada ${ms} kg`);
      const u = x.use.find(u => u.sheet === q.sheet); if (u?.group && u.group !== q.num) wrong.push(`${q.sheet}-varaq №${q.num} uchun, vedomostda bu varaq №${u.group} ga berilgan`);
    }
    const spc = R && files.find(z => z.book === R.book).spec, ms = [];
    if (spc) for (const i of new Map((x.asm || []).flatMap(a => a.items).filter(i => i.mass).map(i => [markKey(i.mark), i])).values()) { const s = spc.filter(s => (s.marks || []).includes(markKey(i.mark)) && s.mass); if (s.length && !s.some(q => Math.abs(q.mass - i.mass) <= .01 * i.mass)) ms.push(`${i.mark}: ${f(i.mass)} kg, ${R.book} da ${f(s[0].mass)} kg`); }
    if (ms.length) add('warn', '', `${b.book}: element massasi spetsifikatsiyaga mos emas`, ms.join('; ') + '.');
    if (wrong.length) add('error', '', `${b.book}: tayanch varag'idagi ma'lumot mos emas`, wrong.join('; ') + '.');
    // spetsifikatsiyadagi "ОФ, л. 12" havolalari
    const of = files.find(z => z.book === 'ОФ' && z.x?.index?.length), refs = [];
    if (of && /\.С$/.test(b.book)) for (const s of b.spec) {
      const m = s.text?.match(/ОФ[.,] ?л\.? ?(\d+)/); if (!m) continue;
      const key = s.what === 'sup' ? typeKey(markKey(s.key)) : /ОКГТ/.test(s.text) ? markKey(s.key) : null, w = s.text.match(/[а-яё]{9,}/gi) || [];
      const hit = of.x.index.filter(i => key ? typeKey(markKey(i.t)).includes(key) : w.some(q => /заград|хомут/i.test(q) && i.t.toLowerCase().includes(q.toLowerCase()))); if (hit.length && !hit.some(i => i.n === +m[1])) refs.push(`${key ? s.key : s.text.split(' | ').find(t => /заград|хомут/i.test(t))}: «ОФ, л. ${m[1]}» yozilgan, ОФ da ${hit.map(i => i.n).join(', ')}-varaq`);
    }
    if (refs.length) add('warn', '', `${b.book}: varaq raqamiga havola xato`, refs.join('; ') + '.');

    // nima tekshirilgani: jim o'tgan tekshiruv ham ko'rinsin
    const done = [];
    if (b.book !== (E?.book || 'ЭВР') && !isCross(b) && b.sup?.length && S.length) done.push(`${b.sup.length} ta tayanch raqami va turi ЭВР bilan solishtirildi`);
    if (x.groups?.length) done.push(`tayanchlar ro'yxati va soni (${x.groups.reduce((a, g) => a + g.rows.length, 0)} guruh)`);
    if (x.sections?.length) done.push(`${x.sections.reduce((a, s) => a + s.rows.length, 0)} ta ankerli uchastka`);
    if (x.prof) done.push(`bo'ylama profil ${x.prof.sheets?.length || 1} varaq: ${(x.prof.sheets || []).map(o => `${pg(o.src)} №${o.a}–${o.b}`).join(', ')}`);
    if (x.calc) done.push(`${x.calc.rows.length} ta gabarit hisobi`);
    if (x.reg) done.push(`${x.reg.list.length} ta kesishma piketi`);
    if (x.asm?.length) done.push(`${x.asm.length} ta varaq tarkibi (${x.asm.reduce((a, s) => a + s.items.length, 0)} qator)`);
    if (ft.length) done.push(`${ft.length} ta ankerli tayanch varag'i: raqam, shifr, burilish burchagi, massa`);
    if (R?.book === b.book) done.push(`${R.rows.length} ta element miqdori qayta hisoblandi, ${R.rows.filter(r => r.st === 'ok').length} tasi mos${R.rows.some(r => r.st === 'kit') ? `, fundament komplektida keladi: ${R.rows.filter(r => r.st === 'kit').map(r => r.mark).join(', ')}` : ''}${R.rest.length ? `. Qayta hisoblab bo'lmagani: ${[...new Set(R.rest)].join(', ')}` : ''}`);
    if (done.length) add('ok', '', `${b.book}: nima tekshirildi`, done.join('; ') + '.');
  }
}
