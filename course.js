'use strict';
// ===================== Нейромережа ймовірного курсу =====================
// Невелика нейронна мережа (багатошаровий перцептрон 15 → 24 → 24 → 16), написана тут же, без бібліотек.
// Вчиться на підтверджених каналами перельотах: «ціль була тут, перед тим — там, о такій годині; куди вона полетіла далі».
// Видає ймовірність для кожного з 16 напрямків (кожен по 22,5°). Звідси — ймовірний курс і впевненість.
//
// Чесність: модель не вигадує курс там, де не вчилась.
//  • доки підтверджених перельотів замало, модель не навчається зовсім;
//  • навчена модель вважається надійною, лише якщо на відкладених (не показаних їй) перельотах вгадує напрямок
//    краще, ніж просте «летить далі тим самим курсом»;
//  • впевненість зменшується, якщо поруч із ціллю в навчальних даних мало перельотів цього типу.
// Якщо щось із цього не так — курсу немає, і карта рухає ціль по-старому (коротка інерція за останніми точками).

const R = Math.PI / 180, SECT = 16, SW = 360 / SECT;
const km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);
const brg = (a, b) => { const y = Math.sin((b.lon - a.lon) * R) * Math.cos(b.lat * R),
  x = Math.cos(a.lat * R) * Math.sin(b.lat * R) - Math.sin(a.lat * R) * Math.cos(b.lat * R) * Math.cos((b.lon - a.lon) * R); return (Math.atan2(y, x) / R + 360) % 360; };
const dest = (p, b, d) => { const k = d / 6371, la = p.lat * R, lo = p.lon * R, t = b * R;
  const la2 = Math.asin(Math.sin(la) * Math.cos(k) + Math.cos(la) * Math.sin(k) * Math.cos(t));
  const lo2 = lo + Math.atan2(Math.sin(t) * Math.sin(k) * Math.cos(la), Math.cos(k) - Math.sin(la) * Math.sin(la2)); return { lat: la2 / R, lon: lo2 / R }; };
const angD = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

// групи цілей: у шахедів і FPV різні звички, решта БпЛА — окремо
const GROUP = t => t === 'drone' ? 0 : t === 'fpv' ? 1 : 2;
// які цілі вчать модель (ракети, КАБ і обстріли — ні: інша фізика)
const LEARNS = t => !['missile', 'kab', 'arty', 'plane', 'heli'].includes(t);
// найдовший правдоподібний перехід між сусідніми повідомленнями (км) і найдовша пауза (хв)
const HOP = { 0: [40, 30], 1: [15, 15], 2: [20, 20] };
// таке місце не годиться для навчання напрямку: «громада», «місто», «неточно» (кілька варіантів назви).
// «водосховище» лишаємо: це точка на березі навпроти (FPV «від ЛБЗ»), з неї почисляється більшість перельотів FPV.
const COARSE = new Set(['громада', 'місто', 'центр', 'неточно']), COARSE_D = new Set(['громада', 'центр', 'неточно']);
// для шахедів (кроки по 5–20 км) «місто» — достатньо точне місце; для FPV — ні
const coarse = (g, acc) => (g === 0 ? COARSE_D : COARSE).has(acc);

const NIN = 25;
// налаштування мережі (підібрані перевіркою «наперед» на журналі карти; див. tools/eval-course.js)
const CFG = { NH: 24, l2: 1e-4, sigma: 0.8, lr: 0.01, rfMs: 90 * 60000, rfKm: 3, drop: [] };
// назва місця для лічильника переходів (повна, з містом і «від ЛБЗ навпроти: …»)
const cleanLabel = s => String(s || '').replace(/\s*\(.*?\)\s*/g, ' ').replace(/[’`ʼ]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
// Таблиця місць каналу (mistsia.csv): новий підпис → назва, під якою мережа вже знає це місце, і точна точка кожного місця.
// Точки місць у вже навченій мережі й у старих перельотах були з попередньої бази — беремо точку з таблиці, назву і навчене не чіпаємо.
let NAMES = {}, PLACES = {};
function setPlaces(list) { NAMES = {}; PLACES = {}; for (const [label, old, lat, lon] of list || []) { const k = cleanLabel(label), o = old ? cleanLabel(old) : k; if (o !== k) NAMES[k] = o; PLACES[o] = { lat, lon }; } }
const atPlace = (lb, v) => { const p = PLACES[lb]; if (p && v) { v.lat = p.lat; v.lon = p.lon; } return v; };
function movePlaces(m) {   // точки місць у навченій мережі
  if (!m) return m;
  for (const T of [m.T, m.X && m.X.T1, m.X && m.X.T2]) for (const a of Object.values(T || {})) for (const [lb, v] of Object.entries(a)) atPlace(lb, v);
  for (const o of (m.X && m.X.Pl) || []) for (const v of o) atPlace(v.lb, v);
  for (const o of (m.pm && m.pm.P) || []) for (const v of o) atPlace(v.lb, v);
  return m;
}
const fixPlace = s => {   // старий переліт: звідки й куди — за точками таблиці
  const a = s && s.h && s.h.length ? PLACES[s.la] : null, b = s && PLACES[s.lb], c = s && s.pa && s.h.length > 1 ? PLACES[s.pa] : null; if (!a && !b && !c) return s;
  const h = s.h.map(q => q.slice()), n = h.length; if (a) { h[n - 1][0] = a.lat; h[n - 1][1] = a.lon; } if (c) { h[n - 2][0] = c.lat; h[n - 2][1] = c.lon; }
  return { ...s, h, ...(b ? { y: [b.lat, b.lon, s.y[2]] } : {}) }; };
const normLabel = s => { const k = cleanLabel(s); return NAMES[k] || k; };   // «Кам’янське» = «Кам'янське»; «(або …)» відкидаємо
// ---------- Ознаки ----------
// hist: до 3 точок {lat, lon, t} від старішої до поточної; box: межі району {S, W, N, E}
// tp: підказка з лічильника переходів «з цього місця зазвичай летять у …» ({brg, share, n}) або null
// rf: «куди щойно летіли інші цілі цієї хвилі поруч» ({brg, R, n}) або null
function features(ty, hist, box, tp, rf) {
  const c = hist[hist.length - 1], g = GROUP(ty), x = new Float64Array(NIN);
  x[g] = 1;
  x[3] = (c.lat - (box.N + box.S) / 2) / ((box.N - box.S) / 2 || 1);
  x[4] = (c.lon - (box.E + box.W) / 2) / ((box.E - box.W) / 2 || 1);
  const hr = (((c.t / 3600e3) + 2) % 24) * 15 * R;   // година за Києвом (зимовий час; година туди-сюди не важить)
  x[5] = Math.sin(hr); x[6] = Math.cos(hr);
  const p = hist[hist.length - 2], pp = hist[hist.length - 3];
  if (p && km(p, c) > 0.1) { const b = brg(p, c) * R, d = km(p, c), dt = Math.max(0, (c.t - p.t) / 60000);
    x[7] = 1; x[8] = Math.sin(b); x[9] = Math.cos(b); x[10] = Math.log1p(d) / 3; x[11] = Math.min(1.5, Math.log1p(dt) / 3); }
  if (p && pp && km(pp, p) > 0.1 && x[7]) { const b = brg(pp, p) * R; x[12] = 1; x[13] = Math.sin(b); x[14] = Math.cos(b); }
  if (tp) { x[15] = 1; x[16] = Math.sin(tp.brg * R); x[17] = Math.cos(tp.brg * R); x[18] = tp.share; x[19] = Math.min(1.5, Math.log1p(tp.n) / 3); }
  if (rf) { x[20] = 1; x[21] = Math.sin(rf.brg * R); x[22] = Math.cos(rf.brg * R); x[23] = rf.R; x[24] = Math.min(1.5, Math.log1p(rf.n) / 2); }
  for (const i of CFG.drop) x[i] = 0;   // для перевірки: вимкнути групу ознак
  return x;
}
const sectorOf = b => Math.round(((b % 360) + 360) % 360 / SW) % SECT;

// ---------- Випадкові числа з зерном: однакові результати при однакових даних ----------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- Мережа ----------
function newNet(seed = 7) {
  const r = rng(seed), sizes = [NIN, CFG.NH, CFG.NH, SECT], L = [];
  for (let i = 0; i < 3; i++) { const n = sizes[i], m = sizes[i + 1], s = Math.sqrt(6 / (n + m)), W = new Float64Array(n * m), b = new Float64Array(m);
    for (let k = 0; k < W.length; k++) W[k] = (r() * 2 - 1) * s; L.push({ n, m, W, b }); }
  return { L };
}
// ансамбль: кілька мереж з різним початком навчання, відповідь — середнє (стабільніше й чесніша впевненість)
function forward(net, x, keep) {
  if (net.ens) { const q = new Float64Array(SECT); for (const m of net.ens) { const p = forward(m, x); for (let j = 0; j < SECT; j++) q[j] += p[j] / net.ens.length; } return q; }
  let a = x; const acts = [x];
  for (let i = 0; i < net.L.length; i++) { const { n, m, W, b } = net.L[i], z = new Float64Array(m);
    for (let j = 0; j < m; j++) { let s = b[j]; const o = j * n; for (let k = 0; k < n; k++) s += W[o + k] * a[k]; z[j] = s; }
    if (i < net.L.length - 1) for (let j = 0; j < m; j++) z[j] = Math.tanh(z[j]);
    else { let mx = -Infinity; for (let j = 0; j < m; j++) mx = Math.max(mx, z[j]); let s = 0; for (let j = 0; j < m; j++) { z[j] = Math.exp(z[j] - mx); s += z[j]; } for (let j = 0; j < m; j++) z[j] /= s; }
    a = z; if (keep) acts.push(z); }
  return keep ? acts : a;
}
// м'яка мітка: правильний сектор і трохи сусідніх (напрямок у каналах приблизний)
function softTarget(y) { const q = new Float64Array(SECT); let s = 0;
  for (let j = 0; j < SECT; j++) { const d = Math.min(Math.abs(j - y), SECT - Math.abs(j - y)); q[j] = Math.exp(-d * d / (2 * CFG.sigma * CFG.sigma)); s += q[j]; }
  for (let j = 0; j < SECT; j++) q[j] /= s; return q; }

// Навчання: Adam, пакети по 32, рання зупинка за втратою на відкладених даних.
// Генератор віддає керування після кожного шматка роботи — сервер не «зависає» під час навчання.
function* trainSteps(net, tr, va, o = {}) {
  const lr = o.lr || CFG.lr, epochs = o.epochs || 40, bs = 32, l2 = CFG.l2, r = rng(o.seed || 11);
  const grads = net.L.map(l => ({ W: new Float64Array(l.W.length), b: new Float64Array(l.b.length) }));
  const mom = net.L.map(l => ({ mW: new Float64Array(l.W.length), vW: new Float64Array(l.W.length), mb: new Float64Array(l.b.length), vb: new Float64Array(l.b.length) }));
  let step = 0, best = Infinity, bestW = null, bad = 0, work = 0, bestEp = 0;
  const idx = tr.map((_, i) => i);
  for (let ep = 0; ep < epochs; ep++) {
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    for (let s0 = 0; s0 < idx.length; s0 += bs) {
      for (const g of grads) { g.W.fill(0); g.b.fill(0); }
      const end = Math.min(idx.length, s0 + bs);
      for (let s = s0; s < end; s++) {
        const smp = tr[idx[s]], acts = forward(net, smp.x, true), q = smp.q || (smp.q = softTarget(smp.y));
        let d = new Float64Array(SECT); const out = acts[acts.length - 1];
        for (let j = 0; j < SECT; j++) d[j] = out[j] - q[j];
        for (let i = net.L.length - 1; i >= 0; i--) {
          const { n, m, W } = net.L[i], a = acts[i], g = grads[i], dn = new Float64Array(n);
          for (let j = 0; j < m; j++) { const dj = d[j]; if (!dj) continue; g.b[j] += dj; const o2 = j * n; for (let k = 0; k < n; k++) { g.W[o2 + k] += dj * a[k]; dn[k] += W[o2 + k] * dj; } }
          if (i > 0) for (let k = 0; k < n; k++) dn[k] *= 1 - a[k] * a[k];
          d = dn;
        }
      }
      step++; const B = end - s0, c1 = 1 - Math.pow(0.9, step), c2 = 1 - Math.pow(0.999, step);
      net.L.forEach((l, i) => { const g = grads[i], M = mom[i];
        for (let k = 0; k < l.W.length; k++) { const gr = g.W[k] / B + l2 * l.W[k]; M.mW[k] = 0.9 * M.mW[k] + 0.1 * gr; M.vW[k] = 0.999 * M.vW[k] + 0.001 * gr * gr; l.W[k] -= lr * (M.mW[k] / c1) / (Math.sqrt(M.vW[k] / c2) + 1e-8); }
        for (let k = 0; k < l.b.length; k++) { const gr = g.b[k] / B; M.mb[k] = 0.9 * M.mb[k] + 0.1 * gr; M.vb[k] = 0.999 * M.vb[k] + 0.001 * gr * gr; l.b[k] -= lr * (M.mb[k] / c1) / (Math.sqrt(M.vb[k] / c2) + 1e-8); } });
      work += B; if (work >= 1500) { work = 0; yield; }
    }
    if (o.fixed) continue;   // остаточне навчання на всіх даних: кількість епох уже відома з перевірки
    const vl = loss(net, va.length ? va : tr);
    if (vl < best - 1e-4) { best = vl; bad = 0; bestEp = ep; bestW = net.L.map(l => ({ W: Float64Array.from(l.W), b: Float64Array.from(l.b) })); }
    else if (++bad >= 5) break;
  }
  if (bestW) net.L.forEach((l, i) => { l.W.set(bestW[i].W); l.b.set(bestW[i].b); });
  return { loss: best, ep: bestEp };
}
function loss(net, set) { let s = 0; for (const smp of set) { const p = forward(net, smp.x), q = smp.q || (smp.q = softTarget(smp.y)); for (let j = 0; j < SECT; j++) if (q[j] > 1e-6) s -= q[j] * Math.log(p[j] + 1e-12); } return set.length ? s / set.length : Infinity; }

// розподіл → курс: сектор з найбільшою ймовірністю разом із двома сусідніми
function headingOf(p, k) {
  if (k == null) { k = 0; for (let j = 1; j < SECT; j++) if (p[j] > p[k]) k = j; }
  let sx = 0, sy = 0, mass = 0;
  for (let d = -1; d <= 1; d++) { const j = (k + d + SECT) % SECT; sx += p[j] * Math.sin(j * SW * R); sy += p[j] * Math.cos(j * SW * R); mass += p[j]; }
  return { brg: (Math.atan2(sx, sy) / R + 360) % 360, conf: mass, k };
}
// друга можливість: найімовірніший напрямок щонайменше на 90° від головного (ціль може повернути в інший бік)
function altOf(p, k) { let a = -1; for (let j = 0; j < SECT; j++) { const d = Math.min(Math.abs(j - k), SECT - Math.abs(j - k)); if (d >= 4 && (a < 0 || p[j] > p[a])) a = j; } return a < 0 ? null : headingOf(p, a); }
// суміш: мережа + розподіл з лічильника переходів, частка лічильника a підібрана на перевірці для кожного типу
function mix(pn, td, a) { if (!td || !a) return pn; const q = new Float64Array(SECT); for (let j = 0; j < SECT; j++) q[j] = (1 - a) * pn[j] + a * td[j]; return q; }
// впевненість → частка випадків, коли на перевірці напрямок справді вгадано (±34°): «70%» означає «7 з 10 таких прогнозів справджувались»
const stratum = la => /навпроти/.test(la || '') ? 1 : 0;
// калібрування: кошики за сирою впевненістю → частка влучань; кошик із малою кількістю тягнеться до загальної частки,
// а сусідні кошики вирівнюються так, щоб більша сира впевненість не давала меншої обіцянки (ізотонічно)
function makeCal(items) {
  const P = items.length ? items.filter(x => x.hit).length / items.length : 0.3, k = 4;
  let B = [0, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8].map(lo => ({ lo, n: 0, h: 0 }));
  for (const x of items) { const b = B.filter(q => x.conf >= q.lo).pop(); b.n++; if (x.hit) b.h++; }
  let blocks = B.map(b => ({ lo: [b.lo], n: b.n, w: b.n + k, p: (b.h + k * P) / (b.n + k) }));
  for (let i = 0; i < blocks.length - 1;) { if (blocks[i].p > blocks[i + 1].p) { const a = blocks[i], b = blocks[i + 1];
    blocks.splice(i, 2, { lo: a.lo.concat(b.lo), n: a.n + b.n, w: a.w + b.w, p: (a.p * a.w + b.p * b.w) / (a.w + b.w) }); if (i) i--; } else i++; }
  const out = []; for (const bl of blocks) for (const lo of bl.lo) out.push({ lo, p: +bl.p.toFixed(2), n: bl.n }); return out;
}
// Найменша сира впевненість, з якої прогнози справджувались щонайменше у 85% (не менше 25 прикладів вище порогу).
// null — такого порогу немає: курс із відсотком для цієї групи не показується, лише «Орієнтовно».
const THR_FLOOR = 0.7;
// версія правил навчання: коли правила змінюються (які перельоти вчать, як рахується поріг), сервер одразу перенавчає мережу,
// не чекаючи 200 нових перельотів. 2 — без пар «над водою → над водою» (22.12).
const RULES = 4;   // 4 — з 29.12: мережа місць бачить маршрут цілі й учиться на лічильниках, якими вони були в ту мить; 3 — з 23.12: старти «від ЛБЗ» у вигляді живої карти (без дописаного «навпроти X»)
function thrFor(items, target = 0.85, minN = 25) {
  const a = items.slice().sort((x, y) => y.conf - x.conf); let h = 0, best = null;
  for (let i = 0; i < a.length; i++) { if (a[i].hit) h++; const n = i + 1; if (n >= minN && h / n >= target && (i + 1 === a.length || a[i + 1].conf < a[i].conf)) best = { raw: +a[i].conf.toFixed(4), p: +(h / n).toFixed(2), n }; }
  return best;
}
// Плавне калібрування (Platt): p = σ(a·logit(сирої) + b). Кошики давали сходинки: увесь кошик складних випадків
// перестрибував поріг 50% між донавчаннями, і частка показаного руху FPV скакала з 41% до 65%. Плавна крива зсуває
// лише ті прогнози, що стоять біля самого порогу. Легке тяжіння до a=1, b=0 — щоб на малій вибірці не вигадувати.
function makePlatt(items) {
  const lg = x => { const q = Math.min(0.999, Math.max(0.001, x)); return Math.log(q / (1 - q)); }, X = items.map(x => lg(x.conf)), Y = items.map(x => x.hit ? 1 : 0), lam = 2;
  let a = 1, b = 0;
  for (let it = 0; it < 50; it++) {   // Ньютон для логістичної регресії з одним входом
    let ga = lam * (a - 1), gb = lam * b, haa = lam, hab = 0, hbb = lam;
    for (let i = 0; i < X.length; i++) { const p = 1 / (1 + Math.exp(-(a * X[i] + b))), w = p * (1 - p), e = p - Y[i]; ga += e * X[i]; gb += e; haa += w * X[i] * X[i]; hab += w * X[i]; hbb += w; }
    const det = haa * hbb - hab * hab; if (!(det > 1e-12)) break;
    const da = (hbb * ga - hab * gb) / det, db = (haa * gb - hab * ga) / det; a -= da; b -= db; if (Math.abs(da) + Math.abs(db) < 1e-7) break;
  }
  return { a: +a.toFixed(4), b: +b.toFixed(4), n: items.length };
}
function calib(cal, raw) { if (cal && cal.a != null) { const q = Math.min(0.999, Math.max(0.001, raw)); return 1 / (1 + Math.exp(-(cal.a * Math.log(q / (1 - q)) + cal.b))); }
  if (!cal || !cal.length) return raw; let p = cal[0].p; for (const b of cal) if (raw >= b.lo) p = b.p; return p; }

// ---------- Навчальні приклади з журналу цілей ----------
// Кожен приклад: тип, до 3 точок історії, куди ціль справді полетіла далі (наступна точка з каналу).
// Ключ — за змістом (тип, місце, хвилина): той самий переліт, прочитаний удруге (після перезапуску, з дзеркала), не дублюється.
// Точки, між якими менше 30 с, прийшли з одного допису (сервер розбирає «над водосховищем навпроти: X» на дві точки).
// Такий «переліт» мережа вгадує завжди (назва вже в тексті), тож він лише прикрашав би точність і навчання.
const SAME_POST_MS = 30000, samePost = s => !!(s && s.y && s.y[2] - s.t < SAME_POST_MS);
// Ще два види хибних «перельотів», знайдені розбором промахів FPV над містом (з 100 промахів — 45):
// наступна точка знову над водосховищем («від ЛБЗ…») — це вже новий виліт, а не продовження польоту;
// і «переліт» швидший, ніж ціль може летіти (FPV понад 120 км/год) — це інша ціль, записана до тієї самої.
const VMAX = { 0: 300, 1: 120, 2: 250 }, LAUNCH = /від ЛБЗ|над водосховищем/i;
const OPP = /навпроти/i;
const isLaunch = p => p && (p.acc === 'водосховище' || LAUNCH.test(String(p.label || '')));
// те саме для вже готового прикладу (з кешу сервера чи старого файла історії)
const badPair = s => { if (!s || !s.h || !s.y || !s.h.length) return false; const a = s.h[s.h.length - 1], g = GROUP(s.ty), d = km({ lat: a[0], lon: a[1] }, { lat: s.y[0], lon: s.y[1] }), dt = (s.y[2] - a[2]) / 60000;
  return (LAUNCH.test(s.lb || '') && !(OPP.test(s.la || '') && OPP.test(s.lb || ''))) || d / ((dt + 1) / 60) > VMAX[g]; };   // наступна точка над водою — не переліт, крім «навпроти A → навпроти B» (ціль справді летить над водою вздовж берега)
function samplesFrom(events, o = {}) {
  const out = {};
  for (const e of events) {
    if (!e || !e.pts || e.pts.length < 2 || e.scatter || e.nopos || e.video || !LEARNS(e.type)) continue;
    const g = GROUP(e.type), [hop, gap] = HOP[g];
    const ps = e.pts.filter(p => p && isFinite(p.lat) && isFinite(p.lon) && isFinite(p.t) && !coarse(g, p.acc)).sort((a, b) => a.t - b.t);
    for (let i = 0; i + 1 < ps.length; i++) {
      const a = ps[i], b = ps[i + 1], d = km(a, b), dt = (b.t - a.t) / 60000;
      if (d < 0.3 || d > hop || dt < 0 || dt > gap) continue;
      if (b.t - a.t < SAME_POST_MS) continue;   // обидві точки з одного допису («навпроти: X» і саме X) — це не переліт, а повтор назви
      if (o.clean !== false) {
        if (isLaunch(b) && !(OPP.test(String(a.label || '')) && OPP.test(String(b.label || '')))) continue;   // новий виліт або «від ЛБЗ» → «від ЛБЗ навпроти X»: канал лише уточнив точку над водою; «навпроти A → навпроти B» — справжній переліт над водою
        if (d / ((dt + 1) / 60) > VMAX[g]) continue;                       // інша ціль (час у дописах — до хвилини, тож +1 хв запасу)
      }
      const h = [a];
      for (let j = i - 1; j >= 0 && h.length < 3; j--) { const q = ps[j], n = h[0]; if ((n.t - q.t) / 60000 > gap || km(q, n) > hop) break; if (km(q, n) < 0.1) continue; h.unshift(q); }
      const key = e.type + '|' + a.label + '|' + Math.round(a.t / 60000) + '>' + b.label + '|' + Math.round(b.t / 60000);
      out[key] = { ty: e.type, h: h.map(p => [+p.lat.toFixed(5), +p.lon.toFixed(5), p.t]), y: [+b.lat.toFixed(5), +b.lon.toFixed(5), b.t], t: a.t, la: normLabel(a.label), lb: normLabel(b.label), pa: h.length > 1 ? normLabel(h[h.length - 2].label) : '', ev: String(e.id || '') };
    }
  }
  return out;
}
const histOf = s => s.h.map(([lat, lon, t]) => ({ lat, lon, t }));
const MIN_TRAIN = 60, MIN_VAL = 20, CONF_MIN = 0.45, CELL = 0.05;   // CONF_MIN: показуємо курс, якщо такі прогнози справджувались щонайменше в 45% випадків
const cellKey = (g, lat, lon) => g + ':' + Math.floor(lat / CELL) + ':' + Math.floor(lon / CELL);

// ---------- Лічильник переходів «з місця A летять у B» — і як окрема проста модель для порівняння, і як підказка мережі ----------
function transTable(list) {
  const T = {};
  for (const s of list) { if (!s.la || !s.lb || s.la === s.lb) continue; const g = GROUP(s.ty), k = g + '|' + s.la, a = T[k] || (T[k] = {}), b = a[s.lb] || (a[s.lb] = { n: 0, lat: 0, lon: 0 });
    b.lat = (b.lat * b.n + s.y[0]) / (b.n + 1); b.lon = (b.lon * b.n + s.y[1]) / (b.n + 1); b.n++; }
  return T;
}
// підказка для точки c з назвою la; self — приклад, який не можна рахувати (під час навчання — сам цей переліт)
function transHint(T, ty, la, c, self) {
  const a = T && la && T[GROUP(ty) + '|' + la]; if (!a) return null;
  let tot = 0, best = null, bn = 0;
  for (const [lb, v] of Object.entries(a)) { const n = v.n - (self && self.lb === lb ? 1 : 0); if (n <= 0) continue; tot += n; if (n > bn && km(c, v) > 0.2) { bn = n; best = v; } }
  if (!best || tot < 2) return null;
  return { brg: brg(c, best), share: bn / tot, n: tot, to: best };
}

// повний розподіл напрямків з лічильника (куди і як часто летіли з цього місця)
function transDist(T, ty, la, c, self) {
  const a = T && la && T[GROUP(ty) + '|' + la]; if (!a) return null;
  const q = new Float64Array(SECT); let tot = 0;
  for (const [lb, v] of Object.entries(a)) { const n = v.n - (self && self.lb === lb ? 1 : 0); if (n <= 0 || km(c, v) < 0.2) continue; const st = softTarget(sectorOf(brg(c, v))); for (let j = 0; j < SECT; j++) q[j] += n * st[j]; tot += n; }
  if (tot < 2) return null; for (let j = 0; j < SECT; j++) q[j] /= tot; return q;
}
// ---------- «Хвиля»: шахеди й FPV часто летять групами одним маршрутом. Куди за останні 90 хв полетіли інші цілі того ж типу
// в радіусі 3 км від цього місця — сильна підказка. Беремо лише перельоти, що вже завершились до цього моменту (без підглядання в майбутнє).

function recentFlow(pool, ty, c, t, ev) {
  const g = GROUP(ty); let sx = 0, sy = 0, sw = 0, n = 0;
  for (const s of pool) {
    if (s.t >= t || s.t < t - CFG.rfMs || GROUP(s.ty) !== g || !(s.y[2] <= t)) continue;
    if (ev && (typeof ev === 'string' ? s.ev === ev : ev.has(s.y[0] + '|' + s.y[1] + '|' + s.y[2]))) continue;   // власні перельоти цієї цілі — не «хвиля»
    const a = { lat: s.h[s.h.length - 1][0], lon: s.h[s.h.length - 1][1] }; if (km(a, c) > CFG.rfKm) continue;
    const b = brg(a, { lat: s.y[0], lon: s.y[1] }) * R, w = Math.exp(-(t - s.t) / (40 * 60000)); sx += w * Math.sin(b); sy += w * Math.cos(b); sw += w; n++;
  }
  return n ? { brg: (Math.atan2(sx, sy) / R + 360) % 360, R: Math.hypot(sx, sy) / sw, n } : null;
}
// часове вікно з упорядкованого списку: лише ті, що могли вплинути (останні 90 хв)
function windowOf(sorted, t) { let lo = 0, hi = sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sorted[m].t < t - CFG.rfMs) lo = m + 1; else hi = m; } const out = []; for (let i = lo; i < sorted.length && sorted[i].t < t; i++) out.push(sorted[i]); return out; }
function prep(s, box, T, self, pool) { const h = histOf(s), c = h[h.length - 1], y = { lat: s.y[0], lon: s.y[1] }, sf = self ? s : null, tp = transHint(T, s.ty, s.la, c, sf);
  const dt = s.y[2] ? (s.y[2] - c.t) / 3600e3 : 0, d = km(c, y), rf = pool ? recentFlow(windowOf(pool, s.t), s.ty, c, s.t, s.ev) : null;
  return { rf, x: features(s.ty, h, box, tp, rf), y: sectorOf(brg(c, y)), b: brg(c, y), d, v: dt >= 1 / 60 ? d / dt : null, ty: s.ty, g: GROUP(s.ty), h, c, yp: y, tp, td: transDist(T, s.ty, s.la, c, sf), t: s.t, st: stratum(s.la), la: s.la, lb: s.lb, pa: s.pa, ev: s.ev }; }

// Перевірка якості на перельотах, яких мережа не бачила. Порівнюємо три способи вгадати, куди ціль полетить далі:
//  мережа; «далі тим самим курсом» (за двома останніми точками); лічильник переходів (куди найчастіше летіли з цього місця).
// errX — середня похибка напрямку в градусах; hitX — частка випадків, коли напрямок вгадано з точністю ±34°;
// kmX — середня відстань між вгаданою і справжньою наступною точкою (на тій самій відстані польоту).
// ---------- Наступне місце: не лише напрямок, а конкретна назва ----------
// Кандидати — місця, які канали вже називали наступними (з координатами). Оцінка кандидата:
// ймовірність напрямку від мережі × звичайна довжина кроку для цього типу × як часто туди летять × лічильник переходів звідси.
function placeModel(list) {
  const P = [{}, {}, {}], D = [new Float64Array(12), new Float64Array(12), new Float64Array(12)];
  for (const s of list) { if (!s.lb) continue; const g = GROUP(s.ty), o = P[g][s.lb] || (P[g][s.lb] = { lb: s.lb, lat: 0, lon: 0, n: 0 });
    o.lat = (o.lat * o.n + s.y[0]) / (o.n + 1); o.lon = (o.lon * o.n + s.y[1]) / (o.n + 1); o.n++;
    const c = { lat: s.h[s.h.length - 1][0], lon: s.h[s.h.length - 1][1] }; D[g][dBin(km(c, { lat: s.y[0], lon: s.y[1] }))]++; }
  for (const d of D) { let t = 0; for (let i = 0; i < d.length; i++) { d[i] += 0.5; t += d[i]; } for (let i = 0; i < d.length; i++) d[i] /= t; }
  return { P: P.map(o => Object.values(o)), D };
}
const dBin = d => Math.max(0, Math.min(11, Math.floor(Math.log2(Math.max(0.25, d) / 0.25) * 1.5)));   // кошики довжини кроку: 0,25 км … ~40 км
const dirP = (p, b) => { const x = ((b % 360) + 360) % 360 / SW, j = Math.floor(x) % SECT, f = x - Math.floor(x); return p[j] * (1 - f) + p[(j + 1) % SECT] * f; };
function rankPlaces(pm, T, ty, c, la, p, k = 3) {
  const g = GROUP(ty), tr = la && T && T[g + '|' + la], tot = tr ? Object.values(tr).reduce((a, v) => a + v.n, 0) : 0, out = [];
  for (const q of pm.P[g]) { if (q.lb === la) continue; const d = km(c, q); if (d < 0.2 || d > HOP[g][0]) continue;
    const ts = tr && tr[q.lb] ? tr[q.lb].n / tot : 0;
    out.push({ lb: q.lb, lat: q.lat, lon: q.lon, d, s: dirP(p, brg(c, q)) * pm.D[g][dBin(d)] * Math.sqrt(q.n + 1) * (1 + 4 * ts) }); }
  out.sort((a, b) => b.s - a.s); const S = out.reduce((a, x) => a + x.s, 0) || 1;
  return out.slice(0, k).map(x => ({ ...x, p: x.s / S }));
}
// розподіл «далі тим самим курсом» (для порівняння на рівні місць): вузький пагорб навколо курсу останнього відрізка
const kinDist = b => { const q = new Float64Array(SECT); if (b == null) return q.fill(1 / SECT); return softTarget(sectorOf(b)); };

const evaluate = (...a) => runAll(evaluateSteps(...a));
function* evaluateSteps(net, set, alpha, ctx) { let work = 0;
  const z = () => ({ n: 0, e: 0, hit: 0, km: 0 }), r = { nn: z(), kin: z(), trans: z(), nnK: z(), nnT: z(), wave: z(), nnW: z() };
  const add = (o, hd, s) => { const a = angD(hd, s.b); o.n++; o.e += a; if (a <= 34) o.hit++; o.km += km(dest(s.c, hd, s.d), s.yp); };
  for (const s of set) { if (++work % 200 === 0) yield;
    const hd = headingOf(mix(forward(net, s.x), s.td, alpha ? alpha[s.g] : 0)).brg; add(r.nn, hd, s);
    const p = s.h[s.h.length - 2];
    if (p && km(p, s.c) > 0.1) { add(r.kin, brg(p, s.c), s); add(r.nnK, hd, s); }   // там, де є попередня точка: мережа проти «далі тим самим курсом»
    if (s.tp) { add(r.trans, s.tp.brg, s); add(r.nnT, hd, s); }                       // там, де є лічильник: мережа проти лічильника
    if (s.rf) { add(r.wave, s.rf.brg, s); add(r.nnW, hd, s); }                        // там, де поруч щойно пролітали інші: мережа проти «туди, куди летіли попередні»
  }
  const f = o => o.n ? { n: o.n, err: +(o.e / o.n).toFixed(1), hit: Math.round(o.hit / o.n * 100), km: +(o.km / o.n).toFixed(2) } : { n: 0 };
  const out = { nn: f(r.nn), kin: f(r.kin), nnK: f(r.nnK), trans: f(r.trans), nnT: f(r.nnT), wave: f(r.wave), nnW: f(r.nnW) };
  if (ctx && ctx.pm) {   // наступне місце: чи є справжнє серед 1 / 3 найімовірніших (або в межах 1 км від них)
    const z2 = () => ({ n: 0, t1: 0, t3: 0, a3: 0 }), q = { nn: z2(), kin: z2(), trans: z2() };
    const hitOf = (o, top, s) => { o.n++; const ok = x => x.lb === s.lb || km(x, s.yp) < 1; if (top[0] && ok(top[0])) o.t1++; if (top.some(ok)) o.t3++; if (top[0] && km(top[0], s.yp) < 3) o.a3++; };
    for (const s of set) { if (++work % 100 === 0) yield;
      const p = mix(forward(net, s.x), s.td, alpha ? alpha[s.g] : 0), pp = s.h[s.h.length - 2];
      hitOf(q.nn, rankPlaces(ctx.pm, ctx.T, s.ty, s.c, s.la, p), s);
      hitOf(q.kin, rankPlaces(ctx.pm, null, s.ty, s.c, null, kinDist(pp && km(pp, s.c) > 0.1 ? brg(pp, s.c) : null)), s);
      const tr = ctx.T && ctx.T[s.g + '|' + s.la]; const top = tr ? Object.entries(tr).map(([lb, v]) => ({ lb, lat: v.lat, lon: v.lon, n: v.n })).sort((a, b) => b.n - a.n).slice(0, 3) : [];
      hitOf(q.trans, top, s);
    }
    const g = o => o.n ? { n: o.n, top1: Math.round(o.t1 / o.n * 100), top3: Math.round(o.t3 / o.n * 100), area3km: Math.round(o.a3 / o.n * 100) } : { n: 0 };
    out.place = { nn: g(q.nn), kin: g(q.kin), trans: g(q.trans) };
  }
  return out;
}

// Навчити модель на прикладах {ключ: приклад}. Повертає модель із перевіркою якості або без мережі, якщо даних замало.
// Перевірка чесна за часом: мережа вчиться на старіших 80% перельотів і вгадує новіші 20% (так, як працюватиме насправді — наперед).
// Якщо вона надійна, остаточна мережа вчиться вже на всіх перельотах (стільки ж епох, скільки дала найкращий результат).
// Старт «Громада — від ЛБЗ навпроти: X» карта підписує й ставить навпроти X лише тоді, коли канал уже назвав X: у ту мить, коли треба
// вгадувати, жива карта бачить загальну точку «Громада — від ЛБЗ». Тож мережа вчиться й перевіряється на старті в тому вигляді, у якому
// його бачить жива карта (з 23.12, аудит №7): точка й назва — загальні, з таблиці STARTS (її рахує сервер тим самим розбором дописів).
let STARTS = {};
const setStarts = t => { STARTS = t || {}; };
const OPP_RE = / — (від лбз|над водосховищем) навпроти: /;
function liveView(s0) {
  const s = fixPlace(s0);
  if (!s || !s.h || s.h.length !== 1 || !OPP_RE.test(s.la || '')) return s;
  const pre = s.la.split(' — ')[0], g = STARTS[pre]; if (!g || !isFinite(g.lat)) return s;
  return { ...s, h: [[g.lat, g.lon, s.h[0][2]]], la: normLabel(g.label), live: 1 };
}
const livePrefixes = samples => [...new Set(Object.values(samples).filter(s => s && s.h && s.h.length === 1 && OPP_RE.test(s.la || '')).map(s => s.la.split(' — ')[0]))];
// список → список, з паузою для сервера після кожних 200 (навчання ділить процес із картою: без пауз вона людям не відповідає)
function* mapSteps(list, fn) { const out = []; for (const s of list) { out.push(fn(s)); if (out.length % 200 === 0) yield; } return out; }
const runAll = it => { let r; do r = it.next(); while (!r.done); return r.value; };
function* trainModelSteps(samples, box, o = {}) {
  const full = Object.values(samples).map(liveView).sort((a, b) => a.t - b.t), all = o.fold ? full : full.slice(-(o.max || 8000));   // мережа курсу — на найновіших; лічильники місць — на всіх (перевірка відрізками — на всіх, щоб номери збігались)
  const stat = { n: all.length, at: Date.now() };
  if (all.length < Math.round(MIN_TRAIN * 1.25)) return { net: null, trusted: false, stat: { ...stat, why: 'замало підтверджених перельотів: ' + all.length + ' з ' + Math.round(MIN_TRAIN * 1.25) } };
  // три частини за часом: старіші 70% — навчання; наступні 10% — налаштування (коли зупинити навчання, частка лічильника,
  // калібрування впевненості); найновіші 20% — чесна перевірка, якої мережа й налаштування не бачили
  // o.fold = [i0, i1] — для перевірки «наперед» на кількох відрізках: навчання на всьому до i0 (останні 12% — налаштування), перевірка на [i0, i1)
  const c2 = o.fold ? o.fold[0] : Math.floor(all.length * 0.8), c1 = o.fold ? Math.floor(c2 * 0.88) : Math.floor(all.length * 0.7), old = all.slice(0, c1);
  const pool = o.noWave ? null : all, T0 = transTable(o.noTrans ? [] : old), tr = yield* mapSteps(old, s => prep(s, box, T0, true, pool)), tu = yield* mapSteps(all.slice(c1, c2), s => prep(s, box, T0, false, pool)), va = yield* mapSteps(all.slice(c2, o.fold ? o.fold[1] : all.length).filter(o.testFilter || (() => true)), s => prep(s, box, T0, false, pool));
  const K = o.ens || 2, net = { ens: [] }, eps = [];
  for (let k = 0; k < K; k++) { const m = newNet((o.seed || 7) + k * 101), r = yield* trainSteps(m, tr, tu, { ...o, seed: (o.seed || 11) + k * 31 }); net.ens.push(m); eps.push(r.ep); }
  const res = { ep: eps.sort((a, b) => a - b)[eps.length >> 1] };
  const pn = tu.map(s => forward(net, s.x)), alpha = [0, 0, 0];
  for (let g = 0; g < 3; g++) { const ix = tu.map((s, i) => i).filter(i => tu[i].g === g && tu[i].td); if (ix.length < 8) continue;
    let best = Infinity; for (const a of [0, 0.25, 0.5, 0.75, 1]) { let e = 0; for (const i of ix) e += angD(headingOf(mix(pn[i], tu[i].td, a)).brg, tu[i].b); if (e < best - 1e-9) { best = e; alpha[g] = a; } } }
  const pm0 = placeModel(old), ev = yield* evaluateSteps(net, va, alpha, { pm: pm0, T: T0 });
  // калібрування впевненості на перевірці
  // окремо для «від ЛБЗ навпроти: X» (напрямок відомий з допису — майже завжди вгадано) і для решти: інакше легкі випадки
  // завищують обіцяну впевненість для складних
  const items = [[], []], itG = [0, 1, 2].map(() => [[], []]);
  tu.forEach((s, i) => { const hh = headingOf(mix(pn[i], s.td, alpha[s.g])), it = { conf: hh.conf, hit: angD(hh.brg, s.b) <= 34 }; items[s.st].push(it); itG[s.g][s.st].push(it); });
  // Підпис «Попередній курс · N%» — лише від сирої впевненості, з якої на налаштувальній частині справджувалось щонайменше 85%
  // (запас на зміну маршрутів: на новіших перельотах це дає близько 80%). Решта цілей рухається тим самим напрямком із підписом «Орієнтовно».
  // Для звичайних перельотів поріг не нижчий за 0,7: на чотирьох відрізках осені 2026 сира впевненість від 0,7 справджувалась у 77–86%
  // (поріг, підібраний лише на налаштувальній частині, на новіших перельотах давав і 68%).
  // щонайменше 40 прикладів вище порогу для звичайних (на 28 поріг виходив нестійким), а на найновіших перельотах ще й перевірка «від 80%» (courseOf)
  const thr = itG.map(G => G.map((it, st) => { const mn0 = st === 0 ? 40 : 25, t = thrFor(it, 0.85, mn0); return t && st === 0 && t.raw < THR_FLOOR ? (thrFor(it.filter(x => x.conf >= THR_FLOOR), 0, mn0) || null) : t; }));
  stat.thr = thr.map(G => G.map(t => t ? { raw: t.raw, p: t.p, n: t.n } : null));
  const pooled = makeCal(items[0].concat(items[1])), cal = items.map(it => it.length >= 15 ? makeCal(it) : pooled);
  stat.alpha = alpha; stat.cal = cal.map(c => c.map(b => b.lo + ':' + Math.round(b.p * 100) + '%/' + b.n).join(' ')).join(' | ');
  // що побачили б люди: курс показується лише з впевненістю від CONF_MIN; скільки разів показано і як часто справдилось
  { const d0 = {}; for (const s of tr) { const k = cellKey(s.g, s.c.lat, s.c.lon); d0[k] = (d0[k] || 0) + 1; }
    const near = (g, p) => { const la = Math.floor(p.lat / CELL), lo = Math.floor(p.lon / CELL); let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += d0[g + ':' + (la + i) + ':' + (lo + j)] || 0; return n; };
    const z = () => ({ n: 0, of: 0, hit: 0, promised: 0, ah: 0 }), G = [0, 1, 2].map(() => ({ ...z(), st: [z(), z()] }));
    for (const s of va) { const hh = headingOf(mix(forward(net, s.x), s.td, alpha[s.g])), t = thr[s.g][s.st], q = G[s.g], qs = q.st[s.st], hit = angD(hh.brg, s.b) <= 34;
      q.of++; qs.of++;
      if (!t || hh.conf < t.raw || near(s.g, s.c) < 4) { if (hit) { q.ah++; qs.ah++; } continue; }   // «Орієнтовно» — без відсотка
      q.n++; qs.n++; q.promised += t.p; qs.promised += t.p; if (hit) { q.hit++; qs.hit++; } }
    const f = q => ({ n: q.n, of: q.of, hit: q.n ? Math.round(q.hit / q.n * 100) : null, lo: q.n ? Math.round(wilsonLow(q.hit, q.n) * 100) : null, promised: q.n ? Math.round(q.promised / q.n * 100) : null, approxHit: q.of - q.n ? Math.round(q.ah / (q.of - q.n) * 100) : null });
    stat.shownG = G.map(q => ({ ...f(q), byStratum: q.st.map(f) })); }
  Object.assign(stat, { nTrain: tr.length, nTune: tu.length, nVal: va.length, ep: res.ep, ev, errNN: ev.nnK.err ?? ev.nn.err, errKin: ev.kin.err ?? 90, hitNN: ev.nn.hit, hitKin: ev.kin.hit ?? 0 });
  // Надійність окремо для кожного типу: мережі можна вірити щодо шахедів, але ще не щодо FPV (і навпаки).
  // Тип надійний, якщо на найновіших перельотах (щонайменше 10) мережа точніша за «далі тим самим курсом» там, де є з чим порівняти,
  // а там, де попередньої точки немає (ціль щойно з'явилась), — помітно краща за навмання (у середньому 90°).
  const NAMES = ['шахеди', 'FPV', 'інші БпЛА'], trustG = [false, false, false], whyG = [];
  const evOf = []; for (let g = 0; g < 3; g++) evOf.push(yield* evaluateSteps(net, va.filter(s => s.g === g), alpha, { pm: pm0, T: T0 }));
  stat.evG = [0, 1, 2].map(g => { const sub = va.filter(s => s.g === g), e = evOf[g];
    const first = e.nn.n - (e.nnK.n || 0), firstErr = first > 0 ? (e.nn.err * e.nn.n - (e.nnK.err || 0) * (e.nnK.n || 0)) / first : 0;
    if (sub.length < 10) whyG.push(NAMES[g] + ': замало для перевірки (' + sub.length + ')');
    else if (e.kin.n >= 5 && !(e.nnK.err < e.kin.err - 2)) whyG.push(NAMES[g] + ': не краща за «далі тим самим курсом»');
    else if (first >= 5 && firstErr >= 70) whyG.push(NAMES[g] + ': для нових цілей не краща за навмання');
    else trustG[g] = true;
    return e; });
  // чесно, окремо: звичайні перельоти і «від ЛБЗ навпроти X → X» (там напрямок написаний у самому дописі)
  stat.evGS = [0, 1, 2].map(g => [0, 1].map(st => { const sub = va.filter(s => s.g === g && s.st === st); return sub.length >= 5 ? evaluate(net, sub, alpha) : null; }));
  const trusted = va.length >= MIN_VAL && trustG.some(Boolean);
  stat.trustG = trustG; if (whyG.length) stat.why = whyG.join('; ');
  // «що побачили б люди» — лише для типів, яким курс за напрямком справді показується (раніше сюди потрапляли й шахеди,
  // для яких курс вимкнено, і цифра на сторінці /nejronka обіцяла більше, ніж бачили люди)
  { const sg = (stat.shownG || []).filter((q, g) => trustG[g] && q.n), n = sg.reduce((a, q) => a + q.n, 0);
    stat.shown = { n, of: va.length, hit: n ? Math.round(sg.reduce((a, q) => a + q.hit * q.n, 0) / n) : null, promised: n ? Math.round(sg.reduce((a, q) => a + q.promised * q.n, 0) / n) : null }; }
  if (va.length < MIN_VAL) stat.why = 'замало перельотів для перевірки: ' + va.length + ' з ' + MIN_VAL;
  let fin = net;
  if (trusted && !o.noFinal) {   // остаточна — на всіх даних
    const T = transTable(all), set = yield* mapSteps(all, s => prep(s, box, T, true, all));
    fin = { ens: [] }; for (let k = 0; k < K; k++) { const m = newNet((o.seed || 7) + k * 101); yield* trainSteps(m, set, [], { ...o, seed: (o.seed || 11) + k * 31, epochs: res.ep + 1, fixed: true }); fin.ens.push(m); }
    const out = finish(fin, trusted, stat, set, T, box, alpha, cal, trustG); out.thr = thr; out.rules = RULES;
    Object.assign(out, yield* trainPlacesSteps(full, o, stat)); return out;
  }
  const out = finish(fin, trusted, stat, tr.concat(tu, va), T0, box, alpha, cal, trustG); out.thr = thr; out.rules = RULES;
  Object.assign(out, yield* trainPlacesSteps(full, o, stat)); return out;
}
// хвиля для місць: куди за останні 90 хв полетіли інші цілі цього типу з точок у радіусі 3 км (лише ті, що вже долетіли)
function waveFrom(pool, ty, c, t, ev) {
  const g = GROUP(ty), out = [];
  for (const s of windowOf(pool, t)) { if (GROUP(s.ty) !== g || !(s.y[2] <= t) || !s.lb) continue;
    if (ev && (typeof ev === 'string' ? s.ev === ev : ev.has(s.y[0] + '|' + s.y[1] + '|' + s.y[2]))) continue;
    const a = { lat: s.h[s.h.length - 1][0], lon: s.h[s.h.length - 1][1] }; if (km(a, c) > CFG.rfKm) continue;
    out.push({ lb: s.lb, lat: s.y[0], lon: s.y[1], w: Math.exp(-(t - s.t) / (40 * 60000)) }); }
  return out;
}
const sq = (s, pool, self) => { const c = { lat: s.h[s.h.length - 1][0], lon: s.h[s.h.length - 1][1] }; return { ty: s.ty, c, la: s.la || '', pa: s.pa || '', p: null, wave: waveFrom(pool, s.ty, c, s.t, s.ev), h: histOf(s), self: self ? s : null }; };
// PLACE_SHOW — запас над 50%: прогнози біля межі між донавчаннями то вмикались, то вимикались усі разом. На чистих перельотах
// (без нових вильотів і неможливих стрибків) при 55% частка показаного руху FPV скакала 67–90%, при 65% — 34–39%, справджується 94–96%
const PLACE_SHOW = 0.65;
// чи можна вести значок прямо до місця: moveP[g] — [звичайні, «навпроти»]; стара модель (одне значення на тип) — лише «навпроти»
// нижня межа 95% довірчого інтервалу Вілсона для частки k з n
function wilsonLow(k, n) { if (!n) return 0; const z = 1.96, p = k / n, d = 1 + z * z / n; return (p + z * z / (2 * n) - z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d; }
const PCT_LOW = 0.8;
const moveOK0 = (m, g, st) => !m.moveP ? st === 1 : Array.isArray(m.moveP[g]) ? !!m.moveP[g][st] : !!m.moveP[g] && st === 1;
// і нижня межа точності (Вілсон, 95%) таких рухів на найновіших перельотах не нижча 80% — те саме правило, що й для відсотка курсу;
// діє й на вже навчену мережу (за її stat.places), без перенавчання. Мережа без такої статистики — як раніше.
const placeB = (m, g, st) => { const P = m.stat && m.stat.places && m.stat.places[g], b = P && P.rk && P.rk.byStratum && P.rk.byStratum[st]; return P && P.rk ? (b || { shown: 0 }) : null; };
const moveLo = b => b && b.shown && b.shownHit != null ? wilsonLow(Math.round(b.shownHit * b.shown / 100), b.shown) : 0;
const moveOK = (m, g, st) => { if (!moveOK0(m, g, st)) return false; const b = placeB(m, g, st); return !b || moveLo(b) >= PCT_LOW; };
const PLACE_MIN = 0.8;   // рух до наступного місця показуємо, якщо такі прогнози справджувались щонайменше у 80% випадків
// Навчання ранжувальника місць з тією ж чесною перевіркою за часом (70% навчання / 10% налаштування / 20% перевірка),
// порівняння з лічильником переходів; остаточний ранжувальник — на всіх даних.
function* trainPlacesSteps(all, o, stat) {
  const fold = o.fold, c2 = fold ? fold[0] : Math.floor(all.length * 0.8), c1 = fold ? Math.floor(c2 * 0.88) : Math.floor(all.length * 0.7);
  const old = all.slice(0, c1), tu = all.slice(c1, c2), va = all.slice(c2, fold ? fold[1] : all.length).filter(o.testFilter || (() => true));
  const item = (X, s, self) => { const cands = candidates(X, sq(s, all, self)); return { s, cands, y: cands.findIndex(c => c.lb === s.lb) }; };
  // налаштування й перевірка — по одному перельоту: разом їхні кандидати займали понад 100 МБ, а на сервері пам'яті 512 МБ
  // Після кожних 100 перельотів — yield назовні: сервер у цей час відповідає людям. 29.12 ці два проходи (близько 12 тисяч перельотів)
  // йшли без жодної паузи, і під час навчання карта близько хвилини не відповідала (раніше — теж, лише трохи коротше).
  function* each(X, list, fn) { let k = 0; for (const s of list) { fn(item(X, s, false)); if (++k % 100 === 0) yield; } }
  const X0 = placeCtx(old), R0 = newRanker(3);
  yield* trainRanker(R0, yield* itemsLive(old, 6000, all));
  const ok = (x, s) => x && (x.lb === s.lb || km(x, { lat: s.y[0], lon: s.y[1] }) < 1);
  // калібрування ймовірності першого місця на налаштувальній частині
  // окремо для кожного типу (шахеди поводяться інакше, ніж FPV) і для «від ЛБЗ навпроти»; якщо прикладів типу замало — для нього рух до місця не показуємо
  const ci = [0, 1, 2].map(() => [[], []]); yield* each(X0, tu, it => { const r = rankWith(R0, it.cands); if (r[0]) ci[GROUP(it.s.ty)][stratum(it.s.la)].push({ conf: r[0].p, hit: ok(r[0], it.s) }); });
  const NOCAL = [{ lo: 0, p: 0, n: 0 }];
  const rcal = ci.map(G => { const all2 = G[0].concat(G[1]); if (all2.length < 15) return [NOCAL, NOCAL]; const pooled = makePlatt(all2); return G.map(x => x.length >= 15 ? makePlatt(x) : pooled); });
  const z = () => ({ n: 0, t1: 0, t3: 0, a3: 0, sh: 0, shHit: 0, sS: [0, 0], sH: [0, 0], nS: [0, 0] }), E = [0, 1, 2].map(() => ({ rk: z(), cnt: z() }));
  yield* each(X0, va, it => {
    const s = it.s, g = GROUP(s.ty), r = rankWith(R0, it.cands), cnt = it.cands.filter(c => c.f[0] > 0).sort((a, b) => b.f[0] - a.f[0]);
    const put = (e, l) => { e.n++; if (ok(l[0], s)) e.t1++; if (l.slice(0, 3).some(x => ok(x, s))) e.t3++; if (l[0] && km(l[0], { lat: s.y[0], lon: s.y[1] }) < 3) e.a3++; };
    put(E[g].rk, r); put(E[g].cnt, cnt);
    const st = stratum(s.la); E[g].rk.nS[st]++;
    if (r[0] && calib(rcal[g][st], r[0].p) >= PLACE_SHOW) { E[g].rk.sh++; E[g].rk.sS[st]++; if (ok(r[0], s)) { E[g].rk.shHit++; E[g].rk.sH[st]++; } }
  });
  const pc = e => e.n ? { n: e.n, top1: Math.round(e.t1 / e.n * 100), top3: Math.round(e.t3 / e.n * 100), area3km: Math.round(e.a3 / e.n * 100), shown: e.sh, shownHit: e.sh ? Math.round(e.shHit / e.sh * 100) : null,
    // окремо: звичайні перельоти і «від ЛБЗ навпроти X → X» (там місце написане в самому дописі)
    byStratum: [0, 1].map(k => ({ n: e.nS[k], shown: e.sS[k], shownHit: e.sS[k] ? Math.round(e.sH[k] / e.sS[k] * 100) : null, lo: e.sS[k] ? Math.round(wilsonLow(e.sH[k], e.sS[k]) * 100) : null })) } : { n: 0 };
  const placeEv = E.map(e => ({ rk: pc(e.rk), cnt: pc(e.cnt) }));
  const trustP = placeEv.map(e => e.rk.n >= 20 && e.rk.top3 >= e.cnt.top3 - 2 && e.rk.top1 >= e.cnt.top1 - 2);
  // Рух значка до конкретного місця — окремо для звичайних перельотів і для «від ЛБЗ навпроти X → X»: лише там, де на
  // відкладених перельотах показаний рух справджувався щонайменше у 80% випадків (правило карти: курс — від 80%).
  // На історії 2026 «навпроти» справджуються у 96–98%, а звичайні FPV — у 72–77%, тож у звичайних значок летить за напрямком.
  const moveP = placeEv.map((e, g) => [0, 1].map(k => { const b = e.rk.byStratum && e.rk.byStratum[k]; return !!(trustP[g] && b && b.shown >= 15 && b.shownHit >= PLACE_MIN * 100 && moveLo(b) >= PCT_LOW); }));
  if (stat) { stat.places = placeEv; stat.trustP = trustP; stat.moveP = moveP; }
  if (o.noFinal) return { X: X0, R: R0, rcal, trustP, moveP };
  const X = placeCtx(all), R = newRanker(3);
  yield* trainRanker(R, yield* itemsLive(all, 6000, all));
  return { X, R, rcal, trustP, moveP };
}
// напрямок, у якому (±34°) сходиться найбільше ймовірності всіх місць: точніший за напрямок лише на перше з них
function dirOf(c, list) { const b = list.map(x => brg(c, x)); let k = 0, best = -1; for (let i = 0; i < list.length; i++) { let m = list[i].p * 1e-6; for (let j = 0; j < list.length; j++) if (angD(b[i], b[j]) <= 34) m += list[j].p; if (m > best) { best = m; k = i; } }
  let sx = 0, sy = 0; list.forEach((x, j) => { if (angD(b[k], b[j]) <= 34) { sx += x.p * Math.sin(b[j] * R); sy += x.p * Math.cos(b[j] * R); } }); return { brg: (Math.atan2(sx, sy) / R + 360) % 360, p: best }; }
// останні три місця маршруту живої цілі — так само, як у навчальних прикладах (samplesFrom): без «громад», стоянок і довгих перерв
function routeOf(g, pts) { const [hop, gap] = HOP[g], h = []; for (let i = pts.length - 1; i >= 0 && h.length < 3; i--) { const q = pts[i], n = h[0]; if (coarse(g, q.acc)) continue; if (n && ((n.t - q.t) / 60000 > gap || km(q, n) > hop)) break; if (n && km(q, n) < 0.1) continue; h.unshift({ lat: q.lat, lon: q.lon, t: q.t }); } return h; }
// наступні місця для живої цілі: [{lb, lat, lon, p (відкалібрована)}]
function placesOf(model, ty, pts, o = {}) {
  if (!model || !model.R || !model.X || !pts || !pts.length) return null;
  const g = GROUP(ty); if (model.trustP && !model.trustP[g]) return null;
  const last = pts[pts.length - 1], prev = pts.length > 1 ? pts[pts.length - 2] : null, c = { lat: last.lat, lon: last.lon }, la = normLabel(last.label);
  if (coarse(g, last.acc) || !la) return null;
  const q = { ty, c, la, pa: prev ? normLabel(prev.label) : '', p: null, wave: o.recent ? waveFrom(o.recent, ty, c, last.t || Date.now(), o.ev) : [], h: routeOf(g, pts), self: null };
  const all = rankWith(model.R, candidates(model.X, q)), r = all.slice(0, 3), cl = model.rcal && model.rcal[g] && model.rcal[g][stratum(la)];
  const out = r.map((x, i) => ({ lb: x.lb, lat: +x.lat.toFixed(5), lon: +x.lon.toFixed(5), d: +x.d.toFixed(2), p: +(i ? x.p : calib(cl, x.p)).toFixed(2), raw: +x.p.toFixed(2) }));   // перше — відкаліброване (частка справджених), решта — частки ранжувальника
  if (r.length) out.dir = dirOf(c, all.slice(0, 25));   // куди загалом хиляться найімовірніші місця
  return out;
}
function finish(net, trusted, stat, set, T, box, alpha, cal, trustG) {
  const v = [0, 1, 2].map(g => { const vs = set.filter(s => s.g === g && s.v && s.v > [60, 15, 25][g] && s.v < [400, 120, 250][g]).map(s => s.v).sort((a, b) => a - b); return vs.length >= 5 ? Math.round(vs[vs.length >> 1]) : null; });   // типова швидкість за підтвердженими перельотами
  const dens = {};   // скільки навчальних перельотів кожного типу поруч (клітинки ~5 км) — для чесної впевненості
  for (const s of set) { const k = cellKey(GROUP(s.ty), s.c.lat, s.c.lon); dens[k] = (dens[k] || 0) + 1; }
  // шахеди: між точками каналу «швидкість» нефізична (канал перелічує села під загрозою, медіана 250–300 км/год), а Shahed-136
  // летить ~150–185 км/год — тож не більше 180, щоб транзит і рух значка не випереджали справжню ціль
  if (v[0] != null) v[0] = Math.min(v[0], 180);
  stat.v = v;
  return { net, trusted, trustG: trustG || [trusted, trusted, trusted], stat, dens, box, T, alpha, cal, v, pm: placeModel(set.map(s => ({ ty: s.ty, lb: s.lb, y: [s.yp.lat, s.yp.lon], h: s.h.map(p => [p.lat, p.lon, p.t]) }))) };
}
function trainModel(samples, box, o) { const it = trainModelSteps(samples, box, o); let r; do r = it.next(); while (!r.done); return r.value; }
async function trainModelAsync(samples, box, o) { const it = trainModelSteps(samples, box, o); let r; do { r = it.next(); if (!r.done) await new Promise(res => setImmediate(res)); } while (!r.done); return r.value; }

function nearCount(model, ty, p) { const g = GROUP(ty), la = Math.floor(p.lat / CELL), lo = Math.floor(p.lon / CELL); let n = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += model.dens[g + ':' + (la + i) + ':' + (lo + j)] || 0; return n; }
// Один крок: куди далі з цієї історії. Впевненість урізана, якщо поруч мало навчальних прикладів.
// recent — перельоти за останні ~2 год (сервер оновлює щохвилини), ev — id цієї цілі (її власні перельоти не рахуються)
function predictOne(model, ty, hist, label, recent, ev) {
  const c = hist[hist.length - 1], la = label ? normLabel(label) : null, tp = la ? transHint(model.T, ty, la, c, null) : null, g = GROUP(ty);
  const rf = recent ? recentFlow(recent, ty, c, c.t || Date.now(), ev) : null;
  const p = mix(forward(model.net, features(ty, hist, model.box, tp, rf)), la ? transDist(model.T, ty, la, c, null) : null, model.alpha ? model.alpha[g] : 0);
  const h = headingOf(p), n = nearCount(model, ty, c), df = Math.min(1, n / 8);
  const perStratum = model.cal && model.cal[0] && (Array.isArray(model.cal[0]) || model.cal[0].a != null);   // [звичайні, «навпроти»] — кошики або плавна крива
  const cl = perStratum ? model.cal[label ? stratum(normLabel(label)) : 0] : model.cal;
  return { cl, brg: h.brg, conf: calib(cl, h.conf) * df, raw: h.conf, near: n, p, k: h.k, df, rf };
}
// Шлях попереднього курсу: кілька кроків, кожен наступний — з урахуванням попереднього, доки впевненість достатня і не вийшли за межу.
const APPROX_KM = { 0: 2, 1: 0.5, 2: 1 }, FPV_GUESS_KM = 4, GUESS_MIN = 0.1;   // GUESS_MIN — здогад про місце, слабший за 10%, напрямку не задає (на 37 таких FPV справдилось 19% проти 43% у мережі напрямку); «Орієнтовно»: коротко за напрямком, далі кружляння
const STEP = { 0: 2.5, 1: 0.6, 2: 1.2 }, MAXKM = { 0: 10, 1: 2.5, 2: 4 }, VTYP = { 0: 165, 1: 55, 2: 80 };
// «Орієнтовно» далі тим самим курсом за двома останніми точками — для шахедів, коли поруч немає «хвилі»: щоб жодна ціль із маршрутом
// не лишалась без напрямку. На історії 2026 для шахедів це не гірше за мережу (65° проти 82°), тому лише «Орієнтовно» і коротко.
function kinOf(model, g, hist, last) {
  if (!hist || hist.length < 2) return null; const a = hist[hist.length - 2], b = hist[hist.length - 1];
  if (km(a, b) < 0.3) return null; const br = brg(a, b), cur = dest({ lat: last.lat, lon: last.lon }, br, APPROX_KM[g]);
  const out = { src: 'kin', approx: true, path: [[+last.lat.toFixed(5), +last.lon.toFixed(5)], [+cur.lat.toFixed(5), +cur.lon.toFixed(5)]], conf: null, brg: Math.round(br), at: last.t };
  if (model.v && model.v[g]) out.v = model.v[g];
  return out;
}
function courseOf(model, ty, pts, o = {}) {
  if (!model || !pts || !pts.length) return null;
  // 1) наступне місце від ранжувальника: якщо такі прогнози справджувались щонайменше в половині випадків — рух прямо туди
  let pl = null; try { pl = placesOf(model, ty, pts, o); } catch { }
  const g0 = GROUP(ty), L0 = pts[pts.length - 1];
  if (pl && pl[0] && moveOK(model, g0, stratum(normLabel(L0.label))) && pl[0].p >= PLACE_SHOW && pl[0].d >= 0.2 && pl[0].d <= HOP[g0][0]) {
    const out = { src: 'place', path: [[+L0.lat.toFixed(5), +L0.lon.toFixed(5)], [pl[0].lat, pl[0].lon]], conf: pl[0].p, brg: Math.round(brg(L0, pl[0])), next: pl, at: L0.t };
    if (model.v && model.v[g0]) out.v = model.v[g0];
    if (pl[1] && pl[1].raw >= 0.2 && angD(brg(L0, pl[1]), out.brg) >= 30) out.alt = { path: [out.path[0], [pl[1].lat, pl[1].lon]], conf: pl[1].raw };
    return out;
  }
  // 2) інакше — напрямок від мережі курсу
  if (!model.net || !model.trusted) return null;
  const g = GROUP(ty), last = pts[pts.length - 1];
  if (coarse(g, last.acc)) return null;   // місце відоме лише як громада (FPV — і як місто) — курс від нього не будуємо
  const hist = []; for (let i = pts.length - 1; i >= 0 && hist.length < 3; i--) { const q = pts[i]; if (coarse(g, q.acc)) break; if (hist.length && km(q, hist[0]) < 0.1) continue; hist.unshift({ lat: q.lat, lon: q.lon, t: q.t }); }
  const la0 = normLabel(last.label), st0 = stratum(la0), r0 = predictOne(model, ty, hist, last.label, o.recent, o.ev);
  if (model.trustG && !model.trustG[g]) {   // мережа для цього типу не краща за «далі тим самим курсом» (шахеди): лише «хвиля»
    // шахеди: напрямок за мережею місць, яка зважує маршрут цілі (01.11–29.12.2026, 841 нових перельотів: справджувався частіше, ніж «далі тим самим курсом»)
    if (g === 0 && pl && pl.dir && pl[0].raw >= GUESS_MIN && model.R.nin >= RIN) { const cur = dest({ lat: last.lat, lon: last.lon }, pl.dir.brg, APPROX_KM[g]);
      const out = { src: 'nn', approx: true, path: [[+last.lat.toFixed(5), +last.lon.toFixed(5)], [+cur.lat.toFixed(5), +cur.lon.toFixed(5)]], conf: null, brg: Math.round(pl.dir.brg), wave: r0.rf ? r0.rf.n : 0, at: last.t }; if (model.v && model.v[g]) out.v = model.v[g]; return out; }
    // куди щойно полетіли інші цілі цього типу поруч — на історії 2026 для шахедів 47–65% проти 29–37% у мережі
    if (!r0.rf || r0.rf.n < 2 || r0.rf.brg == null) return g === 0 ? kinOf(model, g, hist, last) : null;   // FPV без «хвилі» — без курсу: інерція в них частіше відводила від наступного місця
    const cur = dest({ lat: last.lat, lon: last.lon }, r0.rf.brg, APPROX_KM[g]), path = [[+last.lat.toFixed(5), +last.lon.toFixed(5)], [+cur.lat.toFixed(5), +cur.lon.toFixed(5)]];
    const out = { src: 'wave', approx: true, path, conf: null, brg: Math.round(r0.rf.brg), wave: r0.rf.n, at: last.t };
    if (model.v && model.v[g]) out.v = model.v[g];
    return out;
  }
  // Підпис «Попередній курс · N%» — лише якщо сира впевненість не нижча за поріг, з якого такі прогнози справджувались від 85%
  // (на новіших перельотах ~80%); інакше той самий напрямок, але «Орієнтовно» і коротший шлях. Так жодна ціль не стоїть.
  if (r0.near < 2) return null;   // поруч жодного навчального перельоту — мережа тут нічого не знає; значок рухається за останніми точками
  const t0 = model.thr && model.thr[g] && model.thr[g][st0], sv = model.stat && model.stat.shownG && model.stat.shownG[g] && model.stat.shownG[g].byStratum && model.stat.shownG[g].byStratum[st0],
    // відсоток — лише із запасом: нижня межа точності на найновіших перельотах (Вілсон, 95%) не нижча 80%; інакше «Орієнтовно».
    // 48 з 60 (80%) має межу ~68% — відсотка немає; 325 з 334 (97%) — ~95%, відсоток є. Модель без такої статистики — як раніше, за порогом.
    low = !!(sv && !(sv.n && sv.hit != null && wilsonLow(Math.round(sv.hit * sv.n / 100), sv.n) >= PCT_LOW)),
    sure = t0 ? !low && r0.raw >= t0.raw && r0.near >= 4 : (!model.thr && r0.conf >= CONF_MIN);
  // «Орієнтовно» справджується лише приблизно в половині випадків, тож значок летить недалеко (FPV ~0,5 км), далі кружляє біля точки з каналу
  const step = sure ? (o.step || STEP[g]) : APPROX_KM[g], maxKm = sure ? (o.maxKm || MAXKM[g]) : APPROX_KM[g];
  // Шлях — пряма в напрямку першого кроку: перевірено саме перший крок, а вигнуте продовження (кожен наступний крок мережі
  // від уже вигаданої точки) на історії 2026 справджувалось рідше — 68% проти 79% на тих самих перельотах.
  let path = [[+last.lat.toFixed(5), +last.lon.toFixed(5)]]; const first = r0, conf = r0.conf; let cur = { lat: last.lat, lon: last.lon }, shownBrg = r0.brg, toPl = null;
  for (let s = step; s <= maxKm + 1e-9; s += step) { cur = dest(cur, r0.brg, step); path.push([+cur.lat.toFixed(5), +cur.lon.toFixed(5)]); }
  if (path.length < 2) return null;
  // FPV «Орієнтовно»: не пів кілометра за напрямком і кружляння, а до найімовірнішого наступного місця від мережі (до 4 км), там кружляє.
  // 27.12, власник: «нейромережа буде плюс мінус вгадувати куди летить». На живому журналі (63 прогнози FPV, 23–27.12) до наступного місця
  // з каналу лишалось у середньому 3,1 км, якщо стояти; 2,6 км — пів кілометра за напрямком (як було); 1,3 км — у бік найімовірнішого місця.
  // Напрямок туди справджувався частіше (57% проти 51%, похибка 37° проти 47°).
  if (!sure && g === 1 && pl && pl[0] && pl[0].raw >= GUESS_MIN && pl[0].d >= 0.3 && pl[0].d <= HOP[g][0]) {
    shownBrg = brg(last, pl[0]); const L = Math.min(pl[0].d, FPV_GUESS_KM), q = L >= pl[0].d - 1e-6 ? { lat: pl[0].lat, lon: pl[0].lon } : dest({ lat: last.lat, lon: last.lon }, shownBrg, L);
    path = [path[0], [+q.lat.toFixed(5), +q.lon.toFixed(5)]]; toPl = pl[0].lb || pl[0].label || null;
  }
  const shownP = sv;
  const pct = !sure ? null : shownP && shownP.n >= 15 && shownP.hit != null ? Math.min(shownP.hit, Math.round(t0.p * 100)) / 100 : t0 ? t0.p : first.conf;   // відсоток — як часто такі прогнози справджувались на найновіших перельотах
  const out = { next: pl || undefined, wave: first.rf ? first.rf.n : 0, src: 'nn', path, conf: pct == null ? null : +pct.toFixed(2), confEnd: +conf.toFixed(2), brg: Math.round(shownBrg), near: first.near, at: last.t, ...(toPl ? { toPl, nnBrg: Math.round(first.brg) } : {}) };
  if (!sure) out.approx = true;
  if (model.v && model.v[g]) out.v = model.v[g];
  // друга можливість, якщо мережа її бачить (наприклад, перед роздоріжжям): блідий пунктир на карті
  const al = altOf(first.p, first.k);
  if (sure && al && al.conf >= 0.2 && al.conf >= 0.35 * first.raw) {
    const ap = [path[0]]; let cc = { lat: last.lat, lon: last.lon };
    for (let s = step; s <= maxKm * 0.7 + 1e-9; s += step) { cc = dest(cc, al.brg, step); ap.push([+cc.lat.toFixed(5), +cc.lon.toFixed(5)]); }
    if (ap.length > 1) out.alt = { path: ap, conf: +(calib(first.cl, al.conf) * first.df).toFixed(2) };
  }
  return out;
}

module.exports = { CFG, rankPlaces, placeModel, evaluate, transTable, transHint, normLabel, prep, newNet, trainSteps, features, samplesFrom, trainModel, trainModelAsync, courseOf, predictOne, headingOf, sectorOf, GROUP, LEARNS, MIN_TRAIN, CONF_MIN, km, brg, dest, angD };

// ---------- Збереження моделі між перезапусками (диск + «Збережені» Telegram, як решта кешу) ----------
function serialize(m) {
  if (!m || (!m.net && !m.R)) return null;
  const nets = !m.net ? [] : (m.net.ens || [m.net]).map(n => n.L.map(l => ({ n: l.n, m: l.m, W: Array.from(l.W, x => +x.toFixed(5)), b: Array.from(l.b, x => +x.toFixed(5)) })));
  const R = m.R ? { H: m.R.H, nin: m.R.nin, W1: Array.from(m.R.W1, x => +x.toFixed(5)), b1: Array.from(m.R.b1, x => +x.toFixed(5)), W2: Array.from(m.R.W2, x => +x.toFixed(5)), b2: m.R.b2 } : null;
  const X = m.X ? { T1: m.X.T1, T2: m.X.T2, P: m.X.P, D: m.X.D.map(d => Array.from(d)), tRef: m.X.tRef } : null;
  return { v: 4, nin: NIN, rin: RIN, nets, trusted: m.trusted, trustG: m.trustG, stat: m.stat, dens: m.dens, box: m.box, T: m.T, alpha: m.alpha, cal: m.cal, vel: m.v, pm: m.pm, at: m.at || Date.now(), R, X, rcal: m.rcal, trustP: m.trustP, moveP: m.moveP || null, lastT: m.lastT || null, thr: m.thr || null, rules: m.rules || 1, sv: m.sv || '' };
}
function deserialize(o) {
  if (!o || o.v !== 4 || o.nin !== NIN || ![RIN, 14].includes(o.rin) || !Array.isArray(o.nets)) return null;   // інша будова мережі або старі правила оцінки (v2 рахувала повтори з одного допису) — модель навчиться наново
  const ens = o.nets.map(L => ({ L: L.map(l => ({ n: l.n, m: l.m, W: Float64Array.from(l.W), b: Float64Array.from(l.b) })) }));
  const R = o.R ? { H: o.R.H, nin: o.R.nin || o.R.W1.length / o.R.H, W1: Float64Array.from(o.R.W1), b1: Float64Array.from(o.R.b1), W2: Float64Array.from(o.R.W2), b2: o.R.b2 } : null;
  const X = o.X ? { T1: o.X.T1, T2: o.X.T2, P: o.X.P, Pl: o.X.P.map(x => Object.values(x)), D: o.X.D.map(d => Float64Array.from(d)), tRef: o.X.tRef } : null;
  return movePlaces({ net: ens.length ? { ens } : null, trusted: o.trusted, trustG: o.trustG, stat: o.stat, dens: o.dens || {}, box: o.box, T: o.T || {}, alpha: o.alpha, cal: o.cal, v: o.vel, pm: o.pm, at: o.at, R, X, rcal: o.rcal, trustP: o.trustP, moveP: o.moveP || null, lastT: o.lastT || null, thr: o.thr || null, rules: o.rules || 1, sv: o.sv || '' });
}
// Похибка вже наявної моделі на найновіших перельотах — щоб нова версія замінила стару лише тоді, коли вгадує не гірше.
// o.after: рахувати лише перельоти, новіші за цей час (ті, яких стара модель ще не бачила), — інакше порівняння нечесне
// на користь старої: вона вчилась на цих самих перельотах, а її лічильник переходів пам'ятає їх.
function scoreOn(m, samples, o = {}) {
  if (!m) return null;
  const all = Object.values(samples).map(liveView).sort((a, b) => a.t - b.t), out = {};   // старти — у вигляді живої карти
  const va = o.after != null ? all.filter(s => s.t > o.after).slice(-3000) : all.slice(Math.max(Math.floor(all.length * 0.8), all.length - 3000));
  if (m.net) { const set = va.map(s => prep(s, m.box, m.T, false, all)).filter(s => !m.trustG || m.trustG[s.g]);
    if (set.length >= 10) { const e = evaluate(m.net, set, m.alpha); Object.assign(out, { err: e.nn.err, hit: e.nn.hit, n: e.nn.n }); }
    // звичайні перельоти — без «від ЛБЗ навпроти X → X», де напрямок написаний у самому дописі
    const hs = set.filter(s => s.st === 0); if (hs.length >= 10) { const e = evaluate(m.net, hs, m.alpha); out.hard = { err: e.nn.err, hit: e.nn.hit, n: e.nn.n }; } }
  if (m.R && m.X) { let n = 0, h = 0, sh = 0, shh = 0;
    let hn = 0, hh = 0;
    for (const s of va) { const g = GROUP(s.ty), r = rankWith(m.R, candidates(m.X, sq(s, all, false))), hit = !!r[0] && (r[0].lb === s.lb || km(r[0], { lat: s.y[0], lon: s.y[1] }) < 1); n++; if (hit) h++;
      if (stratum(s.la) === 0) { hn++; if (hit) hh++; }
      // показаний рух до місця: та сама межа, що й на карті
      if (r[0] && moveOK(m, g, stratum(s.la)) && calib(m.rcal && m.rcal[g] && m.rcal[g][stratum(s.la)], r[0].p) >= PLACE_SHOW) { sh++; if (hit) shh++; } }
    if (n >= 10) { out.p1 = Math.round(h / n * 100); out.sh = Math.round(sh / n * 100); out.shHit = sh >= 15 ? Math.round(shh / sh * 100) : null; }
    if (hn >= 10) out.hard = { ...(out.hard || {}), p1: Math.round(hh / hn * 100) }; }
  return Object.keys(out).length ? out : null;
}
// Підсумок перевірки моделі на відкладених новіших перельотах, яких вона під час перевірки не бачила.
function heldOut(m) {
  if (!m || !m.stat) return null;
  const ev = m.stat.ev && m.stat.ev.nn, pl = (m.stat.places || []).map(x => x && x.rk).filter(x => x && x.n), pn = pl.reduce((a, x) => a + x.n, 0);
  // показаний рух до місця — лише для типів, де він увімкнений (moveP)
  let mn = 0, ms = 0, mh = 0;
  (m.stat.places || []).forEach((x, g) => { if (!x || !x.rk || !x.rk.n) return; mn += x.rk.n;
    if (x.rk.byStratum) x.rk.byStratum.forEach((b, k) => { if (moveOK(m, g, k) && b.shown) { ms += b.shown; mh += b.shown * (b.shownHit || 0) / 100; } });
    else if (moveOK(m, g, 1)) { ms += x.rk.shown || 0; mh += (x.rk.shown || 0) * (x.rk.shownHit || 0) / 100; } });
  return { err: ev && ev.n ? ev.err : null, hit: ev && ev.n ? ev.hit : null, p1: pn ? Math.round(pl.reduce((a, x) => a + x.top1 * x.n, 0) / pn) : null, n: ev ? ev.n : 0,
    sh: mn ? Math.round(ms / mn * 100) : null, shHit: ms >= 15 ? Math.round(mh / ms * 100) : null };
}
module.exports.heldOut = heldOut; module.exports.RULES = RULES;
module.exports.placesOf = placesOf; module.exports.setPlaces = setPlaces; module.exports.fixPlace = fixPlace; module.exports.serialize = serialize; module.exports.deserialize = deserialize; module.exports.scoreOn = scoreOn;

// ===================== Ранжування наступних місць (друга нейромережа) =====================
// На історії каналу простий лічильник «звідси летіли туди» вгадує наступне місце краще, ніж напрямок мережі курсу.
// Тож наступне місце обирає окрема маленька мережа, яка зважує все разом: лічильник переходів (звідси і з урахуванням
// попереднього місця), напрямок від мережі курсу, звичайну довжину кроку, популярність місця, куди щойно летіла «хвиля»,
// і чи це не повернення назад. Кандидати — місця з лічильника, з «хвилі» й найімовірніші за напрямком.
// Ще дев'ять (14–22) — маршрут цілі: звідки вона прилетіла і як повертала; для шахедів ці ознаки зважуються окремо. На перельотах 01.11–29.12.2026, яких мережа не бачила, це найсильніший
// сигнал для шахедів; сама будова мережі та сама (перевірено й дерева рішень, і мережі, що читають увесь маршрут: сигнал важить більше за двигун).
const RIN = 23, NEAR_MAX = 30;   // NEAR_MAX — скільки звичних місць поруч додаємо до кандидатів, навіть якщо звідси туди ще не летіли
const REC_MS = 30 * 864e5;   // «свіжість» переходу: вага переходу місячної давності — 1/e
const ctxNew = tRef => ({ T1: {}, T2: {}, P: [{}, {}, {}], Pl: [[], [], []], Dn: [0, 1, 2].map(() => new Float64Array(12).fill(0.5)), D: null, tRef });
// додати один переліт до лічильників; r — як у placeCtx (частки не залежать від того, від якої миті рахувати свіжість)
function ctxAdd(X, s) { if (!s.lb || !s.la) return; const g = GROUP(s.ty), w = Math.exp(-(X.tRef - s.t) / REC_MS);
  const inc = (T, k) => { const a = T[k] || (T[k] = {}), b = a[s.lb] || (a[s.lb] = { n: 0, r: 0, lat: s.y[0], lon: s.y[1] }); b.n++; b.r += w; };
  inc(X.T1, g + '|' + s.la); if (s.pa) inc(X.T2, g + '|' + s.pa + '|' + s.la);
  let o = X.P[g][s.lb]; if (!o) { o = X.P[g][s.lb] = { lb: s.lb, lat: 0, lon: 0, n: 0 }; X.Pl[g].push(o); } o.lat = (o.lat * o.n + s.y[0]) / (o.n + 1); o.lon = (o.lon * o.n + s.y[1]) / (o.n + 1); o.n++;
  const e = s.h[s.h.length - 1]; X.Dn[g][dBin(km({ lat: e[0], lon: e[1] }, { lat: s.y[0], lon: s.y[1] }))]++; }
// Навчальні приклади «наживо»: для кожного з останніх max перельотів лічильники такі, якими вони були в ту мить, — лише з перельотів,
// що вже завершились. Раніше приклад бачив лічильники з усього навчального відрізка, і з майбутнього теж, а на карті майбутнього немає.
function* itemsLive(list, max, pool) {
  const byEnd = list.slice().sort((a, b) => a.y[2] - b.y[2]), X = ctxNew(byEnd.length ? byEnd[byEnd.length - 1].t : 0), out = []; let k = 0, dirty = true, work = 0;
  for (const s of list.slice(-max)) {
    while (k < byEnd.length && byEnd[k].y[2] <= s.t) { ctxAdd(X, byEnd[k++]); dirty = true; }
    if (dirty) { X.D = X.Dn.map(d => { let t = 0; for (const v of d) t += v; return Array.from(d, v => v / t); }); dirty = false; }
    const c = candidates(X, sq(s, pool, false)), y = c.findIndex(q => q.lb === s.lb); if (y >= 0) { const F = new Float32Array(c.length * RIN); c.forEach((q, i) => F.set(q.f, i * RIN)); out.push({ y, n: c.length, F }); }   // одним масивом: окремі масиви на кожного кандидата займали б удвічі більше
    if (++work % 100 === 0) yield;
  }
  return out;
}
function placeCtx(list) {
  const T1 = {}, T2 = {}, P = [{}, {}, {}], D = [new Float64Array(12), new Float64Array(12), new Float64Array(12)];
  const tRef = list.reduce((a, s) => Math.max(a, s.t || 0), 0);
  // r — та сама кількість, але свіжі перельоти важать більше: маршрути змінюються з місяцями (на історії 2026 це +2 пункти на складних)
  const inc = (T, k, s) => { const a = T[k] || (T[k] = {}), b = a[s.lb] || (a[s.lb] = { n: 0, r: 0, lat: s.y[0], lon: s.y[1] }); b.n++; b.r = +(b.r + Math.exp(-(tRef - s.t) / REC_MS)).toFixed(4); };
  for (const s of list) { if (!s.lb || !s.la) continue; const g = GROUP(s.ty); inc(T1, g + '|' + s.la, s); if (s.pa) inc(T2, g + '|' + s.pa + '|' + s.la, s);
    const o = P[g][s.lb] || (P[g][s.lb] = { lb: s.lb, lat: 0, lon: 0, n: 0 }); o.lat = (o.lat * o.n + s.y[0]) / (o.n + 1); o.lon = (o.lon * o.n + s.y[1]) / (o.n + 1); o.n++;
    const c = { lat: s.h[s.h.length - 1][0], lon: s.h[s.h.length - 1][1] }; D[g][dBin(km(c, { lat: s.y[0], lon: s.y[1] }))]++; }
  for (const d of D) { let t = 0; for (let i = 0; i < d.length; i++) { d[i] += 0.5; t += d[i]; } for (let i = 0; i < d.length; i++) d[i] /= t; }
  return { T1, T2, P, Pl: P.map(o => Object.values(o)), D, tRef };
}
// q: { ty, c, la, pa, p (розподіл напрямків мережі курсу), wave: [{lb, lat, lon, w}], self (приклад, що не рахується) }
function candidates(X, q) {
  const g = GROUP(q.ty), sub = (o, lb) => o.n - (q.self && q.self.lb === lb ? 1 : 0);
  const t1 = X.T1[g + '|' + q.la] || {}, t2 = (q.pa && X.T2[g + '|' + q.pa + '|' + q.la]) || {};
  const n1 = Object.entries(t1).reduce((a, [lb, o]) => a + Math.max(0, sub(o, lb)), 0), n2 = Object.entries(t2).reduce((a, [lb, o]) => a + Math.max(0, sub(o, lb)), 0);
  const selfR = q.self && X.tRef ? Math.exp(-(X.tRef - q.self.t) / REC_MS) : 0, subR = (o, lb) => Math.max(0, (o.r || 0) - (q.self && q.self.lb === lb ? selfR : 0));
  const r1 = Object.entries(t1).reduce((a, [lb, o]) => a + subR(o, lb), 0);
  const W = {}; let wt = 0; for (const w of q.wave || []) { const o = W[w.lb] || (W[w.lb] = { lat: w.lat, lon: w.lon, w: 0 }); o.w += w.w; wt += w.w; }
  const C = new Map(), put = (lb, lat, lon) => { if (!lb || lb === q.la || C.has(lb)) return; C.set(lb, { lb, lat, lon }); };
  for (const [lb, o] of Object.entries(t1)) if (sub(o, lb) > 0) put(lb, o.lat, o.lon);
  for (const [lb, o] of Object.entries(t2)) if (sub(o, lb) > 0) put(lb, o.lat, o.lon);
  for (const [lb, o] of Object.entries(W)) put(lb, o.lat, o.lon);
  { const near = []; for (const o of X.Pl[g]) { const d = km(q.c, o); if (d < 0.2 || d > HOP[g][0] || sub(o, o.lb) <= 0) continue; near.push([(q.p ? dirP(q.p, brg(q.c, o)) : 1) * X.D[g][dBin(d)] * sub(o, o.lb) / Math.max(0.5, d), o]); }
    near.sort((a, b) => b[0] - a[0]); for (const [, o] of near.slice(0, NEAR_MAX)) put(o.lb, o.lat, o.lon); }
  const H = q.h || [], p1 = H[H.length - 2], p2 = H[H.length - 3], leg1 = p1 && km(p1, q.c) > 0.1 ? brg(p1, q.c) : null, leg2 = p1 && p2 && km(p2, p1) > 0.1 ? brg(p2, p1) : null,
    dtm = leg1 == null ? 0 : Math.max(1, (H[H.length - 1].t - p1.t) / 60000), v1 = leg1 == null ? 0 : km(p1, q.c) / (dtm / 60);
  const tgt = (q.la.match(/навпроти:\s*(.+)$/) || [])[1] || '';
  const out = [];
  for (const o of C.values()) {
    const d = km(q.c, o), a = t1[o.lb], b = t2[o.lb], c1 = a ? Math.max(0, sub(a, o.lb)) : 0, c2 = b ? Math.max(0, sub(b, o.lb)) : 0, pop = X.P[g][o.lb] ? X.P[g][o.lb].n : 0, w = W[o.lb];
    const f = new Float64Array(RIN);
    f[0] = Math.log1p(c1) / 3; f[1] = n1 ? c1 / n1 : 0; f[2] = Math.log1p(c2) / 3; f[3] = n2 ? c2 / n2 : 0; f[4] = q.p ? Math.log(Math.max(1e-4, dirP(q.p, brg(q.c, o)) * SECT)) / 3 : 0;
    f[5] = Math.log(X.D[g][dBin(d)] * 12) / 3; f[6] = Math.log1p(pop) / 5; f[7] = w && wt ? w.w / wt : 0; f[8] = w ? Math.log1p(w.w) / 2 : 0;
    f[9] = q.pa && o.lb === q.pa ? 1 : 0; f[10] = Math.min(2, d / HOP[g][0] * 4); f[11] = tgt && o.lb.startsWith(tgt.split(',')[0]) ? 1 : 0; f[12] = n1 ? 0 : 1; f[13] = a && r1 > 1e-6 ? subR(a, o.lb) / r1 : 0;
    if (leg1 != null) { const b = brg(q.c, o), u = angD(b, leg1); f[14] = 1; f[15] = Math.cos(u * R); f[16] = u / 90 - 1; f[17] = Math.log1p(dtm) / 3; f[18] = Math.log1p(v1) / 5; if (leg2 != null) f[19] = Math.cos(angD(b, leg2) * R); if (g === 0) { f[21] = f[15]; f[22] = f[19]; } }
    f[20] = g === 0 ? 1 : 0;   // шахеди летять рівніше, ніж FPV, тож повороти для них важать інакше
    out.push({ ...o, d, f });
  }
  return out;
}
function newRanker(seed) { const r = rng(seed), H = 16, W1 = new Float64Array(RIN * H), b1 = new Float64Array(H), W2 = new Float64Array(H), s = Math.sqrt(6 / (RIN + H));
  for (let i = 0; i < W1.length; i++) W1[i] = (r() * 2 - 1) * s; for (let i = 0; i < H; i++) W2[i] = (r() * 2 - 1) * Math.sqrt(6 / (H + 1)); return { H, nin: RIN, W1, b1, W2, b2: 0 }; }
function rscore(R, f, keep) { const RIN = R.nin, h = new Float64Array(R.H); let z = R.b2; for (let j = 0; j < R.H; j++) { let a = R.b1[j]; for (let k = 0; k < RIN; k++) a += R.W1[j * RIN + k] * f[k]; h[j] = Math.tanh(a); z += R.W2[j] * h[j]; } return keep ? { z, h } : z; }
function rankWith(R, cands) { if (!cands.length) return []; const z = cands.map(c => rscore(R, c.f)), m = Math.max(...z); let S = 0; const e = z.map(v => { const x = Math.exp(v - m); S += x; return x; });
  return cands.map((c, i) => ({ ...c, p: e[i] / S })).sort((a, b) => b.p - a.p); }
function* trainRanker(R, items, o = {}) {   // items: [{cands, y (індекс справжнього)}]
  const r = rng(o.seed || 5), lr = o.lr || 0.01, ep = o.epochs || 12, P = [R.W1, R.b1, R.W2], M = P.map(a => new Float64Array(a.length)), V = P.map(a => new Float64Array(a.length)); let mb = 0, vb = 0, step = 0, work = 0;
  const idx = items.map((_, i) => i);
  for (let e = 0; e < ep; e++) {
    for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    for (const ii of idx) {
      const it = items[ii], cs = it.cands || Array.from({ length: it.n }, (_, i) => ({ f: it.F.subarray(i * RIN, (i + 1) * RIN) })), outs = cs.map(c => rscore(R, c.f, true)), m = Math.max(...outs.map(x => x.z)); let S = 0; const pr = outs.map(x => { const v = Math.exp(x.z - m); S += v; return v; }).map(v => v / S);
      const gW1 = new Float64Array(R.W1.length), gb1 = new Float64Array(R.H), gW2 = new Float64Array(R.H); let gb2 = 0;
      cs.forEach((c, k) => { const dz = pr[k] - (k === it.y ? 1 : 0); if (Math.abs(dz) < 1e-6) return; gb2 += dz; const h = outs[k].h;
        for (let j = 0; j < R.H; j++) { gW2[j] += dz * h[j]; const dh = dz * R.W2[j] * (1 - h[j] * h[j]); gb1[j] += dh; for (let q = 0; q < RIN; q++) gW1[j * RIN + q] += dh * c.f[q]; } });
      step++; const c1 = 1 - Math.pow(0.9, step), c2 = 1 - Math.pow(0.999, step);
      [gW1, gb1, gW2].forEach((g, a) => { const p = P[a], mm = M[a], vv = V[a]; for (let k = 0; k < p.length; k++) { const gr = g[k] + 1e-4 * p[k]; mm[k] = 0.9 * mm[k] + 0.1 * gr; vv[k] = 0.999 * vv[k] + 0.001 * gr * gr; p[k] -= lr * (mm[k] / c1) / (Math.sqrt(vv[k] / c2) + 1e-8); } });
      mb = 0.9 * mb + 0.1 * gb2; vb = 0.999 * vb + 0.001 * gb2 * gb2; R.b2 -= lr * (mb / c1) / (Math.sqrt(vb / c2) + 1e-8);
      if (++work >= 400) { work = 0; yield; }
    }
  }
  return R;
}
module.exports.placeCtx = placeCtx; module.exports.itemsLive = itemsLive; module.exports.trainModelSteps = trainModelSteps; module.exports.candidates = candidates; module.exports.newRanker = newRanker; module.exports.rankWith = rankWith; module.exports.wilsonLow = wilsonLow; module.exports.setStarts = setStarts; module.exports.liveView = liveView; module.exports.livePrefixes = livePrefixes; module.exports.pctRule = m => { if (!m) return null; const sh = m.stat && m.stat.shownG, lo = b => b && b.n && b.hit != null ? Math.round(wilsonLow(Math.round(b.hit * b.n / 100), b.n) * 100) : null;
  // для /api/nejronka: нижня межа (Вілсон, 95%) у відсотках для [звичайні, легкі] кожного типу і чи показується відсоток курсу / рух до місця
  return { min: PCT_LOW * 100, course: [0, 1, 2].map(g => [0, 1].map(k => lo(sh && sh[g] && sh[g].byStratum && sh[g].byStratum[k]))),
    move: [0, 1, 2].map(g => [0, 1].map(k => { const b = placeB(m, g, k); return b && b.shown ? Math.round(moveLo(b) * 100) : null; })),
    pct: [0, 1, 2].map(g => [0, 1].map(k => !!(m.trustG && m.trustG[g]) && (lo(sh && sh[g] && sh[g].byStratum && sh[g].byStratum[k]) || 0) >= PCT_LOW * 100)),
    toPlace: [0, 1, 2].map(g => [0, 1].map(k => moveOK(m, g, k))) }; }; module.exports.moveOK = moveOK; module.exports.moveLo = moveLo; module.exports.trainRanker = trainRanker;
module.exports.samePost = samePost; module.exports.SAME_POST_MS = SAME_POST_MS;
module.exports.badPair = badPair;
