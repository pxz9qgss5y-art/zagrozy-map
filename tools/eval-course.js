'use strict';
// Перевірка нейромережі курсу на справжньому журналі цілей.
// Запуск: node tools/eval-course.js replay.json [ще.json …]
//   replay.json — відповідь сервера /api/replay?h=72 (журнал цілей за 72 год); кілька файлів за різні дні — дублікати відкидаються.
// Перевірка «наперед»: журнал ділиться за часом на відрізки; для кожного мережа вчиться лише на тому, що було раніше,
// і вгадує наступний відрізок. Порівняння: «далі тим самим курсом», лічильник переходів, «туди, куди летіли попередні».
// Окремо — без перельотів «від ЛБЗ навпроти: X → X» (там напрямок відомий з самого допису, вгадувати нічого).
const fs = require('fs'), path = require('path');
const C = require('../course');
const loc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'local.json'), 'utf8'));
const [W, N, E, S] = String(loc.viewbox || '33.55,47.95,35.0,47.28').split(',').map(Number), box = { S, W, N, E };
const args = process.argv.slice(2), files = args.filter(a => !a.startsWith('--')), opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v == null ? true : isNaN(+v) ? v : +v]; }));
if (!files.length) { console.log('вкажіть файл: node tools/eval-course.js replay.json'); process.exit(1); }
let evs = []; for (const f of files) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); evs = evs.concat(Array.isArray(j) ? j : Object.values(j)); }
const smp = C.samplesFrom(evs), all = Object.values(smp).sort((a, b) => a.t - b.t);
if (!opt.quiet) {
  const by = {}; for (const e of evs) by[e.type] = (by[e.type] || 0) + 1;
  console.log('Цілей у журналі:', evs.length, JSON.stringify(by));
  console.log('Підтверджених перельотів (пар сусідніх точок):', all.length, '· шахед', all.filter(s => C.GROUP(s.ty) === 0).length, '· FPV', all.filter(s => C.GROUP(s.ty) === 1).length);
  if (all.length) console.log('Від', new Date(all[0].t).toISOString(), 'до', new Date(all[all.length - 1].t).toISOString());
}
const trivial = s => /від лбз навпроти|над водосховищем навпроти/.test(s.la);
const sum = (A, B) => { const o = {}; for (const k of Object.keys(A)) { const a = A[k], b = B[k];
  if (k === 'place' && b) { o[k] = {}; for (const m of Object.keys(a)) { const x = a[m], y = b[m]; if (!y || !y.n) { o[k][m] = x; continue; } if (!x.n) { o[k][m] = y; continue; } const n = x.n + y.n;
    o[k][m] = { n, top1: Math.round((x.top1 * x.n + y.top1 * y.n) / n), top3: Math.round((x.top3 * x.n + y.top3 * y.n) / n), area3km: Math.round((x.area3km * x.n + y.area3km * y.n) / n) }; } continue; }
  if (!b || !b.n) { o[k] = a; continue; } if (!a.n) { o[k] = b; continue; }
  const n = a.n + b.n; o[k] = { n, err: +((a.err * a.n + b.err * b.n) / n).toFixed(1), hit: Math.round((a.hit * a.n + b.hit * b.n) / n), km: +((a.km * a.n + b.km * b.n) / n).toFixed(2) }; } return o; };
function rolling(set, filter, o = {}) {   // відрізки: від 50% до 100% журналу по 10%
  const list = Object.values(set).sort((a, b) => a.t - b.t), keys = Object.fromEntries(list.map((s, i) => ['k' + i, s]));
  let tot = null, trusted = 0, folds = 0, sh = { n: 0, of: 0, hit: 0, pr: 0 }, PL = [0, 1, 2].map(() => ({ rk: { n: 0, t1: 0, t3: 0, a3: 0, sh: 0, shHit: 0 }, cnt: { n: 0, t1: 0, t3: 0, a3: 0 } }));
  for (let f = 0.5; f < 0.999; f += 0.1) {
    const i0 = Math.floor(list.length * f), i1 = Math.floor(list.length * Math.min(1, f + 0.1));
    const m = C.trainModel(keys, box, { ...o, noFinal: true, fold: [i0, i1], testFilter: filter });
    if (m.stat.places) m.stat.places.forEach((e, g) => { for (const k of ['rk', 'cnt']) { const a = e[k], b = PL[g][k]; if (!a.n) continue; b.n += a.n; b.t1 += a.top1 * a.n / 100; b.t3 += a.top3 * a.n / 100; b.a3 += a.area3km * a.n / 100; if (k === 'rk') { b.sh += a.shown; b.shHit += (a.shownHit || 0) * a.shown / 100; } } });
    if (!m.net || !m.stat.ev) continue; folds++; if (m.trusted) trusted++;
    tot = tot ? sum(tot, m.stat.ev) : m.stat.ev;
    const x = m.stat.shown; if (x) { sh.of += x.of; if (x.n && (m.trusted || o.all)) { sh.n += x.n; sh.hit += x.hit * x.n / 100; sh.pr += x.promised * x.n / 100; } }
  }
  return { ev: tot, folds, trusted, sh, PL };
}
// Рух значка «наперед»: де був би значок у момент наступного повідомлення каналу, якщо він рухається попереднім курсом,
// порівняно з нерухомим значком у точці з каналу. Міряємо відстань до місця, яке назвав канал наступним.
function motion(set, filter, o = {}) {
  const list = Object.values(set).sort((a, b) => a.t - b.t), keys = Object.fromEntries(list.map((s, i) => ['k' + i, s]));
  const r = { n: 0, shown: 0, still: 0, moved: 0, better: 0, worse: 0, kin: 0, kinB: 0, kinW: 0 };
  for (let f = 0.5; f < 0.999; f += 0.1) {
    const i0 = Math.floor(list.length * f), i1 = Math.floor(list.length * Math.min(1, f + 0.1));
    const m = C.trainModel(keys, box, { ...o, noFinal: true, fold: [i0, i1] }); if (!m.net) continue;
    for (const s of list.slice(i0, i1)) { if (filter && !filter(s)) continue;
      const h = s.h.map(([lat, lon, t]) => ({ lat, lon, t, acc: 'точка', label: '' })); h[h.length - 1].label = s.la;
      const c = h[h.length - 1], y = { lat: s.y[0], lon: s.y[1] }, dt = (s.y[2] - c.t) / 3600e3; if (!(dt > 0)) continue;
      r.n++; const d0 = C.km(c, y); r.still += d0;
      // як карта рухає ціль без мережі: інерція за двома останніми точками (шахед до 4 км, FPV до 1 км), типова швидкість
      { const p = h[h.length - 2]; let q = c; if (p && C.km(p, c) > 0.15) { const vt = C.GROUP(s.ty) === 0 ? 165 : C.GROUP(s.ty) === 1 ? 55 : 80, cap = C.GROUP(s.ty) === 0 ? 4 : 1; q = C.dest(c, C.brg(p, c), Math.min(cap, vt * dt)); }
        const dk = C.km(q, y); r.kin += dk; if (dk < d0 - 0.2) r.kinB++; else if (dk > d0 + 0.2) r.kinW++; }
      const crs = m.trusted ? C.courseOf(m, s.ty, h, { recent: list.slice(0, i0), ev: s.ev }) : null;
      if (!crs) { r.moved += d0; continue; }
      r.shown++; const v = crs.v || 60, pp = crs.path.map(q => ({ lat: q[0], lon: q[1] }));
      let left = v * dt, p = pp[0]; for (let i = 1; i < pp.length && left > 0; i++) { const L = C.km(pp[i - 1], pp[i]); if (left >= L) { p = pp[i]; left -= L; } else { const k = left / L; p = { lat: pp[i - 1].lat + (pp[i].lat - pp[i - 1].lat) * k, lon: pp[i - 1].lon + (pp[i].lon - pp[i - 1].lon) * k }; left = 0; } }
      const d1 = C.km(p, y); r.moved += d1; if (d1 < d0 - 0.2) r.better++; else if (d1 > d0 + 0.2) r.worse++;
    }
  }
  return r;
}
function motionReport(name, set, filter) { const r = motion(set, filter, opt); if (!r.n) return;
  console.log(`Рух значка (${name}): курс показано в ${r.shown} з ${r.n} · середня відстань до наступного місця з каналу: нерухомий ${(r.still / r.n).toFixed(2)} км, з рухом ${(r.moved / r.n).toFixed(2)} км · ближче в ${r.better}, далі в ${r.worse} випадках · інерція без мережі ${(r.kin / r.n).toFixed(2)} км (ближче ${r.kinB}, далі ${r.kinW})`); }
const row = (n, o) => o && o.n ? `${n.padEnd(36)} ${String(o.n).padStart(5)}  ${String(o.err).padStart(6)}°  ${String(o.hit).padStart(4)}%  ${String(o.km).padStart(6)} км` : `${n.padEnd(36)}     —`;
function report(name, set, filter) {
  const r = rolling(set, filter, opt);
  console.log('\n== ' + name + ' ==');
  if (!r.ev) { console.log('замало даних'); return r; }
  const ev = r.ev;
  console.log('                                    к-сть  похибка  ±34°  до точки');
  console.log(row('Нейромережа (усі)', ev.nn));
  console.log(row('  де є попередня точка: мережа', ev.nnK));
  console.log(row('  «далі тим самим курсом»', ev.kin));
  console.log(row('  де є лічильник: мережа', ev.nnT));
  console.log(row('  лічильник переходів', ev.trans));
  console.log(row('  де поруч летіла хвиля: мережа', ev.nnW));
  console.log(row('  «туди, куди летіли попередні»', ev.wave));
  if (ev.place) { const pr = (n, o) => o && o.n ? `${n.padEnd(36)} ${String(o.n).padStart(5)}  топ-1 ${String(o.top1).padStart(3)}%  топ-3 ${String(o.top3).padStart(3)}%  у межах 3 км ${String(o.area3km).padStart(3)}%` : '';
    console.log('Наступне місце (назва або в межах 1 км):'); console.log(pr('  нейромережа', ev.place.nn)); console.log(pr('  лічильник переходів', ev.place.trans)); console.log(pr('  «далі тим самим курсом»', ev.place.kin)); }
  console.log('Відрізків перевірки:', r.folds, '· з них мережа надійна:', r.trusted);
  const pp = (n, o) => o.n ? `${n.padEnd(36)} ${String(o.n).padStart(5)}  топ-1 ${String(Math.round(o.t1 / o.n * 100)).padStart(3)}%  топ-3 ${String(Math.round(o.t3 / o.n * 100)).padStart(3)}%  перше в межах 3 км ${String(Math.round(o.a3 / o.n * 100)).padStart(3)}%` : '';
  r.PL.forEach((e, g) => { if (!e.rk.n) return; console.log(['Шахеди', 'FPV', 'Інші'][g] + ' — наступне місце, ранжувальник (друга мережа):'); console.log(pp('  ранжувальник', e.rk)); console.log(pp('  лічильник переходів', e.cnt));
    if (e.rk.sh) console.log(`  рух до місця показано б у ${e.rk.sh} з ${e.rk.n} випадків, справдилось ${Math.round(e.rk.shHit / e.rk.sh * 100)}%`); });
  const sh = r.sh; console.log('Що побачили б люди: курс показано в', sh.n, 'з', sh.of, 'випадків' + (sh.n ? ' · обіцяно в середньому ' + Math.round(sh.pr / sh.n * 100) + '%, справдилось ' + Math.round(sh.hit / sh.n * 100) + '% (напрямок ±34°)' : ''));
  return r;
}
const sub = g => Object.fromEntries(Object.entries(smp).filter(([, s]) => C.GROUP(s.ty) === g));
if (opt.json) { const out = {}; for (const [n, set, f] of [['fpv', sub(1), s => !trivial(s)], ['drone', sub(0), null], ['all', smp, s => !trivial(s)]]) out[n] = rolling(set, f, opt).ev; console.log(JSON.stringify(out)); process.exit(0); }
const ONLY = opt.only ? String(opt.only).split(',') : null, want = n => !ONLY || ONLY.some(x => n.toLowerCase().includes(x.toLowerCase()));
if (want('Усі типи')) report('Усі типи', smp);
if (want('Усі типи, без «від ЛБЗ навпроти: X → X»')) report('Усі типи, без «від ЛБЗ навпроти: X → X»', smp, s => !trivial(s));
if (want('Шахеди')) report('Шахеди', sub(0));
if (want('FPV')) report('FPV', sub(1));
if (want('FPV, без «від ЛБЗ навпроти: X → X»')) report('FPV, без «від ЛБЗ навпроти: X → X»', sub(1), s => !trivial(s));
console.log('');
if (!ONLY || opt.motion) { motionReport('усі', smp);
motionReport('без «від ЛБЗ навпроти»', smp, s => !trivial(s));
motionReport('FPV', sub(1));
motionReport('шахеди', sub(0)); }
