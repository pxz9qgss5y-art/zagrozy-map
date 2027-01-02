// Складено з bot/tgcloud/lib/bot.js командою node bot/cloudflare/build.js, руками не правити.
// Те, що в Telegram дає модуль 'sdk', тут зроблено на Cloudflare: виклики Telegram, пам'ять у базі D1 (прив'язка DB), токен у секреті BOT_TOKEN.
import { AsyncLocalStorage } from 'node:async_hooks';
let E, READY = false; const REQ = new AsyncLocalStorage();   // у кожного натискання своя пам'ять: спільне читаємо з бази один раз, одним запитом

const api = new Proxy({}, {
  get: (_, m) => (p = {}) => { const w = REQ.getStore(), r = tg(m, p); if (m !== 'deleteMessages' || !w) return r; w.later(r.catch(() => 0)); return Promise.resolve(true); }   // прибирання розмови людину не затримує
});
async function tg(m, p) {
  const files = Object.values(p).some(v => v instanceof File), body = () => { if (!files) return JSON.stringify(p); const f = new FormData(); for (const [k, v] of Object.entries(p)) f.append(k, v instanceof File ? v : typeof v === 'object' ? JSON.stringify(v) : String(v)); return f; };   // файл іде формою, решта як звичайно
  for (let i = 0; ; i++) {
    let r, j; try { r = await fetch(`https://api.telegram.org/bot${E.BOT_TOKEN}/${m}`, { method: 'POST', headers: files ? {} : { 'content-type': 'application/json' }, body: body(), signal: AbortSignal.timeout(15000) }); j = await r.json(); }
    catch { throw new Error('немає зв\'язку з Telegram'); }   // власний текст: у справжньому могла б бути адреса з токеном
    if (j.ok) return j.result;
    const w = j.parameters && j.parameters.retry_after; if (w && w <= 5 && !i) { await new Promise(f => setTimeout(f, w * 1000)); continue; }   // Telegram просить зачекати
    throw Object.assign(new Error(j.description || 'помилка ' + r.status), { code: j.error_code || r.status, description: j.description });
  }
}
const q = (s, ...a) => E.DB.prepare(s).bind(...a), LIVE = '(x IS NULL OR x>?)', till = o => o && o.ttl ? Date.now() + o.ttl * 1000 : null;
const note = (k, v) => { const w = REQ.getStore(); if (w) w.m.set(k, v); };
// Усе, що потрібно одному натисканню, одним запитом: люди, канал, списки, екран людини й загрози
async function prime(m, uid) {
  const ks = ['liudy', 'kanal', 'mistsia', 'ses:' + uid, 'msg:' + uid];
  const r = await q(`SELECT k,v FROM m WHERE (k IN (?,?,?,?,?) OR k>='stan:' AND k<'stan;') AND ${LIVE}`, ...ks, Date.now()).all(), D = new Map(r.results.map(x => [x.k, x.v]));
  for (const k of new Set([...ks, ...D.keys()])) if (!m.has(k)) m.set(k, D.get(k) || 'null');
}
const box = pre => ({
  async get(k, o) { const w = REQ.getStore(); if (w && !(o && o.fresh)) { await w.ready; if (w.m.has(pre + k)) return JSON.parse(w.m.get(pre + k)); } const r = await q(`SELECT v FROM m WHERE k=? AND ${LIVE}`, pre + k, Date.now()).first(); note(pre + k, r ? r.v : 'null'); return r ? JSON.parse(r.v) : null; },
  async set(k, v, o) { note(pre + k, JSON.stringify(v)); await q('INSERT INTO m(k,v,x) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,x=excluded.x', pre + k, JSON.stringify(v), till(o)).run(); return true; },
  async add(k, v, o) { const r = await q('INSERT INTO m(k,v,x) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,x=excluded.x WHERE m.x IS NOT NULL AND m.x<=?', pre + k, JSON.stringify(v), till(o), Date.now()).run(), ok = r.meta.changes > 0; if (ok) note(pre + k, JSON.stringify(v)); return ok; },
  async keys(p) { const r = await E.DB.prepare('SELECT k FROM m WHERE k>=? AND k<? LIMIT 50').bind(pre + p, pre + p + '\uffff').all(); return r.results.map(x => x.k.slice(pre.length)); },
  async delete(k) { note(pre + k, 'null'); const r = await q('DELETE FROM m WHERE k=?', pre + k).run(); return r.meta.changes > 0; },
  // запис проходить, лише якщо в базі досі те, що ми читали: так двоє адмінів не затруть одне одного
  async compareAndSwap(k, was, v) {
    const ok = was === null ? await this.add(k, v) : (await q('UPDATE m SET v=? WHERE k=? AND v=?', JSON.stringify(v), pre + k, JSON.stringify(was)).run()).meta.changes > 0;
    if (ok) note(pre + k, JSON.stringify(v)); return ok ? { ok, value: v } : { ok, value: await this.get(k, { fresh: true }) };
  }
});
const kv = box(''), cache = box('~');

// Бот каналу Нововоронцовки: дописи як у «Шо? Куди?». Той самий код працює і на Cloudflare (bot/cloudflare), і в самому Telegram (BotFather → Serverless).
// Кнопки на клавіатурі: село → що летить (тут виходить допис із назвою села) → місця й орієнтири. Нове місце: новий допис зверху, старий стирається. Кінець: зелений підсумок.
// Кілька загроз водночас: кожна має номер і свій допис, на екрані загрози є кнопки решти.
// Керують ботом власник і ті, кого він запросив. Вони ж у налаштуваннях ведуть списки сіл, місць та орієнтирів і вибирають канал чи групу.
// Поки канал чи групу не вибрано, це проба: дописи бачить лише той, хто натискає.

const TYPES = [['fpv', 'FPV', '🔴', 'Загроза FPV'], ['drone', 'Шахеди', '🔴', 'Загроза шахедів'], ['mol', 'Молнія', '🔴', 'Загроза Молнія'], ['arty', 'Артобстріл', '🔴', 'Артобстріл'],
  ['pot', 'Може бити артилерія', '🟠', 'Потенційна загроза застосування артилерії'], ['kab', 'КАБ', '🔴', 'Загроза КАБ'], ['rak', 'Ракета', '🔴', 'Загроза ракет'], ['roz', 'Розвідник', '🔴', 'Загроза розвідувального БпЛА']];
const ENDS = ['Відбій загрози', 'Сигнал зник', 'Впав', 'Впав з детонацією', 'Впав на відкритій території', 'Впав в акваторії', 'Знешкоджено', 'Вилетів за межі громади'];
const AREA = ['Уся громада', 'Суміжні громади'];
// З чого починаємо: місця Нововоронцовки дав власник, решту списків люди ведуть самі в налаштуваннях
const FIRST = { V: ['Нововоронцовка', 'Осокорівка', 'Золота Балка', "Мар'янське", 'Любимівка', 'Миролюбівка', 'Нововоскресенське', 'Петрівка', 'Трудолюбівка', 'Хрещенівка', 'Шевченківка', 'Ленінське'],
  L: { 'Нововоронцовка': { m: ['Центр', 'Вокзал', 'Лікарня', 'Задвір', 'Циганівка', 'Мазурівка', 'Посьолок', 'Промислова', 'Пташник', 'Хімія'], o: [] } } };
const MIN = 60000, DAY = 86400, TWICE = 20000, 
  town = v => v === AREA[0] ? 'Нововоронцовська СТГ' : FIRST.V.indexOf(v) > 0 ? 'с. ' + v : v;   // як у каналах: «Нікополь», «с. Вільне», «Марганецька МТГ»
const typeOf = k => TYPES.find(x => x[0] === k), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), why = e => String(e && (e.description || e.message) || e);

// Київський час, навіть якщо платформа не знає часових поясів
let F, FI; function hm(t) {
  try { if (FI !== Intl.DateTimeFormat) { FI = null; F = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); FI = Intl.DateTimeFormat; } const s = F.format(t); if (/^\d\d:\d\d$/.test(s)) return s; } catch { }
  const y = new Date(t).getUTCFullYear(), last = m => { const d = new Date(Date.UTC(y, m + 1, 0, 1)); return d.setUTCDate(d.getUTCDate() - d.getUTCDay()); };
  return new Date(t + (t >= last(2) && t < last(9) ? 3 : 2) * 60 * MIN).toISOString().slice(11, 16);
}

// ---------- Пам'ять: активні загрози. Двоє адмінів можуть натиснути водночас, тож кожна зміна звіряється з найновішим станом ----------
// c — куди пишемо: ключ пам'яті й перелік чатів. У загрози m, p — допис і його версія в кожному чаті, d — що ще стерти: [чат, допис]
const EMPTY = { n: 1, T: [] }, trial = uid => ({ key: 'stan:' + uid, to: [{ id: uid }] }), common = to => ({ key: 'stan:spil', to });
const norm = (s, id) => { for (const t of s.T) if (typeof t.m !== 'object') { t.d = t.d.map(m => [id, m]); t.p = { [id]: t.p }; t.m = { [id]: t.m }; } return s; };   // записи попередньої версії мали один чат
const old1 = c => c.to[0] && c.to[0].id, lag = (c, t) => c.to.filter(q => (t.p[q.id] || 0) < t.v);
const read = async c => { let s; try { s = await kv.get(c.key, { consistent: true }); } catch { s = await kv.get(c.key); } return norm(s || JSON.parse(JSON.stringify(EMPTY)), old1(c)); };
async function change(c, f) {
  let was = await kv.get(c.key);
  for (let i = 0; i < 12; i++) {
    const s = norm(JSON.parse(JSON.stringify(was || EMPTY)), old1(c)), out = f(s), old = Date.now() - 12 * 60 * MIN;
    s.T = s.T.filter(t => t.L.length || Object.values(t.m).some(Boolean) || t.d.length).filter((t, k, a) => !t.e || t.d.length || t.e[0] > old && a.length - k <= 40);
    const r = await kv.compareAndSwap(c.key, was, s); if (r.ok) return { s, out }; was = r.value;
  }
  throw new Error('пам\'ять зайнята');
}

// ---------- Допис як у каналах: спершу рядок із назвою села, далі лише місця. Рядок: [час, місце ('' — саме село), село] ----------
const place = ([, s, v]) => s || town(v);
function post(t) {
  const y = typeOf(t.ty), L = t.L.slice(-30).reverse().map((l, i) => { const x = hm(l[0]) + ' ' + esc(place(l)); return i || t.e ? '◻️ ' + x : `🔺 <b>${x}</b>`; });
  return [`${t.e ? '🟢' : y[2]} ${y[3]}`, ...(t.e ? [`<b>◻️ ${hm(t.e[0])} ${t.e[1]}</b>`] : []), ...L].join('\n');
}
const name = t => `${typeOf(t.ty)[1]}, ${place(t.L[t.L.length - 1])}`, tag = t => `✏️ ${t.i}. ${name(t)}`;
// збій зв'язку пробуємо ще двічі; відмову Telegram повторювати марно
async function call(m, p) { for (let i = 1; ; i++) try { return await api[m](p); } catch (e) { if (i > 2 || e && e.code && e.code < 500) throw e; } }
// Спершу новий допис, потім стираємо старий: підписники ні на мить не лишаються без попередження.
// v — номер зміни, p — яка вже в каналі: якщо чийсь новіший допис випередив, стираємо свій, а не його.
// Чати незалежні: де не вийшло, там повторимо, решту не чіпаємо.
async function publish(c, i, quiet) {
  const t = (await read(c)).T.find(x => x.i === i); if (!t) return '';
  const R = await Promise.all(lag(c, t).map(async ({ id: to, title }) => {
    let id = t.m[to] || 0, same = false;
    try {
      if (!t.L.length) id = 0;
      else if (quiet && id) try { await call('editMessageText', { chat_id: to, message_id: id, text: post(t), parse_mode: 'HTML' }); same = true; } catch (e) { if (/not modified/i.test(why(e))) same = true; else if (e.code !== 400) throw e; }
      if (t.L.length && !same) id = (await call('sendMessage', { chat_id: to, text: post(t), parse_mode: 'HTML', link_preview_options: { is_disabled: true } })).message_id;
      return { to, id };
    } catch (e) { console.error('допис', why(e)); return { to, bad: (title ? `«${title}»: ` : '') + (/rights|kicked|not found|not a member|forbidden/i.test(why(e)) ? 'бот не може туди писати. Перевірте, чи він там є і чи має право публікувати.' : 'Telegram не прийняв допис.') }; }
  }));
  await change(c, s => {
    const x = s.T.find(q => q.i === i); if (!x) return;
    for (const { to, id, bad } of R) { if (bad) continue; const m = x.m[to]; if (t.v < (x.p[to] || 0)) { if (id && id !== m) x.d.push([to, id]); continue; } if (m && m !== id) x.d.push([to, m]); x.m[to] = id; x.p[to] = t.v; }
    if (!t.L.length) for (const k of Object.keys(x.m)) if (!c.to.some(q => String(q.id) === k)) delete x.m[k];   // чат уже від'єднано
  });
  await wipe(c, i); return R.filter(q => q.bad).map(q => q.bad).join('\n');
}
async function wipe(c, i) {
  const t = (await read(c)).T.find(x => x.i === i), done = []; await Promise.all((t ? t.d : []).map(async ([to, m]) => { try { await call('deleteMessage', { chat_id: to, message_id: m }); done.push(to + ':' + m); } catch (e) { if (e.code === 400 || e.code === 403) done.push(to + ':' + m); console.error('старий допис', why(e)); } }));
  if (done.length) await change(c, s => { const x = s.T.find(q => q.i === i); if (x) x.d = x.d.filter(m => !done.includes(m.join(':'))); });
}

// ---------- Дії з загрозою ----------
const edit = (c, i, f) => change(c, s => { const t = s.T.find(x => x.i === i && x.L.length); if (!t || f(t) === false) return null; t.v++; return t; });
const same = (l, s, v) => l[1] === s && l[2] === v && Date.now() - l[0] < TWICE;
const start = (c, uid, ty, v) => change(c, S => {   // номер короткий, до 99, і не збігається з жодним, що ще в пам'яті
  while (S.T.some(t => t.i === S.n)) S.n = S.n % 99 + 1; const i = S.n; S.n = i % 99 + 1; S.T.push({ i, ty, by: uid, L: [[Date.now(), '', v]], e: null, m: {}, d: [], v: 1, p: {} }); return { i };
});
const step = (c, i, s, v) => edit(c, i, t => { const l = t.L[t.L.length - 1]; if (t.e || same(l, s, v)) return false; if (s && l[2] !== v) t.L.push([Date.now(), '', v]); t.L.push([Date.now(), s, v]); });

// ---------- Списки сіл, місць та орієнтирів, люди: спільні для всього бота ----------
async function patch(key, first, f) {   // зміна звіряється з найновішим записом, тож двоє не затруть одне одного
  let was = await kv.get(key); for (let i = 0; i < 12; i++) { const s = JSON.parse(JSON.stringify(was || first)); if (f(s) === false) return was || first; const r = await kv.compareAndSwap(key, was, s); if (r.ok) return s; was = r.value; } throw new Error('пам\'ять зайнята');
}
const conf = async () => await kv.get('mistsia') || FIRST, setConf = f => patch('mistsia', FIRST, f), of = (C, v) => C.L[v] || { m: [], o: [] }, all = (C, v) => [...of(C, v).m, ...of(C, v).o];
const people = async () => await kv.get('liudy') || { o: null, a: [] }, setPeople = f => patch('liudy', { o: null, a: [] }, f);
const nick = u => [u.first_name, u.last_name].filter(Boolean).join(' ').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, '').trim().slice(0, 30) + (u.username ? ' @' + u.username : '') || String(u.id);
const bare = s => s.toLowerCase().replace(/^(?:с|сел|смт|м)\.? +/, '').replace(/[ʼ’`]/g, "'");   // «шолохове» і «с. Шолохове» — те саме
const okName = s => s.length <= 40 && /^[\p{L}\d«"№]/u.test(s) && !/https?:|t\.me|www\.|@\w/i.test(s);

// ---------- Кнопки на клавіатурі ----------
const B = { menu: '🏠 Меню', other: '🏘 Інше село', end: '🟢 Кінець', more: '➕ Ще загроза', undo: '⬅️ Крок назад', back: '↩️ Ще летить', again: '🔁 Надіслати ще раз', offAll: '🟢 Відбій усіх', clear: '🟢 Небо чисте', yes: '✅ Так', no: '↩️ Назад',
  set: '⚙️ Налаштування', lists: '🗺 Місця та орієнтири', where: '📢 Куди писати', who: '👥 Доступ', addM: '➕ Місця', addO: '➕ Орієнтири', addN: '➕ Села', del: '➖ Прибрати зі списку', addV: '➕ Додати село', delV: '➖ Прибрати село', xls: '📄 Таблиця Excel', pickC: '📢 Вибрати канал', pickG: '💬 Вибрати групу', unlink: '✂️ ', inv: '➕ Запросити людину', give: '👑 Передати бота' };
const LM = '🔹 ', TRASH = '🗑 ', rows = (a, n) => a.reduce((r, x, i) => (i % n ? r[r.length - 1].push(x) : r.push([x]), r), []), wide = a => a.some(x => x.length > 14) ? 2 : 3, tLabel = x => x[2] + ' ' + x[1], active = t => !t.e && t.L.length;
const vills = C => [...rows(C.V.slice(0, 4), 2), ...rows(C.V.slice(4), 3)], ask = (text, q, S = {}) => ({ text, S: { ...S, q }, k: [[B.yes, B.no]] });
async function menu(c, ch, note) {
  let s = await read(c); for (const t of s.T.filter(t => lag(c, t).length || t.d.length)) { if (lag(c, t).length) await publish(c, t.i); else await wipe(c, t.i); s = null; } s ||= await read(c);   // доробити те, що не вийшло раніше
  const A = s.T.filter(active), age = t => Math.floor((Date.now() - t.L[t.L.length - 1][0]) / MIN);
  return { S: {}, ph: 'Виберіть село', text: [note, A.length ? `Активних загроз: ${A.length}. Щоб вести далі, торкніться загрози. Щоб почати нову, виберіть село.` : 'Активних загроз немає. Виберіть село.', A.some(t => age(t) >= 20) ? '⏳ Є загрози, про які давно нічого не писали. Якщо їх уже немає, завершіть.' : '', ch ? `Дописи йдуть у: ${ch.map(q => `«${q.title}»`).join(', ')}.` : 'Це проба: дописи бачите лише ви.'].filter(Boolean).join('\n\n'),
    k: [...rows(A.slice(-14).map(t => (age(t) >= 20 ? '⏳' : '✏️') + tag(t).slice(2)), A.length > 5 ? 2 : 1), ...vills(await conf()), AREA, [A.length ? B.offAll : B.clear, B.set]] };
}
const village = v => ({ S: { v }, ph: 'Що летить?', text: `${town(v)}: що летить?\n\nДопис вийде одразу, щойно натиснете. Місця додасте далі.`, k: [...rows(TYPES.map(tLabel), 2), [B.menu]] });   // село вибрано
const placeRows = (C, v) => { if (v === AREA[0]) return vills(C); if (v === AREA[1]) return rows(of(C, v).m, 2); const l = of(C, v); return [...rows(l.m, wide(l.m)), ...rows(l.o.map(s => LM + s), 2)]; };   // уся громада: далі саме село; суміжні: їхні села, які люди вписали
const empty = (C, v) => v === AREA[1] ? '\n\nСела ще немає в кнопках? Напишіть назву: вона одразу вийде в дописі й стане кнопкою.' : v === AREA[0] || all(C, v).length ? '' : '\n\nУ цього села ще немає місць. Напишіть назву, і вона стане кнопкою, або додайте список у налаштуваннях.';
async function card(c, ch, i, v, { note, bad } = {}) {
  const T = (await read(c)).T, t = T.find(x => x.i === i && x.L.length); if (!t) return null; const L = lag(c, t), miss = bad || L.length > 0, C = await conf(); v ||= t.L[t.L.length - 1][2] || AREA[1];
  const head = [note, miss ? '⚠️ Цього допису ще немає. ' + (bad || L.map(q => q.title ? `«${q.title}»` : '').filter(Boolean).join(', ')) : '', ch || miss ? post(t).replace(/<\/?b>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').split('\n').slice(0, 5).join('\n') : ''].filter(Boolean), again = miss ? [[B.again]] : [];
  const rest = T.filter(x => active(x) && x.i !== i).slice(-8), side = rows(rest.map(tag), rest.length > 3 ? 2 : 1);   // інші активні загрози: перейти одним натисканням
  if (t.e) return { S: { i, v }, text: [...head, `Загрозу ${i} завершено.${rest.length ? ' Інші ще активні, кнопки нижче.' : ''}`].join('\n\n'), k: [...again, ...side, [B.back, B.menu]] };
  return { S: { i, v }, ph: v === AREA[1] ? 'Назва села або кнопка' : 'Торкніться місця', text: [...head, `Ведете загрозу ${i}: ${name(t)}. Куди далі?${empty(C, v)}`, rest.length ? `Ще активних: ${rest.length}. Щоб перейти, торкніться кнопки з олівцем.` : ''].filter(Boolean).join('\n\n'), k: [...again, ...side, ...placeRows(C, v), [B.other, B.end], [B.more, B.undo], [B.menu]] };
}

// ---------- Налаштування ----------
const settings = (own, note) => ({ S: {}, text: [note, 'Налаштування. Що змінити?'].filter(Boolean).join('\n\n'), k: [[B.lists], [B.where], ...(own ? [[B.who]] : []), [B.menu]] });
const listsHome = (C, note) => ({ S: { q: 'L' }, ph: 'Виберіть село', text: [note, 'Списки якого села змінити?'].filter(Boolean).join('\n\n'), k: [...vills(C), [AREA[1]], [B.addV, B.delV], [B.xls], [B.set, B.menu]] });
const listsOf = (C, v, note) => { const l = of(C, v), s = a => a.length ? a.join(', ') : 'ще немає'; return { S: { q: 'L', v }, text: [note, v, ...(v === AREA[1] ? [`Села: ${s(l.m)}`] : [`Місця: ${s(l.m)}`, `Орієнтири: ${s(l.o)}`])].filter(Boolean).join('\n\n'), k: [v === AREA[1] ? [B.addN] : [B.addM, B.addO], ...(all(C, v).length ? [[B.del]] : []), [B.lists, B.menu]] }; };
async function access(uid, note) { const P = await people(); return { S: { q: 'P' }, text: [note, 'Ботом керують:', [`👑 ${P.o.n} (власник)`, ...P.a.map((u, i) => `${i + 1}. ${u.n}`)].join('\n'), 'Запрошені можуть писати дописи, вести списки й під\'єднувати канали та групи. Доступ даєте й забираєте лише ви.'].filter(Boolean).join('\n\n'), k: [[B.inv], ...P.a.map((u, i) => [`🚫 ${i + 1}. ${u.n}`]), ...(P.a.length ? [[B.give]] : []), [B.set, B.menu]] }; }
async function invite(uid) {   // одноразове посилання: хто першим його відкриє, той і отримає доступ
  const code = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join(''); await kv.set('zapr:' + code, 1, { ttl: DAY }); const me = await call('getMe', {});
  await call('sendMessage', { chat_id: uid, text: `Запрошення керувати ботом. Діє одну добу й лише для однієї людини, тож надішліть його тільки їй:\n\nhttps://t.me/${me.username}?start=${code}`, link_preview_options: { is_disabled: true } }); return access(uid, 'Посилання вище. Коли людина його відкриє, я вам напишу.');
}

// ---------- Таблиця Excel з усіма списками: село в заголовку, під ним місця й орієнтири; села за абеткою, суміжні громади в кінці ----------
const ABC = "абвгґдеєжзиіїйклмнопрстуфхцчшщьюя", order = s => [...bare(s).replace(/'/g, '')].map(c => { const i = ABC.indexOf(c); return String.fromCharCode(i < 0 ? c.charCodeAt(0) < 128 ? c.charCodeAt(0) : 900 : 200 + i); }).join('');
const CRC = []; function crc(b) { if (!CRC.length) for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; CRC[n] = c >>> 0; } let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; }
function zip(files) {   // без стискання: таблиця мала, а процесорного часу обмаль
  const te = new TextEncoder(), P = [], D = []; let at = 0, cd = 0; const rec = (sig, w) => { const b = new Uint8Array(4 + w.reduce((a, [n]) => a + n, 0)), v = new DataView(b.buffer); v.setUint32(0, sig, true); let i = 4; for (const [n, x] of w) { n === 2 ? v.setUint16(i, x, true) : v.setUint32(i, x, true); i += n; } return b; };
  for (const [n, t] of files) { const name = te.encode(n), b = te.encode(t), com = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, crc(b)], [4, b.length], [4, b.length], [2, name.length], [2, 0]], h = rec(0x04034b50, com), c = rec(0x02014b50, [[2, 20], ...com, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]); P.push(h, name, b); D.push(c, name); at += h.length + name.length + b.length; cd += c.length + name.length; }
  const all = [...P, ...D, rec(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, cd], [4, at], [2, 0]])], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let i = 0; for (const b of all) { out.set(b, i); i += b.length; } return out;
}
function xlsx(C) {
  const R = [], M = [], cell = (col, t, st) => t === undefined ? `<c r="${col}${R.length + 1}" s="${st}"/>` : `<c r="${col}${R.length + 1}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${esc(t)}</t></is></c>`, row = (a, b, st, ht) => R.push(`<row r="${R.length + 1}"${ht ? ` ht="${ht}" customHeight="1"` : ''}>${cell('A', a, st)}${cell('B', b, st)}</row>`);
  const block = (v, a, b) => { const l = of(C, v); if (R.length) R.push(`<row r="${R.length + 1}"/>`); row(v, undefined, 1, 24); M.push(`<mergeCell ref="A${R.length}:B${R.length}"/>`); row(a, b, 2); for (let i = 0; i < Math.max(1, l.m.length, l.o.length); i++) row(l.m[i] ?? (i ? undefined : 'ще немає'), l.o[i] ?? (i || !b ? undefined : 'ще немає'), 3); };
  for (const v of [...C.V].sort((a, b) => order(a) < order(b) ? -1 : 1)) block(v, 'Місця', 'Орієнтири'); block(AREA[1], 'Села');
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', O = 'http://schemas.openxmlformats.org/', S = O + 'spreadsheetml/2006/main', T = O + 'officeDocument/2006/relationships', K = O + 'package/2006/', A = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', edge = ['left', 'right', 'top', 'bottom'].map(e => `<${e} style="thin"><color rgb="FFBFBFBF"/></${e}>`).join(''), fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/></patternFill></fill>`;
  return zip([
    ['[Content_Types].xml', `${X}<Types xmlns="${K}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${A}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${A}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${A}styles+xml"/></Types>`],
    ['_rels/.rels', `${X}<Relationships xmlns="${K}relationships"><Relationship Id="rId1" Type="${T}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${X}<workbook xmlns="${S}" xmlns:r="${T}"><sheets><sheet name="Місця та орієнтири" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${K}relationships"><Relationship Id="rId1" Type="${T}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${T}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${X}<styleSheet xmlns="${S}"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('FF1F4E78')}${fill('FFDDEBF7')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${edge}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ['xl/worksheets/sheet1.xml', `${X}<worksheet xmlns="${S}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols><col min="1" max="2" width="36" customWidth="1"/></cols><sheetData>${R.join('')}</sheetData><mergeCells count="${M.length}">${M.join('')}</mergeCells><pageSetup paperSize="9" fitToHeight="0"/></worksheet>`]]);
}

// ---------- Канал або група ----------
const channel = async () => { const v = await kv.get('kanal'); return Array.isArray(v) ? v.length ? v : null : v ? upgrade(v) : null; };
async function upgrade(v) { const s = await kv.get('stan:' + v.id); if (s) await kv.add('stan:spil', norm(s, v.id)); await kv.set('kanal', [v]); return [v]; }   // попередня версія вміла лише один чат
const setChats = f => patch('kanal', [], f), MANY = 10, boss = m => m.status === 'creator' || m.status === 'administrator', canPost = m => m.status === 'creator' || m.status === 'administrator' && m.can_post_messages !== false;
const BASE = { is_anonymous: false, can_manage_chat: true, can_delete_messages: true, can_manage_video_chats: false, can_restrict_members: false, can_promote_members: false, can_change_info: false, can_invite_users: false, can_post_stories: false, can_edit_stories: false, can_delete_stories: false }, RC = { ...BASE, can_post_messages: true, can_edit_messages: true };
const kind = ch => ch.g ? 'групу' : 'канал';
const whereTo = (ch, note) => ({ S: {}, text: [note, ch ? `Кожен допис виходить одразу в усіх:\n${ch.map((q, i) => `${i + 1}. ${q.g ? 'група' : 'канал'} «${q.title}»`).join('\n')}` : 'Зараз проба: дописи бачите лише ви.', `${ch ? 'Можна додати ще. ' : ''}Виберіть канал або групу, де ви адмін. Telegram запропонує додати туди бота, погодьтесь. Дописів там ще не буде: спершу перепитаю.`].filter(Boolean).join('\n\n'),
  k: [...(ch || []).map((q, i) => [`${B.unlink}${i + 1}. ${q.title.slice(0, 40)}`]), [{ text: B.pickC, request_chat: { request_id: 1, chat_is_channel: true, user_administrator_rights: RC, bot_administrator_rights: RC } }], [{ text: B.pickG, request_chat: { request_id: 2, chat_is_channel: false, user_administrator_rights: BASE, bot_administrator_rights: BASE } }], [B.set, B.menu]] });
async function offer(uid, id, ch) {   // і людина, і бот мають бути там адмінами
  const bad = text => ({ S: {}, text, k: [[B.where], [B.menu]] }); let c, me, he; try { c = await call('getChat', { chat_id: id }); me = await call('getChatMember', { chat_id: c.id, user_id: (await call('getMe', {})).id }); he = await call('getChatMember', { chat_id: c.id, user_id: uid }); } catch (e) { return bad('Не бачу цього каналу чи групи. Додайте бота туди адміном і спробуйте ще раз.'); }
  if (ch && ch.some(q => q.id === c.id)) return whereTo(ch, `«${c.title}» вже під'єднано.`); if (ch && ch.length >= MANY) return whereTo(ch, `Можна під'єднати до ${MANY} каналів і груп. Спершу від'єднайте якийсь.`);
  const g = c.type === 'group' || c.type === 'supergroup'; if (c.type !== 'channel' && !g) return bad('Це не канал і не група.'); if (g ? !['creator', 'administrator', 'member'].includes(me.status) : !canPost(me) || !me.can_delete_messages) return bad(g ? `Додайте бота в «${c.title}» і спробуйте ще раз.` : `У «${c.title}» боту потрібні два права адміна: публікувати й видаляти дописи.`); if (!(g ? boss : canPost)(he)) return bad(`Під'єднати «${c.title}» може лише той, хто там адмін.`);
  return ask(`Під'єднати ${g ? 'групу' : 'канал'} «${c.title}»? Відтоді ${ch ? 'й там ' : ''}дописи бачитимуть усі, хто там є.`, 'KY', { ch: { id: c.id, title: c.title, g, by: uid } });
}
async function moved(from, to) {   // Telegram дав групі новий номер
  const ch = await channel(); if (!ch || !ch.some(q => String(q.id) === String(from))) return; const c = common(await setChats(s => { for (const q of s) if (String(q.id) === String(from)) q.id = to; }));
  await change(c, s => { for (const t of s.T) { for (const o of [t.m, t.p]) if (from in o) { o[to] = o[from]; delete o[from]; } for (const d of t.d) if (String(d[0]) === String(from)) d[0] = to; } });
}

// ---------- Що натиснули. S — на якому екрані людина: v село, i загроза, q запитання або розділ налаштувань ----------
async function act(uid, own, ch, c, S, x, raw, keep) {
  const gone = () => menu(c, ch, 'Цієї загрози вже немає.'), C = await conf(), isV = C.V.includes(x);
  const put = async (r, v, quiet) => { const i = r.out ? r.out.i : S.i; if (!r.out) return await card(c, ch, i, v, { note: 'Нічого не змінилось.' }) || gone(); const [, bad] = await Promise.all([keep({ i, v }), publish(c, i, quiet)]); return await card(c, ch, i, v, { bad }) || menu(c, ch, 'Допис прибрано.'); };
  const go = async (s, v = S.v) => put(await step(c, S.i, s, v), v);
  if (x === B.menu) return menu(c, ch); if (x === B.set) return settings(own);

  // запитання «так чи ні»
  if (x === B.no) return S.q === 'N' ? await card(c, ch, S.r) || gone() : S.q === 'E' || S.q === 'W' ? await card(c, ch, S.i, S.v) || gone() : /^(?:Am|Ao|D)$/.test(S.q) ? listsOf(C, S.v) : /^(?:Av|Dv|Dy)$/.test(S.q) ? listsHome(C) : /^(?:T|Ty|Py)$/.test(S.q) && own ? access(uid) : /^K/.test(S.q) ? whereTo(ch) : menu(c, ch);
  if (x === B.yes) {
    if (S.q === 'W' && S.v && S.w && S.i) { await addTo(S.v, 'm', [S.w]); return go(S.w); }
    if (S.q === 'C') { const r = await change(c, s => s.T.filter(active).map(t => { t.e = [Date.now(), ENDS[0]]; t.v++; return t.i; })); let bad = ''; for (const n of r.out) bad = await publish(c, n) || bad; return menu(c, ch, bad ? '⚠️ Не всі дописи вийшли, відкрийте меню ще раз.' : r.out.length ? 'Відбій для всіх загроз.' : ''); }
    if (S.q === 'Z') { if ((await read(c)).T.some(active)) return menu(c, ch, 'Є активні загрози, тож «Небо чисте» не надсилаю.'); const bad = (await Promise.all(c.to.map(q => call('sendMessage', { chat_id: q.id, text: '🟢 Небо чисте' }).then(() => '', e => `⚠️ Не надіслалось${q.title ? ` у «${q.title}»` : ''}: ${why(e)}`)))).filter(Boolean); return menu(c, ch, bad.join('\n') || 'Надіслано: «Небо чисте».'); }
    if (S.q === 'KN' && ch) { const w = ch.find(q => q.id === S.w); const now = await setChats(s => { const i = s.findIndex(q => q.id === S.w); if (i < 0) return false; s.splice(i, 1); }); return whereTo(now.length ? now : null, w ? `Від'єднано: «${w.title}».` : ''); }
    if (S.q === 'KY' && S.ch) { const now = await setChats(s => { if (s.length >= MANY || s.some(q => q.id === S.ch.id)) return false; s.push(S.ch); }), n = common(now); if (await kv.get(n.key)) await change(n, s => { for (const t of s.T) t.p[S.ch.id] = t.v; }); return menu(n, now, `Готово: ${kind(S.ch)} «${S.ch.title}» під'єднано.`); }   // те, що вже йде, з'явиться там з наступним місцем
    if (S.q === 'Dy' && S.w) return listsHome(await setConf(s => { s.V = s.V.filter(v => v !== S.w); delete s.L[S.w]; }), `Прибрано: ${S.w}.`);
    if (S.q === 'Py' && own) { const P = await people(), u = P.a.find(a => a.id === S.w); await setPeople(p => { p.a = p.a.filter(a => a.id !== S.w); }); return access(uid, u ? `${u.n} більше не має доступу.` : ''); }
    if (S.q === 'Ty' && own) { let ok; const P = await setPeople(p => { const u = p.a.find(a => a.id === S.w); ok = !!u && p.o.id === uid; if (!ok) return false; p.a = [p.o, ...p.a.filter(a => a.id !== S.w)]; p.o = u; }); if (!ok) return menu(c, ch); await call('sendMessage', { chat_id: P.o.id, text: 'Тепер ви власник цього бота. Відкрийте меню: /start' }).catch(() => 0); return menu(c, ch, `Готово: власник тепер ${P.o.n}. Ви лишилися серед тих, хто керує ботом.`); }
    return menu(c, ch);
  }

  // налаштування
  async function addTo(v, w, names) { let n = 0; const s = await setConf(s => { const l = s.L[v] ||= { m: [], o: [] }; n = 0; for (const a of names) if (!l.m.includes(a) && !l.o.includes(a) && l[w].length < 60) { l[w].push(a); n++; } return n > 0; }); return { s, n }; }
  if (x === B.xls) { const d = new Date(Date.now() + 2 * 60 * MIN).toISOString().slice(0, 10).split('-').reverse().join('.'); let note = 'Таблиця вище: усі села, місця й орієнтири.'; try { await api.sendDocument({ chat_id: uid, document: new File([xlsx(C)], `Місця та орієнтири ${d}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }) }); } catch (e) { console.error('таблиця', why(e)); note = '⚠️ Таблиця не надіслалась. Спробуйте ще раз.'; } return listsHome(C, note); }
  if (x === B.lists) return listsHome(C); if (x === B.where) return whereTo(ch);
  const un = ch && /^✂️ (\d+)\. /u.exec(x); if (un) { const q = ch[un[1] - 1]; return q && x.endsWith(q.title.slice(0, 40)) ? ask(`Від'єднати «${q.title}»? Старі дописи там лишаться.${ch.length < 2 ? ' Це останній, тож бот повернеться до проби.' : ''}`, 'KN', { w: q.id }) : whereTo(ch); }
  if (own && x === B.who) return access(uid); if (own && x === B.inv) return invite(uid);
  if (own && x === B.give) { const P = await people(); return { S: { q: 'T' }, text: 'Кому передати бота? Нова людина стане власником і вирішуватиме, хто має доступ.', k: [...P.a.map((u, i) => [`👑 ${i + 1}. ${u.n}`]), [B.no]] }; }
  const pm = own && /^(🚫|👑) (\d+)\. /u.exec(x); if (pm) { const u = (await people()).a[pm[2] - 1]; return !u || !x.endsWith(u.n) ? access(uid) : pm[1] === '🚫' ? ask(`Забрати доступ у ${u.n}?`, 'Py', { w: u.id }) : ask(`Передати бота людині ${u.n}? Повернути його собі ви вже не зможете, лише новий власник.`, 'Ty', { w: u.id }); }
  if (x === B.addV) return { S: { q: 'Av' }, ph: 'Назва села', text: 'Напишіть назву села. Можна кілька через кому.', k: [[B.no]] };
  if (x === B.delV) return { S: { q: 'Dv' }, text: 'Яке село прибрати? Його списки теж зникнуть.', k: [...rows(C.V.map(s => TRASH + s), 2), [B.no]] };
  if (S.q === 'Dv' && x.startsWith(TRASH) && C.V.includes(x.slice(3))) return ask(`Прибрати ${x.slice(3)} з усіма місцями й орієнтирами?`, 'Dy', { w: x.slice(3) });
  if (S.q === 'L' && (isV || x === AREA[1])) return listsOf(C, x);
  if (S.v && /^(?:L|D|Am|Ao)$/.test(S.q)) {
    if (x === B.addN && S.v === AREA[1]) return { S: { q: 'Am', v: S.v }, ph: 'Одна або кілька назв', text: 'Напишіть назви сіл суміжних громад, одну або кілька, через кому чи кожну з нового рядка.', k: [[B.no]] };
    if (x === B.addM || x === B.addO) return { S: { q: x === B.addM ? 'Am' : 'Ao', v: S.v }, ph: 'Одна або кілька назв', text: `${S.v}: напишіть ${x === B.addM ? 'назви місць' : 'орієнтири'}, одну або кілька, через кому чи кожну з нового рядка.`, k: [[B.no]] };
    if (x === B.del) return { S: { q: 'D', v: S.v }, text: `${S.v}: що прибрати?`, k: [...rows(all(C, S.v).map(s => TRASH + s), 2), [B.no]] };
    if (S.q === 'D' && x.startsWith(TRASH)) { const w = x.slice(3); return listsOf(await setConf(s => { const l = s.L[S.v]; if (!l) return false; l.m = l.m.filter(a => a !== w); l.o = l.o.filter(a => a !== w); }), S.v, `Прибрано: ${w}.`); }
  }
  if (/^A[mov]$/.test(S.q)) {
    const a = [...new Set(raw.split(/[\n,;]+/).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean))], good = a.filter(s => okName(s) && !AREA.includes(s)), skip = a.length > good.length ? ' Не взяв: ' + a.filter(s => !good.includes(s)).map(s => s.slice(0, 40)).join(', ') + '. Назва має бути до 40 знаків, без посилань.' : '';
    if (S.q === 'Av') { let n = 0; const s = await setConf(s => { n = 0; for (const v of good) if (!s.V.includes(v) && s.V.length < 40) { s.V.push(v); n++; } return n > 0; }); return listsHome(s, (n ? `Додано сіл: ${n}.` : 'Нічого нового не додано.') + skip); }
    const r = await addTo(S.v, S.q[1], good); return listsOf(r.s, S.v, (r.n ? `Додано: ${r.n}.` : 'Нічого нового не додано.') + skip);
  }

  // загроза, з якою працюємо
  if (x === B.offAll) return ask('Завершити всі активні загрози з позначкою «Відбій загрози»?', 'C'); if (x === B.clear) return ask('Написати «🟢 Небо чисте»?', 'Z');
  const m = /^(?:✏️|⏳) (\d+)\. /u.exec(x); if (m) return await card(c, ch, +m[1]) || gone();
  if (S.i && ([B.again, B.undo, B.back, B.more].includes(x) || x.startsWith('🟢 '))) {
    const t = (await read(c)).T.find(t => t.i === S.i && t.L.length); if (!t) return gone();
    if (x === B.more) return { S: { q: 'N', r: S.i }, ph: 'Виберіть село', text: 'Нова загроза. Яке село?', k: [...vills(C), AREA, [B.no, B.menu]] };   // нова загроза починається зі свого села, а не з попереднього
    if (x === B.again) { const bad = await publish(c, S.i); return await card(c, ch, S.i, S.v, { bad }) || gone(); }
    if (x === B.undo || x === B.back) return put(await edit(c, S.i, t => { if (!!t.e !== (x === B.back)) return false; if (t.e) t.e = null; else t.L.pop(); }), '', true);
    if (t.e) return card(c, ch, S.i, S.v, { note: 'Цю загрозу вже завершено.' });
    if (x === B.end) return { S: { i: S.i, v: S.v, q: 'E' }, ph: 'Чим закінчилось?', text: name(t) + '\n\nЧим закінчилось?', k: [...rows((['arty', 'pot'].includes(t.ty) ? ENDS.slice(0, 1) : ENDS).map(s => '🟢 ' + s), 2), [B.no]] };
    if (ENDS.includes(x.slice(3))) return put(await edit(c, S.i, q => { if (q.e) return false; q.e = [Date.now(), x.slice(3)]; }), S.v);
  }
  if (S.v && S.i) { const w = x.startsWith(LM) ? x.slice(LM.length) : x; const has = all(C, S.v).find(a => a === w) || all(C, S.v).find(a => bare(a) === bare(w)); if (has) return go(has); }
  if (x === B.other && S.i) return { S: { i: S.i, q: 'E' }, ph: 'Виберіть село', text: 'Куди перелетіло? Назва села вийде новим рядком.', k: [...vills(C), AREA, [B.no, B.menu]] };
  if (isV || AREA.includes(x)) return S.i ? go('', x) : village(x);
  const ty = TYPES.find(y => tLabel(y) === x); if (ty) return S.i ? await card(c, ch, S.i, S.v) || gone() : S.v ? put(await start(c, uid, ty[0], S.v), S.v) : menu(c, ch, 'Спершу виберіть село.');   // друге поспіль натискання зайвої загрози не робить
  if (!S.v || S.v === AREA[0] || !S.i) return menu(c, ch, 'Виберіть кнопку внизу.');
  if (!okName(x)) return { S, text: 'Назва місця: один рядок, до 40 знаків, без посилань.', k: [...placeRows(C, S.v), [B.other, B.menu]] };
  if (S.v === AREA[1]) { await addTo(S.v, 'm', [x]); return go(x); }   // село суміжної громади: написали раз, далі це кнопка
  return ask(`«${x}» у списку ${S.v} немає. Додати до місць і написати в допис?`, 'W', { i: S.i, v: S.v, w: x });
}

// ---------- Вхід ----------
const once = async u => { try { return !u || await kv.add('upd:' + u.update_id, 1, { ttl: 900 }); } catch { return true; } };   // той самий запит удруге не виконуємо
// Нова відповідь несе клавіатуру. Те, що на екрані, не стираємо: Telegram на телефоні малює для цього важку анімацію, і все смикається.
// Прибираємо гуртом лише давнє, що вже поїхало вгору. Найновішу відповідь не чіпаємо ніколи: разом із нею зникли б і кнопки.
const KEEP = 24, HEAP = 50;
async function show(uid, r, mine) {
  const m = await call('sendMessage', { chat_id: uid, text: r.text.slice(0, 4000), reply_markup: r.k.length ? { keyboard: r.k.map(l => l.map(b => typeof b === 'string' ? { text: b } : b)), resize_keyboard: true, is_persistent: true, input_field_placeholder: r.ph || 'Торкніться кнопки' } : { remove_keyboard: true } });
  const ids = [...new Set([await kv.get('msg:' + uid) || [], mine || [], m.message_id].flat())].sort((a, b) => a - b), old = ids.length > HEAP ? ids.splice(0, ids.length - KEEP) : [];
  await kv.set('msg:' + uid, ids, { ttl: 2 * DAY }); if (old.length) await api.deleteMessages({ chat_id: uid, message_ids: old.slice(-100) }).catch(() => 0);
}
// Хто це: власник, запрошений чи чужий. Власником стає перший, хто відкрив щойно поставленого бота; якщо ним уже пробували писати, то лише хтось із тих людей
async function role(u, code) {
  let P = await people(); const has = () => P.o && P.o.id === u.id ? 'o' : P.a.some(a => a.id === u.id) ? 'a' : '';
  if (!P.o) { const k = kv.keys ? await kv.keys('stan:') : []; if (!k.length || k.includes('stan:' + u.id)) { P = await setPeople(p => { if (p.o) return false; p.o = { id: u.id, n: nick(u) }; }); if (has() === 'o') return ['o', 'Ви власник цього бота: лише ви вирішуєте, хто ще ним керує.']; } }
  if (!has() && P.o && code && P.a.length < 20 && await kv.delete('zapr:' + code)) { P = await setPeople(p => { if (p.a.some(a => a.id === u.id)) return false; p.a.push({ id: u.id, n: nick(u) }); }); await call('sendMessage', { chat_id: P.o.id, text: `Доступ до бота отримав(ла): ${nick(u)}. Забрати його можна в налаштуваннях, «Доступ».` }).catch(() => 0); return ['a', 'Вітаю! Тепер ви керуєте цим ботом. Списки місць і канал чи група в налаштуваннях.']; }
  return [has(), ''];
}
async function turn(u, x, raw, mine, shared, code) {
  const uid = u.id, [who, hi] = await role(u, code); if (!who) return show(uid, { text: 'Цим ботом керують лише ті, кому власник дав доступ.', k: [] }, mine);
  const ch = await channel(), c = ch ? common(ch) : trial(uid), keep = S => kv.set('ses:' + uid, JSON.parse(JSON.stringify(S)), { ttl: DAY }), S = await kv.get('ses:' + uid) || {};
  let r; try { r = hi ? await menu(c, ch, hi) : shared ? await offer(uid, shared.chat_id, ch) : await act(uid, who === 'o', ch, c, { q: '', ...S }, x || B.menu, raw, keep); } catch (e) { console.error('кнопка', e); r = { S: {}, text: '⚠️ Не вийшло. Відкрийте меню й перевірте, чи є допис.', k: [[B.menu]] }; }
  await Promise.all([keep(r.S), show(uid, r, mine)]);
}
async function onButton(q, ctx) {   // кнопки під старими повідомленнями більше не діють
  const m = q.message; if (!m || !m.chat || m.chat.type !== 'private' || !await once(ctx && ctx.update)) return;
  await api.answerCallbackQuery({ callback_query_id: q.id, text: 'Кнопки тепер унизу, на клавіатурі.' }).catch(() => 0); await turn(q.from, B.menu, '', m.message_id);
}
async function onMessage(m, ctx) {
  if (m.chat && m.migrate_to_chat_id) return moved(m.chat.id, m.migrate_to_chat_id);
  if (!m.chat || m.chat.type !== 'private' || !m.from || m.from.is_bot || !await once(ctx && ctx.update)) return;
  const raw = String(m.text || '').replace(/[\u0000-\u0009\u000b-\u001f\u200b\u200c\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g, ' '), x = raw.replace(/\s+/g, ' ').trim(), s = /^\/start\b ?(\w*)/.exec(x); await turn(m.from, s ? B.menu : x, raw, m.message_id, m.chat_shared, s && s[1]);
}

// ---------- Cloudflare: вхід ----------
// Telegram надсилає сюди кожне натискання. Чужі запити відкидаємо: без ключа, відомого лише Telegram і нам, нічого не робимо.
hm(0);   // часовий пояс готуємо під час запуску, щоб перше натискання не вийшло за 10 мс процесора
const hookKey = async () => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hook:' + E.BOT_TOKEN)))].map(b => b.toString(16).padStart(2, '0')).join('');
const table = async () => { if (READY) return; await E.DB.prepare('CREATE TABLE IF NOT EXISTS m(k TEXT PRIMARY KEY, v TEXT NOT NULL, x INTEGER) WITHOUT ROWID').run(); READY = true; };
const page = (t, status = 200) => new Response(t, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
async function hook(url) {   // відкрили адресу бота в браузері: з'єднати його з Telegram, якщо ще не з'єднано
  const u = url.origin + '/tg', w = await api.getWebhookInfo(); if (w.url === u && w.max_connections === 1) return page('Бот працює.' + (w.pending_update_count ? ' У черзі: ' + w.pending_update_count + '.' : ''));
  const p = { url: u, secret_token: await hookKey(), allowed_updates: ['message', 'callback_query'], max_connections: 1, drop_pending_updates: w.url !== u };   // натискання йдуть по одному й по черзі, тож швидкі дотики не переплутуються
  try { await api.setWebhook(p); } catch (e) {   // щойно створену адресу Telegram може ще не знаходити: тоді підказуємо йому IP самі
    if (!/resolve host/i.test(why(e))) throw e;
    const r = await (await fetch('https://cloudflare-dns.com/dns-query?type=A&name=' + url.hostname, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(8000) })).json(), a = (r.Answer || []).find(x => x.type === 1); if (!a) throw e;
    await api.setWebhook({ ...p, ip_address: a.data });
  }
  if (w.url === u) return page('Бот працює.');
  return page('Бота з\'єднано з Telegram. Напишіть йому /start.');
}
async function handle(up, later) {
  const m = new Map(), from = (up.callback_query || up.message || {}).from;
  await REQ.run({ m, later, ready: from && prime(m, from.id).catch(e => /no such table/i.test(why(e)) ? (READY = false, table()) : console.error('пам\'ять', why(e))) }, async () => { try {
    const ctx = { update: up }; if (up.callback_query) await onButton(up.callback_query, ctx); else if (up.message) await onMessage(up.message, ctx);
    if (up.update_id % 50 === 0) await q('DELETE FROM m WHERE x<=?', Date.now()).run();   // прибрати прострочене
  } catch (e) { console.error('запит', why(e)); } });
}
export default {
  async fetch(req, env, ctx) {
    E = env; const url = new URL(req.url);
    if (!env.DB) return page('Не під\'єднано базу: потрібна прив\'язка D1 з назвою DB.', 500); if (!env.BOT_TOKEN) return page('Не вписано токен: потрібен секрет BOT_TOKEN.', 500);
    if (req.method === 'POST' && url.pathname === '/tg') {
      if (req.headers.get('x-telegram-bot-api-secret-token') !== await hookKey()) return page('Ні.', 403);
      let up; try { up = await req.json(); } catch { return page('Ні.', 400); } const p = handle(up, x => ctx.waitUntil(x)); ctx.waitUntil(p); await p; return page('ok');
    }
    if (req.method !== 'GET' || url.pathname !== '/') return page('Ні.', 404);
    try { await table(); return await hook(url); } catch (e) { return page('Не вийшло з\'єднати: ' + (e.code === 401 || e.code === 404 ? 'Telegram не прийняв токен, перевірте його.' : why(e)), 500); }
  }
};
