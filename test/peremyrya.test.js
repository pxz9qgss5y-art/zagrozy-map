'use strict';
// Перемир'я: відлік закінчується сам, число порушень чесне (одна ціль — один раз, без сумнівного, без «0» замість «не знаю»), а рядок не заважає карті.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const { load } = require('./harness'), PM = require('../peremyrya');
const root = path.join(__dirname, '..'), MIN = 60000, HOUR = 3600e3, H = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8'), JS = fs.readFileSync(path.join(root, 'public', 'peremyrya.js'), 'utf8');
const CONF = { on: true, from: '2026-12-23T23:00:00+02:00', to: '2026-12-25T23:00:00+02:00', channel: 'ShoKudaNik', pislia: 12 }, A = Date.parse(CONF.from), Z = Date.parse(CONF.to);
const at = (hm, d = 23) => Date.parse(`2026-12-${d}T${hm}:00+02:00`);
const T = load(undefined, { exports: ['itemTime', 'PEREM', 'peremSeen', 'HIST', 'HFILE', 'CACHE_STATE', 'HANDLE', 'histNote', 'PAGE_VERSION', 'chStat', 'evVer'] });
const rowTime = (hm, t) => T.itemTime(t, +hm.slice(0, 2), +hm.slice(3, 5));
const cnt = (P, now) => PM.count(P.map(([id, t, text, gone]) => [id, { t, text, gone }]), { from: A, to: Z, now, rowTime });

const NOW_CONF = JSON.parse(fs.readFileSync(path.join(root, 'peremyrya.json'), 'utf8')), A2 = Date.parse(NOW_CONF.from), Z2 = Date.parse(NOW_CONF.to);   // теперішнє перемир'я; решта тестів — на різдвяних дописах
test('налаштування: початок і кінець — слова власника, 30.12 23:01 – 1.01 23:01 за Києвом; кінець сам вимикає відлік; різдвяне лишилось', () => {
  assert.strictEqual(new Date(A2).toISOString(), '2026-12-30T21:01:00.000Z'); assert.strictEqual(new Date(Z2).toISOString(), '2027-01-01T21:01:00.000Z'); assert.strictEqual(NOW_CONF.on, true); assert.strictEqual(NOW_CONF.channel, 'ShoKudaNik');
  assert.deepStrictEqual(NOW_CONF.bulo.map(b => [Date.parse(b.from), Date.parse(b.to)]), [[A, Z]]); assert.ok(NOW_CONF.stan && NOW_CONF.stan !== 'peremyrya-stan.json', 'підсумок Різдва не затираємо');
  const n = PM.create({ conf: NOW_CONF, posts: () => [], fresh: () => true, rowTime }); assert.strictEqual(n.view(A2 - 1), null); assert.strictEqual(n.view(A2).to, Z2); assert.ok(n.view(Z2 + 11 * HOUR)); assert.strictEqual(n.view(Z2 + 12 * HOUR), null);
  const c = { ...NOW_CONF, from: CONF.from, to: CONF.to }; assert.strictEqual(Z - A, 48 * HOUR);
  const mk = o => PM.create({ conf: { ...c, ...o }, posts: () => [], fresh: () => true, rowTime });
  const p = mk(); assert.strictEqual(p.view(A - 1), null); assert.strictEqual(p.view(A).n, 0); assert.ok(p.view(Z + HOUR), 'підсумок ще видно'); assert.strictEqual(p.view(Z + 12 * HOUR), null, 'далі рядка немає');
  assert.strictEqual(mk({ on: false }).view(A + HOUR), null); assert.strictEqual(mk({ from: '' }).view(A + HOUR), null, 'без дат нічого не показуємо');
});
test('одна ціль — одне порушення, скільки б разів канал її не оновлював', () => {
  const g = at('23:12'), P = [
    [1, at('23:10'), '🔴 Загроза FPV\n🔺 23:10 Марганецька МТГ', at('23:12')],
    [2, at('23:12'), '🔴 Загроза FPV\n🔺 23:12 с. Добра Надія\n◻️ 23:10 Марганецька МТГ', at('23:14')],
    [3, at('23:14'), '🟢 Загроза FPV\n◻️ 23:14 Впав з детонацією\n◻️ 23:12 с. Добра Надія\n◻️ 23:10 Марганецька МТГ']];
  assert.strictEqual(cnt(P.slice(0, 1).map(x => x.slice(0, 3)), at('23:11')).n, 1, 'рахується, щойно канал написав');
  assert.strictEqual(cnt([P[0].slice(0, 3), P[1].slice(0, 3)], g + 5000).n, 1, 'старий допис ще не прибрано'); assert.strictEqual(cnt([P[0]], g + 5000).n, 1, 'старий прибрано, нового ще немає');
  const r = cnt(P, at('23:30')); assert.strictEqual(r.n, 1); assert.deepStrictEqual(r.by, { fpv: 1 }); assert.deepStrictEqual(r.list.map(x => [x.t, x.place, x.end, x.live]), [[at('23:10'), 'с. Добра Надія', 'Впав з детонацією', false]]);
});
test('дві цілі, що стартували тієї ж хвилини, — два порушення', () => {
  const a = '🔴 Загроза FPV\n🔺 23:10 Марганецька МТГ', r = cnt([[1, at('23:10'), a], [2, at('23:10'), a]], at('23:15')); assert.strictEqual(r.n, 2);
  assert.strictEqual(cnt([[1, at('23:10'), '🟢 Загроза FPV\n◻️ 23:11 Впав\n◻️ 23:10 Марганецька МТГ'], [2, at('23:12'), '🟢 Загроза FPV\n◻️ 23:12 Впав в акваторії\n◻️ 23:10 Марганецька МТГ']], at('23:15')).n, 2);
});
test('видалення, якого сервер не помітив, не дає другого порушення', () => {
  assert.strictEqual(cnt([[1, at('23:10'), '🔴 Загроза FPV\n🔺 23:10 Марганецька МТГ'], [2, at('23:14'), '🟢 Загроза FPV\n◻️ 23:14 Впав\n◻️ 23:10 Марганецька МТГ']], at('23:50')).n, 1);
});
test('ціль, що вилетіла до початку, не рахується, навіть якщо впала вже під час перемир\'я; після кінця — так само', () => {
  const p = [221077, at('23:05'), '🟢 Загроза FPV\n◻️ 23:05 Сигнал зник\n◻️ 22:56 сади «Дніпро»\n◻️ 22:51 Новопавлівка\n◻️ 22:45 Нікополь']; assert.strictEqual(cnt([p], at('23:30')).n, 0);
  const f = (a, b, d) => [1, at(b, d), `🟢 Загроза FPV\n◻️ ${b} Впав\n◻️ ${a} Нікополь`]; assert.strictEqual(cnt([f('22:59', '23:03', 23)], at('23:30')).n, 0); assert.strictEqual(cnt([f('23:00', '23:03', 23)], at('23:30')).n, 1);
  assert.strictEqual(cnt([f('22:58', '23:04', 25)], at('23:30', 25)).n, 1); assert.strictEqual(cnt([f('23:00', '23:04', 25)], at('23:30', 25)).n, 0);
  assert.strictEqual(cnt([[1, at('00:04', 24), '🟢 Загроза FPV\n◻️ 00:04 Впав\n◻️ 23:58 Нікополь']], at('00:30', 24)).list[0].t, at('23:58'), 'час через північ');
});
test('що рахуємо й чого ні', () => {
  const one = (text, o = {}) => cnt([[1, at('23:20'), text, o.gone]], o.now || at('23:40'));
  for (const [x, k] of [['🟢 Загроза шахедів\n◻️ 23:20 Відбій загрози\n◻️ 23:19 Транзит в напрямку м. Запоріжжя\n◻️ 23:15 Нікополь', 'drone'], ['🟢 Артобстріл\n◻️ 23:19 Відбій загрози\n◻️ 23:11 Переїзд\n◻️ 23:11 Нікополь', 'arty'], ['🔴 Артобстріл\nВихід артилерії', 'arty'], ['🔴 Загроза КАБ\n🔺 23:18 с. Покровське', 'kab'], ['🔴 Загроза ракет\n🔺 23:18 Нікополь', 'missile'], ['🔴 Загроза балістики\n🔺 23:18 Нікополь', 'missile']]) assert.deepStrictEqual(one(x).by, { [k]: 1 }, x);
  for (const x of ['🟠 23:19 Увага! Потенційна загроза застосування ворожої артилерії!', '🟠Увага! Потенційна загроза застосування ворожої ФАБ!\nс. Покровське', '🔴 23:15 Артдуель, пройдіть в найближче укриття!', '🔵🟡 Працюють наші', '🟢 Небо чисте', '📝 Оперативна інформація про обстріли Нікополя та Нікопольського району за минулу ніч та день:\n▪️зазнав 72 атаки FPV', 'Сьогодні о 23:00 нібито має розпочатися перемир’я.', 'Збір коштів на передавач для FPV-дронів\n23:10 ціль 50 000']) { const r = one(x); assert.strictEqual(r.n + r.doubt, 0, x); }
  for (const x of ['🔴 Загроза БпЛА\n🔺 23:18 Нікополь', '🔴 Загроза розвідувального БпЛА\n🔺 23:18 Нікополь', '🔴 Загроза: Орлан\n🔺 23:18 Нікополь']) { const r = one(x); assert.deepStrictEqual([r.n, r.doubt], [0, 1], 'сумнівне — окремо: ' + x); }
  assert.strictEqual(one('🔴 Загроза FPV\n🔺 23:19 Нікополь', { gone: at('23:25') }).n, 0, 'канал сам прибрав загрозу без продовження');
});
test('сервер: видалені дописи помічає лише в межах прочитаного; число є тільки після журналу й каналу, а не «0»', () => {
  const real = Date.now; const now = Date.now(); if (!T.PEREM.live(now) ) return;   // після перемир'я перевіряти нічого
  assert.ok(real); T.CACHE_STATE[T.HFILE] = 'unknown'; assert.strictEqual(T.PEREM.view(now).n, null, 'журнал не завантажено');
  T.CACHE_STATE[T.HFILE] = 'ok'; for (const id of [1, 2, 3, 4]) T.HIST['ShoKudaNik/' + id] = { t: now, text: 'x' }; T.HIST['warningNK/2'] = { t: now, text: 'x' };
  assert.strictEqual(T.PEREM.view(now + 6000).n, null, 'канал ще не звірено'); T.peremSeen('ShoKudaNik', new Set([1, 3]), 1, 3);
  assert.deepStrictEqual([1, 2, 3, 4].map(i => !!T.HIST['ShoKudaNik/' + i].gone), [false, true, false, false]); assert.ok(!T.HIST['warningNK/2'].gone); assert.strictEqual(T.PEREM.view(now + 12000).n, 0);
  T.chStat.ShoKudaNik = { ok: true, at: now, posts: 0 }; assert.strictEqual(T.evVer, 0, 'цілей від запуску ще не було');
  assert.strictEqual(T.PEREM.view(now + 12000).ok, true, 'після перезапуску в спокійну ніч — «0», а не «≥ 0»'); delete T.chStat.ShoKudaNik; assert.strictEqual(T.PEREM.view(now + 12000).ok, false, 'канал не читається — «≥»');
  T.peremSeen('ShoKudaNik', new Set([1, 2, 3]), 0, 4); assert.ok(!T.HIST['ShoKudaNik/2'].gone, 'допис знову видно');
  for (const k of Object.keys(T.HIST)) delete T.HIST[k];
});
test('новорічне: ціль, що стартувала о 22:55 і впала о 23:01, — ні; старт о 23:01 — так; через опівніч і Новий рік час правильний', () => {
  const k = (d, hm) => Date.parse(d + 'T' + hm + ':00+02:00'), c = (P, now) => PM.count(P.map(([id, t, text, gone]) => [id, { t, text, gone }]), { from: A2, to: Z2, now, rowTime }), D = '2026-12-30', E = '2026-12-31', J = '2027-01-01', now = k(E, '08:00');
  const P = [[1, k(D, '23:01') + 44e3, '🟢 Загроза FPV\n◻️ 23:01 Впав з детонацією\n◻️ 22:58 Соковий завод\n◻️ 22:55 Марганецька МТГ'], [2, k(D, '23:01') + 46e3, '🔴 Загроза FPV\n🔺 23:01 Марганецька МТГ'],
    [3, k(D, '23:14'), '🟢 Загроза FPV\n◻️ 23:14 Сигнал зник\n◻️ 23:07 с. Добра Надія\n◻️ 23:01 Марганецька МТГ'], [4, k(E, '00:39'), '🟢 Загроза FPV\n◻️ 00:39 Впав\n◻️ 00:27 с. Стрюківка\n◻️ 00:22 Мирівська СТГ'], [5, k(E, '05:00'), '🟢 Небо чисте']];
  assert.deepStrictEqual(c(P, now).list.map(x => [x.id, x.t]), [[3, k(D, '23:01')], [4, k(E, '00:22')]]);
  const f = (id, d, a, b, d2 = d) => [id, k(d2, b), `🟢 Загроза FPV\n◻️ ${b} Впав\n◻️ ${a} Нікополь`]; assert.deepStrictEqual(c([f(6, E, '23:58', '00:04', J), f(7, J, '23:00', '23:05'), f(8, J, '23:01', '23:06')], k(J, '23:30')).list.map(x => [x.id, x.t]), [[6, k(E, '23:58')], [7, k(J, '23:00')]]);
});
test('допис, який канал прибрав до увімкнення відліку (del), не рахується: загрозу скасовано', () => {
  const now = Date.now(); if (!T.PEREM.live(now) || now < A2 + HOUR) return; const t = now - 20 * MIN, hm = new Date(t).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' }), text = '🔴 Загроза FPV\n🔺 ' + hm + ' Нікополь';
  T.CACHE_STATE[T.HFILE] = 'ok'; T.HIST['ShoKudaNik/11'] = { t, text, del: now - 10 * MIN }; T.HIST['ShoKudaNik/12'] = { t, text: text.replace('Нікополь', 'с. Покровське') }; T.peremSeen('ShoKudaNik', new Set([13, 14]), 13, 14);
  const r = T.PEREM.full(now + 30000); assert.deepStrictEqual(r.list.map(x => x.id), [12]); for (const k of Object.keys(T.HIST)) delete T.HIST[k];
});
test('сервер віддає відлік у /api/status і список у /api/peremyrya', () => {
  const get = url => { let b; T.HANDLE({ url, method: 'GET', headers: {}, socket: {} }, { writeHead() { }, end(x) { b = x; } }); return JSON.parse(b); }; const s = get('/api/status'); assert.ok('peremyrya' in s); if (T.PEREM.live(Date.now())) { assert.strictEqual(s.peremyrya.to, Z2); assert.ok(Array.isArray(get('/api/peremyrya').list)); }
});

// ---------- сторінка ----------
function page(status, clock) {
  const els = {}, mk = q => { const cl = new Set(), e = { q, hidden: false, textContent: '', innerHTML: '', className: '', style: {}, kids: [], classList: { add: x => cl.add(x), remove: x => cl.delete(x), contains: x => cl.has(x), toggle: (x, v) => { v ? cl.add(x) : cl.delete(x); } }, before(x) { e.prev = x; }, appendChild(x) { e.kids.push(x); }, querySelector: s => $(q + ' ' + s) }; return e; };
  const $ = q => els[q] || (els[q] = mk(q)), tm = [];
  class D extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
  const c = { $, Date: D, Math, Object, String, isFinite, console, TZ: 'Europe/Kyiv', esc: s => String(s ?? '').replace(/[&<>"]/g, x => '&#' + x.charCodeAt() + ';'), hm: t => new Date(t).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Kyiv' }), plural: (n, a, b, z) => n === 1 ? a : n > 1 && n < 5 ? b : z, setInterval: f => tm.push(f), fetch: async () => ({ ok: true, json: async () => c.api }), document: { hidden: false, head: mk('head'), body: mk('body'), createElement: t => mk('new-' + t + Object.keys(els).length + Math.random()) } };
  c.window = c; c.__st = status; vm.createContext(c); vm.runInContext(JS, c); return { c, $, el: els['#askCard'].prev, tick: s => { if (s) c.__st = s; tm.forEach(f => f()); }, txt: () => [$('#trcT').textContent, $('#trcL').textContent, $('#trcN').textContent, $('#trcW').textContent] };
}
const st = (now, n, o = {}) => ({ now, peremyrya: { from: A, to: Z, until: Z + 12 * HOUR, n, ok: true, ...o } });
test('рядок: відлік іде за годинником сервера, сам переходить у підсумок і сам зникає', () => {
  const clock = { t: A + 5 * MIN - 3 * HOUR }, p = page(st(A + 5 * MIN, 3), clock); assert.ok(!p.el.hidden); assert.deepStrictEqual(p.txt().slice(0, 3), ['47:55:00', 'до кінця перемир’я', '3'], 'телефон із хибним годинником');
  clock.t += 61000; p.tick(); assert.strictEqual(p.txt()[0], '47:53:59'); clock.t = Z - 3 * HOUR - 1000; p.tick(st(Z - 1000, 3)); assert.strictEqual(p.txt()[0], '00:00:01');
  clock.t += 1000; p.tick(); assert.deepStrictEqual(p.txt().slice(0, 3), ['', 'Перемир’я закінчилось', '3']); clock.t += 12 * HOUR; p.tick(); assert.ok(p.el.hidden);
  const q = page({ now: A - MIN, peremyrya: null }, { t: A - MIN }); assert.ok(q.el.hidden, 'немає перемир\'я — немає рядка');
});
test('рядок чесний: немає числа — не «0», канал не читається чи немає зв\'язку — «≥»', () => {
  const clock = { t: A + HOUR }, p = page(st(A + HOUR, null), clock); assert.strictEqual(p.txt()[2], '…'); p.tick(st(clock.t, 4)); assert.strictEqual(p.txt()[2], '4');
  p.tick(st(clock.t, null)); assert.strictEqual(p.txt()[2], '4', 'сервер перезапустився — тримаємо останнє'); p.tick(st(clock.t, 5, { ok: false })); assert.strictEqual(p.txt()[2], '≥ 5');
  p.tick(st(clock.t, 5)); clock.t += 80000; p.tick(); assert.strictEqual(p.txt()[2], '≥ 5');
});
test('ніщо не каже, що безпечно: застереження видно завжди, зеленого немає', async () => {
  const clock = { t: A + HOUR }, p = page(st(A + HOUR, 1), clock); assert.match(p.txt()[3], /Небезпека лишається: не ігноруйте тривог/); assert.doesNotMatch(JS.replace(/\/\/.*/g, ''), /спокійн|безпечн|--calm|#2fd27a|#3ddc84|тихо/i);
  p.c.api = { from: A, to: Z, n: 2, ok: true, channel: 'ShoKudaNik', by: { fpv: 1, arty: 1 }, doubt: 1, list: [{ id: 1, t: at('23:10'), kind: 'fpv', place: '<img src=x>', end: 'Впав', live: false }, { id: 2, t: at('23:40'), kind: 'arty', place: 'Нікополь', end: '', live: true }] };
  await p.el.onclick(); const h = p.$('#trcB').innerHTML; assert.ok(!h.includes('<img')); assert.match(h, /Небезпека лишається/); assert.match(h, /23:40.*Артобстріл · Нікополь.*загроза триває.*23:10/s); assert.match(h, /лише Нікопольщина/); assert.match(h, /розвідників \(зараз таких 1\)/);
});
test('рядок не закриває карти: він у панелі між лічильником загроз і списком, а не поверх; у перегляді минулого його немає', () => {
  const css = JS.slice(JS.indexOf('css.textContent'), JS.indexOf('document.head.appendChild')), own = css.match(/#trc\{[^}]*\}/)[0]; assert.doesNotMatch(css, /position:(fixed|absolute|sticky)|z-index/); assert.match(own, /flex:none/); assert.match(css, /body\.replay #trc\{display:none\}/);
  const list = H.slice(H.indexOf('id="vList"'), H.indexOf('id="vDet"')); assert.ok(list.indexOf('id="cnt"') < list.indexOf('id="askCard"') && list.indexOf('id="askCard"') < list.indexOf('id="list"')); assert.ok(H.indexOf('src="merezhi.js"') < H.indexOf('src="peremyrya.js"'));
  for (const x of ['#lvl', '#hud', '#chips', '#banner', 'drawLevel', 'pushSync', 'sendPush', 'Notification']) assert.ok(!JS.includes(x), 'не чіпає ' + x);
});
