'use strict';
// Вибір громад для сповіщень (29.12, власник: «Це громади, які включити для сповіщення чи навпаки виключити» → «Зробити»).
// Вибрані громади обмежують лише «нові загрози»: біля «моїх місць» попереджаємо завжди, а коли громаду цілі не знаємо — краще зайве сповіщення.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const srv = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8'), html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const fn = (src, n) => { const i = src.search(new RegExp('^(?:async )?function ' + n + '\\(', 'm')); assert.ok(i >= 0, n); let d = 0; for (let k = src.indexOf('{', src.indexOf(')', i)); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && !--d) return src.slice(i, k + 1) + '\n'; } };
const line = (src, re) => { const m = src.match(re); assert.ok(m, String(re)); return m[0] + '\n'; };
const sq = (a, b) => [[[a, b], [a, b + .1], [a + .1, b + .1], [a + .1, b], [a, b]]];
const NOVO = 'Нововоронцовська СТГ', NIK = 'Нікопольська МТГ', NOLINES = 'Мирівська СТГ';
const HROMS = [{ key: NOVO, lines: sq(47.45, 33.87) }, { key: NIK, lines: sq(47.52, 34.35) }, { key: NOLINES, lines: null }];
const at = (lat, lon, o = {}) => ({ lat, lon, label: 'Місце', t: Date.now(), ...o });
const IN_NOVO = [47.5, 33.92], IN_NIK = [47.56, 34.4], OUT = [48.2, 35.5];
const ev = (id, ll, o = {}) => ({ id, type: 'fpv', status: 'active', t: Date.now(), pts: ll ? [at(...ll)] : [], lines: [], ...o });

function server(subs) {
  const sent = [], c = { Date, Math, JSON, Map, Object, String, Intl, encodeURIComponent, HROMS, SUBS: subs, VAPID: {}, CACHE_STATE: {}, SFILE: 's', VFILE: 'v', SETS: { push: true }, PR: null, PRV: {}, TZ: 'Europe/Kyiv', log() { }, threatChains: () => null, chainOfEv: () => null, canonOf: e => e.id,
    km: (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 75), predictS: () => null, letytDo: () => false, tvEta: () => 0, sendPush: (id, m) => { sent.push([id, m.title]); } };
  vm.createContext(c); vm.runInContext("const BOOT=Date.now()-3600e3,pushed=new Map(),TN={fpv:'FPV'};let prWait=0;\n" + fn(srv, 'pip') + fn(srv, 'hromOfEv') + fn(srv, 'inHroms') + line(srv, /const hromList = .*/) + fn(srv, 'pushCheck') + ';globalThis.T={pushCheck,hromOfEv,inHroms,hromList}', c);
  return { ...c.T, sent };
}
const sub = p => ({ prefs: { all: true, places: [], types: {}, ...p } });

test('сервер: нові загрози приходять лише з вибраних громад, без вибору — з усіх', () => {
  const S = server({ usi: sub({}), novo: sub({ hrom: [NOVO] }), dvi: sub({ hrom: [NOVO, NIK] }) });
  S.pushCheck([ev('a', IN_NOVO), ev('b', IN_NIK), ev('c', OUT)]);
  const n = id => S.sent.filter(x => x[0] === id).length;
  assert.deepStrictEqual([n('usi'), n('novo'), n('dvi')], [3, 1, 2]);
  S.pushCheck([ev('a', IN_NOVO), ev('b', IN_NIK), ev('c', OUT)]); assert.strictEqual(S.sent.length, 6, 'удруге те саме не надсилаємо');
});
test('сервер: загроза залетіла у вибрану громаду пізніше — сповіщення приходить тоді', () => {
  const S = server({ novo: sub({ hrom: [NOVO] }) });
  S.pushCheck([ev('a', IN_NIK)]); assert.strictEqual(S.sent.length, 0);
  S.pushCheck([ev('a', IN_NOVO)]); assert.strictEqual(S.sent.length, 1);
});
test('сервер: біля «моїх місць» попереджаємо попри вибір громад', () => {
  const S = server({ x: sub({ hrom: [NOVO], places: [{ n: 'Робота', lat: IN_NIK[0], lon: IN_NIK[1], r: 3 }] }) });
  S.pushCheck([ev('a', IN_NIK)]); assert.strictEqual(S.sent.length, 1); assert.match(S.sent[0][1], /дуже близько: Робота/);
});
test('сервер: сумніваємось — сповіщаємо (без місця, межі не завантажились, невідома назва громади)', () => {
  const S = server({});
  assert.ok(S.inHroms(ev('a', null), [NOVO]), 'ціль без місця може бути й тут');
  assert.ok(S.inHroms(ev('a', OUT), [NOLINES]), 'меж вибраної громади ще немає');
  assert.ok(!S.inHroms(ev('a', IN_NIK), [NOLINES]), 'ціль точно в іншій громаді');
  assert.ok(S.inHroms(ev('a', IN_NIK), ['Перейменована СТГ']), 'такої громади більше немає: не мовчимо зовсім');
  assert.ok(!S.inHroms(ev('a', OUT), [NOVO]));
});
test('громада цілі: точка-громада, «від ЛБЗ», кінець за межами', () => {
  const S = server({}), h = (...pts) => S.hromOfEv({ pts });
  assert.strictEqual(h(at(...OUT, { area: NOVO })), NOVO); assert.strictEqual(h(at(...OUT, { label: 'від ЛБЗ · Нікополь' })), NIK);
  assert.strictEqual(h(at(...IN_NOVO), at(...OUT, { fin: 1 })), NOVO); assert.strictEqual(h(), null);
});
test('підписка: список громад чистимо, а стара сторінка без нього збережений вибір не стирає', () => {
  const S = server({}), l = (...a) => JSON.parse(JSON.stringify(S.hromList(...a)));
  assert.deepStrictEqual(l([NOVO, NOVO, 5]), [NOVO, '5']); assert.deepStrictEqual(l(undefined, [NIK]), [NIK]); assert.deepStrictEqual(l([], [NIK]), []); assert.deepStrictEqual(l(undefined, undefined), []);
  assert.ok(l(Array.from({ length: 99 }, (_, i) => 'г' + i)).length <= 30);
  assert.match(srv, /hrom: hromList\(b\.prefs && b\.prefs\.hrom, SUBS\[id\]/);
});

function page(pushH, o = {}) {
  const got = [], beeps = [], c = { Date, Math, JSON, Map, Set, Object, String, parseInt, AREAS: Object.fromEntries(HROMS.filter(h => h.lines).map(h => [h.key, h.lines])), areaLabel: {}, P: { on: {}, places: o.places || [], pushH, sound: true }, me: o.me || null, data: [], navigator: {}, window: o.app ? { ZagrozyApp: o.app === true ? { info: () => '{"app":1,"radius":5}' } : o.app } : {},
    esc: x => String(x), dangerOf: e => o.danger === e.id ? { you: true } : null, km: (a, b) => Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 75), askHide() { }, closeFb() { }, beep: n => beeps.push(n), toast: (e, t) => got.push(e.id + ' ' + t) };
  for (const h of HROMS) c.areaLabel[h.key] = h.key; if (o.areas) for (const k of o.areas) { c.AREAS[k] = sq(10, 10); c.areaLabel[k] = k; }
  vm.createContext(c); vm.runInContext('let seen=new Map();' + line(html, /const pushHKeys=.*/) + line(html, /const inPushH=.*/) + line(html, /const hromShort=.*/) + line(html, /const appHrom=.*/) + line(html, /window\.APPhrom=.*/) + fn(html, 'pushHBox') + fn(html, 'inArea') + line(html, /const nearOf=.*/) + line(html, /const hromOf=.*/) + line(html, /const hromE=.*/) + line(html, /const MUTH=.*/) + fn(html, 'alerts') + ';globalThis.T={alerts,pushHBox,hromShort}', c);
  return { ...c.T, got, beeps, c };
}
test('сторінка: напис і звук лише для вибраних громад, а залетіла у вибрану — «Нова загроза»', () => {
  const A = page([NOVO]); A.alerts([ev('a', IN_NIK)]); assert.deepStrictEqual(A.got, []); assert.deepStrictEqual(A.beeps, []);
  A.alerts([ev('a', IN_NOVO)]); assert.deepStrictEqual(A.got, ['a Нова загроза']);
  A.alerts([ev('a', IN_NOVO)]); assert.strictEqual(A.got.length, 1);
  const B = page([]); B.alerts([ev('a', IN_NIK)]); assert.strictEqual(B.got.length, 1, 'без вибору — усі, як і було');
});
test('сторінка: те, що поруч або летить до людини, показуємо завжди', () => {
  const A = page([NOVO], { me: { lat: IN_NIK[0], lon: IN_NIK[1] } }); A.alerts([ev('a', IN_NIK)]); assert.deepStrictEqual([A.got.length, A.beeps[0]], [1, 3]);
  const B = page([NOVO], { danger: 'a' }); B.alerts([ev('a', IN_NIK)]); assert.strictEqual(B.got.length, 1);
});
test('налаштування: кнопки громад, вибрана позначена, однакові назви розрізняються, у додатку їх немає', () => {
  const A = page([NOVO], { areas: ['Покровська МТГ', 'Покровська СТГ'] }), h = A.pushHBox();
  assert.match(h, /data-ph="Нововоронцовська СТГ" aria-pressed="true" class="on">Нововоронцовська</); assert.match(h, />Покровська МТГ</); assert.match(h, />Покровська СТГ</); assert.match(h, /лише у вибраних/); assert.match(h, /Біля ваших місць попередимо завжди/);
  assert.match(page([]).pushHBox(), /в усіх/); assert.match(h, /вибір діє лише на напис і звук/, 'коли «Про всі нові загрози» вимкнено, на телефон вибір не впливає'); assert.strictEqual(page([NOVO], { app: true }).pushHBox(), '', 'додаток сповіщає сам і цього вибору не знає');
  assert.match(html, /prefs:\{[^}]*hrom:P\.pushH/);
});

// ---------- Додатки Android (з 2.4) і Windows (з 1.1): громада загрози приходить у потоці, вибір вони беруть зі сторінки ----------
const POT = require('../potik');
test('потік для додатків: громада загрози є, поза громадами — порожня, невідома — поля немає', () => {
  const H = [{ key: NOVO, lines: sq(47.45, 33.87) }, { key: NIK, lines: sq(47.52, 34.35) }], c = { HROMS: H, String, Object }; vm.createContext(c); vm.runInContext(fn(srv, 'pip') + fn(srv, 'hromOfEv') + line(srv, /const hromApp = .*/) + ';globalThis.T=hromApp', c);
  const A = POT.app({ hrom: c.T }), get = l => JSON.parse(A.set(l)).map(e => 'h' in e ? e.h : null);
  assert.deepStrictEqual(get([ev('a', IN_NOVO), ev('b', IN_NIK), ev('c', OUT), ev('d', null), ev('e', IN_NIK, { nopos: true })]), [NOVO, NIK, '', null, null]);
  assert.deepStrictEqual(get([ev('a', IN_NIK)]), [NIK], 'залетіла в іншу громаду — додаток дізнається');
  H.push({ key: NOLINES, lines: null }); assert.deepStrictEqual(get([ev('c', OUT)]), [null], 'межі ще вантажаться — не кажемо, що ціль поза громадами'); H.length = 0; assert.deepStrictEqual(get([ev('c', IN_NIK)]), [null]);
  assert.match(srv, /APPS = POT\.app\(\{ hrom: hromApp \}\)/); assert.ok(!('h' in JSON.parse(POT.app().set([ev('a', IN_NOVO)]))[0]));
});
test('сторінка в додатку: старому кнопок не показуємо, новому — з поясненням, що саме робить додаток', () => {
  const info = v => ({ info: () => JSON.stringify(v) });
  for (const app of [true, info({ app: 1, radius: 5 }), { windows: 1, settings() { } }, { info() { throw new Error('збій'); } }]) assert.strictEqual(page([], { app }).pushHBox(), '');
  const a = page([], { app: info({ app: 1, hrom: 1 }) }).pushHBox(); assert.match(a, /не вибрано, тож діють налаштування: радіус/); assert.match(a, /щоб додаток сповіщав про/); assert.match(a, /data-ph=/); assert.ok(!/Про всі нові загрози/.test(a));
  const w = page([NOVO], { app: { windows: 1, hrom: 1 } }).pushHBox(); assert.match(w, /програма сповіщає про всі загрози у вибраних/); assert.match(page([], { app: { windows: 1, hrom: 1 } }).pushHBox(), /щоб програма сповіщала про/);
  assert.match(page([]).pushHBox(), /зараз сповіщаємо про нові загрози в усіх/);
  const P1 = page([NOVO, 'Перейменована СТГ'], { app: info({ hrom: 1 }) }); assert.deepStrictEqual([...P1.c.window.APPhrom()], [NOVO], 'назви, якої вже немає, додатку не даємо');
});
