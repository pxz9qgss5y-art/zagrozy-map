'use strict';
// Штучний журнал цілей у форматі /api/replay — для тестів і для перевірки інструмента оцінки, поки немає справжнього.
// Закономірності навмисне такі, яких лічильник переходів не бачить: шахеди з заходу й зі сходу сходяться в одній точці
// й далі розходяться кожен у свій бік (вирішує, звідки прилетів), FPV з різних кінців набережної летять у різні боки.
const path = require('path');
const C = require('../course');
const loc = require(path.join(__dirname, '..', 'local.json'));
function rnd(seed) { let a = seed >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; }
const PL = Object.entries(loc.points).map(([k, v]) => ({ label: k.replace(' | ', ', '), lat: v[0], lon: v[1] }));
const nearest = (p, max) => { let b = null, bd = max; for (const q of PL) { const d = C.km(p, q); if (d < bd) { bd = d; b = q; } } return b; };
const cell = p => { const i = Math.round(p.lat / 0.027), j = Math.round(p.lon / 0.04); return { label: 'Квадрат ' + i + '-' + j, lat: i * 0.027, lon: j * 0.04 }; };
// хвиля: кілька шахедів за ~40 хв заходять з одного боку й летять до однієї цілі; цілі хвиль — випадкові (з точки збору — у три боки)
const GOALS = [{ lat: 47.72, lon: 34.62 }, { lat: 47.70, lon: 34.02 }, { lat: 47.80, lon: 34.30 }];
function shahed(r, i, t0, wave) {
  const west = wave ? wave.west : r() < 0.5, J = { lat: 47.60, lon: 34.30 };
  let p = { lat: 47.30 + r() * 0.03, lon: west ? 33.95 + r() * 0.08 : 34.62 + r() * 0.08 }, t = t0;
  const goal = wave ? wave.goal : (west ? GOALS[0] : GOALS[1]), pts = []; let passed = false, last = null;
  for (let k = 0; k < 40; k++) {
    const tgt = passed ? goal : J; if (C.km(p, J) < 3) passed = true; if (passed && C.km(p, goal) < 3) break;
    const b = C.brg(p, tgt) + (r() - 0.5) * 16, d = 2 + r() * 1.5; p = C.dest(p, b, d); t += d / 170 * 3600e3;
    const c = cell(p); if (!last || last.label !== c.label) { if (r() < 0.75) pts.push({ ...c, t: Math.round(t), acc: 'село' }); last = c; }
  }
  return { id: 'sim-s' + i, type: 'drone', status: 'ended', t: pts.length ? pts[pts.length - 1].t : t0, pts };
}
function fpv(r, i, t0) {
  const start = PL.filter(q => q.lat < 47.565), s0 = start[Math.floor(r() * start.length)];
  let p = { lat: s0.lat, lon: s0.lon }, t = t0; const west = p.lon < 34.40, base = west ? 35 : 320, pts = [{ label: s0.label, lat: s0.lat, lon: s0.lon, t, acc: 'вулиця' }];
  for (let k = 0; k < 7; k++) {
    const d = 0.5 + r() * 0.9; p = C.dest(p, base + (r() - 0.5) * 40, d); t += d / 55 * 3600e3;
    const q = nearest(p, 0.6); if (q && q.label !== pts[pts.length - 1].label && r() < 0.8) { pts.push({ label: q.label, lat: q.lat, lon: q.lon, t: Math.round(t), acc: 'вулиця' }); p = { lat: q.lat, lon: q.lon }; }
  }
  return { id: 'sim-f' + i, type: 'fpv', status: 'ended', t: pts[pts.length - 1].t, pts };
}
function simReplay(n = 120, seed = 3, t0 = Date.UTC(2026, 11, 18), o = {}) {
  const r = rnd(seed), out = [];
  if (o.waves) {   // шахеди хвилями по 4–8, FPV окремо
    let i = 0; while (i < n) { const tw = t0 + Math.floor(r() * 72 * 3600e3), w = { west: r() < 0.5, goal: GOALS[Math.floor(r() * 3)] }, k = 4 + Math.floor(r() * 5);
      for (let j = 0; j < k && i < n; j++, i++) { out.push(shahed(r, i, tw + Math.floor(r() * 40 * 60000), w)); out.push(fpv(r, i, t0 + Math.floor(r() * 72 * 3600e3))); } }
  } else for (let i = 0; i < n; i++) { const t = t0 + Math.floor(r() * 72 * 3600e3); out.push(shahed(r, i, t), fpv(r, i, t + 600e3)); }
  return out.filter(e => e.pts.length >= 2);
}
module.exports = { simReplay };
if (require.main === module) process.stdout.write(JSON.stringify(simReplay(+process.argv[2] || 120, 3, undefined, { waves: process.argv[3] === 'waves' })));
