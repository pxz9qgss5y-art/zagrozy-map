'use strict';
// ===================== Мережа читання дописів =====================
// Канал назвав місце, якого карта не знає. Мережа підказує, у якій громаді воно, найімовірніше, є, — за буквами назви
// й за попередніми точками цілі. Точку на карту не ставить і ціль не рухає: лише підказка в картці цілі та в списку невідомих місць.
const M = require('./mlp'), P = require('./podii');
const NH = 512, NF = 35 + NH, NC = P.HR.length;
const VAGUE = new Set(['місто', 'громада', 'центр', 'центр громади (приблизно)', 'водосховище']);
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % NH; };
// назва без часу, значків, «с.», «сел.» і дужок
const clean = s => String(s || '').replace(/^[^\p{L}\p{N}«"]+/u, '').replace(/^\d{1,2}[:.]\d{2}\s*[-–—:]?\s*/, '').replace(/\([^)]*\)/g, ' ').replace(/^(с|сел|смт|м)\.\s*/i, '').replace(/[’`ʼ]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
// s = {n — назва, g — 0 шахед / 1 FPV, h1 — громада попередньої точки, h2 — попередньої точної точки, h0 — першої точки, dt — хвилин від попередньої, lat, lon — попередня точка}
function features(s, names = true) {
  const x = []; if (s.h1 >= 0) x.push([s.h1, 1]); if (s.h2 >= 0) x.push([10 + s.h2, 1]); if (s.h0 >= 0) x.push([20 + s.h0, 1]);
  x.push([30 + s.g, 1], [32, Math.log1p(Math.max(0, Math.min(120, s.dt || 0))) / 3]); if (s.lat != null) x.push([33, (s.lat - 47.6) * 8], [34, (s.lon - 34.4) * 3]);
  if (names && s.n) { const w = '^' + s.n + '$', m = new Map(); for (let k = 2; k <= 4; k++) for (let i = 0; i + k <= w.length; i++) { const h = 35 + hash(w.slice(i, i + k)); m.set(h, (m.get(h) || 0) + 1); } const q = 1 / Math.sqrt(m.size || 1); for (const [k, v] of m) x.push([k, v * q]); }
  return x; }
const top = p => { let b = 0; for (let j = 1; j < p.length; j++) if (p[j] > p[b]) b = j; return b; };
function predict(m, s) { const p = M.forward(m.net, features(s)), k = top(p); return { h: k, p: M.cal(m.cal, p[k]) }; }
module.exports = { NF, NC, VAGUE, clean, features, top, predict };
