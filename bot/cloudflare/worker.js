// Складено з bot/tgcloud/lib/bot.js командою node bot/cloudflare/build.js, руками не правити.
// Те, що в Telegram дає модуль 'sdk', тут зроблено на Cloudflare: виклики Telegram, пам'ять у базі D1 (прив'язка DB), токен у секреті BOT_TOKEN.
let E, READY = false;
const api = new Proxy({}, {
  get: (_, m) => async (p = {}) => {
    for (let i = 0; ; i++) {
      let r, j; try { r = await fetch(`https://api.telegram.org/bot${E.BOT_TOKEN}/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p), signal: AbortSignal.timeout(15000) }); j = await r.json(); }
      catch { throw new Error('немає зв\'язку з Telegram'); }   // власний текст: у справжньому могла б бути адреса з токеном
      if (j.ok) return j.result;
      const w = j.parameters && j.parameters.retry_after; if (w && w <= 5 && !i) { await new Promise(f => setTimeout(f, w * 1000)); continue; }   // Telegram просить зачекати
      throw Object.assign(new Error(j.description || 'помилка ' + r.status), { code: j.error_code || r.status, description: j.description });
    }
  }
});
const q = (s, ...a) => E.DB.prepare(s).bind(...a), LIVE = '(x IS NULL OR x>?)', till = o => o && o.ttl ? Date.now() + o.ttl * 1000 : null;
const box = pre => ({
  async get(k) { const r = await q(`SELECT v FROM m WHERE k=? AND ${LIVE}`, pre + k, Date.now()).first(); return r ? JSON.parse(r.v) : null; },
  async set(k, v, o) { await q('INSERT INTO m(k,v,x) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,x=excluded.x', pre + k, JSON.stringify(v), till(o)).run(); return true; },
  async add(k, v, o) { const r = await q('INSERT INTO m(k,v,x) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,x=excluded.x WHERE m.x IS NOT NULL AND m.x<=?', pre + k, JSON.stringify(v), till(o), Date.now()).run(); return r.meta.changes > 0; },
  async delete(k) { const r = await q('DELETE FROM m WHERE k=?', pre + k).run(); return r.meta.changes > 0; },
  // запис проходить, лише якщо в базі досі те, що ми читали: так двоє адмінів не затруть одне одного
  async compareAndSwap(k, was, v) {
    const ok = was === null ? await this.add(k, v) : (await q('UPDATE m SET v=? WHERE k=? AND v=?', JSON.stringify(v), pre + k, JSON.stringify(was)).run()).meta.changes > 0;
    return ok ? { ok, value: v } : { ok, value: await this.get(k) };
  }
});
const kv = box(''), cache = box('~');

// Бот каналу Нововоронцовки: дописи як у «Шо? Куди?». Той самий код працює і на Cloudflare (bot/cloudflare), і в самому Telegram (BotFather → Serverless).
// Адміни каналу натискають кнопки в розмові з ботом. Нове місце: новий допис зверху, старий стирається. Кінець: зелений підсумок.
// Поки канал не вибрано, це проба: дописи бачить лише той, хто натискає.

const TYPES = [['fpv', 'FPV', '🔴', 'Загроза FPV'], ['drone', 'Шахеди', '🔴', 'Загроза шахедів'], ['mol', 'Молнія', '🔴', 'Загроза Молнія'], ['arty', 'Артобстріл', '🔴', 'Артобстріл'],
  ['pot', 'Може бити артилерія', '🟠', 'Потенційна загроза застосування артилерії'], ['kab', 'КАБ', '🔴', 'Загроза КАБ'], ['rak', 'Ракета', '🔴', 'Загроза ракет'], ['roz', 'Розвідник', '🔴', 'Загроза розвідувального БпЛА']];
const ENDS = ['Відбій загрози', 'Сигнал зник', 'Впав', 'Впав з детонацією', 'Впав на відкритій території', 'Впав в акваторії', 'Знешкоджено', 'Вилетів за межі громади'];
const NV = ['Центр', 'Вокзал', 'Лікарня', 'Задвір', 'Циганівка', 'Мазурівка', 'Посьолок', 'Промислова', 'Пташник', 'Хімія'];
const MAIN = [['Нововоронцовка', 'сел. Нововоронцовка'], ['Осокорівка', 'с. Осокорівка'], ['Золота Балка', 'с. Золота Балка'], ["Мар'янське", "с. Мар'янське"], ...NV.map(x => ['НВ ' + x, 'Нововоронцовка, ' + x])];
const MORE = [['Уся громада', 'Нововоронцовська СТГ'], ['Суміжні громади', 'Суміжні громади'], ...['Любимівка', 'Миролюбівка', 'Нововоскресенське', 'Петрівка', 'Трудолюбівка', 'Хрещенівка', 'Шевченківка', 'Ленінське'].map(x => [x, 'с. ' + x])];
const PLACES = [...MAIN, ...MORE], MIN = 60000, TWICE = 20000;
const typeOf = k => TYPES.find(x => x[0] === k), esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), why = e => String(e && (e.description || e.message) || e);

// Київський час, навіть якщо платформа не знає часових поясів
let F, FI; function hm(t) {
  try { if (FI !== Intl.DateTimeFormat) { FI = null; F = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); FI = Intl.DateTimeFormat; } const s = F.format(t); if (/^\d\d:\d\d$/.test(s)) return s; } catch { }
  const y = new Date(t).getUTCFullYear(), last = m => { const d = new Date(Date.UTC(y, m + 1, 0, 1)); return d.setUTCDate(d.getUTCDate() - d.getUTCDay()); };
  return new Date(t + (t >= last(2) && t < last(9) ? 3 : 2) * 60 * MIN).toISOString().slice(11, 16);
}

// ---------- Пам'ять: активні загрози. Двоє адмінів можуть натиснути водночас, тож кожна зміна звіряється з найновішим станом ----------
const EMPTY = { n: 1, T: [] }, keyOf = c => 'stan:' + String(c).replace(/[^\w-]/g, '');
const read = async c => { try { return await kv.get(keyOf(c), { consistent: true }) || EMPTY; } catch { return await kv.get(keyOf(c)) || EMPTY; } };
async function change(c, f) {
  let was = await kv.get(keyOf(c));
  for (let i = 0; i < 12; i++) {
    const s = JSON.parse(JSON.stringify(was || EMPTY)), out = f(s), old = Date.now() - 12 * 60 * MIN;
    s.T = s.T.filter(t => t.L.length || t.m || t.d.length).filter((t, k, a) => !t.e || t.d.length || t.e[0] > old && a.length - k <= 40);
    const r = await kv.compareAndSwap(keyOf(c), was, s); if (r.ok) return { s, out }; was = r.value;
  }
  throw new Error('пам\'ять зайнята');
}

// ---------- Допис ----------
function post(t) {
  const y = typeOf(t.ty), L = t.L.slice(-30).reverse().map(([at, s], i) => { const x = hm(at) + ' ' + esc(s); return i || t.e ? '◻️ ' + x : `🔺 <b>${x}</b>`; });
  return [`${t.e ? '🟢' : y[2]} ${y[3]}`, ...(t.e ? [`<b>◻️ ${hm(t.e[0])} ${t.e[1]}</b>`] : []), ...L].join('\n');
}
const name = t => `${typeOf(t.ty)[1]} ${hm(t.L[0][0])}, ${t.L[t.L.length - 1][1]}`;
// збій зв'язку пробуємо ще двічі; відмову Telegram повторювати марно
async function call(m, p) { for (let i = 1; ; i++) try { return await api[m](p); } catch (e) { if (i > 2 || e && e.code && e.code < 500) throw e; } }
// Спершу новий допис, потім стираємо старий: підписники ні на мить не лишаються без попередження.
// v — номер зміни, p — яка вже в каналі: якщо чийсь новіший допис випередив, стираємо свій, а не його.
async function publish(c, i, quiet) {
  const t = (await read(c)).T.find(x => x.i === i); if (!t) return ''; let id = t.m, same = false;
  try {
    if (!t.L.length) id = 0;
    else if (quiet && t.m) try { await call('editMessageText', { chat_id: c, message_id: t.m, text: post(t), parse_mode: 'HTML' }); same = true; } catch (e) { if (/not modified/i.test(why(e))) same = true; else if (e.code !== 400) throw e; }
    if (t.L.length && !same) id = (await call('sendMessage', { chat_id: c, text: post(t), parse_mode: 'HTML', link_preview_options: { is_disabled: true } })).message_id;
  } catch (e) { console.error('допис', why(e)); return why(e); }
  await change(c, s => { const x = s.T.find(q => q.i === i); if (!x) return; if (t.v < x.p) { if (id && id !== x.m) x.d.push(id); return; } if (x.m && x.m !== id) x.d.push(x.m); x.m = id; x.p = t.v; });
  await wipe(c, i); return '';
}
async function wipe(c, i) {
  const t = (await read(c)).T.find(x => x.i === i), done = []; for (const m of t ? t.d : []) try { await call('deleteMessage', { chat_id: c, message_id: m }); done.push(m); } catch (e) { if (e.code === 400) done.push(m); console.error('старий допис', why(e)); }
  if (done.length) await change(c, s => { const x = s.T.find(q => q.i === i); if (x) x.d = x.d.filter(m => !done.includes(m)); });
}

// ---------- Дії з загрозою ----------
const edit = (c, i, f) => change(c, s => { const t = s.T.find(x => x.i === i && x.L.length); if (!t || f(t) === false) return null; t.v++; return t; });
const start = (c, uid, ty, s) => change(c, S => {
  const at = Date.now(), twin = S.T.find(t => !t.e && t.ty === ty && t.by === uid && t.L.length === 1 && t.L[0][1] === s && at - t.L[0][0] < TWICE); if (twin) return { i: twin.i, twin: true };   // натиснули двічі
  S.T.push({ i: S.n, ty, by: uid, L: [[at, s]], e: null, m: 0, d: [], v: 1, p: 0 }); return { i: S.n++ };
});
const step = (c, i, s) => edit(c, i, t => { const l = t.L[t.L.length - 1]; if (t.e || l[1] === s && Date.now() - l[0] < TWICE) return false; t.L.push([Date.now(), s]); });

// ---------- Екрани ----------
const btn = (text, callback_data) => ({ text, callback_data }), rows = (a, n) => a.reduce((r, x, i) => (i % n ? r[r.length - 1].push(x) : r.push([x]), r), []), back = [btn('↩️ Меню', 'm')];
const typeBtns = a => a.map(x => btn(x[2] + ' ' + x[1], 't:' + x[0]));
async function menu(c, ch, note) {
  let s = await read(c); for (const t of s.T.filter(t => t.p < t.v || t.d.length)) { if (t.p < t.v) await publish(c, t.i); else await wipe(c, t.i); s = null; } s ||= await read(c);   // доробити те, що не вийшло раніше
  const A = s.T.filter(t => !t.e && t.L.length), age = t => Math.floor((Date.now() - t.L[t.L.length - 1][0]) / MIN);
  return { text: [note, A.length ? `Активних загроз: ${A.length}. Торкніться загрози, щоб продовжити її, або почніть нову.` : 'Активних загроз немає. Що летить?', A.some(t => age(t) >= 20) ? '⏳ Є загрози, про які давно нічого не писали. Якщо їх уже немає, завершіть.' : '', ch ? '' : 'Це проба: дописи бачите лише ви.'].filter(Boolean).join('\n\n'),
    k: [...A.map(t => [btn(`${age(t) >= 20 ? '⏳' : '✏️'} ${name(t)}`, 'o:' + t.i)]), ...rows(typeBtns(TYPES.slice(0, 4)), 2), [btn('Інші загрози', 'T')], [A.length ? btn('🟢 Відбій усіх', 'c') : btn('🟢 Небо чисте', 'z')], [btn(ch ? '⚙️ Канал: ' + ch.title : '📢 Під\'єднати канал', 'K')]] };
}
function placeRows(pre, more, extra = []) {
  const a = PLACES.map((p, i) => btn(p[0], `${pre}:${i}`)); return [...(more ? rows(a.slice(MAIN.length), 2) : [...rows(a.slice(0, 4), 2), ...rows(a.slice(4, MAIN.length), 3)]), [btn(more ? '◀️ Головні місця' : 'Інші села ▶️', `${pre}:${more ? 'a' : 'b'}`)], ...extra, back];
}
const pick = (ty, more) => ({ text: `${typeOf(ty)[3]}: де? Допис вийде одразу, щойно натиснете місце. Можна й написати своє.`, k: placeRows('n:' + ty, more) });
async function card(c, i, { note, bad, more } = {}) {
  const t = (await read(c)).T.find(x => x.i === i && x.L.length); if (!t) return null;
  const head = [note, bad || t.p < t.v ? '⚠️ Цього допису в каналі ще немає: ' + (/rights|kicked|not found|not a member|forbidden/i.test(bad || '') ? 'бот не може туди писати. Перевірте, чи він адмін із правом публікувати.' : 'Telegram не прийняв його.') : '', post(t).replace(/<\/?b>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')].filter(Boolean).join('\n\n'), again = bad || t.p < t.v ? [[btn('🔁 Надіслати ще раз', 'r:' + i)]] : [];
  if (t.e) return { text: head, k: [...again, [btn('↩️ Ще летить (скасувати кінець)', 'u:' + i)], back] };
  return { text: head + '\n\nКуди далі? Натисніть місце або напишіть своє.', k: [...again, ...placeRows('p:' + i, more, [[btn('🟢 Кінець', 'e:' + i), btn('✖️ Прибрати останнє', 'u:' + i)]])] };
}
const ask = (text, yes, data, no = 'm') => ({ text, k: [[btn(yes, data)], [btn('↩️ Ні', no)]] });

// ---------- Канал і хто має право ----------
const channel = () => kv.get('kanal');
const canPost = m => m.status === 'creator' || m.status === 'administrator' && m.can_post_messages !== false;
async function isAdmin(ch, uid) {   // питаємо в самого Telegram; «так» пам'ятаємо 5 хвилин
  const k = `adm:${ch.id}:${uid}`; if (await cache.get(k).catch(() => null)) return true;
  try { const ok = canPost(await call('getChatMember', { chat_id: ch.id, user_id: uid })); if (ok) await cache.set(k, 1, { ttl: 300 }).catch(() => 0); return ok; } catch (e) { if (/user not found|participant/i.test(why(e))) return false; throw e; }
}
const RIGHTS = { is_anonymous: false, can_manage_chat: true, can_delete_messages: true, can_manage_video_chats: false, can_restrict_members: false, can_promote_members: false, can_change_info: false, can_invite_users: false, can_post_stories: false, can_edit_stories: false, can_delete_stories: false, can_post_messages: true, can_edit_messages: true };
const askChannel = uid => api.sendMessage({ chat_id: uid, text: 'Натисніть «Вибрати канал» унизу й виберіть свій канал. Telegram запропонує додати бота адміном, погодьтесь. Дописів там ще не буде: спершу перепитаю.',
  reply_markup: { resize_keyboard: true, one_time_keyboard: true, keyboard: [[{ text: '📢 Вибрати канал', request_chat: { request_id: 1, chat_is_channel: true, user_administrator_rights: RIGHTS, bot_administrator_rights: RIGHTS } }]] } });
async function offer(uid, id) {   // канал вибрано: і людина, і бот мають бути там адмінами
  const bad = t => say(uid, { text: t, k: [back] }); let c, me, he; try { c = await call('getChat', { chat_id: id }); me = await call('getChatMember', { chat_id: c.id, user_id: (await api.getMe()).id }); he = await call('getChatMember', { chat_id: c.id, user_id: uid }); } catch (e) { return bad('Не бачу цього каналу. Додайте бота туди адміном і спробуйте ще раз.'); }
  if (c.type !== 'channel') return bad('Це не канал.'); if (!canPost(me) || !me.can_delete_messages) return bad(`У «${c.title}» боту потрібні два права адміна: публікувати й видаляти дописи.`); if (!canPost(he)) return bad(`Під'єднати «${c.title}» може лише його адмін.`);
  await kv.set('ses:' + uid, { ch: { id: c.id, title: c.title, by: uid } }, { ttl: 86400 });
  await api.sendMessage({ chat_id: uid, text: 'Канал: ' + c.title, reply_markup: { remove_keyboard: true } }); return say(uid, ask(`Під'єднати «${c.title}»? Відтоді дописи бачитимуть усі його підписники.`, '✅ Під\'єднати', 'KY'));
}

// ---------- Кнопки ----------
async function act(uid, ch, c, d) {
  const [a, x, y] = d.split(':'), i = +x, ses = v => kv.set('ses:' + uid, v, { ttl: 86400 }), S = await kv.get('ses:' + uid) || {}, gone = () => menu(c, ch, 'Цієї загрози вже немає.');
  const put = async (r, quiet) => { if (!r.out) return await card(c, i, { note: 'Нічого не змінилось.' }) || gone(); const n = r.out.i; await ses({ i: n }); const bad = r.out.twin ? '' : await publish(c, n, quiet); return await card(c, n, { bad }) || menu(c, ch, 'Допис прибрано з каналу.'); };
  if (a === 'T') return { text: 'Інші загрози', k: [...rows(typeBtns(TYPES.slice(4)), 1), back] };
  if (a === 't' && typeOf(x)) { await ses({ ty: x }); return pick(x); }
  if (a === 'n' && typeOf(x)) return y === 'a' || y === 'b' ? pick(x, y === 'b') : PLACES[y] ? put(await start(c, uid, x, PLACES[y][1])) : menu(c, ch);
  if (a === 'y' && S.w) return S.ty ? put(await start(c, uid, S.ty, S.w)) : act2(S.i, S.w);
  if (a === 'c') return ask('Завершити всі активні загрози з позначкою «Відбій загрози»?', '🟢 Так, відбій усіх', 'C');
  if (a === 'C') { const r = await change(c, s => s.T.filter(t => !t.e && t.L.length).map(t => { t.e = [Date.now(), ENDS[0]]; t.v++; return t.i; })); let bad = ''; for (const n of r.out) bad = await publish(c, n) || bad; return menu(c, ch, bad ? '⚠️ Не всі дописи вийшли, відкрийте меню ще раз.' : r.out.length ? 'Відбій для всіх загроз.' : ''); }
  if (a === 'z') return ask('Написати «🟢 Небо чисте»?', '🟢 Так', 'Z');
  if (a === 'Z') { if ((await read(c)).T.some(t => !t.e && t.L.length)) return menu(c, ch, 'Є активні загрози, тож «Небо чисте» не надсилаю.'); try { await call('sendMessage', { chat_id: c, text: '🟢 Небо чисте' }); return menu(c, ch, 'Надіслано: «Небо чисте».'); } catch (e) { return menu(c, ch, '⚠️ Не надіслалось: ' + why(e)); } }
  if (a === 'K') { if (ch) return ask(`Дописи йдуть у «${ch.title}». Від'єднати його? Бот повернеться до проби, старі дописи в каналі лишаться.`, "Від'єднати", 'KN'); await askChannel(uid); return null; }
  if (a === 'KN' && ch) { await kv.delete('kanal'); return menu(String(uid), null, "Канал від'єднано."); }
  if (a === 'KY' && S.ch) { if (ch && ch.id !== S.ch.id) return menu(c, ch, 'Інший канал уже під\'єднано.'); if (!await isAdmin(S.ch, uid)) return menu(c, ch); if (!ch && !await kv.add('kanal', S.ch)) return menu(String(uid), null, 'Інший канал уже під\'єднано.'); return menu(S.ch.id, S.ch, `Готово. Дописи йдуть у «${S.ch.title}».`); }
  if (!i) return menu(c, ch);
  if (a === 'o') { await ses({ i }); return await card(c, i) || gone(); }
  if (a === 'r') { const bad = await publish(c, i); return await card(c, i, { bad }) || gone(); }
  if (a === 'u') return put(await edit(c, i, t => { if (t.e) t.e = null; else t.L.pop(); }), true);
  const t = (await read(c)).T.find(q => q.i === i && q.L.length); if (!t) return gone(); if (t.e) return card(c, i, { note: 'Цю загрозу вже завершено.' });
  if (a === 'p') { await ses({ i }); return y === 'a' || y === 'b' ? card(c, i, { more: y === 'b' }) : PLACES[y] ? act2(i, PLACES[y][1]) : card(c, i); }
  if (a === 'e') return { text: name(t) + '\n\nЧим закінчилось?', k: [...rows((['arty', 'pot'].includes(t.ty) ? ENDS.slice(0, 1) : ENDS).map((s, n) => btn(s, `x:${i}:${n}`)), 2), [btn('↩️ Назад', 'o:' + i)]] };
  if (a === 'x' && ENDS[y]) return put(await edit(c, i, q => { if (q.e) return false; q.e = [Date.now(), ENDS[y]]; }));
  return menu(c, ch);
  async function act2(n, s) { const r = await step(c, n, s); if (r.out) return put(r); return await card(c, n) || gone(); }
}

// ---------- Вхід ----------
const say = async (chat, r, m) => { const p = { chat_id: chat, text: r.text.slice(0, 4000), reply_markup: { inline_keyboard: r.k } }; if (m) try { return await call('editMessageText', { ...p, message_id: m }); } catch (e) { if (/not modified/i.test(why(e))) return; } return call('sendMessage', p); };
const once = async u => { try { return !u || await cache.add('upd:' + u.update_id, 1, { ttl: 900 }); } catch { return true; } };   // той самий запит удруге не виконуємо
const NO = 'Цей бот для адмінів каналу. Якщо ви адмін, попросіть власника дати вам право публікувати дописи.', DOWN = 'Telegram не відповів або бота прибрали з адмінів каналу. Перевірте й спробуйте ще раз.';
async function gate(uid) { const ch = await channel(); let no = ''; try { if (ch && !await isAdmin(ch, uid)) no = NO; } catch (e) { console.error('адмін', why(e)); no = DOWN; } return { ch, c: ch ? ch.id : String(uid), no }; }

async function onButton(q, ctx) {
  const m = q.message; if (!m || !m.chat || m.chat.type !== 'private' || !await once(ctx && ctx.update)) return;
  const uid = q.from.id, ack = p => api.answerCallbackQuery({ callback_query_id: q.id, ...p }).catch(() => 0);
  const { ch, c, no } = await gate(uid); if (no && !(no === DOWN && ch.by === uid && q.data === 'KN')) return ack({ text: no, show_alert: true }); await ack({});
  let r; try { r = await act(uid, ch, c, String(q.data || 'm')); } catch (e) { console.error('кнопка', e); r = { text: '⚠️ Не вийшло. Відкрийте меню й перевірте, чи є допис.', k: [back] }; }
  if (r) await say(m.chat.id, r, m.message_id);
}
async function onMessage(m, ctx) {
  if (!m.chat || m.chat.type !== 'private' || !m.from || m.from.is_bot || !await once(ctx && ctx.update)) return;
  const uid = m.from.id, { ch, c, no } = await gate(uid); if (no) return say(uid, { text: no, k: no === DOWN && ch.by === uid ? [[btn("Від'єднати «" + ch.title + '»', 'KN')]] : [] });
  if (m.chat_shared && !ch) return offer(uid, m.chat_shared.chat_id);
  const text = String(m.text || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text || text[0] === '/') { await kv.delete('ses:' + uid); return say(uid, await menu(c, ch)); }
  if (!ch && /^@[A-Za-z]\w{3,}$/.test(text)) return offer(uid, text);
  if (text.length > 60 || /https?:|t\.me|www\.|@\w/i.test(text)) return say(uid, { text: 'Напишіть місце одним коротким рядком, до 60 знаків, без посилань.', k: [back] });
  const S = await kv.get('ses:' + uid) || {}, t = S.i && (await read(c)).T.find(x => x.i === S.i && !x.e && x.L.length); if (!S.ty && !t) return say(uid, await menu(c, ch, 'Спершу виберіть загрозу, а тоді пишіть місце.'));
  await kv.set('ses:' + uid, { ...(S.ty ? { ty: S.ty } : { i: S.i }), w: text }, { ttl: 86400 });
  return say(uid, ask(`Написати в допис?\n\n${S.ty ? typeOf(S.ty)[3] : name(t)}\n🔺 ${hm(Date.now())} ${text}`, '✅ Написати', 'y', S.ty ? 't:' + S.ty : 'o:' + S.i));
}

// ---------- Cloudflare: вхід ----------
// Telegram надсилає сюди кожне натискання. Чужі запити відкидаємо: без ключа, відомого лише Telegram і нам, нічого не робимо.
hm(0);   // часовий пояс готуємо під час запуску, щоб перше натискання не вийшло за 10 мс процесора
const hookKey = async () => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hook:' + E.BOT_TOKEN)))].map(b => b.toString(16).padStart(2, '0')).join('');
const table = async () => { if (READY) return; await E.DB.prepare('CREATE TABLE IF NOT EXISTS m(k TEXT PRIMARY KEY, v TEXT NOT NULL, x INTEGER) WITHOUT ROWID').run(); READY = true; };
const page = (t, status = 200) => new Response(t, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
async function hook(url) {   // відкрили адресу бота в браузері: з'єднати його з Telegram, якщо ще не з'єднано
  const u = url.origin + '/tg', w = await api.getWebhookInfo(); if (w.url === u) return page('Бот працює.' + (w.pending_update_count ? ' У черзі: ' + w.pending_update_count + '.' : ''));
  const p = { url: u, secret_token: await hookKey(), allowed_updates: ['message', 'callback_query'], max_connections: 10, drop_pending_updates: true };
  try { await api.setWebhook(p); } catch (e) {   // щойно створену адресу Telegram може ще не знаходити: тоді підказуємо йому IP самі
    if (!/resolve host/i.test(why(e))) throw e;
    const r = await (await fetch('https://cloudflare-dns.com/dns-query?type=A&name=' + url.hostname, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(8000) })).json(), a = (r.Answer || []).find(x => x.type === 1); if (!a) throw e;
    await api.setWebhook({ ...p, ip_address: a.data });
  }
  return page('Бота з\'єднано з Telegram. Напишіть йому /start.');
}
async function handle(up) {
  try {
    await table(); const ctx = { update: up }; if (up.callback_query) await onButton(up.callback_query, ctx); else if (up.message) await onMessage(up.message, ctx);
    if (up.update_id % 50 === 0) await q('DELETE FROM m WHERE x<=?', Date.now()).run();   // прибрати прострочене
  } catch (e) { console.error('запит', why(e)); }
}
export default {
  async fetch(req, env, ctx) {
    E = env; const url = new URL(req.url);
    if (!env.DB) return page('Не під\'єднано базу: потрібна прив\'язка D1 з назвою DB.', 500); if (!env.BOT_TOKEN) return page('Не вписано токен: потрібен секрет BOT_TOKEN.', 500);
    if (req.method === 'POST' && url.pathname === '/tg') {
      if (req.headers.get('x-telegram-bot-api-secret-token') !== await hookKey()) return page('Ні.', 403);
      let up; try { up = await req.json(); } catch { return page('Ні.', 400); } const p = handle(up); ctx.waitUntil(p); await p; return page('ok');
    }
    if (req.method !== 'GET' || url.pathname !== '/') return page('Ні.', 404);
    try { await table(); return await hook(url); } catch (e) { return page('Не вийшло з\'єднати: ' + (e.code === 401 || e.code === 404 ? 'Telegram не прийняв токен, перевірте його.' : why(e)), 500); }
  }
};
