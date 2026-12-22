'use strict';
// Транзит за межі району («у бік Запоріжжя»): значок летить до межі міста й там зникає; після відбою — долітає, але це не загроза
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');
const clock = { t: Date.UTC(2026, 11, 22, 12, 26) };
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const T = load(undefined, { Date: FakeDate, exports: ['parsePost', 'compile', 'transitCourse', 'FAR', 'edgeOf', 'courseFor', 'zigzag'] });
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

// ---------- Жодна ціль не стоїть: прямий політ не «перелік місць» ----------
const Z = T;
const sq = (lat, lon, i, label) => ({ lat, lon, t: t0 + i * 60000, label, acc: 'село' });
test('шахед летить прямо через села — це маршрут, розворот — ні', () => {
  // 22.12.2026, шахед №105: Вищетарасівка → Біленьке → Лисогірка → транзит на Запоріжжя
  const straight = [sq(47.56702, 34.88056, 0, 'Вищетарасівка'), sq(47.62575, 35.039414, 2, 'Біленьке'), sq(47.655843, 35.100354, 2, 'Лисогірка')];
  assert.equal(Z.zigzag(straight), 0);
  assert.equal(Z.zigzag([...straight, sq(47.58, 34.90, 5, 'Назад')]), 1);
  assert.equal(Z.zigzag([sq(47.5, 34.3, 0, 'а'), sq(47.6, 34.3, 1, 'б'), sq(47.6, 34.45, 2, 'поворот на 90°')]), 0);
});
// рух значка — той самий код, що на сторінці
const fs = require('fs'), path = require('path'), vm = require('vm');
function motion() {
  const H = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8'), cut = (a, b) => { const i = H.indexOf(a), j = H.indexOf(b, i); assert.ok(i > 0 && j > i, a); return H.slice(i, j); };
  const ctx = vm.createContext({ console, Date: FakeDate, REPLAY: false, P: { est: true }, FRONTD: null, reduce: false, shortPl: s => s, predict: () => null, speedOf: () => null });
  vm.runInContext(cut('const PRED={', '}};') + '}};\n' + cut('const R=Math.PI/180,km=', 'const fmtKm') + cut('const llp=', 'function animateMove') + cut('const EST=new Map()', 'function motStart(e)'), ctx);
  return e => { const g = ctx.motOf(e); return g && (sec => { const q = ctx.motPos(g, clock.t + sec * 1000).p; return { lat: q.lat, lon: q.lon }; }); };
}
const dist = (a, b) => 111.2 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180));
const STR = [sq(47.56702, 34.88056, 0, 'Вищетарасівка'), sq(47.62575, 35.039414, 2, 'Біленьке'), sq(47.655843, 35.100354, 2, 'Лисогірка')];
test('шахед №105: одразу після слова «транзит» летить на Запоріжжя, а не стоїть', () => {
  const mot = motion(), tw = { label: 'Запоріжжя', transit: true, far: 'zp', t: t0 + 3 * 60000 }; clock.t = t0 + 3.5 * 60000;
  const e = { id: 'd105', type: 'drone', status: 'active', pts: STR, toward: tw, exp: t0 + 90 * 60000 }; e.course = Z.transitCourse(e); assert.ok(e.course);
  const at = mot(e); assert.ok(at); const a = at(0), b = at(30), end = { lat: e.course.path[1][0], lon: e.course.path[1][1] };
  assert.ok(dist(a, b) > 0.5, 'за 30 с пролетів ' + dist(a, b)); assert.ok(dist(b, end) < dist(a, end), 'наближається до міста');
});
test('жодна ціль не стоїть: шахед без курсу, перелік місць, FPV; артобстріл — зона, вона не рухається', () => {
  clock.t = t0 + 3 * 60000; const ex = { exp: t0 + 60 * 60000, status: 'active' };
  for (const [name, e] of [['шахед без курсу', { id: 'a', type: 'drone', pts: STR }], ['перелік місць', { id: 'b', type: 'drone', scatter: true, pts: STR }], ['FPV', { id: 'c', type: 'fpv', pts: STR.slice(0, 1) }], ['шахед, одна точка', { id: 'd', type: 'drone', pts: STR.slice(0, 1) }]]) {
    const at = motion()({ ...e, ...ex }); assert.ok(at, name + ': рух є');
    for (const s of [0, 60, 300, 900]) assert.ok(dist(at(s), at(s + 5)) > 0.02, name + ': через ' + s + ' с значок стоїть');
  }
  assert.equal(motion()({ id: 'z', type: 'arty', scatter: true, pts: STR, ...ex }), null);
});
test('шахед №144: за часом дописів ~400 км/год, але після останньої точки значок летить не швидше 180 км/год і кружляє широко', () => {
  const H = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8'), cut = (a, b) => { const i = H.indexOf(a), j = H.indexOf(b, i); return H.slice(i, j); };
  const ctx = vm.createContext({ console, Date: FakeDate, REPLAY: false, P: { est: true }, FRONTD: null, reduce: false, shortPl: s => s, predict: () => null, speedOf: () => 400 });
  vm.runInContext(cut('const PRED={', '}};') + '}};\n' + cut('const R=Math.PI/180,km=', 'const fmtKm') + cut('const llp=', 'function animateMove') + cut('const EST=new Map()', 'function motStart(e)'), ctx);
  const P = [[47.659, 34.496, 0], [47.664, 34.355, 2], [47.620, 34.364, 3], [47.597, 34.239, 4], [47.616, 34.137, 5], [47.609, 34.082, 6], [47.615, 34.034, 6]].map(([lat, lon, m], i) => ({ lat, lon, t: t0 + m * 60000, label: 'p' + i, acc: 'село' }));
  clock.t = t0 + 6.5 * 60000;
  const e = { id: 's144', type: 'drone', status: 'active', pts: P, exp: t0 + 60 * 60000, course: { src: 'kin', approx: true, path: [[47.615, 34.034], [47.618, 34.008]], brg: 280 } };
  const g = ctx.motOf(e); assert.ok(g && g.v <= 180, 'швидкість руху ' + (g && g.v));
  const at = s => ctx.motPos(g, clock.t + s * 1000).p;
  for (const s of [120, 300, 900]) { const d = dist(at(s), at(s + 10)); assert.ok(d > 0.02 && d <= 180 / 360 + 0.02, 'через ' + s + ' с за 10 с пролетів ' + d.toFixed(3) + ' км'); }
});
