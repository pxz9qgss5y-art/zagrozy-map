'use strict';
// ===================== Допоміжні мережі карти =====================
// Кожна мережа — окремий файл, окремі ваги (nets/vahy/*.json) і окремий вимикач (nets/vymykachi.json):
//   pomylky   — місце під сумнівом;                khvyli — чи можуть летіти ще;
//   ryzyk     — громади, де ймовірність вища, ніж зазвичай;      (khvyli: 'prosto' — простий підрахунок замість мережі)
//   chytannia — громада для місця, якого карта не знає;   tysha — канали мовчать незвично довго.
// Вони лише додають підказки: не змінюють точок, курсу й руху цілей, статусів, тривог, звуку й сповіщень.
// Помилка в будь-якій мережі не впливає на карту: підказки просто немає.
const fs = require('fs'), path = require('path');
const M = require('./mlp'), P = require('./podii');
const NET = { pomylky: require('./pomylky'), khvyli: require('./khvyli'), ryzyk: require('./ryzyk'), chytannia: require('./chytannia'), tysha: require('./tysha') };
const { MIN, H, D } = P, KEEP = 36 * D;
const read = f => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8')); } catch { return null; } };

// o: { hroms() → [{key, lines, centre}], log(…), on — вимикачі замість файла, seed: false — без стартового журналу }
module.exports = function create(o = {}) {
  const log = o.log || (() => { }), on = { ...Object.fromEntries(Object.keys(NET).map(k => [k, false])), ...(o.on || read('vymykachi.json') || {}) }, W = {};
  for (const k of Object.keys(NET)) { const w = read('vahy/' + k + '.json'); if (!w || !w.net) { on[k] = false; continue; } W[k] = { ...w, net: M.unpack(w.net), ...(w.simple ? { simple: { ...w.simple, net: M.unpack(w.simple.net) } } : {}) }; }
  const HC = new Map(); let hcN = 0; const hromI = p => { const l = o.hroms ? o.hroms() : [], n = l.filter(h => h.lines).length; if (n !== hcN || HC.size > 5000) { HC.clear(); hcN = n; } const k = p.lat + ',' + p.lon; let v = HC.get(k); if (v === undefined) HC.set(k, v = P.hromOf(p, l)); return v; };

  // ---------- Журнал подій: старе — зі стартового файла й кешу, останні 3 доби — з журналу цілей карти ----------
  let old = [], rows = [], recent = [], recT = 0, L = new P.Log([]), dirty = false;
  { const s = o.seed === false ? null : read('vahy/podii.json'); if (s) { old = s.ev.map(e => [e[0] * MIN, e[1], e[2]]); let t = 0; rows = s.rows.map(d => (t += d) * MIN); } }
  const rebuild = () => { L = new P.Log(old.concat(recent)); };
  rebuild();
  // threads — загрози (нитки каналу) за 72 год: [{type, t0, lat, lon}]; times — часи рядків у дописах. На історії й на живій карті рахується однаково
  function collect(threads, times, now = Date.now()) {
    const cur = []; for (const c of threads || []) { const g = P.TY(c.type); if (g === 2 || c.lat == null) continue; const h = hromI(c); if (h >= 0) cur.push([Math.floor(c.t0 / MIN) * MIN, g, h]); }
    if (cur.length) { cur.sort((a, b) => a[0] - b[0]);
      // журнал карти точніший за збережене: замінюємо все, що він покриває; доки після перезапуску він короткий — лишаємо збережене
      const from = cur[0][0]; const near = e => cur.some(c => c[1] === e[1] && c[2] === e[2] && Math.abs(c[0] - e[0]) < 90000);
      old = old.concat(recent).filter(e => e[0] < from && e[0] > now - KEEP && !(e[0] > from - 2 * MIN && near(e))).sort((a, b) => a[0] - b[0]); recent = cur; recT = now; dirty = true; rebuild(); }
    if (times && times.length) { const last = rows.length ? rows[rows.length - 1] : 0, add = [...new Set(times.map(t => Math.floor(t / MIN) * MIN))].filter(t => t > last - 3 * D && t <= now); if (add.length) { const s = new Set(rows); let n = 0; for (const t of add) if (!s.has(t)) { s.add(t); n++; } if (n) { rows = [...s].filter(t => t > now - KEEP).sort((a, b) => a - b); dirty = true; } } }
  }

  // ---------- Перевірка наживо: що мережа сказала і що сталося насправді ----------
  // Якщо справджується помітно рідше, ніж обіцяно, підказка сама ховається (до нового навчання).
  let live = {}; const pend = new Map();
  const stat = (k, p, y) => { const a = live[k] || (live[k] = []); a.push([Math.round(Date.now() / MIN), Math.round(p * 100), y]); if (a.length > 300) a.splice(0, a.length - 300); dirty = true; };
  const liveOf = k => { const a = (live[k] || []).filter(x => x[0] * MIN > Date.now() - 21 * D); if (!a.length) return { n: 0 }; const s = i => Math.round(a.reduce((q, x) => q + x[i], 0) / a.length * (i === 2 ? 100 : 1)); return { n: a.length, promised: s(1), hit: s(2) }; };
  const honest = k => { const l = liveOf(k); return l.n < 40 || l.hit >= l.promised - 20; };
  const ok = k => !!(on[k] && W[k]);
  // Пам'ять про назви поповнюється наживо: скільки разів місце з такою назвою лишилось у маршруті, а скільки — ні.
  // Так мережа помилок звикає до нових хибних назв (і забуває виправлені), не чекаючи нового навчання.
  // names: «назва|місце» → [скільки разів, скільки з них хибне]; де була назва востаннє підтверджена — [n, широта, довгота] під самою назвою
  let names = {}; const T0 = W.pomylky ? W.pomylky.T : null, seenP = new Map();
  if (T0) W.pomylky.T = { ...T0, P: { ...T0.P }, B: { ...T0.B } };
  const mixName = k => { if (!T0) return; const a = names[k]; if (k.includes('|')) { const b = T0.B[k] || [0, 0], f = 1 / (1 + a[0] / 40); W.pomylky.T.B[k] = [b[0] * f + a[0], b[1] * f + a[1]]; }   // що більше свіжих спостережень, то менше важить старе
    else if (a[0] >= 2) W.pomylky.T.P[k] = { m: a[0], lat: a[1], lon: a[2] }; };
  function learnName(e, l) { const E = NET.pomylky, q = seenP.get(e.id); if (q && l.t > q.t + 30000) { const same = e.pts.some(p => (p.label === q.label || Math.abs(p.t - q.t) < 90000) && E.km(p, q) < 1.5), k = E.cell(q), n = E.nl(q.label), a = names[k] || (names[k] = [0, 0]); a[0]++; if (!same) a[1]++; if (a[0] > 200) { a[0] /= 2; a[1] /= 2; } mixName(k);
      if (same) { const o = names[n]; names[n] = o && E.km({ lat: o[1], lon: o[2] }, q) < 1.5 ? [Math.min(200, o[0] + 1), o[1], o[2]] : [1, q.lat, q.lon]; mixName(n); }
      dirty = true; const ks = Object.keys(names); for (let i = 0; i < ks.length - 1200; i++) delete names[ks[i]]; seenP.delete(e.id); }
    if (!E.VAGUE.has(l.acc)) seenP.set(e.id, { t: l.t, label: l.label, lat: l.lat, lon: l.lon }); if (seenP.size > 600) seenP.delete(seenP.keys().next().value); }

  // ---------- 1. Помилки й 4. Читання: підказки до окремих цілей ----------
  const memo = new Map();
  function sus(e) {
    const last = e.pts[e.pts.length - 1]; if (NET.pomylky.VAGUE.has(last.acc) || !(W.pomylky.types || ['fpv']).includes(e.type)) return null;
    const p = M.cal(W.pomylky.cal, NET.pomylky.score(W.pomylky, e.type, e.pts)), q = e.pts.length > 1 ? e.pts[e.pts.length - 2] : null;
    return p >= W.pomylky.th ? { t: last.t, p: Math.round(p * 100), ...(q ? { km: Math.round(NET.pomylky.km(q, last)), from: NET.pomylky.base(q.label).split(',')[0] } : {}) } : null;
  }
  // unres — рядки допису, яких карта не знайшла: [{txt, t}], найновіший останнім
  function hint(e, unres) {
    const u = unres && unres[unres.length - 1]; if (!u) return null; const ps = (e.pts || []).filter(p => p.t <= u.t + MIN), pr = ps[ps.length - 1], pc = ps.slice().reverse().find(p => !NET.chytannia.VAGUE.has(p.acc));
    if (e.pts && e.pts.length && e.pts[e.pts.length - 1].t > u.t + 30000) return null;   // після невідомого місця канал уже назвав відоме
    const n = NET.chytannia.clean(u.txt); if (n.length < 2 || n.length > 60) return null;
    const r = NET.chytannia.predict(W.chytannia, { n, g: e.type === 'drone' ? 0 : 1, h1: pr ? hromI(pr) : -1, h2: pc ? hromI(pc) : -1, h0: ps[0] ? hromI(ps[0]) : -1, dt: pr ? (u.t - pr.t) / MIN : 0, lat: pr ? pr.lat : null, lon: pr ? pr.lon : null });
    return { txt: u.txt.slice(0, 60), t: u.t, ...(r.p >= W.chytannia.th ? { h: P.HR[r.h], p: Math.round(r.p * 100) } : {}) };
  }
  // Додає e.sus / e.hint; points, course, status тощо не чіпає. unresOf(e) → невідомі рядки цілі
  function annotate(evs, unresOf) {
    for (const e of evs) {
      if (e.status === 'ended' || e.video || e.type === 'arty') continue;
      const un = unresOf ? unresOf(e) : null, l = e.pts && e.pts[e.pts.length - 1], sig = (e.pts || []).length + '|' + (l ? l.t + '|' + l.lat + '|' + l.lon + '|' + l.label : '') + '|' + (e.scatter ? 1 : 0) + '|' + (un ? un.map(u => u.txt + u.t).join() : '');
      let c = memo.get(e.id);
      if (!c || c.sig !== sig) { c = { sig, sus: null, hint: null };
        if (ok('pomylky') && l && !e.scatter) try { c.sus = sus(e); } catch (x) { log('мережа помилок', x.message); }
        if (ok('chytannia') && un && un.length) try { c.hint = hint(e, un); } catch (x) { log('мережа читання', x.message); }
        if (l) judge(e, l); if (l && W.pomylky && e.type === 'fpv' && !e.scatter) learnName(e, l); if (c.sus) pend.set('s' + e.id, { t: l.t, lat: l.lat, lon: l.lon, label: l.label, p: c.sus.p / 100 });
        if (memo.size > 600) memo.clear(); memo.set(e.id, c); }
      if (c.sus && honest('pomylky')) e.sus = c.sus; if (c.hint) e.hint = c.hint;
    }
  }
  // сумнівна точка: коли прийшла наступна, дивимось, чи лишилась вона в маршруті на тому ж місці
  function judge(e, l) { const k = 's' + e.id, q = pend.get(k); if (!q || l.t <= q.t + 30000) return; pend.delete(k); const same = e.pts.some(p => (p.label === q.label || Math.abs(p.t - q.t) < 90000) && NET.pomylky.km(p, q) < 1.5); stat('pomylky', q.p, same ? 0 : 1); }

  // ---------- 2. Хвилі, 3. Ризик, 5. Тиша: стан району ----------
  let st = { at: 0 };
  function state(now = Date.now()) {
    if (now - st.at < 30000) return st.v; const v = { at: now, wave: [], risk: [], quiet: null };
    for (const [k, q] of pend) if (k[0] !== 's' && now >= q.till + 3 * MIN) { pend.delete(k); stat(q.net, q.p, q.net === 'khvyli' ? NET.khvyli.outcome(L, q.g, q.h, q.t) : NET.ryzyk.outcome(L, q.h, q.t)); }   // +3 хв: канал пише з невеликим запізненням
    if (ok('khvyli')) try { for (const g of [0, 1]) for (let h = 0; h < P.HR.length; h++) { if (L.since(g, h, now) > 45 * MIN) continue;
      const p = NET.khvyli.predict(W.khvyli, L, g, h, now, on.khvyli === 'prosto'); if (p < W.khvyli.th) continue; v.wave.push({ h: P.HR[h], g: g ? 'fpv' : 'drone', p: Math.round(p * 100) });
      const k = 'w' + g + h; if (!pend.has(k)) pend.set(k, { net: 'khvyli', g, h, t: now, till: now + NET.khvyli.W, p }); } if (!honest('khvyli')) v.wave = []; } catch (e) { log('мережа хвиль', e.message); }
    if (ok('ryzyk')) try { for (let h = 0; h < P.HR.length; h++) { const { p, u } = NET.ryzyk.predict(W.ryzyk, L, h, now); if (!NET.ryzyk.high(p, u)) continue; v.risk.push({ h: P.HR[h], p: Math.round(p * 100), u: Math.round(u * 100) });
      const k = 'r' + h; if (!pend.has(k)) pend.set(k, { net: 'ryzyk', h, t: now, till: now + NET.ryzyk.W, p }); } if (!honest('ryzyk')) v.risk = []; } catch (e) { log('мережа ризику', e.message); }
    if (ok('tysha')) try { const r = NET.tysha.rarity(W.tysha, rows, now); if (r && r.S < NET.tysha.LIM && r.min >= 30) v.quiet = { since: r.s, min: r.min }; } catch (e) { log('мережа тиші', e.message); }
    st = { at: now, v }; return v;
  }
  const dump = () => ({ v: 1, ev: old.concat(recent).map(e => [Math.round(e[0] / MIN), e[1], e[2]]), rows: rows.map((t, i) => Math.round((i ? t - rows[i - 1] : t) / MIN)), live, names });
  // кеш і стартовий файл можуть перекриватись; дві цілі в одну хвилину в одній громаді — це справді дві, тож беремо більшу з двох кількостей, а не викидаємо «повтори»
  function restore(s) { if (!s || s.v !== 1 || !Array.isArray(s.ev) || !Array.isArray(s.rows)) return; const now = Date.now(), lo = recent.length ? recent[0][0] : Infinity, cnt = l => { const m = new Map(); for (const e of l) { const k = Math.round(e[0] / MIN) + ',' + e[1] + ',' + e[2]; m.set(k, (m.get(k) || 0) + 1); } return m; };
    const a = cnt(old), b = cnt(s.ev.map(e => [e[0] * MIN, e[1], e[2]]).filter(e => e[0] < lo)); for (const [k, n] of b) if (n > (a.get(k) || 0)) a.set(k, n);
    old = []; for (const [k, n] of a) { const [t, g, h] = k.split(',').map(Number); if (t * MIN > now - KEEP) for (let i = 0; i < n; i++) old.push([t * MIN, g, h]); } old.sort((x, y) => x[0] - y[0]);
    let t = 0; rows = [...new Set(rows.concat(s.rows.map(d => (t += d) * MIN)))].filter(x => x > now - KEEP).sort((x, y) => x - y); for (const [k, q] of Object.entries(s.live || {})) if (!live[k] || !live[k].length) live[k] = q; for (const [k, a] of Object.entries(s.names || {})) if (!names[k]) { names[k] = a; mixName(k); } rebuild(); }
  return { on, collect, annotate, state, dump, restore, get dirty() { return dirty; }, set dirty(x) { dirty = x; }, liveOf, honest, stats: () => Object.fromEntries(Object.keys(NET).map(k => [k, { on: ok(k), stat: W[k] ? W[k].stat : null, live: liveOf(k), honest: honest(k) }])), get log() { return L; }, get rows() { return rows; } };
};
