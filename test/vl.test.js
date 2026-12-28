import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../js/vl-extract.js';
import { check } from '../js/vl-rules.js';
import { minVL, kindOf } from '../js/vl-norms.js';
import { evr, of, spec } from './vl-fixtures.js';

const book = (n, p) => ({ name: n, ...V.readBook(n, p) });
test('markalar', () => {
  assert.equal(V.bookOf('12-24-ЭВЛ.С.pdf'), 'ЭВЛ.С'); assert.equal(V.bookOf('ЭВОЛС,С.dwg'), 'ЭВОЛС.С'); assert.equal(V.bookOf('Том 3 ОФ.pdf'), 'ОФ');
  assert.equal(V.bookOf('a.pdf', '1234-ЭВР\n1234-ЭВР\nсм. ОФ'), 'ЭВР'); assert.equal(V.bookOf('ПРОФИЛЬ.pdf'), '');
  assert.equal(V.typeOf('У110-1+9'), 'У110-1+9'); assert.equal(V.typeOf('1У 220-2'), ''); assert.equal(V.typeOf('ПБ110-5'), 'ПБ110-5'); assert.equal(V.typeOf('Y110-2П'), 'У110-2П');
  assert.deepEqual(V.wireOf('Провод АС 120/19'), { mark: 'АС 120/19', S: 120 }); assert.equal(V.pkOf('ПК12+34,5'), 1234.5);
  assert.equal(V.isAnchor('У110-1+9') && !V.isAnchor('П110-3') && !V.isAnchor('ПУ110-1'), true);
  assert.deepEqual(['ж/д Ташкент-Самарканд', 'а/д II кат.', 'ВЛ 10 кВ', 'Канал', 'подземный газопровод', 'ЛС'].map(kindOf), ['rail', 'road', 'vl', 'riverN', 'pipeU', 'comm']);
  assert.deepEqual([minVL(110, 280, 60), minVL(220, 400, 100), minVL(110, 400, 30)], [4, 6, null]);
});
test('ЭВР jadvallari', () => {
  const b = book('1-ЭВР.pdf', evr());
  assert.deepEqual([b.facts.U, b.facts.wire, b.facts.L], [110, 'АС 120/19', .75]);
  assert.deepEqual(b.sup.map(s => [s.num, s.type, s.pk, s.span]), [['1', 'У110-1', 0, 200], ['2', 'П110-3', 200, 250], ['3', 'П110-3', 450, 300], ['4', 'У110-1+5', 750, null]]);
  assert.deepEqual(b.cross.map(x => [x.kind, x.from, x.to, x.gab]), [['road', '1', '2', 6.5], ['comm', '2', '3', 3.4]]);
  assert.deepEqual(book('1-ЭВР.pdf', evr({ stagger: true })).sup.map(s => s.span), [200, 250, 300, null]);
});
const run = (files, opt = {}) => { const S = files[0].sup.map((s, i) => ({ id: i, terr: 'n', ...s })), X = files[0].cross.map((x, i) => ({ id: i, ...x })); return check({ files, opt, sup: S, cross: X }); };
const T = (l, s = 'error') => l.filter(x => x.sev === s).map(x => x.title);
test('kitoblararo', () => {
  const E = book('ЭВР.pdf', evr());
  assert.deepEqual(T(run([E, book('ОФ.pdf', of()), book('ЭВЛ.С.pdf', spec())])), ['Kesishmada gabarit yetmaydi']);
  assert.deepEqual(book('ОФ.pdf', of()).sup.map(s => s.found), ['Ф5-А', 'Ф3-2', 'Ф3-2', 'Ф5-А']);
  const bad = T(run([E, book('ОФ.pdf', of({ drop: true })), book('ЭВЛ.С.pdf', spec({ km: 2, mark: 'АС 150/24', p: 3 }))]));
  for (const t of ['Provod markasi kitoblarda har xil', 'Tayanch turi ОФ kitobida boshqacha', 'ОФ kitobida tayanch tushib qolgan', "ЭВЛ.С: tayanchlar soni to'g'ri kelmaydi", 'ЭВЛ.С: provod uzunligi yetmaydi']) assert.ok(bad.includes(t), t);
});
test("PUE 2.5 qoidalari", () => {
  const s = (o, i) => ({ id: i, num: String(i + 1), type: 'П110-3', pk: null, span: 200, gab: null, terr: 'n', rho: null, R: null, ...o });
  const go = (sup, cross = [], opt = {}) => check({ files: [], sup: sup.map(s), cross, opt: { U: 110, wire: 'АС 120/19', ...opt } }).filter(x => x.sev === 'error').map(x => x.ref.split(',')[0]);
  assert.deepEqual(go([{ gab: 6 }, {}]), []); assert.deepEqual(go([{ gab: 6 }, {}], [], { U: 220, wire: 'АС 240/39' }), ['', '2.5.101', '']);
  assert.deepEqual(go([{ gab: 6.5, terr: 'p' }]), ['2.5.108']); assert.deepEqual(go([{ rho: 300, R: 16 }]), ['2.5.75']); assert.deepEqual(go([{ rho: 300, R: 15 }]), []);
  assert.deepEqual(go([{ span: 670 }, {}]), ['2.5.39']); assert.deepEqual(go([{}], [], { nSup: 8, nTen: 8 }), ['2.5.60']); assert.deepEqual(go([{ pk: 0 }, { pk: 230 }]), ['']);
  const x = o => [{ id: 1, name: '', from: '1', to: '2', gab: 20, ...o }];
  assert.deepEqual(go([{}, {}], x({ kind: 'railE', dist: 40 })), ['2.5.140']); assert.deepEqual(go([{ type: 'У110-1' }, { type: 'У110-2' }], x({ kind: 'railE', dist: 40 })), []);
  assert.deepEqual(go([{}, {}], x({ kind: 'road', name: 'а/д I категории' })), ['2.5.143']); assert.deepEqual(go([{}, {}], x({ kind: 'road', name: 'а/д III категории' })), []);
  assert.deepEqual(go([{ span: 280 }, {}], x({ kind: 'vl', U2: 10, dist: 60, gab: 3.5 })), ['2.5.119']); assert.deepEqual(go([{}, {}], x({ kind: 'comm' }), { wire: 'АС 95/16' }), ['2.5.130']);
});

test('ЭВП boshqa liniyalar haqida: asosiy sonlar bilan solishtirilmaydi', () => {
  const sup = [{ num: '1', type: 'У220-3Т', pk: 0, span: 200 }, { num: '2', type: 'ПСБ220-1Т', pk: 200, span: null }], b = (book, o) => ({ name: book, book, facts: {}, sup: [], cross: [], spec: [], ...o });
  const files = [b('ЭВР', { facts: { U: 220, wire: 'АС 240/32', L: .2, tros: true }, sup }), b('ЭВП', { facts: { U: 10, wire: 'АС 70/11' }, sup: [{ num: '7', type: 'П10-1' }] }), b('ЭВП.С', { spec: [{ what: 'wire', key: 'АС 70/11', unit: 'км', qty: .1, marks: [] }, { what: 'sup', key: 'П10-1', unit: 'шт', qty: 1, marks: [] }] })];
  const r = check({ opt: {}, files, sup: sup.map((s, i) => ({ id: i, terr: 'n', ...s })), cross: [] });
  assert.deepEqual(r.filter(x => x.sev === 'error' || x.sev === 'warn'), []); assert.ok(r.some(x => x.title === 'ЭВП hali tekshirilmaydi'));
});
