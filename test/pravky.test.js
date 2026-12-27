'use strict';
// Редагування карти власником: його правка й нові дописи каналу не заважають одне одному, нічого не губиться після перезапуску,
// а без другого замка нічого не змінити. Сервер — справжній (server.js у пісочниці), годинник — свій.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { load } = require('./harness'), PRM = require('../pravky'), ROOT = path.join(__dirname, '..'), MIN = 60000;
const clock = { t: Date.UTC(2026, 11, 24, 14, 0) };
class D extends Date { constructor(...x) { if (x.length) super(...x); else super(clock.t); } static now() { return clock.t; } }
const EXP = ['PR', 'PRAPI', 'posts', 'ingest', 'refreshEvents', 'CHANNELS', 'HIST', 'HANDLE', 'SUBS', 'prGo', 'prConf', 'peremAdj', 'loc', 'PRFILE', 'CACHE_GET', 'CACHE_MERGE', 'MAX_ACTIVE', 'SETS', 'threatChains', 'prNotViol', 'histTouch'];
const make = () => { clock.t = Date.UTC(2026, 11, 24, 14, 0); const T = load(undefined, { Date: D, exports: EXP }); T.PR.load(null);
  T.hm = m => new Date(clock.t - m * MIN).toLocaleTimeString('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' });
  // рядки каналу з готовим часом: [['16:00', 'Острів'], …], найновіший перший; допис id
  T.post = (id, rows, head = '🔴 Загроза FPV') => { T.ingest('ShoKudaNik', id, clock.t, head + '\n' + rows.map((r, i) => (i ? '◻️ ' : '🔺 ') + r.join(' ')).join('\n'), 'web'); T.refreshEvents(); };
  T.del = id => { T.posts.delete('ShoKudaNik/' + id); const h = T.HIST['ShoKudaNik/' + id]; if (h) h.del = clock.t; T.histTouch(); T.refreshEvents(); };
  T.go = m => { clock.t += m * MIN; T.refreshEvents(); };
  T.get = async url => { const out = { code: 200, body: '' }; await new Promise(ok => { const res = { headersSent: false, writeHead(c) { out.code = c; return res; }, setHeader() { }, write() { }, end(b) { out.body = String(b ?? ''); ok(); } }; T.HANDLE({ url, method: 'GET', headers: {}, on() { }, socket: {} }, res); }); return out; };
  T.ev = async () => JSON.parse((await T.get('/api/events')).body); T.json = async u => JSON.parse((await T.get(u)).body);
  T.act = async (a, b = {}, open = true) => { const r = await T.PRAPI.act(a, b, open); return { c: r.c, ...r.o }; }; T.ok = async (a, b) => { const r = await T.act(a, b); assert.ok(r.ok, a + ': ' + r.err); return r; };
  return T; };
const lab = e => e.pts.map(p => p.label.split(',')[0]);
const say = [['15:55', 'Острів']], say2 = [['15:58', 'НЗФ'], ...say], say3 = [['16:02', 'Лапінка'], ...say2];

test('без правок карта та сама: сторінці нічого не додано, у цілях жодної позначки', async () => {
  const T = make(); T.post(1, say2); const e = await T.ev(); assert.strictEqual(e.length, 1); assert.ok(!('adm' in e[0]) && !('kursA' in e[0]));
  assert.strictEqual((await T.json('/api/pravky')).ver, ''); assert.ok(!(await T.json('/api/status?h')).pravky); assert.ok(fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8').includes('<!--pravky-->'));
});
test('виправлений маршрут лишається, а нове місце каналу додається в кінець', async () => {
  const T = make(); T.post(1, say2); let e = (await T.ev())[0]; const L = await T.act('cili'), t = L.list[0];
  const pts = t.pts.map(p => ({ ...p })); pts[0] = { ...pts[0], lat: 47.61, lon: 34.31, label: 'моє місце' };
  await T.ok('cil.zmina', { id: e.id, pts, kn: t.kn, up: t.up }); e = (await T.ev())[0]; assert.deepStrictEqual(lab(e), ['моє місце', lab({ pts: t.pts })[1]]); assert.strictEqual(e.adm, 1);
  T.go(3); T.post(2, say3); T.del(1); e = (await T.ev()); assert.strictEqual(e.length, 1, 'новий допис про ту саму ціль — та сама правка'); assert.strictEqual(e[0].pts[0].label, 'моє місце'); assert.strictEqual(e[0].pts.length, 3); assert.match(e[0].pts[2].label, /Лапінка/);
  assert.ok((await T.act('cili')).list[0].fresh, 'панель каже про нове місце'); const r = await T.json('/api/replay?h=2'); assert.strictEqual(r.length, 1); assert.strictEqual(r[0].pts[0].label, 'моє місце', 'у перегляді — теж виправлений');
});
test('місце, яке канал назвав, поки власник редагував, не губиться', async () => {
  const T = make(); T.post(1, say2); const t = (await T.act('cili')).list[0]; T.go(3); T.post(2, say3); T.del(1);
  const now = (await T.act('cili')).list[0]; await T.ok('cil.zmina', { id: now.id, pts: [{ ...t.pts[0], label: 'моє' }], kn: t.kn, up: t.up }); assert.deepStrictEqual(lab((await T.ev())[0]), ['моє', 'Лапінка']);
});
test('завершено вручну: лишається завершеною, поки канал не назве нового місця', async () => {
  const T = make(); T.post(1, say2); const id = (await T.ev())[0].id; await T.ok('cil.zmina', { id, status: 'ended', endK: 'down' }); let e = (await T.ev())[0]; assert.strictEqual(e.status, 'ended'); assert.strictEqual(e.endK, 'lost', 'людям — як сигнал зник'); assert.strictEqual((await T.act('cili')).list[0].endK, 'down', 'власник у панелі бачить справжнє');
  T.go(1); T.post(2, say2); T.del(1); assert.strictEqual((await T.ev())[0].status, 'ended', 'той самий текст іншим дописом'); T.go(3); T.post(3, say3); T.del(2); assert.strictEqual((await T.ev())[0].status, 'active', 'ціль летить далі');
});
test('активна вручну: тримається заданий час, а новіше слово каналу про кінець сильніше', async () => {
  const T = make(); T.post(1, say2); let id = (await T.ev())[0].id; await T.ok('cil.zmina', { id, minutes: 60 }); T.go(45); assert.strictEqual((await T.ev())[0].status, 'active', 'звичайна FPV уже зникла б');
  T.post(2, [['16:45', 'Сигнал зник'], ...say2], '🟢 Загроза FPV'); T.del(1); assert.strictEqual((await T.ev())[0].status, 'ended');
  const U = make(); U.post(1, [['15:59', 'Сигнал зник'], ...say2], '🟢 Загроза FPV'); id = (await U.ev())[0].id; await U.ok('cil.zmina', { id, status: 'active' }); assert.strictEqual((await U.ev())[0].status, 'active', 'канал помилився — власник повернув'); U.go(60); assert.strictEqual((await U.ev())[0].status, 'ended', 'але вічно не висить');
});
test('прибрана ціль не вертається з новими дописами каналу; панель показує, що канал її ще веде', async () => {
  const T = make(); T.post(1, say2); const id = (await T.ev())[0].id; await T.ok('cil.prybraty', { id }); assert.strictEqual((await T.ev()).length, 0); T.go(3); T.post(2, say3); T.del(1); assert.strictEqual((await T.ev()).length, 0);
  const g = (await T.act('cili')).gone; assert.strictEqual(g.length, 1); assert.ok(g[0].live && g[0].more); assert.strictEqual((await T.json('/api/replay?h=2')).length, 0); assert.strictEqual((await T.json('/api/threats?h=2')).list.length, 0); assert.ok(T.prNotViol('ShoKudaNik/2'), 'і порушенням перемир’я не рахується');
  await T.ok('cil.yakkanal', { id: g[0].pid }); assert.strictEqual((await T.ev()).length, 1); assert.strictEqual((await T.json('/api/replay?h=2')).length, 1);
});
test('курс власника діє для будь-якого типу, доки канал не назве нового місця', async () => {
  const T = make(); T.post(1, say2); const id = (await T.ev())[0].id; await T.ok('cil.zmina', { id, type: 'lancet', kurs: { path: [[47.65, 34.2]], to: 'Тест' } }); let e = (await T.ev())[0]; assert.strictEqual(e.course.src, 'admin'); assert.strictEqual(e.course.path.length, 2); assert.strictEqual(e.course.toward, 'Тест');
  await T.ok('cil.zmina', { id: e.id, kurs: { mode: 'none' } }); assert.ok(!(await T.ev())[0].course); T.go(3); T.post(2, say3); T.del(1); e = (await T.ev())[0]; assert.strictEqual(e.type, 'lancet', 'тип лишається'); assert.notStrictEqual((e.course || {}).src, 'admin');
});
test('додана ціль: на карті, у перегляді й підсумку; зникає сама; мережі на ній не вчаться', async () => {
  const T = make(); const r = await T.ok('cil.nova', { type: 'fpv', pts: [{ lat: 47.6, lon: 34.3, t: clock.t - 3 * MIN, label: 'А' }, { lat: 47.58, lon: 34.36, t: clock.t, label: 'Б' }] }); let e = await T.ev(); assert.strictEqual(e.length, 1); assert.strictEqual(e[0].id, r.id); assert.strictEqual(e[0].adm, 2); assert.ok(e[0].exp > clock.t);
  T.EVLOG && assert.ok(Object.values(T.EVLOG).every(x => x.adm)); const n = Object.keys(T.CSMP).length; T.courseCollect(); assert.strictEqual(Object.keys(T.CSMP).length, n); assert.strictEqual((await T.json('/api/threats?h=1')).list.length, 1);
  T.go(T.MAX_ACTIVE.fpv + 1); assert.strictEqual((await T.ev())[0].status, 'ended'); T.go(130); assert.strictEqual((await T.ev()).length, 0); assert.strictEqual((await T.json('/api/replay?h=24')).length, 1); await T.ok('cil.skhovaty', { id: r.id }); assert.strictEqual((await T.json('/api/replay?h=24')).length, 0);
});
test('ціль словами, як у каналі', async () => {
  const T = make(), r = await T.ok('chytaty', { text: 'FPV НЗФ' }); assert.strictEqual(r.tracks.length, 1); assert.match(r.tracks[0].pts[0].label, /НЗФ/); await T.ok('cil.tekst', { text: 'Загроза FPV\n15:58 НЗФ\n15:55 Острів' }); assert.deepStrictEqual(lab((await T.ev())[0]), ['Острів', 'НЗФ']);
  assert.strictEqual((await T.act('cil.tekst', { text: 'привіт' })).c, 400); assert.ok(!Object.keys((await T.json('/api/history?h=2'))).length, 'у дописи каналів не потрапляє');
});
test('скасувати: кожна зміна вертається, і скасування теж можна скасувати', async () => {
  const T = make(); T.post(1, say2); const id = (await T.ev())[0].id, a = await T.ok('cil.zmina', { id, count: 5 }), b = await T.ok('cil.prybraty', { id }); assert.strictEqual((await T.ev()).length, 0); const c = await T.ok('skasuvaty', { i: b.i }); assert.strictEqual((await T.ev())[0].count, 5); await T.ok('skasuvaty', { i: a.i }); assert.ok(!(await T.ev())[0].adm);
  assert.strictEqual((await T.act('skasuvaty', { i: a.i })).c, 400, 'двічі — ні'); await T.ok('skasuvaty', { i: c.i }); await T.ok('skynuty', { all: 1 }); assert.strictEqual((await T.ev())[0].count, 1);
});
test('допис: не читати, виправити рядок, фраза, назва, що не є місцем', async () => {
  const T = make(); T.post(1, say2); await T.ok('dop.ne', { post: 'ShoKudaNik/1' }); assert.strictEqual((await T.ev()).length, 0); assert.strictEqual(T.HIST['ShoKudaNik/1'].text, ''); T.post(1, say2); assert.strictEqual((await T.ev()).length, 0, 'сервер перечитав канал'); await T.ok('dop.ne', { post: 'ShoKudaNik/1' }); assert.strictEqual((await T.ev()).length, 1); assert.ok(!('orig' in T.HIST['ShoKudaNik/1']));
  await T.ok('dop.ryadok', { post: 'ShoKudaNik/1', from: '🔺 15:58 НЗФ', to: 'Лапінка' }); assert.deepStrictEqual(lab((await T.ev())[0]), ['Острів', 'Лапінка'], 'час рядка лишився'); T.go(3); T.post(2, [['16:02', 'Насосна'], ...say2]); T.del(1); assert.strictEqual(lab((await T.ev())[0])[1], 'Лапінка', 'і в наступному дописі каналу');
  await T.ok('dop.ryadok', { from: '15:58 НЗФ', off: 1 }); assert.strictEqual(lab((await T.ev())[0])[1], 'НЗФ'); await T.ok('mis.nemistse', { n: 'НЗФ' }); assert.ok(!lab((await T.ev())[0]).includes('НЗФ')); await T.ok('mis.nemistse', { n: 'НЗФ' }); assert.ok(lab((await T.ev())[0]).includes('НЗФ'));
  assert.strictEqual((await T.act('ign.dodaty', { p: 'fpv' })).c, 400, 'коротка фраза сховала б усе'); T.post(9, [['16:01', 'Острів']], '🔴 Загроза FPV навчальна тривога'); assert.strictEqual((await T.ev()).length, 2); await T.ok('ign.dodaty', { p: 'навчальна тривога' }); assert.strictEqual((await T.ev()).length, 1);
});
test('місце: власна точка сильніша за таблицю й за точки з /points; прибрати й повернути', async () => {
  const T = make(); T.post(1, [['15:58', 'НЗФ']]); const was = (await T.ev())[0].pts[0], row = (await T.act('mistsia', { q: 'НЗФ' })).list.find(x => x.s === 'НЗФ'); assert.ok(row.key); await T.ok('mis.zberehty', { key: row.key, s: 'НЗФ', l: 'Завод', lat: 47.65, lon: 34.5 });
  let p = (await T.ev())[0].pts.pop(); assert.deepStrictEqual([p.lat, p.lon, p.label], [47.65, 34.5, 'Завод']); await T.ok('mis.yakbulo', { key: row.key }); p = (await T.ev())[0].pts.pop(); assert.strictEqual(p.label, was.label); assert.strictEqual(p.lat, was.lat);
  await T.ok('mis.insha', { s: 'Нзфф-2', l: p.label, lat: p.lat, lon: p.lon }); T.post(1, [['15:58', 'Нзфф-2']]); assert.strictEqual((await T.ev())[0].pts.pop().label, p.label); assert.strictEqual((await T.act('mis.zberehty', { s: 'Х Х', lat: 34.5, lon: 47.6 })).c, 400, 'переплутані широта й довгота');
});
test('укриття: додати, змінити, прибрати, повернути; на сторінку йде без службових ключів', async () => {
  const T = make(), L = (await T.act('ukr')).list, n = L.length, x = L[0]; assert.ok(n > 300); await T.ok('ukr.zberehty', { ...x, a: 'вул. Нова, 1' }); let P = await T.json('/api/ukryttia'); assert.strictEqual(P.list.length, n); assert.ok(P.list.some(u => u.a === 'вул. Нова, 1')); assert.ok(P.list.every(u => !('key' in u) && !('ed' in u)));
  await T.ok('ukr.prybraty', { key: x.key }); assert.strictEqual((await T.json('/api/ukryttia')).list.length, n - 1); await T.ok('ukr.yakbulo', { key: x.key }); assert.ok((await T.json('/api/ukryttia')).list.some(u => u.a === x.a)); await T.ok('ukr.zberehty', { k: 's', s: 'g', a: 'вул. Друга, 2', la: 47.57, lo: 34.39 }); assert.strictEqual((await T.json('/api/ukryttia')).list.length, n + 1); assert.strictEqual((await T.act('ukr.zberehty', { k: 's', s: 'g', a: 'Київ', la: 50.4, lo: 30.5 })).c, 400);
});
test('лінія фронту: край заливки йде за лінією, старти FPV рахуються від нової, «як була» повертає', async () => {
  const T = make(), was = JSON.stringify((await T.json('/api/front'))), l = (await T.act('front', { box: [47.4, 34.2, 47.6, 34.6] })).list.find(x => x.id === 'l204'), F0 = JSON.parse(was), k = 1, pts = l.pts.map(p => p.slice()); assert.ok(k > 0); const old = pts[k]; pts[k] = [old[0] - 0.01, old[1] + 0.01];
  await T.ok('front.zberehty', { id: l.id, pts }); const F = await T.json('/api/front'); assert.ok(F.occ.some(o => o[0] === pts[k][0] && o[1] === pts[k][1])); assert.ok(!F.occ.some(o => o[0] === old[0] && o[1] === old[1])); const z = (await T.act('zalyvka')).pts; z[5] = [46.6, 31.4]; await T.ok('front.zberehty', { id: 'occ', pts: z }); const G = await T.json('/api/front'); assert.deepStrictEqual(G.occ[5], [46.6, 31.4]); assert.strictEqual(G.occ.length, F0.occ.length, 'лінію вдруге не посунуто'); assert.ok(G.occ.some(o => o[0] === pts[k][0] && o[1] === pts[k][1])); await T.ok('front.yakbulo'); assert.strictEqual(JSON.stringify(await T.json('/api/front')), was);
});
test('заливка фронту: додані й прибрані вершини, зворотний напрям, чужа лінія', () => {
  const occ = [[9, 9], [1, 1], [2, 2], [3, 3], [8, 8]], a = [[1, 1], [2, 2], [3, 3]]; assert.deepStrictEqual(PRM.occMove(occ, a, [[1, 1], [2, 5], [2, 6], [3, 3]]), [[9, 9], [1, 1], [2, 5], [2, 6], [3, 3], [8, 8]]);
  assert.deepStrictEqual(PRM.occMove(occ, [[3, 3], [2, 2], [1, 1]], [[3, 3], [1, 1]]), [[9, 9], [1, 1], [3, 3], [8, 8]]); assert.deepStrictEqual(PRM.occMove(occ, a, [[1, 1], [2, 2], [4, 4]]), [[9, 9], [1, 1], [2, 2], [4, 4], [8, 8]]); assert.strictEqual(PRM.occMove(occ, [[5, 5], [6, 6]], [[5, 5], [7, 7]]), occ);
  assert.deepStrictEqual(PRM.occMove([[9, 9], [1, 1], [3, 3], [8, 8]], a, [[1, 1], [2, 5], [3, 3]]), [[9, 9], [1, 1], [2, 5], [3, 3], [8, 8]], 'у заливці менше вершин, ніж у лінії');
  assert.deepStrictEqual(PRM.occMove(occ, [[0, 0], [1, 1], [2, 2]], [[0, 0], [1, 7], [2, 2]]), [[9, 9], [1, 7], [2, 2], [3, 3], [8, 8]], 'кінець лінії з сусідньою не збігається');
});
test('вигляд: назва, тип, напис, оголошення, позначки — в /api/pravky; час дії минає сам', async () => {
  const T = make(); await T.ok('vyh', { k: 'title', v: 'Моя карта' }); await T.ok('vyh', { k: 'type.fpv', v: { n: 'Дрон', c: '#ff0000' } }); await T.ok('napys', { from: '12 онлайн', to: '# дивляться' }); await T.ok('vyh', { k: 'ogol', v: { t: 'Увага', d: 'текст', min: 10 } }); await T.ok('obj.zberehty', { k: 'zone', n: 'Зона', pts: [[47.5, 34.3], [47.6, 34.3], [47.6, 34.4]], c: '#112233' });
  let P = await T.json('/api/pravky'); assert.strictEqual(P.title, 'Моя карта'); assert.deepStrictEqual(P.types.fpv, { n: 'Дрон', c: '#ff0000' }); assert.deepStrictEqual(Object.values(P.tx), [{ from: '# онлайн', to: '# дивляться' }]); assert.strictEqual(P.ogol.t, 'Увага'); assert.strictEqual(P.obj.length, 1); assert.strictEqual((await T.json('/api/config')).title, 'Моя карта'); assert.match((await T.get('/manifest.webmanifest')).body, /Моя карта/);
  assert.strictEqual(T.PR.view(clock.t + 11 * MIN).ogol, null); assert.notStrictEqual(T.PR.view(clock.t + 11 * MIN).ver, P.ver, 'інша версія — сторінки перечитають'); assert.strictEqual((await T.act('obj.zberehty', { k: 'zone', pts: [[47.5, 34.3]] })).c, 400); assert.strictEqual((await T.act('vyh', { k: 'type.fpv', v: { c: 'red;}' } })).c, 400);
});
test('спокійніший рівень вручну знімається сам, щойно з’являється нова ціль', async () => {
  const T = make(); T.post(1, say2); await T.ok('vyh', { k: 'riven', v: { lv: 1, t: 'СПОКІЙНО' } }); T.go(1); assert.strictEqual((await T.json('/api/pravky')).riven.t, 'СПОКІЙНО', 'та, що вже була, не заважає'); T.post(7, [['16:01', 'Лапінка']]); assert.strictEqual((await T.json('/api/pravky')).riven, null);
  await T.ok('vyh', { k: 'riven', v: { lv: 1, t: 'СПОКІЙНО', auto: false } }); T.go(1); T.post(8, [['16:02', 'Насосна']]); assert.ok((await T.json('/api/pravky')).riven, 'власник вимкнув — тримається'); assert.ok(!('known' in (await T.json('/api/pravky')).riven));
});
test('налаштування: межі, канали, тривалість цілі; «як у файлі» — не правка', async () => {
  const T = make(), n0 = T.CHANNELS.length; assert.strictEqual((await T.act('set', { v: { 'a.fpv': 9999 } })).c, 400); await T.ok('set', { v: { 'a.fpv': 45 } }); assert.strictEqual(T.MAX_ACTIVE.fpv, 45); await T.ok('set', { v: { 'a.fpv': 20 } }); assert.strictEqual(T.MAX_ACTIVE.fpv, 20); assert.ok(!T.PR.s.set['a.fpv']);
  await T.ok('set', { v: { channels: 'https://t.me/ShoKudaNik\n@novyi_kanal' } }); assert.deepStrictEqual([...T.CHANNELS], ['ShoKudaNik', 'novyi_kanal']); assert.strictEqual((await T.act('set', { v: { channels: '' } })).c, 400, 'без жодного каналу карта порожня'); assert.strictEqual((await T.act('set', { v: { channels: 'канал!' } })).c, 400); await T.ok('skynuty', { sec: ['set'] }); assert.strictEqual(T.CHANNELS.length, n0);
  assert.strictEqual((await T.act('slovnyk', { k: 'aliases', json: '{зламано' })).c, 400); assert.strictEqual((await T.act('slovnyk', { k: 'aliases', json: '[1]' })).c, 400); assert.strictEqual((await T.act('slovnyk', { k: 'front', json: '{}' })).c, 400); const al = { ...T.loc.aliases, 'тестова назва': 'НЗФ' }; await T.ok('slovnyk', { k: 'aliases', json: JSON.stringify(al) }); assert.strictEqual(T.loc.aliases['тестова назва'], 'НЗФ'); await T.ok('slovnyk', { k: 'aliases', json: null }); assert.ok(!T.loc.aliases['тестова назва']);
});
test('сповіщення про ручну зміну чекає 10 секунд, а «без сповіщень» — ніколи', async () => {
  const T = make(); await T.ok('cil.nova', { type: 'fpv', pts: [{ lat: 47.6, lon: 34.3 }] }); const M = () => T.PR.last.map(x => T.PR.mayPush(x.e)); assert.deepStrictEqual(M(), [false]); clock.t += 11000; T.refreshEvents(); assert.deepStrictEqual(M(), [true]);
  await T.ok('cil.nova', { type: 'fpv', pts: [{ lat: 47.5, lon: 34.3 }], quiet: true }); clock.t += 11000; T.refreshEvents(); assert.deepStrictEqual(M().sort(), [false, true]);
});
test('збереження: запис переживає перезапуск; зроблене до того, як він прочитався, лягає поверх', () => {
  const mk = () => PRM.create({ now: () => clock.t, norm: s => s.toLowerCase() }), a = mk(); a.load(null); a.commit([['ui', 'title', 'А']], 'а'); a.commit([['off', 'x', { n: 'x' }]], 'б'); const rec = JSON.parse(JSON.stringify(a.record()));
  const b = mk(); b.load(rec); assert.strictEqual(b.s.ui.title, 'А'); assert.strictEqual(b.log().length, 2); b.undo(b.log()[1].i); assert.ok(!b.s.ui.title);
  const c = mk(); assert.strictEqual(c.record(), undefined, 'поки не прочитано — нічого не записуємо'); c.commit([['ui', 'title', 'В']], 'в'); c.load(rec); assert.strictEqual(c.s.ui.title, 'В'); assert.ok(c.s.off.x); assert.strictEqual(c.log().length, 3); assert.strictEqual(new Set(c.log().map(e => e.i)).size, 3); assert.doesNotThrow(() => c.load({ v: 1, s: { cili: 5, ui: null }, log: 'x' }));
});
test('погані дані не проходять, чужі ключі не псують запис', async () => {
  const T = make(); for (const b of [{ type: 'fpv', pts: [{ lat: 'x', lon: 34 }] }, { type: 'нема', pts: [] }, { type: 'fpv', pts: [{ lat: 34.4, lon: 47.5 }] }, { type: 'fpv', pts: [{ lat: 47.5, lon: 34.4, t: clock.t + 60 * MIN }] }, { type: 'fpv', count: 1e9, pts: [] }]) assert.strictEqual((await T.act('cil.nova', b)).c, 400, JSON.stringify(b));
  for (const k of ['__proto__', 'constructor']) { const r = await T.act('mis.nemistse', { n: k }); assert.notStrictEqual(r.c, 500); } assert.strictEqual({}.n, undefined); assert.strictEqual((await T.act('toString')).c, 404); assert.strictEqual((await T.act('__proto__')).c, 404); assert.strictEqual((await T.act('cil.zmina', { id: 'ShoKudaNik/77#0', type: 'fpv' })).c, 400);
  const r = await T.ok('cil.nova', { type: 'fpv', pts: [{ lat: 47.6, lon: 34.3, label: '<img src=x onerror=1>\u202e' }], note: 'a\u0000b' }); void r; const e = (await T.ev())[0]; assert.ok(!/[\u0000\u202e]/.test(e.pts[0].label + e.note));
});
test('перевіряльник і лічильник порушень не сперечаються з власником', async () => {
  const T = make(); T.post(1, say2); const id = (await T.ev())[0].id; await T.ok('perem.ne', { id: 'ShoKudaNik/1', n: 'тест' }); assert.ok(T.prNotViol('ShoKudaNik/1')); T.go(3); T.post(2, say3); T.del(1); assert.ok(T.prNotViol('ShoKudaNik/2'), 'нитка каналу та сама — порушення те саме'); await T.ok('set', { v: { 'perem.adj': 3 } }); assert.strictEqual(T.peremAdj({ n: 5 }).n, 8); void id;
});

// ---------- Другий замок ----------
const makeAdmin = require('../adminka'), { EventEmitter } = require('events');
const desk = async () => { const X = { t: 1e12 * 1.8, sent: [], acts: [] }; X.A = makeAdmin({ dir: ROOT, base: () => 'https://karta', save: async r => { X.saved = JSON.stringify(r); }, send: async t => { X.sent.push(t); }, when: () => 'зараз', numbers: () => 'ЧИСЛА', now: () => X.t, later() { }, N: 1024 });
  X.A.actions({ act: async (a, b, open) => { X.acts.push([a, open, b]); return a === 'читати' ? { c: 200, o: { ok: true } } : open ? { c: 200, o: { ok: true } } : { c: 423, o: { ok: false } }; }, nejronka: (q, res) => { res.writeHead(200); res.end('НЕЙРОНКА'); } }); await X.A.load(null);
  const m = X.sent.find(s => s.includes('https://karta/')); X.root = '/' + m.match(/karta\/([\w-]+)/)[1]; const code = m.match(/входу: (\d{8})/)[1];
  X.ask = (p, { cookie, form, json, h = {}, method } = {}) => new Promise(ok => { const req = new EventEmitter(); const body = json !== undefined ? JSON.stringify(json) : new URLSearchParams(form || {}).toString(); Object.assign(req, { url: X.root + p, method: method || (form || json !== undefined ? 'POST' : 'GET'), headers: { host: 'karta', ...(cookie ? { cookie } : {}), ...(json !== undefined ? { 'content-type': 'application/json', 'x-zadm': '1', 'sec-fetch-site': 'same-origin' } : {}), ...h } });
    const res = { head: {}, setHeader(k, v) { this.head[k] = v; }, writeHead(c, o) { this.code = c; Object.assign(this.head, o); }, end(b) { ok({ code: this.code, head: this.head, body: String(b ?? '') }); } }; X.A.serve(req, res, (X.root + p).split('?')[0], { ip: '1.1.1.1', readBody: async () => Object.fromEntries(new URLSearchParams(body)), readRaw: async () => body }).catch(e => ok({ code: 500, body: e.stack })); });
  X.jar = r => String(r.head['set-cookie'] || '').split(';')[0]; X.ME = { l: 'Illia', p: 'дуже-довгий-пароль' }; X.adm = X.jar(await X.ask('/pershyi', { form: { code, nl: X.ME.l, np: X.ME.p, np2: X.ME.p } })); return X; };
test('змінювати карту можна лише з обома замками, з нашої сторінки', async () => {
  const X = await desk(); assert.strictEqual((await X.ask('/api', { json: { act: 'читати' } })).code, 401); assert.strictEqual((await X.ask('/api', { cookie: X.adm, json: { act: 'читати' } })).code, 200); assert.strictEqual((await X.ask('/api', { cookie: X.adm, json: { act: 'змінити' } })).code, 423);
  assert.strictEqual((await X.ask('/zamok', { cookie: X.adm, form: { l: 'Illia', p: 'не той' } })).code, 403); assert.strictEqual((await X.ask('/zamok', { form: X.ME })).head['set-cookie'], undefined, 'без входу замок не відкрити'); const r = await X.ask('/zamok', { cookie: X.adm, form: X.ME }); assert.strictEqual(r.code, 303); assert.match(r.head['set-cookie'], /^zred=.*Path=\/[\w-]{32}; .*HttpOnly; Secure; SameSite=Strict/); const red = X.jar(r), both = X.adm + '; ' + red;
  assert.strictEqual((await X.ask('/api', { cookie: both, json: { act: 'змінити', d: { a: 'вулиця', act: 'x' } } })).code, 200); assert.deepStrictEqual(X.acts.at(-1), ['змінити', true, { a: 'вулиця', act: 'x' }], 'поля даних не плутаються з назвою дії'); assert.strictEqual((await X.ask('/api', { cookie: red, json: { act: 'змінити' } })).code, 401, 'самого ключа замка мало');
  for (const h of [{ 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { 'x-zadm': '' }, { 'content-type': 'text/plain' }, { 'sec-fetch-site': '', origin: 'https://zlo' }, { 'sec-fetch-site': '' }]) assert.strictEqual((await X.ask('/api', { cookie: both, json: { act: 'змінити' }, h })).code, 403, JSON.stringify(h)); assert.strictEqual((await X.ask('/api', { cookie: both, json: { act: 'змінити' }, h: { 'sec-fetch-site': '', origin: 'https://karta' } })).code, 200, 'старий Safari'); assert.strictEqual((await X.ask('/api', { cookie: both })).code, 403, 'GET');
  const Y = await X.ask('/vhid', { form: X.ME }); X.t += 1; const adm2 = X.jar(await X.ask('/vhid', { form: X.ME })); void Y; assert.strictEqual((await X.ask('/api', { cookie: adm2 + '; ' + red, json: { act: 'змінити' } })).code, 423, 'ключ замка належить своєму входу');
});
test('Банка: власник ховає кнопку й міняє посилання, чуже посилання не проходить', async () => {
  const T = make(), jar = 'https://send.monobank.ua/jar/'; let U = await T.act('ui'); assert.deepStrictEqual(U.pid, {}); assert.strictEqual(U.pid0, jar + '2TJ469PLK2'); assert.ok(!('pid' in await T.json('/api/pravky')), 'поки нічого не міняли, картам нічого зайвого');
  await T.ok('vyh', { k: 'pid', v: { url: jar + 'AbCd1234?x=1' } }); assert.deepStrictEqual((await T.json('/api/pravky')).pid, { url: jar + 'AbCd1234' }); await T.ok('vyh', { k: 'pid', v: { url: jar + 'AbCd1234', off: true } }); assert.deepStrictEqual((await T.json('/api/pravky')).pid, { url: jar + 'AbCd1234', off: 1 });
  for (const url of ['https://evil.example/jar/AbCd1234', 'javascript:alert(1)', jar, jar + 'a/../../x', 'https://send.monobank.ua.evil.example/jar/AbCd1234', 'http://send.monobank.ua/jar/AbCd1234']) assert.strictEqual((await T.act('vyh', { k: 'pid', v: { url } })).c, 400, url);
  await T.ok('vyh', { k: 'pid', v: { url: jar + '2TJ469PLK2', off: false } }); assert.ok(!('pid' in await T.json('/api/pravky')), 'звичайне посилання й увімкнено — правки немає');
});
test('замок закривається сам за 12 годин, кнопкою і зі зміною пароля', async () => {
  const X = await desk(), both = async () => X.adm + '; ' + X.jar(await X.ask('/zamok', { cookie: X.adm, form: X.ME })); let c = await both(); X.t += 11 * 3600e3; const r = await X.ask('/api', { cookie: c, json: { act: 'змінити' } }); assert.strictEqual(r.code, 200); assert.match(r.head['set-cookie'], /^zred=/, 'поки працюєте — подовжується'); X.t += 1.1 * 3600e3; assert.strictEqual((await X.ask('/api', { cookie: c, json: { act: 'змінити' } })).code, 423);
  assert.strictEqual((await X.ask('/api', { cookie: X.adm + '; ' + X.jar(r), json: { act: 'змінити' } })).code, 200); c = await both(); await X.ask('/api', { cookie: c, json: { act: 'zamknuty' } }); assert.strictEqual((await X.ask('/api', { cookie: c, json: { act: 'змінити' } })).code, 423, 'замкнули — закрито і на інших пристроях'); assert.ok(X.sent.some(s => /відкрито редагування/.test(s)));
});
test('редактор віддається лише після входу; сторінка адміна вантажить бібліотеки з печаткою', async () => {
  const X = await desk(); for (const p of ['/redaktor.js']) { assert.strictEqual((await X.ask(p)).code, 401); assert.strictEqual((await X.ask(p, { cookie: X.adm })).code, 200); } assert.strictEqual((await X.ask('/nejronka')).code, 303); assert.strictEqual((await X.ask('/nejronka', { cookie: X.adm })).body, 'НЕЙРОНКА'); assert.match((await X.ask('/nejronka', { cookie: X.adm, form: { act: 'retrain' }, h: { 'sec-fetch-site': 'same-origin' } })).head.location, /\/zamok$/);
  const m = await X.ask('', { cookie: X.adm }), out = [...m.body.matchAll(/<script[^>]*src="(https:[^"]+)"[^>]*>/g)]; assert.ok(out.length >= 2); for (const s of out) assert.match(s[0], /integrity="sha384-[\w+/=]{64}" crossorigin="anonymous"/); assert.match(m.head['content-security-policy'], /script-src 'self'/); assert.ok(m.body.includes('/redaktor.js')); const T = make(); for (const u of ['/adminka/redaktor.js', '/pravky.json', '/pravky-api.js']) assert.strictEqual((await T.get(u)).code, 404, u);
});
test('сама сторінка: файл вигляду під’єднано, про панель і вхід вона не знає', () => {
  const H = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8'), P = fs.readFileSync(path.join(ROOT, 'public', 'pravky.js'), 'utf8'); assert.match(H, /<script src="pravky\.js" defer>/); assert.ok(H.indexOf('<!--pravky-->') < H.indexOf('Різдвяні прикраси меню')); assert.doesNotMatch(P, /zadm|zred|zamok/);
  const S = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8'); assert.strictEqual(S.split("'public/pravky.js'").length, 3, 'і в версії сервера, і в версії сторінки'); assert.ok(S.includes("'pravky-api.js'"));
});
