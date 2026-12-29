'use strict';
// Сотня людей відкриває карту водночас: сервер готує кожну відповідь раз на всіх, а не для кожного наново
const test = require('node:test'), assert = require('node:assert'), zlib = require('zlib');
const { load } = require('./harness'), POT = require('../potik');
const ask = (send, enc, inm) => new Promise(ok => { const r = { code: 0, h: {}, destroyed: false, writeHead(c, h) { r.code = c; r.h = h || {}; return r; }, end(b) { ok({ code: r.code, h: r.h, body: Buffer.isBuffer(b) ? b : Buffer.from(String(b ?? '')) }); } };
  send({ method: 'GET', headers: { ...(enc ? { 'accept-encoding': enc } : {}), ...(inm ? { 'if-none-match': inm } : {}) } }, r); });

test('готове спільне: збираємо раз, наново — коли змінилось те, від чого залежить, або минув час', () => {
  let t = 1000, n = 0; const one = POT.shared({ now: () => t }), get = (ver, ms = 5000) => one('k', ver, ms, () => 'v' + ++n);
  for (let i = 0; i < 100; i++) assert.strictEqual(get('a').body, 'v1');
  assert.strictEqual(get('b').body, 'v2'); t += 4999; assert.strictEqual(get('b').body, 'v2'); t += 1; assert.strictEqual(get('b').body, 'v3');
  t -= 60000; assert.strictEqual(get('b').body, 'v4', 'годинник пішов назад — не тримаємо старе');
});
test('зібране вийшло таким самим — лишається вже стиснене', () => {
  let t = 0; const one = POT.shared({ now: () => t }), a = one('k', 1, 10, () => 'те саме'); t = 50; const b = one('k', 2, 10, () => 'те саме'); assert.strictEqual(a, b); assert.notStrictEqual(one('k', 3, 10, () => 'інше'), a);
  const c = one('f', 1, 10, () => Buffer.from('файл')); t = 100; assert.strictEqual(one('f', 2, 10, () => Buffer.from('файл')), c);
});
test('забагато різних відповідей — найдавніші забуваємо', () => { let n = 0; const one = POT.shared({ now: () => 0, max: 3 }); for (const k of ['a', 'b', 'c', 'd']) one(k, 1, 99, () => k + ++n); assert.strictEqual(one('d', 1, 99, () => 'ні').body, 'd4'); assert.strictEqual(one('a', 1, 99, () => 'знов').body, 'знов'); });
test('готове віддається так само, як звичайне: br, gzip, без стиснення, «не змінилось»', async () => {
  const text = JSON.stringify(Array.from({ length: 300 }, (_, i) => ({ i, n: 'Нововоронцовка' }))), x = POT.shared()('k', 1, 1e9, () => text), h = { 'content-type': 'application/json' };
  for (const keep of [true, false]) {
    const a = await ask((q, r) => POT.send(q, r, x, h, { keep }), 'gzip, br'), b = await ask((q, r) => POT.send(q, r, text, h, { keep }), 'gzip, br'); assert.deepStrictEqual(a, b); assert.strictEqual(zlib.brotliDecompressSync(a.body).toString(), text);
    const g = await ask((q, r) => POT.send(q, r, x, h, { keep }), 'gzip'); assert.strictEqual(zlib.gunzipSync(g.body).toString(), text); assert.strictEqual((await ask((q, r) => POT.send(q, r, x, h, { keep }))).body.toString(), text);
  }
  const e = (await ask((q, r) => POT.send(q, r, x, h, { keep: true }), 'br')).h.etag, z = await ask((q, r) => POT.send(q, r, x, h, { keep: true }), 'br', e); assert.strictEqual(z.code, 304); assert.strictEqual(z.body.length, 0);
});
test('сто запитів водночас дістають ту саму відповідь, зібрану раз; зміна в журналі видна одразу', async () => {
  const T = load(undefined, { exports: ['HANDLE', 'EVLOG', 'ingest', 'refreshEvents', 'evCache', 'GZ', 'endPub'] }); let n = 0; const L = T.GZ.towns; Object.defineProperty(T.GZ, 'towns', { configurable: true, get() { n++; return L; } });
  const get = url => ask((q, r) => T.HANDLE({ ...q, url, socket: {}, on() { } }, Object.assign(r, { setHeader() { }, write() { } })), 'br'), un = x => JSON.parse(x.h['content-encoding'] ? zlib.brotliDecompressSync(x.body) : x.body);
  for (const url of ['/api/replay?h=72', '/api/threats?h=72', '/api/areas', '/api/front', '/']) { const all = await Promise.all(Array.from({ length: 100 }, () => get(url))); for (const x of all) { assert.strictEqual(x.code, 200, url); assert.ok(x.body.equals(all[0].body), url); } }
  n = 0; await Promise.all(Array.from({ length: 100 }, () => get('/api/places'))); assert.ok(n >= 1 && n <= 2, 'місця зібрано ' + n + ' раз(и) на сто запитів');
  assert.strictEqual(un(await get('/api/events')).length, 0); assert.strictEqual(un(await get('/api/replay?h=2')).length, 0);
  assert.ok(T.ingest('ShoKudaNik', 900001, Date.now(), '🔴 Загроза FPV\n🔺 Нікополь', 'web')); T.refreshEvents();
  assert.strictEqual(un(await get('/api/events')).length, 1); assert.strictEqual(un(await get('/api/replay?h=2')).length, 1);
});
test('пам\'ять для назв і київського часу дає рівно те саме, що й розрахунок', () => {
  const T = load(undefined, { exports: ['norm', 'normRaw', 'kyivOffset', 'kyivOffsetRaw'] });
  for (const s of ['с. Осокорівка', 'Нововоронцовська СТГ', 'ВЗРЫВ за пределы', 'Ґанок’с', 'Hікополь', '', null, undefined, 5, 'я'.repeat(500)]) for (let i = 0; i < 2; i++) assert.strictEqual(T.norm(s), T.normRaw(s));
  for (const d of [Date.UTC(2026, 2, 28, 22), Date.UTC(2026, 9, 24, 22), Date.UTC(2026, 11, 31, 20)]) for (let t = d; t < d + 8 * 3600e3; t += 7 * 60000 + 13337) assert.strictEqual(T.kyivOffset(t), T.kyivOffsetRaw(t), new Date(t).toISOString());
});
test('після оновлення сторінки перезавантажуються не всі в одну мить', () => { const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'index.html'), 'utf8'); assert.match(html, /setTimeout\(chk,15000\)\},4000\+Math\.random\(\)\*26000\)/); });
