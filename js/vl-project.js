// Yuklangan kitoblarni loyihalarga ajratish: avval loyiha shifri (18-25), u bo'lmasa shtampdagi liniya nomi bo'yicha.
import { cyr } from './extract.js';

const CIPHER = /(?:^|[^\d-])(\d+(?:[-/]\d+)+)[-_ .]*(?:ЭВ|ОФ)/;
const cipher = t => cyr(String(t || '')).match(CIPHER)?.[1] || '';
const top = l => { const m = new Map(); for (const v of l.filter(Boolean)) m.set(v, (m.get(v) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1])[0]?.[0] || ''; };
const key = t => cyr(String(t || '')).toUpperCase().replace(/[^А-ЯA-Z\d]/g, '');
/** Kitobning loyihasi: shifr va liniya nomi. */
export function projectOf(b) {
  const L = b.x?.list || [];
  return { code: cipher(b.name) || top(L.map(s => cipher(s.code))), line: top(L.map(s => s.line)) };
}
export const known = p => !!(p?.code || p?.line);
export const sameProject = (a, b) => a.code && b.code ? a.code === b.code : !!a.line && key(a.line) === key(b.line);
export const title = p => [p?.code, p?.line].filter(Boolean).join(', ') || 'Nomsiz loyiha';
/** Fayllar guruhlari: [{ pr, files }]. Belgisi yo'q fayl, birga yuklanganlari bitta loyihadan bo'lsa, o'shanga qo'shiladi. */
export function split(files) {
  const G = [], lost = [];
  for (const b of files) {
    const p = projectOf(b); if (!known(p)) { lost.push(b); continue; }
    const g = G.find(g => sameProject(g.pr, p));
    if (g) { g.files.push(b); g.pr = { code: g.pr.code || p.code, line: g.pr.line || p.line }; } else G.push({ pr: p, files: [b] });
  }
  // shifrsiz va shifrli guruh keyin bog'langan bo'lishi mumkin (liniya nomi bir xil)
  for (let i = G.length - 1; i > 0; i--) { const j = G.findIndex((g, k) => k < i && sameProject(g.pr, G[i].pr)); if (j >= 0) { G[j].files.push(...G[i].files); G[j].pr = { code: G[j].pr.code || G[i].pr.code, line: G[j].pr.line || G[i].pr.line }; G.splice(i, 1); } }
  if (lost.length) { if (G.length === 1) G[0].files.push(...lost); else G.push({ pr: { code: '', line: '' }, files: lost }); }
  return G;
}
/** Bitta loyiha ichidagi belgilar nomuvofiqligi. */
export function mixed(files) {
  const out = [], P = files.map(b => [b, projectOf(b)]), main = top(P.map(([, p]) => p.code));
  for (const [b] of P) { const alien = main ? (b.x?.list || []).filter(s => cipher(s.code) && cipher(s.code) !== main) : []; if (alien.length) out.push(`${b.book || b.name}: shtampda ${[...new Set(alien.map(s => cipher(s.code)))].join(', ')} (${alien.map(s => s.no ? s.no + '-varaq' : s.src.split(', ').pop()).join(', ')}), loyiha shifri ${main}`); }
  const names = new Map(); for (const [b, p] of P) if (p.line) names.set(key(p.line), [...(names.get(key(p.line)) || []), `${b.book || b.name}: «${p.line}»`]);
  if (names.size > 1) out.push('liniya nomi har xil: ' + [...names.values()].flat().join(', '));
  return out;
}
