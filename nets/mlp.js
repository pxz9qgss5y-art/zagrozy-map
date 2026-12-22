'use strict';
// Мала нейромережа (один прихований шар, вихід — імовірності) для допоміжних мереж карти. Без бібліотек.
// Мережа курсу (course.js) має свою будову й цим файлом не користується: ваги, стан і навчання повністю окремі.
//   kind 'sig'  — незалежні «так/ні» (кожен вихід — своя ймовірність);
//   kind 'soft' — один варіант з кількох (сума ймовірностей = 1).
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const sig = z => 1 / (1 + Math.exp(-Math.max(-40, Math.min(40, z))));
const logit = p => { const q = Math.min(0.9995, Math.max(0.0005, p)); return Math.log(q / (1 - q)); };

// n — входів, h — прихованих (0 — без прихованого шару, тобто звичайна логістична регресія), k — виходів
function newNet(n, h, k, kind = 'sig', seed = 7) {
  const r = rng(seed), mk = (a, b) => { const s = Math.sqrt(6 / (a + b)), W = new Float64Array(a * b); for (let i = 0; i < W.length; i++) W[i] = (r() * 2 - 1) * s; return W; };
  return h ? { n, h, k, kind, W1: mk(n, h), b1: new Float64Array(h), W2: mk(h, k), b2: new Float64Array(k) }
    : { n, h: 0, k, kind, W2: new Float64Array(n * k), b2: new Float64Array(k) };
}
// x — звичайний масив чисел або розріджений [[номер, значення], …]
const sparse = x => x.length > 0 && Array.isArray(x[0]);
function hidden(net, x) {
  const a = new Float64Array(net.h), { n, h, W1, b1 } = net;
  if (sparse(x)) { for (let j = 0; j < h; j++) { let s = b1[j]; const o = j * n; for (const [i, v] of x) s += W1[o + i] * v; a[j] = Math.tanh(s); } }
  else for (let j = 0; j < h; j++) { let s = b1[j]; const o = j * n; for (let i = 0; i < n; i++) s += W1[o + i] * x[i]; a[j] = Math.tanh(s); }
  return a;
}
function outOf(net, a) {
  const { k, W2, b2 } = net, m = net.h || net.n, z = new Float64Array(k);
  if (!net.h && sparse(a)) { for (let j = 0; j < k; j++) { let s = b2[j]; const o = j * m; for (const [i, v] of a) s += W2[o + i] * v; z[j] = s; } }
  else for (let j = 0; j < k; j++) { let s = b2[j]; const o = j * m; for (let i = 0; i < m; i++) s += W2[o + i] * a[i]; z[j] = s; }
  if (net.kind === 'soft') { let mx = -Infinity, t = 0; for (const v of z) if (v > mx) mx = v; for (let j = 0; j < k; j++) t += z[j] = Math.exp(z[j] - mx); for (let j = 0; j < k; j++) z[j] /= t; }
  else for (let j = 0; j < k; j++) z[j] = sig(z[j]);
  return z;
}
function forward(net, x) {
  if (net.ens) { let q = null; for (const m of net.ens) { const p = forward(m, x); if (!q) q = p; else for (let j = 0; j < p.length; j++) q[j] += p[j]; } for (let j = 0; j < q.length; j++) q[j] /= net.ens.length; return q; }
  return outOf(net, net.h ? hidden(net, x) : x);
}
// втрата (log loss); y — масив цілей 0/1 для 'sig' (null — цей вихід для прикладу невідомий) або номер класу для 'soft'
function lossOf(net, set) {
  let s = 0, n = 0;
  for (const e of set) { const p = forward(net, e.x); if (net.kind === 'soft') { s -= Math.log(p[e.y] + 1e-9); n++; } else for (let j = 0; j < p.length; j++) { if (e.y[j] == null) continue; s -= e.y[j] ? Math.log(p[j] + 1e-9) : Math.log(1 - p[j] + 1e-9); n++; } }
  return n ? s / n : Infinity;
}
// Навчання: Adam, пакети, рання зупинка на відкладених прикладах va. Приклад: {x, y, w?}
function train(net, tr, va, o = {}) {
  const lr0 = o.lr || 0.004, bs = o.bs || 64, l2 = o.l2 == null ? 1e-4 : o.l2, epochs = o.epochs || 30, patience = o.patience || 4, r = rng(o.seed || 11);
  const P = net.h ? [net.W1, net.b1, net.W2, net.b2] : [net.W2, net.b2], G = P.map(p => new Float64Array(p.length)), M = P.map(p => new Float64Array(p.length)), V = P.map(p => new Float64Array(p.length));
  const [gW1, gb1, gW2, gb2] = net.h ? G : [null, null, G[0], G[1]], { n, h, k } = net, idx = tr.map((_, i) => i);
  let step = 0, best = Infinity, keep = null, bad = 0, bestEp = 0;
  for (let ep = 0; ep < epochs; ep++) {
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    const lr = lr0 * (ep < 2 ? 1 : 1 / (1 + 0.1 * (ep - 1)));
    for (let s0 = 0; s0 < idx.length; s0 += bs) {
      for (const g of G) g.fill(0);
      const end = Math.min(idx.length, s0 + bs), B = end - s0;
      for (let s = s0; s < end; s++) {
        const e = tr[idx[s]], x = e.x, a = h ? hidden(net, x) : x, p = outOf(net, a), w = e.w == null ? 1 : e.w, d = new Float64Array(k);
        if (net.kind === 'soft') for (let j = 0; j < k; j++) d[j] = w * (p[j] - (j === e.y ? 1 : 0)); else for (let j = 0; j < k; j++) d[j] = e.y[j] == null ? 0 : w * (p[j] - e.y[j]);
        if (h) {
          const da = new Float64Array(h);
          for (let j = 0; j < k; j++) { const dj = d[j]; if (!dj) continue; gb2[j] += dj; const q = j * h; for (let i = 0; i < h; i++) { gW2[q + i] += dj * a[i]; da[i] += net.W2[q + i] * dj; } }
          const sp = sparse(x);
          for (let j = 0; j < h; j++) { const dj = da[j] * (1 - a[j] * a[j]); if (!dj) continue; gb1[j] += dj; const q = j * n; if (sp) for (const [i, v] of x) gW1[q + i] += dj * v; else for (let i = 0; i < n; i++) gW1[q + i] += dj * x[i]; }
        } else { const sp = sparse(x); for (let j = 0; j < k; j++) { const dj = d[j]; if (!dj) continue; gb2[j] += dj; const q = j * n; if (sp) for (const [i, v] of x) gW2[q + i] += dj * v; else for (let i = 0; i < n; i++) gW2[q + i] += dj * x[i]; } }
      }
      step++; const c1 = 1 - Math.pow(0.9, step), c2 = 1 - Math.pow(0.999, step);
      for (let q = 0; q < P.length; q++) { const p = P[q], g = G[q], m = M[q], v = V[q], dec = p === net.b1 || p === net.b2 ? 0 : l2;
        for (let i = 0; i < p.length; i++) { const gr = g[i] / B + dec * p[i]; m[i] = 0.9 * m[i] + 0.1 * gr; v[i] = 0.999 * v[i] + 0.001 * gr * gr; p[i] -= lr * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8); } }
    }
    const vl = lossOf(net, va && va.length ? va : tr);
    if (vl < best - 1e-5) { best = vl; bad = 0; bestEp = ep; keep = P.map(p => Float64Array.from(p)); } else if (++bad >= patience) break;
  }
  if (keep) P.forEach((p, i) => p.set(keep[i]));
  return { loss: best, ep: bestEp };
}
// ансамбль: кілька мереж з різним початком — середня відповідь стійкіша
function trainEns(K, n, h, k, kind, tr, va, o = {}) { const ens = []; for (let i = 0; i < K; i++) { const m = newNet(n, h, k, kind, (o.seed || 7) + i * 101); train(m, tr, va, { ...o, seed: (o.seed || 11) + i * 31 }); ens.push(m); } return { ens }; }

// ---------- Чесність відсотків: плавне калібрування (Platt) ----------
function platt(P, Y, lam = 2) { const X = P.map(logit); let a = 1, b = 0;
  for (let it = 0; it < 60; it++) { let ga = lam * (a - 1), gb = lam * b, haa = lam, hab = 0, hbb = lam;
    for (let i = 0; i < X.length; i++) { const p = sig(a * X[i] + b), w = p * (1 - p), e = p - Y[i]; ga += e * X[i]; gb += e; haa += w * X[i] * X[i]; hab += w * X[i]; hbb += w; }
    const det = haa * hbb - hab * hab; if (!(det > 1e-12)) break; const da = (hbb * ga - hab * gb) / det, db = (haa * gb - hab * ga) / det; a -= da; b -= db; if (Math.abs(da) + Math.abs(db) < 1e-8) break; }
  return { a: +a.toFixed(4), b: +b.toFixed(4) }; }
const cal = (c, p) => c ? sig(c.a * logit(p) + c.b) : p;

// ---------- Міри якості для порівняння з простим розрахунком ----------
function auc(P, Y) { const ix = P.map((p, i) => i).sort((a, b) => P[a] - P[b]); let r = 0, n1 = 0; for (let i = 0; i < ix.length;) { let j = i; while (j + 1 < ix.length && P[ix[j + 1]] === P[ix[i]]) j++; const rank = (i + j) / 2 + 1; for (let k = i; k <= j; k++) if (Y[ix[k]]) { r += rank; n1++; } i = j + 1; } const n0 = P.length - n1; return n1 && n0 ? (r - n1 * (n1 + 1) / 2) / (n1 * n0) : null; }
const ll = (P, Y) => { let s = 0; for (let i = 0; i < P.length; i++) s -= Y[i] ? Math.log(P[i] + 1e-9) : Math.log(1 - P[i] + 1e-9); return P.length ? s / P.length : null; };
const brier = (P, Y) => { let s = 0; for (let i = 0; i < P.length; i++) s += (P[i] - Y[i]) ** 2; return P.length ? s / P.length : null; };

// ---------- Збереження ваг: округлення до 4 знаків, щоб файл був малим ----------
const arr = a => Array.from(a, x => +x.toFixed(4));
const pack = m => m.ens ? { ens: m.ens.map(pack) } : { n: m.n, h: m.h, k: m.k, kind: m.kind, ...(m.h ? { W1: arr(m.W1), b1: arr(m.b1) } : {}), W2: arr(m.W2), b2: arr(m.b2) };
const unpack = o => o.ens ? { ens: o.ens.map(unpack) } : { n: o.n, h: o.h, k: o.k, kind: o.kind, ...(o.h ? { W1: Float64Array.from(o.W1), b1: Float64Array.from(o.b1) } : {}), W2: Float64Array.from(o.W2), b2: Float64Array.from(o.b2) };
module.exports = { rng, sig, logit, newNet, forward, train, trainEns, lossOf, platt, cal, auc, ll, brier, pack, unpack };
