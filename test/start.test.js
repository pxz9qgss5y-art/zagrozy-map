'use strict';
// Де відкривається карта (29.12, власник: «коли людина вибрала громаду показувало її на карті одразу при запуску… карта запускалась також на останньому відкритому місці»)
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const H = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const cut = (a, b) => { const i = H.indexOf(a), j = H.indexOf(b, i); assert.ok(i > 0 && j > i, a); return H.slice(i, j); };
const CODE = cut('// ===================== Де відкрити карту', '// ===================== Старт ====');
const NOVO = [47.3, 33.55, 47.51, 34.01], NIK = [47.55, 34.29, 47.63, 34.46], BOX = { novo: NOVO, nik: NIK };

// одне відкриття сторінки: o.ls — що пам'ятає браузер, o.ss — що пам'ятає вкладка
function open(o = {}) {
  const ls = { hbox: BOX, ...o.ls }, ss = { ...o.ss }, on = {}, win = {}, got = []; let c = [47.567, 34.396], z = 12, t = 1e6;
  const fire = e => (on[e] || []).forEach(f => f({})), move = (ll, zz) => { c = ll; z = zz; fire('move'); fire('moveend'); };
  const map = { on: (e, f) => (on[e] = on[e] || []).push(f), getCenter: () => ({ lat: c[0], lng: c[1] }), getZoom: () => z, setView: (ll, zz) => { got.push('місце'); move(ll, zz); },
    flyToBounds: (b, p) => { got.push('межі'); map.pad = p; const x = b.map(q => q[0]), y = b.map(q => q[1]); map.box = [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; move([(map.box[0] + map.box[2]) / 2, (map.box[1] + map.box[3]) / 2], 10); } };
  const rect = { '#chips': { bottom: 150 }, '#sheet': { right: 422 }, '#tabbar': { left: o.bar || 12, height: 64 } };
  const ctx = { map, P: { hromF: [], pushH: [], tv: false, ...o.P }, UPD: !!ss.tm_updated, window: o.app ? { APPcam() { } } : {}, innerHeight: o.h || 844, wideUI: () => !!o.wide, wOff: () => !!o.off, sheetVisible: () => 240, tabH: () => 74, URLSearchParams, location: { search: o.q || '' }, JSON, Math, Number, Array, Object,
    Date: { now: () => t }, L: { latLngBounds: a => a }, $: s => ({ getBoundingClientRect: () => rect[s] }), addEventListener: (e, f) => { win[e] = f; }, ls: { get: (k, d) => k in ls ? ls[k] : d, set: (k, v) => { ls[k] = JSON.parse(JSON.stringify(v)); } }, sessionStorage: { getItem: k => k in ss ? ss[k] : null, setItem: (k, v) => { ss[k] = String(v); } } };
  vm.createContext(ctx); vm.runInContext(CODE + ';globalThis.T={startView,camSave,startPad,boxOf,sig:()=>startSig,touched:()=>touched,HLINK}', ctx); ctx.T.startView();
  return { ...ctx.T, map, ls, ss, got, win, ctx, move, fire, at: () => [...c, z], set: (ll, zz) => { c = ll; z = zz; }, tick: ms => { t += ms; } };
}

test('без вибору громади карта відкривається там, де її закрили; першого разу — як звичайно', () => {
  const A = open(); assert.deepStrictEqual(A.got, []); assert.strictEqual(A.ls.cam, undefined);
  A.move([47.7, 34.9], 13.25); const B = open({ ls: A.ls }); assert.deepStrictEqual(B.at(), [47.7, 34.9, 13.25]);
});
test('місце пишемо вже під час руху: телефон закриває вкладку без попередження', () => {
  const A = open(); A.tick(1000); A.set([47.6, 34.5], 12); A.fire('move'); assert.deepStrictEqual(A.ls.cam, [47.6, 34.5, 12]);
  A.tick(100); A.set([47.61, 34.5], 12); A.fire('move'); assert.deepStrictEqual(A.ls.cam, [47.6, 34.5, 12], 'не на кожен кадр');
  A.tick(400); A.fire('move'); assert.deepStrictEqual(A.ls.cam, [47.61, 34.5, 12]); A.set([47.62, 34.5], 12); A.fire('moveend'); assert.deepStrictEqual(A.ls.cam, [47.62, 34.5, 12]);
});
test('вибрана громада важливіша за місце: спершу фільтр карти, без нього — громади сповіщень, кілька — разом', () => {
  const cam = [47.9, 35, 14];
  assert.deepStrictEqual(open({ ls: { cam }, P: { hromF: ['novo'] } }).map.box, NOVO); assert.deepStrictEqual(open({ ls: { cam }, P: { pushH: ['novo'] } }).map.box, NOVO);
  assert.deepStrictEqual(open({ ls: { cam }, P: { hromF: ['nik'], pushH: ['novo'] } }).map.box, NIK);
  assert.deepStrictEqual(open({ P: { hromF: ['nik', 'novo'] } }).map.box, [47.3, 33.55, 47.63, 34.46]);
  assert.deepStrictEqual(open({ ls: { cam }, P: { hromF: ['такої вже немає'] } }).at(), cam);
});
test('меж ще не бачили: показуємо останнє місце, а щойно межі прийшли — громаду, один раз', () => {
  const A = open({ ls: { cam: [47.9, 35, 14], hbox: null }, P: { pushH: ['novo'] } }); assert.deepStrictEqual(A.got, ['місце']);
  A.ls.hbox = BOX; A.startView(); A.startView(); assert.deepStrictEqual(A.got, ['місце', 'межі']); assert.deepStrictEqual(A.map.box, NOVO);
  assert.match(H, /ls\.set\('hbox',[^;]*boxOf\(x\.lines\)[^;]*;if\(!sel&&\(!touched\|\|HLINK\)\)startView\(\)/, 'людина вже рухає карту або відкрила ціль — не смикаємо');
  assert.deepStrictEqual([...A.boxOf([[[47, 34], [48, 33]], [[46.5, 35]]])], [46.5, 33, 48, 35]);
});
test('посилання на громаду важливіше за все; сторінка оновилась сама — лишаємось на місці', () => {
  const q = '?h=nik', cam = [47.9, 35, 14]; assert.deepStrictEqual(open({ q, ls: { cam }, P: { hromF: ['novo'] } }).map.box, NIK);
  const U = open({ q, ls: { cam }, ss: { tm_updated: 'v2', tm_cam: '[47.1,33.1,12]' }, P: { hromF: ['novo'] } }); assert.deepStrictEqual(U.at(), [47.1, 33.1, 12], 'місце цієї ж вкладки, а не сусідньої');
  assert.deepStrictEqual(open({ ls: { cam }, ss: { tm_cam: '[47.1,33.1,12]' }, P: { hromF: ['novo'] } }).map.box, NOVO, 'людина оновила сама — це запуск');
  assert.deepStrictEqual(open({ ss: { tm_updated: 'v2' }, P: { hromF: ['novo'] } }).map.box, NOVO, 'місця ще не записано');
  const i = H.indexOf('const UPD='); assert.ok(i > 0 && i < H.indexOf("sessionStorage.removeItem('tm_updated')"), 'читаємо раніше, ніж стираємо'); assert.match(H, /let wantOpen=UPD\?null:/);
});
test('зіпсований запис і режим ТВ', () => {
  for (const cam of ['x', [1], [null, 2, 3], [99, 34, 12], [47, 34, 99], {}]) assert.deepStrictEqual(open({ ls: { cam } }).got, []);
  const A = open({ P: { tv: true } }); A.move([47, 34], 9); assert.strictEqual(A.ls.cam, undefined);
});
test('відступи: телефон — між фільтрами й шторкою, комп’ютер — праворуч від панелі, телефон боком — ще й над меню', () => {
  const j = o => JSON.parse(JSON.stringify(open(o).startPad())), pad = (a, b) => ({ paddingTopLeft: a, paddingBottomRight: b });
  assert.deepStrictEqual(j({}), pad([20, 170], [20, 260])); assert.deepStrictEqual(j({ wide: 1, h: 900 }), pad([442, 170], [20, 20]));
  assert.deepStrictEqual(j({ wide: 1, h: 900, off: 1 }).paddingTopLeft[0], 20); assert.deepStrictEqual(j({ wide: 1, h: 390, bar: 432 }), pad([442, 156], [20, 80]));
});
test('налаштування з сервера не зсувають карту, якщо місце вже показано або людина її рухає', () => {
  assert.match(H, /if\(c\.center&&!startSig&&!touched&&!sel\)\{camMute=true;map\.setView\(c\.center,c\.zoom\|\|12,\{animate:false\}\);camMute=false\}/);
  assert.ok(H.indexOf('setSheet(lowS,false);startView();') > 0, 'після шторки: від неї залежать відступи');
});
test('застосунок Android: рідна карта запізнилась і стала на своє місце — просимо ще раз, але лише раз', () => {
  const A = open({ app: 1, ls: { cam: [47.9, 35, 14] } }); assert.strictEqual(typeof A.ctx.window.APPstart, 'function');
  const again = A.ctx.window.APPstart; A.ctx.window.APPstart = null; again(); assert.deepStrictEqual(A.got, ['місце', 'місце']); assert.strictEqual(A.ctx.window.APPstart, null, 'без нескінченного кола');
  assert.match(H, /const again=window\.APPstart;window\.APPstart=null;if\(again&&[^{]*\)\{again\(\);return\}quiet=true/);
});
