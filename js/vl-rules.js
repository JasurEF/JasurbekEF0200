import { GROUND, CROSS, minVL, minR, MAXSPAN, CORONA } from './vl-norms.js';
import { BOOKS, isCross, wireOf, isAnchor, typeU } from './vl-extract.js';
import { typeKey } from './vl-sheets.js';
import { mixed } from './vl-project.js';
import { books, details, supports, RES } from './vl-books.js';

const f = (v, d = 2) => String(+(+v).toFixed(d)).replace('.', ',');
const LAB = { U: 'Kuchlanish', wire: 'Provod markasi', okgt: 'OKGT markasi', L: 'Liniya uzunligi', n: 'Tayanchlar soni', circuits: 'Zanjirlar soni' };
export const FACTS = Object.entries(LAB);
const same = (k, a, b) => k === 'L' ? Math.abs(a - b) <= .01 * Math.max(a, b) : k === 'wire' ? (a.includes('/') && b.includes('/') ? a === b : a.split('/')[0] === b.split('/')[0]) : String(a) === String(b);
const count = l => { const c = {}; for (const x of l) if (x) c[x] = (c[x] || 0) + 1; return c; };

/** Kitoblardan olingan qiymat: eng ko'p uchragani. Qo'lda kiritilgani ustun. */
export function auto(st) {
  const pick = k => { const c = {}; for (const b of st.files) { if (isCross(b) && st.files.some(q => !isCross(q))) continue; const v = fact(b, k); if (v != null && v !== '') c[v] = (c[v] || 0) + 1; } const e = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return e ? (isNaN(e[0]) ? e[0] : +e[0]) : null; };
  const o = {}; for (const k of ['U', 'wire', 'okgt', 'L', 'circuits', 'lim', 'nOkgt']) o[k] = st.opt[k] ?? pick(k);
  return { split: 1, ice: 10, res: RES, ...Object.fromEntries(Object.entries(st.opt).filter(e => e[1] != null)), ...o, circuits: o.circuits || 1 };
}
export const fact = (b, k) => k === 'n' ? (b.sup?.length ? new Set(b.sup.map(s => s.num)).size : b.facts?.n) ?? null : b.facts?.[k] ?? null;

export function check(st) {
  const out = [], add = (sev, ref, title, text, go) => out.push({ sev, ref, title, text, go }), o = auto(st), U = o.U, w = o.wire && wireOf(o.wire);
  const S = st.sup, X = st.cross, files = st.files.filter(b => b.book);

  // 1. Kitoblararo moslik
  if (files.length) {
    const miss = BOOKS.filter(b => !files.some(x => x.book === b));
    if (miss.length) add('info', '', 'Hamma kitob yuklanmagan', 'Yetishmaydi: ' + miss.join(', ') + '. Solishtirish faqat yuklangan kitoblar bo\'yicha.');
  }
  const mx = mixed(files); if (mx.length) add('warn', '', 'Kitoblarda loyiha belgisi har xil', mx.join('; ') + ". Boshqa loyiha kitobi bo'lsa, «Kitoblar» jadvalida uni ko'chiring.");
  const twice = [...new Set(files.map(b => b.book))].map(k => files.filter(b => k && b.book === k)).filter(l => l.length > 1);
  if (twice.length) add('warn', '', 'Bir kitob bir necha fayldan yuklangan', twice.map(l => `${l[0].book}: ${l.map(b => b.name).join(', ')}`).join('; ') + ". Eski va yangi nusxasi bo'lsa, eskisini «Kitoblar» jadvalidan o'chiring, aks holda sonlar qo'shilib ketadi.");
  for (const [k, lab] of FACTS) {
    const v = files.filter(b => !isCross(b)).map(b => [b, fact(b, k)]).filter(x => x[1] != null && x[1] !== '');
    if (v.some(a => v.some(b => !same(k, a[1], b[1])))) add(k === 'circuits' || k === 'okgt' ? 'warn' : 'error', '', `${lab} kitoblarda har xil`, v.map(([b, x]) => `${b.book}: ${typeof x === 'number' ? f(x, 3) : x}`).join('; ') + '.');
  }
  const main = new Map(S.map(s => [s.num, s]));
  for (const b of files) if (b.book !== 'ЭВР' && !isCross(b) && b.sup.length && S.length) {
    const bad = b.sup.filter(s => main.has(s.num) && typeKey(main.get(s.num).type) !== typeKey(s.type)), no = S.filter(s => !b.sup.some(q => q.num === s.num)), extra = b.sup.filter(s => !main.has(s.num));
    if (bad.length) add('error', '', `Tayanch turi ${b.book} kitobida boshqacha`, bad.slice(0, 15).map(s => `№${s.num}: ${main.get(s.num).type} / ${b.book} da ${s.type}`).join('; '));
    if (no.length) add('error', '', `${b.book} kitobida tayanch tushib qolgan`, 'ЭВР da bor, bu kitobda yo\'q: №' + no.map(s => s.num).slice(0, 40).join(', '));
    if (extra.length) add('error', '', `${b.book} kitobida ortiqcha tayanch`, 'ЭВР da yo\'q: №' + extra.map(s => s.num).slice(0, 40).join(', '));
  }
  const cnt = count(S.map(s => typeKey(s.type))), total = S.reduce((a, s, i) => a + (spanAt(S, i) || 0), 0) / 1000;
  for (const b of files) if (b.spec.length && /\.С$/.test(b.book) && !isCross(b)) {
    const sum = what => b.spec.filter(x => x.what === what).reduce((a, x) => (a[typeKey(x.key)] = (a[typeKey(x.key)] || 0) + x.qty, a), {});
    const sp = sum('sup');
    if (S.length && supports(files, S)?.spec !== b.book) for (const t of new Set([...Object.keys(sp), ...(Object.keys(sp).length ? Object.keys(cnt) : [])])) if ((sp[t] || 0) !== (cnt[t] || 0)) add('error', '', `${b.book}: tayanchlar soni to'g'ri kelmaydi`, `${t}: ЭВР jadvalida ${cnt[t] || 0} ta, spetsifikatsiyada ${sp[t] || 0} ta.`);
    for (const [what, k, name] of [['wire', b.facts.perRoute ? 1 : 3 * o.circuits * (o.split || 1), 'provod'], ['okgt', o.nOkgt || 1, 'OKGT']]) {
      const l = b.spec.filter(x => x.what === what && !x.shunt && /^(км|м|km|m)$/.test(x.unit)); if (!l.length || !o.L) continue;
      const q = l.reduce((a, x) => a + x.qty / (/^(м|m)$/.test(x.unit) ? 1000 : 1), 0), need = k * o.L;
      if (q < need * .998) add(what === 'okgt' && q >= o.L ? 'warn' : 'error', '', `${b.book}: ${name} uzunligi yetmaydi`, `Spetsifikatsiyada ${f(q)} km, kamida ${f(need)} km kerak${what === 'wire' && b.facts.perRoute ? ' (trassa uzunligi)' : what === 'wire' ? ` (3 faza × ${o.circuits} zanjir${o.split > 1 ? ' × ' + o.split + ' provod' : ''} × ${f(o.L, 3)} km)` : k > 1 ? ` (${k} ta tros × ${f(o.L, 3)} km)` : ' (liniya uzunligi)'}, salqilik va zaxirasiz.${what === 'okgt' && k > 1 && q >= o.L ? ' Miqdor bitta tros uchun yozilgan bo\'lsa, buni izohda ko\'rsating.' : ''}`);
    }
  }

  books(files, S, U, o.L, add);
  details(files, S, add, o.res);

  if (files.some(isCross)) add('info', '', 'ЭВП hali tekshirilmaydi', "ЭВП va ЭВП.С o'qildi, lekin kesishmalar va qayta qurish materiallari uchun qoida hali yozilmagan. Ularni qo'lda tekshiring.");

  // 2. Umumiy talablar
  if (!U) add('info', '', 'Kuchlanish aniqlanmadi', 'Umumiy ma\'lumotda kuchlanishni tanlang, me\'yorlar shunga bog\'liq.');
  if (w && U) {
    if (w.S < CORONA[U]) add('warn', '2.5.41, 2.5.6-jadval', 'Provod kesimi toj razryadi bo\'yicha kichik', `${w.mark}. ${U} kV uchun kamida АС ${CORONA[U]} diametridagi provod tavsiya etiladi.`);
    if (w.S < (o.ice >= 15 ? 35 : 25)) add('error', '2.5.38, 2.5.4-jadval', 'Provod mexanik mustahkamlik bo\'yicha kichik', `${w.mark}, kamida ${o.ice >= 15 ? 35 : 25} mm².`);
  } else if (U) add('info', '2.5.38', 'Provod markasi aniqlanmadi', 'Umumiy ma\'lumotga kiriting.');
  if (U >= 110 && files.length && !files.some(b => b.facts.tros)) add('warn', '2.5.62', 'Yashin himoya trosi topilmadi', '110–500 kV liniya butun uzunligi bo\'yicha tros bilan himoyalanadi. Istisno: yiliga 20 soatdan kam momaqaldiroq, yomon o\'tkazuvchi grunt yoki muz devori 20 mm dan katta uchastkalar.');
  if (o.ang > 30) add('error', '2.5.65', 'Himoya burchagi katta', `${f(o.ang)}°. Bitta trosli bir ustunli tayanchda 30° dan oshmasligi kerak.`);
  if (U === 110 && o.nSup && o.nTen && o.nTen < o.nSup + 1) add('error', '2.5.60', 'Tortuvchi girlyandada izolyator kam', `Ushlab turuvchi ${o.nSup} ta, tortuvchi ${o.nTen} ta. 110 kV da tortuvchi girlyandada bittaga ko'p bo'lishi kerak.`);

  // 3. Tayanchlar
  const seen = {}; for (const s of S) seen[s.num] = (seen[s.num] || 0) + 1;
  const dup = Object.keys(seen).filter(k => seen[k] > 1); if (dup.length) add('error', '2.5.14', 'Tayanch raqami takrorlangan', '№' + dup.join(', '), 's' + S.find(s => s.num === dup[0]).id);
  const ints = S.map(s => parseInt(s.num)).filter(n => n > 0); if (ints.length > 1) { const have = new Set(ints), gap = []; for (let n = Math.min(...ints); n < Math.max(...ints) && gap.length < 60; n++) if (!have.has(n)) gap.push(n); if (gap.length) add('warn', '2.5.14', 'Tayanch raqamlarida uzilish', 'Jadvalda yo\'q: №' + gap.join(', ')); }
  if (S.length > 1 && o.L && S.slice(0, -1).every((s, i) => spanAt(S, i)) && (total > 1.01 * o.L || o.L - total > .01 * o.L + (S[0].pk > 0 || files.some(b => b.x?.prof) ? 2 * Math.max(...S.map((s, i) => spanAt(S, i) || 0)) / 1000 : 0))) add('error', '', 'Oraliqlar yig\'indisi liniya uzunligiga teng emas', `Yig'indi ${f(total, 3)} km, liniya ${f(o.L, 3)} km.`);
  S.forEach((s, i) => {
    const nx = S[i + 1], go = 's' + s.id, sp = spanAt(S, i), at = nx ? `№${s.num}–${nx.num}` : `№${s.num}`;
    if (!s.type) add('info', '', 'Tayanch turi yozilmagan', '№' + s.num, go);
    if (U && typeU(s.type) && typeU(s.type) < U) add('error', '', 'Tayanch kuchlanishga mos emas', `№${s.num}: ${s.type}, liniya ${U} kV.`, go);
    if (nx && s.pk != null && nx.pk != null) {
      if (nx.pk <= s.pk) add('error', '', 'Piketlar ketma-ketligi buzilgan', at, go);
      else if (s.span != null && Math.abs(nx.pk - s.pk - s.span) > 1) add('error', '', 'Oraliq piketga to\'g\'ri kelmaydi', `${at}: jadvalda ${f(s.span)} m, piketlar farqi ${f(nx.pk - s.pk)} m.`, go);
    }
    const mx = w && /^АС /.test(w.mark) && MAXSPAN[w.S]?.[o.ice >= 20 ? 2 : o.ice >= 15 ? 1 : 0];
    if (sp && mx && sp > mx) add('error', '2.5.39, 2.5.5-jadval', 'Oraliq chegaradan katta', `${at}: ${f(sp)} m, ${w.mark} uchun ${mx} m gacha.`, go);
    if (sp && o.lim && sp > o.lim) add('warn', 'Loyiha chegarasi', 'Oraliq gabarit oraliqdan katta', `${at}: ${f(sp)} m, gabarit oraliq ${f(o.lim)} m. Profil bo'yicha tekshiring.`, go);
    if (U && s.gab != null) { const g = GROUND[s.terr || 'n'], q = g[1](U); if (s.gab < q.min) add('error', q.ref, 'Yergacha gabarit yetmaydi', `${at}: ${f(s.gab)} m, kamida ${f(q.min)} m (${g[0].toLowerCase()} joy).`, go); }
    if (s.R != null && s.rho != null) { if (s.R > minR(s.rho)) add('error', '2.5.75, 2.5.18-jadval', 'Tayanchning yerga ulash qarshiligi katta', `№${s.num}: ${f(s.R)} Om, ρ = ${f(s.rho)} Om·m uchun ${f(minR(s.rho))} Om gacha.`, go); }
    else if (s.R > 30) add('warn', '2.5.75', 'Yerga ulash qarshiligi katta', `№${s.num}: ${f(s.R)} Om. ρ kiritilsa, aniq tekshiriladi.`, go);
  });

  // 4. Kesishmalar
  const noGab = [];
  for (const x of X) {
    const go = 'x' + x.id, K = CROSS[x.kind], at = `${x.name || K?.[0] || 'Kesishma'}${x.from ? `, №${x.from}–${x.to}` : ''}`;
    if (!K || !U) { if (!K) add('info', '', 'Kesishma turi tanlanmagan', at, go); continue; }
    const a = main.get(String(x.from)), b = main.get(String(x.to)), i = S.indexOf(a), sp = i >= 0 ? spanAt(S, i) : null;
    let q = K[2]?.(U);
    if (x.kind === 'vl' || x.kind === 'railE') {
      const hi = x.kind === 'vl' ? Math.max(U, x.U2 || 0) : U;
      if (hi >= 500) { add('info', '2.5.119', '500 kV bilan kesishma', `${at}. 2.5.21-jadvalning 500 kV qismi bo'yicha qo'lda tekshiring.`, go); }
      else if (sp && x.dist != null && minVL(hi, sp, x.dist) != null) q = { min: minVL(hi, sp, x.dist), ref: x.kind === 'vl' ? '2.5.119, 2.5.21-jadval' : '2.5.139, 2.5.21-jadval' };
      else add('info', '2.5.119, 2.5.21-jadval', 'Masofa me\'yorini hisoblash uchun ma\'lumot kam', `${at}. Oraliq uzunligi va eng yaqin tayanchgacha masofa kerak (yoki jadval chegarasidan tashqarida).`, go);
      if (x.kind === 'vl' && x.U2 > U) add('warn', '2.5.118', 'Pastroq kuchlanishli liniya yuqoridan o\'tmasligi kerak', `${at}. ${x.U2} kV liniya ${U} kV dan yuqorida bo'lishi kerak. Istisno: 120 mm² va undan katta provod, 220 kV gacha.`, go);
    }
    if (x.kind === 'cable') continue;
    if (x.kind === 'pipeU') { if (U >= 110 && x.ang != null && x.ang < 60) add('warn', '2.5.166', 'Kesishish burchagi 60° dan kichik', `${at}: ${f(x.ang)}°. Yangi magistral gaz va neft quvurlari uchun kamida 60°.`, go); continue; }
    if (q) {
      if (x.gab == null) noGab.push([x, `${at}${x.pk != null ? `, ПК ${Math.floor(x.pk / 100)}+${String(Math.round(x.pk % 100)).padStart(2, '0')}` : ''} (kamida ${f(q.min)} m)`]);
      else if (x.gab < q.min) add('error', q.ref, 'Kesishmada gabarit yetmaydi', `${at}: ${f(x.gab)} m, kamida ${f(q.min)} m.`, go);
    }
    const mid = a && b && !(isAnchor(a.type) && isAnchor(b.type)), big = w && w.S >= 120;
    if (mid && x.kind === 'railE') add('error', '2.5.140', 'Temir yo\'l kesishmasida ankerli tayanch kerak', `${at}: ${a.type}, ${b.type}.`, go);
    if (mid && x.kind === 'rail') add('warn', '2.5.140', 'Temir yo\'l toifasini tekshiring', `${at}: ${a.type}, ${b.type}. Umumiy foydalanishdagi elektrlashgan yoki elektrlashtiriladigan yo'lda ankerli tayanch shart.`, go);
    if (mid && x.kind === 'road' && /(?<![IVХ\d])(I|1)(?:-?[абвab])? ?(?:-?[йя] )?(?:техн\S* )?(?:кат|toif)|категори\S* (I|1)(?![IV\d])/i.test(x.name)) add('error', '2.5.143', 'I toifali yo\'lda ankerli tayanch kerak', `${at}: ${a.type}, ${b.type}.`, go);
    if (mid && !big && w && ['comm', 'pipe', 'river'].includes(x.kind)) add('error', { comm: '2.5.130', pipe: '2.5.162', river: '2.5.152' }[x.kind], 'Bu kesishmada ankerli tayanch kerak', `${at}: ${a.type}, ${b.type}. Oraliq tayanch faqat 120 mm² va undan katta provodda mumkin.`, go);
    if (w && w.S < 185 && ['road', 'rail', 'railE', 'comm', 'pipe', 'tram', 'troll'].includes(x.kind)) x._em = 1; else delete x._em;
  }
  if (noGab.length) add('info', '2.5.119, 2.5.139, 2.5.144, 2.5.164', 'Gabarit ko\'rsatilmagan kesishmalar', noGab.map(g => g[1]).join('; ') + '.', 'x' + noGab[0][0].id);
  const em = X.filter(x => x._em); if (em.length) add('info', '2.5.130, 2.5.139, 2.5.144, 2.5.164', 'Provod uzilgan holatni ham tekshiring', `Kesim 185 mm² dan kichik, shuning uchun ${em.length} ta kesishmada qo'shni oraliqda provod uzilgan holat hisobi bo'lishi kerak.`);
  const r = { error: 0, warn: 1, info: 2, ok: 3 };
  return out.sort((a, b) => r[a.sev] - r[b.sev]);
}
export const spanAt = (S, i) => S[i].span ?? (S[i + 1] && S[i].pk != null && S[i + 1].pk > S[i].pk ? S[i + 1].pk - S[i].pk : null);
