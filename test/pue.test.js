import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCable, parseBreaker, parseLoad, findCircuits, kindOf } from '../js/extract.js';
import { ampacity } from '../js/norms.js';
import { checkRow, checkDocs, checkEarthing, DEFAULTS } from '../js/rules.js';
import { readCad } from '../js/cad.js';
import * as fx from './fixtures.js';

const cab = t => { const k = parseCable(t); return k && [k.mat, k.par, k.cores, k.S, k.Sx]; };
test('kabel yozuvlari', () => {
  assert.deepEqual(cab('ВВГнг(А)-LS 3х2,5'), ['Cu', 1, 3, 2.5, null]);
  assert.deepEqual(cab('АВВГ 4×16'), ['Al', 1, 4, 16, null]);
  assert.deepEqual(cab('AVVG-ng 4*16'), ['Al', 1, 4, 16, null]);
  assert.deepEqual(cab('VVGng 5x10 mm2'), ['Cu', 1, 5, 10, null]);
  assert.deepEqual(cab('АВБбШв 3х70+1х35'), ['Al', 1, 4, 70, 35]);
  assert.deepEqual(cab('ВВГнг 2(5х95)'), ['Cu', 2, 5, 95, null]);
  assert.deepEqual(cab('ПВ1 3(1х4)'), ['Cu', 1, 3, 4, null]);
  assert.deepEqual(cab('СИП-2 3х50+1х54,6'), ['Al', 1, 3, 50, null]);
  assert.equal(cab('Плитка 300х300'), null);
  assert.equal(cab('ВВГ 3х2500'), null);
});
test('avtomat va yuklama', () => {
  assert.deepEqual(parseBreaker('ВА47-29 1P C16'), { In: 16, curve: 'C' });
  assert.deepEqual(parseBreaker('АВДТ32 С25 30мА'), { In: 25, curve: 'C', rcd: 30 });
  assert.deepEqual(parseBreaker('Iн=100А'), { In: 100 });
  assert.deepEqual(parseBreaker('УЗО 40А 100 мА'), { rcd: 100 });
  assert.deepEqual(parseBreaker('бетон В25 F150'), { In: 25, curve: 'B' }); // faqat kabel yonida ishlatiladi
  assert.deepEqual(parseLoad('Рр=3,5 кВт L=20м cosφ=0,9'), { P: 3.5, L: 20, cos: .9 });
  assert.equal(kindOf('Розетки кухни'), 'socket');
  assert.equal(kindOf('Питание щита ЩР-1'), 'feeder');
});
test('ruxsat etilgan toklar', () => {
  const a = o => ampacity({ mat: 'Cu', method: 'air', phases: 1, ...o }).i;
  assert.equal(a({ cores: 3, S: 2.5 }), 25);
  assert.equal(a({ cores: 3, S: 2.5, method: 'pipe' }), 21);
  assert.equal(+a({ cores: 5, S: 10 }).toFixed(1), 50.6);
  assert.equal(+a({ cores: 4, S: 16, mat: 'Al' }).toFixed(1), 55.2);
});
for (const n of ['columnDiagram', 'rotatedDiagram', 'table']) test('DXF: ' + n, async () => {
  const [p] = await readCad(fx.buf(fx[n]), 'dxf');
  const r = findCircuits(p.items, 'x').sort((a, b) => a.P - b.P);
  assert.deepEqual(r.map(x => [x.In, x.S, x.cores, x.P, x.L, x.kind, x.name]), [
    [16, 1.5, 3, 1.2, 25, 'light', 'Освещение'], [16, 2.5, 3, 2, 20, 'socket', 'Розетки спальни'],
    [25, 1.5, 3, 3.5, 18, 'socket', 'Розетки кухни'], [32, 6, 5, 9, 12, 'power', 'Электроплита']]);
});
const base = { id: 1, mat: 'Cu', cores: 3, S: 2.5, method: 'air', phases: 1, par: 1, In: 16, curve: 'C', kind: 'socket', rcd: 30, P: 2, L: 20 };
const errs = (o, opt) => checkRow({ ...base, ...o }, { ...DEFAULTS, ...opt }).map(x => x.sev[0] + x.ref.split(',')[0]);
test('qoidalar: 7-nashr', () => {
  const e7 = (o, x) => errs(o, { ed: '7', ...x });
  assert.deepEqual(e7({}), []);
  assert.deepEqual(e7({ S: 1.5, In: 25 }), ['e3.1.11']);
  assert.deepEqual(e7({ rcd: 100 }), ['e7.1.79']);
  assert.deepEqual(e7({ rcd: null }), ['w7.1.79']);
  assert.deepEqual(e7({ cores: 2 }), ['e7.1.36']);
  assert.deepEqual(e7({ L: 100, P: null, rcd: null, kind: 'power' }, { Zs: .5 }), ['e1.7.79']);
  assert.deepEqual(e7({ kind: 'feeder', phases: 3, cores: 4, S: 70, Sx: 25, nx: 1, In: 100, rcd: null, P: null }), ['e1.7.126']);
});
test("qoidalar: O'zR tahriri", () => {
  assert.deepEqual(errs({}), []);
  assert.deepEqual(errs({ P: 5 }), ['e3.1.4']);
  assert.deepEqual(errs({ kind: 'light', In: 32, S: 6 }), ['e6.2.2']);
  assert.deepEqual(errs({ L: 150, P: 3 }), ['wLoyiha chegarasi']);
  assert.deepEqual(errs({ rcd: null }), ['iPUE-7: 7.1.79']);
  assert.deepEqual(errs({ cores: 2 }), ['w7.1.59']);
  assert.deepEqual(errs({ kind: 'feeder', S: 1.5, In: 10, P: null }), ['e7.1.33']);
  assert.deepEqual(errs({ mat: 'Al', In: 16 }), []);
  // 220 / (0,5 + 1,8) = 96 A: C16 uchun 48 A yetadi, C40 uchun 120 A yetmaydi
  assert.deepEqual(errs({ L: 100, P: null, rcd: null, kind: 'power' }, { Zs: .5 }), []);
  assert.deepEqual(errs({ L: 100, P: null, rcd: null, kind: 'power', In: 40 }, { Zs: .5 }), ['e3.1.11', 'e1.7.78']);
  const f3 = { kind: 'feeder', phases: 3, cores: 4, nx: 1, In: 50, rcd: null, P: null };
  assert.deepEqual(errs({ ...f3, S: 70, Sx: 35 }), []);
  assert.deepEqual(errs({ ...f3, S: 70, Sx: 25 }), ['e1.7.78']);
  assert.deepEqual(errs({ ...f3, mat: 'Al', S: 25, Sx: 16 }), ['e7.1.33']);
});
test('hujjat matni', () => {
  const t = 'Система заземления TN-C-S.\nСопротивление заземляющего устройства не более 4 Ом', o7 = { ...DEFAULTS, ed: '7' };
  assert.deepEqual(checkDocs(t).filter(x => x.found).map(x => x.ref), ['1.7.39', '1.7.62']);
  assert.deepEqual(checkDocs(t, o7).filter(x => x.found).map(x => x.ref), ['1.7.3', '1.7.101']);
  const strip = (s, o) => checkEarthing('Заземлитель: полоса стальная ' + s, o).length;
  assert.deepEqual([strip('40х4'), strip('25х3'), strip('20х4'), strip('20х4', o7)], [0, 1, 0, 1]);
  assert.equal(checkEarthing('Сопротивление заземляющего устройства 10 Ом').length, 1);
});
