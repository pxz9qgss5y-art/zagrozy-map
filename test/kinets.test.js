'use strict';
// Де закінчується ціль (27.12, власник: «Навіщо коли дрон знешкоджено, впав, чи сигнал зник він типу летить назад?»). Значок, що вже минув останнє місце
// з каналу, лишається там, де був, коли канал написав про кінець; не долетів — долітає вперед; «впав в акваторії» — над водою. Код — самої сторінки.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const { load } = require('./harness'), GZ = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gz-margantsi.json'), 'utf8'));
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const grab = name => { const i = html.indexOf('\nfunction ' + name + '(') + 1; assert.ok(i > 0, name); let d = 0; for (let k = html.indexOf('{', html.indexOf(')', i)); k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && !--d) return html.slice(i, k + 1) + '\n'; } };
const line = re => { const m = html.match(re); assert.ok(m, String(re)); return m[0] + '\n'; };
const R = Math.PI / 180, km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);
const VODA = [[47.533, 34.3], [47.533, 34.5], [47.57, 34.7]], LBZ = [[[47.5, 34.2], [47.5, 34.8]]];

// Сторінка без браузера: справжні функції руху, кінця цілі й малювання; карта — удавана
function page({ store = {}, voda = VODA, hidden = false } = {}) {
  const clock = { t: Date.UTC(2026, 11, 27, 11) }, raf = [], drawn = [];
  const chain = (k, a, o) => { const x = { k, a, o, addTo(g) { if (g && g.ls) g.ls.push(x); drawn.push(x); return x; }, bindTooltip() { return x; }, on() { return x; } }; return x; };
  const L = { latLng: (a, b) => ({ lat: +a, lng: +b }), divIcon: o => o, marker: ll => { let p = Array.isArray(ll) ? { lat: ll[0], lng: ll[1] } : ll; const cl = new Set(), el = { classList: { add: c => cl.add(c), contains: c => cl.has(c), toggle() { } }, querySelector: () => null };
    const m = { addTo: () => m, on: () => m, bindTooltip: () => m, setIcon() { cl.clear(); }, setZIndexOffset() { }, getElement: () => el, getLatLng: () => p, setLatLng: z => { p = Array.isArray(z) ? { lat: z[0], lng: z[1] } : z; } }; return m; } };
  for (const k of ['polyline', 'circle', 'circleMarker', 'glArrow', 'polygon']) L[k] = (a, o) => chain(k, a, o);
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
  const c = { Date: FD, Math, JSON, Map, Set, Array, isFinite, Object, String, Number, console, L, window: {}, document: { hidden }, performance: { now: () => clock.t }, requestAnimationFrame: f => raf.push(f), cancelAnimationFrame() { }, setTimeout() { },
    ls: { get: (k, d) => k in store ? JSON.parse(store[k]) : d, set: (k, v) => { store[k] = JSON.stringify(v); } } };
  vm.createContext(c);
  vm.runInContext(`let REPLAY=false,data=[],sel=null,lastOk=1,reduce=false;const P={est:1,age:60,unc:false,labels:true,ended:true},layer={},TR={},EST=new Map(),TRK=new Map(),EST_MS=180000,PAGE0=-1e12,APPLN=1,AREAS={},FRONTD=${JSON.stringify({ lines: LBZ, voda })},FX_=[];
const icon=()=>({}),bigWave=()=>{},ripple=()=>{},esc=x=>String(x),hm=()=>'',predict=()=>null,speedOf=()=>0,openDetail=()=>{},quickCard=()=>{},dangerOf=()=>null,ENDW={lost:1,fell:1,water:1,clear:1,out:1,open:1};const visible=()=>data;
const fxFly=(e,a,b,ms,show,done)=>{FX_.push({fly:1,a,b,ms});done()},fxEnd=(e,kind,ll)=>FX_.push({kind,ll});
${line(/const R=Math\.PI\/180,km=.*/)}${line(/const bearing=.*/)}${line(/const angd=.*/)}${line(/const dest=.*/)}const T={other:{c:'#fff',n:''}};
${line(/const ROT=.*/)}${line(/const APPROX=.*/)}${line(/const ACCR=.*/)}${line(/const PRED=[\s\S]*?\}\};/)}
${line(/const shortPl=.*/)}${line(/const genPl=.*/)}${line(/const llp=.*/)}${line(/const lenLL=.*/)}${grab('alongLL')}${grab('splineLL')}${grab('animateMove')}${line(/const COAST=.*/)}${line(/const LOIT=.*/)}${line(/const VTOP=.*/)}${line(/const LEGMAX=.*/)}${line(/const VCO=.*/)}${line(/const APPR=.*/)}
${grab('sunAlt')}${grab('apprOf')}${grab('inArea')}${grab('areaNear')}${grab('frontNear')}${line(/const isTransit=.*/)}${grab('motTransit')}${grab('motOf')}${grab('motQ')}${grab('motPos')}${grab('motPos0')}${line(/const shownPos=.*/)}${grab('motStart')}${grab('glide')}${line(/const NOSE_KM=.*/)}${grab('noseOf')}
${line(/const nearOf=.*/)}${line(/const endDur=.*/)}${line(/const ENDP=.*/)}${line(/const endLast=.*/)}${line(/const endKey=.*/)}${line(/const endMs=.*/)}${grab('endHold')}${grab('waterNear')}${grab('holdEnds')}${grab('endPt')}${grab('flyEnd')}${grab('headOf')}${grab('drawTrack')}${grab('fxSnap')}${grab('fxDiff')}
// як apply → drawMap → setEst і estLoop на сторінці, лише без списку, сповіщень і слідів
function feed(arr){holdEnds(arr);for(const e of arr)endPt(e);const s=fxSnap();data=arr;for(const e of arr){const o=TR[e.id]||(TR[e.id]={id:e.id,grp:{ls:[],clearLayers(){this.ls=[]}},sig:''});drawTrack(o,e,false);const g=motOf(e);if(g)EST.set(e.id,g);else EST.delete(e.id)}fxDiff(s,arr)}
function frame(){const now=Date.now();for(const [id,g] of [...EST]){if(g.exp&&now>g.exp){EST.delete(id);continue}const k=TRK.get(id),m=motPos(g,now);${line(/if\(k\)\{m\.p=glide\(k,m\.p,g,now\);.*?\}\}\}/).trim().replace(/\}$/, '')}TR[id].mk.setLatLng([m.p.lat,m.p.lon])}}
globalThis.X={feed,frame,EST,TRK,TR,ENDP,FX_,endHold,waterNear,P,get data(){return data},replay(v){REPLAY=v}};`, c);
  const X = c.X; X.clock = clock; X.store = store; X.doc = c.document;
  X.go = ms => { for (const end = clock.t + ms; clock.t < end;) { clock.t += 100; if (!c.document.hidden) { X.frame(); for (const f of raf.splice(0)) f(clock.t); } } };
  X.at = id => { const l = X.TR[id].mk.getLatLng(); return { lat: l.lat, lon: l.lng }; }; return X;
}
const PL = { a: { lat: 47.56, lon: 34.39, label: 'Річпорт, Нікополь', acc: 'точка' }, b: { lat: 47.585, lon: 34.41, label: 'Автошкола, Нікополь', acc: 'точка' }, c: { lat: 47.60, lon: 34.36, label: 'Північний, Нікополь', acc: 'точка' } };
const ev = (X, pts, x = {}) => ({ id: 'f', type: 'fpv', t: X.clock.t, status: 'active', exp: X.clock.t + 20 * 60000, pts: pts.map(([k, ago]) => ({ ...PL[k], t: X.t0 - ago * 1000 })), ...x });
// FPV: Річпорт, далі мережа вгадала Автошколу (2,9 км) — значок уже там кружляє
const guess = (X, fn = 360) => { X.t0 = X.clock.t; const e = ev(X, [['a', 20]], { course: { src: 'nn', approx: true, toPl: PL.b.label, v: 55, path: [[PL.a.lat, PL.a.lon], [PL.b.lat, PL.b.lon]] } }); X.feed([e]); X.go(fn * 1000); return e; };
const end = (X, k, pts = [['a', 20]], x = {}) => ({ ...ev(X, pts), status: 'ended', endK: k, exp: undefined, ...x });

test('знешкоджено, впав, сигнал зник, вилетів, відбій, канал замовк: значок лишається, де був, і анімація там само', () => {
  for (const k of ['down', 'fell', 'open', 'lost', 'out', 'clear', null]) { const X = page(); guess(X); const was = X.at('f'); assert.ok(km(was, PL.a) > 2, 'значок уже далеко від останнього місця');
    X.feed([end(X, k, undefined, k ? {} : { stale: true })]); X.go(40000); assert.ok(km(X.at('f'), was) < .02, k + ': відлетів на ' + km(X.at('f'), was).toFixed(2) + ' км');
    if (k) { assert.strictEqual(X.FX_.length, 1, k + ': без перельоту'); assert.ok(km(X.FX_[0].ll, was) < .02); } else assert.strictEqual(X.FX_.length, 0);
    const o = X.TR.f; assert.ok(o.grp.ls.some(q => q.k === 'circleMarker' && km({ lat: q.a[0], lon: q.a[1] }, PL.a) < .01), 'місце з каналу лишається точкою'); }
});

test('шахед без курсу мережі — так само', () => {
  const X = page(); X.t0 = X.clock.t; const p = [['a', 200], ['c', 60]]; X.feed([ev(X, p, { type: 'drone', course: { src: 'kin', approx: true, v: 170, path: [[PL.c.lat, PL.c.lon], [47.61, 34.33]] } })]); X.go(120000); const was = X.at('f'); assert.ok(km(was, PL.c) > .8);
  X.feed([end(X, 'clear', p, { type: 'drone' })]); X.go(30000); assert.ok(km(X.at('f'), was) < .02);
});

test('ще не долетів до названого місця — долітає вперед; разом із кінцем названо нове місце — летить туди', () => {
  let X = page(); X.t0 = X.clock.t; X.feed([ev(X, [['c', 200], ['a', 0]])]); X.go(3000); const d = km(X.at('f'), PL.a); assert.ok(d > .5, 'у дорозі: ' + d); X.feed([end(X, 'fell', [['c', 200], ['a', 0]])]); let p = d; for (let i = 0; i < 40; i++) { X.go(1000); const q = km(X.at('f'), PL.a); assert.ok(q <= p + 1e-6, 'лише ближче'); p = q; } assert.ok(p < .01);
  X = page(); guess(X); X.feed([end(X, 'fell', [['a', 20], ['c', -230]])]); X.go(40000); assert.ok(km(X.at('f'), PL.c) < .01, 'місце з допису про кінець сильніше за здогад');
});

test('сторінка була згорнута, коли ціль закінчилась, або її перезавантажили — значок там само', () => {
  const X = page(); guess(X, 60); X.doc.hidden = true; X.go(320000); X.feed([end(X, 'lost')]); X.doc.hidden = false; const p = X.at('f'); assert.ok(km(p, PL.b) < .6, 'де був би, якби сторінка лишалась відкритою: ' + km(p, PL.b)); X.go(30000); assert.ok(km(X.at('f'), p) < 1e-6);
  const Y = page({ store: X.store }); Y.clock.t = X.clock.t; Y.t0 = X.t0; Y.feed([end(Y, 'lost')]); assert.ok(km(Y.at('f'), p) < .01, 'після перезавантаження'); assert.strictEqual(Y.FX_.length, 0);
  const Z = page({ store: X.store }); Z.clock.t = X.clock.t; Z.t0 = X.t0; Z.feed([end(Z, 'lost', [['a', 20], ['c', -100]])]); assert.ok(km(Z.at('f'), PL.c) < .01, 'канал потім назвав інше місце — воно сильніше');
  const N = page(); N.t0 = N.clock.t; N.feed([end(N, 'lost')]); assert.ok(km(N.at('f'), PL.a) < .01, 'щойно відкрита сторінка руху не бачила — останнє місце з каналу');
});

test('«впав в акваторії»: над водою — лишається, над сушею — до найближчої води, а не через усе водосховище; без лінії — як було', () => {
  const X = page(); guess(X); const was = X.at('f'), w = X.waterNear(was); assert.ok(Math.abs(w.lat - 47.533) < .001 && Math.abs(w.lon - was.lon) < .02, JSON.stringify(w)); assert.deepStrictEqual({ ...X.waterNear({ lat: 47.52, lon: 34.4 }) }, { lat: 47.52, lon: 34.4 });
  const e = end(X, 'water', undefined, { endP: { lat: 47.51, lon: 34.39 } }); X.feed([e]); X.go(9000); assert.ok(km(X.at('f'), w) < .02); assert.ok(e.pts[1].fin && km(e.pts[1], w) < .02, 'точка маршруту «впала у воду» там само'); assert.ok(km(X.FX_[X.FX_.length - 1].ll, w) < .02, 'сплеск там само');
  const Y = page({ voda: null }); guess(Y); Y.feed([end(Y, 'water', undefined, { endP: { lat: 47.51, lon: 34.39 } })]); Y.go(31000); assert.ok(km(Y.at('f'), { lat: 47.51, lon: 34.39 }) < .02);
});

test('транзит: зник на межі — і не з’являється знову біля останнього місця', () => {
  const X = page(); X.t0 = X.clock.t; const to = [47.62, 34.45], course = { src: 'transit', toward: 'Запоріжжя', v: 170, at: X.clock.t, until: X.clock.t + 230000, path: [[PL.a.lat, PL.a.lon], to] };
  X.feed([ev(X, [['a', 0]], { type: 'drone', course })]); X.go(20000); const e = () => end(X, 'clear', [['a', 0]], { type: 'drone', course: { ...course, ended: true } }); X.feed([e()]); X.go(155000); assert.ok(km(X.at('f'), { lat: to[0], lon: to[1] }) < .1);
  X.feed([end(X, 'clear', [['a', 0]], { type: 'drone' })]); X.go(1000); assert.ok(X.TR.f.mk.getElement().classList.contains('tgone'), 'лишається схованим'); assert.ok(km(X.at('f'), PL.a) > 5);
});

test('канал знову веде завершену ціль: далі від того місця, де значок, без повернення до старого', () => {
  const X = page(), e0 = guess(X), was = X.at('f'); X.feed([end(X, 'lost')]); X.go(2000); X.feed([{ ...e0 }]); let far = 0, step = 0, q = X.at('f'); for (let i = 0; i < 300; i++) { X.go(100); const p = X.at('f'); far = Math.max(far, km(p, was)); step = Math.max(step, km(p, q)); q = p; }
  assert.ok(far < .8, 'відлетів на ' + far.toFixed(2)); assert.ok(step < .05, 'крок ' + step.toFixed(3)); assert.strictEqual(X.ENDP.size, 0);
  X.feed([{ ...e0, exp: X.clock.t - 1 }]); X.go(200); assert.ok(km(X.at('f'), q) < .05, 'канал замовк, а кінця ще немає — значок не вертається');
});

test('минуле на таймлайні — лише місця з каналу; сповіщення, відстані й рівень про це місце не знають', () => {
  const X = page(); guess(X); X.feed([end(X, 'lost')]); assert.ok(X.endHold(X.data[0])); X.replay(true); assert.strictEqual(X.endHold(X.data[0]), null);
  for (const n of ['alerts', 'dangerOf', 'stateOf', 'drawLevel', 'etaOf']) assert.ok(!/ENDP|endHold/.test(grab(n)), n);
  assert.match(html, /if\(!REPLAY\)try\{holdEnds\(arr\)\}catch\{\}\n for\(const e of arr\)try\{endPt\(e\)\}catch\{\}/); assert.ok(html.indexOf('holdEnds(arr)}catch') < html.indexOf('fxS=fxSnap();data=arr'), 'поки data — ще попередній список');
});

test('застосунок Android: завершена ціль там, де її значок на сторінці, а схований транзит не малюється', () => {
  const a = html.slice(html.indexOf(' window.APPheads=v=>'), html.indexOf(' window.APPtap=')); assert.match(a, /else if\(ended\)\{const h=endHold\(e\),k=TR\[e\.id\]&&TR\[e\.id\]\.mk;if\(h&&h\.gone\)continue;if\(k\)\{const q=k\.getLatLng\(\);pos=\[q\.lng,q\.lat\]\}\}/); assert.match(grab('flyEnd'), /APPheads\(window\.__appV\)/);
});

test('сервер віддає лінію води біля нашого берега — ту саму, що чернетка в панелі, а не лінію власника', async () => {
  const T = load(undefined, { exports: ['PR', 'PRAPI', 'compile', 'HANDLE'] }); T.compile({ admins: [], ...GZ }); T.PR.load(null);
  const front = async () => { let b = ''; await new Promise(ok => { const res = { writeHead() { return res; }, setHeader() { }, write() { }, end(x) { b = String(x ?? ''); ok(); } }; T.HANDLE({ url: '/api/front', method: 'GET', headers: {}, on() { }, socket: {} }, res); }); return JSON.parse(b); };
  const f = await front(); assert.ok(f.lines.length && f.voda.length >= 8 && f.voda.every(q => q[0] > 47.2 && q[0] < 47.8)); const r = await T.PRAPI.act('bereh', {}, true); assert.deepStrictEqual(JSON.parse(JSON.stringify(r.o.def)), f.voda);
  const own = [[47.53, 34.2], [47.545, 34.45], [47.58, 34.6]]; assert.ok((await T.PRAPI.act('bereh.zberehty', { pts: own }, true)).o.ok); assert.deepStrictEqual((await front()).voda, f.voda, 'лінію власника відкрита адреса не показує');
});
