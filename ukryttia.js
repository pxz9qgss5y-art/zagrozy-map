'use strict';
// Укриття громади: одна таблиця ukryttia.csv — усе, що показує шар «Укриття громади» і кнопка «Укриття поруч».
// Щоб додати чи виправити укриття, досить змінити рядок у таблиці (Excel, Google Таблиці, сам GitHub) — код чіпати не треба.
// Рядок, який не можна показати безпечно (немає адреси, точка не в нашому районі), на карту не йде, а потрапляє до списку помилок у /debug.
const HEAD = ['вид', 'назва', 'адреса', 'широта', 'довгота', 'стан', 'місткість', 'примітка', 'точка', 'джерело'];
const BOX = { s: 47.2, n: 48.1, w: 33.6, e: 35.2 };   // Нікопольщина із запасом: переплутані широта й довгота сюди не потраплять
const low = s => String(s ?? '').replace(/\s+/g, ' ').trim().toLowerCase().replace(/[’ʼ`]/g, "'");
const tidy = s => String(s ?? '').replace(/\s+/g, ' ').trim();
// CSV із комою, крапкою з комою чи табуляцією (Excel з українськими налаштуваннями зберігає через «;»)
function parseCsv(text) {
  const t = String(text).replace(/^\ufeff/, ''), first = t.slice(0, (t.search(/\r?\n/) + 1 || t.length + 1) - 1);
  const sep = [',', ';', '\t'].map(c => [c, first.split(c).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && !cell) q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim()));
}
const toCsv = rows => rows.map(r => r.map(x => { const s = String(x ?? ''); return /[",;\t\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n') + '\n';
const table = text => { const [h, ...rows] = parseCsv(text); const k = (h || []).map(low); return rows.map((r, i) => Object.assign(Object.fromEntries(k.map((x, j) => [x, tidy(r[j])])), { '№': i + 2 })); };
const num = s => { const v = tidy(s).replace(',', '.'); return /^-?\d+(\.\d+)?$/.test(v) ? +v : NaN; };
const kindOf = s => { s = low(s); return /протирад|^пру/.test(s) ? 'p' : /сховищ/.test(s) ? 's' : /найпрост|підвал|модул/.test(s) || !s ? 'n' : null; };
// стан: g — готове, o — обмежено готове, x — не готове, ? — невідомо. Незрозуміле слово — помилка рядка, а не «готове»
const stateOf = s => { s = low(s); return !s || /^невідом|^\?|^-$/.test(s) ? '?' : /^(не ?готов|непридат|закрит|не працю)/.test(s) ? 'x' : /обмеж|частков/.test(s) ? 'o' : /^готов/.test(s) ? 'g' : null; };
// ed — правки власника з адмін-панелі (pravky.js): ключ рядка → { del } або укриття цілком; 'a…' — додане вручну
const keyOf = r => 'r' + require('crypto').createHash('sha1').update([r['вид'], r['назва'], r['адреса']].map(low).join('|')).digest('hex').slice(0, 10);
const tag = (o, key) => Object.defineProperty(o, 'key', { value: key });   // ключ — лише для панелі, на сторінку не йде
const mine = v => ({ k: v.k, n: v.n || '', a: v.a, la: v.la, lo: v.lo, s: v.s, ...(v.c > 0 ? { c: v.c } : {}), ...(v.m ? { m: v.m } : {}), ...(v.j ? { j: v.j } : {}) });
function read(text, ed = {}) {
  const list = [], bad = [], keys = {};
  for (const r of table(text)) {
    const k0 = keyOf(r), key = k0 + (keys[k0] = (keys[k0] || 0) + 1, keys[k0] > 1 ? '~' + keys[k0] : ''), e = ed[key];
    if (e) { if (!e.del) list.push(tag(mine(e), key)); continue; }
    const no = m => bad.push({ row: r['№'], a: r['адреса'] || r['назва'] || '', why: m });
    const la = num(r['широта']), lo = num(r['довгота']), k = kindOf(r['вид']), s = stateOf(r['стан']);
    if (!r['адреса']) { no('немає адреси'); continue; }
    if (!isFinite(la) || !isFinite(lo)) { no('немає точки'); continue; }
    if (la < BOX.s || la > BOX.n || lo < BOX.w || lo > BOX.e) { no('точка не в Нікопольському районі'); continue; }
    if (!k) { no('невідомий вид «' + r['вид'] + '»'); continue; }
    if (!s) { no('незрозумілий стан «' + r['стан'] + '»'); continue; }
    const o = { k, n: r['назва'] || '', a: r['адреса'], la: +la.toFixed(6), lo: +lo.toFixed(6), s };
    const c = Math.round(num(r['місткість'])); if (c > 0) o.c = c;
    if (r['примітка']) o.m = r['примітка'];
    if (/адрес/.test(low(r['точка']))) o.g = 1;   // точку поставлено за адресою, а не вручну на місці
    if (r['джерело']) o.j = r['джерело'];
    list.push(tag(o, key));
  }
  for (const [key, v] of Object.entries(ed)) if (key[0] === 'a' && v && !v.del) list.push(tag(mine(v), key));
  return { list, bad };
}
// те, що отримує сторінка: джерела окремим списком (у більшості рядків воно те саме), номер відповіді — щоб не слати незмінене вдруге
function create({ file, fs = require('fs'), log = () => { }, ed = {} }) {
  let r = { list: [], bad: [] }, err = '';
  try { r = read(fs.readFileSync(file, 'utf8'), ed); } catch (e) { err = e.code === 'ENOENT' ? 'немає файла ukryttia.csv' : e.message; }
  const src = [...new Set(r.list.map(x => x.j || ''))], ver = require('crypto').createHash('sha1').update(JSON.stringify(r.list)).digest('hex').slice(0, 8);
  const out = { ver, src, list: r.list.map(({ j, ...x }) => { const i = src.indexOf(j || ''); return i ? { ...x, j: i } : x; }) };
  if (r.bad.length || err) log('укриття:', err || r.bad.length + ' рядків не показано', r.bad.slice(0, 5).map(b => 'рядок ' + b.row + ' — ' + b.why).join('; '));
  return { view: v => v === ver ? { ver, same: 1 } : out, list: r.list, bad: r.bad, err,
    stat: () => err || `на карті ${r.list.length} (готові ${r.list.filter(x => x.s === 'g').length}, обмежено ${r.list.filter(x => x.s === 'o').length}, не готові ${r.list.filter(x => x.s === 'x').length}, стан невідомий ${r.list.filter(x => x.s === '?').length})` + (r.bad.length ? ` · не показано рядків: ${r.bad.length} — ${r.bad.slice(0, 20).map(b => b.row + ': ' + b.why).join('; ')}` : '') };
}
module.exports = { create, HEAD, BOX, read, table, parseCsv, toCsv, low, tidy, kindOf, stateOf };
