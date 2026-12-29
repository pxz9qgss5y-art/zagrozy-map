'use strict';
// Календар активності. 29.12: після кожного перезапуску день три доби тому меншав (26.12: 55 → 18 → 15 цілей), бо журнал дописів (72 год) покривав уже лише його вечір.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');
const H = 3600e3, D = (d, hm) => Date.UTC(2026, 10, d, +hm.slice(0, 2) - 2, +hm.slice(3)), clock = { t: 0 };   // листопад: без відновлених днів і вже зимовий час
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const EX = ['thDaystat', 'CACHE_MERGE', 'CACHE_GET', 'HFILE', 'EVFILE', 'DSFILE', 'isoDay', 'HANDLE', 'TG'], J = o => JSON.parse(JSON.stringify(o));
// по одній FPV щогодини, чотири доби: 10–13 листопада
const HIST = {}, EV = {};
for (let i = 0; i < 96; i++) { const t = D(10, '00:05') + i * H, hm = String(i % 24).padStart(2, '0') + ':05', id = 'ShoKudaNik/' + (1000 + i * 3), text = '🟢 Загроза FPV\n◻️ ' + hm + ' Нікополь';
  HIST[id] = { t, text, at: t, dbg: [], route: [{ type: 'fpv', end: true, pts: [['Нікополь', 'місто', 47.57, 34.39]] }] };
  EV[id + '#0'] = { id: id + '#0', type: 'fpv', status: 'ended', t, t0: t, count: 1, num: i % 24 + 1, mem: [id + '#0'], pts: [{ lat: 47.57, lon: 34.39, label: 'Нікополь', acc: 'місто', t }] }; }
const win = o => Object.fromEntries(Object.entries(o).filter(([, x]) => x.t <= clock.t && x.t > clock.t - 72 * H).map(([k, v]) => [k, J(v)]));
const wait = async () => { for (let i = 0; i < 30; i++) await new Promise(r => setImmediate(r)); };
const days = T => Object.fromEntries(Object.entries(T.CACHE_GET[T.DSFILE]()).map(([k, v]) => [k.slice(8), v.n]));
// запуск сервера в мить t зі збереженим календарем ds, як на Render: усе бере зі збереженого
async function run(t, ds, more = {}) { clock.t = t; const T = load(undefined, { Date: FD, exports: EX, files: { 'nums.json': {}, 'history.json': win(HIST), 'evlog.json': win(EV), 'daystat.json': J(ds || {}), ...more } }); T.TG.ok = true; await wait(); T.thDaystat(); return T; }

test('перезапуски не обрізають день, який журнал дописів покриває вже не весь', async () => {
  let T = await run(D(12, '23:50')), ds = T.CACHE_GET[T.DSFILE](); assert.deepStrictEqual(days(T), { 10: 24, 11: 24, 12: 24 });
  for (const hm of ['00:30', '09:00', '16:44', '18:09', '20:32', '23:55']) { T = await run(D(13, hm), ds); ds = T.CACHE_GET[T.DSFILE](); assert.strictEqual(days(T)['10'], 24, 'після перезапуску о ' + hm); assert.strictEqual(ds['2026-11-10'].h.join(), Array(24).fill(1).join()); }
  assert.deepStrictEqual(days(T), { 10: 24, 11: 24, 12: 24, 13: 24 });
});
test('сьогоднішній день після перезапуску рахується далі й не подвоюється', async () => {
  let T = await run(D(13, '12:30')); assert.strictEqual(days(T)['13'], 13); T = await run(D(13, '15:30'), T.CACHE_GET[T.DSFILE]()); assert.strictEqual(days(T)['13'], 16);
});
test('збережений календар прийшов пізніше за журнал дописів: повний день перемагає неповний', async () => {
  const S = await run(D(12, '23:50')), ds = J(S.CACHE_GET[S.DSFILE]()), T = await run(D(13, '20:00')); assert.ok(days(T)['10'] < 24, 'лише вечір');
  T.CACHE_MERGE[T.DSFILE](J(ds)); assert.strictEqual(days(T)['10'], 24); T.thDaystat(); assert.deepStrictEqual(days(T), { 10: 24, 11: 24, 12: 24, 13: 20 });
});
test('дні, зіпсовані раніше, беремо з kalendar.json: менший стає повним, завищений — справжнім, повніший за відновлений лишається', async () => {
  const d = (n, x) => ({ n, ty: { fpv: n }, h: Array(24).fill(0).map((_, i) => i === 9 ? n : 0), ...x }), files = { 'kalendar.json': { days: { '2026-11-02': d(155, { fix: 1 }), '2026-11-03': d(18), '2026-11-04': d(77), '2026-11-05': d(12) } } };
  const T = await run(D(12, '20:00'), { '2026-11-02': d(243, { v: 3 }), '2026-11-03': d(1, { v: 3 }), '2026-11-04': d(79, { v: 3 }) }, files);
  const r = days(T); assert.deepStrictEqual([r['02'], r['03'], r['04'], r['05']], [155, 18, 79, 12]);
  const U = await run(D(13, '20:00'), T.CACHE_GET[T.DSFILE](), files); assert.deepStrictEqual(['02', '03', '04', '05'].map(k => days(U)[k]), [155, 18, 79, 12], 'і після ще одного перезапуску');
  const out = await new Promise(ok => { const res = { writeHead() { return res; }, setHeader() { }, write() { }, end(b) { ok(JSON.parse(String(b))); } }; U.HANDLE({ url: '/api/days?d=35', method: 'GET', headers: {}, on() { }, socket: {} }, res); });
  assert.deepStrictEqual(Object.keys(out[0]).sort(), ['day', 'h', 'n', 'ty'], 'службові поля людям не віддаємо');
});
test('справжній kalendar.json: суми сходяться, 24 грудня — 18 цілей, а не одна', () => {
  const o = require('../kalendar.json').days; for (const [k, x] of Object.entries(o)) { assert.strictEqual(x.h.length, 24); assert.strictEqual(x.h.reduce((a, b) => a + b), x.n, k); assert.strictEqual(Object.values(x.ty).reduce((a, b) => a + b), x.n, k); }
  assert.strictEqual(o['2026-12-24'].n, 18); assert.strictEqual(o['2026-12-23'].fix, 1);
});
