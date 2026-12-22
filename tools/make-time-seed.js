'use strict';
// Стартові дані мережі часу: перельоти FPV з історії каналу (2026), щоб мережа часу працювала з першого запуску.
// node tools/make-time-seed.js tsili-2026.json.gz → time-seed.json.gz (компактно: один рядок — один переліт)
const fs = require('fs'), zlib = require('zlib'), path = require('path'), TM = require('../time');
const f = process.argv[2]; if (!f) { console.log('node tools/make-time-seed.js tsili-2026.json.gz'); process.exit(1); }
const T = JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString('utf8'));
const rows = T.flatMap(TM.legsOf).filter(r => r.ty === 'fpv').sort((a, b) => a.t - b.t);
const out = { v: 1, cols: 'хв,k,D(м),dt,pm,lv,np,el,acc,lat·1e5,lon·1e5', rows: rows.map(TM.packLeg) };
fs.writeFileSync(path.join(__dirname, '..', 'time-seed.json.gz'), zlib.gzipSync(JSON.stringify(out), { level: 9 }));
console.log('перельотів:', rows.length, '→ time-seed.json.gz', fs.statSync(path.join(__dirname, '..', 'time-seed.json.gz')).size, 'байт');
