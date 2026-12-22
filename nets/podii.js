'use strict';
// Спільний журнал подій для мереж хвиль, ризику й тиші: коли й у якій громаді з'являлись цілі.
// Подія — [час початку (мс), тип (0 — шахед, 1 — FPV, 2 — інші БпЛА, 3 — артобстріл), номер громади]. Назв місць і координат тут немає.
const HR = ['Нікопольська МТГ', 'Марганецька МТГ', 'Покровська МТГ', 'Покровська СТГ', 'Червоногригорівська СТГ', 'Мирівська СТГ', 'Томаківська СТГ', 'Грушівська СТГ', 'Зеленодольська МТГ', 'Нововоронцовська СТГ'];
const MIN = 60000, H = 3600e3, D = 864e5;
const TY = t => t === 'drone' ? 0 : t === 'fpv' ? 1 : t === 'arty' ? 3 : 2;
// київський час: літній (UTC+3) з останньої неділі березня до останньої неділі жовтня
const lastSun = (y, m) => { const d = new Date(Date.UTC(y, m + 1, 0)); return Date.UTC(y, m, d.getUTCDate() - d.getUTCDay(), 1); };
const DST = new Map();
const kyivOff = t => { const y = new Date(t).getUTCFullYear(); let a = DST.get(y); if (!a) DST.set(y, a = [lastSun(y, 2), lastSun(y, 9)]); return t >= a[0] && t < a[1] ? 3 : 2; };
const kyivH = t => ((t / H) + kyivOff(t)) % 24;
// висота сонця над Нікополем, градуси (день чи ніч)
function sun(t) { const R = Math.PI / 180, D0 = t / D - 10957.5, g = (357.529 + 0.98560028 * D0) * R, q = 280.459 + 0.98564736 * D0, L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = (23.439 - 0.00000036 * D0) * R;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), gm = (18.697374558 + 24.06570982441908 * D0) % 24, ha = (gm * 15 + 34.4) * R - ra, la = 47.57 * R;
  return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) / R; }
// номер громади для точки: за межами громад (list: [{key, lines, centre: {lat, lon}}]), а якщо точка поза ними (берег, вода) — найближчий центр до 12 км
function hromOf(p, list) {
  for (const a of list) if (a.lines) { let c = 0; for (const ln of a.lines) for (let i = 1; i < ln.length; i++) { const u = ln[i - 1], v = ln[i]; if ((u[0] > p.lat) !== (v[0] > p.lat) && p.lon < u[1] + (p.lat - u[0]) / (v[0] - u[0]) * (v[1] - u[1])) c++; } if (c % 2) return HR.indexOf(a.key); }
  let b = -1, d = 12; const k = Math.PI / 180; for (const a of list) if (a.centre) { const x = 6371 * k * Math.hypot((a.centre.lon - p.lon) * Math.cos(p.lat * k), a.centre.lat - p.lat); if (x < d) { d = x; b = HR.indexOf(a.key); } } return b; }
// перший номер події з часом ≥ t у впорядкованому списку
const lower = (a, t, f = x => x[0]) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (f(a[m]) < t) lo = m + 1; else hi = m; } return lo; };

// Журнал із швидким підрахунком: скільки подій типу g у громаді h за проміжок [a, b)
class Log {
  constructor(ev = []) { this.set(ev); }
  set(ev) { this.ev = ev.slice().sort((a, b) => a[0] - b[0]); this.ix = {}; for (const e of this.ev) this._put(e); }
  _put(e) { for (const k of [e[1] + ':' + e[2], e[1] + ':*', '*:' + e[2], '*:*']) { if (k[0] === '*' && e[1] === 3) continue; (this.ix[k] || (this.ix[k] = [])).push(e[0]); } }   // «*» — усі БпЛА без артобстрілів
  add(e) { const l = this.ev[this.ev.length - 1]; if (l && e[0] < l[0]) { this.ev.push(e); this.set(this.ev); } else { this.ev.push(e); this._put(e); } }
  list(g, h) { return this.ix[(g == null ? '*' : g) + ':' + (h == null ? '*' : h)] || []; }
  n(g, h, a, b) { const l = this.list(g, h), f = x => x; return lower(l, b, f) - lower(l, a, f); }
  since(g, h, t) { const l = this.list(g, h), i = lower(l, t + 1, x => x) - 1; return i < 0 ? 30 * D : t - l[i]; }   // скільки минуло від останньої події
}
// «Як зазвичай»: частка минулих днів (до 28), коли в цю пору доби за W хв після такої хвилини з'являлась ціль; згладжено до середньої
function usual(L, g, h, t, W, days = 28) {
  let s = 0, w = 0; const off = kyivOff(t);
  for (let d = 1; d <= days; d++) for (const sh of [-30, 0, 30]) { let a = t - d * D + sh * MIN; a += (off - kyivOff(a)) * H; const k = Math.exp(-d / 14); if (L.n(g, h, a, a + W) > 0) s += k; w += k; }
  const day = L.n(g, h, t - 7 * D, t) / 7, p0 = 1 - Math.exp(-day * W / D);   // запасне значення — середня частота за тиждень
  return (s + 6 * p0) / (w + 6);
}
const NB = 26;   // спільні ознаки
function base(L, g, h, t, W) {
  const x = new Float64Array(NB), a = kyivH(t) * Math.PI / 12, lg = v => Math.log1p(v), o = g === 1 ? 0 : 1;
  x[0] = Math.sin(a); x[1] = Math.cos(a); x[2] = Math.sin(2 * a); x[3] = Math.cos(2 * a); x[4] = Math.max(-1, Math.min(1, sun(t) / 20));
  const wins = [10, 30, 60, 180, 720];
  wins.forEach((m, i) => { x[5 + i] = lg(L.n(g, h, t - m * MIN, t + 1)) / 1.5; x[10 + i] = lg(L.n(g, null, t - m * MIN, t + 1)) / 2.5; });
  x[15] = lg(L.since(g, h, t) / MIN) / 6; x[16] = lg(L.since(g, null, t) / MIN) / 5;
  const d1 = L.n(g, h, t - D, t), d7 = L.n(g, h, t - 7 * D, t) / 7, D1 = L.n(g, null, t - D, t), D7 = L.n(g, null, t - 7 * D, t) / 7;
  x[17] = lg(d1) / 3; x[18] = lg(d7) / 3; x[19] = lg(D1) / 4.5 - lg(D7) / 4.5; x[20] = lg(D7) / 4.5;
  x[21] = lg(L.n(o, null, t - H, t + 1)); x[22] = lg(L.n(3, h, t - H, t + 1)); x[23] = lg(L.n(3, null, t - 3 * H, t + 1)) / 2;
  const u = usual(L, g, h, t, W); x[24] = Math.max(-1.6, Math.min(1.6, Math.log((u + 0.01) / (1.01 - u)) / 3)); x[25] = L.n(g, h, t - 20 * MIN, t + 1) > 0 ? 1 : 0;
  return { x, u };
}
module.exports = { hromOf, HR, MIN, H, D, TY, kyivOff, kyivH, sun, lower, Log, usual, base, NB };
