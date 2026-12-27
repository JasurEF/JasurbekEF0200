// O'zR PUE, II bo'lim, 2.5-bob (177-son, 19.09.2005, lex.uz/uz/docs/2517333).
// Qiymatlar shu matndan olingan va o'zbekcha tarjimasi (O'zenergoinspeksiya, Farg'ona, 2020) bilan solishtirilgan.
const v = (a, b, ref) => U => ({ min: U >= 220 ? b : a, ref });
export const GROUND = { // provoddan yergacha
  n: ['Aholi yashamaydigan', v(6, 7, '2.5.101, 2.5.19-jadval')], p: ['Aholi yashaydigan', v(7, 8, '2.5.108, 2.5.20-jadval')], t: ['Borish qiyin', v(5, 6, '2.5.101, 2.5.19-jadval')],
};
// tur: [nomi, qidiruv, me'yor yoki null]
export const CROSS = {
  railE: ['Temir yo\'l, elektrlashgan', /(ж\/?д|железн\S* дорог\S*).{0,40}(?<!не ?)электриф/i, null],
  rail: ['Temir yo\'l', /ж\/?д(?![а-я])|железн\S* дор|temir yo/i, v(7.5, 8.5, '2.5.139, 2.5.27-jadval')],
  road: ['Avtomobil yo\'li', /а\/?д(?![а-я])|автодор|автомоб|шоссе|avtomobil yo|avtoyo/i, v(7, 8, '2.5.144, 2.5.28-jadval')],
  vl: ['Havo liniyasi (VL)', /ВЛ|ЛЭП|\d ?кВ/, null],
  comm: ['Aloqa liniyasi', /связ|(?<![А-Я])ЛС(?![А-Я])|телефон|ЛПВ|aloqa/i, v(3, 4, '2.5.130, 2.5.24-jadval')],
  pipeU: ['Yerosti quvuri', /подземн.{0,30}(газо|нефте|трубо|водо)|(газо|нефте|трубо|водо)\S*.{0,30}подземн/i, null],
  pipe: ['Yerusti quvuri', /газопр|нефтепр|трубопр|водопр|теплотр|quvur|канатн/i, v(4, 5, '2.5.164, 2.5.32-jadval')],
  cable: ['Yerosti kabeli', /кабел|kabel/i, null],
  riverN: ['Suv, kema yurmaydigan', /река|р\.|канал|арык|арык|сай|озер|водоем|kanal|daryo|soy|несудох/i, v(3, 4, '2.5.153, 2.5.30-jadval')],
  river: ['Suv, kema yuradigan', /(?<!не)судоход/i, v(6, 7, '2.5.153, 2.5.30-jadval')],
  tram: ['Tramvay', /трамв|tramvay/i, v(9.5, 10.5, '2.5.149, 2.5.29-jadval')],
  troll: ['Trolleybus', /троллейб|trolley/i, v(11, 12, '2.5.149, 2.5.29-jadval')],
};
export const kindOf = t => (['railE', 'rail', 'tram', 'troll', 'road', 'river', 'pipeU', 'pipe', 'comm', 'vl', 'cable', 'riverN'].find(k => CROSS[k][1].test(t))) || '';

// 2.5.21-jadval: ustunlar kesishgan joydan eng yaqin tayanchgacha 30, 50, 70, 100, 120, 150 m
const D = [30, 50, 70, 100, 120, 150];
const T21 = { 220: [[200, [4, 4, 4, 4]], [300, [4, 4, 4, 4.5, 5, 5.5]], [450, [4, 4, 5, 6, 6.5, 7]]], 110: [[200, [3, 3, 3, 4]], [300, [3, 3, 4, 4.5, 5]]] };
/** Yuqori kuchlanishli VL bo'yicha. Oraliq qiymatlarda keyingi (qattiqroq) ustun olinadi. */
export function minVL(U, span, dist) {
  const row = T21[U >= 220 ? 220 : 110].find(r => span <= r[0]), i = D.findIndex(d => dist <= d);
  return row && i >= 0 ? row[1][i] ?? null : null;
}
// 2.5.18-jadval
export const minR = rho => rho <= 100 ? 10 : rho <= 500 ? 15 : rho <= 1000 ? 20 : rho <= 5000 ? 30 : .006 * rho;
// 2.5.5-jadval, AS simlari: muz devori 10, 15, 20 mm
export const MAXSPAN = { 25: [230], 35: [320, 200, 140], 50: [360, 240, 160], 70: [430, 290, 200], 95: [525, 410, 300], 120: [660, 475, 350] };
export const CORONA = { 110: 70, 220: 240 }; // 2.5.6-jadval
