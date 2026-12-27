'use strict';
// Контур здогаду й давність допису (27.12, власник: «Зроби спочатку 1 та 2»). Суцільний значок — місце назвав канал, порожній — місце вгадує карта;
// три риски — як давно про ціль писав канал. На сайті й у застосунку Android, який бере вигляд зі сторінки.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const H = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const line = re => { const m = H.match(re); assert.ok(m, String(re)); return m[0] + '\n'; };
const grab = name => { const i = H.indexOf('\nfunction ' + name + '(') + 1; assert.ok(i > 0, name); let d = 0; for (let k = H.indexOf('{', H.indexOf(')', i)); k < H.length; k++) { if (H[k] === '{') d++; else if (H[k] === '}' && !--d) return H.slice(i, k + 1) + '\n'; } };
const TYPES = H.slice(H.indexOf('const T={\n'), H.indexOf('const ROT='));
const KONS = H.slice(H.indexOf('const KON={}'), H.indexOf('const svgT='));
const NOW = Date.UTC(2026, 11, 27, 18), MIN = 60000;
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }

function site() {
  const c = { Date: FD, Math, Array, String, Object, L: { divIcon: o => o } }; vm.createContext(c);
  vm.runInContext(`let sel=null;const P={labels:true},hm=()=>'20:00',esc=x=>String(x),dangerOf=()=>null,isTransit=()=>false;${TYPES}${line(/const APPROX=.*/)}${KONS}${line(/const svgT=.*/)}${line(/const DAV=.*/)}${line(/const shortPl=.*/)}${grab('icon')};globalThis.icon=icon;globalThis.davOf=davOf;globalThis.T=T;globalThis.konOf=konOf`, c); return c;
}
const ev = (type, ago, o = {}) => ({ id: type + ago, type, status: 'active', count: 1, num: 7, t: NOW - ago * MIN, pts: [{ lat: 47.57, lon: 34.4, label: 'Стадіон', acc: 'точка', t: NOW - ago * MIN }], ...o });

test('давність: до 3 хв — три риски, до 8 — дві, далі — одна; однаково для всіх типів', () => {
  const c = site(); for (const [m, d] of [[0, 3], [3, 3], [3.1, 2], [8, 2], [8.1, 1], [60, 1]]) assert.strictEqual(c.davOf(m * MIN), d, m + ' хв');
  for (const ty of Object.keys(c.T)) for (const [m, d] of [[1, 3], [5, 2], [20, 1]]) { const e = ev(ty, m), h = c.icon(e, e.pts[0], null, 1, false).html; assert.ok(h.includes(`class="dv d${d}"`), ty + ' ' + m); assert.ok(!/ lost/.test(h), 'давня ціль не гасне й не стає пунктирною'); }
});
test('давність рахується від допису з місцем, як і «N тому» під значком', () => {
  const c = site(), e = ev('fpv', 1); e.pts[0].t = NOW - 9 * MIN; assert.ok(c.icon(e, e.pts[0], null, 1, false).html.includes('dv d1'));
  assert.match(H, /davOf\(now-g\.t0\)/, 'і оновлюється сама, без нового допису');
});
test('контур має кожен тип: той самий силует, без внутрішніх дрібниць і прозорості', () => {
  const c = site(); for (const k of Object.keys(c.T)) { const g = c.konOf(k, 'class="k1"', ''), [a, b] = g.split('</g>'), n = x => (x.match(/<(path|circle|rect|text)/g) || []).length;
    assert.ok(n(a) >= 1 && n(a) === n(b), k); assert.ok(!/opacity|#0b0e17|class="(pr|fl)"|NaN|undefined/.test(g), k); const w = x => [...x.matchAll(/stroke-width="([\d.]+)"/g)].map(m => +m[1]); assert.strictEqual(w(a).length, n(a), k); assert.ok(Math.min(...w(a)) >= 2.5, k); }
  const e = ev('fpv', 1); assert.match(c.icon(e, e.pts[0], null, 1, false).html, /class="ful">.*class="kon"><g class="k1"/); e.status = 'ended'; assert.ok(!c.icon(e, e.pts[0], null, 1, false).html.includes('kon'));
});
test('у завершеної цілі рисок немає', () => { const c = site(), e = ev('fpv', 1, { status: 'ended' }); assert.ok(!c.icon(e, e.pts[0], null, 1, false).html.includes('class="dv')); });

test('здогад: не напівпрозорий, а порожній; кільце небезпеки лишається і в нього', () => {
  const css = [...H.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]]), of = f => rules.filter(([s]) => f(s));
  for (const [s, b] of of(s => /\.coast/.test(s))) { assert.ok(!/(^|;)\s*opacity:/.test(b), 'здогад не слабшає: ' + s); assert.ok(!/drop-shadow/.test(b), 'без важких фільтрів: ' + s); }
  assert.ok(!rules.some(([s]) => /\.mk\.lost/.test(s)));
  const at = q => rules.findIndex(([s]) => s.split(',').some(x => x.trim() === q));
  const hollow = at('.lgl-mk.coast .mk:not(.end) .sq'); assert.ok(hollow > 0);
  for (const [lv, col] of [[1, '#ffb020'], [2, '#ff3d5a']]) { const i = at(`.lgl-mk.coast .mk.dz${lv}:not(.end) .sq`); assert.ok(i > hollow, 'небезпека сильніша за контур'); assert.ok(rules[i][1].includes(col)); }
  const size = b => Math.max(...[...b.matchAll(/(?:^|[,:])0 0 0 ([\d.]+)px var\(--c\)/g)].map(m => +m[1]));
  assert.strictEqual(size(rules[hollow][1]), size(rules[at('.mk:not(.end) .sq')][1]), 'розмір значка однаковий');
  const dv = of(s => /\.dv\b/.test(s)).map(r => r[1]).join(';'); assert.ok(dv.includes('#fff') && !/green|#3ddc84|#2ee|var\(--c\)/.test(dv), 'давність без зеленого');
});

test('застосунок Android: суцільний, порожній і завершений значок, риски й «Орієнтовно»', () => {
  const i = H.indexOf('// ===== Додаток Android'), code = H.slice(i, H.indexOf('</script>', i)), sent = {}, imgs = [];
  const A = { image: n => imgs.push(n), data: (id, s) => { sent[id] = JSON.parse(s); }, style: s => { sent.style = JSON.parse(s); } };
  const g2 = () => new Proxy({}, { get: () => () => { }, set: () => true }), st = { sources: {}, layers: [] }, timers = [];
  const c = { Date: FD, Math, JSON, Object, Promise, Array, String, encodeURIComponent, isFinite, location: { search: '?app=1', origin: 'https://k' }, devicePixelRatio: 2.75, addEventListener() { }, setInterval() { }, clearTimeout() { }, setTimeout: f => timers.push(f), getComputedStyle: () => ({}),
    document: { documentElement: { classList: { add() { } } }, createElement: () => ({ getContext: g2, toDataURL: () => 'data:' }) }, Image: class { set src(u) { this.onload(); } }, ZagrozyApp: A };
  c.window = c; vm.createContext(c);
  vm.runInContext(`let REPLAY=false,sel=null,me=null,PIN=null,PLHOT=null;const P={labels:true,places:[]},hm=()=>'20:00',pinSvg=()=>'',EST=new Map(),TR={};${TYPES}${KONS}${line(/const DAV=.*/)}${line(/const shortPl=.*/)}
const motPos=g=>({coast:g.coast}),shownPos=(id,g)=>({lat:47.6,lon:34.5});globalThis.EST=EST;globalThis.T=T;` + code, c);
  const m = { getStyle: () => st, on() { }, jumpTo() { } }; c.APPhook(m);
  const a = ev('fpv', 1), b = ev('drone', 5), d = ev('fpv', 12, { id: 'z', status: 'ended' }); c.EST.set(a.id, { coast: false }); c.EST.set(b.id, { coast: true });
  c.APPheads([a, b, d]); timers.splice(0).forEach(f => f());
  const p = sent['app-heads'].features.filter(f => f.properties.k === 'h').map(f => f.properties);
  assert.deepStrictEqual(p.map(x => [x.e, x.d]), [[0, 3], [2, 2], [1, 0]]);
  assert.ok(!p[0].l.includes('Орієнтовно') && p[1].l.startsWith('Орієнтовно\n'), 'слово видно лише там, де місце вгадане');
  const src = code.slice(code.indexOf('const HL=['), code.indexOf('const sig=')); const HL = vm.runInNewContext('const LBL=2;' + src + ';HL');
  assert.ok(!HL.some(l => l.id === 'app-coast')); assert.deepStrictEqual(JSON.parse(JSON.stringify(HL.find(l => l.id === 'app-head').layout['icon-image'])), ['concat', ['match', ['get', 'e'], 1, 'h-', 2, 'o-', 'f-'], ['get', 't']]);
  assert.ok(HL.some(l => l.id === 'app-dav'));
  return new Promise(ok => { const on = {}; m.on = (e, f) => { on[e] = f; }; c.APPhook(m); on.styledata(); timers.splice(0).forEach(f => f()); setImmediate(() => { for (const k of Object.keys(c.T)) for (const v of ['f-', 'o-', 'h-']) assert.ok(imgs.includes(v + k), v + k); for (const n of ['dv1', 'dv2', 'dv3']) assert.ok(imgs.includes(n), n); ok(); }); });
});

test('довідка пояснює новий вигляд', () => { const h = H.slice(H.indexOf('function openHelp()'), H.indexOf('function openHelp()') + 6000); assert.match(h, /Суцільний значок/); assert.match(h, /Порожній, лише контур/); assert.match(h, /Три риски під значком/); assert.ok(!/Напівпрозорий значок/.test(h));
  assert.ok(!/рухається[^.<]{0,40}напівпрозорим/.test(H), 'і картка цілі більше не каже «напівпрозорим»'); });
