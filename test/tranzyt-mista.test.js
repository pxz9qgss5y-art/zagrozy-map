'use strict';
// Транзит до великого міста: ціль — саме місто, а перше місце маршруту не губиться (30.12, стеження за транзитом)
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');
const clock = { t: 0 }, D = (d, hm, s = 20) => Date.UTC(2026, 11, d, +hm.slice(0, 2) - 2, +hm.slice(3), s);
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
clock.t = D(30, '10:00');
const T = load(undefined, { Date: FD, exports: ['parsePost', 'compile', 'ingest', 'posts', 'eventsMerge', 'courseFor'] });
// поруч із Зеленодольськом є точка зі схожою назвою, як у базі живої карти
const GZ = require('./fixtures/gz-margantsi.json');
T.compile({ admins: [], ...GZ, places: [...GZ.places, { name: 'Зеленодольськ', n: ['Зеленодольськ'], lat: 47.56054, lon: 33.65387, r: 4 }, { name: 'Томаківка', n: ['Томаківка'], lat: 47.80715, lon: 34.74745, r: 4 }], pois: [...GZ.pois, { name: 'Цех №2 Криворізької ТЕС', n: ['Цех №2 Криворізької ТЕС', 'Криворізька ТЕС'], lat: 47.55, lon: 33.66, town: 'Зеленодольськ' }] });
let id = 1; const post = (...r) => '🔴 Загроза шахедів\n' + r.map((x, i) => (i ? '◻️ ' : '🔺 ') + x).join('\n');
const one = (d, hm, text) => { clock.t = D(d, hm) + 5000; T.posts.clear(); T.ingest('ShoKudaNik', ++id, D(d, hm), text, 'web'); const e = T.eventsMerge(); assert.strictEqual(e.length, 1); return { e: e[0], c: T.courseFor(e[0]), names: e[0].pts.map(p => p.label.split(' — ')[0]).join(' > ') }; };
const KR = [47.91, 33.39], near = (c, [la, lo]) => { const p = c.path[c.path.length - 1]; return Math.hypot((p[0] - la) * 111, (p[1] - lo) * 74); };

for (const how of ['Транзит в напрямку м. Кривий Ріг', 'напрямок - м. Кривий Ріг', 'в напрямку м. Кривий Ріг', 'в напрямку Кривого Рогу']) test('«' + how + '» від Зеленодольська — транзит на Кривий Ріг, а не до цеху поруч (29.12, 22:31)', () => {
  const { e, c, names } = one(29, '22:31', post('22:31 ' + how, '22:29 Зеленодольськ', '22:26 Апостолове', '22:26 с. Червоний Тік'));
  assert.strictEqual(names, 'Червоний Тік > Апостолове > Зеленодольськ'); assert.strictEqual(e.toward.far, 'kr'); assert.strictEqual(e.toward.transit, true); assert.strictEqual(e.toward.lat, undefined);
  assert.ok(/^крив/i.test(e.toward.label), e.toward.label); assert.strictEqual(c.src, 'transit'); assert.strictEqual(c.toward, 'Кривий Ріг'); assert.ok(near(c, KR) < 25, 'летить до межі міста');
});
test('напрямок до місця в районі, як і раніше, — саме туди', () => {
  const { e } = one(29, '22:31', post('22:31 напрямок - Цех №2 Криворізької ТЕС', '22:29 Апостолове')); assert.ok(e.toward.lat != null, JSON.stringify(e.toward)); assert.ok(e.toward.label.startsWith('Цех №2')); assert.strictEqual(e.toward.transit, false);
});
test('Томаківка після назви своєї громади — перше місце маршруту (три транзити на Дніпро 30.12)', () => {
  const G = 'Томаківська СТГ', M = 'сел. Томаківка', DN = 'Транзит в напрямку м. Дніпро';
  for (const [hm, want, ...r] of [
    ['09:50', 'Томаківка > Сергіївка > Китайгородка > Чумаки > Китайгородка', '09:50 ' + DN, '09:48 с. Китайгородка', '09:47 с. Чумаки', '09:47 с. Китайгородка', '09:47 с. Сергіївка', '09:46 ' + M, '09:46 ' + G],
    ['09:52', 'Томаківка > Чумаки', '09:52 ' + DN, '09:50 с. Чумаки', '09:50 ' + M, '09:50 ' + G],
    ['10:08', 'Томаківка > Сергіївка > Олександрівка', '10:08 ' + DN, '10:06 с. Олександрівка', '10:05 с. Сергіївка', '10:05 ' + M, '10:05 ' + G]]) {
    const { e, c, names } = one(30, hm, post(...r)); assert.strictEqual(names, want); assert.strictEqual(e.toward.far, 'dp'); assert.strictEqual(c.src, 'transit'); assert.strictEqual(c.toward, 'Дніпро');
  }
});
test('сама назва громади в маршрут, як і раніше, не йде', () => {
  assert.strictEqual(one(30, '10:06', post('10:06 с. Олександрівка', '10:05 с. Сергіївка', '10:05 Томаківська СТГ')).names, 'Сергіївка > Олександрівка');
});
test('шахед злітав у Марганець і назад: місто, де він розвернувся, лишається в маршруті (27.12, №43)', () => {
  assert.strictEqual(one(27, '14:21', post('14:21 сел. Томаківка', '14:15 Марганець', '14:14 сел. Томаківка', '14:14 Томаківська СТГ')).names, 'Томаківка > Марганець > Томаківка');
});
