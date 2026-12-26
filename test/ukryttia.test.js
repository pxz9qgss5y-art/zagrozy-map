'use strict';
// Укриття громади: таблиця ukryttia.csv, оновлення її з карти Google і частина сторінки («Укриття громади», «Укриття поруч»).
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const U = require('../ukryttia'), T = require('../tools/ukryttia'), root = path.join(__dirname, '..');
const CSV = fs.readFileSync(path.join(root, 'ukryttia.csv'), 'utf8'), HELD = fs.readFileSync(path.join(root, 'tools', 'ukryttia-vidkladeni.csv'), 'utf8');
const km = (a, b) => Math.hypot((b.lo - a.lo) * 75, (b.la - a.la) * 111.2);
const H = U.HEAD.join(',') + '\n', J = x => JSON.parse(JSON.stringify(x));

test('таблиця укриттів ціла: кожен рядок має адресу, точку в районі й зрозумілий стан', () => {
  const r = U.read(CSV); assert.deepStrictEqual(r.bad, []); assert.ok(r.list.length > 250, 'укриттів ' + r.list.length);
  for (const x of r.list) { assert.ok(x.a && /^[gox?]$/.test(x.s) && /^[spn]$/.test(x.k), JSON.stringify(x)); assert.ok(x.j, 'є джерело з датою'); }
});
test('жодне укриття не стоїть у запасних точках Google (центр міста) і серед відкладених', () => {
  const L = U.read(CSV).list, held = U.table(HELD); assert.ok(held.length >= 20);
  for (const c of [{ la: 47.582375, lo: 34.384938 }, { la: 47.56746, lo: 34.394815 }]) assert.deepStrictEqual(L.filter(x => km(x, c) < .02).map(x => x.a), []);
  for (const h of held) { assert.ok(h['причина']); assert.deepStrictEqual(L.filter(x => U.low(x.a) === U.low(h['адреса']) && km(x, { la: +h['широта'], lo: +h['довгота'] }) < .02), [], h['адреса']); }
});
test('у відкритих даних немає телефонів, кодів підприємств і облікових номерів', () => {
  for (const x of U.read(CSV).list) assert.doesNotMatch([x.n, x.m || ''].join(' '), /\d{5,}|\+?38\s?\(?0\d\d/, x.n);
});
test('таблиця з Excel: «;», табуляція, десяткова кома, BOM, лапки', () => {
  const row = ['сховище', 'Ліцей "Перший", корпус 2', 'м. Нікополь, вул. Тестова, 1', '47,5701', '34,3901', 'Готове', '120', 'вхід із двору', 'на карті', 'міська рада, січень 2027'];
  for (const sep of [';', '\t']) { const r = U.read('\ufeff' + U.HEAD.join(sep) + '\r\n' + row.map(c => /[;",\t]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(sep) + '\r\n'); assert.deepStrictEqual(r.bad, []);
    assert.deepStrictEqual(r.list, [{ k: 's', n: 'Ліцей "Перший", корпус 2', a: 'м. Нікополь, вул. Тестова, 1', la: 47.5701, lo: 34.3901, s: 'g', c: 120, m: 'вхід із двору', j: 'міська рада, січень 2027' }]); }
  assert.deepStrictEqual(U.parseCsv(U.toCsv([['а', 'б "в", г', 'д\nе']])), [['а', 'б "в", г', 'д\nе']]);
});
test('хибний рядок не потрапляє на карту, а решта працює', () => {
  const r = U.read(H + ['сховище,А,,47.57,34.39,готове,,,,', 'сховище,Б,"вул. 1",,34.39,готове,,,,', 'сховище,В,"вул. 2",34.39,47.57,готове,,,,', 'сховище,Г,"вул. 3",47.57,34.39,мабуть ок,,,,', 'гараж,Ґ,"вул. 4",47.57,34.39,готове,,,,', ',Д,"вул. 5",47.57,34.39,,,,,'].join('\n'));
  assert.deepStrictEqual(r.bad.map(b => [b.row, b.why]), [[2, 'немає адреси'], [3, 'немає точки'], [4, 'точка не в Нікопольському районі'], [5, 'незрозумілий стан «мабуть ок»'], [6, 'невідомий вид «гараж»']]);
  assert.deepStrictEqual(r.list.map(x => [x.k, x.s]), [['n', '?']]);
});
test('стан: «не готове», «неготове», «непридатне», «закрите» — ніколи не «готове»', () => {
  for (const s of ['Не готове', 'неготове', 'НЕ  ГОТОВЕ', 'непридатне', 'закрите', 'не працює']) assert.strictEqual(U.stateOf(s), 'x', s);
  assert.deepStrictEqual(['Готове', 'Обмежено готове', 'частково готове', '', 'невідомо', 'майже'].map(U.stateOf), ['g', 'o', 'o', '?', '?', null]);
});
test('сервер: незмінений список не шлемо вдруге; немає файла — порожньо, а не падіння', () => {
  const a = U.create({ file: path.join(root, 'ukryttia.csv') }), v = a.view(''); assert.ok(v.list.length > 250 && v.src.length); assert.deepStrictEqual(a.view(v.ver), { ver: v.ver, same: 1 });
  assert.ok(!v.list.some(x => typeof x.j === 'string'), 'джерело — номером'); assert.ok(JSON.stringify(v).length < 70e3); assert.match(a.stat(), /на карті \d+/);
  const b = U.create({ file: path.join(root, 'nema.csv') }); assert.deepStrictEqual(b.view('').list, []); assert.match(b.stat(), /немає файла/);
});

// ---------- оновлення з карти Google ----------
const S1 = 'Місцезнаходження (місто, район, вулиця, № будинку)';
function google(simple, off = []) {
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), pm = r => `<Placemark><name>${x(r.n)}</name>${r.d && Object.values(r.d)[0] ? `<address>${x(Object.values(r.d)[0])}</address>` : ''}<ExtendedData>${Object.entries(r.d || {}).map(([k, v]) => `<Data name="${k}"><value>${x(v)}</value></Data>`).join('')}</ExtendedData>${r.man ? `<Point><coordinates>${r.p[1]},${r.p[0]},0</coordinates></Point>` : ''}</Placemark>`;
  const fold = (n, l) => `<Folder><name>${n}</name>${l.map(pm).join('')}</Folder>`, feat = l => { const f = []; f[12] = [[]]; f[12][0][13] = [l.filter(r => r.man || Object.values(r.d || {})[0]).map(r => ['id', r.p ? [[r.p]] : null, null, null, null, [['назва', [r.n]]]])]; return f; };
  const data = [null, [null, null, null, null, null, null, [feat(off), feat(simple)]]];
  return { kml: '<kml><Document>' + fold('Сховища', off) + fold('Найпростіші укриття', simple) + '</Document></kml>', page: 'x _pageData = ' + JSON.stringify(JSON.stringify(data)) + ';' };
}
const pair = (n, addr, p, y = 'ОСББ «А»') => [{ n, d: { [S1]: 'м. Нікополь' }, p: [47.582375, 34.384938] }, { n: y, d: { [S1]: addr }, p }];
test('карта Google: два рядки на одне укриття, точки за адресою, злиплі точки — не показуємо', () => {
  const g = google([...pair('багатоповерх. будинок', 'вул. Перша,1', [47.57, 34.39]), ...pair('Будівля', 'вул. Друга, 2', [47.5, 34.5]), ...pair('Будівля', 'вул. Третя, 3', [47.5, 34.5]), ...pair('Будівля', 'вул. Четверта, 4', [47.5, 34.5]), { n: '', d: {} },
    { n: 'Точка 7', d: { [S1]: 'вул. Зонова, 4' }, p: [47.655, 34.133], man: true }],
  [{ n: '15301', d: { 'НАЗВА ПІДПРИЄМСТВА (ЄДРПОУ):': 'Публічне акціонерне товариство "Завод" (12345678)', 'АДРЕСА ПІДПРИЄМСТВА': 'м. Київ, вул. Інша, 9', 'АДРЕСА РОЗТАШУВАННЯ': '53200, м. Нікополь, вул. Заводська, 5', 'СТАН': 'Не готове', 'МІСТКІСТЬ (ЧОЛ.)': '300.0', 'ВИКОРИСТАННЯ': 'Складські приміщення' }, p: [47.58, 34.38] }]);
  g.kml = g.kml.replace('<address>Публічне акціонерне товариство "Завод" (12345678)</address>', '<address>x</address>');
  const r = T.build({ ...g, src: 'Nikopol.City, січень 2027' }), L = U.read(r.csv).list;
  assert.deepStrictEqual(L.map(x => [x.k, x.n, x.a, x.s, x.c, x.m, x.g]), [['s', 'ПАТ «Завод»', 'м. Нікополь, вул. Заводська, 5', 'x', 300, 'на території підприємства; використовується як склад', 1],
    ['n', 'Багатоповерховий будинок, ОСББ «А»', 'м. Нікополь, вул. Перша, 1', '?', undefined, undefined, 1], ['n', '', 'м. Покров, вул. Зонова, 4', '?', undefined, undefined, undefined]]);
  assert.strictEqual(r.off.length, 3, 'три різні адреси в одній точці — Google не знайшов жодної'); assert.strictEqual(r.lost.length, 1); assert.strictEqual(r.fresh.length, 2);
});
test('оновлення: своє лишається, відкладене не повертається, а виправлена на карті точка — повертається', () => {
  const held = 'адреса,широта,довгота,причина\n"м. Нікополь, вул. Перша, 1",47.57,34.39,не там\n', own = 'найпростіше,Моє,"м. Нікополь, вул. Своя, 8",47.56,34.4,готове,50,,на карті,"міська рада, січень 2027"\n';
  const a = T.build({ ...google(pair('Будівля', 'вул. Перша, 1', [47.57, 34.39])), old: H + own, held }); assert.deepStrictEqual(U.read(a.csv).list.map(x => x.a), ['м. Нікополь, вул. Своя, 8']); assert.strictEqual(a.off[0].why, 'не там');
  const b = T.build({ ...google(pair('Будівля', 'вул. Перша, 1', [47.575, 34.391])), old: a.csv, held }); assert.deepStrictEqual(U.read(b.csv).list.map(x => x.a), ['м. Нікополь, вул. Перша, 1', 'м. Нікополь, вул. Своя, 8']);
  const mine = own.replace('Моє', '"Будівля, ОСББ «А»"').replace('Своя, 8', 'Перша, 1'), c = T.build({ ...google(pair('Будівля', 'вул. Перша, 1', [47.575, 34.391])), old: H + mine, held });
  assert.deepStrictEqual(U.read(c.csv).list.map(x => [x.a, x.s]), [['м. Нікополь, вул. Перша, 1', 'g']], 'свій рядок головніший за рядок із карти');
  assert.throws(() => T.build({ ...google(pair('Будівля', 'вул. 1', [47.5, 34.5])), page: google(pair('Інша', 'вул. 1', [47.5, 34.5])).page }), /різного часу/);
});

// ---------- сторінка: справжній код із index.html ----------
function page({ list, me = { lat: 47.57, lon: 34.39 }, P = {}, osm = null, saved = null, api = true } = {}) {
  const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8'), a = html.indexOf('const UKS={'), b = html.indexOf('// --- міні-радар ---'); assert.ok(a > 0 && b > a);
  const h1 = html.match(/const R=Math\.PI\/180,km=[^\n]+\n/)[0], fm = html.match(/const fmtKm=[^\n]+\n/)[0], pl = html.match(/const plural=[^\n]+\n/)[0], br = html.match(/const bearing=[^\n]+\n/)[0];
  const els = {}, el = id => els[id] = els[id] || { innerHTML: '', textContent: '', cl: new Set(), get classList() { const c = this.cl; return { add: x => c.add(x), remove: x => c.delete(x), contains: x => c.has(x) }; }, querySelectorAll: () => [], click() { this.clicked = 1; } };
  const layers = [], sources = {}, asked = [], store = { ukrD: saved };
  const m = { getStyle: () => ({ layers }), getSource: i => sources[i], addSource: (i, s) => sources[i] = { data: s.data, setData(d) { this.data = d; } }, getLayer: i => layers.find(l => l.id === i), addLayer: (l, before) => { const i = layers.findIndex(x => x.id === before); layers.splice(i < 0 ? layers.length : i, 0, l); }, project: ([x, y]) => ({ x: x * 1e4, y: -y * 1e4 }) };
  const ctx = { P: { ukr: false, ...P }, me, console, Math, JSON, Object, Set, Map, Promise, Error, isFinite, setTimeout: (f, t) => t >= 9000 ? 0 : setTimeout(f, Math.min(t, 40)), clearTimeout, window: {}, document: { hidden: false, addEventListener() { } }, shelCacheK: '', shelLayer() { }, TO: () => undefined, esc: s => String(s).replace(/</g, '&lt;'),
    ls: { get: (k, d) => store[k] ?? d, set: (k, v) => { store[k] = v; } }, $: el, ML_: () => m, msgT: t => { ctx.said = t; }, map: { on() { }, flyTo() { }, flyToBounds(x) { ctx.flew = x; } }, L: { latLngBounds: x => x },
    fetch: async u => { asked.push(u); if (/overpass/.test(u)) { if (!osm) throw new Error('немає'); return { ok: true, json: async () => ({ elements: osm }) }; } if (!api) throw new Error('немає'); const r = U.create({ file: 'x', fs: { readFileSync: () => H + list.join('\n') } }).view(new URL('http://x/' + u).searchParams.get('v')); return { ok: true, json: async () => JSON.parse(JSON.stringify(r)) }; } };
  vm.createContext(ctx); vm.runInContext(h1 + fm + pl + br + html.slice(a, b) + ';globalThis.X={openShelter,openUkr,ukrLoad,ukrOn,ukrHit,ukrNear,ukrDraw,groups:()=>UKG,hi:()=>ukrHi}', ctx);
  return { ctx, X: ctx.X, els, layers, sources, asked, store, html: () => els['#shB'].innerHTML };
}
const row = (n, a, la, lo, s, extra = '') => `найпростіше,${n},"м. Нікополь, ${a}",${la},${lo},${s},${extra || ','},за адресою,"Тест, 2023"`;
test('«Укриття поруч»: найближче перше, «не готове» не пропонуємо, адреса й стан — у кожному рядку', async () => {
  const p = page({ list: [row('Найближче', 'вул. А, 1', 47.5701, 34.39, 'не готове'), row('Далі', 'вул. Б, 2', 47.574, 34.39, ''), row('Близько', 'вул. В, 3', 47.572, 34.39, 'обмежено готове', '80,'), row('За містом', 'вул. Г, 4', 47.70, 34.39, 'готове')] });
  await p.X.openShelter(); const h = p.html();
  assert.doesNotMatch(h, /вул\. А, 1|Найближче/); assert.doesNotMatch(h, /вул\. Г, 4/, 'далі за 3 км не пропонуємо'); assert.ok(h.indexOf('вул. В, 3') < h.indexOf('вул. Б, 2'));
  for (const li of h.split('<li').slice(1)) { assert.match(li, /м\. Нікополь, вул\./); assert.match(li, /готове|стан невідомий/); assert.match(li, / м · /); }
  assert.match(h, /80 осіб/); assert.match(h, /Тест, 2023/); assert.match(h, /двері можуть бути зачинені/); assert.ok(!p.asked.some(u => /overpass/.test(u)), 'поруч є свої — OpenStreetMap не питаємо');
  assert.deepStrictEqual(J(p.sources.ukrS.data.features.map(f => [f.properties.h, f.properties.a])), [[1, 'вул. В, 3'], [1, 'вул. Б, 2']], 'знайдені видно на карті й без шару');
});
test('«Укриття поруч» поза громадою: чесно кажемо, що в списку немає, і показуємо OpenStreetMap', async () => {
  const osm = [{ lat: 50.4501, lon: 30.5201, tags: { shelter_type: 'bomb_shelter', name: 'Метро' } }, { center: { lat: 50.452, lon: 30.52 }, tags: { shelter_type: 'basement', 'addr:street': 'вул. Х', 'addr:housenumber': '7' } }];
  const p = page({ list: [row('Н', 'вул. А, 1', 47.57, 34.39, 'готове')], me: { lat: 50.45, lon: 30.52 }, osm }); await p.X.openShelter();
  assert.match(p.html(), /У списку громади поруч \(до 3 км\) укриттів немає/); assert.match(p.html(), /Метро[\s\S]*вул\. Х 7/); assert.match(p.html(), /стан невідомий/);
  const q = page({ list: [row('Н', 'вул. А, 1', 47.57, 34.39, 'готове')], me: { lat: 50.45, lon: 30.52 }, osm: null }); await q.X.openShelter(); assert.match(q.html(), /OpenStreetMap не відповідає/); assert.doesNotMatch(q.html(), /теж не позначено/);
});
test('«Укриття поруч»: своє далі за 1 км — додаємо лише ближчі з OpenStreetMap, без повторів', async () => {
  const osm = [{ lat: 47.573, lon: 34.39, tags: { shelter_type: 'basement', name: 'Ближче' } }, { lat: 47.5901, lon: 34.39, tags: { name: 'Укриття те саме' } }, { lat: 47.594, lon: 34.39, tags: { shelter_type: 'basement', name: 'Дальше' } }];
  const p = page({ list: [row('Своє', 'вул. А, 1', 47.59, 34.39, 'готове')], osm }); await p.X.openShelter(); const h = p.html(); assert.match(h, /вул\. А, 1/); assert.match(h, /Ближче/); assert.doesNotMatch(h, /те саме|Дальше/);
});
test('без інтернету працює збережена копія; без копії кажемо, що списку немає, а не «укриттів немає»', async () => {
  const list = [row('Н', 'вул. А, 1', 47.571, 34.39, 'готове')], a = page({ list }); await a.X.ukrLoad(); assert.strictEqual(a.store.ukrD.list.length, 1);
  const b = page({ list: [], saved: a.store.ukrD, api: false }); await b.X.openShelter(); assert.match(b.html(), /вул\. А, 1/);
  const c = page({ list: [], api: false }); await c.X.openShelter(); assert.match(c.html(), /не завантажився/); assert.doesNotMatch(c.html(), /поруч \(до 3 км\) укриттів немає/);
});
test('без «мого місця» просимо його увімкнути', async () => { const p = page({ list: [], me: null }); await p.X.openShelter(); assert.match(p.ctx.said, /моє місце/); assert.strictEqual(p.els['#meBtn'].clicked, 1); });
test('шар: вимкнений — нічого не малює; увімкнений — усі укриття, «не готове» сіре й підписане; дотик відкриває картку', async () => {
  const p = page({ list: [row('А', 'вул. А, 1', 47.5701, 34.39, 'не готове'), row('Б', 'вул. Б, 2', 47.575, 34.39, 'готове'), row('В', 'вул. Б, 2', 47.575, 34.39, '')] });
  p.layers.push({ id: 'base', type: 'symbol' }, { id: 'lgl1', type: 'circle' }); await p.X.ukrLoad(); assert.strictEqual(p.sources.ukrS, undefined);
  p.ctx.P.ukr = true; p.X.ukrOn(); const f = p.sources.ukrS.data.features.map(x => x.properties); assert.strictEqual(f.length, 2, 'два укриття за однією адресою — одна позначка');
  assert.deepStrictEqual(J(f.map(x => [x.c, x.a])), [['#8d96a8', 'вул. А, 1 (не готове)'], ['#3ddc84', 'вул. Б, 2']]); assert.deepStrictEqual(p.layers.map(l => l.id), ['base', 'ukrC', 'ukrT', 'ukrH', 'lgl1'], 'над підписами, під цілями');
  const g = p.X.ukrHit({ lat: 47.5751, lng: 34.3901 }); p.X.openUkr(g); assert.match(p.html(), /<h3>м\. Нікополь, вул\. Б, 2/); assert.match(p.html(), /готове[\s\S]*стан невідомий/); assert.match(p.html(), /звірте номер будинку/); assert.match(p.html(), /Тест, 2023/);
  p.X.openUkr(p.X.ukrHit({ lat: 47.5701, lng: 34.39 })); assert.match(p.html(), /не готове/); assert.strictEqual(p.X.ukrHit({ lat: 47.6, lng: 34.5 }), null);
  p.ctx.P.ukr = false; p.X.ukrOn(); assert.strictEqual(p.sources.ukrS.data.features.length, 0); assert.strictEqual(p.X.ukrHit({ lat: 47.5751, lng: 34.3901 }), null);
});
test('шар запам’ятовується і не зникає під супутником чи темною картою', () => {
  const h = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8'); assert.match(h, /ukr:ls\.get\('ukr',false\)/); assert.match(h, /const save=[^\n]*'ukr'/); assert.match(h, /if\(k==='ukr'\)ukrOn\(\)/);
  for (const re of [/\^\(lgl\|heatL\|corrL\|hill\|alr\|wm\|ukr\)/, /\^\(lgl\|base-\|hill\|alr\|wm\|ukr\)/, /\^\(alr\|heatL\|corrL\|wm\|ukr\|lgl\)/]) assert.match(h, re);
  assert.doesNotMatch(h, /\['ukr'\][^\n]*ukrD|ls\.set\('ukr',j/, 'список і перемикач зберігаються під різними іменами');
});
