'use strict';
// Лінія нашого берега з панелі керування (25.12, власник): канал назвав лише громаду — FPV летять до цієї лінії й кружляють там, доки новий допис
// не назве місце. Без лінії все як було; лінію й скасування бачить лише власник; завершена ціль долітає до місця, а не перескакує.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { load } = require('./harness'), GZ = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gz-margantsi.json'), 'utf8'));
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8'), red = fs.readFileSync(path.join(__dirname, '..', 'adminka', 'redaktor.js'), 'utf8');
const MIN = 60000, clock = { t: Date.UTC(2026, 11, 25, 21, 12) }; class D extends Date { constructor(...x) { if (x.length) super(...x); else super(clock.t); } static now() { return clock.t; } }
const R = Math.PI / 180, km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);
const make = () => { const T = load(undefined, { Date: D, exports: ['PR', 'PRAPI', 'posts', 'ingest', 'refreshEvents', 'HIST', 'histTouch', 'compile', 'HANDLE', 'CACHE_GET', 'PRFILE', 'parsePost', 'onBereh'] }); T.compile({ admins: [], ...GZ }); T.PR.load(null);
  T.post = (id, rows) => { T.ingest('ShoKudaNik', id, clock.t, '🔴 Загроза FPV\n' + rows.map((r, i) => (i ? '◻️ ' : '🔺 ') + r).join('\n'), 'web'); T.refreshEvents(); };
  T.get = async url => { let body = ''; await new Promise(ok => { const res = { writeHead() { return res; }, setHeader() { }, write() { }, end(b) { body = String(b ?? ''); ok(); } }; T.HANDLE({ url, method: 'GET', headers: {}, on() { }, socket: {} }, res); }); return body; };
  T.ev = async () => JSON.parse(await T.get('/api/events')); T.act = async (a, b = {}, open = true) => { const r = await T.PRAPI.act(a, b, open); return { c: r.c, ...r.o }; }; return T; };
const last = e => e.pts[e.pts.length - 1], LINE = [[47.53, 34.2], [47.545, 34.45], [47.58, 34.6], [47.575, 34.75], [47.6, 35]];
const dist = (p, L) => { let b = 1e9; for (let i = 1; i < L.length; i++) for (let k = 0; k <= 200; k++) b = Math.min(b, km(p, { lat: L[i - 1][0] + (L[i][0] - L[i - 1][0]) * k / 200, lon: L[i - 1][1] + (L[i][1] - L[i - 1][1]) * k / 200 })); return b; };

test('лінія діє на перший рядок-громаду, на громаду посеред маршруту й на вже опубліковані дописи; прибрали — усе як було', async () => {
  const T = make(); T.post(1, ['23:12 Марганецька МТГ']); T.post(2, ['23:12 Червоногр. СТГ', '23:08 Марганецька МТГ']); const at = async () => (await T.ev()).filter(e => !/\/3#/.test(e.id)).sort((a, b) => a.id < b.id ? -1 : 1).map(e => last(e).shore).map(s => s && { lat: s.lat, lon: s.lon }), was = await at(); assert.ok(was.length === 2 && was.every(Boolean), JSON.stringify(was));
  let r = await T.act('bereh.zberehty', { pts: LINE }); assert.ok(r.ok, r.err); const now = await at(); for (const s of now) assert.ok(dist(s, LINE) < 0.05, 'не на лінії: ' + JSON.stringify(s)); assert.ok(now.some((s, i) => km(s, was[i]) > .3), 'лінія щось змінила');
  T.post(3, ['23:12 Нікополь']); assert.ok(dist(last((await T.ev()).find(e => /\/3#/.test(e.id))).shore, LINE) < 0.05);
  r = await T.act('bereh.zberehty', { pts: null }); assert.ok(r.ok); assert.deepStrictEqual(await at(), was);
});

test('назване місце лінії не стосується: ціль летить прямо туди', async () => {
  const T = make(); await T.act('bereh.zberehty', { pts: LINE }); T.post(1, ['23:17 с. Грушівка (Іллінка)', '23:12 Марганецька МТГ']); const l = last((await T.ev())[0]); assert.match(l.label, /Іллінка/); assert.ok(!l.shore);
});

test('точка — де шлях від дрона до громади перетинає лінію; лінія не дістає — загальне правило', async () => {
  const T = make(); await T.act('bereh.zberehty', { pts: [[47.55, 34.3], [47.55, 34.5]] }); const p = T.onBereh({ lat: 47.5, lon: 34.4 }, { lat: 47.6, lon: 34.4 }); assert.ok(Math.abs(p.lat - 47.55) < 1e-3 && Math.abs(p.lon - 34.4) < 1e-3, JSON.stringify(p));
  const q = T.onBereh({ lat: 47.62, lon: 34.4 }, { lat: 47.58, lon: 34.4 }); assert.ok(Math.abs(q.lat - 47.55) < 1e-3, 'дрон уже над нашим берегом — найближча до громади точка лінії'); assert.strictEqual(T.onBereh({ lat: 47.5, lon: 34.9 }, { lat: 47.65, lon: 34.9 }), null, 'лінія закінчується далеко');
  T.post(1, ['23:12 Марганецька МТГ']); const s = last((await T.ev())[0]).shore; assert.ok(s && !s.bl, 'до Марганця лінія не дістає — як було');
});

test('у панелі: чернетка вздовж нашого берега, куди прилетить для кожної громади, помилки словами; зміну можна скасувати й вона зберігається', async () => {
  const T = make(); let r = await T.act('bereh'); assert.strictEqual(r.pts.length, 0); assert.ok(r.def.length >= 8 && r.def.length < 60, 'чернетка: ' + r.def.length); assert.ok(r.def.every(q => q[0] > 47.2 && q[0] < 47.8)); assert.ok(r.list.some(x => /Марганець/.test(x.n) && x.lat));
  assert.strictEqual((await T.act('bereh.zberehty', { pts: LINE }, false)).c, 423, 'без другого замка — ні'); assert.strictEqual((await T.act('bereh.zberehty', { pts: [[47.5, 34.3]] })).c, 400); assert.strictEqual((await T.act('bereh.zberehty', { pts: [[7, 34.3], [47, 34]] })).c, 400); assert.strictEqual((await T.act('bereh.zberehty', { pts: null })).c, 400);
  const w = await T.act('bereh.zberehty', { pts: LINE }); r = await T.act('bereh'); assert.strictEqual(r.pts.length, LINE.length); assert.ok(r.list.find(x => /Марганець/.test(x.n)).bl);
  const saved = JSON.parse(JSON.stringify(T.CACHE_GET[T.PRFILE]())), U = make(); U.PR.load(saved); assert.strictEqual((await U.act('bereh')).pts.length, LINE.length, 'після перезапуску лінія на місці'); U.post(1, ['23:12 Марганецька МТГ']); assert.ok(last((await U.ev())[0]).shore.bl);
  assert.ok((await T.act('skasuvaty', { i: w.i })).ok); assert.strictEqual((await T.act('bereh')).pts.length, 0);
});

test('лінію бачить лише власник: у відкритих адресах її немає', async () => {
  const T = make(); await T.act('bereh.zberehty', { pts: LINE }); for (const u of ['/api/pravky', '/api/front', '/api/areas', '/api/config', '/api/status?h']) { const b = await T.get(u); assert.ok(!b.includes('34.2],[47.545') && !/bereh/.test(b), u); }
});

test('панель: розділ у меню, скидання, і «Редагувати» з картки на карті знаходить ціль за сталим ключем', async () => {
  assert.match(red, /\['bereh', '🌊', 'Лінія нашого берега'/); assert.match(red, /\['Лінія нашого берега', \['bereh'\]\]/); assert.match(red, /SCR\.bereh = /); assert.match(red, /const bLine = async pts => \{ if \(!OPEN\) return lock\(\)/, 'замкнено — питаємо пароль до креслення, а не після');
  assert.match(red, /x\.k && x\.k === p\.id/);
  const T = make(); T.post(1, ['23:12 Марганецька МТГ']); const e = (await T.ev())[0]; assert.ok(e.k && e.k !== e.id); const c = (await T.act('cili')).list[0]; assert.strictEqual(c.k, e.k); const r = await T.act('cil.zmina', { id: e.k, note: 'перевірка' }); assert.ok(r.ok, r.err); assert.strictEqual((await T.ev())[0].note, 'перевірка');
});

const grab = name => { const i = html.indexOf('function ' + name + '('); assert.ok(i >= 0, name); let d = 0; for (let k = html.indexOf('{', html.indexOf(')', i)); k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && !--d) return html.slice(i, k + 1); } };
test('сторінка: завершена ціль рівно долітає до останнього місця, і лише там починається анімація завершення', () => {
  const V = { t: 1e6 }, q = [], line = re => html.match(re)[0];
  const f = new Function('Date', 'requestAnimationFrame', 'cancelAnimationFrame', `const window={},ROT={},bearing=()=>0,VTOP={fpv:120};${line(/const endDur=.*/)}\n${grab('flyEnd')};return{endDur,flyEnd};`)({ now: () => V.t }, g => q.push(g), () => { });
  assert.ok(f.endDur(.1, 'fpv') === 1500 && f.endDur(1, 'fpv') === 12000 && f.endDur(9, 'fpv') === 30000);
  let at = { lat: 47.55, lng: 34.6 }, worst = 0; const to = { lat: 47.57, lng: 34.6 }, o = { mk: { getLatLng: () => at, setLatLng: z => { const p = { lat: z[0], lng: z[1] }; worst = Math.max(worst, km({ lat: at.lat, lon: at.lng }, { lat: p.lat, lon: p.lng })); at = p; } } };
  f.flyEnd(o, to, f.endDur(2.22, 'fpv')); for (let i = 0; i < 700 && q.length; i++) { V.t += 50; q.shift()(); } assert.ok(worst < .01, 'крок ' + worst); assert.ok(Math.abs(at.lat - to.lat) < 1e-9 && !o.fly && !o.amv);
  assert.match(html, /fxFly\(x,o\.shown,to,/); assert.match(html, /f\.el\.remove\(\);FX\.splice\(i,1\);f\.done\(\);continue/);
});
