'use strict';
// Офіційні тривоги: сервер (alarms.js) і частина сторінки, що показує шар. Мережі немає — відповіді джерела підставні.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const A = require('../alarms'), REG = require('../alarm-regions.json'), GEO = require('../public/alarm-geo.json');
const MIN = 60000, KEY = 'secret-key-123';
const lv = (alertLevel, createdAt = '2026-12-22T12:00:00Z', reason = '') => ({ alertLevel, createdAt, reason });
const rec = (regionId, regionType, regionName, ...activeAlerts) => ({ regionId, regionType, regionName, lastUpdate: '2026-12-22T12:00:00Z', activeAlerts: activeAlerts.map(a => ({ regionId, regionType, lastUpdate: '2026-12-22T12:00:00Z', ...a })) });
const LUH = rec('16', 'State', 'Луганська область', { type: 'AIR', activeAlertLevels: [lv('Red', '2022-04-04T16:45:00Z')] });
const reply = (body, status = 200, headers = {}) => ({ ok: status < 300, status, headers: new Headers(headers), json: async () => body });
function mk(key = KEY, name = 'UKRAINEALARM_KEY') {
  const o = { t: Date.UTC(2026, 11, 22, 12, 0), next: null, logs: [], calls: [] };
  o.a = A.create({ env: { [name]: key }, regions: REG, now: () => o.t, log: (...x) => o.logs.push(x.join(' ')), fetch: async (u, i) => { o.calls.push([u, i]); if (o.next instanceof Error) throw o.next; return o.next; } });
  return o;
}
const paintOf = (...recs) => { const p = A.paint(A.parseUA(recs), A.regionsOf(REG)); return { ...p, by: Object.fromEntries(p.list.map(([id, a, g]) => [id, [a, g]])) }; };

test('без ключа — «немає даних», і джерело не питаємо', async () => {
  const s = mk(''); await s.a.tick(); const v = s.a.view('');
  assert.strictEqual(v.age, null); assert.strictEqual(v.why, 'nokey'); assert.deepStrictEqual(v.paint, []); assert.strictEqual(s.calls.length, 0);
});

test('джерело мовчить: спершу останні дані з їхнім віком, через 15 хв — «немає даних», а не «спокійно»', async () => {
  const s = mk(); assert.strictEqual(s.a.view('').age, null, 'до першої відповіді даних немає');
  s.next = reply([LUH]); await s.a.tick(); assert.strictEqual(s.a.view('').age, 0); assert.ok(s.a.view('').paint.length);
  s.next = new Error('ECONNRESET'); s.t += 5 * MIN; await s.a.tick();
  let v = s.a.view(''); assert.strictEqual(v.age, 5 * MIN); assert.strictEqual(v.why, 'err'); assert.ok(v.paint.length); assert.strictEqual(s.a.ok(), false);
  s.t += 11 * MIN; await s.a.tick(); v = s.a.view('');
  assert.strictEqual(v.age, null); assert.deepStrictEqual([v.paint, v.list], [[], []]);
  assert.strictEqual(s.a.view(v.ver).same, undefined, 'сторінці зі старою відповіддю теж кажемо, що даних немає');
  s.next = reply([LUH]); await s.a.tick(); assert.strictEqual(s.a.view('').age, 0); assert.strictEqual(s.a.view('').why, '');
});

test('порожня чи незрозуміла відповідь — це збій, а не відбій по всій країні', async () => {
  const s = mk(); s.next = reply([LUH]); await s.a.tick(); s.t += MIN;
  for (const b of [[], {}, null, [{ regionId: '9', activeAlerts: [] }]]) { s.next = reply(b); await s.a.tick(); assert.strictEqual(s.a.view('').age, MIN); assert.ok(s.a.view('').paint.length); }
});

test('обмеження й відмова джерела: чекаємо, скільки просять, ключ нікуди не потрапляє', async () => {
  const s = mk();
  s.next = reply('', 429, { 'retry-after': '120' }); assert.strictEqual(await s.a.tick(), 120000); assert.strictEqual(s.a.view('').why, 'limit');
  s.next = reply('', 429); assert.strictEqual(await s.a.tick(), 60000);
  s.next = reply('', 401); assert.ok(await s.a.tick() >= 5 * MIN); assert.strictEqual(s.a.view('').why, 'badkey');
  s.next = new Error('bad header ' + KEY); await s.a.tick();
  assert.ok(!JSON.stringify([s.logs, s.a.view(''), s.a.stat()]).includes(KEY));
  assert.strictEqual(s.calls[0][0], 'https://api.ukrainealarm.com/api/v3/alerts');
  assert.strictEqual(s.calls[0][1].headers.authorization, KEY); assert.strictEqual(s.calls[0][1].redirect, 'error');
});

test('незмінна відповідь не пересилається, а після перезапуску сервера номер інший', async () => {
  const s = mk(); s.next = reply([LUH]); await s.a.tick(); const v = s.a.view('').ver;
  s.t += MIN; await s.a.tick(); assert.strictEqual(s.a.view(v).same, 1);
  s.next = reply([LUH, rec('47', 'District', 'Нікопольський район', { type: 'AIR', activeAlertLevels: [lv('Yellow')] })]); await s.a.tick();
  assert.notStrictEqual(s.a.view(v).ver, v); assert.strictEqual(s.a.view(v).same, undefined);
  assert.ok(mk().a.view('').ver > 1e12);
});

test('рівні: жовтий, червоний, обидва разом; невідоме — вищий рівень, а не тиша', () => {
  const p = l => paintOf(rec('47', 'District', 'Нікопольський район', { type: 'AIR', activeAlertLevels: l })).by['47'];
  assert.deepStrictEqual(p([lv('Yellow')]), [1, 0]); assert.deepStrictEqual(p([lv('Yellow'), lv('Red')]), [2, 0]);
  assert.deepStrictEqual(p([]), [2, 0]); assert.deepStrictEqual(p(null), [2, 0]); assert.deepStrictEqual(p([lv('Purple')]), [2, 0]);
  const q = t => (paintOf(rec('47', 'District', 'Нікопольський район', { type: t })).by['47'] || [])[1];
  assert.strictEqual(q('ARTILLERY'), 1); assert.strictEqual(q('URBAN_FIGHTS'), 2); assert.strictEqual(q('CHEMICAL'), 4); assert.strictEqual(q('NUCLEAR'), 8); assert.strictEqual(q('ЩОСЬ_НОВЕ'), 16); assert.strictEqual(q('INFO'), undefined);
});

test('тривога району, вкладена в запис громади, належить району', () => {
  const al = A.parseUA([rec('1284', 'Community', 'Липецька територіальна громада', { type: 'AIR', activeAlertLevels: [lv('Red')] }, { type: 'AIR', regionId: '124', regionType: 'District', activeAlertLevels: [lv('Yellow')] })]);
  assert.strictEqual(al.get('1284').air, 2); assert.strictEqual(al.get('124').air, 1);
});

test('кожне місце фарбується один раз: район ділиться на громади лише там, де рівні різні', () => {
  const R = A.regionsOf(REG), air = l => ({ type: 'AIR', activeAlertLevels: [lv(l)] });
  let p = paintOf(rec('47', 'District', 'Нікопольський район', air('Yellow')), rec('351', 'Community', 'Нікополь', air('Yellow')));
  assert.deepStrictEqual(p.list, [['47', 1, 0]], 'громада з тим самим рівнем окремо не малюється'); assert.deepStrictEqual(p.unk, []);
  p = paintOf(rec('47', 'District', 'Нікопольський район', air('Yellow')), rec('351', 'Community', 'Нікополь', { type: 'ARTILLERY' }));
  assert.strictEqual(p.by['47'], undefined); assert.deepStrictEqual(p.by['351'], [1, 1]); assert.deepStrictEqual(p.by['349'], [1, 0]); assert.strictEqual(p.list.length, 8);
  p = paintOf(rec('9', 'State', 'Дніпропетровська область', air('Red')), rec('47', 'District', 'Нікопольський район', air('Yellow')));
  assert.strictEqual(p.list.length, 7, 'область — це її сім районів'); assert.ok(p.list.every(x => x[1] === 2));
  p = paintOf(rec('9999', 'State', 'Автономна Республіка Крим', air('Red'))); assert.strictEqual(p.list.length, 11); assert.ok(p.by['30'], 'Севастополь разом із Кримом');
  p = paintOf(rec('1293', 'State', 'м. Харків', air('Yellow')), rec('31', 'State', 'м. Київ', air('Red'))); assert.deepStrictEqual(p.by, { 31: [2, 0], 1293: [1, 0] });
  p = paintOf(rec('74', 'District', 'Вишгородський район', air('Yellow')), rec(R.kids['74'][0], 'Community', 'громада', air('Red'))); assert.ok(p.by.z74, 'зона відчуження не лишається «без тривоги»');
});

// ---------- alerts.in.ua ----------
const aiu = (location_uid, location_type, alert_type, alert_level, o = {}) => ({ id: 1, location_uid, location_type, location_title: 'назва ' + location_uid, alert_type, alert_level, started_at: '2026-12-22T11:45:00.000Z', finished_at: null, ...o });

test('alerts.in.ua: Крим, місто всередині громади, рівні, причини; завершені тривоги не показуємо', () => {
  const al = A.parseAIU({ alerts: [aiu('29', 'oblast', 'air_raid', 'red'), aiu('351', 'hromada', 'artillery_shelling', 'red', { threats: [{ threat_type: 'unspecified_missiles', level: 'red' }] }),
    aiu('5351', 'city', 'air_raid', 'yellow', { threats: [{ threat_type: 'drones' }, { threat_type: 'air_defense' }] }), aiu('31', 'city', 'air_raid', null), aiu('124', 'raion', 'щось нове', 'yellow'),
    aiu('47', 'raion', 'air_raid', 'red', { finished_at: '2026-12-22T11:50:00.000Z' })] }, Date.UTC(2026, 11, 22, 12));
  assert.deepStrictEqual([...al.keys()].sort(), ['124', '31', '351', '9999']);
  assert.deepStrictEqual([al.get('351').air, al.get('351').g], [1, 1]); assert.strictEqual(al.get('351').al.find(a => a.k === 'AIR').w, 'дрони', 'роботу ППО карта не показує'); assert.strictEqual(al.get('351').al.find(a => a.k === 'ARTILLERY').w, '');
  assert.strictEqual(al.get('31').air, 2, 'рівень не вказано — вищий'); assert.strictEqual(al.get('124').g, 16);
  for (const b of [[], {}, null]) assert.throws(() => A.parseAIU(b));
});

test('alerts.in.ua: раз на 30 с, токен у заголовку, «не змінилось» (304) — це свіжі дані', async () => {
  const s = mk(KEY, 'ALERTS_IN_UA_TOKEN'); s.next = reply({ alerts: [aiu('16', 'oblast', 'air_raid', 'red')] }, 200, { 'last-modified': 'Tue, 22 Dec 2026 11:45:00 GMT' });
  assert.strictEqual(await s.a.tick(), 30000); assert.strictEqual(s.calls[0][0], 'https://api.alerts.in.ua/v1/alerts/active.json'); assert.strictEqual(s.calls[0][1].headers.authorization, 'Bearer ' + KEY); assert.strictEqual(s.calls[0][1].headers['if-modified-since'], undefined);
  const v = s.a.view('').ver; s.t += 10 * MIN; s.next = reply(null, 304); assert.strictEqual(await s.a.tick(), 30000);
  assert.strictEqual(s.calls[1][1].headers['if-modified-since'], 'Tue, 22 Dec 2026 11:45:00 GMT'); assert.strictEqual(s.a.view(v).age, 0); assert.strictEqual(s.a.view(v).same, 1); assert.strictEqual(s.a.view('').src, 'alerts.in.ua');
  s.next = reply({ message: 'x' }, 403); assert.strictEqual(await s.a.tick(), 5 * MIN); assert.strictEqual(s.a.view('').why, 'denied');
});

test('джерело обирає змінна середовища; якщо задано обидві — alerts.in.ua', () => {
  const src = env => A.create({ env, regions: REG, fetch: null }).view('').src;
  assert.strictEqual(src({ ALERTS_IN_UA_TOKEN: 'a', UKRAINEALARM_KEY: 'b' }), 'alerts.in.ua'); assert.strictEqual(src({ ALERTS_IN_UA_TOKEN: ' ', UKRAINEALARM_KEY: 'b' }), 'ukrainealarm.com'); assert.strictEqual(src({}), '');
});

test('територія без меж не губиться: назва йде окремим рядком', async () => {
  const s = mk(); s.next = reply([LUH, rec('77777', 'Community', 'Нова громада', { type: 'AIR' }), rec('0', 'State', 'Тестовий регіон', { type: 'AIR' })]); await s.a.tick();
  assert.deepStrictEqual(s.a.view('').unk, ['Нова громада']);
});

test('межі: 24 області (без окремих меж — складаються з районів), 126 районів і 1469 громад, усі посилання справні', () => {
  const R = A.regionsOf(REG); let dis = 0, com = 0;
  for (const id in REG.n) { const d = REG.p[id] ? (REG.p[REG.p[id]] ? 2 : 1) : 0; if (d === 1 && id !== '30') dis++; if (d === 2) com++; assert.ok(R.has.has(id) || R.kids[id], 'нема чим намалювати ' + REG.n[id]); }
  assert.strictEqual(dis, 126); assert.strictEqual(com, 1469);
  for (const id in GEO.g) for (const p of GEO.g[id]) for (const r of p) { assert.ok(r.length); for (const i of r) assert.ok(GEO.arcs[i < 0 ? ~i : i]); }
  assert.deepStrictEqual(Object.keys(GEO.g).sort(), [...REG.has].sort()); assert.deepStrictEqual(GEO.p, REG.p);
  assert.ok(fs.statSync(path.join(__dirname, '..', 'public', 'alarm-geo.json')).size < 700e3);
  assert.strictEqual(require('crypto').createHash('sha1').update(fs.readFileSync(path.join(__dirname, '..', 'public', 'alarm-geo.json'))).digest('hex').slice(0, 10), REG.geo, 'версія меж в адресі має змінюватись разом із файлом');
});

// ---------- сторінка: беремо справжній код шару з index.html ----------
function page(P = { alarm: true, places: [] }) {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
  const a = html.indexOf('const ALC={'), b = html.indexOf('// --- підсумок ночі / доби ---'); assert.ok(a > 0 && b > a);
  const els = {}, el = id => els[id] = els[id] || { style: { setProperty() { } }, classList: { add() { }, remove() { } }, className: '', textContent: '', innerHTML: '' };
  const layers = new Map(), sources = new Map(), c = { t: Date.UTC(2026, 11, 22, 12, 0), res: null, els };
  const m = { getStyle: () => ({ layers: [...layers.values()] }), getSource: i => sources.get(i), addSource: (i, s) => sources.set(i, { data: s.data, setData(d) { this.data = d; } }), getLayer: i => layers.get(i), addLayer: l => layers.set(l.id, { ...l, layout: { ...l.layout } }),
    setLayoutProperty: (i, k, v) => { layers.get(i).layout[k] = v; }, getLayoutProperty: (i, k) => layers.get(i).layout[k], setPaintProperty: (i, k, v) => { layers.get(i).paint[k] = v; } };
  class D extends Date { static now() { return c.t; } }
  const ctx = { P, REPLAY: false, me: null, document: { hidden: false, addEventListener() { } }, window: {}, console, Date: D, Math, JSON, Object, Set, Promise, setInterval() { }, setTimeout, TZ: 'Europe/Kyiv',
    $: q => q === '#alrH' ? null : el(q), ML_: () => m, TO: () => undefined, esc: s => String(s), hm: t => new Date(t).toISOString().slice(11, 16), plural: (n, a, b2, d) => d, map: { on() { }, flyToBounds() { } }, L: { latLngBounds: x => x }, setSheet() { },
    fetch: async u => /alarm-geo/.test(u) ? { ok: true, json: async () => GEO } : c.res ? { ok: true, json: async () => c.res(u) } : Promise.reject(new Error('немає зв’язку')) };
  vm.createContext(ctx); vm.runInContext(html.slice(a, b) + ';globalThis.X={alrLoad,alrSt,alrAt,alrOf,alrHere,alrUI,alrSync,openAlarms,geo:()=>ALG}', ctx);
  return Object.assign(c, { ctx, X: ctx.X, layers, sources, pill: () => { ctx.X.alrUI(); return els['#alr'].className + ' | ' + (els['#alrT'] || {}).textContent; } });
}
const settle = () => new Promise(r => setTimeout(r, 30));

test('сторінка: точка → громада, район, область', async () => {
  const s = mk(), pg = page(); await settle(); s.next = reply([LUH]); await s.a.tick(); pg.res = () => s.a.view(''); await pg.X.alrLoad(); await settle();
  const at = (lat, lon) => [...pg.X.alrAt({ lat, lon })].map(i => REG.n[i]).join(' < ');
  assert.strictEqual(at(47.567, 34.396), 'Нікопольська міська громада < Нікопольський район < Дніпропетровська область');
  assert.match(at(47.648, 34.616), /^Марганецька/); assert.match(at(47.654, 34.111), /^Покровська міська громада/); assert.strictEqual(at(50.45, 30.52), 'м. Київ');
  assert.match(at(48.0, 37.8), /^Донецька міська громада/); assert.strictEqual(pg.X.alrAt({ lat: 52.2, lon: 21 }), null, 'Варшава');
});

test('сторінка: колір і підпис для Нікополя, застарілі дані, зникле джерело', async () => {
  const s = mk(), pg = page(); await settle(); pg.res = u => s.a.view(new URL('http://x/' + u).searchParams.get('v'));
  assert.match(pg.pill(), /завантажую/);
  s.next = reply([LUH, rec('47', 'District', 'Нікопольський район', { type: 'AIR', activeAlertLevels: [lv('Yellow')] }), rec('351', 'Community', 'Нікополь', { type: 'ARTILLERY', activeAlertLevels: [lv('Red', '2026-12-22T11:30:00Z')] })]);
  await s.a.tick(); await pg.X.alrLoad(); await settle();
  assert.strictEqual(pg.pill(), 'show | Нікополь: повітряна тривога, жовтий рівень з 12:00; загроза артобстрілу з 11:30');
  assert.strictEqual(pg.sources.get('alrS').data.features.length, 8 + 8, '8 районів Луганщини й 8 громад Нікопольського району'); assert.strictEqual(pg.layers.get('alrF').layout.visibility, 'visible');
  for (const f of pg.sources.get('alrS').data.features) for (const p of f.geometry.coordinates) for (const r of p) assert.deepStrictEqual(r[0], r[r.length - 1], 'контур замкнений');
  pg.res = null; pg.t += 4 * MIN; await pg.X.alrLoad(); assert.match(pg.pill(), /warn .*застаріло, дані на 12:00/); assert.strictEqual(pg.layers.get('alrF').paint['fill-opacity'], .12);
  pg.t += 12 * MIN; await pg.X.alrLoad(); assert.match(pg.pill(), /warn .*даних немає.*не означає, що тривоги немає/); assert.strictEqual(pg.layers.get('alrF').layout.visibility, 'none');
  assert.match(pg.X.alrHere({ lat: 47.567, lon: 34.396 }), /даних немає/);
});

test('сторінка: ключа ще немає — «не підключено», а не «тривоги немає»; вимкнений шар нічого не питає', async () => {
  const s = mk(''), pg = page(); await settle(); pg.res = () => s.a.view(''); await pg.X.alrLoad(); await settle();
  assert.match(pg.pill(), /warn .*ще не підключено.*не означає/); assert.doesNotMatch(pg.X.alrHere({ lat: 47.567, lon: 34.396 }), /тривоги тут немає/);
  pg.X.openAlarms(); assert.match(pg.els['#helpB'].innerHTML, /ще не підключено/);
  const off = page({ alarm: false, places: [] }); let n = 0; off.res = () => { n++; return {}; }; await off.X.alrLoad(); assert.strictEqual(n, 0); assert.strictEqual(off.pill().split(' |')[0], '');
});
