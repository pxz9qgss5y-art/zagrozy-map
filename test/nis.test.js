'use strict';
// Ніс значка дивиться туди, куди значок справді рухається (28.12, власник про шахед №17: «Він рухався до точки в такому положені» — хвостом уперед).
// Новий допис перемальовує значок у тому самому елементі, а «Рух цілей» далі крутив старий, уже знятий малюнок. Код — самої сторінки.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const grab = name => { const i = html.indexOf('\nfunction ' + name + '(') + 1; assert.ok(i > 0, name); let d = 0; for (let k = html.indexOf('{', html.indexOf(')', i)); k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && !--d) return html.slice(i, k + 1) + '\n'; } };
const line = re => { const m = html.match(re); assert.ok(m, String(re)); return m[0] + '\n'; };
const R = Math.PI / 180, km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);
const brg = (a, b) => (Math.atan2((b.lon - a.lon) * Math.cos(a.lat * R), b.lat - a.lat) / R + 360) % 360, dif = (a, b) => Math.abs((a - b + 540) % 360 - 180);
const deg = s => { const m = /^rotate\(calc\((-?[\d.]+)deg - var\(--mb,0deg\)\)\)$/.exec(s); assert.ok(m, 'поворот карти враховано: ' + s); return +m[1]; };

function page() {
  const clock = { t: Date.UTC(2026, 11, 28, 8, 45) }, raf = [], chain = () => { const x = { addTo: () => x, bindTooltip: () => x, on: () => x, setLatLngs: () => x, getElement: () => null }; return x; };
  const L = { latLng: (a, b) => ({ lat: +a, lng: +b }), divIcon: o => o, layerGroup: () => ({ addTo() { return this; }, clearLayers() { } }) };
  for (const k of ['polyline', 'circle', 'circleMarker', 'glArrow', 'polygon']) L[k] = chain;
  // як справжній значок: елемент той самий, а вміст після setIcon — новий
  L.marker = (ll, o) => { if (!o || !o.icon || o.icon.rot === undefined) return chain(); let p = Array.isArray(ll) ? { lat: ll[0], lng: ll[1] } : ll, box = null; const cl = new Set();
    const fill = ic => { const s = `rotate(calc(${ic.rot}deg - var(--mb,0deg)))`; box = { '.ic': { style: { transform: s } }, '.hd': { style: { transform: s } }, '.dv': { className: 'dv d3' }, '.agep,.lage': { textContent: '', classList: { contains: () => true } } }; cl.clear(); }; fill(o.icon);
    const el = { classList: { add: c => cl.add(c), contains: c => cl.has(c), toggle: (c, v) => v ? cl.add(c) : cl.delete(c) }, get firstElementChild() { return box; }, querySelector: s => box[s] || null };
    const m = { addTo: () => m, on: () => m, bindTooltip: () => m, setIcon: fill, setZIndexOffset() { }, getElement: () => el, getLatLng: () => p, setLatLng: z => { p = Array.isArray(z) ? { lat: z[0], lng: z[1] } : { lat: z.lat, lng: z.lng ?? z.lon }; }, box: () => box }; return m; };
  class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
  const c = { Date: FD, Math, JSON, Map, Set, Array, isFinite, Object, String, Number, console, L, window: {}, document: { hidden: false }, performance: { now: () => clock.t }, requestAnimationFrame: f => raf.push(f), cancelAnimationFrame() { }, setTimeout() { }, ls: { get: (k, d) => d, set() { } } };
  vm.createContext(c);
  vm.runInContext(`let REPLAY=false,data=[],sel=null,lastOk=1,reduce=false,qcId=null;const P={est:1,age:60,unc:false,labels:true,ended:true},layer={removeLayer(){}},TR={},EST=new Map(),TRK=new Map(),EST_MS=180000,PAGE0=-1e12,APPLN=1,AREAS={},FRONTD=null,EST_KM=6;
const icon=(e,last,rot)=>({rot:rot==null?0:rot}),bigWave=()=>{},ripple=()=>{},esc=x=>String(x),hm=()=>'',predict=()=>null,speedOf=()=>0,openDetail=()=>{},quickCard=()=>{},dangerOf=()=>null,heavyMap=()=>false,unclash=()=>{},frontNear=()=>null,visible=()=>data;
${line(/const R=Math\.PI\/180,km=.*/)}${line(/const bearing=.*/)}${line(/const angd=.*/)}${line(/const dest=.*/)}const T={other:{c:'#fff',n:''}};
${line(/const ROT=.*/)}${line(/const APPROX=.*/)}${line(/const ACCR=.*/)}${line(/const PRED=[\s\S]*?\}\};/)}${line(/const DAV=.*/)}
${line(/const shortPl=.*/)}${line(/const genPl=.*/)}${line(/const llp=.*/)}${line(/const lenLL=.*/)}${grab('alongLL')}${grab('splineLL')}${grab('animateMove')}${line(/const COAST=.*/)}${line(/const LOIT=.*/)}${line(/const VTOP=.*/)}${line(/const LEGMAX=.*/)}${line(/const VCO=.*/)}${line(/const APPR=.*/)}
${grab('sunAlt')}${grab('apprOf')}${grab('inArea')}${grab('areaNear')}${line(/const isTransit=.*/)}${grab('motTransit')}${grab('motOf')}${grab('motQ')}${grab('motPos')}${grab('motPos0')}${grab('motStart')}${grab('glide')}${grab('estPos')}${grab('wakePts')}
${line(/const NOSE_KM=.*/)}${grab('noseOf')}${line(/const n360=.*/)}let estOn=false,estLast=0,estRb=false,unclT=0;${grab('estKick')}${grab('estDrop')}${grab('setEst')}${grab('estLoop')}
${line(/const nearOf=.*/)}${line(/const endDur=.*/)}${line(/const ENDP=.*/)}${line(/const endLast=.*/)}${line(/const endKey=.*/)}${line(/const endMs=.*/)}${grab('endHold')}${grab('waterNear')}${grab('holdEnds')}${grab('endPt')}${grab('flyEnd')}${grab('headOf')}${grab('drawTrack')}
function feed(arr){holdEnds(arr);data=arr;for(const e of arr){const o=TR[e.id]||(TR[e.id]={id:e.id,grp:L.layerGroup(),sig:''});drawTrack(o,e,false);if(e.status==='ended')estDrop(e.id);else setEst(e)}}
globalThis.X={feed,TR,TRK,EST,estKick,noseOf,headOf};`, c);
  const X = c.X; X.clock = clock; X.doc = c.document; X.box = id => X.TR[id].mk.box(); X.at = id => { const l = X.TR[id].mk.getLatLng(); return { lat: l.lat, lon: l.lng }; };
  // крутить годинник і повертає найбільшу розбіжність між носом і справжнім зсувом значка (перші skip мс після допису ніс довертається)
  X.go = (ms, id, skip = 1000) => { let a = null, w = 0, n = 0; const t0 = clock.t; for (const end = t0 + ms; clock.t < end;) { clock.t += 60; if (!X.doc.hidden) for (const f of raf.splice(0)) f(clock.t);
    if (!id || clock.t - t0 < skip) continue; const p = X.at(id); if (!a) a = p; else if (km(a, p) > .03) { const b = X.box(id); w = Math.max(w, dif(deg(b['.ic'].style.transform), brg(a, p)), X.EST.has(id) ? dif(deg(b['.hd'].style.transform), brg(a, p)) : 0); n++; a = p; } } if (id) assert.ok(n > 3, 'значок рухається'); return w; };
  return X;
}
const ev = (X, type, pts, course, x = {}) => ({ id: 's', type, status: 'active', t: X.clock.t, exp: X.clock.t + 20 * 6e4, pts: pts.map(([lat, lon, ago], i) => ({ lat, lon, t: X.t0 + ago * 1000, label: 'Місце ' + i, acc: 'точка' })), ...(course ? { course } : {}), ...x });
const kin = (a, b) => { const B = brg(a, b), q = [b.lat + 2 / 111.2 * Math.cos(B * R), b.lon + 2 / (111.2 * Math.cos(b.lat * R)) * Math.sin(B * R)]; return { src: 'kin', approx: true, v: 165, path: [[b.lat, b.lon], q] }; };
const ll = p => ({ lat: p[0], lon: p[1] });
// №17: Старозаводське → Червоногригорівка → Марганець
const S17 = [[47.65221, 34.2734, 0], [47.60778, 34.52042, 60], [47.63318, 34.6071, 180]];

test('шахед №17: новий допис, коли значок кружляв, — ніс одразу вперед, і далі за рухом', () => {
  const X = page(); X.t0 = X.clock.t; const f = n => X.feed([ev(X, 'drone', S17.slice(0, n), n > 1 ? kin(ll(S17[n - 2]), ll(S17[n - 1])) : null)]);
  f(1); X.go(1000); f(2); assert.ok(X.go(20000, 's') < 4, 'наздоганяє'); assert.ok(X.go(100000, 's') < 4, 'курсом і по колу');
  const old = X.box('s'); f(3); assert.notStrictEqual(X.box('s'), old, 'значок перемальовано в тому самому елементі');
  assert.ok(X.go(19000, 's') < 4, 'летить на нове місце носом уперед'); assert.ok(X.go(90000, 's') < 4, 'далі знову кружляє');
});
test('FPV, КАБ і ракета — так само', () => {
  for (const ty of ['fpv', 'kab', 'missile', 'mavic', 'zala']) { const X = page(), P = [[47.55, 34.62, 0], [47.585, 34.66, 60], [47.6, 34.61, 180]]; X.t0 = X.clock.t;
    X.feed([ev(X, ty, P.slice(0, 2))]); X.go(100000); X.feed([ev(X, ty, P)]); assert.ok(X.go(60000, 's') < 6, ty); }
});
test('вкладку згорнули, а канал тим часом назвав нове місце: ніс за рухом', () => {
  const X = page(); X.t0 = X.clock.t; X.feed([ev(X, 'drone', S17.slice(0, 2), kin(ll(S17[0]), ll(S17[1])))]); X.go(90000); X.doc.hidden = true; X.go(30000); X.feed([ev(X, 'drone', S17, kin(ll(S17[1]), ll(S17[2])))]); X.go(5000); X.doc.hidden = false; X.estKick(); assert.ok(X.go(60000, 's') < 4);
});
test('ніс за справжнім зсувом, а не за розрахунковим курсом; майже стоїть — не смикається', () => {
  const X = page(), k = {}, p = { lat: 47.6, lon: 34.4 }; let t = 1e6; assert.strictEqual(X.noseOf(k, p, 200, t), 200);
  for (let i = 1; i < 20; i++) { t += 50; const b = X.noseOf(k, { lat: 47.6 + i * 2e-5, lon: 34.4 }, 200, t); if (i > 8) assert.ok(dif(b, 0) < 1, 'летить на північ: ' + b); }
  const b0 = k.h.b, q = { lat: k.h.lat, lon: k.h.lon }; for (let i = 0; i < 40; i++) { t += 50; assert.strictEqual(X.noseOf(k, { lat: q.lat + (i % 2 ? 3e-5 : -3e-5), lon: q.lon + (i % 3) * 2e-5 }, 200, t), b0); }
});
test('завершена ціль долітає до місця носом уперед і так лишається', () => {
  const X = page(); X.t0 = X.clock.t; X.feed([ev(X, 'drone', S17.slice(0, 2), kin(ll(S17[0]), ll(S17[1])))]); X.go(110000); X.feed([ev(X, 'drone', S17, null, { status: 'ended', endK: 'clear', exp: undefined })]);
  assert.ok(X.go(4000, 's', 0) < 4); X.go(40000); assert.ok(km(X.at('s'), ll(S17[2])) < .02); const was = deg(X.box('s')['.ic'].style.transform); X.feed([ev(X, 'drone', S17, null, { status: 'ended', endK: 'clear', exp: undefined })]); assert.ok(dif(deg(X.box('s')['.ic'].style.transform), was) < 1);
});
test('після нового допису риски давності й час біля підпису далі оновлюються', () => {
  const X = page(); X.t0 = X.clock.t; X.feed([ev(X, 'fpv', [[47.55, 34.62, 0]])]); X.go(2000); X.feed([ev(X, 'fpv', [[47.55, 34.62, 0], [47.585, 34.66, 1]])]);
  X.go(4 * 60000); assert.strictEqual(X.box('s')['.dv'].className, 'dv d2'); assert.match(X.box('s')['.agep,.lage'].textContent, /4:0\d тому/); X.go(5 * 60000); assert.strictEqual(X.box('s')['.dv'].className, 'dv d1');
});
