'use strict';
// Складає istoriia-teplo.json.gz — історію цілей для теплової карти адміна (teplo.js).
//   node tools/teplo-istoriia.js дописи.jsonl [ще.jsonl …] [--from=2026-01-01T00:00+02:00] [--to=…]
// Дописи — з tools/tg-history.js. --to — коли історія закінчується (за замовчуванням за 3 години до найновішого допису): далі сервер веде її сам.
// Між --to і оновленням карти має минути менше 70 годин: старішого журналу на сервері немає.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), TP = require('../teplo'), { load } = require('../test/harness');
const args = process.argv.slice(2), files = args.filter(a => !a.startsWith('--')), opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => a.slice(2).split('=')));
const S = load(), rowTime = (hm, t) => S.itemTime(t, +hm.slice(0, 2), +hm.slice(3, 5)), root = path.join(__dirname, '..'), T = TP.table(fs.readFileSync(path.join(root, 'mistsia.csv'), 'utf8'));
const by = new Map(); for (const f of files) for (const l of fs.readFileSync(f, 'utf8').split('\n')) if (l) { const p = JSON.parse(l); by.set(p.id, { t: p.t, text: p.text }); }
const last = Math.max(...[...by.values()].map(p => p.t)), from = Date.parse(opt.from || '2026-01-01T00:00+02:00'), to = opt.to ? Date.parse(opt.to) : Math.floor((last - 3 * TP.HOUR) / TP.MIN) * TP.MIN;
const list = TP.collect(T, [...by].sort((a, b) => a[0] - b[0]), { from, to, now: last, rowTime }).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
const out = path.join(root, 'istoriia-teplo.json.gz'); fs.writeFileSync(out, zlib.gzipSync(`{"from":${from},"to":${to},"list":${JSON.stringify(list)}}`, { level: 9 }));
const reg = x => T.P[x[3][0]].reg; console.log({ цілей: list.length, 'з місцем': list.filter(x => x[3].length && !reg(x)).length, 'лише громада': list.filter(x => x[3].length && reg(x)).length, 'без місця': list.filter(x => !x[3].length).length, до: new Date(to).toISOString(), байтів: fs.statSync(out).size });
