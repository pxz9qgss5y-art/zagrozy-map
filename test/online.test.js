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

// ---------- Числа лише для адміна: застосунки на зв'язку, максимуми й адмін-панель за таємним посиланням ----------
const ONA = require('../onlain'), fs = require('node:fs'), path = require('node:path');
const { EventEmitter } = require('node:events');
const APP = 'ZagrozyApp/1 Android', WEBVIEW = PHONE + ' ZagrozyApp/1';
const X = load(undefined, { exports: ['HANDLE', 'streams', 'process', 'REK', 'rekTick', 'rekSave', 'RKFILE', 'CACHE_STATE', 'CACHE_GET', 'isoDay', 'ADMIN'] });
// справжній запит до сервера без мережі: відповідь, коли вона завершилась (або одразу, якщо це потік)
const ask = (url, { method = 'GET', headers = {}, body = '', ip = '9.9.9.9', to = X.HANDLE } = {}) => new Promise(done => {
  const req = Object.assign(new EventEmitter(), { url, method, headers: { 'user-agent': PHONE, 'cf-connecting-ip': ip, host: 'x', ...headers }, socket: {}, destroy() { } });
  const r = { code: 0, head: {}, body: '', req }, res = Object.assign(new EventEmitter(), { headersSent: false, writableLength: 0, setHeader() { }, writeHead(c, h) { r.code = c; r.head = h || {}; }, write(s) { r.body += s; if (url === '/api/stream') done(r); }, end(s) { r.body += s || ''; done(r); }, destroy() { } });
  to(req, res); if (method === 'POST') setImmediate(() => { req.emit('data', body); req.emit('end'); req.emit('close'); });
});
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
// ---------- адмін-панель: окремий екземпляр зі «Збереженими», які бачить лише тест ----------
const ROOT = path.join(__dirname, '..'), makeAdmin = require('../adminka');
const readBody = req => new Promise(r => { let b = ''; req.on('data', d => { b += d; }); req.on('end', () => r(Object.fromEntries(new URLSearchParams(b)))); });
const desk = (o = {}) => { const D = { sent: [], saved: null, t: Date.UTC(2026, 11, 24, 13), fail: 0 };
  D.make = () => D.A = makeAdmin({ dir: ROOT, base: () => 'https://karta', save: async r => { D.saved = JSON.stringify(r); }, send: async t => { if (D.fail) { D.fail--; throw new Error('немає зв’язку'); } D.sent.push(t); }, when: () => 'зараз', numbers: () => '<b>ЧИСЛА</b>', now: () => D.t, later: f => { D.retry = f; }, N: 1024, ...o });
  D.make(); D.ask = (url, q = {}) => ask(url, { ...q, body: new URLSearchParams(q.form || {}).toString(), method: q.form ? 'POST' : 'GET', headers: { ...(q.cookie ? { cookie: q.cookie } : {}) }, to: (req, res) => { if (!D.A.match(url.split('?')[0])) { res.writeHead(404); return res.end('not found'); } D.A.serve(req, res, url.split('?')[0], { ip: q.ip || '9.9.9.9', readBody }); } });
  D.link = () => { const m = D.sent.filter(x => x.includes('https://karta/')).pop(); return { root: '/' + m.match(/https:\/\/karta\/([\w-]+)/)[1], code: m.match(/входу: (\d{8})/)[1] }; };
  return D; };
const jar = r => String(r.head['set-cookie'] || '').split(';')[0], ME = { nl: 'Illia', np: 'дуже-довгий-пароль', np2: 'дуже-довгий-пароль' };
const ready = async o => { const D = desk(o); await D.A.load(null); const { root, code } = D.link(); const r = await D.ask(root + '/pershyi', { form: { code, ...ME } }); return { D, root, code, cookie: jar(r), r }; };

test('застосунки на зв’язку: фонова служба — застосунок, сторінка в застосунку й браузер — ні', async () => {
  for (const ua of [APP, APP, APP, WEBVIEW, PHONE]) await ask('/api/stream', { headers: { 'user-agent': ua } });
  X.rekTick(); assert.strictEqual([...X.streams].filter(r => r.zApp).length, 3); assert.strictEqual(X.streams.size, 5);
});
test('лише для адміна: у відкритих адресах немає ні цих чисел, ні сліду панелі', async () => {
  const s = JSON.parse((await ask('/api/status?h')).body);
  for (const k of ['clients', 'apps', 'conns', 'max', 'rek', 'admin']) assert.ok(!(k in s), k); assert.ok('online' in s, 'число «онлайн» для всіх лишилось');
  for (const url of ['/debug', '/api/nejronka', '/onlain-rekordy.json', '/adminka.json', '/adminka/icon-180.png', '/admin', '/manifest.webmanifest']) assert.doesNotMatch((await ask(url)).body, /за весь час<|на зв’язку<|"conns"|"th"|zadm|Адмін карти/, url);
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8'), /zadm|adminka|Адмін карти|Адмін-панель/, 'звичайна карта про панель не знає');
});
test('посилання: приходить лише в «Збережені», у записі — тільки відбитки, інші адреси — звичайний 404', async () => {
  const D = desk(); assert.strictEqual(D.A.match('/' + 'a'.repeat(32)), 'wait', 'поки збережене не прочитано'); assert.strictEqual((await D.ask('/' + 'a'.repeat(32))).code, 503);
  await D.A.load(null); const { root, code } = D.link(); assert.strictEqual(D.sent.length, 1); assert.match(root, /^\/[\w-]{32}$/);
  assert.ok(!D.saved.includes(root.slice(1)) && !D.saved.includes(code)); assert.strictEqual(JSON.parse(D.saved).sent, true);
  for (const p of ['/' + 'a'.repeat(32), root.slice(0, -1), root + 'a', '/admin', '/', root.toLowerCase()]) if (p !== root) assert.strictEqual(D.A.match(p), '', p);
  const E = desk(); await E.A.load(null); assert.notStrictEqual(E.link().root, root, 'щоразу інше');
});
test('посилання, що не дійшло: надсилаємо ще раз, а після перезапуску робимо нове', async () => {
  const D = desk(); D.fail = 1; await D.A.load(null); assert.strictEqual(D.sent.length, 0); assert.strictEqual(JSON.parse(D.saved).sent, false);
  await D.retry(); assert.strictEqual(D.sent.length, 1); assert.strictEqual(D.A.match(D.link().root), 'yes');
  const E = desk(); E.fail = 9; await E.A.load(null); const old = E.saved; E.fail = 0; E.make(); await E.A.load(JSON.parse(old)); assert.strictEqual(E.sent.length, 1); assert.strictEqual(E.A.match(E.link().root), 'yes');
});
test('перший вхід: без коду з Telegram пароля не створити, навіть знаючи посилання', async () => {
  const D = desk(); await D.A.load(null); const { root, code } = D.link(); assert.match((await D.ask(root)).body, /Перший вхід/);
  const wrong = String((+code + 1) % 1e8).padStart(8, '0');
  assert.strictEqual((await D.ask(root + '/pershyi', { form: { code: wrong, ...ME } })).code, 403); assert.strictEqual((await D.ask(root + '/pershyi', { form: ME })).code, 403);
  for (const bad of [{ np: 'короткий', np2: 'короткий' }, { np2: 'інший-довгий-пароль' }, { nl: 'ab' }, { np: 'мій-illia-пароль', np2: 'мій-illia-пароль' }]) { const r = await D.ask(root + '/pershyi', { form: { code, ...ME, ...bad } }); assert.strictEqual(r.code, 400); assert.strictEqual(jar(r), ''); }
  assert.ok(!JSON.parse(D.saved).h);
  const ok = await D.ask(root + '/pershyi', { form: { code: code.slice(0, 4) + ' ' + code.slice(4), ...ME } }); assert.strictEqual(ok.code, 303); assert.match(ok.head['set-cookie'], /HttpOnly; Secure; SameSite=Lax/);
  assert.ok(!/Illia|illia|дуже-довгий/.test(D.saved), 'логіна й пароля в записі немає'); assert.ok(!JSON.parse(D.saved).ch, 'код більше не діє');
});
test('логін і пароль ніхто не поміняє: ні вдруге першим входом, ні без теперішніх', async () => {
  const { D, root, code, cookie } = await ready(), was = JSON.parse(D.saved).h;
  await D.ask(root + '/pershyi', { form: { code, nl: 'zlodii', np: 'пароль-злодія-1', np2: 'пароль-злодія-1' } });
  const nova = { nl: 'zlodii', np: 'пароль-злодія-1', np2: 'пароль-злодія-1' };
  assert.strictEqual((await D.ask(root + '/zmina', { form: { l: 'Illia', p: ME.np, ...nova } })).head.location, root, 'без входу форми зміни немає');
  assert.strictEqual((await D.ask(root + '/zmina', { cookie, form: { l: 'Illia', p: 'не той пароль', ...nova } })).code, 403);
  await D.A.load(null); assert.strictEqual(JSON.parse(D.saved).h, was, 'і повторне читання кешу їх не стирає');
  const r = await D.ask(root + '/zmina', { cookie, form: { l: 'illia ', p: ME.np, nl: 'hospodar', np: 'зовсім новий пароль', np2: 'зовсім новий пароль' } });
  assert.strictEqual(r.code, 303); assert.notStrictEqual(JSON.parse(D.saved).h, was);
  assert.strictEqual((await D.ask(root + '/chysla', { cookie })).code, 401, 'старі входи не діють'); assert.strictEqual((await D.ask(root + '/chysla', { cookie: jar(r) })).code, 200);
  assert.strictEqual((await D.ask(root + '/vhid', { form: { l: 'illia', p: ME.np } })).code, 403); assert.strictEqual((await D.ask(root + '/vhid', { form: { l: 'hospodar', p: 'зовсім новий пароль' } })).code, 303);
});
test('вхід: переживає перезапуск, чужа печатка не діє, перебір зупиняється', async () => {
  const { D, root, cookie } = await ready(); D.make(); await D.A.load(JSON.parse(D.saved));
  assert.match((await D.ask(root + '/chysla', { cookie })).body, /ЧИСЛА/, 'після перезапуску вхід той самий');
  for (const c of ['', 'zadm=', cookie.slice(0, -1) + (cookie.endsWith('0') ? '1' : '0'), cookie.replace(/=\d/, '=9')]) assert.strictEqual((await D.ask(root + '/chysla', { cookie: c })).code, 401);
  assert.match((await D.ask(root)).body, /Увійти/); assert.doesNotMatch((await D.ask(root)).body, /ЧИСЛА|id="map"/);
  for (let i = 0; i < 10; i++) assert.strictEqual((await D.ask(root + '/vhid', { form: { l: 'illia', p: 'спроба ' + i } })).code, 403);
  assert.strictEqual((await D.ask(root + '/vhid', { form: { l: 'illia', p: ME.np } })).code, 429); assert.strictEqual((await D.ask(root + '/vhid', { ip: '8.8.4.4', form: { l: 'ILLIA', p: ME.np } })).code, 303, 'з іншої адреси власник входить');
  assert.ok(D.sent.some(x => /10 невдалих спроб/.test(x)), 'власника попереджено'); assert.strictEqual((await D.ask(root + '/chysla', { cookie })).code, 200, 'хто вже ввійшов, той працює');
  D.t += 181 * 86400e3; assert.strictEqual((await D.ask(root + '/chysla', { cookie })).code, 401, 'за пів року без візитів — вхід заново');
});
test('сторінки з паролем — без карти й без жодного скрипта; карта з панеллю — та сама карта', async () => {
  const { D, root, cookie } = await ready(), fresh2 = desk(); await fresh2.A.load(null);
  for (const r of [await fresh2.ask(fresh2.link().root), await D.ask(root), await D.ask(root + '/zmina', { cookie })]) { assert.match(r.body, /type="password"/); assert.doesNotMatch(r.body, /<script|https?:\/\//); assert.match(r.head['content-security-policy'], /default-src 'none'/); assert.strictEqual(r.head['cache-control'], 'no-store'); }
  const html = fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8'), m = await D.ask(root, { cookie }); assert.strictEqual(m.code, 200);
  const i = m.body.indexOf('<div id="zadm">'), j = m.body.lastIndexOf('</body>');
  assert.strictEqual((m.body.slice(0, i) + m.body.slice(j)).replaceAll(root + '/app.webmanifest', '/manifest.webmanifest').replaceAll(root + '/icon-180.png', '/apple-touch-icon.png').replace('content="Адмін карти"', 'content="Загрози"')
    .replaceAll(/ integrity=("|&quot;)sha384-[\w+/=]{64}\1 crossorigin=\1anonymous\1/g, '').replace('deck.gl@9.0.41', 'deck.gl@9.0').replace(/s\.integrity='sha384-[\w+/=]{64}';s\.crossOrigin='anonymous';/, ''), html);   // бібліотеки ті самі, лише з печаткою вмісту
  const man = JSON.parse((await D.ask(root + '/app.webmanifest')).body); assert.deepStrictEqual([man.start_url, man.short_name], [root, 'Адмін карти']); assert.strictEqual((await D.ask(root + '/icon-180.png')).head['content-type'], 'image/png');
});
