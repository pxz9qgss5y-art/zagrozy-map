'use strict';
// Оновити таблицю місць каналу: node tools/mistsia.js locations.xlsx (чи .csv) [--zapysaty]
// Без --zapysaty лише показує, що зміниться. Точки з тією самою назвою в local.json (points) має бути пересунуто разом — це перевіряє test/mistsia.test.js.
const fs = require('fs'), path = require('path');
const { load } = require('../test/harness'), M = require('../mistsia');
const root = path.join(__dirname, '..'), F = path.join(root, 'mistsia.csv'), COL = ['ID', 'Title', 'Short title', 'Location type', 'Location code', 'Lat', 'Lng'];
const file = process.argv[2]; if (!file) { console.log('node tools/mistsia.js таблиця.xlsx [--zapysaty]'); process.exit(1); }
const T = load(undefined, { exports: ['readTable'] }), rows = T.readTable(fs.readFileSync(file)), h = rows[0].map(x => String(x).trim()), ix = COL.map(c => h.indexOf(c));
if (ix.some(i => i < 0)) { console.log('у таблиці немає стовпця', COL.filter((c, i) => ix[i] < 0).join(', ')); process.exit(1); }
const q = s => /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
const cell = (r, i, c) => { const s = String(r[i] ?? '').replace(/\s+/g, ' ').trim(); return /^(Lat|Lng)$/.test(c) && s ? String(+(+s.replace(',', '.')).toFixed(6)) : s; };
const text = [COL.join(','), ...rows.slice(1).filter(r => r.some(x => String(x ?? '').trim())).map(r => COL.map((c, j) => q(cell(r, ix[j], c))).join(','))].join('\n') + '\n';
const a = fs.existsSync(F) ? M.read(fs.readFileSync(F, 'utf8')).list : [], { list: b, bad } = M.read(text), A = new Map(a.map(r => [r.id, r])), B = new Map(b.map(r => [r.id, r]));
const km = (x, y) => 6371 * Math.hypot((y.lon - x.lon) * Math.PI / 180 * Math.cos(x.lat * Math.PI / 180), (y.lat - x.lat) * Math.PI / 180);
for (const r of b) { const o = A.get(r.id); if (!o) console.log('нове:', r.title); else { if (o.title !== r.title) console.log('назва:', o.title, '→', r.title); const d = km(o, r); if (d > 0.03) console.log('пересунуто на', d.toFixed(2), 'км:', r.title); } }
for (const r of a) if (!B.has(r.id)) console.log('прибрано:', r.title);
for (const x of bad) console.log('рядок', x.row, x.a, '—', x.why);
console.log('місць:', b.length);
if (process.argv.includes('--zapysaty')) { fs.writeFileSync(F, text); console.log('записано', F); }
