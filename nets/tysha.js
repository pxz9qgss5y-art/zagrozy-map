'use strict';
// ===================== Мережа тиші =====================
// Чи канали мовчать довше, ніж буває о цій порі. Незвична тиша — привід не довіряти порожній карті, а не ознака спокою.
// Для кожних 10 хв мовчання мережа оцінює, чи мав би вже прийти новий рядок; якщо така пауза буває рідше ніж в 1 випадку з 50 — попереджаємо.
const M = require('./mlp'), P = require('./podii');
const ST = 10 * P.MIN, NF = 13, id = x => x, LIM = 0.02;
const cnt = (rows, a, b) => P.lower(rows, b, id) - P.lower(rows, a, id);   // rows — упорядкований список часів рядків каналу
const UC = new Map();
function usual(rows, t) {   // частка таких самих 10-хвилинок за 28 днів, коли канал щось писав
  const k = Math.floor(t / ST), c = UC.get(k); if (c && c.n === rows.length && c.r === rows) return c.v;
  let s = 0, w = 0; for (let d = 1; d <= 28; d++) for (const sh of [-20, -10, 0, 10, 20]) { const a = k * ST - d * P.D + sh * P.MIN; if (rows[0] > a) continue; w++; if (cnt(rows, a, a + ST) > 0) s++; }
  const v = (s + 1) / (w + 2); if (UC.size > 3000) UC.clear(); UC.set(k, { n: rows.length, r: rows, v }); return v; }
function features(rows, s, t, u = usual(rows, t)) {   // s — час останнього рядка, t — «зараз»
  const a = P.kyivH(t) * Math.PI / 12, g = (t - s) / P.MIN;
  return Float64Array.of(Math.sin(a), Math.cos(a), Math.sin(2 * a), Math.cos(2 * a), P.sun(t) / 40, Math.log1p(g) / 5, Math.min(3, g / 60) / 3, M.logit(u) / 3,
    Math.log1p(cnt(rows, s - P.H, s + 1)) / 3, Math.log1p(cnt(rows, s - 3 * P.H, s + 1)) / 4, Math.log1p(cnt(rows, s - 12 * P.H, s + 1)) / 5, Math.log1p(cnt(rows, t - P.D, t)) / 6, Math.log1p(cnt(rows, t - 7 * P.D, t) / 7) / 6); }
// як часто буває така довга пауза (1 — звичайна, 0,02 — раз на п’ятдесят)
function rarity(m, rows, now) { if (!rows.length) return null; const s = rows[rows.length - 1]; let S = 1; if (now - s > P.D) return { s, S: 0, min: (now - s) / P.MIN };
  for (let t = s + ST; t + ST <= now; t += ST) S *= 1 - M.cal(m.cal, M.forward(m.net, features(rows, s, t))[0]); return { s, S, min: Math.round((now - s) / P.MIN) }; }
module.exports = { ST, NF, LIM, cnt, usual, features, rarity };
