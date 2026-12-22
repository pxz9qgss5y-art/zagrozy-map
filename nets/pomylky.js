'use strict';
// ===================== Мережа помилок =====================
// Помічає, що карта, найімовірніше, поставила ціль не в тому місці (схожа назва в іншому селі, хибний пошук, «стрибок»).
// Лише позначає місце як сумнівне: ціль не видаляє, не ховає, не зупиняє й курсу не змінює.
// Вчиться на історії каналу «заднім числом»: що карта показала одразу після рядка каналу і чи наступні рядки це підтвердили.
const M = require('./mlp');
const R = Math.PI / 180;
const km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);
const VAGUE = new Set(['місто', 'громада', 'центр', 'центр громади (приблизно)', 'водосховище']);
const ACC = ['точка', 'вулиця', "об'єкт", 'район', 'село', 'місцевість', 'навчено', 'траса', 'пошук', 'неточно'];
const accI = a => { const s = String(a || ''); if (/^пошук/.test(s)) return 8; const i = ACC.indexOf(s); return i < 0 ? 5 : i; };
const nl = s => String(s || '').replace(/\s*\(або.*$/, '').replace(/[’`ʼ]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
const base = l => String(l || '').split(' — ')[0].trim();                         // «Нікополь — від ЛБЗ навпроти: X» → «Нікополь»
const G = t => t === 'drone' ? 0 : t === 'fpv' ? 1 : 2;
const NF = 32;
// ---------- Довідка з історії: де зазвичай буває місце з такою назвою, як часто його спростовували, куди летять із міста/громади ----------
// snaps — приклади {pts, y}: y = 1 — наступні рядки показали, що місце було хибне
function tables(snaps) {
  const P = {}, A = {}, tot = [0, 0];
  for (const s of snaps) {
    const c = s.pts[s.pts.length - 1], k = nl(c.label), p = P[k] || (P[k] = { n: 0, bad: 0, lat: 0, lon: 0, m: 0 });
    if (s.y != null) { p.n++; p.bad += s.y; tot[0]++; tot[1] += s.y; }
    if (!s.y) { p.lat = (p.lat * p.m + c.lat) / (p.m + 1); p.lon = (p.lon * p.m + c.lon) / (p.m + 1); p.m++; }
    if (s.y) continue;
    const f = s.pts.find(q => VAGUE.has(q.acc)); if (f && f !== c) { const a = A[nl(base(f.label))] || (A[nl(base(f.label))] = { n: 0, lat: 0, lon: 0, s2: 0 });
      const d = a.n ? km(a, c) : 0; a.lat = (a.lat * a.n + c.lat) / (a.n + 1); a.lon = (a.lon * a.n + c.lon) / (a.n + 1); a.s2 += d * d; a.n++; }
  }
  return { P, A, rate: tot[0] ? tot[1] / tot[0] : 0.02 };
}
// Ознаки останньої точки маршруту pts = [{lat, lon, t, label, acc}, …]. self — власний внесок прикладу (під час навчання його віднімаємо)
function features(ty, pts, T, self) {
  const x = new Float64Array(NF), n = pts.length, c = pts[n - 1], g = G(ty), p = n > 1 ? pts[n - 2] : null;
  let q = null; for (let i = n - 2; i >= 0; i--) if (!VAGUE.has(pts[i].acc)) { q = pts[i]; break; }
  const v0 = pts.find(z => VAGUE.has(z.acc) && z !== c);
  x[g] = 1; x[3 + accI(c.acc)] = 1;
  const seg = (a, o) => { const d = km(a, c), dt = Math.max(0, (c.t - a.t) / 60000), vm = g === 0 ? 180 : 60, need = d / vm * 60;   // хвилин, щоб долетіти зі звичайною швидкістю
    x[o] = 1; x[o + 1] = Math.log1p(d) / 3; x[o + 2] = Math.min(2, Math.log1p(dt) / 3); x[o + 3] = Math.max(-1.5, Math.min(2.5, Math.log((need + 1) / (dt + 1.5)))); };
  if (q) seg(q, 13);
  if (p && p !== q) seg(p, 17);
  const a = v0 && T.A[nl(base(v0.label))]; if (a && a.n >= 5) { const sd = Math.max(1.5, Math.sqrt(a.s2 / a.n)), d = km(a, c); x[21] = 1; x[22] = Math.log1p(d) / 3; x[23] = Math.min(3, d / sd / 3); }
  const pl = T.P[nl(c.label)]; let pn = pl ? pl.n : 0, pb = pl ? pl.bad : 0; if (self && pl) { pn -= 1; pb -= self.y ? 1 : 0; }
  x[24] = Math.min(2, Math.log1p(Math.max(0, pn)) / 3); x[25] = M.logit((pb + T.rate * 4) / (Math.max(0, pn) + 4)) - M.logit(T.rate); x[25] = Math.max(-2, Math.min(3, x[25] / 2));
  if (pl && pl.m > (self && !self.y ? 1 : 0)) { x[26] = 1; x[27] = Math.min(2, Math.log1p(km(pl, c)) / 2); }   // та сама назва раніше була в іншому місці
  const tw = s => nl(s).split(', ')[1] || ''; if (q) { x[28] = tw(q.label) && tw(c.label) ? (tw(q.label) === tw(c.label) ? 1 : -1) : 0; }
  x[29] = Math.min(1.5, Math.log1p(pts.filter(z => !VAGUE.has(z.acc)).length - 1) / 2);
  x[30] = c.src || /^пошук/.test(c.acc) ? 1 : 0; x[31] = /\(або /.test(c.label || '') ? 1 : 0;
  return x;
}
// Простий розрахунок для порівняння: «стрибок» — далі від попередньої точки (або від названого міста), ніж d0 км
function ruleScore(ty, pts) { const n = pts.length, c = pts[n - 1]; if (n < 2) return 0; const p = pts[n - 2]; return km(p, c); }
// …або за швидкістю: у скільки разів швидше, ніж така ціль може летіти, треба було б летіти
function speedScore(ty, pts) { const n = pts.length, c = pts[n - 1]; if (n < 2) return 0; const p = pts[n - 2], g = G(ty); return km(p, c) / (((c.t - p.t) / 60000 + 1.5) / 60) / [300, 120, 150][g]; }
const score = (m, ty, pts) => M.forward(m.net, features(ty, pts, m.T))[0];
module.exports = { km, VAGUE, nl, base, tables, features, ruleScore, speedScore, score, NF, G };
