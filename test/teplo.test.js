'use strict';
// Теплова карта: історія збігається з лічильником перемир'я, нові цілі дописуються, адмін бачить усе, а люди — лише перемир'я і лише з його дозволу.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib'), { EventEmitter } = require('events');
const ROOT = path.join(__dirname, '..'), TP = require('../teplo'), C = require('../peremyrya.json'), RIZ = C.bulo[0], FROM = Date.parse(RIZ.from), TO = Date.parse(RIZ.to), MIN = 60000, HOUR = 3600e3;
const H = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'istoriia-teplo.json.gz')))), m = t => Math.round((t - TP.T0) / MIN), IN = H.list.filter(x => x[1] >= m(FROM) && x[1] < m(TO));
const T = TP.table(fs.readFileSync(path.join(ROOT, 'mistsia.csv'), 'utf8')), reg = x => x[3].length > 0 && T.P[x[3][0]].reg;
// час рядка — найближчий такий час не пізніше за допис (Київ, +2)
const rowTime = (hm, t) => { let x = Math.floor((t + 2 * HOUR) / 864e5) * 864e5 - 2 * HOUR + (+hm.slice(0, 2) * 60 + +hm.slice(3, 5)) * MIN; if (x > t + 5 * MIN) x -= 864e5; return x; };

test('перемир’я: ті самі 80 порушень, що порахував лічильник: 79 FPV і артобстріл', () => {
  assert.strictEqual(IN.length, 80); assert.strictEqual(new Set(IN.map(x => x[0])).size, 80); assert.strictEqual(IN.filter(x => TP.KIND[x[2]] === 'fpv').length, 79); assert.strictEqual(IN.filter(x => TP.KIND[x[2]] === 'arty').length, 1);
  assert.deepStrictEqual([IN.filter(x => x[3].length && !reg(x)).length, IN.filter(reg).length, IN.filter(x => !x[3].length).length], [66, 13, 1]);
});
test('історія: з 1 січня 2026, без повторів, усі місця з таблиці власника', () => {
  assert.strictEqual(H.from, Date.parse('2026-01-01T00:00+02:00')); assert.ok(H.to > TO); assert.ok(H.list.length > 38000); assert.strictEqual(new Set(H.list.map(x => x[0])).size, H.list.length);
  for (const x of H.list) { assert.ok(x[1] >= m(H.from) && x[1] < m(H.to) && x[3].length % 2 === 0, x[0]); for (let i = 0; i < x[3].length; i += 2) if (!T.P[x[3][i]] || x[3][i + 1] < 0 || x[3][i + 1] > 1440) assert.fail(JSON.stringify(x)); }
});
test('місця: назва громади лише коли точнішого немає, однакові назви — найближча з тієї самої громади', () => {
  const at = tx => TP.places(T, tx, Date.UTC(2026, 11, 24, 10), rowTime).at.map(q => T.P[q[0]]);
  assert.deepStrictEqual(at('🟢 Загроза FPV\n◻️ 11:20 Сигнал зник\n◻️ 11:13 Стара частина\n◻️ 11:13 Нікополь').map(r => r.n), ['Стара частина']); assert.deepStrictEqual(at('🟢 Загроза FPV\n◻️ 11:20 Сигнал зник\n◻️ 11:13 Марганецька ТГ').map(r => [r.n, r.reg]), [['Марганецька МТГ', true]]);
  assert.deepStrictEqual(at('🟢 Загроза FPV\n◻️ 11:15 АТБ\n◻️ 11:14 Кристал\n◻️ 11:14 СШ №24\n◻️ 11:13 Нікополь').map(r => r.i).pop(), 54, 'АТБ поруч зі школою №24'); assert.deepStrictEqual(at('🟢 Загроза FPV\n◻️ 11:14 Небувале Місце'), []);
  assert.deepStrictEqual(at('🟢 Загроза FPV\n◻️ 11:16 Пляжі\n◻️ 11:15 Стара частина\n◻️ 11:14 Пляжі').map(r => r.n), ['Пляжі', 'Стара частина'], 'місце двічі за політ — один раз');
});
const make = (o = {}) => { const X = { posts: [], t: H.to + 5 * HOUR, on: false, off: [], saved: [] }; X.M = TP.create({ dir: ROOT, posts: () => X.posts, rowTime, truce: () => ({ from: FROM, to: TO, on: X.on }), off: () => X.off, now: () => X.t, save: r => { X.saved.push(JSON.parse(JSON.stringify(r))); }, ...o }); return X; };
const hm = t => new Date(t + 2 * HOUR).toISOString().slice(11, 16), fpv = (t, pl, end = 'Впав') => ({ t: t + MIN, text: `🟢 Загроза FPV\n◻️ ${hm(t)} ${end}\n◻️ ${hm(t)} ${pl}` });
test('нові цілі дописуються після історії, переживають перезапуск і стирання журналу', () => {
  const X = make(), a = H.to + HOUR, b = H.to + 3 * HOUR; X.posts = [[900001, fpv(H.to - 2 * HOUR, 'с. Капулівка')], [900002, fpv(a, 'с. Мусіївка')], [900003, fpv(b, 'Стара частина')]];
  X.M.tick(); assert.strictEqual(X.M.admin().list.length, 0, 'поки збережене не прочитано, нічого не пишемо'); X.M.load(null); X.M.tick(); assert.deepStrictEqual(X.M.admin().list.map(x => x[0]), [900002, 900003], 'те, що вже в історії, не подвоюється'); assert.strictEqual(X.saved.length, 1);
  X.posts.splice(1, 1); X.t += 80 * HOUR; X.posts = [[900009, fpv(X.t - HOUR, 'с. Мусіївка')]]; X.M.tick(); assert.deepStrictEqual(X.M.admin().list.map(x => x[0]), [900002, 900003, 900009], 'журнал стерся, цілі лишились');
  const Y = make(); Y.t = X.t; Y.posts = X.posts; Y.M.load(X.M.rec()); Y.M.tick(); assert.deepStrictEqual(Y.M.admin().list, X.M.admin().list); Y.posts = null; Y.M.tick(); assert.strictEqual(Y.M.admin().list.length, 3, 'журналу ще немає — нічого не губимо');
});
test('оновлений допис замінює попередній, а не додається', () => {
  const X = make(), a = X.t - 2 * HOUR; X.M.load(null); X.posts = [[900001, { t: a, text: `🔴 Загроза FPV\n🔺 ${hm(a)} Стара частина` }]]; X.M.tick(); assert.strictEqual(X.M.admin().list.length, 1);
  X.posts = [[900001, { ...X.posts[0][1], gone: a + 2 * MIN }], [900002, { t: a + 2 * MIN, text: `🟢 Загроза FPV\n◻️ ${hm(a + 2 * MIN)} Впав\n◻️ ${hm(a + MIN)} Пляжі\n◻️ ${hm(a)} Стара частина` }]]; X.M.tick(); const l = X.M.admin().list; assert.deepStrictEqual(l.map(x => x[0]), [900002]); assert.strictEqual(l[0][3].length, 4);
});
const data = b => JSON.parse(b.match(/<script id="data"[^>]*>([\s\S]*?)<\/script>/)[1]);
test('людям: нічого, доки власник не ввімкнув; потім лише перемир’я', () => {
  const X = make(); X.M.load(null); X.posts = [[900002, fpv(H.to + HOUR, 'с. Мусіївка')]]; X.M.tick(); assert.strictEqual(X.M.open(), null); X.on = true; const d = X.M.open(); assert.strictEqual(d.list.length, 80); assert.ok(d.list.every(x => x[1] >= m(FROM) && x[1] < m(TO))); assert.ok(d.pub && !d.hist && !d.home);
  X.off = [[221117, X.t]]; assert.strictEqual(X.M.open().list.length, 79, '«Не рахувати» діє і тут'); X.off = []; assert.strictEqual(X.M.open().list.length, 80, 'рахувати знову'); X.off = [[221117, X.t]]; X.M.open(); X.off = []; X.t += 97 * HOUR; assert.strictEqual(X.M.open().list.length, 79, 'позначка застаріла в журналі правок, а вилучення лишилось'); X.on = false; assert.strictEqual(X.M.open(), null, 'вимкнув — сторінки знову немає'); const b = X.M.page(d, 'sha384-x'); assert.ok(b.length < 60000); assert.ok(!/api\/(stream|events|status|replay)/.test(b));
});
test('сервер: /teplo відповідає 404, доки не ввімкнено; панель знає перемикач', () => {
  const s = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8'), a = fs.readFileSync(path.join(ROOT, 'pravky-api.js'), 'utf8'); assert.match(s, /if \(p === '\/teplo'\)[\s\S]{0,200}TEPLO\.open\(\); if \(!d\) \{ res\.writeHead\(404\)/); for (const k of ['on', 'vsim']) assert.match(a, new RegExp("k: 'teplo\\." + k + "'[^\\n]*def: false")); assert.match(s, /'teplo\.js', 'istoriia-teplo\.json\.gz'/);
  assert.ok(!fs.readFileSync(path.join(ROOT, 'public', 'index.html'), 'utf8').includes('teplo-istoriia')); assert.match(fs.readFileSync(path.join(ROOT, 'adminka', 'redaktor.js'), 'utf8'), /href="\$\{root\}\/teplo"/);
});
test('адмін: сторінка й історія лише після входу', async () => {
  const X = make(); X.M.load(null); const sent = [], A = require('../adminka')({ dir: ROOT, base: () => 'https://karta', save: async () => { }, send: async t => { sent.push(t); }, when: () => '', numbers: () => '', teplo: () => X.M, now: () => 1.8e12, later() { }, N: 1024 }); A.actions({}); await A.load(null); const [, tok, code] = sent[0].match(/karta\/([\w-]+)[\s\S]*входу: (\d{8})/), root = '/' + tok;
  const ask = (p, { cookie, form } = {}) => new Promise(ok => { const req = Object.assign(new EventEmitter(), { url: root + p, method: form ? 'POST' : 'GET', headers: cookie ? { cookie } : {} }), res = { head: {}, setHeader() { }, writeHead(c, o) { this.code = c; Object.assign(this.head, o); }, end(b) { ok({ code: this.code, head: this.head, body: b ?? '' }); } }; A.serve(req, res, root + p, { ip: '1', readBody: async () => form }); });
  const cookie = (await ask('/pershyi', { form: { code, nl: 'Illia', np: 'дуже-довгий-пароль', np2: 'дуже-довгий-пароль' } })).head['set-cookie'].split(';')[0];
  const no = await ask('/teplo'); assert.strictEqual(no.code, 303); assert.strictEqual(no.body, ''); assert.strictEqual((await ask('/teplo-istoriia')).code, 401);
  const r = await ask('/teplo', { cookie }); assert.strictEqual(r.code, 200); assert.match(r.head['cache-control'], /no-store/); assert.match(r.head['content-security-policy'], /script-src 'self'/); const d = data(r.body); assert.strictEqual(d.home, root); assert.ok(!d.pub); assert.match(r.body, /'sha384-[\w+/=]{64}'/);
  const h = await ask('/teplo-istoriia', { cookie }); assert.strictEqual(h.head['content-encoding'], 'gzip'); assert.match(h.head['cache-control'], /^private/); assert.strictEqual(JSON.parse(zlib.gunzipSync(h.body)).list.length, H.list.length); assert.ok(h.body.length < 6e5);
});
// розрахунок сторінки без браузера: порожні елементи замість справжніх
test('часова смужка: на початку порожньо, у кінці всі; будь-який період рахується так само, як в історії', () => {
  const X = make(); X.M.load(null); const src = fs.readFileSync(path.join(ROOT, 'adminka', 'teplo.html'), 'utf8').match(/<script>\n'use strict';([\s\S]*?)<\/script>/)[1];
  const el = () => { const e = { style: {}, classList: { add() { }, remove() { }, toggle() { } }, setAttribute(k, v) { e[k] = v; }, append() { }, addEventListener() { }, querySelector: () => el(), querySelectorAll: () => [] }; return e; }, els = {}, D = { ...X.M.admin(), home: '/x' };
  const document = { getElementById: i => els[i] = els[i] || Object.assign(el(), i === 'data' ? { textContent: JSON.stringify(D) } : {}), createElement: el, head: { append() { } }, addEventListener() { }, querySelectorAll: () => [], body: el() };
  const ctx = { document, matchMedia: () => ({ matches: false }), addEventListener() { }, cancelAnimationFrame() { }, requestAnimationFrame: () => 1, Intl, console, fetch: () => new Promise(() => { }) }; ctx.window = ctx; vm.createContext(ctx);
  const P = vm.runInContext(src + ';({ heatAt, freshAt, count, set, show, setAll, L: () => L, T: () => T })', ctx), sum = t => P.heatAt(t).features.reduce((s, f) => s + f.properties.n, 0);
  P.setAll(H.list); P.show(FROM, TO); assert.strictEqual(P.L().length, 80); assert.strictEqual(P.count(FROM), 0); assert.strictEqual(sum(FROM), 0); let last = 0; for (let t = FROM; t <= TO; t += 600e3) { const n = P.count(t); assert.ok(n >= last && sum(t) >= n - 1, 'кожна ціль із місцем одразу на карті'); last = n; }
  const all = IN.reduce((s, x) => s + x[3].length / 2, 0); assert.strictEqual(sum(TO), all); assert.ok(sum(FROM + 40 * HOUR) < all); assert.strictEqual(sum(TO), all, 'назад і вперед — те саме'); assert.strictEqual(P.freshAt(TO).features.length, 0, 'готова карта без спалахів');
  assert.match(els.q.textContent, /^80 порушень/); assert.match(els.n.textContent, /Місце названо для 66, лише громаду для 13 .*, 1 без точки/); P.set(Date.parse('2026-12-24T12:00+02:00')); assert.match(els.c.textContent, /24 грудня, 12:00/); assert.strictEqual(els.q.textContent, '2 із 80');
  const a = Date.parse('2026-03-01T00:00+02:00'), b = Date.parse('2026-04-01T00:00+03:00'), n = H.list.filter(x => x[1] >= m(a) && x[1] < m(b)).length; P.show(a, b); assert.ok(n > 3000); assert.strictEqual(P.count(b), n); assert.match(els.p.textContent, /1 бер.*00:00 – 1 квіт.*00:00/); assert.match(els.q.textContent, /ціл/); P.set(b + 9e9); assert.strictEqual(P.T(), b);
});
test('два перемир’я: новорічне триває — показуємо до цієї хвилини; різдвяне лишилось своїм періодом із 80', () => {
  const NF = Date.parse(C.from), NT = Date.parse(C.to), t0 = NF + 9 * HOUR, tr = () => ({ from: NF, to: NT, on: true, n: C.nazva, bulo: C.bulo }), X = make({ truce: tr }); X.t = t0; X.M.load(null); X.posts = [[900011, fpv(NF - 5 * MIN, 'с. Мусіївка')], [900012, fpv(NF, 'с. Мусіївка')], [900013, fpv(NF + HOUR, 'Стара частина')]]; X.M.tick();
  const pub = X.M.open(); assert.deepStrictEqual(pub.list.map(x => x[0]), [900012, 900013]); assert.strictEqual(pub.truces.length, 1, 'людям — лише теперішнє'); const adm = X.M.admin(); assert.deepStrictEqual(adm.truces, [['Новорічне перемир’я', NF, NT], ['Різдвяне перемир’я', FROM, TO]]);
  const src = fs.readFileSync(path.join(ROOT, 'adminka', 'teplo.html'), 'utf8').match(/<script>\n'use strict';([\s\S]*?)<\/script>/)[1], names = [];
  const open = D => { const el = () => { const e = { style: {}, classList: { add() { }, remove() { }, toggle() { } }, setAttribute(k, v) { e[k] = v; }, append(b) { if (b && b.textContent) names.push(b.textContent); }, addEventListener() { }, querySelector: () => el(), querySelectorAll: () => [] }; return e; }, els = {};
    const document = { getElementById: i => els[i] = els[i] || Object.assign(el(), i === 'data' ? { textContent: JSON.stringify(D) } : {}), createElement: el, head: { append() { } }, addEventListener() { }, querySelectorAll: () => [], body: el() }, ctx = { document, matchMedia: () => ({ matches: false }), addEventListener() { }, cancelAnimationFrame() { }, requestAnimationFrame: () => 1, Intl, console, fetch: () => new Promise(() => { }) };
    ctx.window = ctx; vm.createContext(ctx); return { els, document, P: vm.runInContext(src + ';({ show, setAll, L: () => L, T: () => T })', ctx) }; };
  const Y = open({ ...adm, home: '/x' }); assert.strictEqual(Y.P.T(), t0); assert.match(Y.els.p.textContent, /^Новорічне перемир’я/); assert.strictEqual(Y.els.c.textContent, 'Перемир’я, до 08:01'); assert.strictEqual(Y.els.q.textContent, '2 порушення, 30 грудня – 1 січня'); assert.deepStrictEqual(names.filter(x => /^(Новор|Різдв)/.test(x)), ['Новорічне перемир’я', 'Різдвяне перемир’я']);
  Y.P.setAll(H.list.concat(adm.list)); Y.P.show(FROM, TO); assert.strictEqual(Y.els.q.textContent, '80 порушень, 23–25 грудня'); assert.match(Y.els.p.textContent, /^Різдвяне перемир’я/); assert.strictEqual(Y.els.c.textContent, 'Усе перемир’я'); assert.strictEqual(Y.document.title, 'Теплова карта: різдвяне перемир’я');
  X.t = NT + HOUR; const E = open({ ...X.M.admin(), home: '/x' }); assert.strictEqual(E.P.T(), NT, 'після кінця — рівно до 23:01'); assert.strictEqual(E.els.c.textContent, 'Усе перемир’я');
});
// людям замість меню (public/pravky.js): лише коли ввімкнено, тихо і є зв'язок
test('замість меню — лише поки тихо: загроза, втрата зв’язку й ручний рівень одразу повертають карту', () => {
  const src = fs.readFileSync(path.join(ROOT, 'public', 'pravky.js'), 'utf8'), i = src.indexOf('let loudAt=0;'), code = src.slice(i, src.indexOf('\n\nlet was=', i)); let el = null; const store = {};
  const c = { t: 1e12, V: { tp: 5 }, data: [], REPLAY: false, lastOk: 1, ok: true, q: () => el, document: { createElement: () => { const b = {}; return { innerHTML: '', b, querySelector: () => b, remove() { el = null; } }; }, body: { append: d => { el = d; } } }, ls: { get: (k, d) => k in store ? store[k] : d, set: (k, v) => { store[k] = v; } } }; c.window = c; vm.createContext(c); vm.runInContext('const now=()=>t,dataFresh=()=>ok;' + code + ';globalThis.go=teplo', c);
  c.go(); assert.ok(el, 'тихо — показуємо'); assert.match(el.innerHTML, /До карти загроз/); c.data = [{ status: 'active' }]; c.go(); assert.strictEqual(el, null, 'загроза — звичайна карта'); c.data = [{ status: 'ended' }]; c.t += 60e3; c.go(); assert.strictEqual(el, null, 'не блимає'); c.t += 300e3; c.go(); assert.ok(el);
  c.ok = false; c.go(); assert.strictEqual(el, null, 'немає зв’язку'); c.ok = true; c.t += 301e3; c.go(); assert.ok(el); c.V = { tp: 5, riven: { lv: 3 } }; c.go(); assert.strictEqual(el, null, 'рівень вручну'); c.V = { tp: 5 }; c.t += 301e3; c.go(); el.b.onclick(); c.go(); assert.strictEqual(el, null, 'людина закрила'); c.V = { tp: 6 }; c.go(); assert.ok(el, 'увімкнули знову');
  c.V = {}; c.go(); assert.strictEqual(el, null, 'вимкнули'); c.V = { tp: 7 }; c.RED = {}; c.go(); assert.strictEqual(el, null, 'в адміна меню лишається');
});
