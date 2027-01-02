'use strict';
// ===================== Дії адмін-панелі =====================
// Панель (adminka/redaktor.js) надсилає {a: 'дія', …}, сервер перевіряє вхід (adminka.js) і викликає її тут. Читати можна з відкритою панеллю,
// змінювати — лише після «Відкрити редагування» (окремий замок). Кожна зміна йде через pravky.js: там журнал і «Скасувати».
// S — те, що дає server.js: теперішні дані карти й функції, які застосовують зміни.
const { TYPES, str, num, ll, color, err, lineKey } = require('./pravky');
const MIN = 60000, HOUR = 3600e3, DAY = 24 * HOUR;
const has = (o, k) => Object.hasOwn(o, k), yes = v => v === true || v === 1 || v === '1' || v === 'true';
// Шари й вимикачі сторінки, для яких власник задає, що бачить людина, яка ще нічого не міняла
const DEFS = { labels: 'Підписи біля цілей', est: 'Рух цілей між дописами', comets: 'Сліди за цілями', ended: 'Завершені цілі', front: 'Лінія фронту', ukr: 'Укриття громади', alarm: 'Офіційні тривоги', heat: 'Теплова карта', corr: 'Коридори польотів', pred: 'Прогноз напрямку', d3: '3D', iso: 'Зони часу до цілі', grid: 'Сітка', radar: 'Малий радар', hpulse: 'Пульс громад', bigui: 'Великі кнопки', hc: 'Високий контраст', eco: 'Економний режим', unc: 'Коло неточності' };

module.exports = function (S) {
  const PR = S.PR, now = S.now || Date.now, norm = S.norm;
  const id = () => 'a' + now().toString(36) + (PR.n + 1).toString(36);
  const one = (sec, k, v, what) => PR.commit([[sec, k, v]], what);
  const time = (x, what) => { if (x == null || x === '' || x === 0) return 0; const t = typeof x === 'number' ? x : Date.parse(x); if (!isFinite(t)) throw err(what + ': незрозуміла дата'); return t; };

  // ---------- Налаштування сервера ----------
  // k — ключ, g — група, l — назва, d — пояснення, t — вид поля, def — як у файлах карти, on — застосувати
  const T3 = [['merezha', 'нейромережа'], ['prosto', 'простий розрахунок'], ['ni', 'вимкнено']], net3 = v => v === 'prosto' ? 'prosto' : v ? 'merezha' : 'ni';
  const SET = [
    { k: 'channels', g: 'Канали', l: 'Канали, які читає карта', d: 'Назва каналу або посилання t.me. Телеграм-акаунт карти підписується на кожен доданий канал.', t: 'list', def: S.def.channels },
    { k: 'defType', g: 'Канали', l: 'Тип, коли канал його не назвав', t: 'sel', opt: Object.entries(TYPES), def: S.def.defType },
    { k: 'poll', g: 'Канали', l: 'Як часто перечитувати сайт t.me, секунд', d: 'Запасний шлях: через Telegram дописи приходять одразу.', t: 'num', min: 2, max: 120, def: S.def.poll },
    { k: 'ttl', g: 'Канали', l: 'Скільки хвилин допис бере участь у карті', d: 'Старіші дописи лишаються тільки в перегляді за минулі години.', t: 'num', min: 30, max: 360, def: S.def.ttl },
    ...Object.keys(TYPES).map(k => ({ k: 'a.' + k, g: 'Скільки хвилин ціль активна без нових дописів', l: TYPES[k], t: 'num', min: 2, max: 360, def: S.def.maxA[k] || 30 })),
    ...Object.keys(TYPES).filter(k => S.def.vmax[k]).map(k => ({ k: 'v.' + k, g: 'Найбільша швидкість, км/год', l: TYPES[k], d: k === 'fpv' ? 'Якщо між двома місцями каналу ціль мала б летіти швидше, друге місце вважається помилкою.' : '', t: 'num', min: 10, max: 8000, def: S.def.vmax[k] })),
    { k: 'course', g: 'Нейромережі', l: 'Попередній курс (куди летить)', d: 'Вимкнено: значок летить за останніми точками каналу, курс, названий самим каналом, лишається.', t: 'bool', def: true },
    { k: 'time', g: 'Нейромережі', l: 'Час до цілі для FPV', t: 'bool', def: true },
    ...(S.nets ? [{ k: 'n.pomylky', g: 'Нейромережі', l: 'Підказка «можлива помилка» біля місця', t: 'sel', opt: T3, def: net3(S.nets.pomylky) }, { k: 'n.khvyli', g: 'Нейромережі', l: 'Передбачення хвилі цілей', t: 'sel', opt: T3, def: net3(S.nets.khvyli) },
      { k: 'n.chytannia', g: 'Нейромережі', l: 'Читання незвичних рядків', t: 'bool', def: !!S.nets.chytannia }, { k: 'n.tysha', g: 'Нейромережі', l: 'Підказка про незвичну тишу', t: 'bool', def: !!S.nets.tysha }, { k: 'n.ryzyk', g: 'Нейромережі', l: 'Ризик за годиною й районом', d: 'Знято з карти 22.12: точність була низька.', t: 'bool', def: !!S.nets.ryzyk }] : []),
    { k: 'push', g: 'Сповіщення', l: 'Сповіщення про загрози всім, хто їх увімкнув', d: 'Вимкнено: карта працює, але нікому нічого не надсилає.', t: 'bool', def: true, warn: 'Поки вимкнено, люди не отримають жодного сповіщення про загрозу.' },
    { k: 'konTg', g: 'Сповіщення', l: 'Помилки карти — мені в «Збережені» Telegram', t: 'bool', def: S.def.konTg },
    { k: 'ask.on', g: 'Прохання оцінити карту', l: 'Прохання увімкнено', t: 'bool', def: !!S.def.ask.on },
    { k: 'ask.title', g: 'Прохання оцінити карту', l: 'Заголовок', t: 'text', max: 60, def: S.def.askText.title }, { k: 'ask.body', g: 'Прохання оцінити карту', l: 'Текст', t: 'text', max: 160, def: S.def.askText.body },
    { k: 'ask.hours', g: 'Прохання оцінити карту', l: 'Скільки годин показувати від початку', t: 'num', min: 1, max: 720, def: +S.def.ask.hours || 48 },
    { k: 'ask.push', g: 'Прохання оцінити карту', l: 'Слати ще й сповіщення', t: 'bool', def: !!S.def.ask.push }, { k: 'ask.tryvoha', g: 'Прохання оцінити карту', l: 'Просити й під час тривоги', t: 'bool', def: !!S.def.ask.tryvoha },
    { k: 'perem.on', g: 'Перемир’я', l: 'Відлік і лічильник порушень', t: 'bool', def: !!S.def.perem.on },
    { k: 'teplo.on', g: 'Перемир’я', l: 'Показати людям теплову карту перемир’я', d: 'Відкриває всім, у кого є посилання, лише цю сторінку й лише за перемир’я. Інші періоди бачите тільки ви.', t: 'bool', def: false },
    { k: 'teplo.vsim', g: 'Перемир’я', l: 'Прибрати інтерфейс у людей і показати їм теплову карту', d: 'Тимчасово, доки не вимкнете. Поки в небі тихо, замість меню люди бачать теплову карту перемир’я. Щойно з’явиться загроза або зникне зв’язок, звичайна карта повертається сама. Кнопка «До карти загроз» завжди на екрані.', t: 'bool', def: false, warnOn: 'У всіх, хто відкриє карту, поки тихо, замість меню буде теплова карта перемир’я.' },
    { k: 'perem.from', g: 'Перемир’я', l: 'Початок', t: 'dt', def: Date.parse(S.def.perem.from) || 0 }, { k: 'perem.to', g: 'Перемир’я', l: 'Кінець', t: 'dt', def: Date.parse(S.def.perem.to) || 0 },
    { k: 'perem.pislia', g: 'Перемир’я', l: 'Скільки годин після кінця показувати підсумок', t: 'num', min: 0, max: 720, def: +S.def.perem.pislia || 0 }, { k: 'perem.adj', g: 'Перемир’я', l: 'Поправка до числа порушень', d: 'Додається до порахованого. Може бути від’ємною.', t: 'num', min: -9999, max: 9999, def: 0 },
  ];
  const BYK = new Map(SET.map(x => [x.k, x]));
  const val = k => has(PR.s.set, k) ? PR.s.set[k].v : BYK.get(k).def;
  function setCheck(m, v) {
    if (m.t === 'bool') return yes(v); if (m.t === 'num') { const x = num(v, m.min, m.max, m.l); return Number.isInteger(m.def) || !m.def ? Math.round(x) : x; }
    if (m.t === 'sel') { if (!m.opt.some(o => o[0] === v)) throw err(m.l + ': такого варіанта немає'); return v; }
    if (m.t === 'text') return str(v, m.max || 200) || m.def; if (m.t === 'dt') { const t = time(v, m.l); if (!t) throw err(m.l + ': потрібна дата'); return t; }
    if (m.t === 'list') { const a = [...new Set((Array.isArray(v) ? v : String(v).split(/[\s,;]+/)).map(x => String(x).trim().replace(/^https?:\/\/t\.me\/(s\/)?/, '').replace(/^@/, '').replace(/[/?#].*$/, '')).filter(Boolean))];
      const bad = a.find(x => !/^[A-Za-z][A-Za-z0-9_]{3,31}$/.test(x)); if (bad) throw err('Канал «' + str(bad, 40) + '»: потрібна назва латиницею, як у посиланні t.me/назва'); if (!a.length) throw err('Має лишитися хоч один канал: без каналів карта порожня'); if (a.length > 20) throw err('Не більше 20 каналів'); return a; }
    return v;
  }
  function setPut(o) {
    const ops = [], names = [];
    for (const [k, v] of Object.entries(o || {})) { const m = BYK.get(k); if (!m) throw err('Невідоме налаштування ' + str(k, 40)); const x = v === null ? m.def : setCheck(m, v); ops.push(['set', k, JSON.stringify(x) === JSON.stringify(m.def) ? null : { v: x }]); names.push(m.l + (m.t === 'bool' ? x ? ': увімкнено' : ': вимкнено' : m.t === 'num' ? ': ' + x : '')); }
    const g = k => { const op = ops.find(x => x[1] === k); return op ? op[2] ? op[2].v : BYK.get(k).def : val(k); };
    if (ops.some(x => /^perem\.(from|to)$/.test(x[1])) && !(g('perem.from') < g('perem.to'))) throw err('Перемир’я: кінець має бути пізніше за початок');
    if (ops.some(x => x[1] === 'ask.on') && g('ask.on')) ops.push(['set', 'ask.at', { v: now() }]);   // «увімкнути» — нове прохання від цієї хвилини
    if (ops.some(x => x[1] === 'teplo.vsim') && g('teplo.vsim')) ops.push(['set', 'teplo.at', { v: now() }]);   // хто закрив минулого разу, цього разу побачить знову
    return PR.commit(ops, names.length > 3 ? 'Змінено налаштувань: ' + names.length : names.join(' · '));
  }

  // ---------- Дописи ----------
  function dopysy({ q, before, n = 30, only }) {
    const nq = norm(q || ''), rows = Object.entries(S.HIST()).map(([post, h]) => ({ post, h, p: S.posts.get(post) })).filter(x => (!before || x.h.t < before) && (!nq || norm((x.h.orig ?? x.h.text) + ' ' + x.post).includes(nq)) && (!only || only !== 'my' || PR.s.skip[x.post] || x.h.orig !== undefined)).sort((a, b) => b.h.t - a.h.t || (a.post < b.post ? 1 : -1));
    return { more: rows.length > n, list: rows.slice(0, n).map(({ post, h, p }) => { const raw = h.orig ?? h.text, t = PR.ofPost(post); return { post, t: h.t, text: raw, eff: h.orig !== undefined ? h.text : null, skip: !!PR.s.skip[post], gone: !!h.gone, on: !!p,
      dbg: (p ? p.dbg : h.dbg || []).slice(0, 40), lines: String(raw).split('\n').map(l => { const r = PR.lineOf(l, h.t); return r ? { l, to: r.to || null } : { l }; }), route: (h.route || []).map(r => ({ type: r.type, end: r.end, pts: r.pts.map(z => z[0]) })), pr: t ? { del: !!t.del } : null }; }),
    ignore: Object.entries(PR.s.ignore).map(([k, x]) => ({ id: k, p: x.p, n: hits(x.k).length })) };
  }
  const hits = k => Object.entries(S.HIST()).filter(([, h]) => norm(h.orig ?? h.text).includes(k));
  // текст «як у каналі» → цілі, які побачила б карта; рядкам без часу дописуємо теперішній
  function read(text) {
    const tx = str(text, 1500, true); if (!tx) throw err('Напишіть, що сталося, так, як пише канал'); const hm = S.hm(now());
    const L = tx.split('\n').map(l => l.trim()).filter(Boolean); if (L.length === 1) { const m = L[0].match(/^(.*?(?:fpv|фпв|шахед\S*|ракет\S*|каб\S*|мавік\S*|молні\S*|ланцет\S*|обстріл\S*|бпла|дрон\S*))[\s,:.–—-]+(.+)$/i); if (m) L.splice(0, 1, m[1], m[2]); }
    const body = L.map((l, i) => i && !/^[^\p{L}\p{N}]*\d{1,2}[:.]\d{2}/u.test(l) ? hm + ' ' + l : l).join('\n');
    const r = S.preview(body); return { text: body, dbg: r.dbg, tracks: r.tracks.map(t => ({ type: t.type, count: t.count || 1, status: t.status, pts: t.pts.map(p => ({ lat: p.lat, lon: p.lon, t: Math.min(p.t, now()), label: p.label, acc: p.acc })), lines: t.lines || [], to: t.toward ? { label: t.toward.label, lat: t.toward.lat, lon: t.toward.lon } : null })) };
  }

  // ---------- Місця ----------
  const rowOf = r => ({ s: r.short, t: r.title, l: r.label, lat: r.lat, lon: r.lon });
  const SRC = { tab: 'таблиця місць', my: 'додано вами', user: 'ваша точка (/points)', loc: 'налаштування карти', osm: 'база OpenStreetMap', alias: 'інша назва' };
  function places({ q, n = 40, ed }) {
    const nq = norm(q || ''), out = [], M = PR.s.mis, take = o => { if (!nq || norm([o.s, o.t, o.l].filter(Boolean).join(' ')).includes(nq)) out.push(o); };
    for (const r of S.misBase()) { const k = 'r' + r.id, e = M[k], b = rowOf(r); if (ed && !e) continue; take({ key: k, src: 'tab', ...(e && !e.del ? { ...b, ...e, l: e.l || labelNow(k) || b.l } : b), ...(e ? { ed: e.del ? 2 : 1, was: b } : {}) }); }
    for (const [k, v] of Object.entries(M)) if (k[0] === 'a' && !(S.MIS().hid && S.MIS().hid.has(k))) take({ key: k, src: v.al ? 'alias' : 'my', ed: 1, ...v, l: v.l || labelNow(k) || v.s });
    const extra = [];
    if (!ed && (nq || !q)) { const U = S.USER(); for (const [raw, v] of Object.entries(U.points)) take({ key: 'p:' + raw, src: 'user', s: raw.split('|')[0].trim(), l: raw.replace(' | ', ', '), lat: v[0], lon: v[1], ...(PR.s.usr['p:' + raw] ? { ed: 2 } : {}) });
      for (const [raw, v] of Object.entries(S.loc.points || {})) if (Array.isArray(v)) take({ key: '', src: 'loc', s: raw.split('|')[0].trim(), l: raw.replace(' | ', ', '), lat: +v[0], lon: +v[1] });
      if (nq && nq.length > 1) for (const p of S.GZ().places) if (p.lat != null && !out.some(o => norm(o.l) === norm(p.name) && S.km(o, p) < 3)) take({ key: '', src: 'osm', s: p.name, l: p.name, lat: p.lat, lon: p.lon }); }
    const rank = o => { const a = norm(o.s || ''), b = norm(o.l || ''); return a === nq || b === nq ? 0 : a.startsWith(nq) || b.startsWith(nq) ? 1 : 2; };
    if (nq) out.sort((a, b) => rank(a) - rank(b) || String(a.l).length - String(b.l).length); return { total: out.length, list: out.slice(0, n).map(o => ({ ...o, srcN: SRC[o.src] })), extra };
  }
  const labelNow = k => { const r = S.MIS().list.find(x => k[0] === 'r' ? 'r' + x.id === k : x.id === k); return r ? r.label : ''; };
  const unknown = () => { const L = Object.values(S.QLOG()).filter(e => !S.resolved(e) && !S.MIS().has(norm(e.name)) && !PR.offLine(e.name) && now() - e.last < 30 * DAY).sort((a, b) => b.last - a.last).slice(0, 60).map(e => ({ name: e.name, town: e.town || '', last: e.last, n: e.posts.length, guess: e.guess || '', near: e.between || '', ll: e.ll || null, bad: e.status === 'не знайдено' })), kn = new Set(L.map(e => norm(e.name)));
    // назви зі свіжих дописів, які карта ще шукає: точку для них можна поставити, не чекаючи
    for (const [post, q] of S.posts) for (const n of q.unres || []) { const k = norm(n); if (kn.has(k) || now() - q.t > 3 * DAY || S.MIS().has(k) || PR.offLine(n)) continue; kn.add(k); L.unshift({ name: n, town: '', last: q.t, n: 1, guess: '', near: '', ll: null, bad: true, post }); }
    return L; };
  function placeSave(b) {
    const p = ll(b, 'Місце'); if (p.lat < 46.8 || p.lat > 48.6 || p.lon < 33 || p.lon > 36) throw err('Місце далеко за межами району карти: перевірте широту й довготу');
    const s = str(b.s, 80), l = str(b.l, 80), t = str(b.t, 160); if (!s) throw err('Напишіть, як це місце називає канал'); if (norm(s).length < 2) throw err('Назва закоротка');
    let k = String(b.key || ''); const base = k[0] === 'r' && S.misBase().find(r => 'r' + r.id === k); if (k && !base && !has(PR.s.mis, k)) k = '';
    const v = { s, ...(t ? { t } : {}), ...(l ? { l } : {}), ...p }; if (base && v.l === base.label) delete v.l; if (!base && !v.l) { const own = PR.s.mis[k]; if (own && own.l) v.l = own.l; else { const tw = S.townAt([p.lat, p.lon]); v.l = tw && norm(tw) !== norm(s) && !/^(с|сел|смт)\. /.test(s) ? s + ', ' + tw : s.replace(/^(с|сел|смт)\. /, ''); } }
    return one('mis', k || id(), v, (k ? 'Місце змінено: ' : 'Місце додано: ') + (l || s));
  }

  // ---------- Укриття ----------
  const KIND = { s: 'сховище', p: 'протирадіаційне', n: 'найпростіше' }, STATE = { g: 'готове', o: 'обмежено готове', x: 'не готове', '?': 'невідомо' };
  const shelters = () => { const E = PR.s.ukr, base = S.ukrBase(), cur = S.UKRT().list; return { list: cur.map(x => ({ ...x, key: x.key, ed: has(E, x.key) ? 1 : 0 })), del: base.filter(x => E[x.key] && E[x.key].del).map(x => ({ ...x, key: x.key })), bad: S.UKRT().bad, KIND, STATE }; };
  function shelterSave(b) {
    const p = ll({ lat: b.la, lon: b.lo }, 'Укриття'), a = str(b.a, 160); if (!a) throw err('Напишіть адресу укриття'); if (p.lat < 47.2 || p.lat > 48.1 || p.lon < 33.6 || p.lon > 35.2) throw err('Точка не в Нікопольському районі');
    if (!KIND[b.k]) throw err('Виберіть вид укриття'); if (!STATE[b.s]) throw err('Виберіть стан укриття'); const c = b.c ? Math.round(num(b.c, 0, 100000, 'Місткість')) : 0, v = { k: b.k, a, n: str(b.n, 160), la: p.lat, lo: p.lon, s: b.s, ...(c ? { c } : {}), ...(str(b.m, 300) ? { m: str(b.m, 300) } : {}) };
    const old = S.UKRT().list.find(x => x.key === b.key); if (old && old.j) v.j = old.j; return one('ukr', old ? b.key : id(), v, (old ? 'Укриття змінено: ' : 'Укриття додано: ') + a);
  }

  // ---------- Свої позначки ----------
  const OBJ = { point: 'Точка', text: 'Напис', line: 'Лінія', zone: 'Зона', circle: 'Коло' };
  function objSave(b) {
    if (!OBJ[b.k]) throw err('Виберіть, що поставити'); const pts = (Array.isArray(b.pts) ? b.pts : []).slice(0, 600).map((q, i) => { const p = ll({ lat: q[0], lon: q[1] }, 'Точка ' + (i + 1)); return [p.lat, p.lon]; });
    const min = { line: 2, zone: 3 }[b.k] || 1; if (pts.length < min) throw err(OBJ[b.k] + ': потрібно точок щонайменше ' + min); const n = str(b.n, 80); if (b.k === 'text' && !n) throw err('Напишіть текст напису');
    const from = time(b.from, 'Показати з'), till = time(b.till, 'Прибрати о'); if (till && till < now()) throw err('Час зникнення вже минув'); if (from && till && from >= till) throw err('Час зникнення раніше за час появи');
    const v = { k: b.k, n, pts: ['line', 'zone'].includes(b.k) ? pts : pts.slice(0, 1), c: color(b.c || '#3d8bff'), ...(str(b.d, 600, true) ? { d: str(b.d, 600, true) } : {}), ...(b.k === 'circle' ? { r: num(b.r, 0.05, 60, 'Радіус, км') } : {}), ...(yes(b.dash) ? { dash: 1 } : {}), ...(str(b.i, 8) && b.k === 'point' ? { i: str(b.i, 8) } : {}), ...(from ? { from } : {}), ...(till ? { till } : {}) };
    const k = has(PR.s.obj, b.id) ? b.id : id(); if (k !== b.id && Object.keys(PR.s.obj).length >= 300) throw err('Не більше 300 позначок'); return one('obj', k, v, (k === b.id ? 'Змінено: ' : 'Поставлено: ') + OBJ[b.k].toLowerCase() + (n ? ' «' + n + '»' : ''));
  }

  // ---------- Лінія фронту й водосховище ----------
  const inBox = (l, B) => l.some((p, i) => { const q = l[i - 1] || p; return Math.max(p[0], q[0]) >= B[0] && Math.min(p[0], q[0]) <= B[2] && Math.max(p[1], q[1]) >= B[1] && Math.min(p[1], q[1]) <= B[3]; });
  const box = b => { const B = (b || []).map(Number); if (B.length !== 4 || B.some(x => !isFinite(x))) throw err('Немає меж видимої карти'); return B; };
  const frontNow = b => { const B = box(b), F = S.loc.front || { lines: [] }, ids = F.ids || (F.lines || []).map((_, i) => 'l' + i); return { date: F.date || '', list: (F.lines || []).map((l, i) => ({ id: ids[i], pts: l })).filter(x => inBox(x.pts, B)), ed: Object.keys(PR.s.front) }; };
  function frontSave(b) {
    if (b.date !== undefined) return one('front', 'date', str(b.date, 40) || null, 'Дата лінії фронту: ' + str(b.date, 40)); const k = String(b.id || ''), base = /^l\d+$/.test(k) && S.LOC0.front.lines[+k.slice(1)];
    if (b.del) { if (!base && !has(PR.s.front, k)) throw err('Такої лінії немає'); return one('front', k, base ? { del: 1 } : null, 'Лінію фронту прибрано (один відрізок)'); }
    const occ = k === 'occ'; if (occ && !(S.LOC0.front || {}).occ) throw err('Заливки на карті немає');
    const pts = (b.pts || []).slice(0, 4000).map((q, i) => { q = q || []; if (occ && q[0] >= 43 && q[0] <= 54 && q[1] >= 22 && q[1] <= 47.5) return [+q[0], +q[1]];   // заливка замикається далеко за кордоном
      const p = ll({ lat: q[0], lon: q[1] }, 'Точка ' + (i + 1)); return [p.lat, p.lon]; }); if (pts.length < (occ ? 3 : 2)) throw err(occ ? 'Заливка: потрібно щонайменше три точки' : 'Лінія: потрібно щонайменше дві точки'); if (occ) return one('front', 'occ', { pts }, 'Край заливки окупованої території виправлено');
    return one('front', base || has(PR.s.front, k) ? k : id(), { pts }, base || has(PR.s.front, k) ? 'Лінію фронту виправлено' : 'Додано відрізок лінії фронту');
  }

  // лінія нашого берега: одна ламана; порожня — діє загальне правило
  function berehSave(b) {
    if (b.pts == null) { if (!has(PR.s.bereh, 'l')) throw err('Лінії ще немає'); return one('bereh', 'l', null, 'Лінію нашого берега прибрано'); }
    if (!Array.isArray(b.pts) || b.pts.length > 400) throw err('Лінія: не більше 400 точок'); const pts = b.pts.map((q, i) => { const p = ll({ lat: (q || [])[0], lon: (q || [])[1] }, 'Точка ' + (i + 1)); return [p.lat, p.lon]; }); if (pts.length < 2) throw err('Лінія: потрібно щонайменше дві точки');
    return one('bereh', 'l', { pts }, has(PR.s.bereh, 'l') ? 'Лінію нашого берега виправлено' : 'Накреслено лінію нашого берега');
  }

  // ---------- Вигляд, написи, оголошення, рівень ----------
  const life = b => { const m = b.min == null || b.min === '' ? 0 : num(b.min, 1, 60 * 24 * 60, 'Скільки хвилин показувати'); return m ? { till: now() + m * MIN } : {}; };
  const UI = {
    title: v => [str(v, 40) || null, 'Назва карти: ' + str(v, 40)],
    center: v => v ? [{ ...ll(v, 'Центр карти'), zoom: num(v.zoom || 12, 6, 18, 'Масштаб') }, 'Початковий вигляд карти змінено'] : [null, 'Початковий вигляд карти — як був'],
    online: v => [yes(v) ? null : false, yes(v) ? 'Лічильник людей на карті увімкнено' : 'Лічильник людей на карті вимкнено'],
    fb: v => [yes(v) ? null : false, yes(v) ? 'Відгуки увімкнено' : 'Відгуки вимкнено'],
    // Банка на підтримку проекту: лише посилання на Банку monobank, щоб через панель не можна було поставити чужий сайт
    pid: v => { const x = {}, u = str(v && v.url, 200).replace(/[?#].*$/, ''); if (u && !/^https:\/\/send\.monobank\.ua\/jar\/[A-Za-z0-9]{4,40}\/?$/.test(u)) throw err('Потрібне посилання на Банку, наприклад ' + S.pid0); if (u && u !== S.pid0) x.url = u; if (v && yes(v.off)) x.off = 1;
      return [Object.keys(x).length ? x : null, 'Кнопка «Підтримати проект»: ' + (x.off ? 'сховано' : x.url ? 'нове посилання' : 'видно')]; },
    rz: v => { if (!v) return [null, 'Святкове оформлення — як було']; const till = time(v.till, 'Прибрати'); return [{ on: yes(v.on), ...(till ? { till } : {}) }, yes(v.on) ? 'Святкове оформлення увімкнено' : 'Святкове оформлення вимкнено']; },
    ogol: v => { if (!v) return [null, 'Оголошення знято']; const t = str(v.t, 80), d = str(v.d, 800, true); if (!t && !d) throw err('Напишіть текст оголошення'); return [{ id: now().toString(36), t, d, lv: v.lv === 'warn' ? 'warn' : 'info', at: now(), ...life(v) }, 'Оголошення на карті: ' + (t || d.slice(0, 60))]; },
    riven: v => { if (!v) return [null, 'Рівень — знову сам']; const lv = Math.round(num(v.lv, 1, 3, 'Рівень')), t = str(v.t, 30), d = str(v.d, 120); if (!t) throw err('Напишіть слово рівня, наприклад «УВАГА»');
      const act = S.active(); return [{ lv, t, d, at: now(), ...life(v), ...(v.auto === false ? {} : lv < 3 ? { auto: 1, known: act } : {}) }, 'Рівень: ' + t + (d ? ' · ' + d : '')]; },
  };
  function uiPut(k, v) {
    if (has(UI, k)) { const [x, w] = UI[k](v); return one('ui', k, x, w); }
    let m = /^type\.([a-z]+)$/.exec(k); if (m && TYPES[m[1]]) { const T = TYPES[m[1]], x = {}; if (v) { if (str(v.n, 30) && str(v.n, 30) !== T) x.n = str(v.n, 30); if (v.c) x.c = color(v.c); if (yes(v.off)) x.off = 1; } return one('ui', k, Object.keys(x).length ? x : null, x.off ? T + ': не показувати нікому' : 'Вигляд типу: ' + T); }
    m = /^def\.([a-zA-Z0-9]+)$/.exec(k); if (m && DEFS[m[1]]) return one('ui', k, v ? { v: yes(v.v), ...(yes(v.all) ? { f: now() } : {}) } : null, DEFS[m[1]] + (v ? yes(v.v) ? ': увімкнено' : ': вимкнено' : ': як було') + (v && yes(v.all) ? ' для всіх' : ''));
    throw err('Невідоме поле');
  }
  function textPut({ from, to }) { const f = String(from ?? '').replace(/\s+/g, ' ').trim().slice(0, 300); if (f.replace(/[^\p{L}]/gu, '').length < 2) throw err('Виберіть напис зі словами'); const x = str(to, 300), k = 'text.' + S.sha(f.replace(/\d+/g, '#')).slice(0, 12);
    return one('ui', k, to == null || x === f ? null : { from: f.replace(/\d+/g, '#'), to: x }, to == null || x === f ? 'Напис повернуто: ' + f.slice(0, 60) : `Напис: «${f.slice(0, 40)}» → «${x.slice(0, 40)}»`); }

  // ---------- Експертні ключі local.json ----------
  const LOCN = { points: 'Точки', approxPoints: 'Приблизні точки', aliases: 'Інші назви', placeFix: 'Уточнення сіл', wholeLine: 'Назви лише цілим рядком', ambiguous: 'Неоднозначні назви', areas: 'Райони міст', routes: 'Траси', near: 'Села біля міст', riverside: 'Села біля води', riversideAreas: 'Громади біля води', reservoirKm: 'Відстань до водосховища', default: 'Місто за замовчуванням', fallback: 'Міста на випадок збою бази' };
  const LOCK = Object.keys(LOCN);
  function locPut({ k, json }) {
    if (k === 'reservoir') { const pts = (json || []).slice(0, 500).map((q, i) => { const p = ll({ lat: q[0], lon: q[1] }, 'Точка ' + (i + 1)); return [p.lat, p.lon]; }); if (json && pts.length < 2) throw err('Лінія водосховища: щонайменше дві точки'); return one('loc', k, json ? pts : null, json ? 'Лінію водосховища виправлено' : 'Лінія водосховища — як була'); }
    if (!LOCK.includes(k)) throw err('Цей розділ тут не змінюється'); if (json == null) return one('loc', k, null, 'Словник «' + LOCN[k] + '» — як був');
    let v = json; if (typeof v === 'string') try { v = JSON.parse(v); } catch (e) { throw err('Текст не читається: ' + String(e.message).slice(0, 120)); } const d = S.LOC0[k]; if (d !== undefined && (Array.isArray(d) !== Array.isArray(v) || typeof d !== typeof v)) throw err('Не той вид даних: має бути ' + (Array.isArray(d) ? 'список [...]' : typeof d === 'object' ? 'таблиця {...}' : typeof d === 'number' ? 'число' : 'текст'));
    if (JSON.stringify(v).length > 3e5) throw err('Завеликий розділ'); if (['points', 'approxPoints', 'placeFix', 'fallback'].includes(k)) for (const [n, p] of Object.entries(v)) { if (!Array.isArray(p)) continue; ll({ lat: p[0], lon: p[1] }, n); }
    S.tryLoc(k, v); return one('loc', k, v, 'Змінено словник «' + LOCN[k] + '»');   // tryLoc — пробує скласти базу з новим розділом і кидає помилку, якщо не складається
  }

  // ---------- Повідомлення всім ----------
  let lastAll = { k: '', t: 0 };
  async function pushAll(b) {
    const t = str(b.t, 80), d = str(b.d, 240); if (!t) throw err('Напишіть заголовок сповіщення'); const L = Object.entries(S.SUBS()), loud = yes(b.loud), go = L.filter(([, s]) => loud || !S.inQuiet(s)); if (!yes(b.ok)) return { confirm: true, n: go.length, all: L.length };
    if (!go.length) throw err('Зараз нікому надсилати'); const k = t + '|' + d; if (lastAll.k === k && now() - lastAll.t < 120000) throw err('Це саме сповіщення щойно пішло'); lastAll = { k, t: now() }; const st = { n: go.length, ok: 0, bad: 0, at: now(), t, d, done: false }; S.last(st);
    (async () => { for (const [i] of go) { let r = false; try { r = await S.sendPush(i, { title: t, body: d, tag: 'adm-' + now().toString(36), url: '/', ...(loud ? {} : { quiet: true }) }); } catch { } r ? st.ok++ : st.bad++; } st.done = true; })(); return { sent: go.length };
  }

  const truce = () => { const r = S.perem(); return { ...r, list: (r.list || []).slice().reverse(), vyl: S.permOff(), adj: val('perem.adj') }; };
  const oldEv = ({ h = 24 }) => Object.values(S.EVLOG()).filter(e => now() - e.t < Math.min(72, h) * HOUR).sort((a, b) => b.t - a.t).slice(0, 200).map(e => ({ id: e.id, type: e.type, num: e.num ?? null, t0: e.t0, t: e.t, count: e.count || 1, last: e.pts.length ? e.pts[e.pts.length - 1].label : '', pts: e.pts.slice(-60).map(p => ({ lat: p.lat, lon: p.lon, t: p.t, label: p.label, acc: p.acc })), hid: PR.hiddenRec(e), own: /^admin\//.test(e.id), evx: !!PR.s.evx[e.id] }));

  // ---------- Перелік дій: r — читання, w — зміна ----------
  const named = b => { if (Array.isArray(b.pts)) b.pts = b.pts.map(p => p && !str(p.label) ? { ...p, label: S.nearName(p) } : p); return b; };
  const r = {
    stan: () => ({ n: PR.n, ready: PR.ready, save: S.saved(), types: TYPES, log: PR.log().slice(0, 1).map(short), counts: { subs: Object.keys(S.SUBS()).length } }),
    cili: () => PR.targets(), stari: oldEv, dopysy, chytaty: b => read(b.text), rozbir: b => { const k = norm(b.p || ''); const h = k.length >= 8 ? hits(k) : []; return { k, n: h.length, thr: h.filter(([, x]) => (x.route || []).length).length, ex: h.slice(0, 3).map(([, x]) => String(x.orig ?? x.text).slice(0, 160)) }; },
    mistsia: b => places(b), nevidomi: () => ({ list: unknown(), off: Object.entries(PR.s.off).map(([k, v]) => ({ k, n: v.n })) }), ukr: shelters, obj: () => ({ list: Object.entries(PR.s.obj).map(([k, v]) => ({ id: k, ...v })), OBJ }),
    front: b => frontNow(b.box), zalyvka: () => ({ pts: (S.loc.front || {}).occ || [] }), voda: () => ({ pts: S.loc.reservoir || [], ed: has(PR.s.loc, 'reservoir') }),
    bereh: () => S.bereh(),
    ui: () => { const U = PR.s.ui; return { title: U.title || '', title0: S.title0, center: U.center || null, center0: S.center0(), types: Object.fromEntries(Object.keys(TYPES).map(k => [k, { n0: TYPES[k], ...(U['type.' + k] || {}) }])), defs: Object.entries(DEFS).map(([k, n]) => ({ k, n, ...(U['def.' + k] ? { set: 1, ...U['def.' + k] } : {}) })), rz: U.rz || null, rzEnd: S.rzEnd, online: U.online !== false, fb: U.fb !== false, pid: U.pid || {}, pid0: S.pid0, ogol: U.ogol || null, riven: U.riven || null, texts: Object.entries(U).filter(([k]) => k.startsWith('text.')).map(([k, v]) => ({ k, ...v })) }; },
    nal: () => ({ list: SET.map(({ k, g, l, d, t, opt, min, max, def, warn, warnOn }) => ({ k, g, l, d, t, opt, min, max, def, warn, warnOn, v: val(k), ed: has(PR.s.set, k) })), ch: S.chans() }),
    slovnyky: b => b.k ? { k: b.k, json: JSON.stringify(S.loc[b.k] ?? S.LOC0[b.k] ?? null, null, 1), ed: has(PR.s.loc, b.k) } : { list: LOCK.map(k => ({ k, n: S.loc[k] && typeof S.loc[k] === 'object' ? Object.keys(S.loc[k]).length : null, ed: has(PR.s.loc, k) })) },
    perem: truce, push: () => ({ subs: Object.keys(S.SUBS()).length, stat: S.pushStat(), last: S.last(), on: val('push') }), zhurnal: b => ({ list: PR.log().slice(b.from || 0, (b.from || 0) + 60).map(short), total: PR.log().length, sec: Object.fromEntries(Object.entries(PR.s).map(([k, v]) => [k, Object.keys(v).length])) }), nazva: b => ({ n: S.nearName(ll(b)) }),
    zakr: () => { const z = S.zakr && S.zakr(); if (!z) throw err('Читання закритого чату не запустилось'); return z.state(); }, 'zakr.spysok': () => zk().list(),
  };
  const short = e => ({ i: e.i, t: e.t, w: e.w, u: !!e.u, of: e.of || 0 });
  const zk = () => { const z = S.zakr && S.zakr(); if (!z) throw err('Читання закритого чату не запустилось'); return z; };
  const w = {
    'zakr.vybraty': b => zk().pick(b.id), 'zakr.prybraty': () => zk().drop(), 'zakr.pokaz': b => zk().setShow(yes(b.v)), 'zakr.nalipka': b => zk().label(String(b.k || ''), String(b.m || ''), String(b.p || '')), 'zakr.nadislaty': () => zk().sendNow(), 'zakr.misce': b => zk().place(b), 'zakr.miscex': b => zk().unplace(String(b.k || '')), 'zakr.nemisce': b => zk().notPlace(str(b.n, 60)),
    'cil.zmina': b => PR.editTarget(named(b)), 'cil.nova': b => PR.addTarget(named(b)), 'cil.prybraty': b => PR.removeTarget(b.id), 'cil.yakkanal': b => PR.resetTarget(b.id),
    'cil.tekst': b => { const r1 = read(b.text), T = r1.tracks.filter(t => t.pts.length || t.lines.length); if (!T.length) throw err('У цьому тексті карта не бачить жодної цілі'); const ops = []; let e = null; for (const t of T.slice(0, 10)) { e = PR.addTarget({ type: t.type, count: t.count, pts: t.pts, place: t.lines.join(', '), quiet: b.quiet, ...(t.to && t.to.lat != null ? { kurs: { path: [[t.to.lat, t.to.lon]], to: t.to.label } } : {}) }); ops.push(e.i); } return { ...e, all: ops }; },
    'cil.skhovaty': b => { const e = S.EVLOG()[b.id]; if (!e) throw err('Цього запису вже немає'); return one('evx', b.id, PR.s.evx[b.id] ? null : now(), (PR.s.evx[b.id] ? 'Повернуто в перегляд: ' : 'Прибрано з перегляду: ') + (TYPES[e.type] || 'Ціль') + (e.num ? ' №' + e.num : '')); },
    'dop.ne': b => { const k = String(b.post || ''); if (!S.HIST()[k]) throw err('Цього допису вже немає'); return one('skip', k, PR.s.skip[k] ? null : { at: now() }, PR.s.skip[k] ? 'Допис знову читається' : 'Допис не читати: ' + String(S.HIST()[k].orig ?? S.HIST()[k].text).split('\n')[0].slice(0, 60)); },
    'dop.ryadok': b => { const k = lineKey(b.from); if (!k) throw err('Порожній рядок'); let to = b.to == null ? null : str(b.to, 200), tm = String(b.from).match(/\d{1,2}[:.]\d{2}/); if (to && tm && !/^\d{1,2}[:.]\d{2}/.test(to)) to = tm[0] + ' ' + to; const same = to !== null && lineKey(to) === k;
      return one('ryadky', k, same || b.off ? null : { to, from: str(b.from, 200), t: (S.HIST()[b.post] || {}).t || now() }, same || b.off ? 'Рядок — як у каналі: ' + str(b.from, 60) : to ? `Рядок «${str(b.from, 40)}» читати як «${to.slice(0, 40)}»` : 'Рядок не читати: ' + str(b.from, 60)); },
    'ign.dodaty': b => { const p = str(b.p, 120), k = norm(p); if (k.length < 8) throw err('Фраза закоротка: візьміть щонайменше 8 літер, інакше сховаються й справжні загрози'); return one('ignore', id(), { p, k }, 'Не читати дописи з фразою «' + p.slice(0, 60) + '»'); }, 'ign.prybraty': b => one('ignore', b.id, null, 'Дописи з фразою знову читаються: ' + ((PR.s.ignore[b.id] || {}).p || '')),
    'mis.zberehty': placeSave, 'mis.prybraty': b => { const k = String(b.key || ''); if (k.startsWith('p:')) { if (!S.USER().points[k.slice(2)]) throw err('Такої точки немає'); return one('usr', k, { del: 1 }, 'Точку прибрано: ' + k.slice(2)); } const base = S.misBase().find(r => 'r' + r.id === k); if (!base && !has(PR.s.mis, k)) throw err('Такого місця немає'); return one('mis', k, base ? { del: 1 } : null, 'Місце прибрано: ' + (base ? base.label : PR.s.mis[k].l || PR.s.mis[k].s)); },
    'mis.yakbulo': b => { const k = String(b.key || ''), sec = k.startsWith('p:') ? 'usr' : 'mis'; if (!has(PR.s[sec], k)) throw err('Тут правок немає'); return one(sec, k, null, 'Місце — як було: ' + (k.startsWith('p:') ? k.slice(2) : (S.misBase().find(r => 'r' + r.id === k) || {}).label || '')); },
    'mis.insha': b => { const s = str(b.s, 80), l = str(b.l, 80), p = ll(b, 'Місце'); if (!s || !l) throw err('Потрібні обидві назви'); if (norm(s) === norm(l)) throw err('Назви однакові'); return one('mis', id(), { al: 1, s, l, ...p }, `«${s}» читати як «${l}»`); },
    'mis.nemistse': b => { const n = str(b.n, 80), k = norm(n); if (k.length < 2) throw err('Порожня назва'); return one('off', k, PR.s.off[k] ? null : { n, at: now() }, PR.s.off[k] ? 'Назва знову показується: ' + n : 'Не показувати як місце: ' + n); },
    'ukr.zberehty': shelterSave, 'ukr.prybraty': b => { const x = S.UKRT().list.find(q => q.key === b.key); if (!x) throw err('Такого укриття немає'); return one('ukr', b.key, b.key[0] === 'a' ? null : { del: 1 }, 'Укриття прибрано: ' + x.a); }, 'ukr.yakbulo': b => { if (!has(PR.s.ukr, b.key)) throw err('Тут правок немає'); return one('ukr', b.key, null, 'Укриття — як у таблиці'); },
    'obj.zberehty': objSave, 'obj.prybraty': b => { const x = PR.s.obj[b.id]; if (!x) throw err('Цього вже немає'); return one('obj', b.id, null, 'Прибрано: ' + OBJ[x.k].toLowerCase() + (x.n ? ' «' + x.n + '»' : '')); },
    'bereh.zberehty': berehSave,
    'front.zberehty': frontSave, 'front.yakbulo': () => PR.reset(['front'], 'Лінія фронту — як була'),
    vyh: b => uiPut(String(b.k), b.v), napys: textPut, set: b => setPut(b.v), slovnyk: locPut,
    'perem.ne': b => { const k = String(b.id); return one('pmx', k, PR.s.pmx[k] ? null : now(), PR.s.pmx[k] ? 'Знову рахується як порушення' : 'Не рахувати як порушення: ' + str(b.n, 60)); },
    'push.usim': pushAll, skasuvaty: b => { let e = null; for (const i of Array.isArray(b.all) ? b.all.slice(0, 20) : [b.i]) e = PR.undo(+i); return e; },
    skynuty: b => { const L = b.all ? Object.keys(PR.s) : (Array.isArray(b.sec) ? b.sec : []).filter(k => has(PR.s, k)); const e = PR.reset(L, b.all ? 'Усе скинуто до початкового вигляду' : 'Скинуто розділ'); if (!e) throw err('Тут немає що скидати'); return e; },
  };
  // act(дія, дані) → { c: код, o: відповідь }. open — чи відкрито редагування
  async function act(a, b, open) {
    try {
      if (has(r, a)) return { c: 200, o: { ...await wrap(r[a](b)), ok: true } };
      if (!has(w, a)) return { c: 404, o: { ok: false, err: 'Невідома дія' } }; if (!open) return { c: 423, o: { ok: false, err: 'Редагування замкнено' } };
      if (!PR.ready) return { c: 503, o: { ok: false, err: 'Сервер щойно запустився й ще читає збережені правки. Спробуйте за пів хвилини' } };
      const e = await w[a](b); if (e === null) return { c: 200, o: { ok: true, same: true, n: PR.n } };
      return { c: 200, o: { ok: true, n: PR.n, ...(e.i ? { i: e.i, w: e.w } : {}), ...(e.id ? { id: e.id } : {}), ...(e.all ? { all: e.all } : {}), ...(e.confirm ? e : {}), ...(e.sent !== undefined ? { sent: e.sent } : {}) } };
    } catch (e) { if (!e.user) S.log('панель:', a, e.message); return { c: e.user ? 400 : 500, o: { ok: false, err: e.user ? e.message : 'Не вийшло: ' + String(e.message).slice(0, 160) } }; }
  }
  const wrap = x => Array.isArray(x) ? { list: x } : x;
  return { act, SET, val, DEFS };
};
