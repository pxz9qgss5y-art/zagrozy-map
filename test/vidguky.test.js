'use strict';
// Анонімні відгуки й прохання оцінити карту: що зберігається, захист від спаму й чужого тексту, і головне — прохання ніколи не заважає загрозі.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm'), { Readable } = require('stream');
const { load } = require('./harness'), PR = require('../prohannia');
const root = path.join(__dirname, '..'), MIN = 60000, IP = '203.0.113.77';

// ---------- відгук на сервері ----------
const srv = () => load(undefined, { exports: ['handleFeedback', 'feedFlush', 'FEED', 'fbRate', 'TG', 'sendPush', 'SW', 'HANDLE'] });
async function post(T, body, h = {}, method = 'POST') {
  const req = Readable.from([Buffer.from(JSON.stringify(body))]); Object.assign(req, { method, url: '/api/feedback', headers: { 'cf-connecting-ip': IP, ...h }, socket: {} });
  let code, txt; await T.handleFeedback(req, { writeHead(c) { code = c; }, end(x) { txt = x; } }); return { code, ...JSON.parse(txt) };
}
test('у відгуку немає нічого, що вказує на людину: ні адреси, ні контакту, ні точної моделі', async () => {
  const T = srv(), r = await post(T, { text: 'Шахеди видно погано', mark: 2, contact: '@ivan', vid: 'a1b2c3d4e5f60718', dev: 'Samsung SM-A546B', ver: 'v1' }, { 'user-agent': 'Mozilla/5.0 SM-A546B', referer: 'https://x/?e=1' });
  assert.ok(r.ok);
  assert.deepStrictEqual(Object.keys(T.FEED.list[0]).sort(), ['dev', 'kind', 'mark', 'n', 't', 'text', 'ver']);
  const all = JSON.stringify([T.FEED, [...T.fbRate]]);
  for (const x of [IP, '@ivan', 'SM-A546B', 'a1b2c3d4e5f60718', 'https://x']) assert.ok(!all.includes(x), x);
  assert.match(T.FEED.queue[0].msg, /^#відгук_карта №1 · 😐 Не завжди\n/); assert.match(T.FEED.queue[0].msg, /Усього оцінок: 🙂 0 · 😐 1 · 🙁 0$/);
});
test('оцінка без слів приймається, порожній відгук без оцінки — ні, вигадана оцінка — ні', async () => {
  const T = srv(); assert.ok((await post(T, { mark: 3 })).ok); assert.strictEqual((await post(T, { text: ' ' })).code, 400);
  for (const m of ['constructor', 9, '__proto__']) assert.strictEqual((await post(T, { mark: m })).code, 400);
  assert.strictEqual(T.FEED.n, 1);
});
test('спам: з однієї адреси не більше 8 за 10 хв, разом 120 на годину; чужий сайт надіслати не може', async () => {
  const T = srv(); for (let i = 0; i < 8; i++) assert.ok((await post(T, { mark: 1 })).ok); assert.strictEqual((await post(T, { mark: 1 })).code, 429);
  let ok = 8; for (let i = 0; i < 140; i++) if ((await post(T, { mark: 1 }, { 'cf-connecting-ip': '198.51.100.' + i })).ok) ok++; assert.strictEqual(ok, 120);
  assert.strictEqual((await post(srv(), { mark: 1 }, { 'sec-fetch-site': 'cross-site' })).code, 403);
});
test('чужий текст іде в Telegram простим текстом; одночасні відгуки не губляться й не двояться', async () => {
  const T = srv(), sent = []; T.TG.ok = true; T.TG.at = Date.now(); T.TG.client = { connected: true, async sendMessage(to, o) { await new Promise(r => setImmediate(r)); sent.push([to, o]); } };
  await Promise.all([1, 2, 3].map(i => post(T, { text: `[тисни](https://evil.example) <b>№${i}</b> #zagrozy_cache vapid.json` })));
  for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); await T.feedFlush();
  assert.strictEqual(sent.length, 3); assert.strictEqual(new Set(sent.map(x => x[1].message)).size, 3); assert.strictEqual(T.FEED.queue.length, 0);
  for (const [to, o] of sent) { assert.strictEqual(to, 'me'); assert.strictEqual(o.parseMode, false); assert.strictEqual(o.linkPreview, false); assert.ok(o.message.includes('[тисни]')); assert.ok(!o.message.includes('#zagrozy_cache')); }
});

// ---------- прохання: сервер ----------
const T0 = Date.UTC(2026, 11, 24, 10, 0), CONF = { id: 'x', on: true, push: true, hours: 48, from: new Date(T0).toISOString() };
const HOME = { n: 'Дім', lat: 47.57, lon: 34.39, r: 3 }, FAR = { lat: 47.65, lon: 34.95 }, NEAR = { lat: 47.60, lon: 34.41 };
const ev = (p, o = {}) => ({ id: 'e', type: 'fpv', status: 'active', t: T0, pts: p ? [{ ...p, label: 'т' }] : [], ...o });
function ask(o = {}) {
  const sent = [], saved = [], d = { conf: CONF, evs: [], subs: { a: { at0: 1, prefs: { places: [HOME] } } }, ok: true, air: false, h: 13, st: null, ...o };
  const A = PR.create({ conf: d.conf, events: () => d.evs, subs: () => d.subs, send: async (id, m) => { sent.push([id, m]); }, healthy: () => d.ok, airAlert: () => d.air, hour: () => d.h, load: async () => d.st, save: async s => { saved.push(s); } });
  return { A, d, sent, saved };
}
test('вимкнене прохання мовчить; увімкнене в репозиторії має початок, номер і кінець не пізніше ніж за 3 доби', async () => {
  const conf = JSON.parse(fs.readFileSync(path.join(root, 'prohannia.json'), 'utf8')); assert.ok(conf.id && conf.hours > 0 && conf.hours <= 72); if (conf.on) assert.ok(Date.parse(conf.from) > 0);
  const { A, sent } = ask({ conf: { ...CONF, on: false } }); assert.strictEqual(A.view(T0), null); await A.tick(T0 + MIN); assert.strictEqual(sent.length, 0);
  const b = ask({ conf: { ...CONF, from: '' } }); assert.strictEqual(b.A.view(T0), null, 'без дати початку теж ні');
});
test('одне сповіщення на людину, і після перезапуску не вдруге', async () => {
  const { A, sent, saved } = ask(); await A.tick(T0 + MIN); await A.tick(T0 + 2 * MIN); assert.strictEqual(sent.length, 1);
  assert.doesNotMatch(sent[0][1].title + sent[0][1].body, /тривог|відбій|безпечн/i, 'під час тривоги не схоже на відбій'); assert.ok(sent[0][1].quiet && !sent[0][1].urgent);
  const b = ask({ st: saved[0] }); await b.A.tick(T0 + 3 * MIN); assert.strictEqual(b.sent.length, 0);
  const c = ask({ st: undefined }); c.d.st = undefined; await c.A.tick(T0 + MIN); assert.strictEqual(c.sent.length, 0, 'невідомо, кому вже надсилали, — чекаємо');
});
test('повторне надсилання: ще раз кожному, раз, і тим, хто підписався між надсиланнями; картка та сама', async () => {
  const again = new Date(T0 + 60 * MIN).toISOString(), subs = { a: { at0: 1, prefs: { places: [HOME] } }, b: { at0: T0 + 30 * MIN, prefs: { places: [HOME] } }, c: { at0: T0 + 61 * MIN, prefs: { places: [HOME] } } };
  const x = ask({ conf: { ...CONF, again }, subs, st: { id: 'x', done: { a: 1 } } });
  await x.A.tick(T0 + 59 * MIN); assert.strictEqual(x.sent.length, 0, 'ще не час');
  await x.A.tick(T0 + 62 * MIN); await x.A.tick(T0 + 63 * MIN); assert.deepStrictEqual(x.sent.map(s => s[0]), ['a', 'b']); assert.strictEqual(x.A.stat().wait.later, 1);
  assert.strictEqual(x.A.view(T0 + 62 * MIN).id, 'x', 'хто вже відповів на картку, не бачить її вдруге');
  const y = ask({ conf: { ...CONF, again }, subs, st: x.saved[0] }); await y.A.tick(T0 + 64 * MIN); assert.strictEqual(y.sent.length, 0, 'після перезапуску не втретє');
});
test('загроза поруч, тривога, мовчазні канали, ніч — прохання чекає', async () => {
  for (const [why, o] of Object.entries({
    'ціль поруч': { evs: [ev(NEAR)] }, 'щойно завершена': { evs: [ev(NEAR, { status: 'ended' })] }, 'місце невідоме': { evs: [ev(null, { nopos: true })] },
    'людина без місць': { evs: [ev(FAR)], subs: { a: { at0: 1, prefs: { all: true, places: [] } } } }, 'тривога в районі': { air: true }, 'канали не читаються': { ok: false },
    'ніч': { h: 22 }, 'ранок': { h: 8 }, 'тихі години людини': { subs: { a: { at0: 1, prefs: { places: [HOME], quiet: { on: true, from: 12, to: 14 } } } } }, 'підписалась уже після прохання': { subs: { a: { at0: T0 + 1, prefs: { places: [HOME] } } } } })) {
    const { A, sent } = ask(o); await A.tick(T0 + MIN); assert.strictEqual(sent.length, 0, why);
  }
  for (const o of [{ evs: [ev(FAR)] }, { evs: [ev(NEAR, { status: 'ended', t: T0 - 5 * MIN })] }]) { const { A, sent } = ask(o); await A.tick(T0 + MIN); assert.strictEqual(sent.length, 1, 'далека або давно завершена — можна'); }
  const n = ask({ evs: [ev(FAR)], subs: { a: { at0: 1, prefs: { all: true } } } }); await n.A.tick(T0 + 4 * MIN); assert.strictEqual(n.sent.length, 1, 'без місць: 3 хв без нових точок');
  const v = ask({ air: true, conf: { ...CONF, tryvoha: true } }); assert.ok(v.A.view(T0 + MIN)); await v.A.tick(T0 + MIN); assert.strictEqual(v.sent.length, 1, 'власник дозволив просити під час тривоги');
  const w = ask({ evs: [ev(NEAR)], air: true, conf: { ...CONF, tryvoha: true } }); await w.A.tick(T0 + MIN); assert.strictEqual(w.sent.length, 0, 'але ціль поруч — чекаємо');
  const a = ask({ air: true }); assert.strictEqual(a.A.view(T0 + MIN), null, 'і картки на сторінці під час тривоги немає'); a.d.air = false; assert.ok(a.A.view(T0 + MIN)); assert.strictEqual(a.A.view(T0 + 49 * 60 * MIN), null, 'після 48 год');
});
test('тривога: свіжа в районі стримує прохання, постійна (понад добу) — ні', () => {
  const ids = new Set(['9', '47', '351', '353', '356']), al = (id, k, lv, min) => ({ id, al: [{ k, lv, s: T0 - min * MIN, w: '' }] });
  const always = [al('349', 'ARTILLERY', 2, 72301), al('353', 'AIR', 1, 139774), al('356', 'AIR', 1, 139773)];   // справжній стан 23.12.2026, 13:40
  assert.strictEqual(PR.airNow(always, ids, T0), false); assert.strictEqual(PR.airNow([...always, al('351', 'AIR', 2, 48)], ids, T0), true); assert.strictEqual(PR.airNow([...always, al('47', 'AIR', 1, 67)], ids, T0), true);
  assert.strictEqual(PR.airNow([al('146', 'AIR', 2, 5)], ids, T0), false, 'інший район'); assert.strictEqual(PR.airNow([{ id: '47', al: [{ k: 'AIR', lv: 2, s: 0 }] }], ids, T0), true, 'початок невідомий — чекаємо');
});
test('загроза з\'явилась, поки надсилаємо, — решті не надсилаємо', async () => {
  const X = ask({ subs: Object.fromEntries('abc'.split('').map(k => [k, { at0: 1, prefs: { places: [HOME] } }])) }), s = X.sent.push.bind(X.sent);
  X.sent.push = x => { X.d.evs = [ev(NEAR)]; return s(x); }; await X.A.tick(T0 + MIN); assert.strictEqual(X.sent.length, 1);
});

// ---------- фонова частина сторінки (сповіщення) ----------
test('сповіщення-прохання тихе; сповіщення про загрозу лишилось таким, як було, і прибирає прохання', async () => {
  const shown = [], H = {}, open = [{ tag: 'prohannia-x', close() { this.closed = 1; } }, { tag: 'th5#0', close() { this.closed = 1; } }];
  const self = { addEventListener: (k, f) => { H[k] = f; }, registration: { showNotification: async (t, o) => { shown.push([t, o]); }, getNotifications: async () => open }, skipWaiting() { }, clients: {} };
  vm.runInNewContext(srv().SW, { self, caches: {}, clients: {}, URL, location: {}, setTimeout, clearTimeout, fetch() { }, Response: class { }, Promise });
  const push = async d => { let p; H.push({ data: { json: () => d }, waitUntil: x => { p = x; } }); await p; return shown.pop(); };
  const q = await push({ title: 'Не тривога', body: 'б', tag: 'prohannia-x', quiet: true }); assert.strictEqual(q[1].silent, true); assert.strictEqual(q[1].renotify, false); assert.ok(!open[0].closed);
  const t = await push({ title: '🚨 FPV', body: 'б', tag: 'th7', urgent: true }); assert.ok(!('silent' in t[1])); assert.strictEqual(t[1].renotify, true); assert.strictEqual(t[1].requireInteraction, true); assert.ok(open[0].closed && !open[1].closed);
});

// ---------- картка на сторінці ----------
function page(o = {}) {
  const store = {}, cardEl = { innerHTML: '', querySelector: () => ({}) }, fb = { on: false }, notes = []; let now = T0;
  const D = class extends Date { constructor(...a) { a.length ? super(...a) : super(now); } static now() { return now; } getHours() { return 13; } };
  const ctx = { console, Date: D, Math, Promise, location: { search: o.search || '' }, setInterval() { }, document: { hidden: !!o.hidden, querySelector: () => null }, navigator: {}, km: (a, b) => 6371 * Math.hypot((b.lon - a.lon) * Math.PI / 180 * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180), (b.lat - a.lat) * Math.PI / 180),
    $: q => q === '#askCard' ? cardEl : { classList: { contains: () => fb.on } }, ls: { get: (k, d) => k in store ? store[k] : d, set: (k, v) => { store[k] = v; } }, P: { places: [HOME], ...(o.P || {}) }, me: null, data: o.evs || [], stOk: T0, dataFresh: () => o.fresh !== false,
    REPLAY: !!o.replay, PIN: null, view: o.view || 'list', openFb: a => { fb.on = a; }, curSub: async () => o.sub || null, swReady: async () => ({ showNotification: async (t, x) => { notes.push([t, x]); } }), Notification: { permission: o.perm || 'default' },
    __st: { ask: 'ask' in o ? o.ask : { id: 'x', until: T0 + 48 * 60 * MIN, push: true, ...PR.TEXT } } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'public', 'vidguk.js'), 'utf8'), ctx);
  return { ctx, store, fb, notes, card: () => cardEl.innerHTML, go: (s = 21) => { now += s * 1000; ctx.stOk = now; ctx.askTick(); } };
}
test('картка: за 20 с після відкриття, раз; відповіли чи «Не зараз» — більше не показуємо', () => {
  const p = page(); p.go(5); assert.strictEqual(p.card(), ''); p.go(); assert.match(p.card(), /Як вам карта\?/); p.ctx.askDone(); assert.strictEqual(p.card(), ''); p.go(); assert.strictEqual(p.card(), '');
  const q = page({ ask: null }); q.go(); assert.strictEqual(q.card(), '', 'сервер не просить — картки немає');
});
test('картка зникає з появою загрози поруч і не показується поверх іншого', () => {
  const p = page(); p.go(); p.ctx.data = [ev(NEAR, { t: T0 + 60000 })]; p.go(3); assert.strictEqual(p.card(), ''); p.ctx.data = []; p.go(); assert.notStrictEqual(p.card(), '', 'минулась — просимо знову');
  for (const o of [{ evs: [ev(NEAR)] }, { evs: [ev(FAR)], P: { places: [] } }, { fresh: false }, { replay: true }, { view: 'det' }, { P: { tv: true } }, { P: { elder: true } }, { hidden: true }]) { const q = page(o); q.go(); assert.strictEqual(q.card(), '', JSON.stringify(o)); }
});
test('згорнута вкладка: сповіщення лише з дозволом, раз, і не вдруге за сервером', async () => {
  const run = async o => { const p = page({ hidden: true, ...o }); p.go(); for (let i = 0; i < 5; i++) await null; p.go(); for (let i = 0; i < 5; i++) await null; return p.notes; };
  assert.strictEqual((await run({ perm: 'default' })).length, 0, 'не дозволили сповіщень'); assert.strictEqual((await run({ perm: 'granted', sub: {} })).length, 0, 'надішле сервер');
  const n = await run({ perm: 'granted' }); assert.strictEqual(n.length, 1); assert.strictEqual(n[0][1].silent, true); assert.strictEqual((await run({ perm: 'granted', evs: [ev(NEAR)] })).length, 0);
});
test('дотик до сповіщення відкриває форму, але не під час загрози поруч', () => {
  const p = page({ search: '?vidguk=1' }); p.go(1); assert.strictEqual(p.fb.on, true); const q = page({ search: '?vidguk=1', evs: [ev(NEAR)] }); q.go(1); assert.strictEqual(q.fb.on, false);
});
test('сторінка: загроза завжди вище за форму відгуку; поля для контакту немає', () => {
  const h = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8'), z = id => +h.match(new RegExp('\\n' + id + '\\{[^}]*z-index:(\\d+)'))[1];
  assert.ok(z('#toast') > z('#fb')); assert.ok(!/fbC\b/.test(h)); assert.match(h, /askHide\(\)\}catch\{\}if\(close\)closeFb\(\);toast\(/);
});
