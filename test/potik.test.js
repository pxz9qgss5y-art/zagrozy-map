'use strict';
// Економний трафік (potik.js): сторінка, яка дістає лише зміни, завжди показує рівно той самий список, що й сервер; застосунок дістає
// все, що читає; стиснення й «не змінилось» не псують відповідей; у кеш курсу йде лише нове.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), zlib = require('zlib'), vm = require('vm');
const { EventEmitter } = require('node:events');
const POT = require('../potik'), { load } = require('./harness');
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
// справжній код сторінки: приймання змін (від «const EV=» до підключення потоку)
const code = html.slice(html.indexOf("const EV={v:''"), html.indexOf('let es=null,pollT=null;'));
function page() { const c = { shown: null, n: 0, lastOk: 0, stale: false, banner() { }, Date, JSON, Map, apply(a) { c.shown = JSON.parse(JSON.stringify(a)); c.n++; for (const e of a) { e.id += '!'; e.t = 0; } } }; vm.createContext(c); vm.runInContext(code + ';globalThis.put=evPut;globalThis.EVs=EV;', c); return c; }
const rnd = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
// випадкове життя цілей: нові, зниклі, змінені, з однаковим часом, з новим номером допису
function step(r, evs, k) {
  evs = evs.map(e => ({ ...e })); const pick = () => evs[Math.floor(r() * evs.length)];
  for (let j = Math.floor(r() * 3); j >= 0; j--) { const q = r();
    if (q < 0.35 || !evs.length) evs.push({ id: 'к/' + k + '#' + j, type: 'fpv', status: 'active', t: 1000 + Math.floor(r() * 8) * 60, count: 1, pts: [{ lat: r(), lon: r(), label: 'с. «Нове»' }] });
    else if (q < 0.5) evs.splice(Math.floor(r() * evs.length), 1);
    else if (q < 0.65) pick().id = 'к/' + k + '~' + j;
    else if (q < 0.8) { const e = pick(); e.t += 60; e.pts = e.pts.concat({ lat: r(), lon: r(), label: 'далі' + k }); }
    else if (q < 0.9) pick().status = 'ended'; else pick().course = { brg: Math.floor(r() * 360) }; }
  return evs.map((e, i) => [e, r() < 0.1 ? r() : i / 1000]).sort((a, b) => b[0].t - a[0].t || a[1] - b[1]).map(x => x[0]);   // порядок серед однакового часу інколи довільний
}
test('сторінка зі змінами показує рівно той самий список, що й сервер, — і після обривів, і після перезапуску', () => {
  let deltas = 0, bytes = 0, fullB = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const r = rnd(seed * 7919); let S = POT.create(), evs = [], P = page(), lost = 0; P.put(JSON.parse(S.since('')));
    for (let k = 0; k < 250; k++) {
      evs = step(r, evs, k); const json = JSON.stringify(evs), m = S.set(evs, json); bytes += m.length; fullB += json.length; if (m.includes('"f"')) deltas++;
      if (r() < 0.02) { S = POT.create({ boot: 'b' + seed + k }); S.set(evs, json); lost = 1; continue; }   // сервер перезапустився
      if (r() < 0.12) { lost++; continue; }   // телефон без зв'язку
      let ok = P.put(JSON.parse(m)); if (lost) { if (!ok) assert.ok(P.put(JSON.parse(S.since(P.EVs.v))), 'добрала пропущене'); lost = 0; } else assert.ok(ok);
      assert.strictEqual(P.EVs.v, S.ver); assert.strictEqual(JSON.stringify(P.shown), json, 'крок ' + k + ', зерно ' + seed);
    }
  }
  assert.ok(deltas > 2000, 'переважно йдуть зміни, а не повний список'); assert.ok(bytes < fullB / 3, bytes + ' проти ' + fullB);
});
test('запізніла відповідь не вертає старий список, а чужа зміна не приймається', () => {
  const S = POT.create(), P = page(), e = (id, t) => ({ id, t, status: 'active', pts: [] }), put = l => S.set(l, JSON.stringify(l));
  put([e('a', 1)]); const old = S.since(''); P.put(JSON.parse(old)); P.put(JSON.parse(put([e('b', 2), e('a', 1)]))); assert.strictEqual(P.shown.length, 2);
  assert.strictEqual(P.put(JSON.parse(old)), true); assert.strictEqual(P.shown.length, 2, 'старе не показуємо');
  const n = P.n; assert.strictEqual(P.put(JSON.parse(S.since(S.ver))), true); assert.strictEqual(P.n, n, 'нічого не змінилось — нічого не перемальовуємо'); assert.ok(P.lastOk > 0);
  put([e('b', 2)]); const last = put([e('c', 3), e('b', 2)]); assert.strictEqual(P.put(JSON.parse(last)), false, 'одну зміну пропущено — просимо добрати');
  assert.ok(P.put(JSON.parse(S.since(P.EVs.v)))); assert.deepStrictEqual(P.shown.map(x => x.id), ['c', 'b']);
});
test('двоє з одним номером: повний список, а не зіпсовані зміни', () => {
  const S = POT.create(), P = page(), l = [{ id: 'a', t: 2, k: 1 }, { id: 'a', t: 1, k: 2 }]; P.put(JSON.parse(S.since('')));
  assert.ok(P.put(JSON.parse(S.set(l, JSON.stringify(l))))); assert.deepStrictEqual(P.shown, l);
  const m = [{ id: 'a', t: 2, k: 1 }], d = S.set(m, JSON.stringify(m)); if (!P.put(JSON.parse(d))) assert.ok(P.put(JSON.parse(S.since(P.EVs.v)))); assert.deepStrictEqual(P.shown, m);
});
test('відстав більше, ніж сервер пам’ятає, — повний список', () => {
  const S = POT.create(), P = page(); P.put(JSON.parse(S.since(''))); let l; for (let i = 0; i < POT.KEEP + 5; i++) { l = [{ id: 'x' + i, t: i }]; S.set(l, JSON.stringify(l)); }
  const m = JSON.parse(S.since(P.EVs.v)); assert.ok(m.e); assert.ok(P.put(m)); assert.deepStrictEqual(P.shown, l);
});

// ---------- застосунок Android ----------
// Те, що читає AlertService.handle (гілка android-app, версії 2.0–2.3): решти полів застосунок не відкриває
const reads = l => l.filter(e => e.status !== 'ended').map(e => { const p = (e.pts || []).slice(-3); return { id: e.id, type: e.type, cnt: e.count ?? 1, num: e.num ?? null, t: e.t, ll: p.map(q => [+q.lat.toFixed(5), +q.lon.toFixed(5)]), label: p.length ? p[p.length - 1].label : null }; });
test('застосунок дістає все, що читає, і ні повідомлення більше', () => {
  let clock = 0, sent = 0, steps = 0; const r = rnd(4242), A = POT.app({ now: () => clock }); let evs = [], have = null;
  for (let k = 0; k < 600; k++) { clock += 20000; steps++; evs = step(r, evs, k); if (k % 7 === 0 && evs[0]) { evs[0].num = k; evs[0].count = 2; }
    const m = A.set(evs); if (m) { have = JSON.parse(m); sent++; }
    assert.deepStrictEqual(reads(have), reads(evs)); const fin = evs.filter(e => e.status === 'ended').map(e => e.id), all = JSON.parse(A.all());
    assert.deepStrictEqual(all.filter(e => e.status === 'ended').map(e => e.id).sort(), fin.sort(), 'нове з’єднання знає всі завершені'); assert.deepStrictEqual(reads(all), reads(evs)); }
  assert.ok(sent < steps, 'зміни, яких застосунок не читає, йому не надсилаються');
});
test('застосунок дізнається про відбій одразу', () => {
  const A = POT.app(), e = { id: 'a', type: 'fpv', status: 'active', t: 1, pts: [{ lat: 47.5461151, lon: 34.6, label: 'х', acc: 'точка' }], srcs: ['x'] };
  assert.deepStrictEqual(JSON.parse(A.set([e])), [{ id: 'a', type: 'fpv', t: 1, pts: [{ lat: 47.54612, lon: 34.6, label: 'х' }] }]);
  assert.strictEqual(A.set([{ ...e, srcs: ['x', 'y'], course: {} }]), null); assert.deepStrictEqual(JSON.parse(A.set([{ ...e, status: 'ended' }])), [{ id: 'a', status: 'ended' }]); assert.strictEqual(A.set([{ ...e, status: 'ended' }]), null);
});

// ---------- сервер ----------
const T = load(undefined, { exports: ['HANDLE', 'streams', 'ingest', 'refreshEvents', 'courseDump', 'CKEYS', 'CACHE_MERGE', 'CFILE', 'CSEED'] });
const ask = (url, headers = {}) => new Promise(done => { const r = { code: 0, head: {}, b: [], s: '' }, req = Object.assign(new EventEmitter(), { url, method: 'GET', headers: { host: 'x', ...headers }, socket: {} });
  const res = Object.assign(new EventEmitter(), { writableLength: 0, setHeader() { }, writeHead(c, h) { r.code = c; r.head = h || {}; }, write(x) { r.s += x; if (/stream/.test(url)) done(r); }, end(x) { if (x) r.b.push(Buffer.from(x)); r.buf = Buffer.concat(r.b); const e = r.head['content-encoding']; r.body = (e === 'br' ? zlib.brotliDecompressSync(r.buf) : e === 'gzip' ? zlib.gunzipSync(r.buf) : r.buf).toString(); done(r); }, destroy() { } }); r.res = res; T.HANDLE(req, res); });
const kyiv = t => new Date(t).toLocaleTimeString('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' });
const last = s => { const m = s.trim().split('\n\n').pop().split('\n'); return { ev: m.find(x => x.startsWith('event:')).slice(7), d: JSON.parse(m.find(x => x.startsWith('data:')).slice(6)) }; };
let id = 500; const post = rows => { const t = Date.now() - 30000; T.ingest('ShoKudaNik', id += 3, t, '🔴 Загроза FPV\n' + rows.map(x => '◻️ ' + kyiv(t) + ' ' + x).join('\n'), 'api'); T.refreshEvents(); };
test('потік: новій сторінці — зміни, застосунку — його поля, старій — повний список, усім в ту саму мить', async () => {
  const pg = await ask('/api/stream?d=1&v='), app = await ask('/api/stream', { 'user-agent': 'ZagrozyApp/1 Android' }), old = await ask('/api/stream'), P = page();
  assert.strictEqual(last(pg.s).ev, 'd'); P.put(last(pg.s).d);
  for (const rows of [['НЗФ'], ['Нікополь'], ['с. Іллінка', 'Марганецька МТГ']]) { const n = pg.s.length; post(rows); const now = JSON.parse((await ask('/api/events')).body); assert.ok(now.length); assert.ok(pg.s.length > n, 'прийшло одразу');
    assert.ok(P.put(last(pg.s).d)); assert.deepStrictEqual(P.shown, now); assert.deepStrictEqual(last(old.s), { ev: 'events', d: now }, 'стара сторінка — як раніше'); assert.strictEqual(last(app.s).ev, 'events'); assert.deepStrictEqual(reads(last(app.s).d), reads(now)); }
  assert.ok(app.s.length < old.s.length / 2);
  // обрив: браузер сам називає останню версію, яку бачив
  const v = pg.s.match(/id: (\S+)/g).pop().slice(4); post(['Капулівка']); const back = await ask('/api/stream?d=1&v=', { 'last-event-id': v }); assert.strictEqual(last(back.s).d.f, v); assert.ok(P.put(last(back.s).d)); assert.deepStrictEqual(P.shown, JSON.parse((await ask('/api/events')).body));
  assert.strictEqual((await ask('/api/events?d=1&v=' + P.EVs.v)).code, 204); assert.ok(JSON.parse((await ask('/api/events?d=1&v=чуже.5')).body).e);
  T.streams.clear();
});
test('стан: сторінка, яка вже все знає, дістає порожню відповідь; повний стан лишився', async () => {
  const a = JSON.parse((await ask('/api/status?k&h')).body); for (const k of ['version', 'channels', 'health', 'online', 'ask', 'peremyrya', 'pravky', 'now', 'e']) assert.ok(k in a, k);
  const b = await ask('/api/status?k&h&e=' + a.e); assert.strictEqual(b.code, 204); assert.strictEqual(b.buf.length, 0); assert.strictEqual((await ask('/api/status?k&h&e=інше')).code, 200);
  const f = JSON.parse((await ask('/api/status?h')).body); for (const k of ['version', 'server', 'now', 'channels', 'chStat', 'health', 'gz', 'api', 'online', 'ask', 'peremyrya', 'pravky']) assert.ok(k in f, k);
});
test('стиснення й «не змінилось»: вміст той самий, удруге файл не йде', async () => {
  for (const url of ['/', '/api/front', '/rizdvo.css', '/merezhi.js', '/old', '/alarm-geo.json?v=1']) { const raw = await ask(url); assert.strictEqual(raw.code, 200); assert.ok(!raw.head['content-encoding']); assert.ok(raw.body.length > 1000);
    for (const e of ['br', 'gzip']) { const z = await ask(url, { 'accept-encoding': e === 'br' ? 'gzip, deflate, br' : 'gzip' }); assert.strictEqual(z.head['content-encoding'], e); assert.strictEqual(z.head.vary, 'accept-encoding'); assert.strictEqual(z.body, raw.body); assert.ok(z.buf.length < raw.buf.length / 2, url); assert.strictEqual(+z.head['content-length'], z.buf.length);
      const again = await ask(url, { 'accept-encoding': e, 'if-none-match': z.head.etag }); assert.strictEqual(again.code, 304); assert.strictEqual(again.buf.length, 0); }
    assert.strictEqual((await ask(url, { 'if-none-match': '"інше"' })).code, 200); }
  assert.ok(!(await ask('/', { 'accept-encoding': 'br;q=0, gzip;q=0' })).head['content-encoding']);
  assert.strictEqual((await ask('/')).head['cache-control'], 'no-cache', 'сторінку телефон щоразу звіряє з сервером');
});
test('кеш курсу: зберігаємо лише перельоти, яких немає в історії з репозиторію', () => {
  const seed = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '..', 'course-seed.json.gz')))), [k1, k2] = Object.keys(seed.s).slice(-2), put = s => T.CACHE_MERGE[T.CFILE]({ v: 1, sv: T.CSEED.sv, s, bad: {}, log: [], pend: [] });
  T.CKEYS.add(k1); put({ [k1]: seed.s[k1], [k2]: seed.s[k2] }); assert.ok(T.CSMP[k1] && T.CSMP[k2], 'мережа вчиться на всіх');
  assert.deepStrictEqual(Object.keys(T.courseDump().s), [k2], 'у «Збережені» йде лише те, чого немає в репозиторії');
});
test('сторінка: слухає зміни, просить пропущене, лінію фронту качає раз', () => {
  assert.match(html, /new EventSource\('api\/stream\?d=1&v='\+EV\.v\)/); assert.match(html, /EV\.want=d\.v;poll\(\)/); assert.strictEqual(html.split("fetch('api/front')").length - 1, 2, 'другий — лише якщо перший не вдався');
});
