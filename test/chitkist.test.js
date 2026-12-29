'use strict';
// Чіткість карти: щільність малювання, полотно точка в точку, точніший знімок, назви міст над підкладкою, світла підкладка, панелі на звичайному моніторі. Код — справжній, з index.html.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const H = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const cut = (a, b) => { const i = H.indexOf(a), j = H.indexOf(b, i); assert.ok(i > 0 && j > i, a); return H.slice(i, j); };

function crisp(o = {}) {
  const ses = {}, loc = { ...o.ls }, mq = [], fired = [], T = [], on = {}, log = [];
  const M = { r: o.r, w: o.w || 400, h: o.h || 700, _canvas: { style: {} }, getPixelRatio: () => M.r, setPixelRatio: r => { M.r = r; log.push(r); }, redraw: () => log.push('redraw'), isMoving: () => M.mov, on: (k, f) => { on[k] = f; }, resize: () => { log.push('resize'); M._resizeCanvas(M.w, M.h, M.r); }, getContainer: () => ({ clientWidth: M.w, clientHeight: M.h }), _resizeCanvas(w, h, r) { this._canvas.width = Math.floor(w * r); this._canvas.height = Math.floor(h * r); this._canvas.style = { width: w + 'px', height: h + 'px' }; }, painter: { context: { gl: o.gl } } };
  const c = { console: { warn: x => log.push(x) }, Math, JSON, sessionStorage: { getItem: k => ses[k] ?? null, setItem: (k, v) => { ses[k] = v; } }, localStorage: { getItem: k => (k.slice(3) in loc ? JSON.stringify(loc[k.slice(3)]) : null) }, devicePixelRatio: o.dpr, matchMedia: q => ({ addEventListener: (e, f) => mq.push([q, f]) }), performance: { now: () => c.t }, setTimeout: f => { T.push(f); }, t: 0, M, W: { _fire: e => fired.push(e) } };
  vm.createContext(c); vm.runInContext(cut('let SLOW=false', 'function wrap(id,opts){') + ';globalThis.X={crispPR,prSync,prWatch,pixelFit,rasterSharp,sharpGL,speedWatch}', c);
  return { c, M, X: c.X, ses, loc, mq, fired, log, T, on };
}
const RAW = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'raster-4.7.1.json'), 'utf8'));

test('щільність: до 2× — як в екрана, айфон 3× — повна; 3D, економний режим і повільний телефон — 2×', () => {
  for (const [dpr, ls, n] of [[1, {}, 1], [1.25, {}, 1.25], [1.5, { d3: true }, 1.5], [2, {}, 2], [2.75, {}, 2.75], [3, {}, 3], [4, {}, 3], [3, { eco: true }, 2], [3, { d3: true }, 2], [undefined, {}, 1]]) assert.strictEqual(crisp({ dpr, ls }).X.crispPR(), n, dpr + JSON.stringify(ls));
  assert.match(H, /pixelRatio:crispPR\(\)\}\);\n pixelFit\(\);sharpGL\(\);speedWatch\(\);prWatch\(\);/);
});
test('масштаб екрана змінили при відкритій карті — перемальовуємо в новій щільності, і так щоразу', () => {
  const p = crisp({ dpr: 1, r: 1 }); p.X.prWatch(); assert.match(p.mq[0][0], /resolution:1dppx/); p.c.devicePixelRatio = 1.5; p.mq[0][1](); assert.strictEqual(p.M.r, 1.5); assert.deepStrictEqual(p.fired, ['density']); assert.match(p.mq[1][0], /1\.5dppx/);
  p.c.devicePixelRatio = 1; p.mq[1][1](); assert.strictEqual(p.M.r, 1); const n = p.log.length; p.X.prSync(); assert.strictEqual(p.log.length, n, 'та сама щільність — не чіпаємо');
});
test('масштаб Windows 125%: полотно лягає точка в точку, а не розтягується', () => {
  const p = crisp({ dpr: 1.25, r: 1.25, w: 1535, h: 731 }); p.X.pixelFit(); const k = p.M._canvas; assert.strictEqual(k.width, 1918); assert.strictEqual(parseFloat(k.style.width) * 1.25, 1918); assert.strictEqual(parseFloat(k.style.height) * 1.25, 913);
  const q = crisp({ dpr: 1, r: 1 }); q.X.pixelFit(); assert.deepStrictEqual(q.log, [], 'ціла кількість точок — зайвого перемальовування немає');
});
test('телефон не встигає за рухом карти — 2× до кінця відкриття; встигає — лишається повна', () => {
  for (const [ms, slow] of [[45, true], [17, false]]) {
    const p = crisp({ dpr: 3, r: 3 }); p.X.speedWatch(); p.M.mov = true; for (let i = 0; i < 60; i++) { p.c.t += ms; p.on.render(); } p.T.forEach(f => f());
    assert.strictEqual(p.M.r, slow ? 2 : 3); assert.strictEqual(p.ses.tm_slow, slow ? '1' : undefined);
  }
  const s = crisp({ dpr: 3, r: 3 }); s.X.speedWatch(); for (let i = 0; i < 80; i++) { s.c.t += 90; s.on.render(); } assert.strictEqual(s.M.r, 3, 'карта стоїть — рідкі кадри нічого не означають');
});
test('точніший знімок: справжня програма рушія 4.7.1 міняється в обох місцях, решта програм — ні', () => {
  const { X } = crisp({ dpr: 1 }), t = X.rasterSharp(RAW); assert.notStrictEqual(t, RAW); assert.match(t, /vec4 rsh\(sampler2D s,vec2 p\)\{.*texture2D\(s,p,-\.7\)/); assert.match(t, /color0=u_fade_t<1\.\?rsh\(u_image0,v_pos0\):vec4\(0\.\);/); assert.match(t, /color1=u_fade_t>0\.\?rsh\(u_image1,v_pos1\):vec4\(0\.\);/);
  assert.strictEqual((t.match(/void main/g) || []).length, 1); assert.ok(t.indexOf('vec4 rsh(') < t.indexOf('void main'));
  const n = RAW.replace(/texture2D/g, 'texture'); assert.match(X.rasterSharp(n), /texture\(s,p,-\.7\)/); for (const q of ['void main(){}', RAW.replace('u_image1,v_pos1', 'u_x,v_y')]) assert.strictEqual(X.rasterSharp(q), q);
  assert.match(H, /maplibre-gl@4\.7\.1\/dist\/maplibre-gl\.js/, 'змінюєте версію рушія — перевірте rasterSharp і raster-4.7.1.json');
});
test('відеокарта не прийняла нову програму — лишається звична, карта не зникає; економний режим — не чіпаємо', () => {
  for (const ok of [true, false]) {
    const src = [], gl = { COMPILE_STATUS: 1, shaderSource: (s, t) => src.push(t), compileShader() { }, getShaderParameter: () => ok }, p = crisp({ dpr: 1, gl }); p.X.sharpGL(); gl.shaderSource({}, RAW);
    assert.strictEqual(src.at(-1) === RAW, !ok); gl.shaderSource({}, 'void main(){}'); assert.strictEqual(src.at(-1), 'void main(){}');
  }
  const f = () => { }, gl = { shaderSource: f }; crisp({ dpr: 1, gl, ls: { eco: true } }).X.sharpGL(); assert.strictEqual(gl.shaderSource, f); assert.doesNotThrow(() => crisp({ dpr: 1 }).X.sharpGL());
});

const LY = a => a.map(x => { const [id, type] = x.split(':'); return { id, type: type || 'line' }; });
test('підкладка й лінія фронту — під назвами міст, хоч у якому порядку все завантажилось', () => {
  const run = (code, L, extra = {}) => { const m = { getStyle: () => ({ layers: L }), getLayer: k => L.find(l => l.id === k) }, c = { m, M: m, ...extra }; vm.createContext(c); return vm.runInContext(code, c); };
  const bb = cut('function baseBefore(m){', '// Кольори векторної підкладки') + ';baseBefore(m)', V = ['water:fill', 'road', 'city:symbol', 'town:symbol'];
  assert.strictEqual(run(bb, LY([...V, 'lgl0', 'lgl1'])), 'city'); assert.strictEqual(run(bb, LY(['water:fill', 'lgl0', 'city:symbol', 'lgl1'])), 'lgl0'); assert.strictEqual(run(bb, LY(['water:fill', 'alrF:fill', 'city:symbol'])), 'alrF'); assert.strictEqual(run(bb, LY(['bg:background', 'lgl0'])), 'lgl0');
  const bf = cut('function beforeFor(b){', 'function arrowImg()') + ';beforeFor({pane:"front",kind:"fill"})', B = new Map([['a', { id: 'lgl0', pane: '', kind: 'line' }]]), ORDER = { fill: 0, line: 1, circle: 2, arrow: 3 };
  assert.strictEqual(run(bf, LY([...V, 'lgl0']), { B, ORDER }), 'city'); assert.strictEqual(run(bf, LY([...V]), { B: new Map(), ORDER }), 'city'); assert.strictEqual(run(bf, LY(['bg:background', 'lgl0']), { B, ORDER }), 'lgl0');
});
test('кольори підкладки: темна → супутник → світла (рідні кольори) → знову темна', () => {
  const P0 = { water: { 'fill-color': '#9ebdff', 'fill-opacity': 1 }, road: { 'line-color': '#fea' }, city: { 'text-color': '#000', 'text-halo-color': '#fff', 'text-halo-width': 1, 'icon-opacity': 1 }, lgl0: { 'line-color': 'red' }, corrL: { 'line-color': 'blue' } }, now = JSON.parse(JSON.stringify(P0));
  const m = { getStyle: () => ({ layers: LY(['water:fill', 'road', 'city:symbol', 'lgl0', 'corrL']) }), getPaintProperty: (i, k) => now[i][k], setPaintProperty: (i, k, v) => { now[i][k] = v; } }, c = { m }; vm.createContext(c);
  vm.runInContext(cut('const VP0=', '// екран став іншої щільності') + ';globalThis.go=q=>paintVec(m,q)', c);
  c.go('dark'); assert.strictEqual(now.water['fill-color'], '#0c1a28'); assert.strictEqual(now.city['text-color'], '#9aa4b8'); c.go('sat'); assert.strictEqual(now.city['text-color'], '#ffffff'); c.go('light'); assert.deepStrictEqual(now, P0); c.go('dark'); assert.strictEqual(now.water['fill-color'], '#0c1a28'); assert.strictEqual(now.lgl0['line-color'], 'red'); assert.strictEqual(now.corrL['line-color'], 'blue');
  assert.match(H, /light:map\.vecFailed\?\['osm',0\]:null/, 'векторна підкладка не відповіла — світла береться з OpenStreetMap, як раніше');
});
test('звичайний монітор: суцільні панелі без скла; телефони й густі екрани — як було', () => {
  const i = H.indexOf('@media(min-width:900px) and (max-resolution:1.49dppx){'), css = H.slice(i, H.indexOf('/* підпис джерел карти згорнутий', i)); assert.ok(i > 0);
  assert.match(css, /\.glass,#sheet,#tabbar[^{]*\{-webkit-backdrop-filter:none;backdrop-filter:none\}/); for (const m of css.matchAll(/--p[12]:([^;]+)/g)) assert.match(m[1], /^#[0-9a-f]{6}$/); assert.match(css, /#sheet\{background:#0c0f18\}#tabbar\{background:#0c0f16\}/);
  assert.match(H, /@media\(min-width:900px\)\{#sheet\{will-change:auto\}\}/); assert.match(H, /--p1:rgba\(12,15,24,\.74\)/); assert.match(H, /@media\(max-width:899px\)/);
});
