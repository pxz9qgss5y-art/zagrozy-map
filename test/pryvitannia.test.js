'use strict';
// Новорічне привітання: слова не обрізаються, одне на людину навіть після перезапуску, загроза завжди важливіша, загрозливі сповіщення ті самі.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const { load } = require('./harness'), PR = require('../prohannia');
const root = path.join(__dirname, '..'), MIN = 60000, V = JSON.parse(fs.readFileSync(path.join(root, 'public', 'vitannia.json'), 'utf8'));
const T0 = Date.UTC(2026, 11, 31, 17, 10), CONF = { ...V, on: true, tryvoha: false, rounds: undefined, lateTo: '2026-12-31T20:00:00Z', from: new Date(T0).toISOString() };   // 19:10 у Києві
const HOME = { n: 'Дім', lat: 47.57, lon: 34.39, r: 3 }, NEAR = { lat: 47.60, lon: 34.41 }, FAR = { lat: 47.65, lon: 34.95 };
const ev = (p, o = {}) => ({ id: 'e', type: 'fpv', status: 'active', t: T0, pts: p ? [{ ...p, label: 'т' }] : [], ...o });
const kyiv = t => +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', hourCycle: 'h23' }).format(t);
function make(o = {}) {
  const sent = [], saved = [], d = { conf: CONF, evs: [], subs: { a: { at0: 1, prefs: { places: [HOME] } } }, ok: true, air: false, st: null, res: {}, ...o };
  const A = PR.create({ conf: d.conf, events: () => d.evs, subs: () => d.subs, send: async (id, m, ttl) => { sent.push([id, m, ttl]); if (d.onSend) d.onSend(id); return d.res[id] !== false; }, healthy: () => d.ok, airAlert: () => d.air, hour: kyiv, load: async () => d.st, save: async s => { saved.push(JSON.parse(JSON.stringify(s))); } });
  return { A, d, sent, saved };
}
test('слова ті, які погодив власник: чотири рядки, порожній, прохання; у сповіщенні й на карті одні й ті самі', async () => {
  const [g, p] = V.body.split('\n\n'); assert.strictEqual(V.title, 'З Новим 2027 роком!'); assert.strictEqual(g.split('\n').length, 4); assert.match(p, /^Якщо карта вам допомагає, підтримайте її розвиток і покращення донатом\.\nВажлива будь-яка сума\. Дякуємо, що ви з нами!$/);
  const x = make(); await x.A.tick(T0 + MIN); assert.deepStrictEqual(x.sent[0].slice(1), [{ title: V.title, body: V.body, tag: 'prohannia-2027-novyi-rik', url: '/?vitannia=1', quiet: true }, 14400]);
  assert.ok(Buffer.byteLength(JSON.stringify(x.sent[0][1])) < 3000, 'вміщується в одне сповіщення');
});
test('ввечері 31 грудня — до 22:00, далі з 10:00; кінець — опівночі після 1 січня', async () => {
  const at = async (d, h, m = 0) => { const x = make(); await x.A.tick(Date.UTC(2026, 11, 31 + d, h - 2, m)); return x.sent.length; };
  assert.deepStrictEqual([await at(0, 19, 11), await at(0, 20, 30), await at(0, 21, 59), await at(0, 22), await at(0, 23, 30)], [1, 1, 1, 0, 0]);
  assert.deepStrictEqual([await at(1, 0, 30), await at(1, 9, 59), await at(1, 10), await at(1, 19, 59), await at(1, 20), await at(2, 10)], [0, 0, 1, 1, 0, 0]);
  const { A } = make(); assert.ok(A.view(Date.UTC(2027, 0, 1, 21, 59))); assert.strictEqual(A.view(Date.UTC(2027, 0, 1, 22)), null);
});
test('одне на людину: ні після перезапуску, ні коли сервер упав посеред надсилання', async () => {
  const subs = Object.fromEntries('abc'.split('').map(k => [k, { at0: 1, prefs: { places: [HOME] } }])), x = make({ subs }); let mid;
  x.d.onSend = id => { if (id === 'a') mid = x.saved.at(-1); }; await x.A.tick(T0 + MIN); await x.A.tick(T0 + 2 * MIN); assert.strictEqual(x.sent.length, 3);
  for (const st of [x.saved.at(-1), mid]) { const y = make({ subs, st }); await y.A.tick(T0 + 5 * MIN); assert.strictEqual(y.sent.length, 0); }
  const z = make({ subs, st: undefined }); z.d.st = undefined; await z.A.tick(T0 + MIN); assert.strictEqual(z.sent.length, 0, 'невідомо, кому вже надсилали, — чекаємо');
  const o = make({ subs, st: { id: '2026-12', done: { a: 1 } } }); await o.A.tick(T0 + MIN); assert.strictEqual(o.sent.length, 3, 'старе прохання не заважає');
});
test('ціль поруч, тривога, мовчазні канали, тихі години — чекає, а потім доходить; числа чесні', async () => {
  for (const o of [{ evs: [ev(NEAR)] }, { air: true }, { ok: false }]) { const x = make(o); await x.A.tick(T0 + MIN); assert.strictEqual(x.sent.length, 0); Object.assign(x.d, { evs: [], air: false, ok: true }); await x.A.tick(T0 + 9 * MIN); assert.strictEqual(x.sent.length, 1); }
  const x = make({ res: { b: false }, evs: [ev(NEAR)], subs: { a: { at0: 1, prefs: { places: [FAR] } }, b: { at0: 1, prefs: { places: [FAR] } }, c: { at0: 1, prefs: { places: [HOME] } }, d: { at0: 1, prefs: { places: [FAR], quiet: { on: true, from: 18, to: 8 } } }, e: { at0: T0 + 1, prefs: {} } } });
  await x.A.tick(T0 + MIN); const s = x.A.stat(T0 + MIN); assert.deepStrictEqual([s.sent, s.ok, s.wait], [2, 1, { near: 1, quiet: 1, later: 1 }]); assert.deepStrictEqual(['a', 'b', 'c'].map(x.A.got), [true, false, false]);
  x.d.evs = []; await x.A.seen('c', T0 + 2 * MIN); await x.A.tick(T0 + 3 * MIN); assert.deepStrictEqual(x.sent.map(q => q[0]), ['a', 'b'], 'прочитала на карті — сповіщення не йде'); x.A.seen('чужий', T0 + 2 * MIN); assert.ok(!('чужий' in x.saved.at(-1).done));
});
test('тривога з\'явилась посеред надсилання — решта чекає і таки отримує', async () => {
  const subs = Object.fromEntries('abc'.split('').map(k => [k, { at0: 1, prefs: { places: [HOME] } }])), x = make({ subs }); x.d.onSend = () => { x.d.air = true; }; await x.A.tick(T0 + MIN); assert.strictEqual(x.sent.length, 1);
  assert.deepStrictEqual(x.saved.at(-1).done, { a: 1 }); x.d.onSend = null; x.d.air = false; await x.A.tick(T0 + 5 * MIN); assert.deepStrictEqual(x.sent.map(q => q[0]), ['a', 'b', 'c']);
});
// ---------- три надсилання: 19:20, 00:00 і 10:00 (слово власника 31.12, 19:14) ----------
const R = { ...V, on: true, rounds: [{ ...V.rounds[0], to: '2026-12-31T20:00:00Z' }, ...V.rounds.slice(1)] }, K = (d, h, m = 0) => Date.UTC(2026, 11, 31 + d, h - 2, m), subsOf = (s, o = {}) => Object.fromEntries(s.split('').map(k => [k, { at0: 1, prefs: { places: [HOME], ...o[k] } }]));
test('надсилання рівно о 19:20, 00:00 і 10:00 за Києвом, кожному раз за кожне, і під час тривоги; між ними тихо', async () => {
  assert.deepStrictEqual(V.rounds.map(r => Date.parse(r.from)), [K(0, 19, 20), K(1, 0), K(1, 10)]); assert.strictEqual(V.tryvoha, true);
  const x = make({ conf: R, subs: subsOf('ab'), air: true }), at = []; for (let t = K(0, 18); t < K(2, 12); t += 5 * MIN) { const n = x.sent.length; await x.A.tick(t); if (x.sent.length > n) at.push([new Date(t).toISOString(), x.sent.length - n]); }
  assert.deepStrictEqual(at, [['2026-12-31T17:20:00.000Z', 2], ['2026-12-31T22:00:00.000Z', 2], ['2027-01-01T08:00:00.000Z', 2]]); assert.deepStrictEqual(x.A.stat(K(1, 11)).prev.map(p => [p.n, p.ok]), [[2, 2], [2, 2]]);
  assert.strictEqual(new Set(x.sent.map(q => q[1].tag)).size, 1, 'нове стає на місце попереднього, а не поруч');
});
test('перезапуск: посеред надсилання, між надсиланнями й зі старим записом — ніхто не отримує вдруге', async () => {
  const subs = subsOf('abc'), x = make({ conf: R, subs }); let mid; x.d.onSend = id => { if (id === 'a') mid = x.saved.at(-1); }; await x.A.tick(K(0, 19, 21));
  for (const st of [mid, x.saved.at(-1), { id: V.id, done: { a: 1, b: 1, c: 1 } }]) {
    const y = make({ conf: R, subs, st }); await y.A.tick(K(0, 19, 40)); await y.A.tick(K(0, 23)); assert.strictEqual(y.sent.length, 0); assert.strictEqual(y.A.got('a'), true); await y.A.tick(K(1, 0)); await y.A.tick(K(1, 0, 2)); assert.strictEqual(y.sent.length, 3);
    const z = make({ conf: R, subs, st: y.saved.at(-1) }); await z.A.tick(K(1, 0, 10)); await z.A.tick(K(1, 9)); assert.strictEqual(z.sent.length, 0); assert.strictEqual(z.A.stat(K(1, 9)).prev.length, 1); await z.A.tick(K(1, 10)); assert.strictEqual(z.sent.length, 3); }
  const m = make({ conf: R, subs, st: { id: V.id, done: { a: 1 } } }); await m.A.tick(K(0, 19, 30)); assert.deepStrictEqual(m.sent.map(q => q[0]), ['b', 'c'], 'решта першого надсилання доходить');
  const u = make({ conf: R, subs }); u.d.st = undefined; await u.A.tick(K(1, 0)); assert.strictEqual(u.sent.length, 0); u.d.st = x.saved.at(-1); await u.A.tick(K(1, 0, 1)); assert.strictEqual(u.sent.length, 3);
});
test('ціль поруч — те саме надсилання пізніше; пропущене не додається до наступного; тихі години й мовчазні канали стримують', async () => {
  const x = make({ conf: R, subs: subsOf('ab', { b: { places: [FAR] } }), evs: [ev(NEAR, { t: K(0, 19, 20) })] }); await x.A.tick(K(0, 19, 20)); assert.deepStrictEqual(x.sent.map(q => q[0]), ['b']); x.d.evs = []; await x.A.tick(K(0, 19, 50)); assert.deepStrictEqual(x.sent.map(q => q[0]), ['b', 'a']);
  const y = make({ conf: R, subs: subsOf('a'), evs: [ev(NEAR)] }); for (let t = K(0, 19, 20); t < K(1, 0); t += 10 * MIN) await y.A.tick(t); y.d.evs = []; await y.A.tick(K(0, 22, 30)); assert.strictEqual(y.sent.length, 0); await y.A.tick(K(1, 0)); await y.A.tick(K(1, 0, 5)); assert.strictEqual(y.sent.length, 1);
  const q = make({ conf: R, subs: subsOf('a', { a: { quiet: { on: true, from: 23, to: 7 } } }) }); await q.A.tick(K(0, 19, 20)); for (let t = K(1, 0); t < K(1, 2); t += 10 * MIN) await q.A.tick(t); assert.strictEqual(q.sent.length, 1); await q.A.tick(K(1, 10)); assert.strictEqual(q.sent.length, 2);
  const h = make({ conf: R, ok: false }); await h.A.tick(K(0, 19, 20)); assert.strictEqual(h.sent.length, 0); h.d.ok = true; await h.A.tick(K(0, 19, 25)); assert.strictEqual(h.sent.length, 1);
});
test('вікно на карті тривогу перечікує, а сповіщення — ні', () => { const x = make({ conf: R, air: true }); assert.strictEqual(x.A.view(K(0, 19, 30)), null); x.d.air = false; assert.ok(x.A.view(K(0, 19, 30))); });
test('сервер: сповіщення про загрозу живе 10 хв і термінове, як було; привітання — без терміновості; версія знає файли привітання', () => {
  const s = fs.readFileSync(path.join(root, 'server.js'), 'utf8'); assert.match(s, /async function sendPush\(id, msg, ttl = 600\)/); assert.match(s, /ttl: String\(ttl\), urgency: msg\.quiet \? 'normal' : 'high'/);
  const ver = s.slice(s.indexOf('const VERSION'), s.indexOf('const PAGE_VERSION')), page = s.slice(s.indexOf('const PAGE_VERSION'), s.indexOf("const http = require('http')")); assert.ok(ver.includes("'public/vitannia.json'") && ver.includes("'public/vitannia.js'") && page.includes("'public/vitannia.js'"));
  for (const m of s.matchAll(/sendPush\(id, (\{.*?\})\)/g)) assert.ok(!/vitannia/.test(m[1]));
});
test('фонова частина показує весь текст із рядками; загроза поруч прибирає привітання', async () => {
  const shown = [], H = {}, open = [{ tag: 'prohannia-2027-novyi-rik', close() { this.closed = 1; } }], went = [];
  const self = { addEventListener: (k, f) => { H[k] = f; }, registration: { showNotification: async (t, o) => { shown.push([t, o]); }, getNotifications: async () => open }, skipWaiting() { }, clients: {} };
  const T = load(undefined, { exports: ['SW'] }); vm.runInNewContext(T.SW, { self, caches: {}, clients: { matchAll: async () => [], openWindow: u => went.push(u) }, URL, location: {}, setTimeout, clearTimeout, fetch() { }, Response: class { }, Promise });
  const run = async (k, e) => { let p; H[k]({ ...e, waitUntil: x => { p = x; } }); await p; }, x = make(); await x.A.tick(T0 + MIN); await run('push', { data: { json: () => JSON.parse(JSON.stringify(x.sent[0][1])) } });
  assert.strictEqual(shown[0][0], V.title); assert.strictEqual(shown[0][1].body, V.body); assert.strictEqual(shown[0][1].silent, true); assert.ok(!open[0].closed);
  await run('notificationclick', { notification: { close() { }, data: shown[0][1].data } }); assert.deepStrictEqual(went, ['/?vitannia=1']);
  await run('push', { data: { json: () => ({ title: '🚨 FPV', body: 'б', tag: 't', urgent: true }) } }); assert.ok(open[0].closed);
});

// ---------- вікно на карті ----------
function page(o = {}) {
  let now = T0; const store = {}, calls = [], cls = () => { const s = new Set(); return { contains: x => s.has(x), add: x => s.add(x), remove: x => s.delete(x), toggle: (x, v) => v ? s.add(x) : s.delete(x) }; };
  const D = class extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } };
  const els = { '#help': { classList: cls() }, '#lvl': { classList: cls() }, '#helpB': { innerHTML: '' }, '#helpB .pidGo': {}, '#helpB .vitX': {} }, body = { classList: cls() }; if (o.noPid) body.classList.add('pvNoPid');
  const ctx = { console, Date: D, Math, Promise, JSON, String, RegExp, location: { search: o.search || '', pathname: '/' }, history: { replaceState: () => { ctx.location.search = ''; } }, setInterval() { }, navigator: {}, HEART: '♥', TO: () => undefined, esc: s => String(s).replace(/[&<>"]/g, '_'),
    km: (a, b) => 6371 * Math.hypot((b.lon - a.lon) * Math.PI / 180 * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180), (b.lat - a.lat) * Math.PI / 180), $: q => q === '#helpB .pidGo' && !/pidGo/.test(els['#helpB'].innerHTML) ? null : els[q],
    document: { hidden: !!o.hidden, body, activeElement: null, querySelector: q => q === '#helpB .vitM' ? /vitM/.test(els['#helpB'].innerHTML) || null : /\.mdl\.show/.test(q) ? els['#help'].classList.contains('show') || o.modal || null : null },
    ls: { get: (k, d) => k in store ? store[k] : d, set: (k, v) => { store[k] = v; } }, P: { places: [HOME], ...(o.P || {}) }, me: null, data: o.evs || [], stOk: T0, dataFresh: () => true, REPLAY: !!o.replay, PIN: null, view: o.view || 'list', tip: t => calls.push(t), openPid: () => { calls.push('збір'); els['#helpB'].innerHTML = 'pidM'; },
    curSub: async () => o.sub ? { toJSON: () => ({ endpoint: 'x' }) } : null, fetch: async (u, q) => { if (u === 'vitannia.json') return { ok: true, json: async () => V }; const b = JSON.parse(q.body); calls.push(b.vit); return { json: async () => ({ known: true, vit: o.got }) }; },
    __st: { vit: 'vit' in o ? o.vit : { id: V.id, until: T0 + 48 * 60 * MIN } } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'public', 'vitannia.js'), 'utf8'), ctx);
  return { ctx, store, els, calls, html: () => els['#help'].classList.contains('show') ? els['#helpB'].innerHTML : '', go: async (s = 31) => { now += s * 1000; ctx.stOk = now; await ctx.vitTick(); } };
}
test('без сповіщень: вікно з повним текстом раз, коли тихо; закрили — більше не з\'являється', async () => {
  const p = page(); await p.go(3); assert.strictEqual(p.html(), ''); await p.go(); for (const s of [V.title, ...V.body.split('\n\n'), V.btn]) assert.ok(p.html().includes(s), s);
  p.els['#helpB .vitX'].onclick(); assert.strictEqual(p.html(), ''); assert.strictEqual(p.store.vitDone, V.id); await p.go(); await p.go(); assert.strictEqual(p.html(), '');
  const q = page(); await q.go(); await q.go(); q.els['#help'].classList.remove('show'); await q.go(3); assert.strictEqual(q.store.vitDone, V.id, 'закрили хрестиком'); const r = page(); await r.go(); await r.go(); r.els['#helpB .pidGo'].onclick(); assert.ok(r.calls.includes('збір')); assert.strictEqual(r.store.vitDone, V.id);
});
test('ніколи поверх небезпеки: ціль поруч чи червоний рівень ховає вікно, а в тиші воно повертається', async () => {
  for (const o of [{ evs: [ev(NEAR)] }, { evs: [ev(FAR, { t: T0 + 60000 })], P: { places: [] } }, { replay: true }, { view: 'det' }, { modal: true }, { hidden: true }, { P: { tv: true } }, { vit: null }]) { const p = page(o); await p.go(3); await p.go(); assert.strictEqual(p.html(), '', JSON.stringify(o)); }
  const p = page(); await p.go(); await p.go(3); assert.notStrictEqual(p.html(), ''); p.ctx.data = [ev(NEAR, { t: T0 + 40000 })]; await p.go(3); assert.strictEqual(p.html(), ''); assert.ok(!p.store.vitDone); p.ctx.data = []; await p.go(); await p.go(); assert.notStrictEqual(p.html(), '');
  p.els['#lvl'].classList.add('l3'); await p.go(3); assert.strictEqual(p.html(), '');
});
test('дотик до сповіщення відкриває вікно одразу, навіть під час тривоги в районі; поруч ціль — чекає', async () => {
  const p = page({ search: '?vitannia=1', vit: null, sub: true, got: true }); await p.go(1); assert.ok(p.html().includes(V.btn)); assert.strictEqual(p.ctx.location.search, '', 'після перезавантаження саме не відкриється');
  const q = page({ search: '?vitannia=1', evs: [ev(NEAR)] }); await q.go(1); assert.strictEqual(q.html(), ''); assert.strictEqual(q.calls.length, 1); await q.go(1); assert.strictEqual(q.calls.length, 1, 'пояснення раз'); q.ctx.data = []; await q.go(1); assert.notStrictEqual(q.html(), '');
});
test('кому сповіщення дійшло, вікно саме не відкривається; кому ні — відкривається і вдруге сповіщення не йде', async () => {
  const a = page({ sub: true, got: true }); for (let i = 0; i < 6; i++) await a.go(); assert.strictEqual(a.html(), '');
  const b = page({ sub: true, got: null }); await b.go(); assert.strictEqual(b.html(), '', 'спершу даємо серверу надіслати'); for (let i = 0; i < 3; i++) await b.go(); assert.notStrictEqual(b.html(), ''); b.els['#helpB .vitX'].onclick(); for (let i = 0; i < 9; i++) await null; assert.ok(b.calls.includes('seen'));
});
test('власник сховав збір — лишається саме привітання, без прохання й кнопки', async () => {
  const p = page({ noPid: true }); await p.go(); await p.go(3); assert.ok(p.html().includes('спокійних ночей')); assert.ok(!/донатом|pidGo/.test(p.html()));
});
