import { readFile } from './read.js';
import { readBook, BOOKS } from './vl-extract.js';
import { check, auto, fact, FACTS, spanAt } from './vl-rules.js';
import { split, known, sameProject, title } from './vl-project.js';
import { recount, hangers, supports, missed } from './vl-books.js';
import { GROUND, CROSS } from './vl-norms.js';

const $ = i => document.getElementById(i), KEY = 'vl-v1';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const show = v => v == null ? '' : typeof v === 'number' ? String(+v.toFixed(3)).replace('.', ',') : v;
const sup = o => ({ num: '', type: '', pk: null, span: null, gab: null, terr: 'n', rho: null, R: null, found: '', src: 'Namuna', ...o });
const crs = o => ({ name: '', kind: '', from: '', to: '', gab: null, dist: null, ang: null, U2: null, pk: null, src: 'Namuna', ...o });

function sample() {
  const S = [['1', 'У110-1', 0, 210, 7.4, 80, 9], ['2', 'П110-3', 210, 265, 6.8, 80, 9], ['3', 'П110-3', 475, 280, 5.7, 250, 14], ['4', 'П110-3', 755, 240, 7.1, 250, 18], ['5', 'У110-1+5', 995, null, null, 80, 8]]
    .map((r, i) => sup({ id: i + 1, num: r[0], type: r[1], pk: r[2], span: r[3], gab: r[4], rho: r[5], R: r[6] }));
  const b = (book, facts, sup = [], spec = []) => ({ name: book, book, msg: 'namuna', facts: { U: 110, wire: 'АС 120/19', okgt: 'ОКГТ-Ц-1-24', L: .995, tros: true, ...facts }, sup, spec, cross: [] });
  return { demo: true, opt: {}, sup: S, files: [
    b('ЭВР', { lim: 270 }, S.map(s => ({ num: s.num, type: s.type }))),
    b('ОФ', {}, S.map(s => ({ num: s.num, type: s.num === '4' ? 'П110-5' : s.type }))),
    b('ЭВЛ.С', { wire: 'АС 150/24', okgt: null, L: null }, [], [{ what: 'wire', key: 'АС 150/24', unit: 'км', qty: 3.2 }])],
    cross: [crs({ id: 11, name: 'а/д II категории', kind: 'road', from: '2', to: '3', gab: 7.6 }), crs({ id: 12, name: 'ВЛ 10 кВ', kind: 'vl', from: '3', to: '4', gab: 3.4, dist: 60, U2: 10 }), crs({ id: 13, name: 'Канал', kind: 'riverN', from: '1', to: '2', gab: 6.2 })] };
}
let st = sample(), sev = 'all', undo = [], seq = 1000, busy = false;
const empty = (pr = null) => ({ demo: false, opt: {}, files: [], sup: [], cross: [], pr, rest: [] });
/** Har loyiha alohida: st - ochiq turgani, st.rest - qolganlari. */
const bare = ({ rest, ...p }) => p;
const open = p => { const all = [...(st.demo || (!st.files.length && !st.sup.length) ? [] : [bare(st)]), ...(st.rest || [])].filter(q => q !== p); st = { ...p, rest: all }; };
const prName = p => title(p.pr);
function drawProjects() { const all = st.rest?.length ? [st, ...st.rest] : []; $('pr').innerHTML = all.length ? '<b>Loyihalar:</b> ' + all.map((p, i) => `<button type="button" data-p="${i - 1}" aria-pressed="${!i}">${esc(prName(p))} (${p.files.length})</button>`).join('') : ''; }


const OPT = [['U', 'Kuchlanish, kV', [['', 'kitobdan'], [35, '35'], [110, '110'], [220, '220']]], ['wire', 'Provod', 't'], ['okgt', 'OKGT', 't'], ['L', 'Liniya uzunligi, km', 'n'],
  ['circuits', 'Zanjirlar soni', 'n'], ['split', 'Fazadagi provod soni', 'n'], ['ice', 'Muz devori, mm', 'n'], ['lim', 'Gabarit oraliq, m', 'n'], ['ang', 'Tros himoya burchagi, °', 'n'], ['nSup', 'Ushlab turuvchi girlyandada izolyator', 'n'], ['nTen', 'Tortuvchi girlyandada izolyator', 'n'], ['res', 'Material zaxirasi, %', 'n']];
const T = {
  sup: [['num', '№', 56, 't'], ['type', 'Tayanch turi', 120, 't'], ['pk', 'Piket', 100, 'pk'], ['span', 'Oraliq, m', 76, 'n'], ['gab', 'Yergacha gabarit, m', 84, 'n'], ['terr', 'Joy', 150, Object.entries(GROUND).map(([k, g]) => [k, g[0]])], ['rho', 'ρ, Om·m', 74, 'n'], ['R', 'Yerga ulash, Om', 80, 'n'], ['found', 'Fundament', 130, 't']],
  cross: [['name', 'Obyekt', 210, 't'], ['kind', 'Turi', 190, [['', 'tanlang'], ...Object.entries(CROSS).map(([k, c]) => [k, c[0]])]], ['pk', 'Piket', 90, 'pk'], ['from', '№ dan', 60, 't'], ['to', '№ gacha', 64, 't'], ['gab', 'Gabarit, m', 76, 'n'], ['dist', 'Yaqin tayanchgacha, m', 96, 'n'], ['U2', 'Obyekt kV', 70, 'n'], ['ang', 'Burchak, °', 72, 'n']],
};
const pkText = v => v == null ? '' : `${Math.floor(v / 100)}+${(v % 100).toFixed(v % 1 ? 1 : 0).padStart(v % 1 ? 4 : 2, '0').replace('.', ',')}`;
const val = (r, c) => c[3] === 'pk' ? pkText(r[c[0]]) : show(r[c[0]]);
const sel = (id, k, list, v, lab) => `<select id="${id}" data-k="${k}" aria-label="${esc(lab)}">${list.map(([a, t]) => `<option value="${a}"${String(v ?? '') === String(a) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
/** Matndan qiymat. undefined: noto'g'ri. */
function parse(t, type) {
  if (type === 't' || Array.isArray(type)) return t.trim();
  t = t.trim().replace(',', '.');
  if (!t) return null;
  if (type === 'pk') { const m = t.match(/^(?:ПК|PK)?\s*(\d+)\s*\+\s*(\d{1,2}(?:\.\d+)?)$/i); return m ? +m[1] * 100 + +m[2] : undefined; }
  return +t > 0 && isFinite(t) ? +t : undefined;
}

const SEV = { error: 'Xato', warn: 'Ogohlantirish', info: 'Eslatma', ok: 'Tekshirildi' };
const pre = r => /^\d/.test(r) ? 'PUE ' : '';
function drawTable(k) {
  const L = st[k], C = T[k], p = k[0];
  $(k).innerHTML = `<thead><tr><th>Holat</th>${C.map(c => `<th style="min-width:${c[2]}px">${esc(c[1])}</th>`).join('')}<th></th></tr></thead><tbody>${L.map(r => {
    const id = (k === 'sup' ? 's' : 'x') + r.id;
    return `<tr id="${id}" data-id="${r.id}" title="${esc(r.src)}"><td class="st"></td>${C.map(c => `<td>${Array.isArray(c[3]) ? sel(id + c[0], c[0], c[3], r[c[0]], c[1]) : `<input id="${id}${c[0]}" data-k="${c[0]}" aria-label="${esc(c[1])}" value="${esc(val(r, c))}">`}</td>`).join('')}<td><button type="button" data-del aria-label="O'chirish">✕</button></td></tr>`;
  }).join('') || `<tr><td class="empty" colspan="${C.length + 2}">${k === 'sup' ? 'Tayanchlar jadvali topilmadi. ЭВР kitobini yuklang yoki tayanchni qo\'lda qo\'shing.' : 'Kesishmalar jadvali topilmadi. Qo\'lda qo\'shishingiz mumkin.'}</td></tr>`}</tbody>`;
}
/** Shtamp bo'yicha varaqlar ro'yxati: raqami, nomi va o'qilgan-o'qilmagani. */
const READ = { prof: "bo'ylama profil", over: "o'tishlar profili", calc: 'gabarit hisobi', reg: 'kesishmalar', table: 'jadval', spec: 'spetsifikatsiya', asm: 'tarkibi' };
const sheets = b => { const L = b.x?.list; return !L?.length ? '' : `<details><summary>Varaqlar: ${L.length} ta</summary><ol class="sh">${L.map(s => `<li><b>${s.no ? s.no + '-varaq' : 'raqamsiz'}</b> ${esc(s.title || "shtamp topilmadi")} <small>(${esc(s.src.split(', ').pop())})</small> <i${missed(s) ? ' style="color:var(--err)"' : ''}>${s.read?.length ? 'o\'qildi: ' + s.read.map(r => READ[r]).join(', ') : missed(s) ? "o'qilmadi" : 'tekshirilmaydi'}</i></li>`).join('')}</ol></details>`; };
function drawBooks() {
  const F = st.files;
  $('books').innerHTML = F.length ? `<thead><tr><th>Kitob</th>${FACTS.map(x => `<th>${esc(x[1])}</th>`).join('')}<th>O'qilgan</th></tr></thead><tbody>${F.map((b, i) => `<tr data-i="${i}"><td>${sel('b' + i, 'book', [['', 'tanlang'], ...BOOKS.map(x => [x, x])], b.book, 'Kitob turi')}<small>${esc(b.name)}</small>${st.demo ? '' : `${sel('p' + i, 'pr', [['', prName(st)], ...(st.rest || []).map((p, j) => [j, prName(p)]), ['new', 'Yangi loyihaga']], '', 'Loyiha')} <button type="button" data-rm aria-label="${esc(b.name)} ni olib tashlash">✕</button>`}</td>${FACTS.map(([k]) => `<td data-f="${k}">${esc(show(fact(b, k))) || '–'}</td>`).join('')}<td><small${b.bad ? ' style="color:var(--err)"' : ''}>${esc(b.msg)}</small>${sheets(b)}</td></tr>`).join('')}</tbody>` : '<tbody><tr><td class="empty">Kitob yuklanmagan.</td></tr></tbody>';
}
function drawOpt() {
  const a = auto(st);
  $('opt').innerHTML = OPT.map(([k, l, t]) => `<label>${esc(l)}${Array.isArray(t) ? sel('o' + k, k, t.map(x => x[0] === '' && a.U ? ['', `kitobdan: ${a.U}`] : x), st.opt[k], l) : `<input id="o${k}" data-k="${k}" value="${esc(show(st.opt[k]))}" placeholder="${esc(show(a[k]))}">`}</label>`).join('');
}
const MST = { ok: 'Mos', less: 'Kam', none: "Yo'q", more: "Ortiqcha", kit: 'Komplektda', error: 'Xato', info: '–' }, tone = s => ({ less: 'error', none: 'error', more: 'warn', kit: 'info' })[s] || s;
/** Bir donadan ishlatilgan varaqlar (har tayanchga bitta) bitta qatorga yig'iladi. */
const parts = r => { const m = new Map(); for (const s of r.src) { const k = s.n === 1 ? `${s.book}|${s.per}` : `${s.book}|${s.per}|${s.sheet}`, e = m.get(k) || { ...s, n: 0, l: [] }; e.n += s.n; if (s.sheet) e.l.push(s.sheet); m.set(k, e); } return [...m.values()].map(e => `${e.book}${e.l.length ? ' л.' + e.l.sort((a, b) => a - b).join(', ') : ''}: ${e.n} × ${e.per}`); };
/** Girlyandalar, tayanchlar va materiallar hisobi: "varaq: soni × bittadagi". */
function drawCalc() {
  const G = hangers(st.files), Q = supports(st.files, st.sup), R = recount(st.files, auto(st).res), n = v => v == null ? '–' : esc(show(v));
  const tab = (cap, head, rows) => rows.length ? `<div class="scroll"><table class="calc"><caption>${cap}</caption><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(([s, ...c]) => `<tr data-s="${tone(s)}"><td class="st">${MST[s]}</td>${c.map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
  const src = r => parts(r).map(esc).join('<br>');
  const ord = { none: 0, less: 0, more: 1, kit: 2, ok: 3 };
  $('mat').innerHTML = tab('Girlyandalar soni', ['Holat', 'Varaq', 'Girlyanda', "Qatorlar bo'yicha", 'Vedomost yakuni'], G.map(r => [r.st, `${esc(r.book)} л.${r.sheet}`, esc(r.name) || '–', r.n, n(r.tot)]))
    + (Q ? tab('Tayanchlar soni', ['Holat', 'Shifr', 'Tayanch raqamlari', `${Q.book} ro'yxati`, `${Q.book} yakuni`, 'ЭВР', Q.spec || 'Spetsifikatsiya'], Q.rows.map(r => [r.st, esc(r.type), esc(r.nums) || '–', r.n, n(r.tot), n(r.main), n(r.have)])) : '')
    + (R ? tab('Materiallar', ['Holat', 'Element', 'Nomi', 'Hisob (soni × bittadagi)', 'Kerak', `+${show(auto(st).res)}% bilan`, `${R.book} da`, 'Farq'], [...R.rows].sort((a, b) => ord[a.st] - ord[b.st]).map(r => [r.st, esc(r.mark), esc(r.name) || '–', src(r), n(r.need), n(r.want), n(r.have), r.have == null ? '–' : (r.have > r.need ? '+' : '') + n(r.have - r.need)])) : '')
    || `<p class="note">ЭВЛ yoki ОФ va ЭВЛ.С kitoblarini yuklasangiz, hisob shu yerda chiqadi.</p>`;
}
function drawResults() {
  const all = check(st), n = s => all.filter(x => x.sev === s).length, km = st.sup.reduce((s, _, i) => s + (spanAt(st.sup, i) || 0), 0) / 1000;
  $('sum').innerHTML = [['error', n('error'), 'xato'], ['warn', n('warn'), 'ogohlantirish'], ['', st.sup.length, `tayanch, oraliqlar yig'indisi ${show(km)} km`], ['', st.cross.length, 'kesishma']].map(([c, v, t]) => `<div class="${c}"><b>${v}</b>${t}</div>`).join('');
  $('filter').innerHTML = [['all', 'Hammasi'], ['error', 'Xatolar'], ['warn', 'Ogohlantirishlar'], ['info', 'Eslatmalar'], ['ok', 'Tekshirilgani']].map(([k, t]) => `<button data-f="${k}" aria-pressed="${sev === k}">${t}</button>`).join('');
  $('list').innerHTML = all.filter(x => sev === 'all' || x.sev === sev).map(x => {
    const r = x.go && st[x.go[0] === 's' ? 'sup' : 'cross'].find(q => q.id === +x.go.slice(1));
    return `<li class="${x.sev}"><div><span class="t">${SEV[x.sev]}</span><div class="ref">${esc(x.ref ? pre(x.ref) + x.ref : 'Moslik')}</div></div><div><b>${esc(x.title)}</b><p>${esc(x.text)}</p>${r ? `<div class="where">${esc(r.src)}</div>` : ''}</div>${r ? `<button data-go="${x.go}">Jadvalda ko'rish</button>` : ''}</li>`;
  }).join('') || `<li><div></div><div>${st.files.length || st.sup.length ? 'Bu turdagi topilma yo\'q.' : 'Hali ma\'lumot yo\'q. Kitoblarni yuklang.'}</div></li>`;
  drawCalc();
  for (const [k, p] of [['sup', 's'], ['cross', 'x']]) for (const r of st[k]) {
    const tr = $(p + r.id), l = all.filter(x => x.go === p + r.id), s = ['error', 'warn', 'info'].find(q => l.some(x => x.sev === q)) || 'ok';
    // qiymat bo'lmasa "Mos" demaymiz
    const chk = k === 'sup' ? r.gab != null || r.R != null : r.gab != null;
    if (tr) { tr.dataset.s = s === 'ok' && !chk ? 'info' : s; tr.cells[0].textContent = s === 'ok' ? (chk ? 'Mos' : '–') : { error: 'Xato', warn: 'Diqqat', info: 'Eslatma' }[s]; }
  }
  for (const [k, lab] of FACTS) { const bad = all.some(x => x.title === `${lab} kitoblarda har xil`); $('books').querySelectorAll(`[data-f=${k}]`).forEach(c => c.classList.toggle('bad', bad && c.textContent !== '–')); }
  $('undo').disabled = !undo.length;
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* saqlash yopiq */ }
}
function draw() {
  $('msg').textContent = st.demo ? 'Hozir namuna loyiha ko\'rsatilgan. Kitoblaringizni yuklasangiz, o\'rniga chiqadi.' : '';
  drawProjects(); drawBooks(); drawOpt(); drawTable('sup'); drawTable('cross'); drawResults();
}
const keep = () => { undo.push(JSON.stringify(st)); if (undo.length > 20) undo.shift(); };
function toast(t) { $('toast').textContent = t; $('toast').className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').className = '', 2500); }

/** Tayanchlar ЭВР dan, u bo'lmasa jadvali bor birinchi kitobdan olinadi. Fundament ОФ dan qo'shiladi. */
function rebuild() {
  const has = k => st.files.filter(b => b[k]?.length), evr = k => { const e = has(k).filter(b => b.book === 'ЭВР'); return e.length ? e : has(k).slice(0, 1); };
  const old = new Map(st.sup.map(s => [s.num, s.terr]));
  st.sup = evr('sup').flatMap(b => b.sup.map(s => sup({ ...s, id: ++seq, terr: old.get(s.num) || 'n' })));
  for (const b of has('sup').filter(b => b.book === 'ОФ')) for (const q of b.sup) { const s = st.sup.find(s => s.num === q.num); if (s && !s.found) s.found = q.found || ''; }
  st.cross = [...evr('cross').flatMap(b => b.cross.map(c => crs({ ...c, id: ++seq }))), ...st.cross.filter(c => c.manual)];
}
/** O'qilgan kitoblar o'z loyihasiga qo'yiladi, birinchi faylning loyihasi ochiladi. */
function place(got) {
  let first = null;
  for (const g of split(got)) {
    const cur = st.demo ? null : st, hit = [cur, ...(st.rest || [])].find(p => p && p.files.length && (known(g.pr) ? sameProject(p.pr || {}, g.pr) : !known(p.pr)));
    if (!hit) open(empty(g.pr)); else if (hit !== cur) open(hit);
    st.files = st.files.filter(x => !g.files.some(b => b.name === x.name)).concat(g.files);
    st.pr = { code: st.pr?.code || g.pr.code, line: st.pr?.line || g.pr.line };
    order(); rebuild(); if (g.files.includes(got[0])) first = st.pr;
  }
  const p = st.rest.find(p => p.pr === first); if (p) open(p);
}
const order = () => st.files.sort((a, b) => (BOOKS.indexOf(a.book) + 1 || 99) - (BOOKS.indexOf(b.book) + 1 || 99));
async function load(files) {
  if (!files.length) return;
  if (busy) return toast('Avvalgi fayl hali o\'qilmoqda');
  busy = true; keep(); const got = [];
  for (const f of files) {
    let b;
    try {
      const pages = await alive(on => readFile(f, m => { on(); $('msg').textContent = `${f.name}: ${m}`; }));
      b = { name: f.name, ...readBook(f.name, pages) };
      const blank = pages.filter(p => p.items.length < 3).length;
      b.bad = b.chars < 20;
      const x = b.x, more = [x.prof && `profil ${x.prof.sheets.length} varaq`, x.groups.length && `${x.groups.length} tayanchlar jadvali`, x.sections.length && `${x.sections.reduce((a, q) => a + q.rows.length, 0)} ankerli uchastka`, x.calc && `${x.calc.rows.length} gabarit hisobi`].filter(Boolean);
      b.msg = b.bad ? 'Matn topilmadi. Skaner yoki yozuvlari chiziqqa aylangan fayl, asl DWG/DXF ni yuklang.'
        : [`${b.sup.length} tayanch`, `${b.cross.length} kesishma`, `${b.spec.length} spetsifikatsiya qatori`, ...more].filter(t => !/^0 /.test(t)).join(', ') + (blank ? `. ${blank} betda matn yo'q` : '') || 'Jadval topilmadi';
    } catch (e) { b = { name: f.name, book: '', facts: {}, sup: [], cross: [], spec: [], bad: true, msg: e.message }; }
    got.push(b);
  }
  busy = false; sev = 'all';
  try { place(got); draw(); } catch (e) { return fail(e); }
  const bad = got.filter(b => b.bad).length;
  $('msg').textContent = `${got.length} ta kitob o'qildi${bad ? `, ${bad} tasi o'qilmadi (sababi «Kitoblar» jadvalida)` : ''}. Natija pastda.${st.rest.length ? ` Ochiq loyiha: ${prName(st)}. Boshqa loyihalar aralashmaydi, tugmasi bilan ochiladi.` : ''}`;
  $('msg').scrollIntoView({ block: 'start' });
}
/** 40 soniya siljish bo'lmasa, kutib qolmasdan xato beradi. */
function alive(run) {
  return new Promise((ok, no) => { let t; const on = () => { clearTimeout(t); t = setTimeout(() => no(Error("O'qish to'xtab qoldi. Chrome yoki Edge ning yangi versiyasida ochib ko'ring.")), 40000); }; on(); run(on).then(ok, no).finally(() => clearTimeout(t)); });
}
const fail = e => { busy = false; $('msg').textContent = `Dasturda xato: ${e?.message || e}. Shu yozuvni skrinshot qilib yuboring.`; };
addEventListener('error', e => fail(e.error || e.message)); addEventListener('unhandledrejection', e => fail(e.reason));

const matText = () => { const R = recount(st.files, auto(st).res); return R ? ['', `MATERIALLAR HISOBI (${R.book} bilan)`, ...R.rows.map(r => `[${MST[r.st]}] ${r.mark}: ${parts(r).join(' + ')} = ${show(r.need)}, zaxira bilan ${show(r.want)}; yozilgan: ${r.have == null ? (r.st === 'kit' ? 'fundament komplektida' : "yo'q") : show(r.have)}`)] : []; };
function report() {
  const all = check(st), d = new Date(), a = auto(st), p = n => String(n).padStart(2, 0);
  return [`VL loyihasi tekshiruvi, ${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`, st.demo ? 'NAMUNA MA\'LUMOTLAR' : `Loyiha: ${prName(st)}\r\nKitoblar: ` + (st.files.map(b => `${b.book || '?'} (${b.name})`).join(', ') || 'yo\'q'),
    `${a.U || '?'} kV, ${a.wire || 'provod noma\'lum'}, ${show(a.L) || '?'} km, tayanchlar: ${st.sup.length}, kesishmalar: ${st.cross.length}`, '',
    ...all.map((x, i) => `${i + 1}. [${SEV[x.sev]}] ${x.title}. ${x.text}${x.ref ? ` (${pre(x.ref)}${x.ref})` : ''}`), ...matText(), '', 'Avtomatik dastlabki tekshiruv. Yakuniy xulosani mutaxassis beradi.'].join('\r\n');
}

$('file').onchange = e => { load([...e.target.files]); e.target.value = ''; };
for (const t of ['dragover', 'dragleave', 'drop']) addEventListener(t, e => { e.preventDefault(); $('drop').classList.toggle('on', t === 'dragover'); if (t === 'drop') load([...e.dataTransfer.files]); });
$('filter').onclick = e => { if (e.target.dataset.f) { sev = e.target.dataset.f; drawResults(); } };
$('list').onclick = e => { const tr = e.target.dataset.go && $(e.target.dataset.go); if (!tr) return; document.querySelectorAll('.hit').forEach(x => x.classList.remove('hit')); tr.classList.add('hit'); tr.scrollIntoView({ block: 'center' }); tr.querySelector('input').focus({ preventScroll: true }); };
$('pr').onclick = e => { const i = +(e.target.dataset.p ?? -1); if (busy || i < 0) return; keep(); sev = 'all'; open(st.rest[i]); draw(); };
$('books').onclick = e => { if (e.target.dataset.rm === undefined || busy) return; keep(); st.files.splice(+e.target.closest('tr').dataset.i, 1); after(); toast('Olib tashlandi. «Qaytarish» bilan tiklash mumkin.'); };
/** Loyihada kitob qolmasa, keyingisi ochiladi. */
function after() { rebuild(); if (!st.files.length && st.rest?.length) { const [p, ...r] = st.rest; st = { ...p, rest: r }; } draw(); }
$('books').onchange = e => {
  if (busy) return drawBooks(); keep();
  if (e.target.dataset.k === 'pr') {
    const [b] = st.files.splice(+e.target.closest('tr').dataset.i, 1), v = e.target.value, to = v === 'new' ? { ...empty({ code: '', line: b.name.replace(/\.[a-z]+$/i, '') }) } : st.rest[+v]; rebuild();
    open(to); st.files = st.files.filter(x => x.name !== b.name).concat(b); order(); rebuild(); st.rest = st.rest.filter(p => p.files.length); draw(); return;
  } st.files[+e.target.closest('tr').dataset.i].book = e.target.value; rebuild(); draw(); };
$('opt').onchange = e => {
  const k = e.target.dataset.k, t = OPT.find(o => o[0] === k)[2], v = Array.isArray(t) ? (e.target.value ? +e.target.value : null) : parse(e.target.value, t);
  if (v === undefined) { toast('Qiymat noto\'g\'ri'); e.target.value = show(st.opt[k]); return; }
  keep(); st.opt[k] = v === '' ? null : v; drawResults();
};
for (const k of ['sup', 'cross']) {
  $(k).addEventListener('change', e => {
    const r = st[k].find(x => x.id === +e.target.closest('tr').dataset.id), c = T[k].find(x => x[0] === e.target.dataset.k), v = parse(e.target.value, c[3]);
    if (v === undefined) { toast('Qiymat noto\'g\'ri'); e.target.value = val(r, c); return; }
    keep(); r[c[0]] = v; drawResults();
  });
  $(k).addEventListener('click', e => { if (e.target.dataset.del === undefined) return; keep(); const id = +e.target.closest('tr').dataset.id; st[k] = st[k].filter(r => r.id !== id); drawTable(k); drawResults(); });
}
document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const k = b.dataset.add; keep(); const o = { id: ++seq, src: 'Qo\'lda kiritilgan', manual: true }; st[k].push(k === 'sup' ? sup(o) : crs(o)); drawTable(k); drawResults(); $((k === 'sup' ? 's' : 'x') + seq).querySelector('input').focus(); });
$('undo').onclick = () => { if (undo.length && !busy) { st = JSON.parse(undo.pop()); draw(); } };
$('wipe').onclick = e => { e.preventDefault(); if (busy) return toast('Fayl hali o\'qilmoqda'); keep(); st = empty(); sev = 'all'; draw(); $('msg').textContent = 'Hammasi tozalandi. Yangi loyiha kitoblarini yuklang.'; toast('Tozalandi. «Qaytarish» bilan tiklash mumkin.'); };
$('clear').onclick = () => { if (busy) return; keep(); st.files = []; st.sup = []; st.cross = []; if (st.rest?.length) { const [p, ...r] = st.rest; st = { ...p, rest: r }; } else st = empty(); draw(); toast('Tozalandi. «Qaytarish» bilan tiklash mumkin.'); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(report()); toast('Hisobot nusxalandi'); } catch { toast('Brauzer nusxalashga ruxsat bermadi'); } };
const FN = 'vl-hisobot.txt', data = () => '\ufeff' + report();
if (self === top) { $('save').hidden = false; $('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data()], { type: 'text/plain' })); a.download = FN; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }; }
else window.claude?.use?.('downloads').then(d => { if (d) { $('save').hidden = false; $('save').onclick = () => d.save({ filename: FN, data: data() }).catch(() => toast('Saqlanmadi')); } });

function start(saved) {
  try { const s = saved?.st || JSON.parse(localStorage.getItem(KEY)); if (s?.sup && s.files) { st = s; seq = Math.max(seq, ...s.sup.map(r => r.id), ...s.cross.map(r => r.id)); } } catch { /* birinchi ochilish */ }
  try { if (!st.demo && !st.pr && st.files.length) { const f = st.files, G = split(f); if (G.length > 1) { st = empty(); place(f); } else { st.pr = G[0].pr; st.rest = []; } } } catch { /* eski ko'rinish */ }
  st.rest ||= [];
  draw();
}
window.claude?.hot?.snapshot?.(() => ({ st }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
