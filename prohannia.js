'use strict';
// Прохання оцінити карту (налаштування — prohannia.json). Воно ніколи не важливіше за загрозу:
//  · поки біля людини є активна ціль або щойно була, прохання чекає; де людина — не знаємо, тож без її місць чекаємо тиші в усьому районі;
//  · так само чекаємо, коли канали не читаються (тоді ми не знаємо, чи є загрози), і під час повітряної тривоги в районі —
//    якщо власник не дозволив просити й тоді (tryvoha: true в prohannia.json);
//  · сповіщення — лише вдень (до lateTo — і ввечері, якщо власник так сказав), без звуку там, де система це дозволяє, одне на людину за весь час прохання (або за одне повторне надсилання — again у prohannia.json).
// Тим самим шляхом іде й привітання (public/vitannia.json): свої слова, своя адреса й своя пам'ять про надіслане.
const HOUR = 3600e3, NEAR_KM = 15, CALM = 2 * 60000;
// жодних слів на кшталт «не тривога»: під час справжньої тривоги їх можуть прийняти за відбій
const TEXT = { title: 'Як вам карта загроз?', body: 'Оцініть анонімно, чи зрозуміло вона показує загрози. Це займе хвилину.' };
const R = Math.PI / 180, km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);

// чи тихо біля цих місць; місць немає — чи тихо в усьому районі
function calm(evs, places, now) {
  for (const e of evs) {
    if (e.status === 'ended' && now - e.t > CALM) continue;
    const pts = e.pts || [], last = pts[pts.length - 1];
    if (!last || e.nopos || !places || !places.length) return false;   // де ця загроза чи де людина — невідомо
    if (places.some(p => km(last, p) <= Math.max(NEAR_KM, 2 * (p.r || 0)))) return false;
  }
  return true;
}
// повітряна тривога в районі. У Покровській і Червоногригорівській громадах вона не вимикається місяцями: така, що триває понад добу,
// нічого не каже про цю хвилину (цілі поруч ми й так бачимо), а прохання через неї не пішло б ніколи
const airNow = (list, ids, now) => list.some(x => ids.has(String(x.id)) && x.al.some(a => a.k === 'AIR' && !(a.s && now - a.s > 24 * HOUR)));
// кому надсилати: людині з місцями — коли біля них немає цілей; без місць — коли по району 3 хв немає нових точок (повна тиша в районі буває рідко)
const free = (evs, places, now) => places && places.length ? calm(evs, places, now) : !evs.some(e => e.status !== 'ended' && now - e.t < 3 * 60000);
const inQuiet = (q, h) => !!(q && q.on) && (q.from > q.to ? h >= q.from || h < q.to : h >= q.from && h < q.to);

// deps: conf — prohannia.json або vitannia.json; events(), subs(), send(id, msg), healthy(), airAlert(), hour() — година в Києві; load(), save(st) — кому вже надіслано
function create({ conf, events, subs, send, healthy, airAlert, hour, load, save, log = () => { } }) {
  const c = conf || {}, from = Date.parse(c.from), until = Date.parse(c.to) || from + (+c.hours || 48) * HOUR, late = Date.parse(c.lateTo) || 0;
  const live = now => c.on === true && !!c.id && now >= from && now < until;   // без дати from порівняння завжди хибне — прохання не почнеться
  // повторне надсилання: again — його час; усі, хто підписаний на ту мить, отримають сповіщення ще раз, а картка на сторінці лишається та сама
  const again = Date.parse(c.again), start = again > from ? again : from, round = String(c.id) + (again > from ? '@' + c.again : '');
  // кілька надсилань того самого в призначений час (rounds у vitannia.json): кожне — одне на людину, свій початок і свій кінець; хто одне пропустив, отримає лише наступне.
  // got — кому хоч раз дійшло, prev — чим закінчились попередні. Те, що пішло ще до появи надсилань, рахується за перше.
  const rounds = (Array.isArray(c.rounds) ? c.rounds : []).map(r => ({ from: Date.parse(r.from), to: Date.parse(r.to), id: c.id + '@' + r.from }));
  const turn = now => rounds.length ? rounds.find(r => now >= r.from && now < r.to) || null : { from: start, id: round };
  const okIds = o => Object.fromEntries(Object.entries(o.done).filter(([, v]) => v === 1).map(([k]) => [k, 1]));
  const adapt = (o, r) => {
    if (o && rounds.length && o.id === String(c.id)) o = { ...o, id: rounds[0].id };
    if (!o || !o.done || !(o.id === r.id || rounds.length && String(o.id).startsWith(c.id + '@'))) return { id: r.id, done: {} };
    if (o.id === r.id) return o;
    const ok = okIds(o), n = Object.values(o.done).filter(x => x !== 3).length;
    return { id: r.id, done: {}, got: { ...o.got, ...ok }, prev: [...(o.prev || []), { at: o.id.slice(String(c.id).length + 1), n, ok: Object.keys(ok).length }] };
  };
  let st = null, busy = false, wait = null;
  const hold = () => !healthy() || (c.tryvoha !== true && airAlert());
  const text = { title: c.title || TEXT.title, body: c.body || TEXT.body };   // свої слова власника — з prohannia.json або адмін-панелі
  const nOf = f => st ? Object.values(st.done).filter(f).length : 0;   // done: 1 — служба сповіщень прийняла, 2 — не прийняла, 3 — людина вже прочитала на самій карті
  return {
    live, stat: (now = Date.now()) => ({ on: c.on === true, live: live(now), sent: nOf(x => x !== 3), ok: nOf(x => x === 1), wait, at: st && rounds.length ? Date.parse(st.id.slice(String(c.id).length + 1)) : 0, prev: st && st.prev || [], next: rounds.filter(r => r.from > now).map(r => r.from) }),   // wait — скільки людей ще чекає й чому, лише числа
    got: id => st ? st.done[id] === 1 || !!(st.got && st.got[id]) : null,
    seen(id, now = Date.now()) { if (st && live(now) && subs()[id] && !st.done[id]) { st.done[id] = 3; return save(st); } },   // прочитала на карті — сповіщення вже зайве
    // те, що бачить сторінка: null — просити не час
    view: (now = Date.now()) => live(now) && !hold() && !(c.viknoTryvoha === false && airAlert()) ? { id: String(c.id), until, push: c.push === true, ...text } : null,
    async tick(now = Date.now()) {
      if (busy || !live(now) || c.push !== true) return 0;
      const r = turn(now), past = r || rounds.filter(x => x.from <= now).pop(); if (!past || now < past.from) return 0;
      if (!st) {   // пам'ять читаємо й між надсиланнями: сторінка питає, кому вже дійшло
        busy = true; try { const o = await load(); if (o === undefined) return 0; st = adapt(o, past); } finally { busy = false; } }   // ще не знаємо, кому вже надсилали, — краще зачекати, ніж надіслати двічі
      if (!r || hold()) return 0;
      const h = hour(now); if (!rounds.length && (h < 10 || (h >= 20 && now >= late))) return 0;   // надсилання з призначеним часом мають свої межі
      busy = true; let n = 0;
      try {
        st = adapt(st, r);
        const w = { near: 0, quiet: 0, later: 0 }, todo = [];
        for (const [id, s] of Object.entries(subs())) {
          const p = s.prefs || {};
          if (st.done[id]) continue;
          if ((s.at0 || 0) > r.from) { w.later++; continue; }
          if (inQuiet(p.quiet, h)) { w.quiet++; continue; }
          if (!free(events(), p.places, now)) { w.near++; continue; }
          todo.push([id, p]);
        }
        // спершу записуємо, кому зараз піде: якщо сервер перезапуститься посеред надсилання, ніхто не отримає вдруге
        if (todo.length) await save({ ...st, done: { ...st.done, ...Object.fromEntries(todo.map(([id]) => [id, 1])) } });
        for (const [id, p] of todo) {
          if (st.done[id]) continue;
          if (hold() || !free(events(), p.places, now)) { w.near++; continue; }   // перевіряємо перед кожним: поки надсилаємо, загроза могла з'явитися
          st.done[id] = 1; n++;   // позначаємо до надсилання: збій не дасть другого сповіщення
          if (await send(id, { ...text, tag: 'prohannia-' + c.id, url: c.url || '/?vidguk=1', quiet: true }, +c.ttl || undefined) === false) st.done[id] = 2;
        }
        wait = w;
        if (todo.length) await save(st);
        if (n) log((c.name || 'прохання оцінити карту') + ': надіслано ' + n);
      } finally { busy = false; }
      return n;
    },
  };
}
module.exports = { create, calm, airNow, inQuiet, TEXT };
