'use strict';
// Вікімапія: відповідь API → квадрати для сторінки, ліміти й збої; шар на сторінці — справжній код із index.html. «Старі карти OldMaps».
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http'), { spawn } = require('child_process');
const V = require('../vikimapiia'), root = path.join(__dirname, '..'), HTML = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8'), J = x => JSON.parse(JSON.stringify(x));
const BOX = { W: 33.15, E: 35.4, N: 48.15, S: 47.08 }, Z = 13, X = V.xOf(34.39, Z), Y = V.yOf(47.562, Z);
// справжній об'єкт із відповіді API 26.12.2026
const PARK = { id: '7872913', name: 'Парк Перемоги', url: 'http://wikimapia.org/7872913/uk/x', location: { north: 47.5670139, south: 47.5576463, east: 34.3949747, west: 34.384847, lon: 34.3899108, lat: 47.5623301 },
  polygon: [[34.3931078, 47.5576463], [34.3868248, 47.5611004], [34.384847, 47.5617879], [34.3891169, 47.5670139], [34.3924859, 47.5658709], [34.3944004, 47.5601079], [34.3949747, 47.5583124]].map(([x, y]) => ({ x, y })) };
const obj = (id, name, lon = 34.39, lat = 47.56, d = .002) => ({ id: String(id), name, location: { north: lat + d, south: lat - d, east: lon + d, west: lon - d, lon, lat }, polygon: [[-d, -d], [d, -d], [d, d], [-d, d]].map(([x, y]) => ({ x: lon + x, y: lat + y })) });
const unpack = c => { const p = []; let x = 0, y = 0; for (let i = 0; i < c.length; i += 2) p.push([(x += c[i]) / 1e5, (y += c[i + 1]) / 1e5]); return p; };
function srv(answer, o = {}) { const asked = [], c = { t: 1e12 }; const w = V.create({ key: 'TAIEMNYI', box: BOX, now: () => c.t, log: m => (c.said = (c.said || '') + m), fetch: async u => { asked.push(u); const a = typeof answer === 'function' ? answer(u, asked.length) : answer; if (a instanceof Error) throw a; return { ok: true, json: async () => a }; }, ...o }); return { w, asked, c }; }

test('справжня відповідь API: назва, номер, точка й контур доходять до сторінки без зсуву', async () => {
  const { w, asked } = srv({ folder: [PARK], found: '1' }), r = await w.tile(Z, X, Y); assert.strictEqual(r.code, 200);
  const [[id, n, lon, lat, c]] = JSON.parse(r.body).o; assert.deepStrictEqual([id, n, lon, lat], [7872913, 'Парк Перемоги', 3438991, 4756233]);
  const p = unpack(c); assert.ok(p.length >= 5 && p.length <= 7); for (const q of p) assert.ok(PARK.polygon.some(v => Math.hypot(v.x - q[0], v.y - q[1]) < 2e-5), 'точка контуру справжня');
  const bb = new URL(asked[0]).searchParams.get('bbox').split(',').map(Number); assert.ok(bb[0] <= 34.39 && bb[2] >= 34.39 && bb[1] <= 47.562 && bb[3] >= 47.562, 'питаємо саме цей квадрат'); assert.strictEqual(new URL(asked[0]).searchParams.get('language'), 'uk');
});
test('той самий квадрат питаємо раз: і для багатьох людей одразу, і потім — два тижні', async () => {
  const { w, asked, c } = srv({ folder: [PARK] }); await Promise.all([1, 2, 3].map(() => w.tile(Z, X, Y))); await w.tile(Z, X, Y); assert.strictEqual(asked.length, 1);
  c.t += 15 * 864e5; await w.tile(Z, X, Y); assert.strictEqual(asked.length, 2);
});
test('поза районом і на інших наближеннях нічого не питаємо', async () => {
  const { w, asked } = srv({ folder: [] }); for (const [z, lon, lat] of [[13, 30.5, 50.45], [13, 34.39, 46.5], [12, 34.39, 47.56], [18, 34.39, 47.56]]) assert.strictEqual((await w.tile(z, V.xOf(lon, z), V.yOf(lat, z))).code, 204); assert.strictEqual(asked.length, 0);
});
test('без ключа — «ще не підключено»; хибний ключ — пауза; ключ не потрапляє ні у відповідь, ні в журнал', async () => {
  const a = srv({ folder: [] }, { key: '' }); assert.deepStrictEqual([(await a.w.tile(Z, X, Y)).code, JSON.parse((await a.w.tile(Z, X, Y)).body).why, a.w.on, a.asked.length], [503, 'nokey', false, 0]);
  const b = srv({ debug: { code: 1000, message: 'Unknown or invalid key' } }), r = await b.w.tile(Z, X, Y); assert.strictEqual(JSON.parse(r.body).why, 'badkey'); await b.w.tile(Z, X + 1, Y); assert.strictEqual(b.asked.length, 1); assert.ok(b.w.bad());
  const e = srv(new Error('fetch https://api.wikimapia.org/?key=TAIEMNYI failed')), q = await e.w.tile(Z, X, Y); assert.strictEqual(q.code, 503); assert.doesNotMatch(q.body + e.c.said + e.w.stat() + b.c.said, /TAIEMNYI/);
});
test('ліміт: не більше 90 запитів за 5 хв, далі — «зачекайте», а потім знову працює', async () => {
  const { w, asked, c } = srv({ folder: [] }); let codes = []; for (let i = 0; i < 12; i++) for (let k = 0; k < 9; k++) codes.push((await w.tile(15, V.xOf(34.2, 15) + i, V.yOf(47.6, 15) + k)).code);
  assert.strictEqual(asked.length, 90); assert.strictEqual(codes.filter(x => x === 503).length, 18); c.t += 5 * 60000 + 1000; assert.strictEqual((await w.tile(Z, X, Y)).code, 200);
});
test('Вікімапія замовкла: показуємо те, що вже маємо, і не засипаємо її запитами', async () => {
  let ok = true; const { w, asked, c } = srv(() => ok ? { folder: [PARK] } : new Error('немає зв’язку')); await w.tile(Z, X, Y); ok = false; c.t += 20 * 864e5; const r = await w.tile(Z, X, Y); assert.strictEqual(r.code, 200); assert.match(r.body, /Парк Перемоги/);
  const n = asked.length; for (let i = 0; i < 5; i++) assert.strictEqual((await w.tile(Z, X + 1, Y)).code, 503); assert.strictEqual(asked.length, n); c.t += 21000; ok = true; assert.strictEqual((await w.tile(Z, X + 1, Y)).code, 200);
  const x = srv({ щось: 1 }); assert.strictEqual((await x.w.tile(Z, X, Y)).code, 503, 'незрозуміла відповідь — не «порожньо»');
});
test('військових об’єктів не показуємо; меморіали, цвинтарі, звичайні назви лишаються', () => {
  for (const n of ['Військова частина А1234', 'в/ч 1234', 'Нікопольський військкомат', 'Склад боєприпасів', 'ППО', 'аэродром', 'Полігон', 'Казармы', 'ТЦК та СП', 'Блокпост']) assert.ok(V.military(n), n);
  for (const n of ['Парк Перемоги', 'Військове кладовище', 'Пам’ятник воинам', 'Полігон ТПВ', 'Старе місто', 'Вчительська вулиця', 'Школа №9', 'Північнотрубний завод', 'Оптовий ринок', 'НЗФ', 'Каховське водосховище']) assert.ok(!V.military(n), n);
  assert.strictEqual(V.pack(obj(5, 'Військова частина'), 13), null);
});
test('назви: коди HTML і теги прибрано; без назви й завеликі — не беремо; довгий контур тонший, але на місці', () => {
  assert.strictEqual(V.tidy('ТОВ &quot;Мрія&quot; &amp; <b>Ко</b>&#039;'), `ТОВ "Мрія" & Ко '`); assert.strictEqual(V.pack(obj(1, ' '), 13), null); assert.strictEqual(V.pack(obj(2, 'Район', 34.4, 47.6, .5), 13), null);
  const ring = Array.from({ length: 3000 }, (_, i) => ({ x: 34.39 + .01 * Math.cos(i / 3000 * 2 * Math.PI), y: 47.56 + .01 * Math.sin(i / 3000 * 2 * Math.PI) })), o = V.pack({ ...obj(3, 'Коло'), polygon: ring }, 13), p = unpack(o[4]);
  assert.ok(p.length > 20 && p.length < 200, 'точок ' + p.length); for (const q of p) assert.ok(Math.abs(Math.hypot(q[0] - 34.39, q[1] - 47.56) - .01) < 2e-5);
});

// ---------- сторінка ----------
function page({ tiles = {}, zoom = 13, wm = true, cfg = { wm: true }, code = 200, at = [34.39, 47.562], home = false } = {}) {
  const a = HTML.indexOf('let WMO=[]'), b = HTML.indexOf('// --- міні-радар ---'); assert.ok(a > 0 && b > a); const kmL = HTML.match(/const R=Math\.PI\/180,km=[^\n]+\n/)[0];
  const els = {}, el = id => els[id] = els[id] || { innerHTML: '', textContent: '', cl: new Set(), get classList() { const c = this.cl; return { add: x => c.add(x), remove: x => c.delete(x), contains: x => c.has(x) }; } };
  const layers = [{ id: 'base', type: 'symbol' }, { id: 'ukrC', type: 'circle' }, { id: 'lgl1', type: 'line' }], sources = {}, asked = [], on = {}, st = { zoom, at };
  const m = { getStyle: () => ({ layers }), getSource: i => sources[i], addSource: (i, s) => sources[i] = { data: s.data, attribution: s.attribution, setData(d) { this.data = d; } }, getLayer: i => layers.find(l => l.id === i), addLayer: (l, before) => { const i = layers.findIndex(x => x.id === before); layers.splice(i < 0 ? layers.length : i, 0, l); },
    getZoom: () => st.zoom, getCenter: () => ({ lng: st.at[0], lat: st.at[1] }), getBounds: () => { const w = 360 / 2 ** st.zoom * .4, h = w * 1.2, [x, y] = st.at; return { getWest: () => x - w, getEast: () => x + w, getNorth: () => y + h, getSouth: () => y - h }; } };
  const ctx = { P: { wm, tv: false }, cfg, standalone: () => home, console, setTimeout: (f, t) => t >= 5000 ? 1e9 : setTimeout(f, Math.min(t, 5)), clearTimeout, window: {}, document: { hidden: false, addEventListener() { } }, TO: () => undefined, esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), $: el, ML_: () => m, msgT: t => { ctx.said = t; },
    map: { on: (e, f) => { on[e] = f; }, getZoom: () => st.zoom + 1, getCenter: () => ({ lat: st.at[1], lng: st.at[0] }) }, fetch: async u => { asked.push(u); const k = u.replace('api/vikimapiia/', ''); return { status: tiles[k] === undefined && code === 200 ? 204 : code, json: async () => code === 200 ? tiles[k] : { why: 'limit', s: 60 } }; } };
  vm.createContext(ctx); vm.runInContext(kmL + HTML.slice(a, b) + ';globalThis.X={wmSync,wmOn,wmHit,openWm,wmCells,omUrl,wmUI,wmNo,ext,all:()=>WMO}', ctx);
  return { ctx, X: ctx.X, els, layers, sources, asked, on, st, wait: () => new Promise(r => setTimeout(r, 40)), html: () => els['#shB'].innerHTML };
}
const TILE = z => { const l = [obj(1, 'Старе місто', 34.39, 47.562, .004), obj(2, 'Школа <b>№9</b>', 34.3895, 47.5625, .0004), obj(3, 'Мікрорайон', 34.395, 47.558, .002)]; return { [z + '/' + V.xOf(34.39, z) + '/' + V.yOf(47.562, z)]: { o: l.map(o => V.pack(o, z)) } }; };
test('шар: вимкнений не питає сервера; увімкнений малює назви й контури під укриттями й цілями, із посиланням на Вікімапію', async () => {
  const off = page({ wm: false, tiles: TILE(13) }); off.X.wmSync(); await off.wait(); assert.deepStrictEqual([off.asked.length, off.sources.wmS], [0, undefined]);
  const p = page({ tiles: TILE(13) }); p.X.wmSync(); await p.wait(); assert.ok(p.asked.length >= 1 && p.asked.length <= 9, 'запитів ' + p.asked.length); assert.strictEqual(new Set(p.asked).size, p.asked.length);
  assert.deepStrictEqual(p.layers.map(l => l.id), ['base', 'wmL', 'wmT', 'ukrC', 'lgl1']); assert.strictEqual(p.sources.wmN.data.features.length, 3); assert.match(p.sources.wmS.attribution, /wikimapia\.org.*CC BY-SA/); assert.match(p.els['#wmH'].textContent, /на екрані 3/);
  const n = p.asked.length; p.X.wmSync(); await p.wait(); assert.strictEqual(p.asked.length, n, 'удруге не питаємо'); p.ctx.P.wm = false; p.X.wmOn(); assert.strictEqual(p.sources.wmN.data.features.length, 0); assert.strictEqual(p.X.wmHit({ lat: 47.5625, lng: 34.3895 }), null);
});
test('дотик: найменший контур під пальцем; назва не може вставити свій код; завеликий контур не перехоплює дотики', async () => {
  const p = page({ tiles: TILE(13) }); p.X.wmSync(); await p.wait(); assert.strictEqual(p.X.wmHit({ lat: 47.5625, lng: 34.3895 }).id, 2); assert.strictEqual(p.X.wmHit({ lat: 47.565, lng: 34.387 }).id, 1); assert.strictEqual(p.X.wmHit({ lat: 47.6, lng: 34.5 }), null);
  p.X.openWm({ id: 2, n: 'Школа <img src=x onerror=1>' }); assert.match(p.html(), /Школа &lt;img/); assert.match(p.html(), /https:\/\/wikimapia\.org\/2\/uk\//); assert.match(p.html(), /CC BY-SA/);
  p.st.zoom = 18; assert.strictEqual(p.X.wmHit({ lat: 47.565, lng: 34.387 }), null, 'на великому наближенні «Старе місто» більше за екран');
});
test('далеко — просимо наблизити; нахилена карта не питає сотні квадратів; збій і ліміт — чесний напис', async () => {
  const far = page({ zoom: 9, tiles: TILE(11) }); far.X.wmOn(); await far.wait(); assert.strictEqual(far.asked.length, 0); assert.match(far.ctx.said, /Наблизьте/); assert.match(far.els['#wmH'].textContent, /наблизьте/);
  const w = page({ zoom: 10.4, tiles: {} }); w.X.wmSync(); assert.ok(w.X.wmCells().length <= 24); await w.wait();
  const l = page({ code: 503 }); l.X.wmSync(); await l.wait(); assert.match(l.els['#wmH'].textContent, /зачекайте/); const n = l.asked.length; l.X.wmSync(1); await l.wait(); assert.strictEqual(l.asked.length, n, 'до паузи не повторюємо');
  const k = page({ cfg: { wm: false } }); k.X.wmOn(); await k.wait(); assert.strictEqual(k.asked.length, 0); assert.strictEqual(k.X.wmCells().length, 0);
});
test('Вікімапію відкладено: без ключа про неї ніде ні слова, навіть якщо людина колись увімкнула шар', async () => {
  for (const cfg of [{}, { wm: false }]) { const p = page({ cfg, tiles: TILE(13) }); assert.ok(p.X.wmNo()); p.X.wmSync(); p.X.wmOn(); await p.wait(); assert.deepStrictEqual([p.asked.length, p.ctx.said, p.X.wmHit({ lat: 47.5625, lng: 34.3895 })], [0, undefined, null]); }
  assert.ok(!page().X.wmNo()); assert.match(HTML, /\$\{wmNo\(\)\?'':tg\('wm','Вікімапія'/); assert.match(HTML, /\$\{wmNo\(\)\?'':'<b>Вікімапія<\/b>/); assert.doesNotMatch(HTML, /<li>[^<]*Вікімапі/);
});
test('чужі сайти: з початкового екрана — вікном поверх карти (без target), у браузері — новою вкладкою', () => {
  const h = page({ home: true }), b = page(); assert.strictEqual(h.X.ext(), ' rel="noopener"'); assert.strictEqual(b.X.ext(), ' target="_blank" rel="noopener"');
  h.X.openWm({ id: 2, n: 'Школа' }); assert.doesNotMatch(h.html(), /target=/); b.X.openWm({ id: 2, n: 'Школа' }); assert.match(b.html(), /target="_blank"/);
});
test('наближення змінилось: поки новий рівень вантажиться, попередні назви не зникають', async () => {
  const p = page({ tiles: { ...TILE(13), ...TILE(15) } }); p.X.wmSync(); await p.wait(); p.st.zoom = 15; p.X.wmSync(); assert.strictEqual(p.X.all().length, 3); await p.wait(); assert.strictEqual(p.X.all().length, 3); assert.ok(p.asked.some(u => /\/15\//.test(u)));
});
test('старі карти: посилання веде на те саме місце — Нікополь, Марганець, Покров, а між ними Великий Луг', () => {
  const u = (lon, lat, zoom = 13) => page({ at: [lon, lat], zoom }).X.omUrl(); assert.strictEqual(u(34.39, 47.57), 'https://oldmaps.com.ua/nikopol/?leftmap=1853&rightmap=google#14/47.5700/34.3900');
  assert.match(u(34.62, 47.65), /\/marganets\/\?leftmap=1853/); assert.match(u(34.1, 47.66), /\/pokrov\/\?leftmap=1507722/); assert.match(u(34.3, 47.45), /\/greatlug\/\?leftmap=91943/); assert.match(u(34.39, 47.57, 6), /#12\//); assert.match(u(34.39, 47.57, 19), /#16\//);
  assert.match(HTML, /id="omA" href="\$\{esc\(omUrl\(\)\)\}"\$\{ext\(\)\}>/); assert.doesNotMatch(HTML, /<iframe[^>]*oldmaps/i, 'сайт забороняє показ у чужій сторінці'); assert.doesNotMatch(HTML, /oldmaps[^"'`]*\{z\}/i, 'плиток OldMaps у карті немає');
});
test('перемикач запам’ятовується, шар є в усіх правилах підкладки', () => {
  assert.match(HTML, /wm:ls\.get\('wm',false\)/); assert.match(HTML, /const save=[^\n]*'wm'/); assert.match(HTML, /if\(k==='wm'\)wmOn\(\)/); assert.strictEqual((HTML.match(/\^\(lgl\|wm\|ukr\)/g) || []).length, 2);
});
