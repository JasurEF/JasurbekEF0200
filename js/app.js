import { readFile } from './read.js';
import { findCircuits } from './extract.js';
import { checkRow, checkDocs, checkEarthing, DEFAULTS } from './rules.js';
import { RATINGS, SECTIONS } from './norms.js';

const $ = i => document.getElementById(i), KEY = 'pue-v1';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const row = o => ({ src: 'Namuna', name: '', kind: '', In: null, curve: '', rcd: null, mat: 'Cu', par: 1, cores: 3, S: null, Sx: null, nx: 0, method: 'air', phases: 1, L: null, P: null, cos: null, snippet: '', ...o });
const SAMPLE = {
  demo: true, opt: { ...DEFAULTS },
  text: 'Система заземления TN-C-S.\nСопротивление заземляющего устройства не более 4 Ом.\nЗаземлитель: полоса стальная 25х3.\nНа вводе выполнить основную систему уравнивания потенциалов (ГЗШ).',
  files: [],
  rows: [
    { name: 'Kirish, VRU', kind: 'feeder', phases: 3, In: 63, curve: 'C', cores: 5, S: 16, L: 30, P: 28 },
    { name: 'Yoritish, 1-qavat', kind: 'light', In: 10, curve: 'B', S: 1.5, L: 32, P: .8 },
    { name: 'Rozetkalar, oshxona', kind: 'socket', In: 25, curve: 'C', rcd: 30, S: 1.5, L: 18, P: 3.5 },
    { name: 'Rozetkalar, yotoqxona', kind: 'socket', In: 16, curve: 'C', S: 2.5, L: 22, P: 2 },
    { name: 'Konditsioner', kind: 'power', In: 16, curve: 'C', rcd: 30, S: 2.5, L: 26, P: 2.2 },
  ].map((r, i) => row({ id: i + 1, ...r })),
};
let st = structuredClone(SAMPLE), sev = 'all', undo = [];
let seq = 100;

const COLS = [
  ['name', 'Liniya', 190], ['kind', 'Turi', 112, [['', '–'], ['light', 'Yoritish'], ['socket', 'Rozetka'], ['power', 'Kuch'], ['feeder', 'Ta\'minot']]],
  ['phases', 'Faza', 60, [[1, '1'], [3, '3']], 1], ['In', 'Avtomat, A', 78, 'n', RATINGS], ['curve', 'Tavsif', 62, [['', '–'], ['B', 'B'], ['C', 'C'], ['D', 'D']]],
  ['rcd', 'UZO, mA', 70, 'n'], ['mat', 'Tomir', 70, [['Cu', 'Mis'], ['Al', 'Al']]], ['par', 'Parallel', 62, 'n'], ['cores', 'Tomir soni', 60, 'n'], ['S', 'Kesim, mm²', 72, 'n', SECTIONS], ['Sx', 'PE/N kesimi', 72, 'n', SECTIONS],
  ['method', 'Yotqizish', 92, [['air', 'Ochiq'], ['pipe', 'Quvurda'], ['ground', 'Yerda']]], ['L', 'Uzunlik, m', 74, 'n'], ['P', 'Quvvat, kW', 74, 'n'], ['cos', 'cos φ', 62, 'n'],
];
const SEV = { error: 'Xato', warn: 'Ogohlantirish', info: 'Eslatma' };

function results() {
  const by = {}, all = [];
  for (const r of st.rows) { by[r.id] = checkRow(r, st.opt); all.push(...by[r.id]); }
  all.push(...checkEarthing(st.text, st.opt));
  const o = { error: 0, warn: 1, info: 2 };
  return { by, all: all.sort((a, b) => o[a.sev] - o[b.sev]) };
}
const pue = () => st.opt.ed === '7' ? 'PUE-7' : 'O\'zR PUE', pre = r => /^\d/.test(r) ? pue() + ' ' : '';
const rname = r => r.name || `Liniya ${st.rows.indexOf(r) + 1}`;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* saqlash yopiq */ } };

function cell(r, [k, , , type, list, ]) {
  const id = `r${r.id}-${k}`, lab = esc(COLS.find(c => c[0] === k)[1]);
  if (Array.isArray(type)) return `<select id="${id}" data-k="${k}" aria-label="${lab}">${type.map(([v, t]) => `<option value="${v}"${String(r[k] ?? '') === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  return `<input id="${id}" data-k="${k}" aria-label="${lab}" ${type === 'n' ? 'inputmode="decimal"' : ''} value="${esc(type === 'n' ? String(r[k] ?? '').replace('.', ',') : r[k])}">`;
}
function drawRows() {
  $('rows').tHead.innerHTML = `<tr><th>Holat</th>${COLS.map(c => `<th style="min-width:${c[2]}px">${esc(c[1])}</th>`).join('')}<th></th></tr>`;
  $('rows').tBodies[0].innerHTML = st.rows.map(r => `<tr id="row${r.id}" data-id="${r.id}" title="${esc(r.src + (r.snippet ? ': ' + r.snippet : ''))}"><td class="st"></td>${COLS.map(c => `<td>${cell(r, c)}</td>`).join('')}<td><button type="button" data-del aria-label="O'chirish">✕</button></td></tr>`).join('')
    || `<tr><td colspan="${COLS.length + 2}" style="padding:20px 6px">Liniya yo'q. Fayl yuklang yoki «Liniya qo'shish» tugmasini bosing.</td></tr>`;
}
function drawResults() {
  const { by, all } = results(), n = s => all.filter(x => x.sev === s).length;
  const clean = st.rows.filter(r => !by[r.id].length).length;
  $('sum').innerHTML = [['error', n('error'), 'xato'], ['warn', n('warn'), 'ogohlantirish'], ['', n('info'), 'eslatma'], ['', `${clean}/${st.rows.length}`, 'liniyada kamchilik topilmadi']].map(([c, v, t]) => `<div class="${c}"><b>${v}</b>${t}</div>`).join('');
  $('filter').innerHTML = [['all', 'Hammasi'], ['error', 'Xatolar'], ['warn', 'Ogohlantirishlar'], ['info', 'Eslatmalar']].map(([k, t]) => `<button data-f="${k}" aria-pressed="${sev === k}">${t}</button>`).join('');
  const show = all.filter(x => sev === 'all' || x.sev === sev);
  $('list').innerHTML = show.map(x => {
    const r = x.row && st.rows.find(q => q.id === x.row);
    return `<li class="${x.sev}"><div><span class="t">${SEV[x.sev]}</span><div class="ref">${pre(x.ref)}${esc(x.ref)}</div></div><div><b>${esc(x.title)}</b><p>${esc(x.text)}</p><div class="where">${r ? esc(rname(r) + ' · ' + r.src) : 'Loyiha matni'}</div></div>${r ? `<button data-go="${r.id}">Jadvalda ko'rish</button>` : ''}</li>`;
  }).join('') || `<li><div></div><div>${st.rows.length ? 'Bu turdagi topilma yo\'q.' : 'Hali tekshiriladigan liniya yo\'q.'}</div></li>`;
  for (const r of st.rows) {
    const l = by[r.id], s = ['error', 'warn', 'info'].find(k => l.some(x => x.sev === k)) || 'ok', tr = $('row' + r.id);
    if (tr) { tr.dataset.s = s; tr.cells[0].textContent = { error: 'Xato', warn: 'Diqqat', info: 'Eslatma', ok: 'Mos' }[s]; }
  }
  const has = !!st.text.trim();
  $('docnote').textContent = has ? 'Kalit so\'zlar bo\'yicha qidiriladi. «Topilmadi» degani yuklangan fayllarda bunday yozuv yo\'qligini bildiradi, boshqa jildda bo\'lishi mumkin.' : 'Matn hali yuklanmagan.';
  $('docs').innerHTML = has ? checkDocs(st.text, st.opt).map(d => `<li><b class="${d.found ? 'y' : 'n'}">${d.found ? 'Bor' : 'Topilmadi'}</b> · ${esc(d.title)} <small>${pue()} ${d.ref}${d.quote ? ' · ' + esc(d.quote) : ''}</small></li>`).join('') : '';
  $('undo').disabled = !undo.length;
  save();
}
function drawFiles() {
  $('files').innerHTML = st.demo ? '<div>Hozir namuna loyiha ko\'rsatilgan. Faylingizni yuklasangiz, u o\'rniga chiqadi.</div>'
    : st.files.map(x => `<div class="${x.bad ? 'bad' : ''}"><b>${esc(x.name)}</b>: ${esc(x.msg)}</div>`).join('');
}
function draw() {
  $('o-ed').value = st.opt.ed; $('o-res').checked = st.opt.residential; $('o-du').value = st.opt.dU; $('o-zs').value = st.opt.Zs ?? '';
  drawFiles(); drawRows(); drawResults();
}
const keep = () => { undo.push(JSON.stringify(st)); if (undo.length > 30) undo.shift(); };
function toast(t) { $('toast').textContent = t; $('toast').className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').className = '', 2500); }

let busy = false;
async function load(files) {
  if (!files.length) return;
  if (busy) return toast('Avvalgi fayl hali o\'qilmoqda');
  busy = true; keep();
  if (st.demo) st = { demo: false, opt: st.opt, text: '', files: [], rows: [] };
  for (const f of files) {
    const e = { name: f.name, msg: 'o\'qilmoqda…' };
    st.files = st.files.filter(x => x.name !== f.name).concat(e); // qayta yuklansa, eskisi almashadi
    st.rows = st.rows.filter(r => r.file !== f.name);
    drawFiles();
    try {
      const pages = await readFile(f, m => { e.msg = m; drawFiles(); });
      let n = 0, chars = 0; e.text = '';
      for (const p of pages) {
        for (const i of p.items) chars += i.t.length;
        const its = p.items;
        e.text += its.map(i => i.t).join(' ').slice(0, 200000) + '\n';
        for (const r of findCircuits(its, `${f.name}, ${p.name}`)) { st.rows.push({ ...r, id: ++seq, file: f.name }); n++; }
      }
      const empty = pages.filter(p => p.items.length < 3).length;
      e.bad = chars < 20;
      e.msg = e.bad ? 'matn topilmadi. Bu skaner yoki yozuvlari chiziqqa aylangan fayl. Asl DWG/DXF faylni yuklang.'
        : `${n} ta liniya topildi` + (empty ? `, ${empty} betda matn yo'q (o'qilmadi)` : '') + (n ? '' : '. Kabel markasi va kesimi (masalan, ВВГнг 3х2,5) ko\'rinmadi, liniyalarni qo\'lda kiriting.');
    } catch (err) { e.bad = true; e.msg = err.message; }
    st.text = st.files.map(x => x.text || '').join('\n');
    drawFiles();
  }
  busy = false; sev = 'all'; draw();
}

function report() {
  const { all } = results(), d = new Date(), out = [`${pue()} bo'yicha tekshiruv, ${String(d.getDate()).padStart(2, 0)}.${String(d.getMonth() + 1).padStart(2, 0)}.${d.getFullYear()}`];
  if (st.demo) out.push('NAMUNA MA\'LUMOTLAR'); else out.push('Fayllar: ' + (st.files.map(x => x.name).join(', ') || 'yo\'q'));
  out.push(`Liniyalar: ${st.rows.length}. Xato: ${all.filter(x => x.sev === 'error').length}. Ogohlantirish: ${all.filter(x => x.sev === 'warn').length}.`, '');
  all.forEach((x, i) => { const r = st.rows.find(q => q.id === x.row); out.push(`${i + 1}. [${SEV[x.sev]}] ${r ? rname(r) + ': ' : ''}${x.title}. ${x.text} (${pre(x.ref)}${x.ref || '–'}${r ? '; ' + r.src : ''})`); });
  if (st.text) { out.push('', 'Matnda topilmagan bandlar:'); const m = checkDocs(st.text, st.opt).filter(x => !x.found); out.push(...(m.length ? m.map(x => `- ${x.title} (${pue()} ${x.ref})`) : ['- yo\'q'])); }
  out.push('', 'Avtomatik dastlabki tekshiruv. Yakuniy xulosani mutaxassis beradi.');
  return out.join('\r\n');
}

function start(saved) {
  try { const s = saved?.st || JSON.parse(localStorage.getItem(KEY)); if (s?.rows && s.opt) { st = s; seq = Math.max(seq, ...s.rows.map(r => r.id)); } } catch { /* birinchi ochilish */ }
  draw();
}
$('file').onchange = e => { load([...e.target.files]); e.target.value = ''; };
for (const t of ['dragover', 'dragleave', 'drop']) addEventListener(t, e => { e.preventDefault(); $('drop').classList.toggle('on', t === 'dragover'); if (t === 'drop') load([...e.dataTransfer.files]); });
$('filter').onclick = e => { const f = e.target.dataset.f; if (f) { sev = f; drawResults(); } };
$('list').onclick = e => {
  const tr = $('row' + e.target.dataset?.go); if (!tr) return;
  document.querySelectorAll('.hit').forEach(x => x.classList.remove('hit')); tr.classList.add('hit');
  tr.scrollIntoView({ block: 'center' }); tr.querySelector('input').focus({ preventScroll: true });
};
$('rows').addEventListener('change', e => {
  const k = e.target.dataset.k, r = st.rows.find(x => x.id === +e.target.closest('tr').dataset.id); if (!k || !r) return;
  const c = COLS.find(x => x[0] === k); let v = e.target.value.trim();
  if (c[3] === 'n') {
    v = v === '' ? null : +v.replace(',', '.');
    if (v !== null && !(v > 0) || (k === 'cos' && v > 1) || (v && ['cores', 'par'].includes(k) && !Number.isInteger(v)) || (v && c[4] === SECTIONS && !SECTIONS.includes(v))) {
      toast(c[4] === SECTIONS ? 'Bunday standart kesim yo\'q' : 'Qiymat noto\'g\'ri'); e.target.value = String(r[k] ?? '').replace('.', ','); return;
    }
    if (k === 'par' && !v) { v = 1; e.target.value = 1; }
  } else if (k === 'phases') v = +v;
  keep(); r[k] = v; if (k === 'Sx') r.nx = v ? 1 : 0; drawResults();
});
$('rows').addEventListener('click', e => { if (e.target.dataset.del === undefined) return; keep(); const id = +e.target.closest('tr').dataset.id; st.rows = st.rows.filter(r => r.id !== id); drawRows(); drawResults(); });
$('add').onclick = () => { keep(); const r = row({ id: ++seq, src: 'Qo\'lda kiritilgan' }); st.rows.push(r); drawRows(); drawResults(); $(`r${r.id}-name`).focus(); };
$('undo').onclick = () => { if (undo.length && !busy) { st = JSON.parse(undo.pop()); draw(); } };
$('clear').onclick = () => { if (busy) return; keep(); st = { demo: false, opt: st.opt, text: '', files: [], rows: [] }; draw(); toast('Tozalandi. «Qaytarish» bilan tiklash mumkin.'); };
$('opt').onsubmit = e => e.preventDefault();
$('opt').onchange = () => { keep(); st.opt = { ed: $('o-ed').value, residential: $('o-res').checked, dU: +$('o-du').value || 5, Zs: +$('o-zs').value || null }; drawResults(); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(report()); toast('Hisobot nusxalandi'); } catch { toast('Brauzer nusxalashga ruxsat bermadi'); } };

const FN = 'pue-hisobot.txt', data = () => '\ufeff' + report();
if (self === top) {
  $('save').hidden = false;
  $('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data()], { type: 'text/plain' })); a.download = FN; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); };
} else window.claude?.use?.('downloads').then(d => { if (d) { $('save').hidden = false; $('save').onclick = () => d.save({ filename: FN, data: data() }).catch(() => toast('Saqlanmadi')); } });
window.claude?.hot?.snapshot?.(() => ({ st }));
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
