'use strict';
// Шахед, який кружляє й вертається над ті самі місця, — це маршрут, а не «перелік місць» (30.12, №172 і №174: на карті були самі точки, без лінії й курсу).
// Дописи — з відкритого каналу.
const test = require('node:test'), assert = require('node:assert'), { load } = require('./harness'), MIN = 60000;
const clock = { t: Date.UTC(2026, 11, 30, 19, 19, 30) };   // 21:19 за Києвом
class D extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const X = ['isList', 'zigzag', 'loops', 'ingest', 'refreshEvents', 'HANDLE', 'TG', 'EVLOG', 'logStitch', 'MIS'], T = load(undefined, { Date: D, exports: X });
const get = async () => { let b = ''; await new Promise(ok => { const res = { headersSent: false, writeHead: () => res, setHeader() { }, write(x) { b += x; return true; }, end(x) { b += x || ''; ok(); } }; T.HANDLE({ url: '/api/events', method: 'GET', headers: {}, on() { }, socket: {} }, res); }); return JSON.parse(b); };
const at = (h, m) => Date.UTC(2026, 11, 30, h - 2, m), P = (s, h, m) => { const r = T.MIS.list.find(q => q.short === s); assert.ok(r, s); return { lat: r.lat, lon: r.lon, t: at(h, m), label: r.label, acc: r.acc }; };
const N174 = () => [P('с. Старозаводське', 21, 8), P('НЗФ', 21, 9), P('с. Олексіївка', 21, 11), P('с. Старозаводське', 21, 12), P('НЗФ', 21, 14), P("с. Кам'янське", 21, 17), P('с. Воля', 21, 18)];

test('шахед №174 із двома колами — маршрут, а не перелік', async t => {
  assert.ok(T.zigzag(N174()) >= 1, 'розвороти є'); assert.ok(!T.isList({ type: 'drone', count: 1, pts: N174() }));
  const was = T.CRS.courseOf; T.CRS.courseOf = (m, ty, pts) => { const p = pts[pts.length - 1]; return { src: 'nn', approx: true, conf: null, brg: 90, path: [[p.lat, p.lon], [p.lat, p.lon + .03]], at: p.t }; }; t.after(() => { T.CRS.courseOf = was; });
  T.TG.at = clock.t; T.ingest('ShoKudaNik', 700, clock.t, "🔴 Загроза шахедів\n🔺 21:18 с. Воля\n◻️ 21:17 с. Кам'янське\n◻️ 21:14 НЗФ\n◻️ 21:12 с. Старозаводське\n◻️ 21:11 с. Олексіївка\n◻️ 21:09 НЗФ\n◻️ 21:08 с. Старозаводське", 'web'); T.refreshEvents();
  const e = (await get()).find(q => q.type === 'drone'); assert.ok(e); assert.ok(!e.scatter, 'є лінія'); assert.strictEqual(e.course && e.course.src, 'nn', 'і курс'); assert.strictEqual(e.pts.length, 7);
});
test('переліком лишається те, де порядок невідомий: кілька шахедів, усе в одну хвилину, неможливі стрибки', () => {
  assert.ok(T.isList({ type: 'drone', count: 3, pts: N174() }), 'три шахеди в одній нитці');
  const one = N174().map(p => ({ ...p, t: at(21, 8) })); assert.ok(T.isList({ type: 'drone', count: 1, pts: one }), 'усі села в одну хвилину');
  const far = [P('с. Воля', 21, 0), P('с. Вищетарасівка', 21, 1), P('с. Воля', 21, 2), P('с. Вищетарасівка', 21, 3), P('с. Воля', 21, 4)]; assert.ok(T.isList({ type: 'drone', count: 1, pts: far }), 'туди-назад по 44 км за хвилину');
  assert.ok(T.isList({ type: 'missile', count: 1, pts: N174() }), 'ракети — як було'); assert.ok(!T.isList({ type: 'drone', count: 1, pts: N174().slice(0, 2) }));
});
test('журнал за 72 години: шахедам, записаним як перелік, лінію повернуто, справжній перелік не змінено', () => {
  T.EVLOG['a/1#0'] = { id: 'a/1#0', type: 'drone', status: 'ended', t: at(21, 18), t0: at(21, 8), srcs: ['a'], count: 1, scatter: true, mem: ['a/1#0'], pts: N174() };
  T.EVLOG['a/2#0'] = { ...T.EVLOG['a/1#0'], id: 'a/2#0', count: 3, mem: ['a/2#0'] }; T.logStitch(); assert.strictEqual(T.EVLOG['a/1#0'].scatter, false); assert.strictEqual(T.EVLOG['a/2#0'].scatter, true);
});
