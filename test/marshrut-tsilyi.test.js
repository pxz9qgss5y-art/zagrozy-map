'use strict';
// Місто, яке карта вже показала в маршруті, не зникає з наступним рядком каналу (2.01, шахед №87: «прибрало частину маршруту»)
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');
const clock = { t: 0 }, D = (hm, s = 20) => Date.UTC(2027, 0, 2, +hm.slice(0, 2) - 2, +hm.slice(3), s);
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
clock.t = D('13:00');
const T = load(undefined, { Date: FD, exports: ['compile', 'ingest', 'posts', 'eventsMerge', 'isList', 'orderSameMinute', 'courseFor'] });
const GZ = require('./fixtures/gz-margantsi.json'), has = new Set(GZ.places.map(p => p.name));
const MORE = [['Томаківка', 47.80715, 34.74745, 4], ['Зеленодольськ', 47.56054, 33.65387, 4], ['Апостолове', 47.65753, 33.71773, 4], ['Покров', 47.64515, 34.09281, 4]].filter(x => !has.has(x[0]));
T.compile({ admins: [], ...GZ, places: [...GZ.places, ...MORE.map(([name, lat, lon, r]) => ({ name, n: [name], lat, lon, r }))] });
let id = 224954;
const post = (kind, r) => '🔴 Загроза ' + kind + '\n' + r.map((x, i) => (i ? '◻️ ' : '🔺 ') + x).join('\n');
// дописи нитки один за одним, як у каналі: новий рядок згори, попередній допис видалено; на кожному кроці — маршрут, який бачить карта
function steps(kind, rows, ch = 'ShoKudaNik') {
  T.posts.clear(); const seen = [], out = []; let prev = null;
  for (const r of rows) { seen.unshift(r); const hm = r.slice(0, 5); clock.t = D(hm, 40);
    if (prev) T.posts.delete(ch + '/' + prev);
    T.ingest(ch, prev = ++id, D(hm), post(kind, seen), 'web');
    const e = T.eventsMerge().filter(x => !x.nopos); assert.strictEqual(e.length, 1, r); out.push(e[0]); }
  return out;
}
const names = e => Array.from(e.pts, p => p.label.split(' — ')[0].split(',')[0]), line = e => names(e).join(' > ');
const V87 = ['13:25 Томаківська СТГ', '13:25 сел. Томаківка', '13:25 Марганець', '13:26 с. Новоіванівка', '13:27 с. Криничувате', '13:36 с. Криничувате', '13:37 с. Чистопіль', '13:38 с. Новософіївка', '13:39 с. Гірницьке', '13:39 Покров',
  '13:41 с. Мозолевське', "13:42 П'ятакова балка", '13:42 Калимбетова балка', '13:43 НЗФ', '13:44 с. Старозаводське', '13:45 «Амфора»', '13:45 сел. Чортомлик', '13:46 с. Красне', '13:47 с. Гранітне', '13:47 Апостолове',
  '13:50 Транзит в напрямку м. Кривий Ріг', '13:51 Апостолове', '13:52 Зеленодольськ', '13:53 Рудник', '13:54 Шолохівське водосховище'];

test('шахед №87: жодне місце, яке вже було на карті, не зникає з наступним дописом', () => {
  const st = steps('шахедів', V87); let prev = [];
  st.forEach((e, i) => { const n = names(e); if (i > 1) for (const p of prev) assert.ok(n.includes(p), V87[i] + ': зникло ' + p); prev = n; });
  const all = line(st[st.length - 1]);
  assert.ok(all.includes('Гранітне > Апостолове > Зеленодольськ > Рудник'), all); assert.ok(all.includes('Томаківка > Марганець > Новоіванівка'), all);
});
test('шахед №87 лишається маршрутом із лінією, а не переліком місць', () => {
  for (const e of steps('шахедів', V87)) assert.strictEqual(T.isList({ ...e, pts: T.orderSameMinute(e.pts) }), false, names(e).join(' > '));
});
test('місто після точки в ньому («Рудник, Покров», тоді «Покров») теж не зникає', () => {
  assert.strictEqual(line(steps('шахедів', ['13:30 с. Гранітне', '13:33 Рудник', '13:35 Покров', '13:38 с. Чистопіль']).pop()), 'Гранітне > Рудник > Покров > Чистопіль');
});
test('«Нікополь» і громади посеред маршруту, як і раніше, лише підказка', () => {
  assert.strictEqual(line(steps('шахедів', ['13:30 с. Гранітне', '13:31 Нікополь', '13:33 с. Чистопіль', '13:34 Покровська МТГ', '13:36 с. Новософіївка']).pop()), 'Гранітне > Чистопіль > Новософіївка');
});
test('місто лишається на своєму рядку каналу: «13:39 Гірницьке, 13:39 Покров» не міняються місцями, коли канал дописує Мозолевське', () => {
  const e = steps('шахедів', V87.slice(0, 11)).pop();
  assert.ok(line({ pts: T.orderSameMinute(e.pts) }).endsWith('Новософіївка > Гірницьке > Покров > Мозолевське'), line({ pts: T.orderSameMinute(e.pts) }));
});
test('два транзити в одній нитці: діє найновіший (№87: спершу на Кривий Ріг, потім на Дніпро)', () => {
  const st = steps('шахедів', [...V87, '13:56 с. Маринопіль', '13:56 с. Павлопілля', '13:58 с. Лошкарівка', '13:59 Транзит в напрямку м. Дніпро']), e = st.pop(), c = T.courseFor(e);
  assert.strictEqual(st[V87.length - 1].toward.far, 'kr'); assert.strictEqual(e.toward.far, 'dp'); assert.strictEqual(e.toward.label, 'Дніпро'); assert.strictEqual(c && c.src, 'transit'); assert.strictEqual(c.toward, 'Дніпро');
});
test('FPV: місто з таблиці теж лишається в маршруті', () => {
  assert.ok(line(steps('FPV', ['14:28 Червоногригорівська СТГ', '14:32 сел. Червоногригорівка', '14:35 с. Іллінка']).pop()).endsWith('Червоногригорівка > Іллінка'));
});
