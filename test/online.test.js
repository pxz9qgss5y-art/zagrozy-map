'use strict';
// Лічильник «онлайн»: рахує людей, у яких карта зараз на екрані, а не вкладки чи потоки.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');

const T0 = Date.UTC(2026, 11, 22, 10, 0), SEC = 1000;
const PHONE = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36';
const id = n => String(n).padStart(16, '0');
// новий запуск сервера; see — запит сторінки до /api/status, n — що сервер відповів би в цю мить
const start = () => {
  const T = load(undefined, { exports: ['onlineSeen', 'onlineN'] });
  return { see: (query, sec, ip = '1.1.1.1', ua = PHONE) => T.onlineSeen(new URLSearchParams(query), ip, ua, T0 + sec * SEC), n: sec => T.onlineN(T0 + sec * SEC) };
};
const S = start();   // спільний сервер: кожен тест починає через годину після попереднього, коли всі вже «вийшли»
let hour = 0; const later = () => { const h = ++hour * 3600; return { see: (q, s, ip, ua) => S.see(q, h + s, ip, ua), n: s => S.n(h + s) }; };
S.see('v=' + id(1), 0);

test('дві вкладки однієї людини — одна людина', () => {
  const A = later();
  A.see('v=' + id(1), 0); A.see('v=' + id(1), 3); A.see('v=' + id(1), 15); A.see('v=' + id(1), 18);
  assert.strictEqual(A.n(20), 1);
});

test('різні люди за однією адресою мобільного оператора рахуються окремо', () => {
  const A = later();
  for (let i = 1; i <= 30; i++) A.see('v=' + id(i), i / 10, '100.64.0.1');
  assert.strictEqual(A.n(10), 30);
});

test('закрита сторінка зникає з лічби за 45 с, один загублений запит — ні', () => {
  const A = later();
  A.see('v=' + id(1), 0); A.see('v=' + id(2), 0);
  A.see('v=' + id(1), 15); A.see('v=' + id(1), 30); A.see('v=' + id(1), 45);
  assert.strictEqual(A.n(40), 2, 'запити другої на 15-й і 30-й секунді загубились — ще рахуємо');
  assert.strictEqual(A.n(46), 1, 'друга сторінка закрита');
});

test('згорнута карта не рахується, а повернення додає людину одразу', () => {
  const A = later();
  A.see('v=' + id(1), 0); A.see('v=' + id(2), 0);
  for (const s of [15, 30, 45, 60]) { A.see('v=' + id(1), s); A.see('h', s); }
  assert.strictEqual(A.n(61), 1);
  A.see('v=' + id(2), 62);
  assert.strictEqual(A.n(62), 2);
});

test('перезапуск сервера: поки сторінки не озвались — без числа, потім усі на місці', () => {
  const B = start();
  assert.strictEqual(B.n(0), null, 'ще ніхто не озвався');
  for (let i = 0; i < 15; i++) B.see('v=' + id(i), 100 + i);   // сторінки питають раз на 15 с, кожна у свою секунду
  assert.strictEqual(B.n(101), null, 'не показуємо «2 онлайн», коли людей 15');
  assert.strictEqual(B.n(120), 15);
});

test('сторінки, відкриті до оновлення карти, рахуються приблизно, а програми — ні', () => {
  const A = later();
  A.see('', 0, '2.2.2.2'); A.see('', 15, '2.2.2.2'); A.see('', 1, '3.3.3.3');
  A.see('', 2, '4.4.4.4', 'curl/8.5.0'); A.see('', 2, '5.5.5.5', 'ZagrozyApp/1 Android'); A.see('', 2, '6.6.6.6', 'Mozilla/5.0+(compatible; UptimeRobot/2.0)');
  assert.strictEqual(A.n(20), 2);
});

test('вигаданими номерами лічильник не накрутити', () => {
  const A = later();
  A.see('v=1', 0); A.see('v=' + 'x'.repeat(16), 0); A.see('v=', 0);
  assert.strictEqual(A.n(1), 0, 'номер не того вигляду');
  for (let i = 0; i < 1000; i++) A.see('v=' + id(i), 1, '7.7.7.7');
  assert.strictEqual(A.n(2), 200, 'з однієї адреси — не більше 200');
  A.see('v=' + id(5000), 2, '8.8.8.8');
  assert.strictEqual(A.n(2), 201, 'іншим людям це не заважає');
});

// ---------- Числа лише для адміна: застосунки на зв'язку й максимуми (/admin) ----------
const ONA = require('../onlain');
const { EventEmitter } = require('node:events');
const APP = 'ZagrozyApp/1 Android', WEBVIEW = PHONE + ' ZagrozyApp/1';
const X = load(undefined, { exports: ['HANDLE', 'streams', 'process', 'REK', 'rekTick', 'rekSave', 'RKFILE', 'CACHE_STATE', 'CACHE_GET', 'isoDay', 'ADMF', 'debugPage'] });
// справжній запит до сервера без мережі: відповідь, коли вона завершилась (або одразу, якщо це потік)
const ask = (url, { method = 'GET', headers = {}, body = '', ip = '9.9.9.9' } = {}) => new Promise(done => {
  const req = Object.assign(new EventEmitter(), { url, method, headers: { 'user-agent': PHONE, 'cf-connecting-ip': ip, host: 'x', ...headers }, socket: {}, destroy() { } });
  const r = { code: 0, head: {}, body: '', req }, res = Object.assign(new EventEmitter(), { headersSent: false, writableLength: 0, setHeader() { }, writeHead(c, h) { r.code = c; r.head = h || {}; }, write(s) { r.body += s; if (url === '/api/stream') done(r); }, end(s) { r.body += s || ''; done(r); }, destroy() { } });
  X.HANDLE(req, res); if (method === 'POST') setImmediate(() => { req.emit('data', body); req.emit('end'); req.emit('close'); });
});
const login = (key, ip) => ask('/admin', { method: 'POST', body: new URLSearchParams({ key }).toString(), ip });
const DAY = 86400e3, h = (hh, mm = 0) => Date.UTC(2026, 11, 24, hh - 2, mm);   // 24 грудня за Києвом

test('максимум: за день починається з нуля опівночі, за весь час — ні', () => {
  const r = ONA.empty();
  ONA.add(r, '2026-12-24', h(10), { online: 4, apps: 50, conns: 60 }); ONA.add(r, '2026-12-24', h(11), { online: 9, apps: 48, conns: 61 }); ONA.add(r, '2026-12-24', h(12), { online: 3, apps: 20, conns: 25 });
  assert.deepStrictEqual(r.days['2026-12-24'], { online: { n: 9, t: h(11) }, apps: { n: 50, t: h(10) }, conns: { n: 61, t: h(11) } });
  ONA.add(r, '2026-12-25', h(24, 1), { online: 2, apps: 51, conns: 53 });
  assert.strictEqual(r.days['2026-12-25'].online.n, 2); assert.strictEqual(r.days['2026-12-24'].online.n, 9);
  assert.deepStrictEqual([r.all.online.n, r.all.apps.n, r.all.conns.n], [9, 51, 61]);
  assert.strictEqual(ONA.add(r, '2026-12-25', h(24, 2), { online: 2, apps: 51, conns: 53 }), false, 'нічого нового — нічого не зберігаємо');
});
test('максимум: день рахується за Києвом', () => { assert.strictEqual(X.isoDay(Date.UTC(2026, 11, 24, 21, 59)), '2026-12-24'); assert.strictEqual(X.isoDay(Date.UTC(2026, 11, 24, 22, 0)), '2026-12-25'); });
test('максимум: перші секунди після запуску, коли людей ще не пораховано, не стають нулем', () => {
  const r = ONA.empty(); ONA.add(r, '2026-12-24', h(10), { online: null, apps: 0, conns: 0 });
  assert.strictEqual(r.all.online, undefined); assert.strictEqual(r.all.apps.n, 0);
});
test('максимум: перезапуск не стирає збережене й не зменшує його', () => {
  const old = ONA.empty(); ONA.add(old, '2026-12-23', h(10) - DAY, { online: 12, apps: 70, conns: 80 }); ONA.add(old, '2026-12-24', h(9), { online: 5, apps: 66, conns: 70 });
  const now = ONA.empty(); ONA.add(now, '2026-12-24', h(13), { online: 6, apps: 3, conns: 5 });
  const m = ONA.merge(JSON.parse(JSON.stringify(old)), now);
  assert.deepStrictEqual([m.all.online.n, m.all.apps.n, m.days['2026-12-24'].online.n, m.days['2026-12-24'].apps.n, m.from], [12, 70, 6, 66, h(10) - DAY]);
  assert.deepStrictEqual(ONA.merge(now, old), m, 'порядок злиття не важливий');
  assert.deepStrictEqual(ONA.merge(null, now), ONA.merge(now, undefined)); assert.strictEqual(ONA.merge({ all: { online: { n: 'x' } }, days: { '../..': {} } }, now).all.online.n, 6, 'зіпсований файл не шкодить');
});
test('максимум: доки збережене не прочитано, сервер нічого не записує поверх нього', () => {
  X.rekTick(); const st = X.CACHE_STATE[X.RKFILE];
  delete X.CACHE_STATE[X.RKFILE]; assert.strictEqual(X.rekSave(), null);
  X.CACHE_MERGE[X.RKFILE]({ v: 1, from: 5, all: { apps: { n: 118, t: 5 } }, days: {} });
  assert.strictEqual(X.CACHE_GET[X.RKFILE]().all.apps.n, 118, 'прочитане пізніше додається'); X.CACHE_STATE[X.RKFILE] = st || 'ok';
  assert.notStrictEqual(X.rekSave(), null, 'а тепер зберігає');
});
test('застосунки на зв’язку: фонова служба — застосунок, сторінка в застосунку й браузер — ні', async () => {
  X.process.env.ADMIN_KEY = 'ключ-для-тесту-1234';
  for (const ua of [APP, APP, APP, WEBVIEW, PHONE]) await ask('/api/stream', { headers: { 'user-agent': ua } });
  const c = (await login('ключ-для-тесту-1234')).head['set-cookie'].split(';')[0], p = (await ask('/admin', { headers: { cookie: 'a=1; ' + c } })).body;
  const now = name => +p.split('<h2>' + name)[1].match(/зараз<\/span><b>(\d+)/)[1];
  assert.strictEqual(now('Застосунки'), 3); assert.strictEqual(now('Усі'), 5);
});
test('лише для адміна: у відкритих адресах цих чисел немає', async () => {
  const s = JSON.parse((await ask('/api/status?h')).body);
  for (const k of ['clients', 'apps', 'conns', 'max', 'rek']) assert.ok(!(k in s), k); assert.ok('online' in s, 'число «онлайн» для всіх лишилось');
  for (const body of [(await ask('/debug')).body, (await ask('/admin')).body, (await ask('/api/nejronka')).body, (await ask('/onlain-rekordy.json')).body]) assert.doesNotMatch(body, /за весь час<|на зв’язку<|"conns"/);
  for (const cookie of ['zadm=', 'zadm=' + '0'.repeat(64), 'zadm=undefined']) assert.doesNotMatch((await ask('/admin', { headers: { cookie } })).body, /за весь час</);
});
test('вхід адміна: чужий ключ не пускає, перебір зупиняється, новий ключ у Render скасовує старі входи', async () => {
  const k = X.process.env.ADMIN_KEY = 'ключ-для-тесту-1234'; X.ADMF.clear();
  const ok = await login(k); assert.strictEqual(ok.code, 303); assert.match(ok.head['set-cookie'], /HttpOnly; Secure/); assert.ok(!ok.head['set-cookie'].includes(k));
  for (let i = 0; i < 10; i++) { const r = await login('не той ' + i); assert.strictEqual(r.code, 403); assert.ok(!r.head['set-cookie']); }
  assert.strictEqual((await login(k)).code, 429, 'після 10 помилок — пауза'); assert.strictEqual((await login(k, '8.8.4.4')).code, 303, 'на інших це не діє');
  const nej = await ask('/nejronka', { method: 'POST', body: 'key=x&act=retrain' }); assert.strictEqual(nej.code, 403, 'той самий ключ не можна підбирати й через сторінку мережі');
  const cookie = ok.head['set-cookie'].split(';')[0]; assert.match((await ask('/admin', { headers: { cookie } })).body, /за весь час</);
  X.process.env.ADMIN_KEY = 'інший-ключ-98765'; assert.doesNotMatch((await ask('/admin', { headers: { cookie } })).body, /за весь час</);
  delete X.process.env.ADMIN_KEY; const none = await ask('/admin', { headers: { cookie } }); assert.match(none.body, /ще не задано/); assert.doesNotMatch(none.body, /за весь час</); assert.strictEqual((await login('')).code, 403);
});
