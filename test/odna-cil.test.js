'use strict';
// Одна FPV каналу — одна ціль на карті (29.12, 20:06: №149 і її копія без номера). «Що? Куди?» і warningNK замість редагування видаляють допис і ставлять новий,
// а huevuy_mn лишив старий: місць, спільних зі свіжим маршрутом, у ньому вже не було, і карта вважала його другою FPV.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');
const D = (hm, s = 0, d = 29) => Date.UTC(2026, 11, d, +hm.slice(0, 2) - 2, +hm.slice(3), s), clock = { t: 0 };
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const EX = ['ingest', 'refreshEvents', 'posts', 'threatChains', 'CACHE_MERGE', 'CACHE_GET', 'CACHE_STATE', 'HFILE', 'EVFILE', 'NFILE', 'histDel', 'histTouch', 'HANDLE', 'logReady'];
const get = (T, url) => new Promise(ok => { const res = { writeHead() { return res; }, setHeader() { }, write() { }, end(b) { ok(JSON.parse(String(b))); } }; T.HANDLE({ url, method: 'GET', headers: {}, on() { }, socket: {} }, res); });
const start = t => { clock.t = t; return load(undefined, { Date: FD, exports: EX }); };
const J = o => JSON.parse(JSON.stringify(o));
// add: [канал, номер, текст]; del: ['канал/номер'] — так, як це бачить сервер: допис зник зі сторінки каналу
const step = (T, t, add = [], del = []) => {
  clock.t = t + 4000; for (const [ch, id, text] of add) T.ingest(ch, id, t, text, 'web');
  for (const k of del) { T.posts.delete(k); const h = T.CACHE_GET[T.HFILE]()[k]; if (h) h.del = clock.t; }
  T.histTouch(); T.refreshEvents();
};
const tick = (T, s) => { for (let i = 0; i < s; i += 5) { clock.t += 5000; T.refreshEvents(); } };
const map = async T => (await get(T, '/api/events')).filter(e => !e.nopos), act = async T => (await map(T)).filter(e => e.status !== 'ended');
const names = e => e.pts.map(p => p.label.split(/ — |,/)[0]).join(' > '), show = l => l.map(e => '№' + e.num + ' ' + names(e)).join(' | ');
const S = 'ShoKudaNik', W = 'warningNK', H = 'huevuy_mn', fpv = (...r) => '🔴 Загроза FPV\n' + r.map((x, i) => (i ? '◻️ ' : '🔺 ') + x).join('\n'), end = (...r) => '🟢 Загроза FPV\n' + r.map(x => '◻️ ' + x).join('\n');
const A = '20:04 Марганецька МТГ', B = '20:06 с. Стрюківка', C = '20:07 с. Виводове';
const one = async (T, why, route) => { const a = await act(T); assert.strictEqual(a.length, 1, why + ': ' + show(a)); assert.strictEqual(a[0].num, 1, why); if (route) assert.strictEqual(names(a[0]), route, why); return a[0]; };
const first3 = T => step(T, D('20:04', 30), [[S, 222951, fpv(A)], [W, 205382, fpv(A)], [H, 141206, fpv(A)]]);

test('третій канал лишив старий допис, а FPV уже далеко — на карті одна ціль із номером, від початку до кінця', async () => {
  const T = start(D('20:04', 20)); first3(T); await one(T, 'початок');
  // дзеркало написало раніше за основний канал, старі дописи ще стоять
  step(T, D('20:06', 13), [[W, 205383, fpv(B, A)]]); await one(T, 'дзеркало попереду'); step(T, D('20:06', 14), [[S, 222952, fpv(B, A)]]); await one(T, 'обидва');
  step(T, D('20:06', 33), [], [S + '/222951', W + '/205382']); tick(T, 40); await one(T, 'старі видалено, у huevuy_mn лишився', 'Стрюківка');
  step(T, D('20:07', 19), [[S, 222953, fpv(C, B, A)], [W, 205384, fpv(C, B, A)]]); tick(T, 60); step(T, D('20:08', 25), [], [S + '/222952', W + '/205383']); tick(T, 20);
  const e = await one(T, 'Виводове', 'Стрюківка > Виводове'); assert.deepStrictEqual([...e.srcs].sort(), [S, H, W].sort());
  step(T, D('20:09', 25), [[S, 222954, end('20:09 Впав з детонацією', C, B, A)], [W, 205385, end('20:09 Впав з детонацією', C, B, A)]]);
  assert.strictEqual((await act(T)).length, 0, 'завершення закриває ціль разом зі старим дописом'); tick(T, 60); assert.strictEqual((await act(T)).length, 0, 'і копія не оживає');
  const m = await map(T); assert.strictEqual(m.length, 1, show(m)); assert.strictEqual(m[0].endK, 'fell');
  const r = await get(T, '/api/replay?h=72'); assert.strictEqual(r.length, 1); assert.strictEqual(r[0].num, 1, 'у повторі — з номером'); assert.strictEqual(names(r[0]), 'Стрюківка > Виводове', 'і з усім маршрутом');
});
test('дописи перечитано в іншому порядку (перезапуск): старий допис третього каналу перший — усе одно одна', async () => {
  const O = start(D('20:04', 20)); first3(O); step(O, D('20:06', 14), [[S, 222952, fpv(B, A)], [W, 205383, fpv(B, A)]], [S + '/222951', W + '/205382']); tick(O, 40); const h = J(O.CACHE_GET[O.HFILE]()), ev = J(O.EVLOG), n = J(O.CACHE_GET[O.NFILE]());
  for (const saved of [true, false]) {
    const T = start(D('20:07', 0)); if (saved) T.CACHE_STATE[T.HFILE] = T.CACHE_STATE[T.EVFILE] = 'unknown';
    for (const [ch, id, t, x] of [[H, 141206, D('20:04', 31), fpv(A)], [W, 205383, D('20:06', 14), fpv(B, A)], [S, 222952, D('20:06', 14), fpv(B, A)]]) { T.ingest(ch, id, t, x, 'web'); clock.t += 1000; T.refreshEvents(); }
    assert.strictEqual((await act(T)).length, 1, 'до збереженого'); if (saved) { T.CACHE_STATE[T.HFILE] = T.CACHE_STATE[T.EVFILE] = 'ok'; T.CACHE_MERGE[T.HFILE](h); T.CACHE_MERGE[T.NFILE](n); T.CACHE_MERGE[T.EVFILE](ev); T.histTouch(); }
    tick(T, 60); await one(T, saved ? 'зі збереженим' : 'без збереженого', 'Стрюківка'); const r = await get(T, '/api/replay?h=72'); assert.strictEqual(r.length, 1, show(r)); assert.strictEqual(r[0].num, 1);
  }
});
test('третій канал лишив два старі дописи тієї самої цілі — вона одна', async () => {
  const T = start(D('20:04', 20)); first3(T);
  step(T, D('20:06', 14), [[S, 222952, fpv(B, A)], [W, 205383, fpv(B, A)], [H, 141207, fpv(B, A)]]); step(T, D('20:06', 33), [], [S + '/222951', W + '/205382']); tick(T, 120); await one(T, 'два старі', 'Стрюківка');
});
test('дві справжні FPV з однієї громади в ту саму хвилину: другу дзеркала повели раніше за основний канал — їх дві (28.12, 12:21)', async () => {
  const T = start(D('12:21', 0, 28)), G = '12:21 Марганецька МТГ', I = '12:21 с. Грушівка (Іллінка)', P = '12:32 АТП';
  step(T, D('12:21', 4, 28), [[S, 222239, fpv(G)], [W, 204669, fpv(G)], [H, 140957, fpv(G)]]);
  step(T, D('12:21', 34, 28), [[W, 204670, fpv(I, G)], [H, 140958, fpv(I, G)]]); tick(T, 120);
  let a = await act(T); assert.strictEqual(a.length, 2, show(a));
  for (let i = 0; i < 100; i++) { tick(T, 5); assert.strictEqual((await act(T)).length, 2); }
  step(T, D('12:33', 24, 28), [[S, 222241, fpv(P, I, G)], [W, 204672, fpv(P, I, G)], [H, 140960, fpv(P, I, G)]], [W + '/204670', H + '/140958']); tick(T, 100);
  a = await act(T); assert.strictEqual(a.length, 2, show(a)); assert.deepStrictEqual(a.map(e => e.num).sort(), [1, 2]);
});
test('старий допис третього каналу не ховає іншу FPV з тієї самої громади', async () => {
  const T = start(D('20:04', 20)); first3(T); step(T, D('20:06', 14), [[S, 222952, fpv(B, A)], [W, 205383, fpv(B, A)]], [S + '/222951', W + '/205382']); tick(T, 60);
  const G = '20:08 Марганецька МТГ'; step(T, D('20:08', 5), [[S, 222960, fpv(G)], [W, 205390, fpv(G)], [H, 141210, fpv(G)]]); tick(T, 100);
  const a = (await act(T)).sort((x, y) => x.num - y.num); assert.strictEqual(a.length, 2, show(a)); assert.deepStrictEqual(a.map(e => e.num), [1, 2]); assert.deepStrictEqual(a.map(names), ['Стрюківка', 'Марганецька МТГ']); assert.ok(a.every(e => e.srcs.length === 3));
  step(T, D('20:09', 25), [[S, 222961, end('20:09 Сигнал зник', B, A)], [W, 205391, end('20:09 Сигнал зник', B, A)]], [S + '/222952', W + '/205383']); tick(T, 30);
  const b = await act(T); assert.strictEqual(b.length, 1, show(b)); assert.strictEqual(b[0].num, 2, 'кінець першої не гасить другу');
});
test('поки другу FPV ведуть лише дзеркала, вона не затирає в повторі запис першої', async () => {
  const T = start(D('12:21', 0, 28)), G = '12:21 Марганецька МТГ', I = '12:21 с. Грушівка (Іллінка)', V = '12:25 с. Вищетарасівка';
  step(T, D('12:21', 4, 28), [[S, 222239, fpv(G)], [W, 204669, fpv(G)], [H, 140957, fpv(G)]]); step(T, D('12:21', 34, 28), [[W, 204670, fpv(I, G)], [H, 140958, fpv(I, G)]]); tick(T, 120);
  step(T, D('12:25', 10, 28), [[S, 222240, fpv(V, G)], [W, 204671, fpv(V, G)], [H, 140959, fpv(V, G)]], [S + '/222239', W + '/204669', H + '/140957']); tick(T, 100);
  const a = await act(T); assert.strictEqual(a.length, 2, show(a)); const m = a.find(e => e.num === 1); assert.ok(m && names(m).endsWith('Вищетарасівка'), show(a));
  const r = (await get(T, '/api/replay?h=72')).filter(e => e.num === 1); assert.strictEqual(r.length, 1); assert.ok(names(r[0]).endsWith('Вищетарасівка'), 'запис №1: ' + show(r));
});
