'use strict';
// Нейромережа ймовірного курсу (course.js): вчиться на перельотах, чесно мовчить, коли даних замало.
// Справжніх журналів у репозиторії немає, тож перевіряємо на штучних маршрутах із відомою закономірністю.
const test = require('node:test'), assert = require('node:assert');
const C = require('../course');
const box = { W: 33.55, N: 47.95, E: 35.0, S: 47.28 };

function rnd(seed) { let a = seed >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; }
// шахеди заходять з півдня, летять на північ, на широті ~47,6 повертають: західні — на схід, східні — на захід
function shahed(r, i, t0 = Date.UTC(2026, 11, 1)) {
  const pts = []; let p = { lat: 47.33 + r() * 0.05, lon: 34.0 + r() * 0.7 }, t = t0 + i * 3 * 3600e3;
  const turn = 47.55 + r() * 0.08, east = p.lon < 34.35;
  for (let k = 0; k < 9; k++) { pts.push({ ...p, t, label: 's' + i + '_' + k, acc: 'село' });
    const b = p.lat < turn ? (r() - 0.5) * 30 : (east ? 75 : 285) + (r() - 0.5) * 30, d = 4 + r() * 4; p = C.dest(p, b, d); t += d / 165 * 3600e3; }
  return { id: 's' + i, type: 'drone', pts, status: 'ended' };
}
function fpv(r, i, wild) {   // wild — FPV без жодної закономірності (кожен крок у випадковий бік)
  const pts = []; let p = { lat: 47.5 + r() * 0.1, lon: 34.2 + r() * 0.4 }, t = Date.UTC(2026, 11, 1) + i * 3 * 3600e3 + 600e3;
  for (let k = 0; k < 5; k++) { pts.push({ ...p, t, label: 'f' + i + '_' + k, acc: 'вулиця' }); const d = 0.6 + r() * 1.2; p = C.dest(p, wild ? r() * 360 : 330 + (r() - 0.5) * 40, d); t += d / 55 * 3600e3; }
  return { id: 'f' + i, type: 'fpv', pts, status: 'ended' };
}
const world = (n, seed = 5, wild) => { const r = rnd(seed), ev = []; for (let i = 0; i < n; i++) ev.push(shahed(r, i), fpv(r, i, wild)); return ev; };

test('приклади: той самий переліт двічі (інший id, дзеркало) — один приклад', () => {
  const ev = world(3), a = C.samplesFrom(ev), b = C.samplesFrom(ev.concat(ev.map(e => ({ ...e, id: e.id + '-дзеркало' }))));
  assert.strictEqual(Object.keys(a).length, Object.keys(b).length);
  assert.ok(Object.keys(a).length > 20);
});

test('приклади: неможливі стрибки, громади й обстріли не вчать', () => {
  const t = Date.UTC(2026, 11, 1);
  const s = C.samplesFrom([
    { id: 'a', type: 'drone', pts: [{ lat: 47.4, lon: 34.3, t, label: 'x', acc: 'село' }, { lat: 47.9, lon: 34.9, t: t + 60000, label: 'y', acc: 'село' }] },   // 60 км за хвилину
    { id: 'b', type: 'drone', pts: [{ lat: 47.4, lon: 34.3, t, label: 'x', acc: 'громада' }, { lat: 47.43, lon: 34.3, t: t + 60000, label: 'y', acc: 'село' }] },
    { id: 'c', type: 'arty', pts: [{ lat: 47.4, lon: 34.3, t, label: 'x', acc: 'село' }, { lat: 47.43, lon: 34.3, t: t + 60000, label: 'y', acc: 'село' }] }]);
  assert.strictEqual(Object.keys(s).length, 0);
});

test('замало даних — мережа не навчається і курсу не дає', () => {
  const m = C.trainModel(C.samplesFrom(world(2)), box);
  assert.strictEqual(m.net, null); assert.strictEqual(m.trusted, false); assert.match(m.stat.why, /замало/);
  assert.strictEqual(C.courseOf(m, 'drone', shahed(rnd(1), 1).pts.slice(0, 3)), null);
  assert.strictEqual(C.courseOf(null, 'drone', shahed(rnd(1), 1).pts.slice(0, 3)), null);
});

test('мережа вчить маршрути: на відкладених перельотах точніша за «далі тим самим курсом»', () => {
  const m = C.trainModel(C.samplesFrom(world(60)), box);
  assert.ok(m.trusted, JSON.stringify(m.stat));
  assert.ok(m.stat.errNN < m.stat.errKin, JSON.stringify(m.stat));
  // шахед щойно з'явився на півдні (одна точка) — мережа знає, що звідси летять на північ
  const r = rnd(77), e = shahed(r, 500);
  const c1 = C.courseOf(m, 'drone', e.pts.slice(0, 1));
  assert.ok(c1 && C.angD(c1.brg, 0) < 30, 'курс на північ: ' + JSON.stringify(c1));
  // після повороту — продовжує поворот, а не північ
  const east = e.pts[0].lon < 34.35, k = e.pts.findIndex((p, i) => i > 1 && C.angD(C.brg(e.pts[i - 1], p), east ? 75 : 285) < 25);
  if (k > 0) { const c2 = C.courseOf(m, 'drone', e.pts.slice(0, k + 1)); assert.ok(c2 && C.angD(c2.brg, east ? 75 : 285) < 35, 'курс після повороту: ' + JSON.stringify(c2)); }
  // FPV — на північний захід
  const f = C.courseOf(m, 'fpv', fpv(r, 500).pts.slice(0, 2));
  assert.ok(f && C.angD(f.brg, 330) < 30, JSON.stringify(f));
});

test('курс обмежений відстанню і не будується там, де мережа не вчилась', () => {
  const m = C.trainModel(C.samplesFrom(world(60)), box), e = shahed(rnd(9), 600);
  const c = C.courseOf(m, 'drone', e.pts.slice(0, 2));
  let len = 0; for (let i = 1; i < c.path.length; i++) len += C.km({ lat: c.path[i - 1][0], lon: c.path[i - 1][1] }, { lat: c.path[i][0], lon: c.path[i][1] });
  assert.ok(len <= 10.01, 'шахед — не далі 10 км від точки з каналу: ' + len);
  assert.deepStrictEqual(c.path[0], [+e.pts[1].lat.toFixed(5), +e.pts[1].lon.toFixed(5)], 'шлях починається в точці з каналу');
  const fc = C.courseOf(m, 'fpv', fpv(rnd(3), 600).pts.slice(0, 2));
  let fl = 0; for (let i = 1; i < fc.path.length; i++) fl += C.km({ lat: fc.path[i - 1][0], lon: fc.path[i - 1][1] }, { lat: fc.path[i][0], lon: fc.path[i][1] });
  assert.ok(fl <= 2.51, 'FPV — не далі 2,5 км: ' + fl);
  // північний захід району: там жодного навчального перельоту
  assert.strictEqual(C.courseOf(m, 'drone', [{ lat: 47.9, lon: 33.6, t: Date.now(), acc: 'село' }]), null);
  // місце відоме лише як громада — курсу немає
  assert.strictEqual(C.courseOf(m, 'drone', [{ ...e.pts[0], acc: 'громада' }]), null);
});

test('навчання однакове при однакових даних', () => {
  const s = C.samplesFrom(world(40)), a = C.trainModel(s, box), b = C.trainModel(s, box);
  assert.deepStrictEqual(a.stat.errNN, b.stat.errNN);
});

test('надійність окремо для кожного типу: випадкові FPV не отримують курсу, шахеди — отримують', () => {
  const m = C.trainModel(C.samplesFrom(world(60, 5, true)), box);
  assert.deepStrictEqual(m.trustG.slice(0, 2), [true, false], JSON.stringify(m.stat.why));
  assert.strictEqual(C.courseOf(m, 'fpv', fpv(rnd(4), 700).pts.slice(0, 3)), null);
  assert.ok(C.courseOf(m, 'drone', shahed(rnd(4), 700).pts.slice(0, 2)));
});

test('впевненість відкалібрована: показана частка близька до справжньої частки влучань на нових даних', () => {
  const m = C.trainModel(C.samplesFrom(world(80)), box), r = rnd(31);
  let n = 0, hit = 0, sum = 0;
  for (let i = 0; i < 40; i++) { const e = shahed(r, 900 + i);
    for (let k = 1; k + 1 < e.pts.length; k++) { const c = C.predictOne(m, 'drone', e.pts.slice(Math.max(0, k - 2), k + 1), e.pts[k].label); if (c.near < 8) continue;
      n++; sum += c.conf; if (C.angD(c.brg, C.brg(e.pts[k], e.pts[k + 1])) <= 34) hit++; } }
  assert.ok(n > 50);
  assert.ok(Math.abs(sum / n - hit / n) < 0.15, 'обіцяно ' + Math.round(sum / n * 100) + '%, справдилось ' + Math.round(hit / n * 100) + '%');
});

test('штучний журнал у форматі сервера: мережа краща за «далі тим самим курсом» і не гірша за лічильник переходів', () => {
  const { simReplay } = require('./sim'), m = C.trainModel(C.samplesFrom(simReplay(150)), box, { noFinal: true }), ev = m.stat.ev;
  assert.ok(m.trusted, m.stat.why);
  assert.ok(ev.nnK.err < ev.kin.err, JSON.stringify(ev));
  assert.ok(ev.nnT.err <= ev.trans.err + 2, JSON.stringify(ev));
});

test('сервер: приклади з журналу цілей, курс для активного шахеда, рядок стану', () => {
  const T = require('./harness').load(), { simReplay } = require('./sim'), sim = simReplay(150);
  T.EVLOG = Object.fromEntries(sim.map(e => [e.id, e]));
  const n = T.courseCollect();
  assert.ok(n > 500, 'приклади: ' + n); assert.strictEqual(T.courseCollect(), 0, 'повторний збір нічого не додає');
  assert.match(T.courseStat(), /ще не навчалась/);
  T.cModel = T.CRS.trainModel(T.CSMP, T.CBOX);
  // активний шахед: свіжі точки (час — зараз), маршрут як у журналі
  const src = sim.find(e => e.type === 'drone' && e.pts.length >= 4), now = Date.now(), dt = now - src.pts[2].t;
  const e = { id: 'live', type: 'drone', status: 'active', pts: src.pts.slice(0, 3).map(p => ({ ...p, t: p.t + dt })) };
  const c = T.courseFor(e);
  assert.ok(c && (c.src === 'nn' || c.src === 'place') && c.path.length > 1, JSON.stringify(c));
  assert.strictEqual(T.courseFor(e), c, 'той самий допис — з кешу');
  assert.strictEqual(T.courseFor({ ...e, pts: e.pts.map(p => ({ ...p, t: p.t - 3600e3 })) }), null, 'стара ціль (година без повідомлень) — без курсу');
  assert.match(T.courseStat(), /шахеди — працює/);
});

test('справжній формат журналу: FPV «від ЛБЗ навпроти» вчить, «неточно» — ні, «місто» — лише для шахедів', () => {
  // скорочені записи з журналу карти (21.12.2026)
  const ev = [
    { id: 'ShoKudaNik/218329#0', type: 'fpv', status: 'ended', pts: [
      { lat: 47.54646, lon: 34.66138, t: 1797696720050, label: 'Марганецька МТГ — від ЛБЗ навпроти: Іллінка', acc: 'водосховище' },
      { lat: 47.59824, lon: 34.66138, t: 1797696900100, label: 'Іллінка', acc: 'село' },
      { lat: 47.66171, lon: 34.71509, t: 1797697200150, label: 'Керамзитний завод, Марганець', acc: 'точка' }] },
    { id: 'warningNK/200907#0', type: 'drone', status: 'active', pts: [
      { lat: 47.69462, lon: 34.68406, t: 1797713400100, label: 'Зоря', acc: 'село' },
      { lat: 47.64906, lon: 34.64919, t: 1797713400150, label: 'Марганець (або Марганец)', acc: 'неточно' }] },
    { id: 'ShoKudaNik/218562#0~1', type: 'drone', status: 'active', pts: [
      { lat: 47.62015, lon: 34.36358, t: 1797720900600, label: 'НЗФ, Нікополь', acc: 'точка' },
      { lat: 47.56921, lon: 34.39173, t: 1797720960650, label: 'Нікополь', acc: 'місто' }] }];
  const s = Object.values(C.samplesFrom(ev));
  assert.strictEqual(s.length, 3, JSON.stringify(s.map(x => x.la + '>' + x.lb)));
  assert.strictEqual(s[2].lb, 'нікополь', 'шахед: місто — достатньо точне');
  assert.strictEqual(s[0].la, 'марганецька мтг — від лбз навпроти: іллінка');
  assert.strictEqual(s[1].h.length, 2, 'друга пара пам\'ятає попередню точку');
  assert.strictEqual(C.normLabel('Кам’янське'), C.normLabel("Кам'янське"));
});

test('адмін-панель: сторінка, живий журнал прогнозів, «запитати мережу», дії лише з ключем', async () => {
  const T = require('./harness').load(undefined, { exports: ['nejPage', 'courseLog', 'courseAsk', 'courseLive', 'adminOK', 'handleNejronka'] }), { simReplay } = require('./sim');
  T.EVLOG = Object.fromEntries(simReplay(150).map(e => [e.id, e])); T.courseCollect();
  T.cModel = T.CRS.trainModel(T.CSMP, T.CBOX);
  // ціль з'явилась і полетіла далі: перший прогноз перевіряється, коли канал називає наступне місце
  const src = simReplay(150).find(e => e.type === 'fpv' && e.pts.length >= 3), dt = Date.now() - src.pts[1].t - 60000;
  const p = src.pts.map(q => ({ ...q, t: q.t + dt }));
  T.courseFor({ id: 'z', type: 'fpv', status: 'active', pts: p.slice(0, 1) });
  T.courseFor({ id: 'z', type: 'fpv', status: 'active', pts: p.slice(0, 2) });
  const live = T.courseLive();
  const lf = Object.entries(live).filter(([k]) => k.startsWith('fpv|'));   // окремо: легкі, з відсотком, «Орієнтовно»
  assert.ok(lf.length === 1 && lf[0][1].n === 1, JSON.stringify(live));
  const html = T.nejPage(new URL('http://x/nejronka?ty=fpv&q=' + encodeURIComponent(src.pts[1].label)), '');   // місце, куди вже прилітали
  assert.match(html, /Нейромережа попереднього курсу/); assert.match(html, /Хибний переліт/); assert.match(html, /найімовірніше летить на/);
  assert.match(T.courseAsk('fpv', 'неіснуюче-місце').err, /ще не бачила/);
  assert.strictEqual(T.adminOK('будь-що'), false, 'без ADMIN_KEY дії заборонені');
});

test('канал сам написав напрямок («курсом на …») — значок рухається туди, навіть без навченої мережі', () => {
  const T = require('./harness').load(), now = Date.now();
  const e = { id: 'tw', type: 'drone', status: 'active', pts: [{ lat: 47.40, lon: 34.30, t: now - 60000, label: 'Точка', acc: 'село' }],
    toward: { label: 'Марганець', lat: 47.648, lon: 34.616, transit: false, t: now - 30000 } };
  const c = T.courseFor(e);
  assert.ok(c && c.src === 'toward', JSON.stringify(c));
  assert.ok(T.CRS.angD(c.brg, T.CRS.brg(e.pts[0], e.toward)) < 1);
  const end = { lat: c.path[1][0], lon: c.path[1][1] };
  assert.ok(T.CRS.km(e.pts[0], end) <= 10.01, 'не далі 10 км від точки з каналу');
  const c2 = T.courseFor({ ...e, id: 'tw2', toward: { ...e.toward, transit: true } });
  assert.ok(c2 && c2.src === 'toward', 'транзит до міста в районі (є координати) — теж курс туди: ' + JSON.stringify(c2));
  assert.strictEqual(T.courseFor({ ...e, id: 'tw3', toward: { label: 'Херсонщина', transit: true, t: now - 30000 } }), null, 'транзит у невідоме місце без координат — без курсу');
});

test('самонавчання: стару версію перевіряють лише на перельотах, яких вона ще не бачила', () => {
  const S = C.samplesFrom(world(60)), m = C.trainModel(S, box), all = Object.values(S).sort((a, b) => a.t - b.t);
  m.lastT = all[all.length - 1].t;
  assert.equal(C.scoreOn(m, S, { after: m.lastT }), null, 'нових перельотів немає — оцінки зі «знайомих» даних не буде');
  const h = C.heldOut(m);
  assert.ok(h && h.n > 0 && h.err != null, 'є власна перевірка на відкладених даних');
  const back = C.deserialize(JSON.parse(JSON.stringify(C.serialize(m))));
  assert.equal(back.lastT, m.lastT, 'час останнього перельоту зберігається між перезапусками');
});

test('дві точки з одного допису («навпроти: X» і саме X) — не переліт і не вчать мережу', () => {
  const t = Date.UTC(2026, 11, 1, 6, 0);
  const e = { id: 'x', type: 'drone', pts: [
    { lat: 47.50, lon: 34.30, t, label: 'Мирівська СТГ — над водосховищем навпроти: Вищетарасівка', acc: 'водосховище' },
    { lat: 47.56, lon: 34.33, t: t + 200, label: 'Вищетарасівка', acc: 'село' },
    { lat: 47.62, lon: 34.36, t: t + 6 * 60000, label: 'Томаківка', acc: 'село' }] };
  const S = Object.values(C.samplesFrom([e]));
  assert.equal(S.length, 1, JSON.stringify(S.map(s => s.la + '>' + s.lb)));
  assert.equal(S[0].lb, C.normLabel('Томаківка'));
  assert.ok(C.samePost({ t, y: [0, 0, t + 200] }) && !C.samePost(S[0]));
});

test('рух до місця вмикається лише там, де на перевірці справджувався щонайменше у 80% (окремо звичайні й «навпроти»)', () => {
  const m = C.trainModel(C.samplesFrom(world(60)), box);
  assert.ok(Array.isArray(m.moveP) && m.moveP.length === 3, JSON.stringify(m.moveP));
  (m.stat.places || []).forEach((e, g) => { assert.ok(Array.isArray(m.moveP[g]) && m.moveP[g].length === 2); [0, 1].forEach(k => { if (m.moveP[g][k]) assert.ok(e.rk.byStratum[k].shownHit >= 80, JSON.stringify(e)); }); });
  const back = C.deserialize(JSON.parse(JSON.stringify(C.serialize(m))));
  assert.deepEqual(back.moveP, m.moveP);
  const off = { ...m, moveP: [[false, false], [false, false], [false, false]] }, e = fpv(rnd(5), 700);
  const c = C.courseOf(off, 'fpv', e.pts.slice(0, 2));
  assert.ok(!c || c.src !== 'place', 'без дозволу значок до місця не летить: ' + JSON.stringify(c && c.src));
});

test('нова FPV тими самими місцями після того, як попередня впала, — окрема ціль, а не повтор', () => {
  const { load } = require('./harness');
  const clock = { t: Date.UTC(2026, 11, 1, 7, 0) };
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
  const T = load(undefined, { Date: FakeDate, exports: ['ingest', 'compile', 'eventsMerge'] });
  T.compile({ admins: [], streets: [], pois: [], places: [
    { name: 'Капулівка', n: ['Капулівка'], lat: 47.586, lon: 34.425, r: 3 },
    { name: 'Покровське', n: ['Покровське'], lat: 47.62, lon: 34.38, r: 3 }] });
  const t0 = Date.UTC(2026, 11, 1, 7, 0);   // 09:00 за Києвом
  clock.t = t0 + 6 * 60000; T.ingest('ShoKudaNik', 1, t0, '🔴 Загроза FPV\n◻️ 09:00 Капулівка\n◻️ 09:03 Покровське\n🟢 09:05 Впав з детонацією', 'web');
  clock.t = t0 + 13 * 60000; T.ingest('ShoKudaNik', 2, t0 + 10 * 60000, '🔴 Загроза FPV\n◻️ 09:10 Капулівка\n◻️ 09:12 Покровське', 'web');
  const fpv = T.eventsMerge().filter(e => e.type === 'fpv' && !e.nopos);
  assert.equal(fpv.length, 2, JSON.stringify(fpv.map(e => [e.id, e.status, e.pts.map(p => p.label)])));
});

test('курс з відсотком — лише від порогу 80%; решта цілей рухається тим самим напрямком з позначкою «Орієнтовно», шлях прямий', () => {
  const m = C.trainModel(C.samplesFrom(world(60)), box);
  assert.ok(Array.isArray(m.thr) && m.thr.length === 3, JSON.stringify(m.thr));
  for (const G of m.thr) if (G && G[0]) assert.ok(G[0].raw >= 0.7, 'для звичайних перельотів поріг не нижчий за 0,7: ' + JSON.stringify(G));
  const back = C.deserialize(JSON.parse(JSON.stringify(C.serialize(m))));
  assert.deepStrictEqual(back.thr, m.thr);
  const e = fpv(rnd(5), 700), c = C.courseOf(m, 'fpv', e.pts.slice(0, 2));
  assert.ok(c && c.path.length > 1, JSON.stringify(c));
  if (c.src === 'nn') {
    const b0 = C.brg({ lat: c.path[0][0], lon: c.path[0][1] }, { lat: c.path[1][0], lon: c.path[1][1] }), b1 = C.brg({ lat: c.path[0][0], lon: c.path[0][1] }, { lat: c.path[c.path.length - 1][0], lon: c.path[c.path.length - 1][1] });
    assert.ok(C.angD(b0, b1) < 1, 'шлях — пряма в напрямку першого (перевіреного) кроку');
  }
  // поріг, якого ніхто не досягає: курс усе одно є (ціль не стоїть), але без відсотка — «Орієнтовно», коротший
  const hi = { ...m, thr: m.thr.map(G => G.map(() => ({ raw: 2, p: 0.9, n: 30 }))), moveP: [[false, false], [false, false], [false, false]] }, a = C.courseOf(hi, 'fpv', e.pts.slice(0, 2));
  assert.ok(a && a.approx === true && a.conf == null && !a.alt, JSON.stringify(a));
  let la = 0; for (let i = 1; i < a.path.length; i++) la += C.km({ lat: a.path[i - 1][0], lon: a.path[i - 1][1] }, { lat: a.path[i][0], lon: a.path[i][1] });
  assert.ok(la <= 0.51, '«Орієнтовно» — не далі ~0,5 км, далі значок кружляє: ' + la);
});

test('швидкість шахеда — не більше 180 км/год (між точками каналу вона нефізична)', () => {
  const m = C.trainModel(C.samplesFrom(world(60)), box);
  assert.ok(m.v[0] == null || m.v[0] <= 180, JSON.stringify(m.v));
});

test('самонавчання: без 200 нових перельотів не перенавчається; очікувані прогнози переживають перезапуск', async () => {
  const T = require('./harness').load(undefined, { exports: ['courseTrain', 'CACHE_GET', 'CFILE', 'courseLog'] }), { simReplay } = require('./sim');
  T.EVLOG = Object.fromEntries(simReplay(150).map(e => [e.id, e])); T.courseCollect();
  const m = T.CRS.trainModel(T.CSMP, T.CBOX); m.lastT = Math.max(...Object.values(T.CSMP).map(s => s.t)); m.at = 1; T.cModel = m;
  await T.courseTrain(); assert.strictEqual(T.cModel.at, 1, 'нових перельотів немає — чинна версія лишається');
  const src = simReplay(150).find(e => e.type === 'fpv' && e.pts.length >= 3), dt = Date.now() - src.pts[1].t - 60000;
  T.courseFor({ id: 'p1', type: 'fpv', status: 'active', pts: src.pts.slice(0, 1).map(q => ({ ...q, t: q.t + dt })) });
  const saved = T.CACHE_GET[T.CFILE]();
  assert.ok(Array.isArray(saved.pend), 'очікувані прогнози йдуть у кеш');
  for (const x of saved.pend) assert.ok(['nn', 'place', 'wave'].includes(x.src), 'у журнал — лише прогнози самої мережі: ' + x.src);
});

test('відсоток — лише коли нижня межа точності на найновіших перельотах не нижча 80%, інакше «Орієнтовно»', () => {
  const m = C.trainModel(C.samplesFrom(world(60)), box), e = fpv(rnd(5), 700);
  const low = { ...m, moveP: [[false, false], [false, false], [false, false]], thr: m.thr.map(G => G.map(() => ({ raw: 0, p: 0.9, n: 30 }))),
    stat: { ...m.stat, shownG: [0, 1, 2].map(() => ({ byStratum: [{ n: 37, hit: 76 }, { n: 37, hit: 76 }] })) } };
  const c = C.courseOf(low, 'fpv', e.pts.slice(0, 2));
  assert.ok(c && c.approx === true && c.conf == null, JSON.stringify(c && { approx: c.approx, conf: c.conf }));
  // рівно 80% з 60 — нижня межа ~68%, обіцяти 80% не можна; 84% з 37 — межа ~69%; нічого не показано — теж немає
  for (const sv of [{ n: 60, hit: 80 }, { n: 37, hit: 84 }, { n: 0, hit: null }]) {
    const mm = { ...low, stat: { ...low.stat, shownG: [0, 1, 2].map(() => ({ byStratum: [sv, sv] })) } }, cc = C.courseOf(mm, 'fpv', e.pts.slice(0, 2));
    assert.ok(cc && cc.approx === true && cc.conf == null, JSON.stringify(sv) + ' ' + JSON.stringify(cc && { approx: cc.approx, conf: cc.conf }));
  }
  const ok = { ...low, stat: { ...low.stat, shownG: [0, 1, 2].map(() => ({ byStratum: [{ n: 334, hit: 97 }, { n: 334, hit: 97 }] })) } }, c2 = C.courseOf(ok, 'fpv', e.pts.slice(0, 2));
  assert.ok(c2 && !c2.approx && c2.conf === 0.9, JSON.stringify(c2 && { approx: c2.approx, conf: c2.conf }));
  assert.ok(C.wilsonLow(48, 60) < 0.7 && C.wilsonLow(325, 334) > 0.94);
});

test('живий журнал: прогноз перевіряється й тоді, коли наступна точка прийшла разом із кінцем загрози, і після злиття з дзеркалом', () => {
  const T = require('./harness').load(undefined, { exports: ['courseLive', 'courseCheck', 'CLOG'] }), { simReplay } = require('./sim');
  T.EVLOG = Object.fromEntries(simReplay(150).map(e => [e.id, e])); T.courseCollect();
  T.cModel = T.CRS.trainModel(T.CSMP, T.CBOX);
  const src = simReplay(150).filter(e => e.type === 'fpv' && e.pts.length >= 3), dt0 = Date.now() - src[0].pts[1].t - 60000;
  const p = src[0].pts.map(q => ({ ...q, t: q.t + dt0 }));
  T.courseFor({ id: 'a1', type: 'fpv', status: 'active', pts: p.slice(0, 1) });
  const n0 = Object.values(T.courseLive()).reduce((a, o) => a + o.n, 0);
  T.courseCheck({ id: 'a1', type: 'fpv', status: 'ended', pts: p.slice(0, 2) });   // «впав» разом із наступною точкою
  const n1 = Object.values(T.courseLive()).reduce((a, o) => a + o.n, 0);
  assert.strictEqual(n1, n0 + 1, 'останній відрізок перевірено');
  T.courseCheck({ id: 'a1', type: 'fpv', status: 'ended', pts: p.slice(0, 2) });
  assert.strictEqual(Object.values(T.courseLive()).reduce((a, o) => a + o.n, 0), n1, 'той самий відрізок не рахується двічі');
  // та сама ціль під іншим номером (дзеркальний канал) з тим самим відрізком — теж один запис
  T.courseFor({ id: 'a1-mirror', type: 'fpv', status: 'active', pts: p.slice(0, 1) });
  T.courseCheck({ id: 'a1-mirror', type: 'fpv', status: 'ended', pts: p.slice(0, 2) });
  assert.strictEqual(Object.values(T.courseLive()).reduce((a, o) => a + o.n, 0), n1, 'дзеркальна копія того самого відрізка не рахується вдруге');
  // дзеркало: ціль з'явилась під іншим номером, потім злилась з основним каналом
  const q = (src[1] || src[0]).pts.map(x => ({ ...x, t: x.t + (Date.now() - (src[1] || src[0]).pts[1].t - 60000) }));
  T.courseFor({ id: 'mirror/1#0', type: 'fpv', status: 'active', pts: q.slice(0, 1) });
  T.courseFor({ id: 'main/9#0', mem: ['mirror/1#0', 'main/9#0'], type: 'fpv', status: 'active', pts: q.slice(0, 2) });
  assert.strictEqual(Object.values(T.courseLive()).reduce((a, o) => a + o.n, 0), n1 + 1, 'прогноз знайдено за старим номером');
});

test('рух до місця — за тим самим правилом нижньої межі, і на вже навченій мережі', () => {
  const pl = b => [0, 1, 2].map(() => ({ rk: { n: 100, byStratum: [b, b] } }));
  const m = b => ({ moveP: [[true, true], [true, true], [true, true]], stat: { places: pl(b) } });
  assert.strictEqual(C.moveOK(m({ shown: 280, shownHit: 76 }), 1, 0), false, '76% з 280 — межа ~71%');
  assert.strictEqual(C.moveOK(m({ shown: 20, shownHit: 85 }), 1, 0), false, '85% з 20 — межа ~64%');
  assert.strictEqual(C.moveOK(m({ shown: 1845, shownHit: 97 }), 1, 1), true, '97% з 1845 — межа ~96%');
  assert.strictEqual(C.moveOK({ moveP: [[false, false], [false, false], [false, false]], stat: { places: pl({ shown: 1845, shownHit: 97 }) } }, 1, 1), false, 'вимкнений при навчанні — лишається вимкненим');
  assert.strictEqual(C.moveOK({}, 1, 1), true, 'стара мережа без статистики — як раніше (лише «навпроти»)');
  const r = C.pctRule({ ...m({ shown: 1845, shownHit: 97 }), trustG: [false, true, false], stat: { places: pl({ shown: 1845, shownHit: 97 }), shownG: [0, 1, 2].map(() => ({ byStratum: [{ n: 60, hit: 80 }, { n: 334, hit: 97 }] })) } });
  assert.deepStrictEqual(r.pct[1], [false, true]); assert.strictEqual(r.course[1][0], 68); assert.ok(r.move[1][1] >= 95);
});

test('шахед №144 (22.12, 23:41–23:47): без «хвилі» все одно має курс «Орієнтовно» за останніми точками, коротко', () => {
  const pts = [{"lat":47.65933758629174,"lon":34.49644804927216,"t":1797975660150,"label":"траса на Дніпро","acc":"траса"},{"lat":47.66427,"lon":34.35485,"t":1797975780200,"label":"Південне","acc":"село"},{"lat":47.6201451,"lon":34.3635818,"t":1797975840250,"label":"НЗФ, Нікополь","acc":"точка"},{"lat":47.59695,"lon":34.23902,"t":1797975900300,"label":"Олексіївка","acc":"село"},{"lat":47.61586,"lon":34.13652,"t":1797975960350,"label":"Чортомлик","acc":"місто"},{"lat":47.60938,"lon":34.08179,"t":1797976020400,"label":"Красне","acc":"місцевість"},{"lat":47.61481,"lon":34.0339,"t":1797976020450,"label":"Гранітне","acc":"село"}];
  const m = C.trainModel(C.samplesFrom(world(60)), box); m.trustG = [false, true, false];
  const c = C.courseOf(m, 'drone', pts, { recent: [] });
  assert.ok(c && c.approx === true && (c.src === 'kin' || c.src === 'wave'), JSON.stringify(c));
  const end = { lat: c.path[1][0], lon: c.path[1][1] }, L = pts[pts.length - 1];
  assert.ok(C.km(L, end) <= 2.01, 'шлях «Орієнтовно» для шахеда — не довше 2 км');
  if (c.src === 'kin') assert.ok(C.angD(c.brg, C.brg(pts[pts.length - 2], L)) <= 1, 'напрямок — за двома останніми точками');
  // одна точка — курсу немає (значок рухається від ЛБЗ і кружляє, але не стоїть)
  assert.strictEqual(C.courseOf(m, 'drone', pts.slice(0, 1), { recent: [] }), null);
});

test('старт «від ЛБЗ навпроти: X» мережа бачить так, як жива карта до того, як канал назвав X', () => {
  C.setPlaces([]);   // точки таблиці місць — окремий тест (mistsia.test.js)
  C.setStarts({ 'марганецька мтг': { lat: 47.54558, lon: 34.64919, label: 'Марганецька МТГ — від ЛБЗ' } });
  const s = { ty: 'fpv', h: [[47.54659, 34.63941, 1]], y: [47.59878, 34.63941, 2], t: 1, la: 'марганецька мтг — від лбз навпроти: дачі чайка', lb: 'дачі чайка, марганець' };
  const v = C.liveView(s);
  assert.strictEqual(v.la, 'марганецька мтг — від лбз'); assert.deepStrictEqual(v.h[0].slice(0, 2), [47.54558, 34.64919]); assert.ok(v.live);
  const s2 = { ...s, h: [[1, 2, 0], s.h[0]] }; assert.strictEqual(C.liveView(s2), s2, 'не старт — без змін');
  assert.deepStrictEqual(C.livePrefixes({ a: s, b: { ...s, la: 'іллінка' } }), ['марганецька мтг']);
  C.setStarts({});
});

test('перерахована історія: кеш за старою історією за той самий час відкидається, новіші перельоти лишаються', () => {
  const T = require('./harness').load(undefined, { exports: ['CSEED', 'CFILE', 'CACHE_GET'] });
  const mk = t => ({ ty: 'fpv', h: [[47.55, 34.40, t]], y: [47.57, 34.42, t + 180000], t, la: 'а', lb: 'б', pa: '', ev: '1' });
  T.CSEED.sv = 'нова'; T.CSEED.to = 2e12;
  T.CACHE_MERGE[T.CFILE]({ v: 1, s: { стара: mk(1.9e12), свіжа: mk(2.1e12) } });
  assert.deepStrictEqual(Object.keys(T.CSMP), ['свіжа']);
  const saved = T.CACHE_GET[T.CFILE](); assert.strictEqual(saved.sv, 'нова');
  T.CACHE_MERGE[T.CFILE]({ v: 1, sv: 'нова', s: { своя: mk(1.9e12) } });
  assert.ok(T.CSMP['своя'], 'кеш за тією самою історією не чіпаємо');
});

test('FPV «Орієнтовно» летить до найімовірнішого наступного місця від мережі (до 4 км), а не пів кілометра за напрямком (27.12)', () => {
  const r = rnd(5), ev = [];
  for (let i = 0; i < 120; i++) { const pts = []; let p = { lat: 47.5 + r() * 0.1, lon: 34.2 + r() * 0.4 }, t = Date.UTC(2026, 11, 1) + i * 3 * 3600e3;
    for (let k = 0; k < 5; k++) { pts.push({ ...p, t, label: 'L' + Math.round(p.lat * 50) + '_' + Math.round(p.lon * 30), acc: 'вулиця' }); const d = 0.6 + r() * 1.2; p = C.dest(p, 330 + (r() - 0.5) * 40, d); t += d / 55 * 3600e3; }
    ev.push({ id: 'f' + i, type: 'fpv', pts, status: 'ended' }); }
  const m = C.trainModel(C.samplesFrom(ev), box), f = C.courseOf(m, 'fpv', ev[5].pts.slice(0, 2));
  assert.ok(f && f.approx && f.next && f.next[0], JSON.stringify(f));
  const end = f.path[f.path.length - 1], top = f.next[0];
  if (top.d <= 4) assert.ok(Math.abs(end[0] - top.lat) < 1e-4 && Math.abs(end[1] - top.lon) < 1e-4, 'кінець шляху — найімовірніше місце: ' + JSON.stringify({ end, top }));
  assert.strictEqual(f.toPl, top.lb);
});
