'use strict';
// Лічильники для адміна (показує їх адмін-панель, adminka.js): люди з картою на екрані, застосунки Android на зв'язку і всі з'єднання —
// скільки зараз, найбільше за день (за Києвом) і найбільше за весь час. Числа бачить лише адмін: у відкриті адреси
// (/api/status, /debug) вони не йдуть. Зберігаються тільки кількість і час, без номерів, адрес чи будь-чого про людей.
const KEYS = ['online', 'apps', 'conns'], DAYS = 60;
const NAMES = { online: 'Люди з картою на екрані', apps: 'Застосунки на зв’язку', conns: 'Усі з’єднання' };
const NOTES = { online: 'Кілька вкладок одного браузера — одна людина. Згорнута карта не рахується. Це число біля годинника бачать усі.',
  apps: 'Телефони Android, де застосунок зараз тримає зв’язок із картою, хай навіть у фоні. Це не кількість встановлень: вимкнених телефонів, телефонів без інтернету й застосунків із вимкненими сповіщеннями тут немає. Після зміни мережі телефон може кілька хвилин рахуватися двічі.',
  conns: 'Застосунки, відкриті карти й згорнуті вкладки разом. Одна людина може мати кілька.' };
const empty = () => ({ v: 1, from: 0, all: {}, days: {} });
const good = x => !!x && Number.isFinite(x.n) && Number.isFinite(x.t);
const best = (a, b) => !good(a) ? (good(b) ? b : undefined) : !good(b) ? a : b.n > a.n || (b.n === a.n && b.t < a.t) ? b : a;
const trim = r => { const k = Object.keys(r.days).sort(); while (k.length > DAYS) delete r.days[k.shift()]; return r; };
// cur — { online, apps, conns } зараз; null означає «ще не знаємо» (перші секунди після запуску). true — є новий максимум
function add(r, day, now, cur) {
  let ch = false; if (!r.from) { r.from = now; ch = true; }
  const d = r.days[day] || (r.days[day] = {});
  for (const k of KEYS) { const n = cur[k]; if (!Number.isFinite(n)) continue;
    if (!d[k] || n > d[k].n) { d[k] = { n, t: now }; ch = true; }
    if (!r.all[k] || n > r.all[k].n) { r.all[k] = { n, t: now }; ch = true; } }
  if (ch) trim(r); return ch;
}
// збережене до перезапуску + нараховане цим запуском: більше число перемагає, порядок злиття не важливий
function merge(a, b) {
  const r = empty(), S = [a, b].filter(x => x && typeof x === 'object' && x.all && x.days);
  r.from = S.map(x => x.from).filter(x => x > 0).reduce((m, x) => Math.min(m, x), Infinity); if (r.from === Infinity) r.from = 0;
  for (const s of S) { for (const k of KEYS) { const x = best(r.all[k], s.all[k]); if (x) r.all[k] = x; }
    for (const [day, v] of Object.entries(s.days)) { if (!/^\d{4}-\d\d-\d\d$/.test(day) || !v) continue; const d = r.days[day] || (r.days[day] = {}); for (const k of KEYS) { const x = best(d[k], v[k]); if (x) d[k] = x; } } }
  return trim(r);
}
// r — максимуми, cur — зараз, day — сьогодні за Києвом, clock/date — час і дата за Києвом
function cards({ r, cur, day, clock, date }) {
  const val = x => good(x) ? x.n : '—', d = r.days[day] || {};
  const card = k => `<div class="c"><h2>${NAMES[k]}</h2><div class="r"><div><span>зараз</span><b>${Number.isFinite(cur[k]) ? cur[k] : '—'}</b></div><div><span>сьогодні</span><b>${val(d[k])}</b><span>${good(d[k]) ? 'о ' + clock(d[k].t) : ''}</span></div><div><span>за весь час</span><b>${val(r.all[k])}</b><span>${good(r.all[k]) ? date(r.all[k].t) + ' о ' + clock(r.all[k].t) : ''}</span></div></div><p class="mu">${NOTES[k]}</p></div>`;
  const rows = Object.keys(r.days).sort().reverse().slice(0, 14).map(k => `<tr><td>${k.slice(8)}.${k.slice(5, 7)}</td>${KEYS.map(x => `<td>${val(r.days[k][x])}</td>`).join('')}</tr>`).join('');
  return `${KEYS.map(card).join('')}<div class="c"><h2>Найбільше за день</h2><table><tr><th>День</th><th>Люди</th><th>Застосунки</th><th>З’єднання</th></tr>${rows}</table></div><p class="mu">Рахується з ${r.from ? date(r.from) + ' о ' + clock(r.from) : 'цієї хвилини'}. Час київський.</p>`;
}
module.exports = { empty, add, merge, cards, KEYS };
