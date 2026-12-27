// Kitoblar ichidagi va oralaridagi nomuvofiqliklar (varaqlardan o'qilgan ma'lumot bo'yicha).
import { typeKey, markKey, sameKind } from './vl-sheets.js';
import { CROSS, minVL } from './vl-norms.js';
import { isAnchor } from './vl-extract.js';

const f = (v, d = 2) => String(+(+v).toFixed(d)).replace('.', ',');
const P = v => `${Math.floor(v / 100)}+${String(Math.round(v % 100)).padStart(2, '0')}`;
const pg = s => String(s || '').split(', ').pop();
const isAux = n => /[а-яa-z]$/i.test(n); // 30а, 31б: OKGT uchun alohida ustunlar

export function books(files, S, U, L, add) {
  const main = new Map(S.map(s => [s.num, s])), of = b => b.x || {}, E = files.find(b => of(b).prof || of(b).reg || of(b).calc);
  const last = Math.max(0, ...S.map(s => parseInt(s.num)));

  if (E) {
    const { prof, over, reg, calc } = E.x;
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
    if (x.sheets?.length) add('info', '', `${b.book}: varaqlar ro'yxatida nomuvofiqlik`, x.sheets.map(s => `«${s.t}» ${s.n} varaq, ${s.w} л. yozilgan`).join('; ') + '.');
    if (x.blank?.length) add('info', '', `${b.book}: o'qib bo'lmagan betlar`, `${x.blank.map(p => `${pg(p.src)} («${p.t}»)`).join(', ')}. Jadval rasm qilib qo'yilgan, qo'lda tekshiring.`);
  }

  // kitoblardagi jamlama va spetsifikatsiya
  const specs = files.filter(b => /\.С$/.test(b.book) && b.spec.length);
  for (const sp of specs) for (const b of files) {
    if (b === sp) continue;
    const bad = [];
    for (const i of of(b).items || []) {
      const k = markKey(i.mark), r = sp.spec.filter(s => s.what !== 'wire' && (s.marks || []).some(m => m === k || typeKey(m) === typeKey(k) || (m.startsWith(k) && m.length - k.length < 2))); if (!r.length) continue;
      const q = r.reduce((a, s) => a + s.qty, 0); if (i.min ? q < i.qty : q !== i.qty) bad.push(`${i.mark}: ${b.book} da ${i.qty}, ${sp.book} da ${f(q)}`);
    }
    if (bad.length) add('error', '', `${sp.book}: miqdor ${b.book} kitobiga mos emas`, bad.join('; ') + '.');
  }
}
