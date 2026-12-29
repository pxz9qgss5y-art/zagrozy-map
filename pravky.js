'use strict';
// ===================== Правки власника карти =====================
// Усе, що адмін змінив у панелі (adminka/redaktor.js), лежить тут одним записом pravky.json: на диску й у «Збережених» Telegram, як решта кешів,
// тож перезапуск сервера нічого не стирає. Файли в репозиторії правки не міняють: вони лягають поверх, і кожну можна скасувати.
//
// Кожна зміна — заміна одного чи кількох значень (розділ, ключ, значення). У журналі лежить те, що було до неї, тому «Скасувати» завжди можливе.
//
// Правка цілі каналу й новий допис каналу про неї:
//  · правка тримається за дописи цілі (канал щоразу пише новий допис замість старого), а не за її поточний номер;
//  · нове місце, яке канал назвав після правки, додається в кінець маршруту: виправлене лишається, нове не губиться;
//  · «завершено» і заданий курс діють, доки канал не назве нового місця. «Прибрано» діє завжди, доки власник не поверне;
//  · що саме нове, вирішуємо за хвилинами місць, які канал уже назвав на мить правки (known), а не за годинником: канал пише із запізненням.
const MIN = 60000, HOUR = 3600e3, DAY = 24 * HOUR;
const TYPES = { fpv: 'FPV', drone: 'Шахед', molniya: 'Молнія', lancet: 'Ланцет', orlan: 'Орлан', zala: 'ZALA', supercam: 'Supercam', mavic: 'Мавік/скиди', recon: 'Розвідник', uav: 'Невизначений БпЛА', missile: 'Ракета', kab: 'КАБ', arty: 'Артобстріл', other: 'Загроза' };
const ENDS = { lost: 'сигнал зник', down: 'знешкоджено', fell: 'впала', water: 'впала у воду', open: 'впала на відкритій території', out: 'вилетіла за межі району', clear: 'відбій загрози' };
// cili — правки цілей каналу, own — додані цілі, evx — сховане з перегляду; ryadky, skip, ignore — дописи; mis, off, usr — місця; ukr — укриття;
// obj — свої позначки, front — лінія фронту; bereh — лінія нашого берега (куди летять FPV, коли канал назвав лише громаду); ui — вигляд, написи, оголошення, рівень; set — налаштування; loc — ключі local.json; pmx — не порушення перемир'я;
// zakr — закритий чат (zakryti.js): який вибрано, чи показувати, що означає кожна наліпка. У view() цього немає, тож сторінка про нього не знає
const SECT = ['cili', 'own', 'evx', 'ryadky', 'skip', 'ignore', 'mis', 'off', 'usr', 'ukr', 'obj', 'front', 'bereh', 'ui', 'set', 'loc', 'pmx', 'zakr'];
const HOLD = 10000;   // стільки чекають сповіщення після ручної зміни: скасували за цей час — нікому нічого не прийшло
const empty = () => ({ v: 1, n: 0, at: 0, s: Object.fromEntries(SECT.map(k => [k, {}])), log: [] });
const copy = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
const eq = (a, b) => a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const bare = id => String(id).replace('#n', '#');
const err = m => Object.assign(new Error(m), { user: true });   // помилка, яку показуємо власнику його словами
// слова власника: без службових символів і напрямних позначок, у межах довжини
const str = (x, n = 80, many = false) => String(x ?? '').normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069]/g, '').replace(many ? /[^\S\n]+/g : /\s+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const num = (x, a, b, what) => { const v = typeof x === 'string' ? +x.replace(',', '.') : +x; if (!isFinite(v) || x === '' || x == null) throw err(what + ': потрібне число'); if (v < a || v > b) throw err(`${what}: від ${a} до ${b}`); return v; };
const ll = (p, what = 'Точка') => { const la = +(p && p.lat), lo = +(p && p.lon); if (!p || p.lat == null || p.lon == null || !isFinite(la) || !isFinite(lo)) throw err(what + ': немає координат'); if (la < 44 || la > 52.5 || lo < 22 || lo > 40.5) throw err(what + ' не в межах України: перевірте, чи не переплутано широту й довготу'); return { lat: +la.toFixed(6), lon: +lo.toFixed(6) }; };
const color = c => { c = String(c || '').toLowerCase(); if (!/^#[0-9a-f]{6}$/.test(c)) throw err('Колір: потрібен вигляд #ff3d5a'); return c; };
const lineKey = l => String(l || '').replace(/^[^\p{L}\p{N}]+/u, '').replace(/\s+/g, ' ').trim().toLowerCase();
const isStart = q => q.acc === 'водосховище';   // точку над водою ставить сама карта, канал її не називав
const minute = t => Math.floor(t / MIN);
const knownOf = pts => { const k = {}; for (const q of pts || []) if (!isStart(q)) { const m = minute(q.t); k[m] = (k[m] || 0) + 1; } return k; };
const uptoOf = pts => (pts || []).reduce((m, q) => Math.max(m, q.t), 0);
// місця, які канал назвав уже після правки
const newPts = (p, pts) => { const c = {}; return (pts || []).filter(q => { if (isStart(q) || q.t <= (p.upto || 0) - 2 * MIN) return false; const m = minute(q.t); c[m] = (c[m] || 0) + 1; return c[m] > ((p.known || {})[m] || 0); }); };

// o: extra() — версії того, що сторінка має перечитати (лінія фронту, укриття, місця); norm(текст), maxActive(тип) → хв, chain(допис) → дописи тієї самої нитки каналу або null, changed(розділи) — застосувати, save() — зберегти
function create(o = {}) {
  const now = o.now || Date.now, norm = o.norm || (s => String(s).toLowerCase()), maxA = t => (o.maxActive ? o.maxActive(t) : 30) * MIN;
  let S = empty(), ready = false, idx = null, LAST = [], HID = [], GONE = new Map(), pub = null;
  const quiet = new WeakSet(), hold = new WeakMap();
  const reindex = () => { idx = new Map(); for (const [id, p] of Object.entries(S.s.cili)) for (const k of p.posts || []) { const q = idx.get(k); if (!q || (S.s.cili[q].at || 0) < (p.at || 0)) idx.set(k, id); } };
  const touch = secs => { if (secs.includes('cili')) idx = null; if (secs.some(x => x === 'ui' || x === 'obj')) pub = null; if (o.changed) o.changed(secs); if (o.save) o.save(); };

  // ---------- Збережене ----------
  const clean = x => { const r = empty(); if (!x || typeof x !== 'object' || !x.s) return r; for (const k of SECT) if (x.s[k] && typeof x.s[k] === 'object') r.s[k] = x.s[k]; r.n = +x.n || 0; r.at = +x.at || 0; r.log = Array.isArray(x.log) ? x.log.filter(e => e && Array.isArray(e.b)) : []; return r; };
  // x — збережений запис (null — його ще немає). Якщо власник устиг щось змінити до того, як запис прочитався, його зміни лягають поверх
  function load(x) {
    const a = clean(x), mine = S; if (mine.n) { for (const k of SECT) for (const e of mine.log) for (const [sec, id] of e.b) if (sec === k) { const v = mine.s[k][id]; if (v === undefined) delete a.s[k][id]; else a.s[k][id] = v; } a.log = mine.log.concat(a.log); a.n += mine.n; a.at = Math.max(a.at, mine.at); a.log.forEach((e, i) => { e.i = a.n - i; }); }
    S = a; ready = true; idx = null; pub = null; tidy(); if (o.changed) o.changed(SECT.slice(), true); return S;
  }
  function tidy(t = now()) {   // старе, що вже ні на що не впливає (дописи й цілі старші за 3 доби), прибираємо без запису в журнал
    for (const [id, p] of Object.entries(S.s.cili)) if (t - (p.at || 0) > 3 * DAY) delete S.s.cili[id];
    for (const [id, p] of Object.entries(S.s.own)) if (t - Math.max(p.at || 0, uptoOf(p.pts), p.exp || 0) > 3 * DAY) delete S.s.own[id];
    for (const [id, p] of Object.entries(S.s.ryadky)) if (t - p.t > 4 * DAY) delete S.s.ryadky[id];
    for (const [id, p] of Object.entries(S.s.skip)) if (t - p.at > 3 * DAY) delete S.s.skip[id];
    for (const k of ['evx', 'pmx']) for (const [id, at] of Object.entries(S.s[k])) if (t - at > 4 * DAY) delete S.s[k][id];
    idx = null;
  }
  const trimLog = () => { let size = 0; S.log = S.log.slice(0, 200).filter((e, i) => { size += JSON.stringify(e.b).length; return i < 20 || size < 6e5; }); };
  // ops: [[розділ, ключ, значення | null]]; what — що зроблено, словами. Повертає запис журналу або null, якщо нічого не змінилось
  function commit(ops, what, x = {}) {
    const back = [], secs = new Set();
    for (const [sec, id, val] of ops) { const M = S.s[sec]; if (!M) throw err('Невідомий розділ'); if (['__proto__', 'constructor', 'prototype'].includes(String(id))) throw err('Така назва не підходить');
      const old = Object.hasOwn(M, id) ? M[id] : null; if (eq(old, val ?? null)) continue;
      back.push([sec, id, old]); secs.add(sec); if (val == null) delete M[id]; else M[id] = val; }
    if (!back.length) return null;
    S.n++; S.at = now(); const e = { i: S.n, t: S.at, w: str(what, 200), b: back, ...(x.of ? { of: x.of } : {}) }; S.log.unshift(e); trimLog(); touch([...secs]); return e;
  }
  function undo(i) {
    const e = S.log.find(z => z.i === i); if (!e) throw err('Ця зміна вже застара, повернути її не можна'); if (e.u) throw err('Цю зміну вже скасовано');
    const r = commit(e.b.map(([s, id, v]) => { if (s === 'cili' && v) v = { ...v, at: now(), posts: [...new Set([...v.posts, ...((S.s.cili[id] || {}).posts || [])])] }; if (s === 'own' && v) v = { ...v, at: now() }; return [s, id, v]; }), e.of ? 'Повернуто: ' + e.w.replace(/^Скасовано: /, '') : 'Скасовано: ' + e.w, { of: i }); e.u = 1; if (e.of) { const p = S.log.find(z => z.i === e.of); if (p) delete p.u; } if (o.save) o.save(); return r || { i: S.n };
  }
  // скинути розділ (або все) до того, як у файлах карти й каналах
  function reset(secs, what) { return commit(secs.flatMap(k => Object.keys(S.s[k] || {}).map(id => [k, id, null])), what); }

  // ---------- Дописи: що з тексту каналу читає карта ----------
  const phrases = () => Object.values(S.s.ignore).map(p => p.k).filter(k => k && k.length >= 8);
  const lineOf = (l, t) => { const r = S.s.ryadky[lineKey(l)]; return r && Math.abs((t || now()) - r.t) < 12 * HOUR ? r : null; };   // той самий рядок в інший день — уже інша подія
  function postText(post, text, t) {
    if (S.s.skip[post]) return '';
    const ph = phrases(); if (ph.length) { const n = norm(text); if (ph.some(k => n.includes(k))) return ''; }
    if (!Object.keys(S.s.ryadky).length) return text;
    let ch = false; const L = String(text).split('\n').map(l => { const r = lineOf(l, t); if (!r) return l; ch = true; return r.to ? (l.match(/^[^\p{L}\p{N}]+/u) || [''])[0] + r.to : null; }).filter(x => x !== null);
    return ch ? L.join('\n') : text;
  }
  const offLine = name => !!S.s.off[norm(name)];   // «не показувати це місце»

  // ---------- Цілі ----------
  const keysOf = e => { const s = new Set(); for (const m of e.mem && e.mem.length ? e.mem : [e.id]) s.add(bare(m)); return s; };
  const viaChain = keys => { const s = new Set(); for (const k of keys) { const [post, i] = k.split('#'), c = o.chain && o.chain(post); if (c) for (const q of c) s.add(q + '#' + (i || 0)); } return s; };
  // які правки до яких цілей: спершу за дописами самої цілі; потім, якщо старих дописів уже немає, — за ниткою каналу
  function match(evs) {
    if (!idx) reindex(); const out = new Map(); if (!idx.size) return out; const used = new Set(), rest = [];
    for (const e of evs) { if (e.video) continue; let id = null; for (const k of keysOf(e)) { const q = idx.get(k); if (q && (!id || S.s.cili[q].at > S.s.cili[id].at)) id = q; } if (id) { out.set(e, id); used.add(id); } else rest.push(e); }
    for (const e of rest) { let id = null; for (const k of viaChain(keysOf(e))) { const q = idx.get(k); if (q && !used.has(q)) { id = q; break; } } if (id) { out.set(e, id); used.add(id); } }
    for (const [e, id] of out) { const p = S.s.cili[id]; for (const k of keysOf(e)) if (!p.posts.includes(k)) { p.posts.push(k); idx.set(k, id); if (o.saveLater) o.saveLater(); } if (p.posts.length > 400) p.posts.splice(0, p.posts.length - 400); }
    return out;
  }
  function patch(e, p, t) {
    const nw = newPts(p, e.pts), chan = e.status; e.adm = 1;
    if (nw.length) p.fresh = Math.max(p.fresh || 0, uptoOf(nw)); else delete p.fresh;
    if (p.type) e.type = p.type; if (p.count) e.count = p.count;
    if (p.pts) { e.pts = copy(p.pts).concat(nw.map(q => ({ ...q }))).sort((a, b) => a.t - b.t); e.t = Math.max(e.t, uptoOf(e.pts)); delete e.doubt; delete e.endP; if (e.pts.length) { delete e.nopos; delete e.lines; } }
    if (p.status === 'ended') { if (!nw.length) { e.status = 'ended'; e.endK = p.endK || 'lost'; delete e.stale; delete e.closedBy; delete e.exp; } }
    else if (p.status === 'active') { if (chan === 'ended' && !p.chEnd && !e.stale) { /* канал завершив її вже після правки — це новіше слово */ }
      else { const x = Math.max(p.exp || 0, nw.length ? uptoOf(nw) + maxA(e.type) : 0) || (p.at + maxA(e.type)); if (t < x) { e.status = 'active'; e.exp = x; delete e.stale; delete e.closedBy; delete e.endK; } else { e.status = 'ended'; e.stale = true; } } }
    else if (p.exp && (e.status !== 'ended' || e.stale)) { if (t < p.exp || nw.length && !e.stale) { e.status = 'active'; delete e.stale; e.exp = Math.max(p.exp, nw.length ? e.exp || 0 : 0); } else { e.status = 'ended'; e.stale = true; delete e.exp; } }
    if (p.kurs && !nw.length && e.status !== 'ended') { delete e.toward; if (p.kurs.to) e.toward = { label: p.kurs.to, ...(p.kurs.lat != null ? { lat: p.kurs.lat, lon: p.kurs.lon } : {}), transit: false, t: p.at, adm: 1 }; e.kursA = p.kurs; }
    if (p.note) e.note = p.note; if (p.num !== undefined) e.numA = p.num;
    if (p.mark === false) e.adm = 3;   // правка є, але позначки «виправлено вручну» власник не показує
    if (!p.pts && !p.type && !p.status && !p.kurs) e.admL = 1;   // шлях і тип — від каналу: така ціль і далі вчить мережу курсу
  }
  function ownEvent(id, p, t) {
    const pts = copy(p.pts || []), last = pts[pts.length - 1], at = Math.max(last ? last.t : 0, p.at0 || 0), key = 'admin/' + id + '#0';
    const e = { id: key, type: p.type, status: p.status === 'ended' ? 'ended' : 'active', count: p.count || 1, t: p.status === 'ended' ? Math.max(at, p.endAt || 0) : at, pts, header: 'Додано вручну', src: 'admin', srcs: ['адмін карти'], link: '', links: [''], mem: [key], adm: 2 };
    if (!pts.length) { e.nopos = true; e.lines = p.place ? [p.place] : []; }
    if (e.status === 'ended') e.endK = p.endK || 'lost'; else { const x = p.exp || at + maxA(p.type); if (t < x) e.exp = x; else { e.status = 'ended'; e.stale = true; } }
    if (p.kurs && e.status !== 'ended') { e.kursA = p.kurs; if (p.kurs.to) e.toward = { label: p.kurs.to, ...(p.kurs.lat != null ? { lat: p.kurs.lat, lon: p.kurs.lon } : {}), transit: false, t: p.at, adm: 1 }; }
    if (p.note) e.note = p.note; if (p.num !== undefined) e.numA = p.num;
    return e;
  }
  // evs — готові цілі каналів; повертає цілі з правками. Службове (тихо, затримка сповіщення) у браузер не йде
  function apply(evs, t = now(), ttl = 2 * HOUR) {
    const M = match(evs), out = [], last = []; HID = []; const offT = k => (S.s.ui['type.' + k] || {}).off;
    for (const e of evs) {
      const id = M.get(e), p = id && S.s.cili[id]; if (!p) { if (offT(e.type)) continue; out.push(e); last.push({ e, raw: null, id: null }); continue; }
      const raw = { type: e.type, count: e.count, status: e.status, stale: e.stale, t: e.t, pts: copy(e.pts), toward: e.toward, nopos: e.nopos, srcs: e.srcs, links: e.links };
      if (p.del) { GONE.set(id, { t, raw }); HID.push({ id: e.id, mem: p.posts }); continue; } patch(e, p, t); if (offT(e.type)) continue;
      if (p.quiet) quiet.add(e); if (p.at + HOLD > t) hold.set(e, 1); out.push(e); last.push({ e, raw, id });
    }
    for (const [id, p] of Object.entries(S.s.own)) { const e = ownEvent(id, p, t); if (t - Math.max(e.t, p.at) > ttl && e.status === 'ended' || offT(e.type)) continue;
      if (p.quiet) quiet.add(e); if (p.at + HOLD > t) hold.set(e, 1); out.push(e); last.push({ e, raw: null, id, own: true }); }
    LAST = last; return out;
  }
  const mayPush = e => !quiet.has(e) && !hold.has(e);
  const ofPost = post => { if (!idx) reindex(); return S.s.cili[idx.get(post + '#0')] || null; };   // правка цілі, до якої належить допис
  const hiddenPost = post => { if (S.s.skip[post]) return true; const p = ofPost(post); return !!(p && p.del); };   // не рахувати в підсумках
  const postId = m => bare(m).split('#')[0];
  const hiddenRec = r => { if (!r) return false; if (S.s.evx[r.id]) return true; const o = /^admin\/([\w-]+)#/.exec(r.id); if (o) return !S.s.own[o[1]];
    const mem = r.mem && r.mem.length ? r.mem : [r.id]; if (Object.keys(S.s.skip).length && mem.every(m => S.s.skip[postId(m)])) return true;
    if (!idx) reindex(); if (!idx.size) return false; for (const m of mem) { const p = S.s.cili[idx.get(bare(m))]; if (p && p.del) return true; } return false; };   // запис журналу цілей

  // ---------- Перевірка того, що надіслала панель ----------
  function route(pts, t) {
    if (!Array.isArray(pts)) throw err('Маршрут: очікувався список місць'); if (pts.length > 80) throw err('Маршрут: не більше 80 місць');
    let prev = 0; return pts.map((q, i) => { const p = ll(q, 'Місце ' + (i + 1)); let x = Math.round(+q.t); if (!isFinite(x) || !x) x = t; if (x > t + 5 * MIN) throw err(`Місце ${i + 1}: час у майбутньому`); if (x < t - 3 * DAY) throw err(`Місце ${i + 1}: час давніший за 3 доби`);
      if (x <= prev) x = prev + 1000; prev = x; return { ...p, t: x, label: str(q.label, 90) || 'місце на карті', acc: ACC.has(q.acc) ? q.acc : 'точка' }; });
  }
  const ACC = new Set(['точка', 'вулиця', "об'єкт", 'район', 'село', 'місцевість', 'траса', 'місто', 'громада', 'центр', 'неточно', 'водосховище', 'навчено', 'приблизно', 'пошук OSM', 'пошук Visicom']);
  function kursOf(k) { if (!k || k.mode === 'auto') return null; if (k.mode === 'none') return { none: 1 };
    const path = Array.isArray(k.path) ? k.path.slice(0, 40).map((q, i) => { const p = ll({ lat: q.lat ?? q[0], lon: q.lon ?? q[1] }, 'Курс, точка ' + (i + 1)); return [p.lat, p.lon]; }) : [];
    if (!path.length) throw err('Курс: не вказано, куди летить'); const z = path[path.length - 1], to = str(k.to, 60); return { path, ...(to ? { to, lat: z[0], lon: z[1] } : {}) }; }
  // спільні поля цілі; b — що змінив власник, p — попередня правка
  function fields(b, p, t) {
    const r = { ...p };
    if (b.type !== undefined) { if (!TYPES[b.type]) throw err('Невідомий тип цілі'); r.type = b.type; }
    if (b.count !== undefined) r.count = Math.round(num(b.count, 1, 99, 'Кількість'));
    if (b.pts !== undefined) r.pts = route(b.pts, t);
    if (b.kurs !== undefined) { const k = kursOf(b.kurs); if (k) r.kurs = k; else delete r.kurs; }
    if (b.num !== undefined) { if (b.num === '' || b.num === null) delete r.num; else r.num = Math.round(num(b.num, 0, 9999, 'Номер')) || null; }
    if (b.note !== undefined) { const n = str(b.note, 300, true); if (n) r.note = n; else delete r.note; }
    if (b.quiet !== undefined) { if (b.quiet) r.quiet = 1; else delete r.quiet; }
    if (b.mark !== undefined) { if (b.mark === false) r.mark = false; else delete r.mark; }
    if (b.minutes !== undefined) { if (b.minutes === '' || b.minutes === null) delete r.exp; else r.exp = t + num(b.minutes, 1, 1440, 'Скільки хвилин показувати') * MIN; }
    if (b.status !== undefined) { if (b.status === 'ended') { r.status = 'ended'; r.endK = ENDS[b.endK] ? b.endK : 'lost'; r.endAt = t; } else if (b.status === 'active') { r.status = 'active'; delete r.endK; delete r.endAt; if (r.exp && r.exp < t) delete r.exp; } else { delete r.status; delete r.endK; delete r.endAt; } }
    return r;
  }
  const nameOf = (e, p) => { const q = p && p.type || e && e.type, l = e && e.pts && e.pts[e.pts.length - 1]; return (TYPES[q] || 'Ціль') + (e && e.num ? ' №' + e.num : '') + (l ? ', ' + str(String(l.label).split(' — ')[0], 40) : ''); };
  const find = id => LAST.find(x => x.e.id === id || x.e.k === id || x.id && 'admin/' + x.id + '#0' === id);
  function editTarget(b) {
    const t = now(), id = String(b.id || ''), own = id.match(/^admin\/([\w-]+)#0$/);
    if (own) { const p = S.s.own[own[1]]; if (!p) throw err('Цієї цілі вже немає'); const r = fields(b, p, t); r.at = t; if (b.pts !== undefined && b.status === undefined && r.status !== 'ended' && b.minutes === undefined && p.exp && p.exp < t + MIN) delete r.exp;
      return commit([['own', own[1], r]], 'Змінено: ' + nameOf({ type: r.type, pts: r.pts, num: r.num })); }
    const f = find(id); if (!f) throw err('Цієї цілі вже немає на карті: можливо, канал оновив допис. Відкрийте список ще раз');
    const pid = f.id || 'c' + t.toString(36) + S.n.toString(36), p = S.s.cili[pid] || { posts: [...keysOf(f.e)] }, raw = f.raw || f.e, r = fields(b, p, t);
    // маршрут уже був виправлений, а зараз міняють щось інше: фіксуємо те, що на карті, разом із новими місцями каналу
    const kn = b.kn && typeof b.kn === 'object' && b.pts !== undefined ? Object.fromEntries(Object.entries(b.kn).slice(0, 300).map(([k, v]) => [+k || 0, +v || 0])) : null;
    if (r.pts && b.pts === undefined) r.pts = f.e.pts.filter(q => q).map(q => ({ lat: q.lat, lon: q.lon, t: q.t, label: q.label, acc: q.acc }));
    r.known = kn || knownOf(raw.pts); r.upto = kn && isFinite(+b.up) ? +b.up : uptoOf(raw.pts); if (b.status === 'active') r.chEnd = raw.status === 'ended'; r.at = t; delete r.del; delete r.fresh;
    return commit([['cili', pid, r]], 'Змінено: ' + nameOf(f.e, r));
  }
  function addTarget(b) {
    const t = now(); if (!TYPES[b.type]) throw err('Виберіть тип цілі'); const r = fields({ pts: [], ...b, status: undefined }, {}, t); r.at = r.at0 = t; r.type = b.type; const pl = str(b.place, 90); if (pl) r.place = pl;
    if (Object.keys(S.s.own).length > 200) throw err('Забагато цілей, доданих вручну'); const id = t.toString(36) + (S.n + 1).toString(36);
    const e = commit([['own', id, r]], 'Додано: ' + nameOf({ type: r.type, pts: r.pts })); return { ...e, id: 'admin/' + id + '#0' };
  }
  function removeTarget(id) {
    const own = String(id).match(/^admin\/([\w-]+)#0$/); if (own) { if (!S.s.own[own[1]]) throw err('Цієї цілі вже немає'); const p = S.s.own[own[1]]; return commit([['own', own[1], null]], 'Прибрано: ' + nameOf({ type: p.type, pts: p.pts })); }
    const f = find(id); if (!f) throw err('Цієї цілі вже немає на карті'); const t = now(), pid = f.id || 'c' + t.toString(36) + S.n.toString(36), p = S.s.cili[pid] || { posts: [...keysOf(f.e)] }, l = f.e.pts[f.e.pts.length - 1];
    return commit([['cili', pid, { ...p, del: 1, at: t, w: { type: f.e.type, num: f.e.num || null, label: l ? String(l.label).slice(0, 60) : '' } }]], 'Прибрано з карти: ' + nameOf(f.e));
  }
  function resetTarget(id) { const pid = S.s.cili[id] ? id : (find(id) || {}).id; if (!pid || !S.s.cili[pid]) throw err('У цієї цілі немає правок'); const f = LAST.find(x => x.id === pid), p = S.s.cili[pid]; return commit([['cili', pid, null]], (p.del ? 'Повернуто на карту: ' : 'Повернуто, як у каналі: ') + (f ? nameOf(f.e) : (TYPES[p.w && p.w.type] || 'Ціль') + (p.w && p.w.num ? ' №' + p.w.num : ''))); }

  // ---------- Що бачить панель ----------
  const FLD = { type: 'тип', count: 'кількість', status: 'стан', pts: 'маршрут', kurs: 'курс', num: 'номер', note: 'примітка', quiet: 'без сповіщень', exp: 'час на карті' };
  function targets() {
    const act = LAST.filter(x => x.e.status !== 'ended' && !x.own), list = LAST.map(({ e, raw, id, own }) => { const p = own ? S.s.own[id] : id ? S.s.cili[id] : null, c = raw || e;
      return { id: e.id, k: e.k || '', pid: id, own: !!own, type: e.type, count: e.count || 1, status: e.status, endK: e.endK || '', num: e.num ?? null, t: e.t, exp: e.exp || 0, nopos: !!e.nopos, lines: e.lines || [], srcs: e.srcs || [], links: e.links || [], video: !!e.video, stale: !!e.stale,
        pts: (e.pts || []).map(q => ({ lat: q.lat, lon: q.lon, t: q.t, label: q.label, acc: q.acc })), kurs: p && p.kurs || null, to: e.toward ? e.toward.label : '', course: e.course && e.course.path ? e.course.path : null, note: p && p.note || '', quiet: !!(p && p.quiet), mark: !(p && p.mark === false), numA: p && p.num !== undefined ? p.num : null, expA: p && p.exp || 0,
        ch: own ? [] : Object.keys(FLD).filter(k => p && p[k] !== undefined).map(k => FLD[k]), fresh: p && p.fresh || 0, kn: own ? null : knownOf(c.pts), up: own ? 0 : uptoOf(c.pts), say: raw ? { status: raw.status, type: raw.type, count: raw.count, last: raw.pts.length ? raw.pts[raw.pts.length - 1].label : '' } : null,
        // та сама ціль, яку вже веде канал: підказка, сама карта нічого не зливає
        twin: own && e.status !== 'ended' && e.pts.length && o.km ? (() => { const l = e.pts[e.pts.length - 1], q = act.find(x => x.e.type === e.type && x.e.pts.length && Math.abs(x.e.t - e.t) < 6 * MIN && o.km(x.e.pts[x.e.pts.length - 1], l) < 3); return q ? q.e.id : null; })() : null }; });
    const t = now(), gone = Object.entries(S.s.cili).filter(([, p]) => p.del).sort((a, b) => b[1].at - a[1].at).map(([id, p]) => { const g = GONE.get(id), r = g && t - g.t < 5000 ? g.raw : null, l = r && r.pts[r.pts.length - 1]; return { pid: id, at: p.at, ...(p.w || {}), live: !!(r && r.status !== 'ended'), more: r ? newPts(p, r.pts).length > 0 || (l ? l.t > p.at : false) : false, now: l ? l.label : '' }; });
    return { list, gone };
  }
  // те, що отримує кожна карта: написи, вигляд, оголошення, рівень, позначки
  function view(t = now()) {
    if (!pub) { const U = S.s.ui, types = {}, tx = {}, def = {}; for (const [k, v] of Object.entries(U)) { if (k.startsWith('type.')) { const { off, ...z } = v; if (Object.keys(z).length) types[k.slice(5)] = z; } else if (k.startsWith('text.')) tx[k.slice(5)] = v; else if (k.startsWith('def.')) def[k.slice(4)] = v; }
      const obj = Object.entries(S.s.obj).map(([id, x]) => ({ id, ...x })); pub = { types, tx, def, title: U.title || '', center: U.center || null, ogol: U.ogol || null, riven: U.riven || null, rz: U.rz || null, online: U.online !== false, fb: U.fb !== false, ...(U.pid ? { pid: U.pid } : {}), obj }; }
    const live = x => x && (!x.till || t < x.till), r = { ...pub, ...(o.extra ? o.extra() : {}), ogol: live(pub.ogol) ? pub.ogol : null, riven: live(pub.riven) ? pub.riven : null, obj: pub.obj.filter(x => live(x) && (!x.from || t >= x.from)) };
    const { known, auto, ...rv } = r.riven || {}; r.riven = r.riven ? rv : null; r.ver = require('crypto').createHash('sha1').update(JSON.stringify(r)).digest('hex').slice(0, 10); return r;
  }
  // рівень, заданий вручну й спокійніший за справжній, знімається сам, щойно з'являється нова ціль (якщо власник так лишив)
  function rivenCheck(evs, t = now()) { const r = S.s.ui.riven; if (!r || r.till && t > r.till || !r.auto) return false; const act = evs.filter(e => e.status !== 'ended').map(e => e.id), kn = new Set(r.known || []), nw = evs.filter(e => e.status !== 'ended' && !kn.has(e.id) && e.t > r.at - MIN); if (!nw.length) { if (act.some(x => !kn.has(x))) r.known = [...new Set([...kn, ...act])].slice(-200); return false; } commit([['ui', 'riven', null]], 'Рівень знято: з’явилась нова ціль'); return true; }

  return { load, commit, undo, reset, tidy, postText, lineOf, offLine, apply, mayPush, ofPost, hiddenPost, hiddenRec, editTarget, addTarget, removeTarget, resetTarget, targets, view, rivenCheck, kursOf,
    get ready() { return ready; }, get s() { return S.s; }, record: () => ready || S.n ? S : undefined, log: () => S.log, get n() { return S.n; }, get last() { return LAST; }, get hid() { return HID; } };
}
// заливка окупованої території тримається тих самих вершин, що й лінія: пересунули відрізок лінії — пересуваємо й край заливки
function occMove(occ, a, b) {
  const same = (x, y) => x && y && x[0] === y[0] && x[1] === y[1], key = q => q[0] + ',' + q[1], at = new Map(); occ.forEach((q, i) => { if (!at.has(key(q))) at.set(key(q), i); });
  let i = 0, j = 0; while (i < a.length && i < b.length && same(a[i], b[i])) i++; while (j < a.length - i && j < b.length - i && same(a[a.length - 1 - j], b[b.length - 1 - j])) j++;
  const IX = a.map(q => at.has(key(q)) ? at.get(key(q)) : -1), have = IX.filter(x => x >= 0), end = a.length - j; if (have.length < 2) return occ;   // лінія не є краєм заливки
  const dir = have[have.length - 1] > have[0] ? 1 : -1, mid = IX.slice(i, end).filter(x => x >= 0); let l = i - 1, r = end; while (l >= 0 && IX[l] < 0) l--; while (r < a.length && IX[r] < 0) r++;   // найближчі незмінені вершини, що є і в заливці
  const x = l >= 0 ? IX[l] : mid.length ? mid[0] - dir : null, y = r < a.length ? IX[r] : mid.length ? mid[mid.length - 1] + dir : null; if (x === null || y === null || (y - x) * dir < 1) return occ;   // у самому кінці лінії сусід у заливці — вже інша лінія
  const own = new Set(a.map(key)), A = Math.min(x, y), Z = Math.max(x, y), put = b.slice(i, b.length - j); if (occ.slice(A + 1, Z).some(q => !own.has(key(q)))) return occ;   // край заливки тут іде іншими точками — лишаємо, як є
  return [...occ.slice(0, A + 1), ...(dir > 0 ? put : put.reverse()), ...occ.slice(Z)];
}
module.exports = { create, occMove, TYPES, ENDS, SECT, HOLD, str, num, ll, color, err, lineKey, newPts, knownOf, uptoOf, copy };
