'use strict';
// Уривки маршрутів у повторі за 72 год (27.12: шахеди №76 і №77). Одна ціль каналу — один запис журналу, і після перезапуску теж.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');
const NOW = Date.UTC(2026, 11, 27, 21, 40);
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }
const T = () => load(undefined, { Date: FD, exports: ['logDedupe', 'logStitch', 'numberEvents', 'km', 'plausible'] });
const at = (hm, i) => Date.UTC(2026, 11, 27, +hm.slice(0, 2) - 2, +hm.slice(3)) + 100 + i * 50;
// справжній маршрут шахеда №77 (допис ShoKudaNik/222099): між сусідніми рядками з різницею до хвилини — 12 і 19 км
const R77 = [['23:16', 'Осокорівка', 47.44067, 33.91856], ['23:16', "Мар'янське", 47.54814, 33.92213], ['23:17', 'Новосеменівка', 47.58463, 33.81384], ['23:18', '8-ма споруда, Набережне', 47.58306, 34.06528], ['23:18', 'Красне', 47.60998, 34.08045],
  ['23:18', 'Перевізські хутори, Покров', 47.62944, 34.07639], ['23:19', 'Красне', 47.60998, 34.08045], ['23:20', "Богданівський кар'єр, Покров", 47.68515, 34.10156], ['23:21', 'Гірницьке', 47.71923, 34.16011], ['23:22', 'Шахтар', 47.72951, 34.19434]]
  .map(([hm, label, lat, lon], i) => ({ lat, lon, t: at(hm, i), label, acc: 'село' }));
const rec = (id, pts, o = {}) => ({ id, type: 'drone', status: 'ended', t: pts[pts.length - 1].t, t0: pts[0].t, srcs: ['ShoKudaNik'], count: 1, num: 77, scatter: false, mem: [id], pts, ...o });
const names = e => e.pts.map(p => p.label).join(' > '), ALL = R77.map(p => p.label).join(' > ');

test('перезапуск: журнал, збережений під час польоту, не ріже маршрут на частини', () => {
  const s = T(), id = 'ShoKudaNik/222082#0'; assert.ok(!s.plausible(R77[0], R77[1], 'drone'), 'саме такий стрибок раніше різав маршрут');
  s.EVLOG = { [id]: rec(id, R77.slice(0, 8), { status: 'active' }) }; s.logDedupe(); assert.deepStrictEqual(Object.keys(s.EVLOG), [id]); assert.strictEqual(s.EVLOG[id].pts.length, 8);
  // далі сервер перечитав канал: та сама ціль, повний маршрут, загрозу завершено
  s.numberEvents([{ id: 'ShoKudaNik/222099#0', mem: [id, 'ShoKudaNik/222099#0'], type: 'drone', status: 'ended', t: NOW, count: 1, srcs: ['ShoKudaNik'], links: [], pts: R77.map(p => ({ ...p })) }]);
  assert.strictEqual(Object.keys(s.EVLOG).length, 1); const e = Object.values(s.EVLOG)[0]; assert.strictEqual(e.status, 'ended'); assert.strictEqual(names(e), ALL);
});
test('уже збережені уривки повертаються у свою ціль: і копії, і відрізані хвости, без втрати й подвоєння точок', () => {
  const s = T(), a = 'ShoKudaNik/222082#0', b = 'ShoKudaNik/221955#0', part = (k, pts) => rec(k, pts, { num: null, mem: [], status: 'active' });
  s.EVLOG = { [a]: rec(a, R77.slice()), [a + '~1']: part(a + '~1', R77.slice(1, 3)), [a + '~2']: part(a + '~2', R77.slice(3)),   // основна ціла, уривки — копії
    [b]: rec(b, R77.slice(0, 1).map(p => ({ ...p, t: p.t - 4 * 36e5 })), { num: 68 }), [b + '~1']: part(b + '~1', R77.slice(1, 3).map(p => ({ ...p, t: p.t - 4 * 36e5 }))), [b + '~2']: part(b + '~2', R77.slice(3).map(p => ({ ...p, t: p.t - 4 * 36e5 }))) };   // хвіст відрізано
  s.logDedupe(); assert.deepStrictEqual(Object.keys(s.EVLOG).sort(), [b, a].sort());
  for (const [k, n] of [[a, 77], [b, 68]]) { const e = s.EVLOG[k]; assert.strictEqual(names(e), ALL); assert.strictEqual(e.num, n); assert.strictEqual(e.status, 'ended'); assert.ok(e.pts.every((p, i) => !i || p.t >= e.pts[i - 1].t)); assert.strictEqual(e.t, e.pts[e.pts.length - 1].t); }
  const before = JSON.stringify(s.EVLOG); s.logDedupe(); assert.strictEqual(JSON.stringify(s.EVLOG), before, 'наступний перезапуск нічого не змінює');
});
test('уривок без своєї цілі лишається: нічого не стираємо', () => {
  const s = T(), k = 'ShoKudaNik/1#0~1'; s.EVLOG = { [k]: rec(k, R77.slice(3), { num: null, mem: [] }) }; s.logDedupe(); assert.strictEqual(s.EVLOG[k].pts.length, R77.length - 3);
});
