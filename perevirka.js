'use strict';
// ===================== Перевіряльник карти =====================
// Незалежно від розпізнавання звіряє те, що показує карта, з тим, що написано в каналах. Сам читає сирий текст дописів
// (заголовок, час, місце, кінець) і питає: чи кожна загроза каналу є на карті окремою ціллю, чи жодна не стоїть і не летить
// неможливо швидко, чи назва на карті та сама, що в каналі. Нічого не змінює сам: повертає список розбіжностей.
// Рух рахує код самої сторінки (public/index.html), тож помилку в ньому теж видно.
const vm = require('vm');
const MIN = 60000, R = Math.PI / 180;
const km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);
const brg = (a, b) => { const x = (b.lon - a.lon) * Math.cos((a.lat + b.lat) / 2 * R), y = b.lat - a.lat; return (Math.atan2(x, y) / R + 360) % 360; };
const turn = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const low = s => String(s || '').toLowerCase().replace(/[’`ʼ‘]/g, "'").replace(/\s+/g, ' ').trim();
const VAGUE = new Set(['місто', 'громада', 'водосховище', 'центр', 'центр громади (приблизно)']);
const GUESS = a => /^пошук/.test(a) || ['навчено', 'приблизно', 'неточно'].includes(a);
// ---------- Канал: власне коротке читання допису, без розпізнавання карти ----------
const TYPES = [['fpv', /fpv|фпв/i], ['drone', /шахед|мопед|герань/i], ['arty', /артобстр|обстріл|обстрел/i], ['missile', /ракет/i], ['kab', /(^|[^а-яіїє])каб([^а-яіїє]|и|ів|$)/i], ['molniya', /молні|молни/i], ['lancet', /ланцет/i], ['uav', /бпла|розвід|орлан|zala|supercam/i]];
const ENDW = /впав|впала|упав|упал|детонац|сигнал\s+(зник|пропал)|(^|\s)зник|пропав|відбій|отбой|збит|сбит|знищ|уничтож|знешкодж|приземл|завершен|за меж|минув|чисто(?![а-яіїєґ])/i, GOON = /продовж|повторн|(^|\s)ще\s/i;
const DIRECT = /^(транзит|напрям|в напрям|у напрям|курс|в бік|у бік|в сторону|у сторону|рухається|летить|прямує)/i;
const HARM = /прильот|приліт|влучан|влучил|уражен|вибух|пошкодж|постражд|поранен|загин|зруйн|пожеж|наслідк|вихід|дорозвід/i;
const RD = new Map();
function read(text) {   // → {type, ended, rows:[{hm, x, key, kind}]}
  let v = RD.get(text); if (v) return v;
  const L = String(text || '').split('\n').map(s => s.trim()).filter(Boolean), head = L[0] || '', rows = [];
  for (const l of L.slice(1)) { const s = l.replace(/^[^\p{L}\p{N}]+/u, ''), m = s.match(/^(\d{1,2})[:.](\d{2})\s*[-–—:]?\s*(.+)$/u); if (!m) continue;
    const x = m[3].trim(), kind = ENDW.test(x) && !GOON.test(x) ? 'end' : DIRECT.test(x) ? 'dir' : HARM.test(x) ? 'harm' : 'place'; rows.push({ hm: m[1].padStart(2, '0') + ':' + m[2], x, key: m[1].padStart(2, '0') + ':' + m[2] + ' ' + low(x), kind }); }
  const ty = TYPES.find(([, re]) => re.test(head));
  v = { type: ty && /загроз|обстр|увага|тривог|шахед|fpv|ракет|каб/i.test(head) ? ty[0] : null, ended: /^[^\p{L}\p{N}]*(🟢|✅)/u.test(head) || rows.some(r => r.kind === 'end'), rows, core: new Set(rows.filter(r => r.kind !== 'end').map(r => r.key)) };
  if (RD.size > 4000) RD.clear(); RD.set(text, v); return v;
}
const sameType = (a, b) => a === b || [a, b].every(t => ['fpv', 'mavic'].includes(t)) || [a, b].some(t => ['uav', 'other', 'recon'].includes(t));
const within = (a, b) => { if (!a.size) return false; for (const x of a) if (!b.has(x)) return false; return true; };
// ---------- Назви: чи та сама назва в каналі й на карті ----------
const GEN = new Set(['село', 'сел', 'смт', 'місто', 'район', 'мкр', 'вул', 'вулиця', 'громада', 'мтг', 'стг', 'отг', 'біля', 'поблизу', 'напрямок', 'підліт', 'дачі', 'сади', 'гаражі', 'завод', 'траса', 'острів', 'балка', "кар'єр", 'стара', 'старий', 'нова', 'новий', 'навпроти', 'від', 'лбз', 'центр', 'над', 'водосховищем', 'або', 'ринок', 'школа', 'лікарня', 'пошук', 'села', 'селища', 'міста']);
const GENN = new Set();   // ті самі слова після зведення літер
const words = s => low(s).replace(/[іїы]/g, 'и').replace(/[єэ]/g, 'е').replace(/ґ/g, 'г').replace(/[«»"“”().,№#/\\–—-]/g, ' ').split(' ').filter(Boolean).map(w => /^(сш|зош|сзош|нвк|гимназия|лицей)$/.test(w) ? 'школа' : w);
const stem = w => w.replace(/'/g, '').slice(0, 5);
for (const w of GEN) for (const x of words(w)) GENN.add(x);
function sameName(raw, label, alias) {
  const A = words(raw), B = words(label), al = alias || {}, more = A.flatMap(w => al[w] ? words(al[w]) : []);
  const a = A.concat(more).filter(w => w.length > 1), b = B.filter(w => w.length > 1), sb = new Set(b.map(stem));
  const na = A.filter(w => /^\d+$/.test(w)), nb = B.filter(w => /^\d+$/.test(w)); if (na.length && nb.length && !na.some(x => nb.includes(x))) return false;   // «СШ №5» ≠ «Школа №3»
  const own = a.filter(w => !GENN.has(w)), use = A.some(w => w.length > 1 && !GENN.has(w)) ? own : a;
  if (!use.length || !b.length) return true;
  if (use.some(w => sb.has(stem(w)) || b.some(z => z.length > 3 && w.length > 3 && (z.startsWith(w.slice(0, 4)) || w.startsWith(z.slice(0, 4)))))) return true;
  const ini = b.filter(w => /^[а-яіїєґ]/.test(w)).map(w => w[0]).join(''); return use.some(w => w.length >= 2 && w.length <= 5 && ini.includes(w));   // «НЗФ» ↔ «Нікопольський завод феросплавів»
}
// ---------- Рух: той самий код, що на сторінці ----------
function motion(html, now) {
  const cut = (a, b, inc = '') => { const i = html.indexOf(a), j = html.indexOf(b, i + 1); if (i < 0 || j < 0) throw new Error('не знайдено на сторінці: ' + a); return html.slice(i, j) + inc; };
  const fn = n => { const i = html.indexOf('function ' + n + '('); if (i < 0) return ''; let d = 0; for (let k = html.indexOf('{', i); k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && !--d) return html.slice(i, k + 1) + ';'; } return ''; };
  // межі громад і їхні функції: без них кожна ціль, для якої канал назвав лише громаду, давала хибне «значок не рухається: AREAS is not defined» (25.12)
  const AREAS = {};
  const clock = { t: now }; class D extends Date { constructor(...x) { if (x.length) super(...x); else super(clock.t); } static now() { return clock.t; } }
  const ctx = vm.createContext({ Math, console: { log() { }, warn() { }, error() { } }, Date: D, REPLAY: false, P: { est: true }, FRONTD: null, reduce: false, shortPl: s => s, predict: () => null, AREAS });
  vm.runInContext(cut('const PRED={', '}};', '}};\n') + cut('const R=Math.PI/180,km=', 'const fmtKm') + cut('const llp=', 'function animateMove') + fn('inArea') + fn('areaNear') + cut('const EST=new Map()', 'function motStart(e)') + cut('function speedOf(e)', 'function stateOf(e)') + ';this.__m=e=>{TRK.clear();const g=motOf(e);return g&&{end:g.path?g.cmax:null,src:g.src,leg:(g.legMs||0)+(g.arr&&g.arr>Date.now()?g.arr-Date.now():0),at:t=>{const m=motPos(g,t);return{lat:m.p.lat,lon:m.p.lon,disp:m.disp||0}}}}', ctx);
  return { clock, of: e => ctx.__m(e), areas: a => { for (const k in a) AREAS[k] = a[k]; } };
}
const VLIM = { drone: 200, fpv: 125, mavic: 80, molniya: 160, lancet: 150, other: 220 };   // км/год: шахед до ~180, FPV до 100–120 (зі слів власника карти)
const LIFE = { arty: 30, fpv: 20, mavic: 45, molniya: 40, lancet: 40, uav: 60, drone: 90, missile: 15, kab: 15 };
const GRACE = 90000;   // оновлюючи ціль, канал видаляє старий допис за кілька секунд; якщо обидва стоять довше — це дві цілі
// ---------- Самі правила ----------
// s: { now, evs (цілі карти, кожна з mem — номерами дописів), posts: [{key, ch, id, seen, text, dbg}], rowTime(hm, t) → мс }
function create(o = {}) {
  const alias = Object.fromEntries(Object.entries({ ...(o.alias || {}) }).map(([k, v]) => [low(k), v]));
  let mot = null; if (o.html) try { mot = motion(o.html, Date.now()); } catch (e) { (o.log || (() => { }))('перевіряльник: рух не перевіряється —', e.message); }
  const okName = new Set((o.okNames || []).map(p => p.map(low).join('|')));
  function check(s) {
    if (mot && s.areas) mot.areas(s.areas);
    const now = s.now, out = [], add = (code, sev, e, why, x = {}) => out.push({ code, sev, id: e ? e.id : x.post || '', num: e && e.num || null, type: e ? e.type : x.type || null, why, ...x });
    const posts = s.posts.map(p => ({ ...p, r: read(p.text) })).filter(p => p.r.type && p.r.type !== 'arty'), byKey = new Map(posts.map(p => [p.key, p]));
    const cnt = {}; for (const p of s.posts) cnt[p.ch] = (cnt[p.ch] || 0) + 1;
    const main = s.main || Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    const chans = [...new Set(posts.map(p => p.ch))];
    // оновлений допис замінює попередній; якщо обидва стоять довше за GRACE — канал лишив дві окремі загрози
    for (const p of posts) p.old = posts.some(q => q.ch === p.ch && q.id > p.id && q.r.type === p.r.type && within(p.r.core, q.r.core) && now - Math.max(q.seen, p.seen) < GRACE);
    const last = p => { let t = p.t; for (const r of p.r.rows) { const x = s.rowTime ? s.rowTime(r.hm, p.t) : null; if (x && x > t - 6 * 3600e3) { t = x; break; } } return t; };
    const live = p => !p.old && !p.r.ended && p.r.rows.length > 0 && now - Math.max(last(p), p.t) < (LIFE[p.r.type] || 30) * MIN - 2 * MIN;
    const own = new Map();   // допис → цілі карти, що його містять
    for (const e of s.evs) for (const m of e.mem || [e.id]) { const k = String(m).split('#')[0]; if (!own.has(k)) own.set(k, []); if (!own.get(k).includes(e)) own.get(k).push(e); }
    for (const e of s.evs) for (const l of e.links || []) { const k = String(l).replace('https://t.me/', ''); if (!own.has(k)) own.set(k, []); if (!own.get(k).includes(e)) own.get(k).push(e); }
    // 1. Кожна загроза, яку канал зараз веде, є на карті окремою активною ціллю
    const MP = posts.filter(p => p.ch === main), rest = posts.filter(p => p.ch !== main && !MP.some(q => q.r.type === p.r.type && [...p.r.core].some(x => q.r.core.has(x))));
    for (const p of MP.concat(rest)) { if (!live(p) || now - p.seen < 8000) continue; const E = own.get(p.key) || [];
      if (!E.length) add('zahubleno', 3, null, 'канал веде загрозу, а на карті її немає', { post: p.key, type: p.r.type });
      else if (!E.some(e => e.status !== 'ended') && !posts.some(q => q.ch !== p.ch && q.r.ended && q.r.type === p.r.type && within(p.r.core, q.r.core) && !posts.some(z => z.ch === p.ch && z.r.ended && within(q.r.core, z.r.core)))) add('zavershena', 3, E[0], 'канал веде загрозу, а на карті вона завершена', { post: p.key }); }
    for (const e of s.evs) { const mine = [...new Set((e.mem || []).map(m => String(m).split('#')[0]))].map(k => byKey.get(k)).filter(Boolean);
      for (const ch of chans) { const l = mine.filter(p => p.ch === ch && !p.old && now - p.seen > GRACE); if (l.length < 2) continue;
        if (ch !== main && mine.some(p => p.ch === main)) continue;   // дзеркало інколи лишає видалений допис
        if (l.some(live)) add('zlyto', 3, e, 'дві загрози каналу злито в одну ціль', { posts: l.map(p => p.key) }); else add('zlyto0', 1, e, 'дві завершені загрози каналу злито в одну ціль', { posts: l.map(p => p.key) }); }
      if (e.status === 'ended' || e.video || e.type === 'arty') continue;
      if (e.mem && mine.length && mine.every(p => p.r.ended) && now - Math.max(...mine.map(p => p.seen)) > 20000) add('vysyt', 2, e, 'канал уже завершив загрозу, а на карті вона активна', { posts: mine.map(p => p.key) });
      const p0 = mine.filter(p => p.ch === main && !p.old).sort((a, b) => b.id - a.id)[0];
      if (p0 && !sameType(p0.r.type, e.type)) add('typ', 2, e, 'тип на карті інший, ніж у каналі', { post: p0.key });
      // 2. Рух
      const pts = e.pts || []; if (!pts.length || e.nopos) continue;
      if (pts.some(q => !isFinite(q.lat) || !isFinite(q.lon) || q.lat < 46.8 || q.lat > 48.6 || q.lon < 33 || q.lon > 36)) { add('poza', 3, e, 'точка поза районом'); continue; }
      if (pts[pts.length - 1].t > now + 5 * MIN) add('chas', 2, e, 'час точки в майбутньому');
      if (mot && !(e.exp && now > e.exp)) { mot.clock.t = now; let g = null, bad = null; try { g = mot.of(e); } catch (x) { bad = x.message; }
        if (!g) add('stoit', 3, e, 'значок не рухається' + (bad ? ': ' + bad : ''));
        else { const lim = VLIM[e.type] || VLIM.other; let v0 = Infinity, v1 = 0; for (const dt of [g.leg + 15000, g.leg + 90000]) { const a = g.at(now + dt), b = g.at(now + dt + 5000), v = km(a, b) / 5 * 3600; if (g.src === 'transit' && a.disp >= g.end - 0.05) continue; v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
          if (v0 < 5) add('stoit', 3, e, 'значок не рухається'); if (v1 > lim) add('shvydko', 2, e, 'значок летить ' + Math.round(v1) + ' км/год', { v: Math.round(v1) }); } }
      const f = pts.filter(q => !VAGUE.has(q.acc));
      // прямий політ, позначений «переліком місць»: зони по хвилинах без розворотів
      if (e.scatter && e.type === 'drone' && (e.count || 1) <= 1 && f.length >= 3) { const z = []; for (const q of f) { const l = z[z.length - 1]; if (l && Math.abs(q.t - l.t) < 30000) { l.lat = (l.lat * l.n + q.lat) / (l.n + 1); l.lon = (l.lon * l.n + q.lon) / (l.n + 1); l.n++; } else z.push({ lat: q.lat, lon: q.lon, t: q.t, n: 1 }); }
        const seg = []; for (let i = 1; i < z.length; i++) if (km(z[i - 1], z[i]) >= 4) seg.push([brg(z[i - 1], z[i]), km(z[i - 1], z[i]) / (Math.max(0, z[i].t - z[i - 1].t) / 3600e3 + 1 / 60)]);
        if (seg.length && seg.every(q => q[1] < 500) && !seg.some((q, i) => i && turn(q[0], seg[i - 1][0]) > 130) && new Set(f.map(q => q.label)).size === f.length) add('marshrut', 2, e, 'прямий політ показано переліком місць, без лінії'); }
      // кожна точка цілі має стояти в дописах саме цієї цілі: з тією самою назвою й у ту саму хвилину
      if (mine.length && s.rowTime && f.length <= 40) { const rows = mine.flatMap(p => p.r.rows.map(r => ({ x: r.x, t: s.rowTime(r.hm, p.t) }))); const bad = f.filter(q => !rows.some(r => Math.abs(r.t - q.t) < 90000 && (sameName(r.x, q.label, alias) || okName.has(low(r.x) + '|' + low(q.label.split(',')[0])))));
        if (rows.length && bad.length) add('chuzha', 2, e, 'точки «' + bad[0].label + '» у цю хвилину немає в дописах цілі', { name: bad[0].label, at: bad[0].t }); }
      if (e.toward && e.toward.transit && e.toward.far && !(e.course && e.course.src === 'transit') && pts[pts.length - 1].t <= (e.toward.t || 0) + MIN && now - (e.toward.t || now) < 8 * MIN) add('tranzyt', 1, e, 'канал назвав місто транзиту, а курсу туди немає');
    }
    // 3. Дублі: одна загроза каналу — дві активні цілі
    const act = s.evs.filter(e => e.status !== 'ended' && !e.video && e.type !== 'arty'), mk = e => [...new Set((e.mem || []).map(m => String(m).split('#')[0]))].map(k => byKey.get(k)).filter(p => p && live(p));
    for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) { const A = mk(act[i]), B = mk(act[j]); if (A.some(p => B.some(q => p.ch !== q.ch && p.r.core.size > 1 && p.r.core.size === q.r.core.size && within(p.r.core, q.r.core)))) add('dubl', 2, act[j], 'одну загрозу показано двічі', { with: act[i].id }); }
    // 4. Назви й місця: чи карта прочитала те, що написав канал
    for (const p of posts) { if (!p.dbg || now - p.t > 3 * 3600e3) continue; const E = own.get(p.key); if (!E || !E.length) continue; const e = E.find(x => x.status !== 'ended') || E[0];
      for (const [raw, res] of p.dbg) { const x = raw.replace(/^[^\p{L}\p{N}]+/u, '').replace(/^\d{1,2}[:.]\d{2}\s*[-–—:]?\s*/, '').trim(); if (!x) continue; const kind = ENDW.test(x) && !GOON.test(x) ? 'end' : DIRECT.test(x) ? 'dir' : 'place';
        if (/^→ /.test(res)) { const lb = res.slice(2).replace(/\s*\([^()]*(\([^()]*\))?[^()]*\)\s*$/, ''), acc = (res.match(/\(([^()]*(?:\([^()]*\))?)\)\s*$/) || [])[1] || '';
          if (kind === 'end') { add('status', 2, e, 'слово про кінець прочитано як місце: ' + x, { name: x, post: p.key }); continue; }
          if (!sameName(x, lb, alias) && !okName.has(low(x) + '|' + low(lb.split(',')[0]))) add('nazva', 2, e, 'канал пише «' + x + '», карта показує «' + lb + '»', { name: x, label: lb, post: p.key }); }
      } }
    // останнє місце, яке назвав канал, має бути на карті або карта має сказати, що не знає його
    for (const p of MP) { if (!live(p) || now - p.seen < 8000) continue; const e = (own.get(p.key) || []).find(x => x.status !== 'ended'); if (!e || e.scatter) continue;
      const row = p.r.rows.find(r => r.kind === 'place'); if (!row || /(МТГ|СТГ|ОТГ|ТГ|громад[аи])$/i.test(row.x) || p.r.rows[0].kind !== 'place') continue; const t = s.rowTime ? s.rowTime(row.hm, p.t) : null;
      const on = (e.pts || []).some(q => (t == null || Math.abs(q.t - t) < 130000) && sameName(row.x, q.label, alias));
      if (s.pending && s.pending(p, row.x)) continue;
      if (!on && !(e.doubt || []).some(q => sameName(row.x, q.label, alias)) && !(e.hint && low(e.hint.txt || '').slice(0, 10) === low(row.x).slice(0, 10))) add('movchky', 2, e, 'останнє місце каналу «' + row.x + '» на карті не показано, і карта про це не каже', { name: row.x, post: p.key }); }
    for (const n of s.names || []) if (ENDW.test(n) || DIRECT.test(n)) add('status', 2, null, 'слово про стан рахується місцем: ' + n, { name: n });
    return out;
  }
  return { check, motion: !!mot };
}
// новий допис продовжує старий: усі рядки старого на місці; у довшому канал інколи виправляє хвилину (±2 хв), та лише в одному рядку
const mins = k => +k.slice(0, 2) * 60 + +k.slice(3, 5);
const goesOn = (a, b) => { if (within(a, b)) return true; if (a.size < 2) return false; let ex = 0; for (const x of a) { if (b.has(x)) { ex++; continue; } const n = x.slice(6), t = mins(x); let ok = false; for (const y of b) if (y.slice(6) === n && Math.abs((mins(y) - t + 2160) % 1440 - 720) <= 2) { ok = true; break; } if (!ok) return false; } return ex > 0 && ex >= a.size - 1; };
// ---------- Окремі цілі каналу: яка з них якому допису належить ----------
// Основний канал тримає для кожної цілі один допис: оновлюючи, пише новий з усіма старими рядками, а попередній видаляє.
// Тому два дописи, що обидва стоять, — дві різні цілі, і зливати їх в одну не можна ніколи. Дзеркала пишуть той самий текст.
// posts: [[ключ, {t, seen, text}]] → Map(ключ допису → ключ цілі основного каналу); чого певно не знаємо — того в Map немає.
function threads(posts, now, main, hist) {
  const L = [], of = new Map(), by = {}, has = new Set(posts.map(p => p[0]));
  for (const [key, p] of posts) { const r = read(p.text); if (!r.type || !r.rows.length) continue; const [ch, id] = key.split('/'); const x = { key, ch, id: +id || 0, r, seen: p.seen || p.t || 0, t: p.t, txt: low(p.text) }; L.push(x); by[ch] = (by[ch] || 0) + 1; }
  const m = main || Object.keys(by).sort((a, b) => by[b] - by[a])[0]; if (!m) return { of, live: new Map(), main: null };
  const M = L.filter(x => x.ch === m).sort((a, b) => a.id - b.id), gone = new Set();
  for (let j = 0; j < M.length; j++) { const b = M[j]; let best = null;   // чий це новіший допис: найбільше спільних рядків, з рівних — останній
    for (let i = j - 1; i >= 0 && i > j - 60; i--) { const a = M[i]; if (gone.has(a.key) || a.r.type !== b.r.type || a.r.ended || now - Math.max(a.seen, b.seen) >= GRACE || !goesOn(a.r.core, b.r.core)) continue; if (!best || a.r.core.size > best.r.core.size) best = a; }
    // той самий новий допис уже продовжує інший, видалений — отже той, що стоїть, лишається окремою ціллю
    if (best && hist) for (let id = b.id - 1; id > b.id - 60; id--) { const k = m + '/' + id, h = has.has(k) ? null : hist[k]; if (!h || !h.text) continue; const r = read(h.text); if (r.type === b.r.type && !r.ended && r.core.size >= best.r.core.size && goesOn(r.core, b.r.core)) { best = null; break; } }
    if (best) { gone.add(best.key); b.prev = best; } }
  const root = x => { while (x.prev) x = x.prev; return x.key; }; for (const x of M) of.set(x.key, root(x));
  const same = (a, b) => a.r.type === b.r.type && (within(a.r.core, b.r.core) || within(b.r.core, a.r.core));
  for (const x of L) { if (x.ch === m) continue; let c = M.filter(y => y.txt === x.txt && Math.abs(y.t - x.t) < 120000); if (!c.length) c = M.filter(y => same(x, y) && Math.abs(y.t - x.t) < 30 * MIN);
    const k = [...new Set(c.map(root))]; if (k.length === 1) of.set(x.key, k[0]); }
  const done = x => L.some(y => y.ch !== m && y.r.ended && y.r.type === x.r.type && of.get(y.key) === of.get(x.key) && within(x.r.core, y.r.core));   // дзеркало вже написало кінець цієї ж цілі
  return { of, live: new Map(M.filter(x => !gone.has(x.key) && !x.r.ended && !done(x)).map(x => [of.get(x.key), x.t])), main: m };   // live: ціль → коли канал востаннє про неї написав
}
// ---------- Журнал перевірок: що знайдено, відколи й коли зникло ----------
const TITLE = { zahubleno: 'Загрози з каналу немає на карті', zavershena: 'Канал веде загрозу, а на карті вона завершена', zlyto: 'Дві загрози злито в одну', zlyto0: 'Дві завершені загрози злито в одну', vysyt: 'Канал завершив, а на карті активна', typ: 'Інший тип загрози', poza: 'Точка поза районом', chas: 'Час у майбутньому', stoit: 'Значок стоїть', shvydko: 'Значок летить надто швидко', marshrut: 'Зник маршрут', chuzha: 'Точка не з цього допису', tranzyt: 'Транзит без курсу', dubl: 'Одну загрозу показано двічі', nazva: 'Інша назва місця', status: 'Слово про кінець стало місцем', movchky: 'Місце пропущено мовчки' };
function journal(keep = 120, hold = 20000) {
  const open = new Map(), log = [], n = {}; let runs = 0, last = 0;
  const keyOf = i => i.code + '|' + (i.name ? i.name + '>' + (i.label || '') : i.posts ? i.posts.join('+') : i.post || i.id);
  return {   // помилкою вважаємо лише те, що тримається довше за hold: поки дописи різних каналів надходять, карта й канал розходяться на секунди
    note(list, now) { runs++; last = now; const seen = new Set(), fresh = [];
      for (const i of list) { const k = keyOf(i); if (seen.has(k)) continue; seen.add(k); let x = open.get(k); if (!x) open.set(k, x = { code: i.code, sev: i.sev, num: i.num, type: i.type, why: i.why, id: i.id, t0: now, t1: now, ok: false }); x.t1 = now;
        if (!x.ok && now - x.t0 >= hold) { x.ok = true; n[x.code] = (n[x.code] || 0) + 1; log.unshift(x); if (log.length > keep) log.length = keep; fresh.push(x); } }
      for (const [k, x] of open) if (!seen.has(k) && now - x.t1 > 15000) open.delete(k);
      return fresh; },
    state: () => ({ runs, last, now: [...open.values()].filter(x => x.ok), log, n }), TITLE };
}
module.exports = { create, journal, threads, TITLE, read, sameName, km, GUESS, VAGUE, LIFE, GRACE };
