// Varaq tuzilishi haqiqiy kitoblardagidek, raqamlar o'ylab topilgan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBook } from '../js/vl-extract.js';
import { check } from '../js/vl-rules.js';
import { recount } from '../js/vl-books.js';

const H = 12, c = (x, y, t, r = 0) => { const w = t.length * 6; return r ? { t, x: x + H / 2, y: y - w / 2, w, h: H, r } : { t, x: x - w / 2, y: y - H / 2, w, h: H, r: 0 }; };
const page = (name, items) => ({ name, items });
const SUPS = [['1', 'У220-3т', 100], ['2', 'ПСБ220-1т', 300], ['3', 'ПСБ220-1т', 500], ['4', 'У220-3т+5', 700]];
const profil = () => page('1-bet', SUPS.flatMap(([n, t, pk], i) => [c(pk * 2, 400, '№' + n), c(pk * 2, 384, t), c(pk * 2 - 6, 300, `ПК ${pk / 100}+00`, 90), ...(i < 3 ? [c(pk * 2 + 200, 310, '200m')] : [])])
  .concat([c(690, 100, '+40 ВЛ 10 kV', 90), c(1100, 100, '+50 газ', 90), c(700, 450, 'Переход №1'), c(700, 600, 'ВЛ 220 кВ')]));
const vedomost = (pk = '3+40') => page('2-bet', [c(200, 780, 'Наименование'), c(200, 766, 'пересекаемого'), c(300, 775, 'Пикеты'), c(400, 744, 'Номер'), c(480, 744, 'Шифр'),
  c(200, 700, 'Воздушная линия 10 кВ'), c(300, 700, pk), c(400, 708, '2'), c(480, 708, 'ПСБ220-1т'), c(400, 692, '3'), c(480, 692, 'ПСБ220-1т'), c(200, 640, 'Газопровод-300'), c(300, 640, '5+50'), c(400, 648, '3'), c(480, 648, 'ПСБ220-1т'), c(400, 632, '4'), c(480, 632, 'У220-3т+5')]);
const zazem = (a = '1, 4', b = '2-3', q = 2) => page('3-bet', [c(156, 800, 'Номер опоры'), c(290, 807, 'Количество'), c(290, 793, 'опор, шт'), c(370, 795, 'заземляющего'), c(156, 700, a), c(290, 700, '2'), c(156, 650, b), c(290, 650, String(q)), c(300, 38, 'Ведомость заземляющих устройств опор')]);
const uchastka = (n = 3, q = 18) => page('1-bet', [c(119, 814, 'Номера опор,'), c(119, 785, 'анкерный пролет'), c(232, 785, 'пролетов'), c(539, 785, 'вибрации, шт.'), c(119, 730, '1-4'), c(232, 730, String(n)), c(340, 730, '7.2'), c(539, 730, String(q)), c(276, 690, 'Гаситель типа ГПГ-2,4-11-600/23'), c(539, 690, '18')]);
const spetsif = q => page('1-bet', [c(71, 816, 'Поз.'), c(198, 809, 'Наименование'), c(446, 815, 'Ед.'), c(496, 808, 'Кол-во'), c(71, 700, '1'), c(200, 700, 'Гаситель вибрации'), c(360, 706, 'ГПГ-2,4-11-600/23'), c(446, 700, 'шт'), c(496, 700, String(q)), c(553, 700, '6.4')]);
const run = bs => { const files = bs.map(([n, p]) => ({ name: n, ...readBook(n, p) })), E = files[0]; return { files, out: check({ opt: {}, files, sup: E.sup.map((s, i) => ({ id: i, terr: 'n', ...s })), cross: E.cross.map((s, i) => ({ id: i, ...s })) }) }; };
const err = r => r.out.filter(x => x.sev === 'error').map(x => x.title);

test('profildan tayanch, piket, oraliq va kesishmalar', () => {
  const b = readBook('ЭВР.pdf', [profil(), vedomost()]);
  assert.deepEqual(b.sup.map(s => [s.num, s.type, s.pk, s.span]), [['1', 'У220-3Т', 100, 200], ['2', 'ПСБ220-1Т', 300, 200], ['3', 'ПСБ220-1Т', 500, 200], ['4', 'У220-3Т+5', 700, null]]);
  assert.deepEqual(b.cross.map(x => [x.pk, x.kind, x.from, x.to, x.U2]), [[340, 'vl', '2', '3', 10], [550, 'pipe', '3', '4', null]]);
});
test('to\'g\'ri kitoblarda xato chiqmaydi', () => {
  assert.deepEqual(err(run([['ЭВР.pdf', [profil(), vedomost(), zazem()]], ['ЭВЛ.pdf', [uchastka()]], ['ЭВЛ.С.pdf', [spetsif(18)]]])), []);
});
test('kitob ichidagi nomuvofiqliklar', () => {
  const e = err(run([['ЭВР.pdf', [profil(), vedomost('3+10'), zazem('1, 5', '2-4')]], ['ЭВЛ.pdf', [uchastka(4)]], ['ЭВЛ.С.pdf', [spetsif(12)]]]));
  for (const t of ['ЭВР: kesishma piketi vedomost va profilda har xil', "ЭВР: tayanchlar soni raqamlar ro'yxatiga mos emas", "ЭВР: jadvalda mavjud bo'lmagan tayanch", 'ЭВЛ: ankerli uchastkada oraliqlar soni xato', 'ЭВЛ.С: miqdor ЭВЛ kitobiga mos emas']) assert.ok(e.includes(t), t + '\n' + e.join('\n'));
});
const stamp = no => [c(500, 60, 'РП'), c(560, 60, String(no))];
const head = y => [c(70, y, 'Поз.'), c(190, y, 'Обозначение'), c(380, y, 'Наименование'), c(560, y, 'Кол.')];
const girlyanda = (zv, lab = '2х490') => page('5-bet', [c(80, 600, '80'), c(200, 600, lab), c(320, 600, '10х127=1270'), c(400, 600, '350'), c(300, 580, '2680'), ...head(500),
  ...[['КГН-16-5', 'Узел крепления', 1], ['ПРР-12-1А', 'Звено промежуточное', zv], ['ПС120Б', 'Изолятор стеклянный', 10]].flatMap(([m, t, q], i) => [c(70, 470 - 25 * i, String(i + 1)), c(190, 470 - 25 * i, m), c(380, 470 - 25 * i, t), c(560, 470 - 25 * i, String(q))]), ...stamp(4)]);
const poydevor = a => page('4-bet', [...head(700), c(70, 670, '1'), c(190, 670, '7271тм-II-1'), c(380, 670, 'Ф5-Ам'), c(560, 670, '4'), c(70, 600, '№ оп.'), c(190, 600, 'Обозначение'), c(70, 560, '4'), c(190, 560, '3080тм-т7'), c(380, 560, 'У220-3т+5'), c(480, 560, a), c(560, 560, '9720'), ...stamp(3)]);
const burchak = () => { const p = profil(); p.items.push(c(1394, 150, '+00 Уг-1', 90), c(1390, 40, "Уг-1 лево 20°10'")); return p; };
test('girlyanda jadvali chizmaga solishtiriladi', () => {
  const t = 'ЭВЛ: girlyanda chizmasi va jadvali mos emas';
  assert.ok(!err(run([['ЭВР.pdf', [profil()]], ['ЭВЛ.pdf', [girlyanda(2)]]])).includes(t));
  assert.ok(err(run([['ЭВР.pdf', [profil()]], ['ЭВЛ.pdf', [girlyanda(1)]]])).includes(t));
  assert.ok(err(run([['ЭВР.pdf', [profil()]], ['ЭВЛ.pdf', [girlyanda(2, '490')]]])).includes(t));
});
test('ОФ varag\'idagi burilish burchagi profilga solishtiriladi', () => {
  const t = "ОФ: tayanch varag'idagi ma'lumot mos emas";
  assert.ok(!err(run([['ЭВР.pdf', [burchak()]], ['ОФ.pdf', [poydevor("лево 20°10'")]]])).includes(t));
  assert.ok(err(run([['ЭВР.pdf', [burchak()]], ['ОФ.pdf', [poydevor("лево 21°10'")]]])).includes(t));
});
const osma = (jami, yakun = jami) => page('3-bet', [c(120, 800, 'Номер опоры'), c(224, 815, 'Шифр опоры'), c(224, 783, 'Кол., шт.'), c(323, 806, 'Наименование'), c(323, 792, 'подвески'), c(422, 799, 'чертежа'),
  c(224, 710, 'У220-3т'), c(120, 700, '1, 4'), c(224, 690, '2'), c(422, 700, 'ЭВЛ л.4'), c(493, 700, '3'), c(553, 700, String(jami)), c(71, 400, '1'), c(300, 400, 'Натяжная изолирующая подвеска провода'), c(560, 400, String(yakun)), c(340, 38, 'Ведомость подвесок провода')]);
const spetsMat = q => page('1-bet', [c(71, 816, 'Поз.'), c(198, 809, 'Наименование'), c(446, 815, 'Ед.'), c(496, 808, 'Кол-во'), ...[['КГН-16-5', 6], ['ПРР-12-1А', q], ['ПС120Б', 60]].flatMap(([m, n], i) => [c(71, 700 - 40 * i, String(i + 1)), c(200, 700 - 40 * i, 'Деталь линейная'), c(360, 700 - 40 * i, m), c(446, 700 - 40 * i, 'шт'), c(496, 700 - 40 * i, String(n))])]);
test('girlyanda soni × tarkib spetsifikatsiya bilan solishtiriladi', () => {
  const go = (q, ...o) => run([['ЭВР.pdf', [profil()]], ['ЭВЛ.pdf', [osma(6, ...o), girlyanda(2)]], ['ЭВЛ.С.pdf', [spetsMat(q)]]]), t = 'ЭВЛ.С: miqdor yetmaydi', y = 'Girlyandalar yakuni vedomostga mos emas';
  const r = recount(go(12).files).rows.map(r => [r.mark, r.need, r.have, r.st]);
  assert.deepEqual(r, [['КГН-16-5', 6, 6, 'ok'], ['ПРР-12-1А', 12, 12, 'ok'], ['ПС120Б', 60, 60, 'ok']]);
  assert.ok(!err(go(12)).includes(t)); assert.ok(err(go(10)).includes(t));
  const st = q => recount(go(q).files).rows[1].st; // 12 ta kerak, 3% bilan 13 ta
  assert.deepEqual([st(12), st(14), st(15)], ['ok', 'ok', 'more']); assert.equal(recount(go(15).files, 20).rows[1].st, 'ok');
  assert.ok(!err(go(12)).includes(y)); assert.ok(err(go(12, 5)).includes(y));
});
test('ogolovok va ankerli boltlar fundament komplektida', () => {
  const f = (marks, qty) => ({ what: 'item', unit: 'шт', key: marks[0], marks, qty }), of = { book: 'ОФ', spec: [], x: { portals: 0, items: [], use: [{ sheet: 3, qty: 2, group: '1' }], asm: [{ sheet: 3, items: [{ mark: 'Ф5-Ам', name: 'Ф5-Ам', qty: 4 }, { mark: 'Д-35', name: 'Оголовок Д-35', qty: 4 }, { mark: 'Д-35-1', name: 'Анкерные болты Д-35-1', qty: 4 }] }] } };
  const st = spec => recount([of, { book: 'ЭВЛ.С', spec, x: {} }]).rows.map(r => r.st);
  assert.deepEqual(st([f(['Ф5-АМ'], 8)]), ['ok', 'kit', 'kit']);
  assert.deepEqual(st([f(['КР-5'], 8)]), ['none', 'none', 'none']);
});
