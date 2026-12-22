'use strict';
// Перевірка мережі часу (time.js) на історії: node tools/eval-time.js tsili-2026.json.gz
//   tsili-2026.json.gz — цілі з tools/replay-history.js --life (див. zagrozy-map-review/dani/README.md)
// 1) час польоту FPV до наступного місця: мережа проти теперішнього розрахунку карти (FPV 50–60 км/год), чесно за часом;
// 2) «канал мовчить s хв — чи ще назве нове місце»: мережа проти простого правила «блідне через N хв».
const fs = require('fs'), zlib = require('zlib'), TM = require('../time');
const f = process.argv[2]; if (!f) { console.log('node tools/eval-time.js tsili-2026.json.gz'); process.exit(1); }
const T = JSON.parse((f.endsWith('.gz') ? zlib.gunzipSync(fs.readFileSync(f)) : fs.readFileSync(f)).toString('utf8'));
const L = T.flatMap(TM.legsOf).sort((a, b) => a.t - b.t);
const cuts = (process.argv[3] || '2026-09-01,2026-11-01,2026-12-22').split(',').map(Date.parse);
console.log('Перельотів для часу:', L.length, '· FPV', L.filter(r => r.ty === 'fpv').length);
for (let i = 0; i + 1 < cuts.length; i++) {
  const fpv = L.filter(r => r.ty === 'fpv'), i0 = fpv.findIndex(r => r.t >= cuts[i]), i1 = fpv.findIndex(r => r.t >= cuts[i + 1]);
  const m = TM.trainTime(fpv, { fold: [i0, i1 < 0 ? fpv.length : i1], noFinal: true, max: 1e9 });
  const e = m.stat.ev;
  console.log(new Date(cuts[i]).toISOString().slice(0, 10), '…', new Date(cuts[i + 1]).toISOString().slice(0, 10), `FPV, перельотів ${e.n}: похибка мережі ${e.mae} хв (±1 хв: ${e.w1}%) проти теперішнього ${e.maeNow} хв (${e.w1Now}%);`,
    `«рання» оцінка: насправді не раніше у ${e.early}% (теперішній — ${e.earlyNow}%); вмикається: ${m.better ? 'так' : 'ні'}`);
}
