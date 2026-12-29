'use strict';
// Кілька FPV разом із однаковими першими рядками (хвиля біля Марганця 25.12, 23:07–23:24): у кожної свій номер і свій значок від початку до кінця.
// Дописи й час, коли канал їх прибрав, — справжні. До виправлення дві активні цілі мали один номер (65 і 66), і номер переходив з однієї на іншу.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { load } = require('./harness');
const { link, goesOn } = require('../nytky'), { read, threads } = require('../perevirka');
const fx = f => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'));
const GZ = fx('gz-margantsi.json'), W = fx('khvylia-25-12.json'), html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const rows = p => { const r = read(p.text); return { id: +p.post.split('/')[1], t: p.t, type: r.type, core: new Set(r.core), n: r.rows.filter(q => q.kind !== 'end').length, ended: r.ended, del: p.gone, stands: !p.gone }; };
const MAIN = W.filter(p => p.post.startsWith('ShoKudaNik/')), L = MAIN.map(rows).filter(x => x.type && x.core.size), END = W[W.length - 1].t + 6e5;
const post = (id, t, r, o = {}) => ({ id, t: t * 60000, type: 'fpv', core: new Set(r), n: r.length, ended: false, del: o.del ? o.del * 60000 : 0, stands: !o.del, ...(o.ended ? { ended: true } : {}) });

test('хвиля 25.12: кожен новий допис продовжує саме ту ціль, рядки якої повторює', () => {
  const m = link(L, END), chain = id => { const o = [id]; while (m.has(id)) o.unshift(id = m.get(id)); return o.join('>'); };
  assert.match(chain(221340), /221326>221333>221336>221340$/); assert.match(chain(221341), /221327>221334>221337>221338>221341$/);
  assert.match(chain(221339), /221329>221335>221339$/);
  const used = [...m.values()]; assert.strictEqual(new Set(used).size, used.length, 'один старий допис продовжується один раз');
});

test('хвиля 25.12 допис за дописом: дві активні цілі ніколи не мають одного номера, номер і ключ цілі не змінюються, жодна не губиться', () => {
  const clock = { t: 0 }; class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
  const T = load(undefined, { Date: FD, exports: ['compile', 'ingest', 'refreshEvents', 'posts', 'HIST', 'histTouch'] }); T.compile({ admins: [], ...GZ });
  const cur = T.compile.constructor('return evCache'), pv = link(L, END), root = id => { while (pv.has(id)) id = pv.get(id); return id; }, own = new Map(L.map(x => ['ShoKudaNik/' + x.id, root(x.id)]));
  // дзеркала прибирають старий допис за кілька секунд після основного каналу
  const Q = W.map(p => { if (p.post.startsWith('ShoKudaNik/') || p.gone) return p; const c = MAIN.find(x => x.text === p.text && Math.abs(x.t - p.t) < 18e4); if (c) return { ...p, gone: c.gone ? c.gone + 4000 : 0 };
    const n = W.find(x => x.post.split('/')[0] === p.post.split('/')[0] && x.t > p.t && p.text.split('\n').slice(1).every(s => x.text.includes(s.replace(/^\W+/u, '')))); return n ? { ...p, gone: n.t + 30000 } : p; });
  const last = new Map(), vis = new Map(); let i = 0, steps = 0, most = 0;
  for (let t = Q[0].t; t <= W[W.length - 1].t + 60000; t += 3000) {
    clock.t = t;
    while (i < Q.length && Q[i].t + 3000 <= t) { const p = Q[i++], [c, id] = p.post.split('/'); T.ingest(c, +id, p.t, p.text, 'api'); vis.set(p.post, p); }
    for (const [k, p] of vis) if (p.gone && p.gone <= t) { T.posts.delete(k); if (T.HIST[k]) { T.HIST[k].gone = T.HIST[k].del = p.gone; T.histTouch(); } vis.delete(k); }
    T.refreshEvents(); steps++;
    const j = JSON.parse(cur()), ev = (Array.isArray(j) ? j : j.e || []).filter(e => e.status !== 'ended' && e.type === 'fpv'), at = new Date(t + 72e5).toISOString().slice(11, 19), seen = new Set();
    assert.strictEqual(new Set(ev.map(e => e.num)).size, ev.length, at + ': спільний номер ' + ev.map(e => e.num + ' ' + e.id)); assert.strictEqual(new Set(ev.map(e => e.k)).size, ev.length, at + ': спільний ключ');
    for (const e of ev) { assert.ok(e.num != null && e.k, at + ': без номера ' + e.id);
      const ps = (e.links || []).map(l => l.replace('https://t.me/', '')).filter(x => own.has(x)).map(x => own.get(x)); ps.forEach(r => seen.add(r)); const r = ps[0]; if (r == null) continue;
      const l = last.get(r); if (l) { assert.strictEqual(e.num, l.num, at + ': номер цілі змінився'); assert.strictEqual(e.k, l.k, at + ': ключ цілі змінився'); } last.set(r, { num: e.num, k: e.k }); }
    // кожна FPV, чий найновіший допис стоїть і не завершений, — на карті
    for (const k of vis.keys()) { if (!own.has(k)) continue; const x = L.find(q => 'ShoKudaNik/' + q.id === k); if (x.type !== 'fpv' || x.ended || t - x.t < 6000 || t - x.t > 12 * 60000 || [...vis.keys()].some(q => pv.get(+q.split('/')[1]) === x.id)) continue; assert.ok(seen.has(root(x.id)), at + ': зникла ціль ' + k); }
    most = Math.max(most, ev.length); }
  assert.ok(steps > 300 && most >= 4 && last.size >= 5, [steps, most, last.size].join());
});

test('перевіряльник бачить ті самі окремі цілі, що й карта', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'perevirka.js'), 'utf8'); assert.ok(typeof threads === 'function' && /NYT\.link\(/.test(src) && !/function goesOn/.test(src), 'правило ниток одне на всіх');
});

test('однакові дописи — дві FPV; продовженням повтор стає, лише якщо канал одразу прибрав перший', () => {
  const r = ['22:12 марганецька мтг'];
  assert.strictEqual(link([post(1, 1332, r), post(2, 1332.5, r)], 1340 * 60000).size, 0);
  assert.strictEqual(link([post(1, 1332, r, { del: 1333 }), post(2, 1332.5, r)], 1340 * 60000).get(2), 1);
  assert.strictEqual(link([post(1, 1332, r, { del: 1338 }), post(2, 1332.5, r)], 1340 * 60000).size, 0, 'прибраний значно пізніше — окрема ціль');
});

test('той, що й далі стоїть, — інша ціль; завершену ціль наступна FPV тими самими місцями не продовжує', () => {
  const a = ['22:12 марганецька мтг'], b = ['22:17 іллінка', '22:12 марганецька мтг'];
  assert.strictEqual(link([post(1, 1332, a), post(2, 1337, b)], 1337.5 * 60000).get(2), 1, 'щойно з’явився новий — старий ще не встигли прибрати');
  assert.strictEqual(link([post(1, 1332, a), post(2, 1337, b)], 1345 * 60000).size, 0, 'старий стоїть далі — дві цілі');
  assert.strictEqual(link([post(1, 1332, a, { ended: true, del: 1337 }), post(2, 1337, b)], 1345 * 60000).size, 0);
});

test('канал виправив хвилину чи місце одного рядка — ціль та сама; інший початок — інша', () => {
  assert.ok(goesOn(new Set(['22:17 іллінка', '22:12 марганецька мтг']), new Set(['22:20 городище', '22:18 іллінка', '22:12 марганецька мтг'])));
  assert.ok(!goesOn(new Set(['22:17 іллінка', '22:11 марганецька мтг']), new Set(['22:20 городище', '22:17 іллінка', '22:12 марганецька мтг'])));
  assert.ok(!goesOn(new Set(['22:12 марганецька мтг']), new Set(['22:17 іллінка', '22:13 марганецька мтг'])));
});

// ---- сторінка ----
const grab = name => { const i = html.indexOf('function ' + name + '('); assert.ok(i >= 0, name); let d = 0; for (let k = html.indexOf('{', html.indexOf(')', i)); k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && !--d) return html.slice(i, k + 1); } };
const line = re => { const m = html.match(re); assert.ok(m, String(re)); return m[0]; };
const R = Math.PI / 180, km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);
const bearing = (a, b) => (Math.atan2((b.lon - a.lon) * Math.cos(a.lat * R), b.lat - a.lat) / R + 360) % 360, dest = (p, g, d) => { const la = p.lat + d / 111.195 * Math.cos(g * R); return { lat: la, lon: p.lon + d / (111.195 * Math.cos(p.lat * R)) * Math.sin(g * R) }; };

test('сторінка: ціль упізнається за сталим ключем, а посилання зі сповіщення на допис і далі відкриває її', () => {
  const f = new Function('data', grab('stayId') + line(/const byAny=.*/) + ';stayId(data);return byAny;');
  const data = [{ id: 'ShoKudaNik/221340#0', k: 'c:221326#0' }, { id: 'ShoKudaNik/221341#0', k: 'c:221327#0' }, { id: 'x/1#0' }], by = f(data);
  assert.deepStrictEqual(data.map(e => e.id), ['c:221326#0', 'c:221327#0', 'x/1#0']); assert.strictEqual(by('ShoKudaNik/221341#0'), data[1]); assert.strictEqual(by('c:221326#0'), data[0]);
});

test('сторінка: «Нова загроза» — раз на ціль, рух поруч — щоразу, і ближнє сповіщення важливіше за далеку нову ціль', () => {
  const out = [], f = new Function('out', 'km', 'me', `let seen=new Map(),data=[];const P={on:{},places:[],sound:true},askHide=()=>{},closeFb=()=>{},nearOf=p=>p&&p.c?p.c:p,toast=(e,t)=>out.push(t+' '+e.id),beep=n=>out.push(n),MUTH=new Set(),pushHKeys=()=>[],inPushH=()=>true,dangerOf=()=>null;${grab('alerts')};return alerts;`)(out, km, { lat: 47.57, lon: 34.4 });
  const e = (id, ...pts) => ({ id, type: 'fpv', status: 'active', pts: pts.map(([t, label, lat, lon]) => ({ t, label, lat, lon })) }), far = [1, 'Іллінка', 47.7, 34.7], far2 = [2, 'Городище', 47.72, 34.72], near = [3, 'Стара частина', 47.571, 34.401], take = () => out.splice(0);
  f([e('a', far)]); assert.deepStrictEqual(take(), ['Нова загроза a', 1]);
  f([e('a', far, far2)]); assert.deepStrictEqual(take(), []);
  f([e('b', far), e('a', far2, near)]); assert.deepStrictEqual(take(), ['Рух a', 3]);   // точок стільки ж, але місце нове
  f([e('b', far), e('a', far2, near)]); assert.deepStrictEqual(take(), []);
});

test('сторінка: значок не перескакує — різницю долітає рівно, а після згорнутої вкладки швидко наздоганяє', () => {
  const glide = new Function('km', `const VTOP={fpv:120},CATCH={fpv:20e3,other:45e3},EST_MS=180000,PAGE0=-1e9,reduce=false;${grab('glide')};return glide;`)(km), g = { ty: 'fpv', v: 55 }, A = { lat: 47.55, lon: 34.6 }, B = { lat: 47.555, lon: 34.6 };
  const k = {}; const at = (p, t) => { const s = glide(k, p, g, t); k.D = s; k.at = t; return s; };
  let q = at(A, 1000), worst = 0, t = 1000; for (let i = 0; i < 2000; i++) { t += 50; const s = at(B, t), v = km(q, s) / 50 * 3.6e6; worst = Math.max(worst, v); q = s; }
  assert.ok(worst < 200, 'швидкість ' + worst.toFixed(0)); assert.ok(km(q, B) < 1e-6); let w = t + 60000; const s0 = at(A, w); assert.ok(km(s0, B) < 1e-6, 'повернулись до вкладки: з того місця, де був'); for (; w < t + 62700;) at(A, w += 50); assert.ok(km(k.D, A) < 1e-6, 'і за 2,5 с — на справжньому'); assert.ok(km(at(B, w + 200000), B) < 1e-6, 'згорнуто понад 3 хв — одразу на місці');
});

const page = (fr = null) => { const TRK = new Map(), AREAS = { 'Марганецька МТГ': [[[47.60, 34.55], [47.60, 34.75], [47.75, 34.75], [47.75, 34.55], [47.60, 34.55]]] };
  const alongLL = (ll, f) => { const a = { lat: ll[0][0], lon: ll[0][1] }, b = { lat: ll[1][0], lon: ll[1][1] }; return { lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f, b: bearing(a, b), i: 0 }; }, llp = p => ({ lat: p[0], lon: p[1] }), lenLL = ll => km(llp(ll[0]), llp(ll[1]));
  const f = new Function('km', 'bearing', 'dest', 'R', 'TRK', 'AREAS', 'alongLL', 'llp', 'lenLL', 'clock', 'FRONT_', `const Date={now:()=>clock.t},APPLN=1,REPLAY=false,P={est:1},EST_MS=600000,reduce=false,isTransit=()=>false,predict=()=>null,speedOf=()=>0,frontNear=p=>FRONT_?{...FRONT_,d:km(p,FRONT_)}:null,apprOf=()=>2.2,angd=(a,b)=>Math.abs((a-b+540)%360-180);
${line(/const PRED=[\s\S]*?\}\};/)}${line(/const COAST=.*/)}\n${line(/const LOIT=.*/)}\n${line(/const VTOP=.*/)}\n${line(/const LEGMAX=[\s\S]*?\};/)}${line(/const VCO=\{.*?\};/)}${line(/const shortPl=.*/)}\n${line(/const genPl=.*/)}\n${grab('nice')}${grab('inArea')}${grab('areaNear')}${grab('motOf')}${grab('motQ')}${grab('motPos0')};return{motOf,motPos0,nice};`);
  const clock = { t: Date.UTC(2026, 11, 25, 21, 12, 30) }; return { TRK, clock, ...f(km, bearing, dest, R, TRK, AREAS, alongLL, llp, lenLL, clock, fr) }; };

test('сторінка: перший рядок лише з громадою — від ЛБЗ до нашого берега, курс мережі над водою цьому не заважає', () => {
  const S = page(), shore = { lat: 47.5782, lon: 34.6574 }, t0 = S.clock.t - 10000, P0 = { lat: 47.54584, lon: 34.64917 };
  const e = { id: 'a', type: 'fpv', status: 'active', course: { src: 'nn', v: 55, path: [[P0.lat, P0.lon], [47.5495, 34.6502]] }, pts: [{ ...P0, t: t0, acc: 'водосховище', label: S.nice('Марганецька МТГ — від ЛБЗ'), area: 'Марганецька МТГ', shore }] };
  assert.strictEqual(e.pts[0].label, 'від ЛБЗ · Марганецька МТГ');
  const g = S.motOf(e); assert.strictEqual(g.src, 'hrom'); assert.strictEqual(g.hn, 'Марганецької МТГ'); assert.ok(Math.abs(g.path[1][0] - shore.lat) < 1e-9);
  const q = S.motPos0(S.motOf(e), S.clock.t + 6 * 60000).p; assert.ok(km(q, shore) < .6, 'кружляє біля берега: ' + km(q, shore).toFixed(2) + ' км');
});

test('сторінка: нове місце в дорозі — летить від того місця, де значок, рівно, не стоїть і наздоганяє за 20 с (27.12: «FPV занадто далеко відлітають»)', () => {
  const S = page(), t0 = S.clock.t, from = { lat: 47.555, lon: 34.652 }, to = { lat: 47.587, lon: 34.6596 };
  S.TRK.set('a', { t0: t0 - 3e5, D: from, at: t0 - 50, S: null, ts: t0 - 3e5 });
  const e = { id: 'a', type: 'fpv', status: 'active', pts: [{ lat: 47.546, lon: 34.649, t: t0 - 3e5, acc: 'водосховище', label: 'від ЛБЗ · Марганецька МТГ' }, { ...to, t: t0 - 40000, acc: 'село', label: 'Іллінка' }] };
  let q = from, worst = 0, still = 0; for (let t = t0; t < t0 + 3e5; t += 200) { S.clock.t = t; const p = S.motPos0(S.motOf(e), t).p, d = km(q, p); if (t > t0) { worst = Math.max(worst, d / 200 * 3.6e6); if (d < 1e-6) still++; } q = p; }
  assert.ok(worst < km(from, to) / 20 * 3600 * 1.05, 'рівно, без стрибка: ' + worst.toFixed(0)); assert.strictEqual(still, 0); assert.ok(km(q, to) < .6);
  S.TRK.set('a', { t0: t0 - 3e5, D: from, at: t0 - 50, S: null, ts: t0 - 3e5 }); S.clock.t = t0; const g = S.motOf(e);
  assert.ok(km(S.motPos0(g, t0 + 21000).p, to) < .3, 'за 20 с уже на місці з каналу');
});
test('сторінка: значок не відстає на кілометри — 8 км до нового місця (27.12, ціль №12, Червоногригорівка → Новопавлівський кар\'єр) за 20 с', () => {
  const S = page(), t0 = S.clock.t, from = { lat: 47.6188, lon: 34.53 }, to = { lat: 47.654693, lon: 34.441107 };
  S.TRK.set('b', { t0: t0 - 3e5, D: from, at: t0 - 50, S: null, ts: t0 - 3e5 });
  const e = { id: 'b', type: 'fpv', status: 'active', pts: [{ lat: 47.6188, lon: 34.5376, t: t0 - 4 * 60000, acc: 'село', label: 'Червоногригорівка' }, { ...to, t: t0 - 20000, acc: 'точка', label: "Новопавлівський кар'єр" }] };
  const g = S.motOf(e); assert.ok(g.legMs <= 20000, 'наздоганяє ' + g.legMs + ' мс');
  assert.ok(km(S.motPos0(g, t0 + 60000).p, to) < .6, 'за хвилину вже біля кар\'єру');
});

test('сторінка: нова FPV, для якої канал одразу назвав місце, рівно летить туди від ЛБЗ, а не з’являється на місці', () => {
  const F = { lat: 47.50, lon: 34.86 }, S = page(F), t0 = S.clock.t, to = { lat: 47.5487, lon: 34.8892 }, e = { id: 'n', type: 'fpv', status: 'active', pts: [{ ...to, t: t0 - 30000, acc: 'село', label: 'Вищетарасівка' }] };
  let q = null, worst = 0; for (let t = t0; t < t0 + 2e5; t += 200) { S.clock.t = t; const p = S.motPos0(S.motOf(e), t).p; if (!q) assert.ok(km(p, F) < .05, 'старт від ЛБЗ'); else worst = Math.max(worst, km(q, p) / 200 * 3.6e6); q = p; }
  assert.ok(worst < 220, 'найбільша швидкість ' + worst.toFixed(0)); assert.ok(km(q, to) < .6);
});

test('загроза, про яку написало лише дзеркало, — окрема: завершення іншої цілі її не гасить (25.12, 17:08 Вищетарасівка)', () => {
  const clock = { t: 0 }; class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
  const T = load(undefined, { Date: FD, exports: ['compile', 'ingest', 'refreshEvents', 'posts', 'HIST', 'histTouch', 'threatChains'] }); T.compile({ admins: [], ...GZ }); const cur = T.compile.constructor('return evCache');
  const K = (h, m, s) => Date.UTC(2026, 11, 25, h - 2, m, s), add = (ch, id, t, text) => { clock.t = t + 3000; T.ingest(ch, id, t, text, 'api'); T.refreshEvents(); }, del = (ch, id, t) => { clock.t = t; const k = ch + '/' + id; T.posts.delete(k); T.HIST[k].gone = T.HIST[k].del = t; T.histTouch(); T.refreshEvents(); };
  const list = () => { T.refreshEvents(); const j = JSON.parse(cur()); return (Array.isArray(j) ? j : j.e || []).filter(e => e.type === 'fpv'); }, A = '\n◻️ 17:06 Насосна\n◻️ 17:05 с. Мусіївка\n◻️ 16:59 Червоногр. СТГ', V = '🔴 Загроза FPV\n🔺 17:08 с. Вищетарасівка\n◻️ 17:08 Мирівська СТГ';
  for (const ch of ['ShoKudaNik', 'warningNK']) add(ch, ch === 'ShoKudaNik' ? 221238 : 203668, K(17, 7, 9), '🔴 Загроза FPV\n🔺 17:07 траса на Марганець' + A);
  add('warningNK', 203669, K(17, 8, 11), V); add('ShoKudaNik', 221239, K(17, 9, 58), '🟢 Загроза FPV\n◻️ 17:09 Впав на відкритій території\n◻️ 17:07 траса на Марганець' + A); add('warningNK', 203670, K(17, 9, 59), '🟢 Загроза FPV\n◻️ 17:09 Впав на відкритій території\n◻️ 17:07 траса на Марганець' + A);
  del('ShoKudaNik', 221238, K(17, 10, 16)); del('warningNK', 203668, K(17, 10, 20));
  for (const m of [11, 14, 18]) { clock.t = K(17, m, 0); const v = list().filter(e => (e.links || []).some(l => /203669$/.test(l))); assert.strictEqual(v.length, 1); assert.strictEqual(v[0].status, 'active', '17:' + m); }
  add('ShoKudaNik', 221241, K(17, 21, 44), '🟢 Загроза FPV\n◻️ 17:21 Сигнал зник\n◻️ 17:08 с. Вищетарасівка\n◻️ 17:08 Мирівська СТГ'); clock.t = K(17, 23, 0); assert.ok(list().every(e => e.status === 'ended'), 'основний канал завершив — завершена й на карті');
});

test('сторінка: шахед, як і FPV (27.12, власник): нове місце наздоганяє за 20 с, а далі не відлітає за кілька кілометрів від місця з каналу', () => {
  const S = page(), t0 = S.clock.t, from = { lat: 47.60, lon: 34.30 }, to = { lat: 47.62, lon: 34.43 };
  S.TRK.set('s', { t0: t0 - 3e5, D: from, at: t0 - 50, S: null, ts: t0 - 3e5 });
  const e = { id: 's', type: 'drone', status: 'active', exp: t0 + 3600e3, pts: [{ lat: 47.60, lon: 34.30, t: t0 - 3 * 60000, acc: 'село', label: 'a' }, { ...to, t: t0 - 20000, acc: 'село', label: 'b' }] };
  const g = S.motOf(e); assert.ok(g.legMs <= 20000, 'наздоганяє ' + g.legMs + ' мс');
  let far = 0; for (let t = t0 + 21000; t < t0 + 10 * 60000; t += 5000) far = Math.max(far, km(S.motPos0(g, t).p, to));
  assert.ok(far < 4, 'найдалі від місця з каналу ' + far.toFixed(1) + ' км');
});

test('сповіщення, «поруч», рівень, час підльоту й потік для Android рахуються лише від місць з каналу — не від здогаду мережі й не від значка в дорозі (27.12)', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8'), srv = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  const body = (src, n) => { const i = src.indexOf('function ' + n + '('); assert.ok(i >= 0, n); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && !--d) return src.slice(i, k + 1); } };
  const bad = /motPos|shownPos|EST\.get|TRK\.get|\.course|toPl|\.next\b/;
  for (const n of ['alerts', 'etaOf', 'dangerOf', 'stateOf']) { const b = body(html, n); if (b) assert.ok(!bad.test(b), n + ' не має брати здогад мережі чи місце значка'); }
  assert.ok(!bad.test(body(srv, 'pushCheck')), 'push-сповіщення сервера — лише від місць з каналу');
  const pt = fs.readFileSync(path.join(__dirname, '..', 'potik.js'), 'utf8'), i = pt.indexOf('const appOne'); assert.ok(i >= 0);
  assert.ok(!/course|toPl|path/.test(pt.slice(i, pt.indexOf('};', i))), 'потік для Android — лише точки з каналу');
});
