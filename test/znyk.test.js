'use strict';
// «Знешкоджено» людям не показуємо (27.12): на карті, у списку, у картці й у даних, які віддає сайт, така ціль зникає так само, як «сигнал зник».
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { load } = require('./harness'), POT = require('../potik'), ROOT = path.join(__dirname, '..'), PUB = path.join(ROOT, 'public'), MIN = 60000;
const clock = { t: Date.UTC(2026, 11, 27, 18, 0) };
class D extends Date { constructor(...x) { if (x.length) super(...x); else super(clock.t); } static now() { return clock.t; } }
const make = () => load(undefined, { Date: D, exports: ['posts', 'ingest', 'refreshEvents', 'HANDLE', 'EVLOG', 'events', 'peremPub', 'endPub', 'DLT'] });
const get = async (T, url) => { let b = ''; await new Promise(ok => T.HANDLE({ url, method: 'GET', headers: {}, on() { }, socket: {} }, { headersSent: false, writeHead() { return this; }, setHeader() { }, write() { }, end(x) { b = String(x ?? ''); ok(); } })); return b; };
const hm = m => new Date(clock.t - m * MIN).toLocaleTimeString('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' });
const post = (T, end) => { T.posts.clear(); T.ingest('ShoKudaNik', 7000, clock.t, `🟢 Загроза FPV\n◻️ ${hm(1)} ${end}\n◻️ ${hm(3)} НЗФ\n◻️ ${hm(6)} Острів`, 'web'); T.refreshEvents(); };

test('усе, що віддає сайт, однакове для «Знешкоджено» й «Сигнал зник», а сам сервер знає справжнє', async () => {
  const see = async end => { const T = make(); post(T, end); const inner = T.events().find(e => e.type === 'fpv').endK, log = Object.values(T.EVLOG)[0].endK;
    return { inner, log, out: [await get(T, '/api/events'), (await get(T, '/api/events?d=1&v=x')).replace(/"v":"[^"]+"/, ''), await get(T, '/api/replay?h=2'), T.DLT.since('').replace(/"v":"[^"]+"/, '')] }; };
  const a = await see('Знешкоджено'), b = await see('Сигнал зник');
  assert.strictEqual(a.inner, 'down'); assert.strictEqual(a.log, 'down'); assert.strictEqual(b.inner, 'lost');
  assert.deepStrictEqual(a.out, b.out); for (const x of a.out) { assert.ok(x.includes('"endK":"lost"'), x.slice(0, 200)); assert.ok(!/down|знешкодж/i.test(x)); }
});
test('інші кінці не змінились', async () => {
  for (const [t, k] of [['Впав', 'fell'], ['Впав в акваторії', 'water'], ['Відбій загрози', 'clear'], ['Вилетів за межі району', 'out']]) { const T = make(); post(T, t); assert.strictEqual(JSON.parse(await get(T, '/api/events'))[0].endK, k, t); }
});
test('заголовок зі словом «знешкоджено» теж не доходить; список порушень перемир\'я — «Сигнал зник»', () => {
  const T = make(), e = { endK: 'down', header: 'Ціль знешкоджено', id: 1 }; assert.strictEqual(JSON.stringify(T.endPub(e)), JSON.stringify({ endK: 'lost', header: '', id: 1 })); assert.strictEqual(e.endK, 'down', 'сама ціль на сервері не змінюється');
  const r = { n: 2, list: [{ id: 1, end: 'Знешкоджено' }, { id: 2, end: 'Впав' }] }; assert.strictEqual(JSON.stringify(T.peremPub(r)), JSON.stringify({ n: 2, list: [{ id: 1, end: 'Сигнал зник' }, { id: 2, end: 'Впав' }] })); assert.strictEqual(r.list[0].end, 'Знешкоджено');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(T.peremPub({ off: true }))), { off: true });
});
test('у файлах сторінки немає ні слова, ні окремого вигляду чи звуку', () => {
  for (const f of fs.readdirSync(PUB)) if (/\.(html|js|css)$/.test(f)) { const h = fs.readFileSync(path.join(PUB, f), 'utf8'); assert.ok(!/знешкодж/i.test(h), f); assert.ok(!/['"]down['"]|#fx \.down|class="xl"/.test(h), f); }
  assert.ok(/знешкоджено/.test(fs.readFileSync(path.join(ROOT, 'adminka', 'redaktor.js'), 'utf8')), 'у панелі власника слово лишається');
});
