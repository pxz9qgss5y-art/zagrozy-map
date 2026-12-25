'use strict';
// Допоміжні мережі (nets/): помилки, хвилі, ризик, читання, тиша. Головне правило — лише підказки: цілей, курсу й тривог вони не змінюють.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const M = require('../nets/mlp'), P = require('../nets/podii'), E = require('../nets/pomylky'), K = require('../nets/khvyli'), Z = require('../nets/ryzyk'), C = require('../nets/chytannia'), Q = require('../nets/tysha'), create = require('../nets');
const { load } = require('./harness');
const { MIN, H, D } = P, VD = path.join(__dirname, '..', 'nets', 'vahy'), W = k => { const w = JSON.parse(fs.readFileSync(path.join(VD, k + '.json'), 'utf8')); return { ...w, net: M.unpack(w.net), ...(w.simple ? { simple: { ...w.simple, net: M.unpack(w.simple.net) } } : {}) }; };
// громади — квадрати навколо справжніх центрів
const sq = (la, lo, r = 0.06) => [[[la - r, lo - r], [la - r, lo + r], [la + r, lo + r], [la + r, lo - r], [la - r, lo - r]]];
const HRS = [['Нікопольська МТГ', 47.57, 34.39], ['Марганецька МТГ', 47.65, 34.63], ['Покровська СТГ', 47.55, 34.15]].map(([key, lat, lon]) => ({ key, lines: sq(lat, lon), centre: { lat, lon } }));
const T0 = Date.UTC(2026, 11, 22, 12, 0), pt = (label, lat, lon, m, acc = 'точка') => ({ label, lat, lon, t: T0 + m * MIN, acc });
const START = pt('Нікополь — від ЛБЗ навпроти: Стара частина', 47.51, 34.403, 0, 'водосховище'), OLD = pt('Стара частина, Нікополь', 47.5525, 34.4032, 1, 'район'), NKDC = pt('НКДЦ, Нікополь', 47.5617, 34.4054, 2);
const WRONG = pt('Хмельницьке', 47.45, 34.05, 3, 'село');   // «Площа Богдана Хмельницького» прочитано як село за ~30 км
const ev = (pts, o = {}) => ({ id: 'ShoKudaNik/1#0', type: 'fpv', status: 'active', t: pts.length ? pts[pts.length - 1].t : T0, pts, links: [], ...o });

test('мережа вчиться й однаково відповідає після збереження', () => {
  const r = M.rng(1), mk = n => Array.from({ length: n }, () => { const x = [r() * 2 - 1, r() * 2 - 1]; return { x, y: [x[0] * x[1] > 0 ? 1 : 0] }; }), tr = mk(1500), te = mk(300), n = M.newNet(2, 10, 1);
  M.train(n, tr, te, { lr: 0.02, epochs: 30 }); assert.ok(M.auc(te.map(e => M.forward(n, e.x)[0]), te.map(e => e.y[0])) > 0.97);
  const q = M.unpack(JSON.parse(JSON.stringify(M.pack(n)))); for (const e of te.slice(0, 20)) assert.ok(Math.abs(M.forward(q, e.x)[0] - M.forward(n, e.x)[0]) < 0.01);
});
test('київський час: літній і зимовий', () => { assert.strictEqual(P.kyivH(Date.UTC(2026, 6, 1, 9)), 12); assert.strictEqual(P.kyivH(Date.UTC(2026, 11, 1, 10)), 12); });
test('ознаки не підглядають у майбутнє', () => {
  const past = []; for (let d = 1; d < 30; d++) for (const h of [9, 14, 20]) past.push([T0 - d * D + h * H, 1, 0]); const a = new P.Log(past.filter(e => e[0] <= T0)), b = new P.Log(past.filter(e => e[0] <= T0).concat([[T0 + 5 * MIN, 1, 0], [T0 + 40 * MIN, 1, 0]]));
  assert.deepStrictEqual(K.features(a, 1, 0, T0), K.features(b, 1, 0, T0)); assert.deepStrictEqual(Z.features(a, 0, T0), Z.features(b, 0, T0)); });

test('помилки: стрибок на 30 км за хвилину — під сумнівом, звичайний політ містом — ні', () => {
  const m = W('pomylky'), p = pts => M.cal(m.cal, E.score(m, 'fpv', pts)); assert.ok(p([START, OLD, WRONG]) >= m.th, 'стрибок: ' + p([START, OLD, WRONG])); assert.ok(p([START, OLD, NKDC]) < 0.1, 'звичайний: ' + p([START, OLD, NKDC]));
  for (const on of [true, 'prosto']) { const N = create({ hroms: () => HRS, on: { pomylky: on }, seed: false }), a = ev([START, OLD, WRONG], { id: 'a' }), b = ev([START, OLD, NKDC], { id: 'b' }); N.annotate([a, b]); assert.ok(a.sus && a.sus.p >= 50 && a.sus.km > 20, on + ''); assert.ok(!b.sus, on + ''); } });
test('підказки не чіпають точок, курсу, статусу й тривоги', () => {
  const N = create({ hroms: () => HRS, on: { pomylky: true, chytannia: true } }), list = [ev([START, OLD, WRONG], { course: { src: 'nn', path: [[1, 2], [3, 4]], conf: 0.8 }, exp: 5 }), ev([START, OLD, NKDC], { id: 'b' }), ev([START, OLD, WRONG], { id: 'c', status: 'ended' }), ev([], { id: 'd', nopos: true })];
  const before = JSON.parse(JSON.stringify(list)); N.annotate(list, () => [{ txt: 'Панські кручі', t: T0 + 20 * MIN }]);
  assert.ok(list[0].sus && list[0].sus.km > 20, 'хибне місце позначено'); assert.ok(!list[1].sus); assert.ok(!list[2].sus && !list[2].hint, 'завершена ціль — без позначок'); assert.ok(list[3].hint);
  for (const e of list) { delete e.sus; delete e.hint; } assert.deepStrictEqual(JSON.parse(JSON.stringify(list)), before); });
test('читання: невідоме місце отримує громаду, а не точку; відоме місце після нього знімає підказку', () => {
  const N = create({ hroms: () => HRS, on: { chytannia: true } }), a = pt('Капулівка', 47.56, 34.16, 0, 'село'), e = ev([a]); N.annotate([e], () => [{ txt: 'Панські кручі', t: T0 + 2 * MIN }]);
  assert.strictEqual(e.hint.txt, 'Панські кручі'); assert.strictEqual(e.hint.h, 'Покровська СТГ'); assert.ok(!('lat' in e.hint)); assert.strictEqual(e.pts.length, 1);
  const f = ev([a, pt('Олексіївка', 47.6, 34.2, 5, 'село')], { id: 'f' }); N.annotate([f], () => [{ txt: 'Панські кручі', t: T0 + 2 * MIN }]); assert.ok(!f.hint); });

test('хвилі й ризик: тиша нічого не показує, і ніде немає «безпечно»', () => {
  const N = create({ hroms: () => HRS, on: { khvyli: 'prosto', ryzyk: true, tysha: true } }), s = N.state(Date.now() + 400 * D);   // журнал давно порожній
  assert.deepStrictEqual(s.wave, []); assert.doesNotMatch(JSON.stringify(s), /безпеч|спок|low|safe/i); assert.ok(!Z.high(0.2, 0.05), 'малу ймовірність не показуємо'); assert.ok(!Z.high(0.6, 0.55), 'звичайний рівень не показуємо'); assert.ok(Z.high(0.6, 0.3)); });
test('хвилі: після частих FPV кажемо «можуть летіти ще»', () => {
  const m = W('khvyli'), now = T0, evs = []; for (let d = 1; d < 30; d++) for (let h = 0; h < 24; h += 2) evs.push([now - d * D + h * H, 1, 1]); const quiet = new P.Log(evs.filter(e => e[0] < now - 6 * H)), busy = new P.Log(evs.filter(e => e[0] < now - H).concat([50, 41, 33, 26, 18, 9, 2].map(x => [now - x * MIN, 1, 1])));
  const a = K.predict(m, quiet, 1, 1, now, true), b = K.predict(m, busy, 1, 1, now, true); assert.ok(b > a + 0.2, a + ' → ' + b); assert.ok(b >= m.th, String(b)); });
test('тиша: коротка перерва звичайна, доба мовчання — ні', () => {
  const m = W('tysha'), rows = []; for (let t = T0 - 30 * D; t <= T0; t += 7 * MIN) rows.push(t); const a = Q.rarity(m, rows, T0 + 25 * MIN), b = Q.rarity(m, rows, T0 + 12 * H); assert.ok(a.S > Q.LIM, String(a.S)); assert.ok(b.S < Q.LIM, String(b.S)); });

test('вимикач: вимкнена мережа не дає підказок, решта працює', () => { const N = create({ hroms: () => HRS, on: { pomylky: false, chytannia: true } }), e = ev([START, OLD, WRONG]); N.annotate([e], () => [{ txt: 'Панські кручі', t: T0 + 9 * MIN }]); assert.ok(!e.sus); assert.ok(e.hint); });
test('журнал після перезапуску: старе збережено, повторів немає', () => {
  const now = Date.now(), th = [200, 100, 30].map(m => ({ type: 'fpv', t0: now - m * MIN, lat: 47.65, lon: 34.63 })), A = create({ hroms: () => HRS, on: {}, seed: false }); A.collect([{ type: 'fpv', t0: now - 80 * H, lat: 47.65, lon: 34.63 }, ...th], [now - 5 * MIN], now); const n = A.log.ev.length;
  A.collect(th, [], now); assert.strictEqual(A.log.ev.length, n, 'ціль, що випала з журналу карти за 72 год, лишається');
  const B = create({ hroms: () => HRS, on: {}, seed: false }); B.collect(th, [], now); B.restore(JSON.parse(JSON.stringify(A.dump()))); B.collect(th, [], now); assert.strictEqual(B.log.ev.length, n); B.restore(JSON.parse(JSON.stringify(A.dump()))); assert.strictEqual(B.log.ev.length, n, 'повторне відновлення нічого не дублює'); assert.ok(B.rows.includes(Math.floor((now - 5 * MIN) / MIN) * MIN)); });
test('помилки, простий розрахунок: нову хибну назву запам’ятовує наживо, виправлену забуває, лише для FPV', () => {
  const N = create({ hroms: () => HRS, on: { pomylky: 'prosto' }, seed: false }), bad = i => pt('Нова Хибна Назва', 47.57, 34.42, 3 + i, 'пошук Visicom'), one = i => { const e = ev([START, OLD, bad(i)], { id: 'n' + i }); N.annotate([e]); const s = e.sus, f = ev([START, OLD, pt('Пляжі, Нікополь', 47.548, 34.402, 6 + i)], { id: 'n' + i }); N.annotate([f]); return !!s; };
  assert.strictEqual(one(0), false, 'перше спростування — ще не доказ'); for (let i = 1; i < 6; i++) one(i); assert.strictEqual(one(6), true);
  assert.deepStrictEqual(N.dump().names['нова хибна назва|47.57,34.42'], [7, 7]);
  const M2 = create({ hroms: () => HRS, on: { pomylky: 'prosto' }, seed: false }); M2.restore(JSON.parse(JSON.stringify(N.dump()))); const r = ev([START, OLD, bad(9)], { id: 'r' }); M2.annotate([r]); assert.ok(r.sus, 'після перезапуску пам’ятає');
  const moved = ev([START, OLD, pt('Нова Хибна Назва', 47.56, 34.39, 20, 'точка')], { id: 'mv' }); N.annotate([moved]); assert.ok(!moved.sus, 'точку назви виправили — погана слава не переходить');
  const d = ev([START, OLD, WRONG], { type: 'drone', id: 'dr' }); N.annotate([d]); assert.ok(!d.sus, 'шахедів не позначаємо: канал перелічує села, а не місця прольоту'); });
test('підказка, що справджується помітно рідше, ніж обіцяно, ховається сама', () => { const A = create({ hroms: () => HRS, on: { pomylky: true } }), t = Math.round(Date.now() / MIN), mk = y => ({ v: 1, ev: [], rows: [], live: { pomylky: Array.from({ length: 50 }, (_, i) => [t, 80, i % 10 < y ? 1 : 0]) } }); A.restore(mk(8)); assert.ok(A.honest('pomylky')); const B = create({ hroms: () => HRS, on: { pomylky: true } }); B.restore(mk(3)); assert.ok(!B.honest('pomylky')); const e = ev([START, OLD, WRONG]); B.annotate([e]); assert.ok(!e.sus); });

test('сервер: з мережами й без них ті самі цілі, курс і сповіщення', () => {
  const posts = [['🔴 Загроза FPV\n🔺 14:03 Хлібокомбінат\n◻️ 14:02 НКДЦ\n◻️ 14:01 Пляжі\n◻️ 14:00 Нікополь', 1], ['🔴 Загроза FPV\n🔺 14:05 Переїзд\n◻️ 14:04 ЦОФ\n◻️ 14:03 Переїзд\n◻️ 14:01 Нікополь', 2], ['🟢 Загроза FPV\n◻️ 14:02 Впав\n◻️ 14:00 Марганець', 3]], clock = T0 + 5 * MIN;
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } }
  const run = off => { const T = load(undefined, { Date: FD, exports: ['ingest', 'refreshEvents', 'compile', 'NETS', 'evCache', 'netsCollect', 'netsUnres', 'events'] }); T.compile({ places: [{ name: 'Нікополь', n: ['Нікополь'], lat: 47.567, lon: 34.396, r: 4 }, { name: 'Марганець', n: ['Марганець'], lat: 47.648, lon: 34.616, r: 4 }], streets: [], pois: [], admins: [] });
    if (off) T.NETS.annotate = () => { throw new Error('зламана мережа'); }; for (const [t, i] of posts) T.ingest('ShoKudaNik', i, T0 + 4 * MIN + i * 1000, t, 'web'); T.refreshEvents(); T.netsCollect(); return { T, evs: T.events(), log: JSON.stringify(T.EVLOG) }; };
  const a = run(false), b = run(true); assert.strictEqual(a.log, b.log, 'журнал цілей (з нього вчиться курс) той самий'); assert.strictEqual(a.evs.length, b.evs.length); assert.ok(a.evs.length >= 3);
  const u = a.T.netsUnres(a.evs.find(e => /\/2#/.test(e.id))); assert.strictEqual(u && u[u.length - 1].txt, 'ЦОФ'); });
