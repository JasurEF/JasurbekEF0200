// Qoidalar. Har bir natija: {sev: 'error'|'warn'|'info', ref, title, text, row?}
import { ampacity, minPE, RHO, TRIP } from './norms.js';
import { norm } from './extract.js';

const f = (v, d = 1) => String(+(+v).toFixed(d)).replace('.', ',');
export const DEFAULTS = { ed: 'uz', residential: true, dU: 5, Zs: null };
export const current = r => r.P ? r.P * 1000 / ((r.phases === 3 ? Math.sqrt(3) * 380 : 220) * (r.cos || (r.phases === 3 ? .85 : .95))) : null;

export function checkRow(r, opt = DEFAULTS) {
  const out = [], add = (sev, ref, title, text) => out.push({ sev, ref, title, text, row: r.id });
  const uz = opt.ed !== '7', al = r.mat === 'Al', three = r.phases === 3, Ip = current(r);
  if (!r.S || !r.cores) { add('info', '', 'Kabel kesimi ko\'rsatilmagan', 'Kesimni kiriting, shunda liniya tekshiriladi.'); return out; }
  const I = ampacity(r);
  if (!I) add('info', '1.3.10', 'Ruxsat etilgan tok jadvalda yo\'q', `${r.cores}x${f(r.S)} uchun bu yotqizish usulida qiymat topilmadi, qo'lda tekshiring.`);
  if (!r.In) add('info', '3.1.8', 'Himoya apparati topilmadi', 'Avtomat nominalini jadvalga kiriting.');
  if (I && r.In) {
    if (r.In > I.full) add('error', `3.1.11, ${I.ref}`, 'Avtomat kabelni himoya qilmaydi', `Avtomat ${r.In} A, kabelning ruxsat etilgan toki ${f(I.i)} A. Kesimni oshiring yoki nominalni kamaytiring.`);
    else if (r.In > I.i) add('warn', `3.1.11, ${I.ref}`, 'Kabel toki 0,92 koeffitsiyent bilan yetmaydi', `Avtomat ${r.In} A, 4–5 tomirli kabel uchun ${f(I.i)} A (uch tomirli bo'yicha ${f(I.full)} A).`);
  }
  if (Ip && r.In && Ip > r.In) add('error', '3.1.4', 'Avtomat nominali hisobiy tokdan kichik', `Hisobiy tok ${f(Ip)} A, avtomat ${r.In} A.`);
  if (Ip && I && Ip > I.i) add('error', `1.3.2, ${I.ref}`, 'Kabel hisobiy tokni ko\'tarmaydi', `Hisobiy tok ${f(Ip)} A, ruxsat etilgani ${f(I.i)} A.`);
  if (opt.residential) {
    const min = uz ? (r.kind === 'feeder' ? (al ? 4 : 2.5) : (al ? 2.5 : 1)) : r.kind === 'feeder' ? 2.5 : 1.5;
    if ((uz || !al) && r.S < min) add('error', uz ? '7.1.33, 7.1.1-jadval' : '7.1.34', 'Kesim eng kichik qiymatdan kam', `${f(r.S)} mm², kamida ${f(min)} mm² (${al ? 'alyuminiy' : 'mis'}) bo'lishi kerak.`);
    if (!uz && al) add('warn', '7.1.34', 'Alyuminiy tomirli kabel', 'Turar joy va jamoat binolari ichida mis tomirli kabel va simlar qo\'llaniladi. Tashqi yoki ta\'minot liniyasi bo\'lsa, asoslang.');
    if (!three && r.cores === 2) uz
      ? add('warn', '7.1.59, 7.1.60', 'Himoya o\'tkazgichi ko\'rinmayapti', 'Statsionar plita, konditsioner va 1,3 kVt dan katta asboblarga kesimi fazaga teng alohida o\'tkazgich kerak.')
      : add('error', '7.1.36', 'PE o\'tkazgich yo\'q', 'Bir fazali guruh liniyasi uch simli (L, N, PE) bo\'lishi kerak.');
    if (r.kind === 'socket') {
      if (!r.rcd) add(uz ? 'info' : 'warn', uz ? 'PUE-7: 7.1.79' : '7.1.79', 'Rozetka liniyasida UZO topilmadi', uz ? 'O\'zR PUE matnida bu talab yo\'q, PUE-7 esa 30 mA gacha UZO talab qiladi.' : 'Rozetkalar uchun 30 mA dan katta bo\'lmagan UZO kerak. Chizmada bo\'lsa, jadvalga kiriting.');
      else if (r.rcd > 30) add(uz ? 'info' : 'error', uz ? 'PUE-7: 7.1.79' : '7.1.79', 'UZO sezgirligi yetarli emas', `${r.rcd} mA qo'yilgan. ${uz ? 'PUE-7 bo\'yicha' : 'Rozetkalar uchun'} 30 mA dan oshmasligi kerak.`);
    }
  }
  if (r.kind === 'light' && r.In > 25) add('error', '6.2.2', 'Yoritish guruhining avtomati katta', `${r.In} A, ichki yoritish guruhi uchun 25 A dan oshmasligi kerak.`);
  const penMin = al ? 16 : 10;
  if (!uz && three && r.cores === 4 && !r.nx && r.S < penMin) add('warn', '1.7.131', 'To\'rtinchi tomir PEN bo\'lsa, kesimi yetmaydi', `PEN uchun kamida ${penMin} mm² kerak. Tomir faqat PE bo'lsa (dvigatel), xato emas.`);
  if (three && r.cores === 3) add('warn', uz ? '1.7.78' : '1.7.121', 'Uch fazali liniyada himoya tomiri ko\'rinmayapti', 'Uch tomirli kabelda PE uchun tomir qolmaydi. Alohida PE yotqizilganini tekshiring.');
  const eq = opt.residential && al && three && r.S <= 25; // O'zR 7.1.33: nol faza kesimiga teng
  const need = uz ? (eq ? r.S : r.S / 2) : minPE(r.S);
  if (r.Sx && r.Sx < need) add('error', uz ? (eq ? '7.1.33' : '1.7.78') : '1.7.126, 1.7.5-jadval', 'Himoya/nol tomirining kesimi kichik', `Faza ${f(r.S)} mm² bo'lganda kamida ${f(need)} mm², loyihada ${f(r.Sx)} mm².`);
  if (r.L && Ip) {
    const R = RHO[al ? 'Al' : 'Cu'] * r.L / (r.S * (r.par || 1)), cos = r.cos || (three ? .85 : .95);
    const d = three ? Math.sqrt(3) * Ip * R * cos / 380 * 100 : 2 * Ip * R * cos / 220 * 100;
    if (d > opt.dU) add('warn', 'Loyiha chegarasi', 'Kuchlanish yo\'qotilishi katta', `${f(d)} %, siz belgilagan chegara ${f(opt.dU)} % (${f(r.L)} m).`);
  }
  if (r.rcd && r.L && Ip) {
    const leak = .4 * Ip + .01 * r.L;
    if (leak > r.rcd / 3) add(uz ? 'info' : 'warn', uz ? 'PUE-7: 7.1.83' : '7.1.83', 'UZO yolg\'on ishlab ketishi mumkin', `Tabiiy sizish toki ${f(leak)} mA, UZO nominalining 1/3 qismi ${f(r.rcd / 3)} mA.`);
  }
  if (opt.Zs && r.L && r.In && (uz || TRIP[r.curve])) {
    const Rl = RHO[al ? 'Al' : 'Cu'] * r.L * (1 / r.S + 1 / (r.Sx || r.S)) / (r.par || 1), Ik = 220 / (opt.Zs + Rl), min = (uz ? 3 : TRIP[r.curve]) * r.In;
    if (Ik < min) add(r.rcd ? 'info' : 'error', uz ? '1.7.78' : '1.7.79', 'Qisqa tutashuv toki avtomatni ishonchli uzish uchun kam', `Bir fazali q.t. toki ${f(Ik, 0)} A, ${uz ? '3 karra nominal, ya\'ni' : r.curve + r.In + ' uchun'} ${min} A kerak.${r.rcd ? ' Korpusga tutashuvda UZO uzadi.' : ''}`);
  }
  return out;
}

const DOCS = [
  [['1.7.39', '1.7.3'], 'Yerga ulash tizimi (TN-S, TN-C-S, TT)', /T[NН] ?- ?[CС]? ?-? ?[SС]|\bT[TТ]\b|\bIT\b/i],
  [['1.7.62', '1.7.101'], 'Yerga ulash qurilmasining qarshiligi', /(сопротивлен|qarshili|қаршили)[^|]{0,90}(зазем|yerga|ерга|растекан)|(зазем|yerga ula|ерга ула)[^|]{0,90}(\d+ ?(Ом|Om\b)|сопротивлен|qarshili|қаршили)/i],
  [['1.7.47', '1.7.82'], 'Asosiy potensiallarni tenglashtirish tizimi', /уравнивани|ГЗШ|ОСУП|potensial\w* ?\w* tenglash|потенциал\S* ?\S* тенглаш/i],
  [['7.1.56', '7.1.88'], 'Hammom uchun qo\'shimcha potensial tenglashtirish', /(ванн|душев)[^|]{0,120}(уравнив|соедин|заземл)|дополнительн\S+ систем\S+ уравнив|ДСУП|(?<![А-Я])КУП(?![А-Я])|qo.shimcha potensial/i, 'residential'],
  [['1.7.42', '7.1.71'], 'UZO yoki differensial avtomatlar', /УЗО|АВДТ|диф\S*\.? ?автомат|дифференциальн|\bUZO\b|\b(10|30|100|300) ?(мА|mA)/i],
  [['6.1.13', '6.1.21'], 'Avariya (evakuatsiya) yoritishi', /аварийн|эвакуац|avariya|evakuats|авария/i],
  [['7.1.47–7.1.49', '1.5'], 'Elektr energiyasini hisobga olish (hisoblagich)', /сч[её]тчик|уч[её]т\S* электро|hisoblagich|ҳисоблагич|\bASKUE|АСКУЭ/i],
  [['1.2.17', '1.2.17'], 'Ishonchlilik toifasi', /категори\S* (?:по )?(?:надежн|надёжн|электроснаб)|надежности электроснаб|надёжности электроснаб|ishonchlilik|ишончлилик/i],
];

export function checkDocs(text, opt = DEFAULTS) {
  const flat = text.replace(/\n/g, ' ');
  return DOCS.filter(d => !d[3] || opt[d[3]]).map(([refs, title, re]) => {
    const ref = refs[opt.ed === '7' ? 1 : 0];
    const m = flat.match(re);
    return { ref, title, found: !!m, quote: m ? flat.slice(Math.max(0, m.index - 40), m.index + m[0].length + 60).trim() : '' };
  });
}

export function checkEarthing(text, opt = DEFAULTS) {
  const uz = opt.ed !== '7', out = [], seen = new Set();
  for (const line of text.split('\n')) {
    const t = norm(line);
    if (!/заземл|электрод|полос|yerga|polosa|ерга|контур/i.test(t)) continue;
    const zinc = /оцинк|ruxlan|рухлан|sink/i.test(t);
    for (const m of t.matchAll(/(полос\S*|polosa\S*)[^0-9]{0,30}(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)(?![x\d])/gi)) {
      const a = Math.max(+m[2], +m[3]), b = Math.min(+m[2], +m[3]), A = uz ? 48 : zinc ? 75 : 100, T = uz ? 4 : zinc ? 3 : 4, key = m[0] + zinc;
      if ((a * b < A || b < T) && !seen.has(key)) out.push({ sev: 'warn', ref: uz ? '1.7.71' : '1.7.111, 1.7.4-jadval', title: 'Yerga ulash polosasi kichik', text: `${f(a)}x${f(b)} mm = ${f(a * b)} mm². Yerdagi po'lat polosa kamida ${A} mm², qalinligi ${T} mm. Bino ichidagi shina bo'lsa, bu talab qo'llanmaydi.` });
      seen.add(key);
    }
    const m = t.match(/(?:сопротивлен|qarshili|қаршили)[^|]{0,120}?(\d+(?:\.\d+)?) ?(?:Ом|Om)(?![A-Za-zа-я*·])/i);
    if (m && +m[1] > 4 && !seen.has('R' + m[1])) { seen.add('R' + m[1]); out.push({ sev: 'warn', ref: uz ? '1.7.62, 1.7.64' : '1.7.101, 1.7.103', title: 'Yerga ulash qarshiligini tekshiring', text: `Matnda ${f(m[1])} Om. Manba neytrali uchun 380 V tarmoqda 4 Om, takroriy yerga ulash uchun 10 Om (umumiy) chegarasi bor.` }); }
  }
  return out;
}
