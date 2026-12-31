'use strict';
// Теплова карта в адмін-панелі: історія цілей каналу для будь-якого періоду. На живу карту, тривоги й сповіщення не впливає.
//
// Одна ціль — один остаточний допис основного каналу, рахує їх той самий код, що й лічильник перемир'я (peremyrya.js).
// Місце — лише з таблиці власника (mistsia.csv): рядок допису дорівнює назві з неї. Чого в таблиці немає, того на карті немає, але в числі є.
//   istoriia-teplo.json.gz — готова історія з 1 січня 2026 (складає tools/teplo-istoriia.js);
//   teplo-dali.json        — що було після неї: сервер дописує сам, копія у «Збережених» Telegram.
// Запис цілі: [номер допису, хвилина від початку відліку, тип, [місце, хвилин від старту, …]]; місце — номер рядка таблиці.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { read } = require('./perevirka'), { parseCsv } = require('./ukryttia'), PM = require('./peremyrya');
const MIN = 60000, HOUR = 3600e3, T0 = Date.UTC(2026, 0, 1), KIND = ['fpv', 'drone', 'arty', 'molniya', 'lancet', 'missile', 'kab'];
const LAT = { a: 'а', e: 'е', o: 'о', c: 'с', p: 'р', x: 'х', y: 'у', i: 'і' };
const key = s => String(s || '').toLowerCase().replace(/[a-z]/g, c => LAT[c] || c).replace(/[’ʼ`´']/g, '').replace(/[«»"“”]/g, '').replace(/№\s+/g, '№').replace(/ё/g, 'е').replace(/^(с|сел|смт|м)(\.\s*|\s+)/, '').replace(/\s+/g, ' ').replace(/[\s.]+$/, '').trim();
const bare = k => k.replace(/\s*\([^)]*\)/g, '').trim();
// як канал писав до червня 2026: громади без «С» чи «М». «Покровська ТГ» — та, що на березі (Покровське): саме її канал і далі називає щодня
const OLD = { 'марганецька тг': 'марганецька мтг', 'покровська тг': 'покровська стг', 'червоногригорівська тг': 'червоногр. стг', 'червоногригорівська стг': 'червоногр. стг' };
const km = (a, b) => Math.hypot((a.la - b.la) * 111.2, (a.lo - b.lo) * 75);

function table(csv) {
  const P = {}, by = new Map(), put = (k, r) => { if (!k) return; const a = by.get(k) || []; if (!a.includes(r)) a.push(r); by.set(k, a); };
  for (const c of parseCsv(csv)) { const r = { i: +c[0], n: c[2], g: c[4] || '', reg: c[3] === 'region', la: +c[5], lo: +c[6] }; if (!r.i || !isFinite(r.la) || !isFinite(r.lo) || /^транзит/i.test(r.n)) continue; P[r.i] = r; put(key(r.n), r); }
  for (const r of Object.values(P)) { const k = bare(key(r.n)); if (!by.has(k)) put(k, r); }
  for (const [a, b] of Object.entries(OLD)) if (!by.has(a) && by.has(b)) by.set(a, by.get(b));
  return { P, find: s => { const k = key(s); return by.get(k) || by.get(bare(k)) || null; } };
}
// місця цілі за текстом допису, від найранішого: [[номер місця, мс], …]; назва лише громади лишається, коли точнішого немає
function places(T, text, t, rowTime) {
  const rows = read(text).rows.filter(r => r.kind === 'place').map((r, n) => ({ x: r.x, t: rowTime(r.hm, t), n })).filter(r => isFinite(r.t));
  const newestFirst = rows.length > 1 && rows[0].t > rows[rows.length - 1].t; rows.sort((a, b) => a.t - b.t || (newestFirst ? b.n - a.n : a.n - b.n));
  const out = [], seen = new Set(); let reg = null, last = null, g = '', miss = [];
  for (const r of rows) { const c = T.find(r.x); if (!c) { miss.push(r.x); continue; }
    if (c[0].reg) { reg = [c[0].i, r.t]; g = c[0].g; continue; }
    const same = c.length > 1 && g ? c.filter(q => q.g === g) : c, L = same.length ? same : c, q = last && L.length > 1 ? L.reduce((a, b) => km(b, last) < km(a, last) ? b : a) : L[0];   // «АТБ» і «Насосна» в таблиці не одні: беремо з тієї самої громади, найближчу до попереднього місця
    last = q; if (!seen.has(q.i)) { seen.add(q.i); out.push([q.i, r.t]); } }
  return { at: out.length ? out : reg ? [reg] : [], miss };
}
const pack = (T, x, post, rowTime) => { const m = Math.round((x.t - T0) / MIN), a = []; for (const [i, t] of places(T, post.text, post.t, rowTime).at) a.push(i, Math.max(0, Math.round((t - T0) / MIN) - m)); return [x.id, m, Math.max(0, KIND.indexOf(x.kind)), a]; };
// posts — як у peremyrya.js: [[номер, { t, text, gone }]]
const collect = (T, posts, { from, to, now, rowTime }) => { const M = new Map(posts); return PM.count(posts, { from, to, now, rowTime }).list.map(x => pack(T, x, M.get(x.id), rowTime)); };
// оновити хвіст: у вікні [win, …] нове замінює старе, але запис, чийого допису в журналі вже немає, лишається
function merge(old, fresh, win, has) { const w = Math.round((win - T0) / MIN), M = new Map(); for (const x of old) if (x[1] < w || !has(x[0])) M.set(x[0], x); for (const x of fresh) M.set(x[0], x); return [...M.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0]); }

// posts() — журнал дописів каналу за останні 72 год або null, поки не прочитано; truce() — { from, to, on, n — назва, bulo — минулі перемир'я }; off() — [[номер допису, коли позначено], …], які власник сказав не рахувати
function create({ dir, posts, rowTime, truce, off = () => [], save = () => { }, now = Date.now, log = () => { } }) {
  const T = table(fs.readFileSync(path.join(dir, 'mistsia.csv'), 'utf8')), gz = fs.readFileSync(path.join(dir, 'istoriia-teplo.json.gz')), v = crypto.createHash('sha1').update(gz).digest('hex').slice(0, 10);
  const parse = () => JSON.parse(zlib.gunzipSync(gz)), end = (h => h.to)(parse());   // саму історію в пам'яті не тримаємо: сторінка бере готовий стиснутий файл
  let TAIL = [], OFF = new Map(), ready = false, saved = 0, sig = '', memo = {};
  const mark = x => Math.round((x - T0) / MIN), tailSig = () => TAIL.length + '|' + JSON.stringify(TAIL.slice(-200)) + [...OFF.keys()].join();
  // «Не рахувати» в панелі діє 4 доби (стільки живе журнал правок); тут пам'ятаємо назавжди. Скасувати можна, поки позначка ще в панелі
  const offs = () => { const cur = new Map(off()), t = now(); for (const [id, at] of cur) OFF.set(id, at); for (const [id, at] of OFF) if (!cur.has(id) && t - at < 95 * HOUR) OFF.delete(id); return [...OFF.keys()]; };
  function tick() {   // раз на 10 хв: журнал за 70 год рахуємо заново, тож після перезапуску нічого не губиться
    const P = posts(); if (!P || !ready) return; offs(); const t = now(), win = Math.max(end, t - 70 * HOUR), ids = new Set(P.map(x => x[0]));
    TAIL = merge(TAIL.filter(x => x[1] >= mark(end)), collect(T, P, { from: win, to: t, now: t, rowTime }), win, id => ids.has(id));
    const s = tailSig(); if (s !== sig && t - saved > 12 * HOUR) { sig = s; saved = t; save(rec()); }   // у Telegram — двічі на добу: проміжок між ними перекриває журнал дописів
  }
  const rec = () => ({ v: 1, list: TAIL, off: [...OFF] });
  const load = o => { if (o && Array.isArray(o.list)) TAIL = merge(o.list.filter(x => Array.isArray(x) && x.length === 4 && x[1] >= mark(end)), TAIL, 0, () => false); if (o && Array.isArray(o.off)) for (const [id, at] of o.off) if (!OFF.has(id)) OFF.set(id, at); ready = true; };
  const pts = ids => Object.fromEntries(Object.values(T.P).filter(r => !ids || ids.has(r.i)).map(r => [r.i, r.reg ? [r.la, r.lo, 1] : [r.la, r.lo]]));
  // перемир'я, які сторінка показує окремими періодами: теперішнє перше, далі минулі
  const truces = q => [[q.n || 'Перемир’я', q.from, q.to], ...(Array.isArray(q.bulo) ? q.bulo : []).map(b => [b.nazva || 'Перемир’я', Date.parse(b.from), Date.parse(b.to)]).filter(b => b[1] < b[2] && !(b[1] === q.from && b[2] === q.to))];
  const admin = () => { try { tick(); } catch (e) { log('теплова карта:', e.message); } const q = truce(); return { T0, places: pts(), list: TAIL, off: offs(), now: now(), truce: [q.from, q.to], truces: truces(q), hist: v }; };
  function open() {   // лише перемир'я: те, чим власник вирішив поділитися
    const q = truce(); if (!q.on) return null; const no = new Set(offs()), k = [q.from, q.to, [...no].join(), tailSig()].join('|'); if (memo.k === k) return memo.d;
    const a = mark(q.from), b = mark(q.to), M = new Map(); for (const x of parse().list.concat(TAIL)) if (x[1] >= a && x[1] < b && !no.has(x[0])) M.set(x[0], x);
    const list = [...M.values()], used = new Set(list.flatMap(x => x[3].filter((_, i) => i % 2 === 0))); memo = { k, d: { T0, places: pts(used), list, off: [], now: now(), truce: [q.from, q.to], truces: truces(q).slice(0, 1), pub: 1 } }; return memo.d;
  }
  const page = (d, sri) => fs.readFileSync(path.join(dir, 'adminka', 'teplo.html'), 'utf8').replace('/*SRI*/', () => sri).replace('/*DATA*/', () => JSON.stringify(d).replace(/</g, '\\u003c'));
  return { tick, load, rec, admin, open, page, gz, v, table: T };
}
module.exports = { table, places, collect, merge, create, key, T0, KIND, MIN, HOUR };
