'use strict';
// Нейромережа ймовірного курсу (course.js): вчиться на перельотах, чесно мовчить, коли даних замало.
// Справжніх журналів у репозиторії немає, тож перевіряємо на штучних маршрутах із відомою закономірністю.
const test = require('node:test'), assert = require('node:assert');
const C = require('../course');
const box = { W: 33.55, N: 47.95, E: 35.0, S: 47.28 };

function rnd(seed) { let a = seed >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; }
// шахеди заходять з півдня, летять на північ, на широті ~47,6 повертають: західні — на схід, східні — на захід
function shahed(r, i, t0 = Date.UTC(2026, 11, 1)) {
  const pts = []; let p = { lat: 47.33 + r() * 0.05, lon: 34.0 + r() * 0.7 }, t = t0 + i * 3 * 3600e3;
  const turn = 47.55 + r() * 0.08, east = p.lon < 34.35;
  for (let k = 0; k < 9; k++) { pts.push({ ...p, t, label: 's' + i + '_' + k, acc: 'село' });
    const b = p.lat < turn ? (r() - 0.5) * 30 : (east ? 75 : 285) + (r() - 0.5) * 30, d = 4 + r() * 4; p = C.dest(p, b, d); t += d / 165 * 3600e3; }
  return { id: 's' + i, type: 'drone', pts, status: 'ended' };
}
function fpv(r, i) {
  const pts = []; let p = { lat: 47.5 + r() * 0.1, lon: 34.2 + r() * 0.4 }, t = Date.UTC(2026, 11, 1) + i * 1800e3;
  for (let k = 0; k < 5; k++) { pts.push({ ...p, t, label: 'f' + i + '_' + k, acc: 'вулиця' }); const d = 0.6 + r() * 1.2; p = C.dest(p, 330 + (r() - 0.5) * 40, d); t += d / 55 * 3600e3; }
  return { id: 'f' + i, type: 'fpv', pts, status: 'ended' };
}
const world = (n, seed = 5) => { const r = rnd(seed), ev = []; for (let i = 0; i < n; i++) ev.push(shahed(r, i), fpv(r, i)); return ev; };

test('приклади: той самий переліт двічі (інший id, дзеркало) — один приклад', () => {
  const ev = world(3), a = C.samplesFrom(ev), b = C.samplesFrom(ev.concat(ev.map(e => ({ ...e, id: e.id + '-дзеркало' }))));
  assert.strictEqual(Object.keys(a).length, Object.keys(b).length);
  assert.ok(Object.keys(a).length > 20);
});

test('приклади: неможливі стрибки, громади й обстріли не вчать', () => {
  const t = Date.UTC(2026, 11, 1);
  const s = C.samplesFrom([
    { id: 'a', type: 'drone', pts: [{ lat: 47.4, lon: 34.3, t, label: 'x', acc: 'село' }, { lat: 47.9, lon: 34.9, t: t + 60000, label: 'y', acc: 'село' }] },   // 60 км за хвилину
    { id: 'b', type: 'drone', pts: [{ lat: 47.4, lon: 34.3, t, label: 'x', acc: 'громада' }, { lat: 47.43, lon: 34.3, t: t + 60000, label: 'y', acc: 'село' }] },
    { id: 'c', type: 'arty', pts: [{ lat: 47.4, lon: 34.3, t, label: 'x', acc: 'село' }, { lat: 47.43, lon: 34.3, t: t + 60000, label: 'y', acc: 'село' }] }]);
  assert.strictEqual(Object.keys(s).length, 0);
});

test('замало даних — мережа не навчається і курсу не дає', () => {
  const m = C.trainModel(C.samplesFrom(world(2)), box);
  assert.strictEqual(m.net, null); assert.strictEqual(m.trusted, false); assert.match(m.stat.why, /замало/);
  assert.strictEqual(C.courseOf(m, 'drone', shahed(rnd(1), 1).pts.slice(0, 3)), null);
  assert.strictEqual(C.courseOf(null, 'drone', shahed(rnd(1), 1).pts.slice(0, 3)), null);
});

test('мережа вчить маршрути: на відкладених перельотах точніша за «далі тим самим курсом»', () => {
  const m = C.trainModel(C.samplesFrom(world(60)), box);
  assert.ok(m.trusted, JSON.stringify(m.stat));
  assert.ok(m.stat.errNN < m.stat.errKin, JSON.stringify(m.stat));
  // шахед щойно з'явився на півдні (одна точка) — мережа знає, що звідси летять на північ
  const r = rnd(77), e = shahed(r, 500);
  const c1 = C.courseOf(m, 'drone', e.pts.slice(0, 1));
  assert.ok(c1 && C.angD(c1.brg, 0) < 30, 'курс на північ: ' + JSON.stringify(c1));
  // після повороту — продовжує поворот, а не північ
  const east = e.pts[0].lon < 34.35, k = e.pts.findIndex((p, i) => i > 1 && C.angD(C.brg(e.pts[i - 1], p), east ? 75 : 285) < 25);
  if (k > 0) { const c2 = C.courseOf(m, 'drone', e.pts.slice(0, k + 1)); assert.ok(c2 && C.angD(c2.brg, east ? 75 : 285) < 35, 'курс після повороту: ' + JSON.stringify(c2)); }
  // FPV — на північний захід
  const f = C.courseOf(m, 'fpv', fpv(r, 500).pts.slice(0, 2));
  assert.ok(f && C.angD(f.brg, 330) < 30, JSON.stringify(f));
});

test('курс обмежений відстанню і не будується там, де мережа не вчилась', () => {
  const m = C.trainModel(C.samplesFrom(world(60)), box), e = shahed(rnd(9), 600);
  const c = C.courseOf(m, 'drone', e.pts.slice(0, 2));
  let len = 0; for (let i = 1; i < c.path.length; i++) len += C.km({ lat: c.path[i - 1][0], lon: c.path[i - 1][1] }, { lat: c.path[i][0], lon: c.path[i][1] });
  assert.ok(len <= 10.01, 'шахед — не далі 10 км від точки з каналу: ' + len);
  assert.deepStrictEqual(c.path[0], [+e.pts[1].lat.toFixed(5), +e.pts[1].lon.toFixed(5)], 'шлях починається в точці з каналу');
  const fc = C.courseOf(m, 'fpv', fpv(rnd(3), 600).pts.slice(0, 2));
  let fl = 0; for (let i = 1; i < fc.path.length; i++) fl += C.km({ lat: fc.path[i - 1][0], lon: fc.path[i - 1][1] }, { lat: fc.path[i][0], lon: fc.path[i][1] });
  assert.ok(fl <= 2.51, 'FPV — не далі 2,5 км: ' + fl);
  // північний захід району: там жодного навчального перельоту
  assert.strictEqual(C.courseOf(m, 'drone', [{ lat: 47.9, lon: 33.6, t: Date.now(), acc: 'село' }]), null);
  // місце відоме лише як громада — курсу немає
  assert.strictEqual(C.courseOf(m, 'drone', [{ ...e.pts[0], acc: 'громада' }]), null);
});

test('навчання однакове при однакових даних', () => {
  const s = C.samplesFrom(world(40)), a = C.trainModel(s, box), b = C.trainModel(s, box);
  assert.deepStrictEqual(a.stat.errNN, b.stat.errNN);
});
