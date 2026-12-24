'use strict';
// Прохання оцінити карту (налаштування — prohannia.json). Воно ніколи не важливіше за загрозу:
//  · поки біля людини є активна ціль або щойно була, прохання чекає; де людина — не знаємо, тож без її місць чекаємо тиші в усьому районі;
//  · так само чекаємо, коли канали не читаються (тоді ми не знаємо, чи є загрози), і під час повітряної тривоги в районі —
//    якщо власник не дозволив просити й тоді (tryvoha: true в prohannia.json);
//  · сповіщення — лише вдень, без звуку там, де система це дозволяє, одне на людину за весь час прохання (або за одне повторне надсилання — again у prohannia.json).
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

// deps: conf — prohannia.json; events(), subs(), send(id, msg), healthy(), airAlert(), hour() — година в Києві; load(), save(st) — кому вже надіслано
function create({ conf, events, subs, send, healthy, airAlert, hour, load, save, log = () => { } }) {
  const c = conf || {}, from = Date.parse(c.from), until = from + (+c.hours || 48) * HOUR;
  const live = now => c.on === true && !!c.id && now >= from && now < until;   // без дати from порівняння завжди хибне — прохання не почнеться
  // повторне надсилання: again — його час; усі, хто підписаний на ту мить, отримають сповіщення ще раз, а картка на сторінці лишається та сама
  const again = Date.parse(c.again), start = again > from ? again : from, round = String(c.id) + (again > from ? '@' + c.again : '');
  let st = null, busy = false, wait = null;
  const hold = () => !healthy() || (c.tryvoha !== true && airAlert());
  const text = { title: c.title || TEXT.title, body: c.body || TEXT.body };   // свої слова власника — з prohannia.json або адмін-панелі
  return {
    live, stat: () => ({ on: c.on === true, sent: st ? Object.keys(st.done).length : 0, wait }),   // wait — скільки людей ще чекає й чому, лише числа
    // те, що бачить сторінка: null — просити не час
    view: (now = Date.now()) => live(now) && !hold() ? { id: String(c.id), until, push: c.push === true, ...text } : null,
    async tick(now = Date.now()) {
      if (busy || !live(now) || now < start || c.push !== true || hold()) return 0;
      const h = hour(now); if (h < 10 || h >= 20) return 0;
      busy = true; let n = 0;
      try {
        if (!st) { const o = await load(); if (o === undefined) return 0;   // ще не знаємо, кому вже надсилали, — краще зачекати, ніж надіслати двічі
          st = o && o.id === round && o.done ? o : { id: round, done: {} }; }
        const w = { near: 0, quiet: 0, later: 0 };
        for (const [id, s] of Object.entries(subs())) {
          const p = s.prefs || {};
          if (st.done[id]) continue;
          if ((s.at0 || 0) > start) { w.later++; continue; }
          if (inQuiet(p.quiet, h)) { w.quiet++; continue; }
          if (hold() || !free(events(), p.places, now)) { w.near++; continue; }   // перевіряємо перед кожним: поки надсилаємо, загроза могла з'явитися
          st.done[id] = 1; n++;   // позначаємо до надсилання: збій не дасть другого сповіщення
          await send(id, { ...text, tag: 'prohannia-' + c.id, url: '/?vidguk=1', quiet: true });
        }
        wait = w;
        if (n) { log('прохання оцінити карту: надіслано ' + n); await save(st); }
      } finally { busy = false; }
      return n;
    },
  };
}
module.exports = { create, calm, airNow, inQuiet, TEXT };
