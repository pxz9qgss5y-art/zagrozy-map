'use strict';
// Зібрати навчальні перельоти з прогону історії в стиснений файл, який сервер читає при старті (course-seed.json.gz).
// Запуск: node tools/make-seed.js маршрути.json [ще.json …] > course-seed.json.gz   (--from=2026-01-01 --sv=назва-перерахунку)
// sv — версія історії: коли вона інша, ніж у кеші сервера, старі перельоти за цей самий час відкидаються, а мережа вчиться заново.
const fs = require('fs'), zlib = require('zlib'), C = require('../course');
const args = process.argv.slice(2), files = args.filter(a => !a.startsWith('--')), from = Date.parse((args.find(a => a.startsWith('--from=')) || '--from=2026-01-01').slice(7));
const sv = (args.find(a => a.startsWith('--sv=')) || '--sv=').slice(5);
const s = {}; for (const f of files) Object.assign(s, C.samplesFrom(JSON.parse(fs.readFileSync(f, 'utf8'))));
for (const k of Object.keys(s)) if (s[k].t < from) delete s[k];
process.stdout.write(zlib.gzipSync(JSON.stringify({ v: 1, sv, to: sv ? Math.max(...Object.values(s).map(x => x.t)) + 1 : 0, s }), { level: 9 }));
console.error('перельотів:', Object.keys(s).length);
