'use strict';
// Перезапуск сервера (29.12: після оновлення карти FPV №47 зникла з повтору за 72 год — злилась із №43). Дві нитки каналу — дві цілі назавжди.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');
const D = (hm, s = 0) => Date.UTC(2026, 11, 29, +hm.slice(0, 2) - 2, +hm.slice(3), s), clock = { t: 0 };
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const EX = ['ingest', 'refreshEvents', 'posts', 'threatChains', 'canonOf', 'logFix', 'logReady', 'CACHE_MERGE', 'CACHE_GET', 'CACHE_STATE', 'HFILE', 'EVFILE', 'handTake', 'handover', 'histDel', 'histTouch', 'channelThreads', 'ownerOf', 'HANDLE', 'handHours'];
const evs = T => new Promise(ok => { const res = { writeHead() { return res; }, setHeader() { }, write() { }, end(b) { ok(JSON.parse(String(b))); } }; T.HANDLE({ url: '/api/events', method: 'GET', headers: {}, on() { }, socket: {} }, res); });
const start = hm => { clock.t = D(hm); return load(undefined, { Date: FD, exports: EX }); };
const J = o => JSON.parse(JSON.stringify(o)), P = (ch, id, hm, s, text) => ({ ch, id, t: D(hm, s), text });
const put = (T, ...l) => { for (const p of l) T.ingest(p.ch, p.id, p.t, p.text, 'web'); T.refreshEvents(); };
const tick = (T, s) => { for (let i = 0; i < s; i += 5) { clock.t += 5000; T.refreshEvents(); } };
const names = r => r.pts.map(p => p.label.split(/ — |,/)[0]).join(' > '), recs = T => Object.values(T.EVLOG).sort((a, b) => a.t0 - b.t0);
// справжні дописи 29.12: дві FPV з Марганецької МТГ, обидві впали біля Ворошилівки з різницею 11 хвилин
const F1 = '🟢 Загроза FPV\n◻️ 09:39 Впав з детонацією\n◻️ 09:39 Ворошилівка\n◻️ 09:36 Соковий завод\n◻️ 09:35 дачі «Гірник»\n◻️ 09:27 Марганецька МТГ', F2 = '🟢 Загроза FPV\n◻️ 09:50 Впав з детонацією\n◻️ 09:50 Ворошилівка\n◻️ 09:41 25-й Елемент\n◻️ 09:38 Марганецька МТГ';
const A1 = P('ShoKudaNik', 222613, '09:39', 59, F1), W1 = P('warningNK', 205044, '09:39', 59, F1), M1 = P('huevuy_mn', 141099, '09:39', 59, F1), A2 = P('ShoKudaNik', 222627, '09:50', 40, F2), W2 = P('warningNK', 205058, '09:50', 40, F2), M2 = P('huevuy_mn', 141102, '09:50', 40, F2);
const V = 'ворошилівка';
const old = () => { const T = start('09:51'); put(T, A1, W1, M1); tick(T, 10); put(T, A2, W2, M2); tick(T, 120); return T; };
const two = T => { const r = recs(T).filter(e => e.pts.some(p => p.label.toLowerCase().includes(V))); return r; };
const check = (T, why) => { const r = two(T); assert.strictEqual(r.length, 2, why + ': ' + r.map(names).join(' | ')); assert.deepStrictEqual(r.map(e => e.num), [1, 2], why); assert.ok(names(r[0]).includes('Гірник') && !names(r[0]).includes('Елемент'), names(r[0])); assert.ok(names(r[1]).includes('Елемент') && !names(r[1]).includes('Гірник'), names(r[1])); };

test('перезапуск: сторінка каналу вже не показує перший допис, а дзеркало показує — у повторі лишаються обидві FPV', async () => {
  const S = old(); check(S, 'до перезапуску'); const h = J(S.CACHE_GET[S.HFILE]()), ev = J(S.EVLOG);
  for (const order of ['HE', 'EH']) {
    const T = start('10:56'); T.CACHE_STATE[T.HFILE] = T.CACHE_STATE[T.EVFILE] = 'unknown';
    put(T, M1, A2, W2, M2); tick(T, 25); assert.strictEqual(Object.keys(T.EVLOG).length, 0, 'поки збережене не прочитано, журнал не пишемо'); assert.ok((await evs(T)).every(e => e.num == null), 'і номерів навмання не ставимо');
    for (const x of order) { const f = x === 'H' ? T.HFILE : T.EVFILE; T.CACHE_STATE[f] = 'ok'; T.CACHE_MERGE[f](J(x === 'H' ? h : ev)); tick(T, 10); }
    check(T, 'порядок ' + order); tick(T, 300); check(T, 'за 5 хв'); assert.ok(T.posts.has('ShoKudaNik/222613'), 'допис, якого вже немає на сторінці, повернуто на карту');
    const m = (await evs(T)).filter(e => e.pts.some(p => p.label.toLowerCase().includes(V))); assert.deepStrictEqual(m.map(e => e.num).sort(), [1, 2], 'на карті теж дві');
  }
});
test('вже злитий запис ремонтується: кожна ціль повертається зі своїм маршрутом, номером і кінцем', () => {
  const S = old(), h = J(S.CACHE_GET[S.HFILE]()), [a, b] = two(S), k = a.id;
  const bad = { ...J(b), id: k, mem: [...a.mem, ...b.mem], num: 2 };   // так виглядав запис на живій карті
  const T = start('10:56'); T.CACHE_MERGE[T.HFILE](J(h)); T.CACHE_MERGE[T.EVFILE]({ [k]: bad }); tick(T, 10); check(T, 'відремонтовано'); assert.ok(two(T).every(e => e.endK === 'fell' && e.status === 'ended'));
  // і тоді, коли дописів уже немає на карті, лише в журналі
  const U = start('19:00'); U.CACHE_MERGE[U.HFILE](J(h)); U.CACHE_MERGE[U.EVFILE]({ [k]: bad }); tick(U, 10); assert.strictEqual(U.posts.size, 0); check(U, 'лише з журналу дописів');
  const s1 = JSON.stringify(recs(U)); U.logFix(); assert.strictEqual(JSON.stringify(recs(U)), s1, 'другий ремонт нічого не змінює');
});
test('без перезапуску: дві FPV, які канал повів з одного місця в ту саму хвилину, на мить стали однією — журнал їх не зливає', () => {
  const G = '🔴 Загроза FPV\n🔺 11:41 Марганецька МТГ', T = start('11:41'); clock.t = D('11:41', 10);
  put(T, P('ShoKudaNik', 1, '11:41', 7, G)); tick(T, 5); const k = T.canonOf({ id: 'ShoKudaNik/1#0' });
  // запис, що встиг забрати допис другої цілі
  put(T, P('ShoKudaNik', 2, '11:41', 16, G)); tick(T, 100); T.EVLOG[k].mem.push('ShoKudaNik/2#0', 'ShoKudaNik/4#0'); T.logFix();
  T.posts.delete('ShoKudaNik/1'); put(T, P('ShoKudaNik', 3, '11:42', 31, '🔴 Загроза FPV\n🔺 11:42 дачі «Гігант»\n◻️ 11:41 Марганецька МТГ')); T.histDel('ShoKudaNik', new Set([2, 3]), 0, 99); T.histTouch(); tick(T, 20);
  T.posts.delete('ShoKudaNik/2'); put(T, P('ShoKudaNik', 4, '11:43', 48, '🟢 Загроза FPV\n◻️ 11:43 Впав\n◻️ 11:43 25-й Елемент\n◻️ 11:41 Марганецька МТГ')); T.histDel('ShoKudaNik', new Set([3, 4]), 0, 99); T.histTouch(); tick(T, 200);
  const r = recs(T); assert.strictEqual(r.length, 2, r.map(names).join(' | ')); assert.deepStrictEqual(r.map(e => e.num).sort(), [1, 2]);
  const p = r.map(e => new Set(e.mem.map(x => x.split('#')[0]))); assert.ok(![...p[0]].some(x => p[1].has(x)), 'спільних дописів у записів немає');
});
test('два записи однієї нитки стають одним: лишається повніший', () => {
  const S = old(), h = J(S.CACHE_GET[S.HFILE]()), [a, b] = two(S), dup = { ...J(a), id: 'warningNK/205044#0', mem: ['warningNK/205044#0'], pts: a.pts.slice(0, 1).map(p => ({ ...p, t: p.t - 60000, label: p.label + ' (рання)' })) };
  const T = start('19:00'); T.CACHE_MERGE[T.HFILE](h); T.CACHE_MERGE[T.EVFILE]({ [a.id]: J(a), [b.id]: J(b), [dup.id]: dup }); tick(T, 10); check(T, 'без дубліката'); assert.strictEqual(recs(T).length, 2);
});
test('новий сервер бере журнал у попереднього: ті самі цілі й номери з першої секунди, прибраний допис не повертається', async () => {
  const S = old(); S.posts.delete('warningNK/205044'); S.histDel('warningNK', new Set([205058]), 205000, 205060); const H = S.CACHE_GET[S.HFILE](), list = Object.entries(H).map(([post, v]) => ({ post, time: 'x', ...v }));
  const T = start('10:56'); T.CACHE_STATE[T.HFILE] = T.CACHE_STATE[T.EVFILE] = 'unknown'; let url = '';
  const n = await T.handover('https://karta', async u => { url = u; return { ok: true, json: async () => J(list).concat([null, { post: '../x', t: 1, text: '' }, { post: 'a/1', t: 'x', text: 'y' }]) }; });
  assert.strictEqual(url, 'https://karta/api/history?h=14', 'від київської півночі (11 год) і ще 3'); assert.strictEqual(n, 6); assert.ok(T.posts.has('ShoKudaNik/222613')); assert.ok(!T.posts.has('warningNK/205044'), 'канал його прибрав');
  T.refreshEvents(); const ev = (await evs(T)); assert.deepStrictEqual(ev.map(e => e.num).sort(), [1, 2]); assert.ok(!T.logReady(), 'журнал цілей ще чекає на збережений');
  const H2 = T.CACHE_GET[T.HFILE](); assert.strictEqual(H2['ShoKudaNik/222613'].at, H['ShoKudaNik/222613'].at, 'коли допис побачено вперше — як у попереднього'); assert.ok(H2['ShoKudaNik/222613'].time === undefined);
  // далі — старіше збережене: новіше воно не затирає
  T.CACHE_STATE[T.HFILE] = 'ok'; T.CACHE_MERGE[T.HFILE]({ 'ShoKudaNik/222613': { ...J(H['ShoKudaNik/222613']), text: 'старе' } }); assert.strictEqual(T.CACHE_GET[T.HFILE]()['ShoKudaNik/222613'].text, F1);
});
test('попереднього сервера немає — запускаємось як раніше', async () => {
  const T = start('10:56');
  for (const f of [async () => { throw new Error('немає'); }, async () => ({ ok: false, status: 502 }), async () => ({ ok: true, json: async () => { throw new Error('не JSON'); } }), async () => ({ ok: true, json: async () => ({ x: 1 }) })]) assert.strictEqual(await T.handover('https://karta', f), 0);
  assert.strictEqual(await T.handover(undefined), 0); assert.strictEqual(T.posts.size, 0);
});
test('допис перечитали, бо доповнилась база місць: коли його побачено вперше, не змінюється', () => {
  const T = start('09:40'); put(T, A1); const at = T.CACHE_GET[T.HFILE]()['ShoKudaNik/222613'].at; clock.t += 30 * 60000; T.posts.get('ShoKudaNik/222613').dirty = true; put(T, A1); assert.strictEqual(T.CACHE_GET[T.HFILE]()['ShoKudaNik/222613'].at, at);
  put(T, { ...A1, text: F1 + '\n◻️ 09:26 Марганець' }); assert.strictEqual(T.CACHE_GET[T.HFILE]()['ShoKudaNik/222613'].at, clock.t, 'виправлений допис — новий час');
});
test('у попереднього сервера беремо лише сьогоднішнє: решту 72 год читаємо зі збереженого, і доти журнал цілей не чіпаємо', () => {
  const T = start('10:56'), at = (d, h, m = 0) => Date.UTC(2026, 11, d, h - 2, m); assert.strictEqual(T.handHours(at(29, 0, 5)), 4); assert.strictEqual(T.handHours(at(29, 12, 43)), 16); assert.strictEqual(T.handHours(at(29, 23, 59)), 27);
  const S = old(), H = S.CACHE_GET[S.HFILE](), list = Object.entries(H).map(([post, v]) => ({ post, ...v })); clock.t = D('10:56'); T.CACHE_STATE[T.HFILE] = T.CACHE_STATE[T.EVFILE] = 'unknown';
  T.handTake(J(list)); tick(T, 60); assert.strictEqual(Object.keys(T.EVLOG).length, 0); T.CACHE_STATE[T.EVFILE] = 'ok'; T.CACHE_MERGE[T.EVFILE](J(S.EVLOG)); tick(T, 10); assert.ok(!T.logReady(), 'дописів за всі 72 год ще немає'); T.CACHE_STATE[T.HFILE] = 'ok'; T.CACHE_MERGE[T.HFILE](J(H)); tick(T, 10); check(T, 'усе прочитано');
});
