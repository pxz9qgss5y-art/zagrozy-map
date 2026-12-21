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
const sum = (A, B) => { const o = {}; for (const k of Object.keys(A)) { const a = A[k], b = B[k]; if (!b || !b.n) { o[k] = a; continue; } if (!a.n) { o[k] = b; continue; }
  const n = a.n + b.n; o[k] = { n, err: +((a.err * a.n + b.err * b.n) / n).toFixed(1), hit: Math.round((a.hit * a.n + b.hit * b.n) / n), km: +((a.km * a.n + b.km * b.n) / n).toFixed(2) }; } return o; };
function rolling(set, filter, o = {}) {   // відрізки: від 50% до 100% журналу по 10%
  const list = Object.values(set).sort((a, b) => a.t - b.t), keys = Object.fromEntries(list.map((s, i) => ['k' + i, s]));
  let tot = null, trusted = 0, folds = 0, sh = { n: 0, of: 0, hit: 0, pr: 0 };
  for (let f = 0.5; f < 0.999; f += 0.1) {
    const i0 = Math.floor(list.length * f), i1 = Math.floor(list.length * Math.min(1, f + 0.1));
    const m = C.trainModel(keys, box, { ...o, noFinal: true, fold: [i0, i1], testFilter: filter });
    if (!m.net || !m.stat.ev) continue; folds++; if (m.trusted) trusted++;
    tot = tot ? sum(tot, m.stat.ev) : m.stat.ev;
    const x = m.stat.shown; if (x) { sh.of += x.of; if (x.n && (m.trusted || o.all)) { sh.n += x.n; sh.hit += x.hit * x.n / 100; sh.pr += x.promised * x.n / 100; } }
  }
  return { ev: tot, folds, trusted, sh };
}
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
  console.log('Відрізків перевірки:', r.folds, '· з них мережа надійна:', r.trusted);
  const sh = r.sh; console.log('Що побачили б люди: курс показано в', sh.n, 'з', sh.of, 'випадків' + (sh.n ? ' · обіцяно в середньому ' + Math.round(sh.pr / sh.n * 100) + '%, справдилось ' + Math.round(sh.hit / sh.n * 100) + '% (напрямок ±34°)' : ''));
  return r;
}
const sub = g => Object.fromEntries(Object.entries(smp).filter(([, s]) => C.GROUP(s.ty) === g));
if (opt.json) { const out = {}; for (const [n, set, f] of [['fpv', sub(1), s => !trivial(s)], ['drone', sub(0), null], ['all', smp, s => !trivial(s)]]) out[n] = rolling(set, f, opt).ev; console.log(JSON.stringify(out)); process.exit(0); }
report('Усі типи', smp);
report('Усі типи, без «від ЛБЗ навпроти: X → X»', smp, s => !trivial(s));
report('Шахеди', sub(0));
report('FPV', sub(1));
report('FPV, без «від ЛБЗ навпроти: X → X»', sub(1), s => !trivial(s));
