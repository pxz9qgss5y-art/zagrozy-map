'use strict';
// Нововоронцовка й Осокорівка (власник карти, 30.12): дрон там не розлітається за вгаданим курсом, а кружляє за 200–300 м від точки з каналу. «Це чисто там»:
// в інших селах усе як було. Шахеди летять наскрізь, тож їх правило не зачіпає.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const { load } = require('./harness'), MIN = 60000, clock = { t: Date.UTC(2026, 11, 30, 8, 0) };
class D extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const T = load(undefined, { Date: D, exports: ['koloOf', 'MIS', 'TG', 'posts', 'ingest', 'refreshEvents', 'HANDLE', 'events'] });
const row = s => T.MIS.list.find(r => r.short === s), pt = (r, m = 0) => ({ lat: r.lat, lon: r.lon, t: clock.t - m * MIN, label: r.label, acc: r.acc });
const km = (a, b) => 111.2 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180));
const NV = row('сел. Нововоронцовка'), OS = row('с. Осокорівка'), MR = row("с. Мар'янське"), VZ = T.MIS.list.find(r => r.short === 'Вокзал' && km(r, NV) < 3), MZ = T.MIS.list.find(r => r.short === 'Мазурівка');

test('коло — лише для дронів, чиє останнє місце в Нововоронцовці чи Осокорівці', () => {
  const k = (ty, ...rs) => T.koloOf({ type: ty, status: 'active', pts: rs.map((r, i) => pt(r, rs.length - i)) });
  for (const r of [NV, OS, VZ, MZ]) for (const ty of ['fpv', 'molniya', 'mavic', 'uav']) assert.ok(k(ty, r), ty + ' ' + r.label);
  assert.ok(!k('fpv', MR), "Мар'янське — ні"); assert.ok(!k('fpv', row('с. Капулівка'))); for (const ty of ['drone', 'missile', 'kab', 'arty', 'orlan']) assert.ok(!k(ty, NV), ty);
  assert.ok(!k('fpv', NV, MR), 'полетів далі, у Мар\'янське'); assert.ok(k('fpv', MR, NV)); assert.ok(!T.koloOf({ type: 'fpv', status: 'ended', pts: [pt(NV)] }));
});

test('сервер: курсу мережі в такої цілі немає, а напрямок, який назвав канал, лишається', async t => {
  const get = async () => { let b = ''; await new Promise(ok => { const res = { headersSent: false, writeHead: () => res, setHeader() { }, write(x) { b += x; return true; }, end(x) { b += x || ''; ok(); } }; T.HANDLE({ url: '/api/events', method: 'GET', headers: {}, on() { }, socket: {} }, res); }); return JSON.parse(b); };
  const was = T.CRS.courseOf; T.CRS.courseOf = (m, ty, pts) => { const p = pts[pts.length - 1]; return { src: 'nn', conf: .85, brg: 90, v: 55, path: [[p.lat, p.lon], [p.lat, p.lon + .04]], next: [{ lb: 'далеко', lat: p.lat, lon: p.lon + .04, p: .5, raw: .5, d: 3 }] }; }; t.after(() => { T.CRS.courseOf = was; });   // мережа завжди щось вгадує
  T.TG.at = clock.t; const put = (id, text) => T.ingest('ShoKudaNik', id, clock.t, text), hm = m => new Date(clock.t - m * MIN).toLocaleTimeString('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' });
  put(501, `🔴 Загроза FPV\n🔺 ${hm(0)} Вокзал, Нововоронцовка\n◻️ ${hm(1)} Мазурівка, Нововоронцовка`); put(502, `🔴 Загроза FPV\n🔺 ${hm(0)} с. Капулівка\n◻️ ${hm(2)} с. Покровське`); T.refreshEvents();
  const E = await get(), of = s => E.find(e => e.pts.some(p => p.label.includes(s))), a = of('Нововоронцовка'), b = of('Капулівка');
  assert.ok(a && b, JSON.stringify(E.map(e => e.pts.map(p => p.label)))); assert.strictEqual(a.kolo, 1); assert.ok(!a.course, JSON.stringify(a.course)); assert.ok(!a.next); assert.ok(!('kolo' in b)); assert.strictEqual(b.course && b.course.src, 'nn', 'поруч, у Капулівці, курс мережі є, як і був');
  put(501, `🔴 Загроза FPV\n🔺 ${hm(0)} Транзит в напрямку Дніпропетровщини\n◻️ ${hm(0)} Вокзал, Нововоронцовка\n◻️ ${hm(1)} Мазурівка, Нововоронцовка`); T.refreshEvents();
  const c = (await get()).find(e => e.pts.some(p => p.label.includes('Вокзал'))); assert.strictEqual(c.kolo, 1); assert.strictEqual(c.course && c.course.src, 'toward', JSON.stringify(c.toward)); assert.ok(!c.course.next, 'і без здогадів мережі');
});

// рух значка — той самий код, що на сторінці
const H = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8'), cut = (a, b) => { const i = H.indexOf(a), j = H.indexOf(b, i); assert.ok(i > 0 && j > i, a); return H.slice(i, j); };
const page = (o = {}) => { const ctx = vm.createContext({ console, Date: D, REPLAY: false, P: { est: true }, FRONTD: { lines: [[[47.40, 34.05], [47.52, 34.10]]] }, reduce: false, shortPl: s => s, predict: () => ({ v: 55, brg: 90, half: 90, dist: 9, cands: [{ n: 'далеко', lat: 47.55, lon: 34.1, p: 80 }], toMe: null }), speedOf: () => null, AREAS: {}, ...o });
  vm.runInContext(cut('const PRED={', '}};') + '}};\n' + cut('const R=Math.PI/180,km=', 'const fmtKm') + cut('const llp=', 'function animateMove') + cut('const EST=new Map()', 'function motStart(e)') + '\nAPPLN=1;', ctx); return ctx; };

test('сторінка: дрон з\'являється біля точки, кружляє не далі 300 м від неї й ніколи не стоїть', () => {
  for (const ty of ['fpv', 'molniya', 'mavic', 'uav']) for (const pts of [[pt(NV)], [pt(MZ, 2), pt(VZ)]]) {
    const S = page(), e = { id: ty + pts.length, type: ty, status: 'active', kolo: 1, pts, exp: clock.t + 40 * MIN }, P = pts[pts.length - 1], t0 = clock.t, g = S.motOf(e); assert.ok(g, ty); assert.ok(!g.path && !g.moving, 'без курсу');
    let far = 0, still = 0, q = null; const near = pts.length > 1 ? 60 : 0;   // друге місце: спершу долітає від попереднього
    for (let s = 0; s <= 20 * 60; s += 1) { const p = S.motPos(g, t0 + s * 1000).p; if (s >= near) far = Math.max(far, km(p, P)); if (q && km(p, q) < .002) still++; q = p; }
    assert.ok(far <= .3, ty + ': найдалі ' + far.toFixed(2) + ' км'); assert.ok(far >= .2, ty + ': коло ' + far.toFixed(2) + ' км'); assert.strictEqual(still, 0, ty + ' стоїть');
  }
});
test('сторінка: без kolo рух не змінився — підліт здалеку й курс мережі, як були', () => {
  const S = page(), at = pt(row('с. Капулівка')), c = { src: 'nn', path: [[at.lat, at.lon], [at.lat + .02, at.lon]], v: 55, conf: .8 }, g = S.motOf({ id: 'x', type: 'fpv', status: 'active', pts: [at], course: c, exp: clock.t + 20 * MIN });
  assert.ok(g.path); assert.ok(km(S.motPos(g, clock.t + 5 * MIN).p, at) > 1.5); assert.strictEqual(g.loit, .25);
  const k = S.motOf({ id: 'y', type: 'fpv', status: 'active', kolo: 1, pts: [pt(NV)], course: { src: 'toward', path: [[NV.lat, NV.lon], [OS.lat, OS.lon]] }, exp: clock.t + 20 * MIN }); assert.ok(k.path, 'канал сам назвав напрямок — летить туди'); assert.strictEqual(k.src, 'toward');
});
test('обидві сторінки не малюють для такої цілі вгаданих місць, а «до вас» лишають', () => {
  for (const f of ['index.html', 'old.html']) { const s = fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
    assert.match(s, /if\(e\.kolo\)cands\.length=0;/, f); assert.match(s, /for\(const e of act\)\{if\(e\.kolo\)continue;const pr=predict\(e\)/, f); assert.match(s, /if\(e\.kolo\)pbox=/, f); assert.match(s, /Може летіти до вас/, f); }
});
