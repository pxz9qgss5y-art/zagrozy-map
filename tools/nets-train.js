'use strict';
// Навчання й чесна перевірка допоміжних мереж (nets/).
// Запуск: node tools/nets-train.js <мережа> nets-dani0.json [nets-dani1.json …] [--save]
//   мережа: pomylky | khvyli | ryzyk | tysha | chytannia | podii (лише стартовий журнал подій)
// Перевірка — за часом: мережа вчиться на старіших 65% року, налаштовується на 15%, а цифри рахуються на найновіших 20%, яких вона не бачила.
// Поруч — прості розрахунки на тих самих випадках. Мережу вмикають у nets/vymykachi.json, лише якщо вона краща за найкращий простий розрахунок.
// У файл іде мережа, навчена так само, але вже на всіх даних (останні 15% — налаштування); цифри в stat — з чесної перевірки.
const fs = require('fs'), path = require('path');
const M = require('../nets/mlp'), P = require('../nets/podii');
const args = process.argv.slice(2), opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const [k, v] = a.slice(2).split('='); return [k, v == null ? true : v]; }));
const [which, ...files] = args.filter(a => !a.startsWith('--')); if (!which || !files.length) { console.log('node tools/nets-train.js pomylky|khvyli|ryzyk|tysha|chytannia|podii nets-dani*.json [--save]'); process.exit(1); }
const DATA = { ev: [], rows: [], snaps: [], read: [] }; for (const f of files) { const j = JSON.parse(fs.readFileSync(f, 'utf8')); for (const k of Object.keys(DATA)) for (const x of j[k]) DATA[k].push(x); }
const { MIN, H, D } = P, VD = path.join(__dirname, '..', 'nets', 'vahy'), pct = x => Math.round(x * 100), day = t => new Date(t).toISOString().slice(0, 10);
const save = (name, o) => { console.log(JSON.stringify(o.stat)); if (!opt.save) return; fs.mkdirSync(VD, { recursive: true }); fs.writeFileSync(path.join(VD, name + '.json'), JSON.stringify(o)); console.log('збережено nets/vahy/' + name + '.json', Math.round(fs.statSync(path.join(VD, name + '.json')).size / 1024) + ' КБ'); };
const split = set => { set.sort((a, b) => a.t - b.t); const a = Math.floor(set.length * 0.65), b = Math.floor(set.length * 0.8); return [set.slice(0, a), set.slice(a, b), set.slice(b)]; };
const row = (n, p, Y) => { const o = { auc: +M.auc(p, Y).toFixed(3), ll: +M.ll(p, Y).toFixed(4), brier: +M.brier(p, Y).toFixed(4) }; console.log('  ' + n.padEnd(46), 'AUC', o.auc, '· logloss', o.ll, '· Brier', o.brier); return o; };
const shown = (p, Y, th) => { let n = 0, h = 0, s = 0; p.forEach((v, i) => { if (v >= th) { n++; h += Y[i]; s += v; } }); return { n, of: Y.length, hit: n ? pct(h / n) : null, promised: n ? pct(s / n) : null, found: Y.reduce((a, b) => a + b, 0) ? pct(h / Y.reduce((a, b) => a + b, 0)) : null }; };
const linFit = (tr, tu, f) => { const X = S => S.map(e => ({ x: f(e), y: e.y })), net = M.newNet(f(tr[0]).length, 0, 1); M.train(net, X(tr), X(tu), { lr: 0.02, epochs: 30 }); return { net, cal: M.platt(tu.map(e => M.forward(net, f(e))[0]), tu.map(e => e.y[0])) }; };
const lin = (tr, tu, te, f) => { const m = linFit(tr, tu, f); return te.map(e => M.cal(m.cal, M.forward(m.net, f(e))[0])); };
const all85 = set => { const c = Math.floor(set.length * 0.85); return [set.slice(0, c), set.slice(c)]; }, share = Y => pct(Y.reduce((a, b) => a + b, 0) / Y.length);
const fitSig = (tr, tu, n, o = {}) => { const net = M.trainEns(o.ens || 3, n, o.h || 16, 1, 'sig', tr, tu, { lr: 0.004, epochs: 25, l2: 3e-4, ...o }), cal = M.platt(tu.map(e => M.forward(net, e.x)[0]), tu.map(e => e.y[0])); return { net, cal, p: S => S.map(e => M.cal(cal, M.forward(net, e.x)[0])) }; };
const boot = (A, B, Y, days) => { const D0 = [...new Set(days)], by = new Map(D0.map(d => [d, []])); days.forEach((d, i) => by.get(d).push((A[i] - Y[i]) ** 2 - (B[i] - Y[i]) ** 2)); const r = M.rng(9), out = []; for (let k = 0; k < 400; k++) { let s = 0, n = 0; for (let j = 0; j < D0.length; j++) { const g = by.get(D0[Math.floor(r() * D0.length)]); for (const v of g) { s += v; n++; } } out.push(s / n); } out.sort((x, y) => x - y); return [out[10], out[389]].map(v => +v.toFixed(5)); };   // різниця Brier (мережа − простий) з розкидом за добами: обидва числа від'ємні — мережа справді краща
const evs = () => DATA.ev.filter(e => e[2] >= 0 && e[1] !== 2).sort((a, b) => a[0] - b[0]);

if (which === 'podii') {   // стартовий журнал: останні 35 діб, без номерів дописів
  const E = evs(), last = E[E.length - 1][0], rows = [...new Set(DATA.rows)].sort((a, b) => a - b).filter(t => t > last - 35 * D);
  const o = { stat: { from: day(last - 35 * D), to: day(last) }, ev: E.filter(e => e[0] > last - 35 * D).map(e => [Math.round(e[0] / MIN), e[1], e[2]]), rows: rows.map((t, i) => i ? Math.round((t - rows[i - 1]) / MIN) : Math.round(t / MIN)) };
  o.stat.n = o.ev.length; o.stat.rows = o.rows.length; save('podii', o);
}
if (which === 'khvyli') {
  const N = require('../nets/khvyli'), E = evs(), L = new P.Log(E.map(e => [e[0], e[1], e[2]])), t0 = E[0][0] + 28 * D, tN = E[E.length - 1][0] - 2 * H, r = M.rng(3), set = [];
  for (const e of E) { if (e[1] > 1) continue; const t = Math.round(e[3] + r() * 20 * MIN); if (t < t0 || t > tN) continue; const { x, u } = N.features(L, e[1], e[2], t); set.push({ t, g: e[1], h: e[2], x, u, n: N.n60(L, e[1], e[2], t), y: [N.outcome(L, e[1], e[2], t)] }); }
  const [tr, tu, te] = split(set), Y = te.map(e => e.y[0]), tab = {}, F = fitSig(tr, tu, N.NF), pn = F.p(te);
  for (const e of tr.concat(tu)) { const q = tab[N.tabKey(e.g, e.n)] || (tab[N.tabKey(e.g, e.n)] = [0, 0]); q[0]++; q[1] += e.y[0]; }
  const pt = te.map(e => { const q = tab[N.tabKey(e.g, e.n)] || [1, 0.5]; return (q[1] + 1) / (q[0] + 2); }), pl = lin(tr, tu, te, e => N.simpleX(e.u, e.n, e.g));
  console.log('Хвилі: випадків', set.length, '· перевірка з', day(te[0].t), te.length, '· нова ціль за 30 хв була в', share(Y) + '%');
  const usual = row('як зазвичай о цій порі', te.map(e => Math.min(.99, Math.max(.01, e.u))), Y), hour = row('скільки було за останню годину', pt, Y), simple = row('обидва прості разом', pl, Y), net = row('мережа', pn, Y), diff = boot(pn, pl, Y, te.map(e => day(e.t)));
  console.log('  різниця Brier мережа − обидва прості:', diff); const th = +(opt.th || 0.7);
  for (const q of [0.6, 0.7, 0.75, 0.8]) console.log('  поріг', q, 'мережа', JSON.stringify(shown(pn, Y, q)), 'прості', JSON.stringify(shown(pl, Y, q)));
  const by = {}; for (const g of [0, 1]) { const ix = te.map((e, i) => i).filter(i => te[i].g === g), A = ix.map(i => pn[i]), B = ix.map(i => pl[i]), y = ix.map(i => Y[i]); by[g ? 'fpv' : 'drone'] = { n: ix.length, net: +M.brier(A, y).toFixed(4), simple: +M.brier(B, y).toFixed(4), shown: shown(A, y, th), shownSimple: shown(B, y, th) }; } console.log('  за типами', JSON.stringify(by));
  const FA = fitSig(...all85(set), N.NF), SA = linFit(...all85(set), e => N.simpleX(e.u, e.n, e.g));
  save('khvyli', { th, simple: { cal: SA.cal, net: M.pack(SA.net) }, stat: { at: Date.now(), n: set.length, test: te.length, from: day(te[0].t), to: day(te[te.length - 1].t), rate: share(Y), usual, hour, simple, net, diff, by, shown: shown(pn, Y, th), shownSimple: shown(pl, Y, th) }, cal: FA.cal, net: M.pack(FA.net) });
}
if (which === 'ryzyk') {
  const N = require('../nets/ryzyk'), E = evs(), L = new P.Log(E.map(e => [e[0], e[1], e[2]])), t0 = E[0][0] + 28 * D, tN = E[E.length - 1][0] - 2 * H, set = [];
  for (let t = t0; t < tN; t += (+opt.step || 60) * MIN + 7 * MIN) for (let h = 0; h < P.HR.length; h++) { const { x, u } = N.features(L, h, t); set.push({ t, h, x, u, s: N.simpleX(L, h, t, u), y: [N.outcome(L, h, t)] }); }
  const [tr, tu, te] = split(set), Y = te.map(e => e.y[0]), F = fitSig(tr, tu, N.NF, { epochs: 18 }), pn = F.p(te), pl = lin(tr, tu, te, e => e.s), dd = te.map(e => day(e.t));
  console.log('Ризик: випадків', set.length, '· перевірка з', day(te[0].t), te.length, '· ціль за годину була в', share(Y) + '%');
  const usual = row('як зазвичай (громада + година)', te.map(e => Math.min(.99, Math.max(.005, e.u))), Y), simple = row('звичайне + остання година й 3 години', pl, Y), net = row('мережа', pn, Y), diff = boot(pn, pl, Y, dd);
  console.log('  різниця Brier мережа − простий:', diff);
  const hi = p => { let n = 0, h = 0, us = 0, pr = 0; p.forEach((v, i) => { if (N.high(v, te[i].u)) { n++; h += Y[i]; us += te[i].u; pr += v; } }); return { n, of: Y.length, hit: pct(h / n), usual: pct(us / n), promised: pct(pr / n), found: pct(h / Y.reduce((a, b) => a + b, 0)) }; }; console.log('  «вище, ніж зазвичай»: мережа', JSON.stringify(hi(pn)), 'простий', JSON.stringify(hi(pl)));
  const FA = fitSig(...all85(set), N.NF, { epochs: 18 });
  save('ryzyk', { stat: { at: Date.now(), n: set.length, test: te.length, from: day(te[0].t), to: day(te[te.length - 1].t), rate: share(Y), usual, simple, net, diff, shown: hi(pn), shownSimple: hi(pl) }, cal: FA.cal, net: M.pack(FA.net) });
}
if (which === 'tysha') {
  const N = require('../nets/tysha'), rows = [...new Set(DATA.rows)].sort((a, b) => a - b), id = x => x, t0 = rows[0] + 28 * D, tN = rows[rows.length - 1] - H, set = [], gaps = [];
  for (let i = P.lower(rows, t0, id); i + 1 < rows.length && rows[i] < tN; i++) { const s = rows[i], e = rows[i + 1]; if (e - s < 2 * N.ST) continue; const G = { s, e, k0: set.length };
    for (let t = s + N.ST; t < e && t - s < D; t += N.ST) { const u = N.usual(rows, t); set.push({ t, x: N.features(rows, s, t, u), u, y: [e <= t + N.ST ? 1 : 0] }); } G.k1 = set.length; gaps.push(G); }
  const a = Math.floor(set.length * 0.65), b = Math.floor(set.length * 0.8), tr = set.slice(0, a), tu = set.slice(a, b), te = set.slice(b), Y = te.map(e => e.y[0]), F = fitSig(tr, tu, N.NF, { h: 12 });
  F.p(set).forEach((p, i) => { set[i].p = p; }); lin(tr, tu, set, e => [M.logit(e.u)]).forEach((p, i) => { set[i].b = p; }); lin(tr, tu, set, e => [M.logit(e.u), e.x[5], e.x[8], e.x[9]]).forEach((p, i) => { set[i].c = p; });
  console.log('Тиша: 10-хвилинок', set.length, '· перевірка з', day(te[0].t)); const usual = row('звичайний темп цієї пори доби', te.map(e => e.b), Y), simple = row('темп + довжина паузи + останні години', te.map(e => e.c), Y), net = row('мережа', te.map(e => e.p), Y), diff = boot(te.map(e => e.p), te.map(e => e.c), Y, te.map(e => day(e.t))), th = {}; console.log('  різниця Brier мережа − простий:', diff);
  const tg = gaps.filter(g => g.k0 >= b), days = (tN - tg[0].s) / D; for (const q of [0.05, 0.02, 0.01]) { th[q] = {}; for (const [nm, k] of [['net', 'p'], ['simple', 'c'], ['usual', 'b']]) { const at = []; for (const g of tg) { let S = 1; for (let i = g.k0; i < g.k1; i++) { S *= 1 - set[i][k]; if (S < q) { at.push((set[i].t + N.ST - g.s) / MIN); break; } } } at.sort((x, y) => x - y); th[q][nm] = { n: at.length, of: tg.length, share: +(at.length / tg.length * 100).toFixed(2), week: +(at.length / days * 7).toFixed(1), min: [at[at.length >> 2], at[at.length >> 1], at[Math.floor(at.length * 0.75)]] }; } console.log('  межа', q, JSON.stringify(th[q])); }
  const FA = fitSig(...all85(set), N.NF, { h: 12 });
  save('tysha', { stat: { at: Date.now(), n: set.length, gaps: tg.length, from: day(te[0].t), to: day(te[te.length - 1].t), usual, simple, net, diff, th }, cal: FA.cal, net: M.pack(FA.net) });
}
if (which === 'chytannia') {
  const N = require('../nets/chytannia'), S = DATA.read.filter(s => s.n).sort((a, b) => a.t - b.t), names = [...new Set(S.map(s => s.n))], c1 = S[Math.floor(S.length * 0.65)].t, c2 = S[Math.floor(S.length * 0.8)].t, X = A => A.map(s => ({ x: N.features(s), y: s.y }));
  const fit = (tr, tu) => { const m = M.newNet(N.NF, 24, N.NC, 'soft'); M.train(m, X(tr), X(tu), { lr: 0.003, epochs: 8, l2: 4e-4 }); const p = tu.map(s => M.forward(m, N.features(s))); return { net: m, cal: M.platt(p.map(q => q[N.top(q)]), p.map((q, i) => N.top(q) === tu[i].y ? 1 : 0)) }; };
  const base = s => s.h2 >= 0 ? s.h2 : s.h1, R = { n: 0, base: 0, net: 0, mv: 0, mvNet: 0, items: [], names: new Set() }, K = +opt.folds || 5, r = M.rng(5), fold = new Map(names.map(n => [n, Math.floor(r() * K)]));
  // назви ділимо на 5 частин: щоразу мережа не бачила ні цих назв, ні цього часу
  for (let k = 0; k < K; k++) { const un = s => fold.get(s.n) === k, un2 = s => fold.get(s.n) === (k + 1) % K, F = fit(S.filter(s => s.t < c1 && !un(s) && !un2(s)), S.filter(s => s.t >= c1 && s.t < c2 && un2(s)));
    for (const s of S) { if (s.t < c2 || !un(s)) continue; const q = N.predict(F, s); R.n++; R.names.add(s.n); const ok = q.h === s.y ? 1 : 0, bk = base(s) === s.y ? 1 : 0; R.net += ok; R.base += bk; if (!bk) { R.mv++; R.mvNet += ok; } R.items.push([M.forward(F.net, N.features(s))[q.h], ok, bk, s.t]); } }
  // чесні відсотки: калібруємо на першій половині перевірки, цифри рахуємо на другій
  R.items.sort((a, b) => a[3] - b[3]); const hf = R.items.length >> 1, cal2 = M.platt(R.items.slice(0, hf).map(i => i[0]), R.items.slice(0, hf).map(i => i[1])); R.items = R.items.slice(hf).map(i => [M.cal(cal2, i[0]), i[1], i[2]]);
  const sh = q => { const x = R.items.filter(i => i[0] >= q); return { n: x.length, share: pct(x.length / R.items.length), hit: pct(x.reduce((a, i) => a + i[1], 0) / x.length), base: pct(x.reduce((a, i) => a + i[2], 0) / x.length), promised: pct(x.reduce((a, i) => a + i[0], 0) / x.length) }; };
  console.log('Читання: рядків', S.length, 'назв', names.length, '· перевірка', R.n, 'рядків,', R.names.size, 'назв, яких мережа не бачила'); console.log('  громада попередньої точки', pct(R.base / R.n) + '%', '· мережа', pct(R.net / R.n) + '%', '· перехід в іншу громаду вгадано', R.mvNet, 'з', R.mv); for (const q of [0.6, 0.7, 0.8, 0.9]) console.log('  впевненість від', q, JSON.stringify(sh(q)));
  const th = +(opt.th || 0.8), n2 = new Set(names.filter(() => r() < 0.15)), FA = fit(S.filter(s => !n2.has(s.n)), S.filter(s => s.t >= c1 && n2.has(s.n)));
  save('chytannia', { th, stat: { at: Date.now(), n: S.length, test: R.n, names: R.names.size, from: day(c2), base: pct(R.base / R.n), net: pct(R.net / R.n), moved: [R.mvNet, R.mv], shown: sh(th) }, cal: cal2, net: M.pack(FA.net) });
}
if (which === 'pomylky') {   // лише FPV: для шахедів канал перелічує села під загрозою, тож «стрибок» там не помилка (перевірено: точність 0–20%)
  const N = require('../nets/pomylky'), S = DATA.snaps.filter(s => s.y != null && s.pts.length > 1 && s.ty === 'fpv').sort((a, b) => a.t - b.t), a = Math.floor(S.length * 0.65), b = Math.floor(S.length * 0.8), te = S.slice(b), lab = s => N.nl(s.pts[s.pts.length - 1].label), r = M.rng(4), fold = new Map();
  for (const s of S) if (!fold.has(lab(s))) fold.set(lab(s), Math.floor(r() * 4));
  const TA = N.tables(S.slice(0, a));
  const X = (A, T, self) => A.map(s => ({ x: N.features(s.ty, s.pts, T, self ? s : null), y: [s.y], w: s.y ? 3 : 1 })), both = A => A.concat(A.map(e => ({ ...e, x: N.blind(e.x) })));
  const fit = (tr, tu) => { const T = N.tables(tr); return { T, ...fitSig(both(X(tr, T, true)), both(X(tu, T)), N.NF, { ens: 3, epochs: 25, l2: 5e-4 }) }; };
  const mem = {}, sv = new Map(); S.forEach((s, i) => { sv.set(s, N.simple(s.ty, s.pts, TA, mem)); N.note(mem, N.cell(s.pts[s.pts.length - 1]), s.y); });   // простий розрахунок іде за часом і знає лише попереднє
  const th = +(opt.th || 0.5), run = (F, set) => { const p = F.p(X(set, F.T)); return set.map((s, i) => ({ y: s.y, p: p[i], v: N.speedScore(s.ty, s.pts, F.T), m: sv.get(s), l: lab(s) })); };
  const sum = (R, f) => { const all = R.filter(e => e.y).length, x = R.filter(f), h = x.filter(e => e.y).length; return { n: x.length, of: R.length, bad: all, hit: x.length ? pct(h / x.length) : null, found: pct(h / all), names: new Set(x.map(e => e.l)).size }; };
  const F = fit(S.slice(0, a), S.slice(a, b)), A = run(F, te), B = []; if (!opt.fast) for (let k = 0; k < 4; k++) { const un = s => fold.get(lab(s)) === k, G = fit(S.slice(0, a).filter(s => !un(s)), S.slice(a, b).filter(s => !un(s))); B.push(...run(G, te.filter(un))); }
  console.log('Помилки FPV: точок', S.length, 'хибних', S.filter(s => s.y).length, '· перевірка з', day(te[0].t), te.length); const st = {};
  for (const [nm, R] of [['known', A], ['unknown', B]]) { if (!R.length) continue; st[nm] = { net: sum(R, e => e.p >= th), speed: sum(R, e => e.v >= N.RULE), simple: sum(R, e => e.m) }; console.log(' ', nm === 'known' ? 'усі назви' : 'назви, яких мережа не бачила', '\n    мережа', JSON.stringify(st[nm].net), '\n    швидкість', JSON.stringify(st[nm].speed), '\n    швидкість + пам’ять про назви', JSON.stringify(st[nm].simple)); }
  for (const q of [0.4, 0.5, 0.6, 0.7]) console.log('  поріг', q, 'усі', JSON.stringify(sum(A, e => e.p >= q)), 'незнайомі', JSON.stringify(sum(B, e => e.p >= q)));
  const FA = fit(...all85(S)); for (const q of Object.values(FA.T.P)) { q.lat = +q.lat.toFixed(4); q.lon = +q.lon.toFixed(4); } for (const q of Object.values(FA.T.A)) { q.lat = +q.lat.toFixed(4); q.lon = +q.lon.toFixed(4); q.s2 = Math.round(q.s2); }
  for (const [k, v] of Object.entries(FA.T.B)) if (v[0] < 2) delete FA.T.B[k];
  for (const [k, v] of Object.entries(mem)) if (v[0] < 2) delete mem[k];
  const pl = S.slice(a).filter(s => sv.get(s)), simpleP = +(pl.filter(s => s.y).length / pl.length).toFixed(2);
  save('pomylky', { th, simpleP, mem, types: ['fpv'], stat: { at: Date.now(), n: S.length, bad: S.filter(x => x.y).length, test: te.length, testBad: A.filter(e => e.y).length, from: day(te[0].t), to: day(te[te.length - 1].t), ...st }, cal: FA.cal, T: FA.T, net: M.pack(FA.net) });
}
