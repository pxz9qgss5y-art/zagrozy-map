'use strict';
// Транзит за межі району («у бік Запоріжжя»): значок летить до межі міста й там зникає; після відбою — долітає, але це не загроза
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');
const clock = { t: Date.UTC(2026, 11, 22, 12, 26) };
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const T = load(undefined, { Date: FakeDate, exports: ['parsePost', 'compile', 'transitCourse', 'FAR', 'edgeOf', 'courseFor'] });
T.compile({ admins: [], streets: [], pois: [], places: [
  { name: 'Виводове', n: ['Виводове'], lat: 47.7043, lon: 34.9029, r: 3 },
  { name: 'Стрюківка', n: ['Стрюківка'], lat: 47.6679, lon: 34.8882, r: 3 }] });
const t0 = Date.UTC(2026, 11, 22, 12, 20);   // 14:20 за Києвом

test('«Транзит в напрямку м. Запоріжжя» — напрямок на Запоріжжя, не позиція', () => {
  const r = T.parsePost('ShoKudaNik/1', t0, '🔴 Загроза FPV\n◻️ 14:26 Транзит в напрямку м. Запоріжжя\n◻️ 14:20 с. Виводове\n◻️ 14:19 с. Стрюківка');
  const tr = r.tracks.find(x => x.type === 'fpv');
  assert.ok(tr && tr.toward && tr.toward.transit && tr.toward.far === 'zp', JSON.stringify(tr && tr.toward));
  assert.ok(!tr.pts.some(p => /Запоріж/.test(p.label)), 'Запоріжжя не стає точкою маршруту');
});

test('шахед у селі далеко від води лишається в селі, а не над водосховищем', () => {
  const r = T.parsePost('ShoKudaNik/2', t0, '🔴 Загроза шахедів\n◻️ 14:25 Транзит в напрямку м. Запоріжжя\n◻️ 14:20 с. Виводове');
  const tr = r.tracks.find(x => x.type === 'drone');
  assert.equal(tr.pts[0].acc, 'село', JSON.stringify(tr.pts));
});

const ev = (status, pts, tw) => ({ id: 'x', type: 'fpv', status, pts, toward: tw, t: tw.t, exp: tw.t + 20 * 60000 });
const P1 = { lat: 47.7043, lon: 34.9029, t: t0, label: 'Виводове', acc: 'село' };
const TW = { label: 'Запоріжжя', transit: true, far: 'zp', t: t0 + 6 * 60000 };

test('курс транзиту веде до межі міста, а не в центр', () => {
  clock.t = t0 + 7 * 60000;
  const c = T.transitCourse(ev('active', [P1], TW));
  assert.ok(c && c.src === 'transit' && c.toward === 'Запоріжжя', JSON.stringify(c));
  const [lat, lon] = c.path[c.path.length - 1];
  assert.ok(lon < 35.12 && lat > 47.75 && lat < 47.9, 'межа з боку Виводового (південний захід міста): ' + lat + ',' + lon);
  assert.ok(c.km > 5 && c.km < 25, 'відстань ' + c.km);
  assert.equal(T.courseFor(ev('active', [P1], TW)).src, 'transit');
});

test('нове місце від каналу після транзиту сильніше за транзит', () => {
  const P2 = { lat: 47.6679, lon: 34.8882, t: t0 + 9 * 60000, label: 'Стрюківка', acc: 'село' };
  clock.t = t0 + 10 * 60000;
  assert.equal(T.transitCourse(ev('active', [P1, P2], TW)), null);
});

test('після відбою значок долітає до межі, а потім курсу немає', () => {
  clock.t = t0 + 8 * 60000;
  const c = T.transitCourse(ev('ended', [P1], TW));
  assert.ok(c, 'одразу після відбою — ще летить');
  clock.t = c.until + 1000;
  assert.equal(T.transitCourse(ev('ended', [P1], TW)), null);
});

test('транзит на Кривий Ріг і Дніпро — так само до межі міста; невідоме місто — лише текстом', () => {
  const kr = T.parsePost('ShoKudaNik/3', t0, '🔴 Загроза шахедів\n◻️ 14:25 Транзит в напрямку м. Кривий Ріг\n◻️ 14:20 с. Виводове').tracks.find(x => x.type === 'drone');
  assert.equal(kr.toward.far, 'kr');
  const dp = T.parsePost('ShoKudaNik/4', t0, '🔴 Загроза шахедів\n◻️ 14:25 Транзит в напрямку м. Дніпро\n◻️ 14:20 с. Виводове').tracks.find(x => x.type === 'drone');
  assert.equal(dp.toward.far, 'dp');
  const hs = T.parsePost('ShoKudaNik/5', t0, '🔴 Загроза шахедів\n◻️ 14:25 Транзит в напрямку Херсонщини\n◻️ 14:20 с. Виводове').tracks.find(x => x.type === 'drone');
  assert.ok(hs.toward && !hs.toward.far, 'Херсонщина — область, не місто: лише текстом');
  clock.t = t0 + 7 * 60000;
  const ck = T.transitCourse({ id: 'k', type: 'drone', status: 'active', pts: [P1], toward: { ...kr.toward, t: t0 + 5 * 60000 }, t: t0, exp: t0 + 40 * 60000 });
  const [lat, lon] = ck.path[1];
  assert.ok(ck && lon > 33.2 && lon < 33.6 && lat > 47.6 && lat < 48.1, 'межа Кривого Рогу: ' + lat + ',' + lon);
  assert.ok(ck.km > 80 && ck.km < 120, 'від Виводового до Кривого Рогу ~100 км: ' + ck.km);
});
