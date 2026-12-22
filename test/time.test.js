'use strict';
// Мережа часу (time.js): вгадує, КОЛИ FPV долетить, окремо від мережі курсу. Перевіряємо на штучних польотах із відомою закономірністю.
const test = require('node:test'), assert = require('node:assert');
const TM = require('../time'), C = require('../course');
function rnd(seed) { let a = seed >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; }
// FPV двох видів: «повільні» (~30 км/год) і «швидкі» (~90 км/год); вид видно з попередніх відрізків тієї самої цілі
function flights(n, seed = 3) {
  const r = rnd(seed), out = []; let t = Date.UTC(2026, 8, 1, 6);
  for (let i = 0; i < n; i++) {
    const v = r() < 0.5 ? 30 : 90, pts = []; let p = { lat: 47.5 + r() * 0.1, lon: 34.2 + r() * 0.4 }, tt = t + i * 20 * 60000;
    for (let k = 0; k < 6; k++) { pts.push({ ...p, t: Math.round(tt / 60000) * 60000 + k * 50, label: 'f' + i + '_' + k, acc: 'вулиця' }); const d = 1 + r() * 2.5; p = C.dest(p, 330 + (r() - 0.5) * 40, d); tt += d / v * 3600e3 + 60000 * (r() < 0.3 ? 1 : 0); }
    out.push({ id: 'f' + i, type: 'fpv', pts, status: 'ended', end: { t: tt + 120000, k: 'fell' } });
  }
  return out;
}
test('перельоти для часу: той самий допис (та сама хвилина) і неможливі стрибки не вчать', () => {
  const e = { id: 'x', type: 'fpv', pts: [{ lat: 47.6, lon: 34.4, t: 0, acc: 'вулиця' }, { lat: 47.61, lon: 34.4, t: 50, acc: 'вулиця' }, { lat: 47.7, lon: 34.4, t: 60000 * 2, acc: 'вулиця' }, { lat: 47.72, lon: 34.4, t: 60000 * 5, acc: 'вулиця' }] };
  const L = TM.legsOf(e);
  assert.ok(L.every(r => r.dt >= 1), 'пари з тієї самої хвилини відкинуто');
  assert.ok(L.every(r => r.D / ((r.dt + 1) / 60) <= 120), 'FPV понад 120 км/год — інша ціль');
  assert.ok(L.some(r => r.dt === 3), JSON.stringify(L.map(r => [r.k, r.D.toFixed(1), r.dt])));
  assert.deepStrictEqual(TM.legsOf({ ...e, type: 'arty' }), [], 'обстріли — не перельоти');
});
test('мережа часу вчиться швидкості саме цієї цілі й точніша за теперішні 50–60 км/год', () => {
  const rows = flights(500).flatMap(TM.legsOf).sort((a, b) => a.t - b.t);
  const m = TM.trainTime(rows, { epochs: 30 });
  assert.ok(m.E && m.stat.ev, JSON.stringify(m.stat));
  assert.ok(m.stat.ev.mae < m.stat.ev.maeNow, JSON.stringify(m.stat.ev));
  assert.strictEqual(m.better, true);
  const slow = flights(1, 11)[0]; slow.pts = slow.pts.slice(0, 3);
  const tv = TM.timeOf(m, slow);
  assert.ok(tv && tv.m.length === 3 && tv.m[0] < tv.m[1] && tv.m[1] < tv.m[2], JSON.stringify(tv));
  assert.ok(tv.q.every((q, i) => q <= tv.m[i]), '«рання» оцінка не пізніша за звичайну');
  const back = TM.deserializeTime(JSON.parse(JSON.stringify(TM.serializeTime(m))));
  assert.deepStrictEqual(TM.timeOf(back, slow), tv, 'модель переживає перезапуск');
  assert.strictEqual(TM.timeOf({ ...m, better: false }, slow), null, 'не довела, що краща — карта рахує як раніше');
  assert.strictEqual(TM.timeOf(m, { ...slow, type: 'drone' }), null, 'шахеди не чіпає');
});
test('замало перельотів — мережі часу немає', () => {
  const m = TM.trainTime(flights(10).flatMap(TM.legsOf));
  assert.strictEqual(m.E, null); assert.match(m.stat.why, /замало/);
});
test('сервер: прогноз часу в цілі, вимикач TIME_NET=off, «до вас ~N хв» не пізніше теперішнього', () => {
  const { load } = require('./harness');
  const m = TM.trainTime(flights(400).flatMap(TM.legsOf).sort((a, b) => a.t - b.t), { epochs: 20 });
  const e = { ...flights(1, 21)[0], status: 'active' }; e.pts = e.pts.slice(0, 3);
  const T = load(undefined, { exports: ['timeFor', 'tvEta'] }); T.tModel = m;
  const tv = T.timeFor(e); assert.ok(tv && tv.v > 0, JSON.stringify(tv));
  assert.ok(T.tvEta(tv, 1, true) <= T.tvEta(tv, 2.5, true) && T.tvEta(tv, 2.5, true) <= T.tvEta(tv, 8, true), 'що далі — то довше');
  const off = load(undefined, { exports: ['timeFor'], env: { TIME_NET: 'off' } }); off.tModel = m;
  assert.strictEqual(off.timeFor(e), null, 'вимикач');
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'index.html'), 'utf8');
  assert.match(html, /function etaOf\(e,d,v\)\{const a=d\/v\*60;return e&&e\.tv&&Array\.isArray\(e\.tv\.q\)\?Math\.min\(a,tvEta\(e\.tv,d\)\):a\}/, 'на сторінці час до вас — не пізніший за теперішній розрахунок');
});
