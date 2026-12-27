// PUE me'yoriy qiymatlari. Barcha sonlar shu faylda: tahrir o'zgarsa, faqat shu yer tuzatiladi.
// 1.3.4–1.3.7 jadvallar lex.uz/acts/1845842 (O'zR PUE, I bo'lim) bilan solishtirilgan. Ataylab qoldirilgan farqlar:
// 1.3.4: 70 mm², uchta sim quvurda: matnda 220, bu yerda 210 (kichigi, ehtiyot uchun); 120 mm² ochiq: matnda 285 (95 mm² dan kam, terish xatosi), bu yerda 385.
// 1.3.7: 70 mm² yerda: matnda 2445 (terish xatosi), bu yerda 245.
export const SECTIONS = [0.5, 0.75, 1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
const S = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240];
const tab = (from, list) => Object.fromEntries(list.map((v, i) => [S[S.indexOf(from) + i], v]));

// Simlar: 1.3.4 (mis), 1.3.5 (alyuminiy)
export const WIRE = {
  Cu: {
    table: '1.3.4',
    open: tab(1.5, [23, 30, 41, 50, 80, 100, 140, 170, 215, 270, 330, 385, 440, 510, 605]),
    pipe2: tab(1.5, [19, 27, 38, 46, 70, 85, 115, 135, 185, 225, 275, 315, 360]),
    pipe3: tab(1.5, [17, 25, 35, 42, 60, 80, 100, 125, 170, 210, 255, 290, 330]),
    multi2: tab(1.5, [18, 25, 32, 40, 55, 80, 100, 125, 160, 195, 245, 295]),
    multi3: tab(1.5, [15, 21, 27, 34, 50, 70, 85, 100, 135, 175, 215, 250]),
  },
  Al: {
    table: '1.3.5',
    open: tab(2.5, [24, 32, 39, 60, 75, 105, 130, 165, 210, 255, 295, 340, 390, 465]),
    pipe2: tab(2.5, [20, 28, 36, 50, 60, 85, 100, 140, 175, 215, 245, 275]),
    pipe3: tab(2.5, [19, 28, 32, 47, 60, 80, 95, 130, 165, 200, 220, 255]),
    multi2: tab(2.5, [19, 25, 31, 42, 60, 75, 95, 125, 150, 190, 230]),
    multi3: tab(2.5, [16, 21, 26, 38, 55, 65, 75, 105, 135, 165, 190]),
  },
};
// Kabellar: 1.3.6 (mis), 1.3.7 (alyuminiy)
export const CABLE = {
  Cu: {
    table: '1.3.6',
    air2: tab(1.5, [19, 27, 38, 50, 70, 90, 115, 140, 175, 215, 260, 300, 350, 405]),
    ground2: tab(1.5, [33, 44, 55, 70, 105, 135, 175, 210, 265, 320, 385, 445, 505, 570]),
    air3: tab(1.5, [19, 25, 35, 42, 55, 75, 95, 120, 145, 180, 220, 260, 305, 350]),
    ground3: tab(1.5, [27, 38, 49, 60, 90, 115, 150, 180, 225, 275, 330, 385, 435, 500]),
  },
  Al: {
    table: '1.3.7',
    air2: tab(2.5, [21, 29, 38, 55, 70, 90, 105, 135, 165, 200, 230, 270, 310]),
    ground2: tab(2.5, [34, 42, 55, 80, 105, 135, 160, 205, 245, 295, 340, 390, 440]),
    air3: tab(2.5, [19, 27, 32, 42, 60, 75, 90, 110, 140, 170, 200, 235, 270]),
    ground3: tab(2.5, [29, 38, 46, 70, 90, 115, 140, 175, 210, 255, 295, 335, 385]),
  },
};
export const FOUR_CORE = 0.92;
export const RHO = { Cu: 0.0225, Al: 0.036 }; // Om·mm²/m, qizigan holatda
export const TRIP = { B: 5, C: 10, D: 20 };   // elektromagnit ajratgich yuqori chegarasi
export const RATINGS = [1, 2, 3, 4, 5, 6, 10, 13, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 320, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500];
// 1.7.5-jadval: himoya o'tkazgichining eng kichik kesimi
export const minPE = s => (s <= 16 ? s : s <= 35 ? 16 : s / 2);

/** Ruxsat etilgan uzoq muddatli tok. {i, full, ref} yoki null */
export function ampacity({ mat, cores, S: s, method, phases, par = 1 }) {
  const m = mat === 'Al' ? 'Al' : 'Cu';
  let col, src, k = 1;
  if (cores === 1) {
    src = WIRE[m];
    if (method === 'ground') return null;
    col = method === 'pipe' ? (phases === 3 ? 'pipe3' : 'pipe2') : 'open';
  } else {
    if (method === 'pipe') { src = WIRE[m]; col = cores === 2 ? 'multi2' : 'multi3'; }
    else { src = CABLE[m]; col = (method === 'ground' ? 'ground' : 'air') + (cores === 2 ? 2 : 3); if (cores >= 4) k = FOUR_CORE; }
  }
  const v = src[col][s];
  return v ? { i: v * k * par, full: v * par, ref: src.table + '-jadval' } : null;
}
