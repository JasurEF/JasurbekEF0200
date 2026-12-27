// Sinov uchun DXF: ustunli bir chiziqli sxema va kabel jurnali
const enc = s => s.replace(/[^\x00-\x7f]/g, c => '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0'));
const text = (t, x, y, r = 0, h = 2.5) => ['0', 'TEXT', '8', '0', '10', x, '20', y, '40', h, '50', r, '1', enc(t)];
export const dxf = (ents, blocks = []) => ['0', 'SECTION', '2', 'BLOCKS', ...blocks, '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES', ...ents.flat(), '0', 'ENDSEC', '0', 'EOF'].join('\r\n');
export const buf = s => new TextEncoder().encode(s).buffer;
const cols = [
  ['C16', 'ВВГнг(А)-LS 3х1,5', 'Освещение', '1,2 кВт', 'L=25м'],
  ['C25', 'ВВГнг(А)-LS 3х1,5', 'Розетки кухни', '3,5 кВт', 'L=18м'],
  ['C16', 'ВВГнг(А)-LS 3х2,5', 'Розетки спальни', '2 кВт', 'L=20м'],
  ['C32', 'ВВГнг(А)-LS 5х6', 'Электроплита', '9 кВт', 'L=12м'],
];
const ys = [100, 60, 20, 14, 8];
export const columnDiagram = dxf(cols.flatMap((c, i) => c.map((t, j) => text(t, i * 60, ys[j]))));
export const rotatedDiagram = dxf(cols.flatMap((c, i) => c.map((t, j) => text(t, i * 12 + (j > 2 ? 4 : 0), [100, 50, 0, 0, 25][j], j ? 90 : 0))));
export const table = dxf(cols.flatMap((c, i) => c.map((t, j) => text(t, j * 60, -i * 8))));
