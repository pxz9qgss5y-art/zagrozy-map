'use strict';
// Лічильники для адміна (сторінка /admin): люди з картою на екрані, застосунки Android на зв'язку і всі з'єднання —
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
const shell = body => `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Адмін карти</title>
<style>body{font:15px/1.45 system-ui,sans-serif;background:#0b0e15;color:#e8ebf2;margin:0 auto;padding:16px;max-width:560px}h1{font-size:20px;margin:0 0 12px}h2{font-size:16px;margin:20px 0 8px}.c{background:#141926;border:1px solid #222838;border-radius:14px;padding:12px 14px;margin:0 0 10px}.c h2{margin:0 0 8px}.r{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.r b{display:block;font-size:26px;line-height:1.15;font-variant-numeric:tabular-nums}.r span,.mu{color:#98a1b5;font-size:13px}.r span{display:block}.bad{color:#ff8593}input,button{font:inherit;box-sizing:border-box;width:100%;padding:12px;border-radius:12px;border:1px solid #2c3448;background:#0f1420;color:inherit;margin:8px 0 0}button{background:#3a56d6;border:0;font-weight:700}button.q{background:#1c2334;font-weight:400}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #222838;padding:7px 4px;text-align:right;font-variant-numeric:tabular-nums}td:first-child,th:first-child{text-align:left}th{color:#98a1b5;font-weight:600;font-size:13px}</style></head><body>${body}</body></html>`;
// вхід: ключ вводить адмін; чисел тут немає
const login = ({ set, msg }) => shell(`<h1>Адмін карти</h1>${msg ? `<div class="c bad">${msg}</div>` : ''}` + (set
  ? `<form class="c" method="post" action="/admin"><label for="k">Ключ адміна</label><input id="k" type="password" name="key" autocomplete="current-password" required><button>Увійти</button><p class="mu">Цей телефон пам’ятатиме вхід 30 днів.</p></form>`
  : `<div class="c">Ключ адміна ще не задано. У Render відкрийте свій сервіс → <b>Environment</b> → додайте змінну <b>ADMIN_KEY</b> зі своїм ключем і збережіть. Ключ — щонайменше 8 символів, краще 16 і більше. Коли сервер перезапуститься, введіть цей ключ тут.</div>`));
// r — максимуми, cur — зараз, day — сьогодні за Києвом, clock/date — час і дата за Києвом
function page({ r, cur, day, clock, date }) {
  const val = x => good(x) ? x.n : '—', d = r.days[day] || {};
  const card = k => `<div class="c"><h2>${NAMES[k]}</h2><div class="r"><div><span>зараз</span><b>${Number.isFinite(cur[k]) ? cur[k] : '—'}</b></div><div><span>сьогодні</span><b>${val(d[k])}</b><span>${good(d[k]) ? 'о ' + clock(d[k].t) : ''}</span></div><div><span>за весь час</span><b>${val(r.all[k])}</b><span>${good(r.all[k]) ? date(r.all[k].t) + ' о ' + clock(r.all[k].t) : ''}</span></div></div><p class="mu">${NOTES[k]}</p></div>`;
  const rows = Object.keys(r.days).sort().reverse().slice(0, 14).map(k => `<tr><td>${k.slice(8)}.${k.slice(5, 7)}</td>${KEYS.map(x => `<td>${val(r.days[k][x])}</td>`).join('')}</tr>`).join('');
  return shell(`<meta http-equiv="refresh" content="30"><h1>Адмін карти</h1>${KEYS.map(card).join('')}<h2>Найбільше за день</h2><div class="c"><table><tr><th>День</th><th>Люди</th><th>Застосунки</th><th>З’єднання</th></tr>${rows}</table></div>
<p class="mu">Рахується з ${r.from ? date(r.from) + ' о ' + clock(r.from) : 'цієї хвилини'}. Час київський, сторінка оновлюється сама раз на 30 с.</p><form method="post" action="/admin"><input type="hidden" name="out" value="1"><button class="q">Вийти</button></form>`);
}
module.exports = { empty, add, merge, page, login, KEYS };
