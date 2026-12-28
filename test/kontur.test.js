'use strict';
// Силуети без кола, контур здогаду й давність допису (27.12, власник: «Зроби спочатку 1 та 2», «Зроби значки як на віражі… наші стилізуй»). Суцільний значок — місце назвав канал, порожній — місце вгадує карта;
// три риски — як давно про ціль писав канал. На сайті й у застосунку Android, який бере вигляд зі сторінки.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const H = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const line = re => { const m = H.match(re); assert.ok(m, String(re)); return m[0] + '\n'; };
const grab = name => { const i = H.indexOf('\nfunction ' + name + '(') + 1; assert.ok(i > 0, name); let d = 0; for (let k = H.indexOf('{', H.indexOf(')', i)); k < H.length; k++) { if (H[k] === '{') d++; else if (H[k] === '}' && !--d) return H.slice(i, k + 1) + '\n'; } };
const TYPES = H.slice(H.indexOf('const T={\n'), H.indexOf('const ROT='));
const KONS = H.slice(H.indexOf('const SIL={}'), H.indexOf('const svgT='));
const HEAD = line(/const R=Math[^\n]*/) + line(/const bearing=[^\n]*/) + line(/const ROT=[^\n]*/) + grab('headOf');
const NOW = Date.UTC(2026, 11, 27, 18), MIN = 60000;
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }

function site() {
  const c = { Date: FD, Math, Array, String, Object, L: { divIcon: o => o } }; vm.createContext(c);
  vm.runInContext(`let sel=null;const P={labels:true},hm=()=>'20:00',esc=x=>String(x),dangerOf=()=>null,isTransit=()=>false;${TYPES}${line(/const APPROX=.*/)}${KONS}${line(/const svgT=.*/)}${line(/const DAV=.*/)}${line(/const shortPl=.*/)}${grab('icon')};globalThis.icon=icon;globalThis.davOf=davOf;globalThis.T=T;globalThis.silOf=silOf`, c); return c;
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
test('суцільний і порожній значок має кожен тип: той самий силует', () => {
  const c = site(), n = x => (x.match(/<(path|circle|text)/g) || []).length;
  for (const k of Object.keys(c.T)) {
    if (c.T[k].o) continue;   // FPV — свій малюнок, окремий тест
    const [d1, f1] = c.silOf(k, 'f', '#abcdef').split('</g>'), o = c.silOf(k, 'o', '#abcdef').split('</g>');
    assert.ok(n(d1) >= 1 && n(d1) === n(f1), k); assert.strictEqual(o.length, 4, k + ': темний обвід, кольоровий контур, темна середина'); assert.ok(n(o[0]) === n(d1) && n(o[1]) === n(d1) && n(o[2]) === n(d1), k);
    assert.ok(f1.includes('fill="#abcdef"') && o[1].includes('stroke="#abcdef"') && !o[2].includes('#abcdef'), k); assert.ok(!/opacity|NaN|undefined/.test(o.join('') + d1 + f1), k);
    const w = x => [...x.matchAll(/stroke-width="([\d.]+)"/g)].map(m => +m[1]); assert.ok(Math.min(...w(d1)) >= 2 && Math.min(...w(o[1])) >= 2.5 && Math.min(...w(o[0])) > Math.min(...w(o[1])), k + ': темний обвід ширший за кольоровий');
    for (const t of ['g', 'text']) assert.strictEqual((c.silOf(k, 'o', '#a').match(new RegExp('<' + t + '\\b', 'g')) || []).length, (c.silOf(k, 'o', '#a').match(new RegExp('</' + t + '>', 'g')) || []).length, k);
  }
  assert.match(c.silOf('uav', 'o', '#abcdef'), /<text[^>]*fill="#abcdef"/, 'знак питання видно і в порожньому');
  const e = ev('drone', 1), h = c.icon(e, e.pts[0], null, 1, false).html; assert.match(h, /class="ful">.*class="kon"/); assert.ok(!/class="(scan|rim)"/.test(h), 'ні обертових, ні «танучих» кілець: давність показують риски');
  e.status = 'ended'; assert.ok(!c.icon(e, e.pts[0], null, 1, false).html.includes('class="kon"'));
});
test('ніс дивиться туди, куди значок летить зараз; без руху — від попереднього місця', () => {
  const c = { Math, Date: FD }; vm.createContext(c); vm.runInContext(`const EST=new Map(),TR={},REPLAY=false,P={est:1},motPos=g=>({b:g.b});${HEAD};globalThis.EST=EST;globalThis.headOf=headOf`, c);
  const e = ev('drone', 1, { pts: [{ lat: 47.5, lon: 34.4 }, { lat: 47.6, lon: 34.4 }] }); assert.ok(Math.abs(c.headOf(e)) < 1e-9); c.EST.set(e.id, { b: 90 }); assert.strictEqual(c.headOf(e), 90);
  assert.ok(Math.abs(c.headOf({ ...e, status: 'ended' })) < 1e-9, 'завершена — за останнім відрізком'); assert.strictEqual(c.headOf(ev('uav', 1)), null); assert.strictEqual(c.headOf(ev('fpv', 1)), null, 'одна точка й руху ще немає — невідомо');
  assert.match(H, /g\._ic\.style\.transform=s/, 'на сайті повертається й у русі');
});
test('у завершеної цілі рисок немає', () => { const c = site(), e = ev('fpv', 1, { status: 'ended' }); assert.ok(!c.icon(e, e.pts[0], null, 1, false).html.includes('class="dv')); });

test('здогад: не напівпрозорий, а порожній; кільце небезпеки лишається і в нього', () => {
  const css = [...H.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]]), of = f => rules.filter(([s]) => f(s));
  for (const [s, b] of of(s => /\.coast/.test(s))) { assert.ok(!/(^|;)\s*opacity:/.test(b), 'здогад не слабшає: ' + s); assert.ok(!/drop-shadow/.test(b), 'без важких фільтрів: ' + s); }
  assert.ok(!rules.some(([s]) => /\.mk\.lost/.test(s)));
  const at = q => rules.findIndex(([s]) => s.split(',').some(x => x.trim() === q)), bare = at('.mk .sq');
  const last = rules.map(([s]) => s).lastIndexOf('.mk .sq,.mk.ap .sq'); assert.ok(last > bare); assert.ok(/background:color-mix\(in srgb,var\(--c\) 20%/.test(rules[last][1]) && /--rg:0 0 0 2\.3px var\(--c\)/.test(rules[last][1]) && /box-shadow:var\(--rg\)/.test(rules[last][1]), 'коло кольору типу');
  const co = at('.lgl-mk.coast .mk:not(.end) .sq'); assert.ok(co > last && /--rg:0 0 0 1\.6px var\(--c\)/.test(rules[co][1]) && !/inset|width|scale/.test(rules[co][1]), 'у здогаду коло того самого розміру, лише тонше');
  for (const [lv, col] of [[1, '#ffb020'], [2, '#ff3d5a']]) { const i = at(`.mk.dz${lv}:not(.end) .sq`); assert.ok(i > last, 'кільце небезпеки сильніше'); assert.ok(rules[i][1].includes(col) && /box-shadow:var\(--rg\),/.test(rules[i][1]) && i > co); }
  assert.ok(!of(s => /\.coast/.test(s) && /\.ic\b/.test(s)).length, 'силует здогаду того самого розміру');
  const dv = of(s => /\.dv\b/.test(s)).map(r => r[1]).join(';'); assert.ok(dv.includes('#fff') && !/green|#3ddc84|#2ee|var\(--c\)/.test(dv), 'давність без зеленого');
});

test('застосунок Android: суцільний, порожній і завершений значок, риски й «Орієнтовно»', () => {
  const i = H.indexOf('// ===== Додаток Android'), code = H.slice(i, H.indexOf('</script>', i)), sent = {}, imgs = [];
  const A = { image: n => imgs.push(n), data: (id, s) => { sent[id] = JSON.parse(s); }, style: s => { sent.style = JSON.parse(s); } };
  const g2 = () => new Proxy({}, { get: () => () => { }, set: () => true }), st = { sources: {}, layers: [] }, timers = [];
  const c = { Date: FD, Math, JSON, Object, Promise, Array, String, encodeURIComponent, isFinite, location: { search: '?app=1', origin: 'https://k' }, devicePixelRatio: 2.75, addEventListener() { }, setInterval() { }, clearTimeout() { }, setTimeout: f => timers.push(f), getComputedStyle: () => ({}),
    document: { documentElement: { classList: { add() { } } }, createElement: () => ({ getContext: g2, toDataURL: () => 'data:' }) }, Image: class { set src(u) { this.onload(); } }, ZagrozyApp: A };
  c.window = c; vm.createContext(c);
  vm.runInContext(`let REPLAY=false,reduce=false,sel=null,me=null,PIN=null,PLHOT=null;const P={labels:true,places:[]},hm=()=>'20:00',pinSvg=()=>'',EST=new Map(),TR={};${TYPES}${KONS}${line(/const DAV=.*/)}${line(/const shortPl=.*/)}${HEAD}
const motPos=g=>({coast:g.coast,b:g.b}),shownPos=(id,g)=>({lat:47.6,lon:34.5});globalThis.EST=EST;globalThis.T=T;` + code, c);
  const m = { getStyle: () => st, on() { }, jumpTo() { } }; c.APPhook(m);
  const a = ev('fpv', 1), b = ev('drone', 5), d = ev('fpv', 12, { id: 'z', status: 'ended' }); c.EST.set(a.id, { coast: false }); c.EST.set(b.id, { coast: true, b: 47.4 });
  c.APPheads([a, b, d]); timers.splice(0).forEach(f => f());
  const p = sent['app-heads'].features.filter(f => f.properties.k === 'h').map(f => f.properties);
  assert.deepStrictEqual(p.map(x => [x.e, x.d]), [[0, 3], [2, 2], [1, 0]]); assert.deepStrictEqual(p.map(x => x.q), [0, 1, 0]); assert.ok(Math.abs(p[1].r - 47) <= 3, 'ніс за курсом, з легким погойдуванням'); assert.strictEqual(p[2].r, 0); assert.ok(p.every(x => x.a === ''), 'поки кадри не готові — звичайний значок');
  assert.ok(!p[0].l.includes('Орієнтовно') && p[1].l.startsWith('Орієнтовно\n'), 'слово видно лише там, де місце вгадане');
  const src = code.slice(code.indexOf('const HL=['), code.indexOf('const sig=')); const HL = vm.runInNewContext('const LBL=2,ISZ=1;' + src + ';HL');
  const J = x => JSON.parse(JSON.stringify(x)), hd = HL.find(l => l.id === 'app-head'), gl = HL.find(l => l.id === 'app-glow');   // саме ці два шари застосунок 2.x питає про дотик
  for (const l of [hd, gl]) { assert.strictEqual(l.type, 'symbol'); assert.deepStrictEqual(J(l.layout['icon-image']), ['concat', ['match', ['get', 'e'], 1, 'h-', 2, 'o-', 'f-'], ['get', 't'], ['get', 'a']]); }
  assert.deepStrictEqual([J(hd.layout['icon-rotate']), hd.layout['icon-rotation-alignment'], hd.layout['icon-pitch-alignment']], [['get', 'r'], 'map', 'viewport']); assert.ok(!gl.layout['icon-rotate']); assert.ok(!HL.some(l => l.id === 'app-coast'));
  assert.ok(HL.some(l => l.id === 'app-dav'));
  return new Promise(ok => { const on = {}; m.on = (e, f) => { on[e] = f; }; c.APPhook(m); on.styledata(); timers.splice(0).forEach(f => f()); setImmediate(() => { for (const k of Object.keys(c.T)) for (const v of ['f-', 'o-', 'h-']) assert.ok(imgs.includes(v + k), v + k); for (const n of ['dv1', 'dv2', 'dv3']) assert.ok(imgs.includes(n), n); ok(); }); });
});

test('силуети рухаються: у кожного типу є рухома частина або погойдування; кадри для застосунку різні й цілі', () => {
  const c = site(), css = [...H.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
  for (const [k, t] of Object.entries(c.T)) {
    const cl = [...t.i.matchAll(/class="[^"]*?(a-[a-z]+)" data-c="[\d.]+ [\d.]+"/g)].map(m => m[1]); assert.ok(cl.length || t.k === 'bomb', k); assert.strictEqual((t.i.match(/a-[a-z]+"/g) || []).length, cl.length, k + ': у кожної рухомої частини є центр');
    for (const x of cl) assert.ok(css.includes(`.mk.fly .${x},`), k + ' ' + x);
    for (const m of ['f', 'o']) { const F = [0, 1, 2, 3].map(a => c.silOf(k, m, '#abc', a)); assert.ok(!/NaN|undefined/.test(F.join('')), k); if (cl.length) assert.ok(new Set(F.slice(0, 3)).size === 3, k + ': кадри різні'); assert.ok(!/class="[^"]*a-/.test(F[1]), k); }
  }
  assert.match(css, /\.mk\.calm \[class\*="a-"\],body\.eco \.mk \[class\*="a-"\][^{]*\{animation:none!important\}/, 'багато цілей і економний режим — без руху');
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{\.mk \[class\*="a-"\]/, 'людина просила менше руху — без руху');
  assert.match(H, /const still=|still=\(\)=>reduce\|\|P\.eco/);
});
test('довідка пояснює новий вигляд', () => { const h = H.slice(H.indexOf('function openHelp()'), H.indexOf('function openHelp()') + 6000); assert.match(h, /Суцільний значок/); assert.match(h, /Порожній, лише контур/); assert.match(h, /Три риски під значком/); assert.ok(!/Напівпрозорий значок/.test(h));
  assert.ok(!/рухається[^.<]{0,40}напівпрозорим/.test(H), 'і картка цілі більше не каже «напівпрозорим»'); });
test('погойдування не відводить ніс від курсу: літаки, ракета й КАБ — до 3°, квадрокоптери — до 4°', () => {
  const m = H.match(/@keyframes aW\{from\{rotate:(-?\d+)deg\}to\{rotate:(-?\d+)deg\}\}/); assert.deepStrictEqual([+m[1], +m[2]], [-3, 3]);
  const src = H.split('\n').find(l => l.trim().startsWith('const sway=')), sway = new Function('T', 'still', src + ';return sway')({ kab: { k: 'bomb' }, drone: { k: 'plane' }, fpv: { k: 'quad' }, arty: { k: '' } }, () => false);
  const top = k => { let a = 0; for (let t = 0; t < 6000; t += 20) a = Math.max(a, Math.abs(sway(k, t, 7))); return a; }; for (const k of ['kab', 'drone']) assert.ok(top(k) > 2.9 && top(k) <= 3, k); assert.ok(top('fpv') <= 4); assert.strictEqual(top('arty'), 0);
});
test('номер стоїть у кутку й не розтягується на весь значок', () => { assert.match(H, /\.mk \.numb\{position:absolute;left:-6px;right:auto;top:-6px;/); });
test('FPV — такий, як був на карті: свій малюнок і кільця, а здогад — порожній; лише в нього', () => {
  const c = site(); assert.deepStrictEqual(Object.keys(c.T).filter(k => c.T[k].o), ['fpv']); const f = c.silOf('fpv', 'f', '#abcdef'), o = c.silOf('fpv', 'o', '#abcdef');
  assert.ok((f.match(/fill-opacity="\.26"/g) || []).length === 4 && f.includes('<rect x="9.1" y="8.2"')); assert.ok(!/fill-opacity/.test(o) && o.includes('fill="#0b0e17"')); for (const s of [f, o]) { assert.strictEqual((s.match(/<g/g) || []).length, (s.match(/<\/g>/g) || []).length); assert.ok(!/NaN|undefined/.test(s)); }
  const h = ty => { const e = ev(ty, 1); return c.icon(e, e.pts[0], null, 1, false).html; }; assert.match(h('fpv'), /class="mk quad zhy fly.*class="scan".*class="rim".*class="dv d3"/s); assert.ok(!/zhy|class="(scan|rim)"/.test(h('mavic')));
  const e = ev('fpv', 1, { status: 'ended' }); assert.ok(!/class="(scan|rim)"/.test(c.icon(e, e.pts[0], null, 1, false).html)); assert.match(H, /ra\.setAttribute\('stroke-dasharray',v\)/, 'кільце тане');
});
