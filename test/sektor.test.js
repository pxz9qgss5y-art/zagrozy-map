'use strict';
// Сектор «Прогноз руху» (27.12, власник: «Для фпв зроби 180 градусів точніше буде»): FPV — півколо, шахед ±72°, а «летить до вас»
// і сповіщення для FPV ще й за здогадом мережі. Сторінка й сервер мають рахувати однаково.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const { load } = require('./harness');
const H = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const line = re => { const m = H.match(re); assert.ok(m, String(re)); return m[0] + '\n'; };
const cut = (a, b) => { const i = H.indexOf(a); assert.ok(i >= 0, a); return H.slice(i, H.indexOf(b, i)); };
const NOW = Date.UTC(2026, 11, 27, 18), MIN = 60000;
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
function page(me, places = []) {
  const c = vm.createContext({ Date: FD, Math, Array, PLACES: [], me: me || null, P: { places, pred: true } });
  vm.runInContext(line(/const R=Math[^\n]*/) + line(/const bearing=[^\n]*/) + line(/const angd=[^\n]*/) + line(/const kmE=[^\n]*/) + line(/const dest=[^\n]*/) +
    cut('const PRED={', '\n\n') + '\n' + cut('const SEKT=', '// Ймовірні') + cut('function tvEta', 'function drawPred') + cut('function dangerOf', '// --- великий') +
    ';Object.assign(globalThis,{SEKT,SLEN,predict,letyt,dangerOf,dest,km,conePoly})', c);
  return c;
}
const A = { lat: 47.6, lon: 34.4 };
// ціль летіла з півдня на північ і зараз у A
const ev = (c, type, o = {}) => { const a = c.dest(A, 180, type === 'fpv' ? 2 : 8); return { id: 'x', type, status: 'active', t: NOW, pts: [{ ...a, t: NOW - 3 * MIN, label: 'а', acc: 'точка' }, { ...A, t: NOW, label: 'б', acc: 'точка' }], ...o }; };

test('FPV — півколо, шахед ±72° і не далі 20 км, решта типів як були', () => {
  const c = page(); const f = c.predict(ev(c, 'fpv')), d = c.predict(ev(c, 'drone')), z = c.predict(ev(c, 'zala'));
  assert.strictEqual(f.half, 90); assert.ok(f.dist >= 4 && f.dist <= 5.01 && f.len === f.dist, String(f.dist));
  assert.strictEqual(d.half, 72); assert.strictEqual(d.len, 20); assert.ok(d.v <= 200 && d.dist <= 50.01, d.v + ' ' + d.dist);
  assert.strictEqual(z.half, 34); assert.strictEqual(z.len, z.dist);
  const poly = c.conePoly(f.last, f.brg, f.half, f.len, 36), dl = poly.slice(1).map(p => c.km(A, { lat: p[0], lon: p[1] }));
  assert.ok(Math.abs(Math.min(...dl) - f.len) < .05 && Math.abs(Math.max(...dl) - f.len) < .05); assert.ok(poly.every(p => p[0] >= A.lat - .001), 'півколо лише вперед');
});
test('шахед: «швидкість» між точками каналу не роздуває прогноз', () => {
  const c = page(), e = ev(c, 'drone'); e.pts[0].t = NOW - MIN; assert.ok(c.predict(e).v <= 200);
});
test('FPV «до вас»: збоку в межах 5 км — так; позаду — лише біля здогаду мережі; далеко попереду — ні', () => {
  const c0 = page(), at = (b, k) => { const p = c0.dest(A, b, k); return { lat: p.lat, lon: p.lon }; };
  const ask = (me, course) => { const c = page(me), e = ev(c, 'fpv', course ? { course } : {}); return !!c.predict(e).toMe; };
  assert.ok(ask(at(80, 4)), 'збоку, у півколі'); assert.ok(!ask(at(100, 4)), 'позаду півкола'); assert.ok(!ask(at(0, 8)), 'далі, ніж долетить');
  const next = [{ lb: 'а', ...at(180, 6), p: .4 }]; assert.ok(ask(at(180, 4), { next }), 'позаду, але туди показує мережа'); assert.ok(!ask(at(180, 2.9), { next: [{ lb: 'а', ...at(0, 3), p: .4 }] }));
  assert.ok(!ask(at(120, 4), { next: null })); assert.ok(!ask(at(120, 4), {}), 'немає здогаду — лише півколо');
});
test('червоне кільце FPV: у півколі до 5 км; те саме місце позаду — лише жовте за відстанню', () => {
  const c0 = page(), p = (b, k) => ({ n: 'Дім', ...c0.dest(A, b, k) });
  const lv = (pl, ty = 'fpv') => { const c = page(null, [pl]), g = c.dangerOf(ev(c, ty)); return g && g.lv; };
  assert.strictEqual(lv(p(70, 4)), 2); assert.strictEqual(lv(p(130, 4)), 1); assert.strictEqual(lv(p(130, 2)), 2, 'до 3 км — завжди червоне'); assert.strictEqual(lv(p(130, 12)), null);
});
test('сервер рахує так само: ширини ті самі, а сповіщення FPV — за півколом до 5 км або здогадом мережі', () => {
  const s = load(undefined, { Date: FD, exports: ['predictS', 'letytDo', 'SEKTS', 'FPV_KM', 'km'] }), c = page();
  assert.strictEqual(JSON.stringify(s.SEKTS), JSON.stringify(c.SEKT)); assert.strictEqual(s.FPV_KM, 5);
  const e = ev(c, 'fpv'), p = s.predictS(e), to = (b, k, x = e) => s.letytDo(x, p, c.dest(A, b, k), k);
  assert.strictEqual(p.half, 90); assert.ok(to(85, 4.9)); assert.ok(!to(95, 4)); assert.ok(!to(0, 5.5));
  const g = { ...e, course: { next: [{ lb: 'а', ...c.dest(A, 200, 5), p: .3 }] } }; assert.ok(to(200, 7, g)); assert.ok(!to(200, 9, g)); assert.ok(!to(20, 6, g));
  const d = ev(c, 'drone'), q = s.predictS(d); assert.strictEqual(q.half, 72); assert.ok(s.letytDo(d, q, c.dest(A, 70, 30), 30)); assert.ok(!s.letytDo(d, q, c.dest(A, 75, 30), 30));
  assert.strictEqual(s.predictS(ev(c, 'zala')).half, 34);
});
test('напис обіцяє не більше, ніж знаємо: FPV «може летіти», а не «рухається до вас»', () => {
  assert.match(H, /може летіти до вас/); assert.match(fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8'), / може летіти в бік: /);
  assert.ok(!/pr\.dist\*f/.test(H), 'малюємо до len, а не до розрахункової дальності');
});
