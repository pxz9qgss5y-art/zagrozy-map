'use strict';
// Перевірка нейромережі курсу на справжньому журналі цілей.
// Запуск: node tools/eval-course.js replay.json [ще.json …]
//   replay.json — відповідь сервера /api/replay?h=72 (журнал цілей за 72 год); можна кілька файлів за різні дні — дублікати відкидаються.
// Мережа вчиться на старіших 80% перельотів і вгадує новіші 20%. Порівнюється з «далі тим самим курсом» і з лічильником переходів.
const fs = require('fs'), path = require('path');
const C = require('../course');
const loc = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'local.json'), 'utf8'));
const [W, N, E, S] = String(loc.viewbox || '33.55,47.95,35.0,47.28').split(',').map(Number), box = { S, W, N, E };
const files = process.argv.slice(2); if (!files.length) { console.log('вкажіть файл: node tools/eval-course.js replay.json'); process.exit(1); }
let evs = []; for (const f of files) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); evs = evs.concat(Array.isArray(j) ? j : Object.values(j)); }
const smp = C.samplesFrom(evs), all = Object.values(smp);
const by = {}; for (const e of evs) by[e.type] = (by[e.type] || 0) + 1;
console.log('Цілей у журналі:', evs.length, JSON.stringify(by));
console.log('Підтверджених перельотів (пар сусідніх точок):', all.length, '· шахед', all.filter(s => C.GROUP(s.ty) === 0).length, '· FPV', all.filter(s => C.GROUP(s.ty) === 1).length);
if (all.length) console.log('Від', new Date(Math.min(...all.map(s => s.t))).toISOString(), 'до', new Date(Math.max(...all.map(s => s.t))).toISOString());
const row = (n, o) => o && o.n ? `${n.padEnd(34)} ${String(o.n).padStart(5)}  ${String(o.err).padStart(6)}°  ${String(o.hit).padStart(4)}%  ${String(o.km).padStart(6)} км` : `${n.padEnd(34)}     —`;
function report(name, set) {
  const m = C.trainModel(set, box, { noFinal: true });
  console.log('\n== ' + name + ' ==');
  if (!m.net) { console.log(m.stat.why); return m; }
  const ev = m.stat.ev;
  console.log('                                  к-сть  похибка  ±34°  до точки');
  console.log(row('Нейромережа (усі)', ev.nn));
  console.log(row('  де є попередня точка: мережа', ev.nnK));
  console.log(row('  «далі тим самим курсом»', ev.kin));
  console.log(row('  де є лічильник: мережа', ev.nnT));
  console.log(row('  лічильник переходів', ev.trans));
  console.log(row('  де поруч летіла хвиля: мережа', ev.nnW));
  console.log(row('  «туди, куди летіли попередні»', ev.wave));
  console.log('Довіряти мережі:', m.trusted ? 'так' : 'ні — ' + m.stat.why, '· епох', m.stat.ep);
  return m;
}
report('Усі типи', smp);
for (const [g, n] of [[0, 'Шахеди'], [1, 'FPV']]) { const sub = {}; for (const [k, s] of Object.entries(smp)) if (C.GROUP(s.ty) === g) sub[k] = s; report(n, sub); }
