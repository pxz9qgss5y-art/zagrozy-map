'use strict';
// Телеграм-бот каналу Нововоронцовки: пише дописи так, як «Шо? Куди?».
//  • Кожна ціль — один допис. Нове місце: новий допис зверху з усіма попередніми рядками, а старий бот стирає. Кінець — зелений допис із підсумком, він лишається.
//  • Дописи ведуть люди: адміни каналу кнопками в особистій розмові з ботом (хто адмін, бот питає в самого Telegram). «Сам за картою» — окремий вмикач, від початку вимкнений.
//  • Токен і канал — лише в Render → Environment: TG_BOT_TOKEN, TG_BOT_CHANNEL (@назва або -100…). Немає токена — бота немає. Немає каналу — пробний режим:
//    усі дописи йдуть самій людині в розмову з ботом, більше їх ніхто не бачить.
//  • Дописи із закритого чату бот не переказує, поки в bot.json "zakryte": false.
// Усе, що залежить від сервера (час, мережа, збереження), приходить через create(): так бота перевіряє test/bot.test.js без Telegram.
const MIN = 60000, LINES = 40, FRESH = 10 * MIN;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const big = ty => ['drone', 'missile', 'kab'].includes(ty) ? 'big' : ['arty', 'pot'].includes(ty) ? 'arty' : ty === 'recon' ? 'recon' : 'fpv';
const ENDK = { clear: 'Відбій загрози', lost: 'Сигнал зник', fell: 'Впав', water: 'Впав в акваторії', open: 'Впав на відкритій території', down: 'Сигнал зник', out: 'Вилетів за межі району' };
// свої слова замість кнопки: один короткий рядок без посилань
const own = s => { const t = String(s || '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim(); return !t || t.length > 60 || /https?:|t\.me|www\.|@\w/i.test(t) ? '' : t; };

function create({ cfg, api, channel = '', map = false, now = Date.now, hm, load = async () => null, save = () => { }, log = () => { }, label = x => x, local = () => false, sleep = ms => new Promise(r => setTimeout(r, ms)) }) {
  const TY = new Map(cfg.types.map(x => [x[0], x])), PL = [...cfg.places, ...cfg.more], HOME = cfg.places.length, ZONE = new Set(PL.map(p => bare(p[1])));
  let S = { v: 1, u: 0, n: 1, auto: !!cfg.auto, T: [], A: {} }, ready = false, stopped = false, me = null, lastErr = '';
  const ses = new Map(), adm = new Map(), gone = new Map(), busy = new Map();   // що людина зараз робить; хто адмін; коли ціль зникла з карти; черги дописів
  const by = i => S.T.find(t => t.i === +i && t.L.length), live = c => S.T.filter(t => !t.e && t.L.length && t.c === c), dest = uid => channel || String(uid);
  function bare(s) { return String(s).replace(/^(?:с|сел|смт|м)\.\s*/, '').split(/ — /)[0].trim(); }

  // ---------- Вигляд допису ----------
  function text(t) {
    const ty = TY.get(t.ty), L = t.L.slice(-LINES).reverse().map(([at, s], i) => { const x = `${hm(at)} ${esc(s)}`; return i || t.e ? '◻️ ' + x : `🔺 <b>${x}</b>`; });
    return [`${t.e ? '🟢' : ty[2]} ${esc(ty[3])}`, ...(t.e ? [`<b>◻️ ${hm(t.e[0])} ${esc(t.e[1])}</b>`] : []), ...L].join('\n');
  }
  const name = t => `${TY.get(t.ty)[1]} ${hm(t.L[0][0])}, ${t.L[t.L.length - 1][1]}`;

  // ---------- Допис у каналі ----------
  // Черга окремо для кожної цілі: поки один допис надсилається, наступні зміни чекають і йдуть одним дописом із найновішим станом.
  // Спершу новий, потім стираємо старий: люди ні на мить не лишаються без попередження. Збій мережі — повторюємо, доки не вийде.
  function push(t, edit) { t.w = edit && t.m ? t.w || 'edit' : 'new'; keep(); if (busy.has(t.i)) return busy.get(t.i); const p = work(t).finally(() => busy.delete(t.i)); busy.set(t.i, p); return p; }
  async function work(t) {
    for (let bad = 0; t.w && !stopped;) {
      const how = t.w, body = t.L.length ? text(t) : ''; t.w = '';
      try {
        if (!body) { if (t.m) (t.d ||= []).push(t.m); t.m = 0; }
        else if (how === 'edit') try { await api('editMessageText', { chat_id: t.c, message_id: t.m, text: body, parse_mode: 'HTML' }); } catch (e) { if (/not modified/i.test(e.message)) { } else if (e.code === 400) { t.w = 'new'; continue; } else throw e; }
        else { const r = await api('sendMessage', { chat_id: t.c, text: body, parse_mode: 'HTML', link_preview_options: { is_disabled: true } }); if (t.m) (t.d ||= []).push(t.m); t.m = r.message_id; }
        bad = 0; t.err = ''; keep(); await wipe(t);
      } catch (e) {
        t.w ||= how; t.err = lastErr = e.message; log('бот, допис:', e.message);
        if (e.code && e.code !== 429 && e.code < 500) return;   // немає прав чи каналу: повтор не допоможе, людині скаже картка
        if (++bad > 30) return; await sleep(e.retry ? e.retry * 1000 + 500 : Math.min(30000, 1000 * 2 ** Math.min(bad, 5)));
      }
    }
  }
  async function wipe(t) {
    for (const m of [...t.d || []]) try { await api('deleteMessage', { chat_id: t.c, message_id: m }); t.d = t.d.filter(x => x !== m); }
      catch (e) { if (e.code === 400) t.d = t.d.filter(x => x !== m); log('бот, старий допис:', e.message); }   // 400 — його вже немає; інше спробуємо з наступною зміною чи в tick()
    if (t.d && !t.d.length) delete t.d; keep();
  }
  function keep() { const old = now() - 24 * 60 * MIN; S.T = S.T.filter(t => (t.L.length || t.d || t.m) && !(t.e && t.e[0] < old)); for (const k in S.A) if (S.A[k][1] < old) delete S.A[k]; if (ready) save(S); }

  // ---------- Дії ----------
  function open(ty, c, uid, s) {
    const at = now(), twin = live(c).find(t => t.ty === ty && t.by === uid && t.L.length === 1 && t.L[0][1] === s && at - t.L[0][0] < 20000); if (twin) return twin;   // натиснули двічі
    const t = { i: S.n++, ty, c, by: uid, L: [[at, s]], e: null, m: 0 }; S.T.push(t); push(t); return t;
  }
  function hand(t, uid) { if (t.k) delete t.k; t.by = uid; t.q = now(); t.r = 0; }   // людина взялась за ціль, яку вів бот: далі веде людина
  function step(t, uid, s) { const l = t.L[t.L.length - 1]; hand(t, uid); if (l && l[1] === s && now() - l[0] < 20000) return; t.L.push([now(), s]); push(t); }
  function finish(t, uid, s) { hand(t, uid); t.e = [now(), s]; push(t); }
  function undo(t, uid) { hand(t, uid); if (t.e) t.e = null; else t.L.pop(); push(t, true); }

  // ---------- Кнопки ----------
  const btn = (text, data) => ({ text, callback_data: data }), rows = (a, n) => a.reduce((r, x, i) => (i % n ? r[r.length - 1].push(x) : r.push([x]), r), []);
  function menu(c, note) {
    const L = live(c), T = cfg.types.map(x => btn(`${x[2]} ${x[1]}`, 't:' + x[0]));
    const k = [...L.map(t => [btn('✏️ ' + name(t), 'o:' + t.i)]), ...rows(T.slice(0, 4), 2), [btn('Інші загрози', 'T')], L.length ? [btn('🟢 Відбій усіх', 'c')] : [btn('🟢 Небо чисте', 'z')]];
    if (channel && map) k.push([btn(S.auto ? '🤖 Сам за картою: увімкнено' : '🤖 Сам за картою: вимкнено', 'a')]);
    return { text: [note, L.length ? `Зараз активних загроз: ${L.length}. Торкніться загрози, щоб продовжити її, або почніть нову.` : 'Активних загроз немає. Що летить?', channel ? '' : 'Це проба: дописи бачите лише ви.'].filter(Boolean).join('\n\n'), k };
  }
  function places(pre, pg, back, extra = []) {
    const L = PL.map((p, i) => btn(p[0], `${pre}:${i}`)), a = pg ? L.slice(HOME) : L.slice(0, HOME);
    return [...rows(a.slice(0, pg ? a.length : 4), 2), ...(pg ? [] : rows(a.slice(4), 3)), [btn(pg ? '◀️ Головні місця' : 'Інші села ▶️', `${pre}:${pg ? 'a' : 'b'}`)], ...extra, [btn('↩️ Меню', back)]];
  }
  function card(t, note, pg = 0) {
    const plain = text(t).replace(/<\/?b>/g, ''), err = t.err ? '⚠️ Допис ще не в каналі: ' + (/rights|not enough|kicked|not found|not a member|forbidden/i.test(t.err) ? 'бот не може писати в канал. Перевірте, чи він там адмін із правом публікувати.' : 'Telegram не відповідає, пробую ще.') : '';
    const head = [note, err, plain.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')].filter(Boolean).join('\n\n');
    if (t.e) return { text: head, k: [[btn('↩️ Ще летить (скасувати кінець)', 'u:' + t.i)], [btn('↩️ Меню', 'm')]] };
    return { text: head + '\n\nКуди далі? Натисніть місце або напишіть своє.', k: places('p:' + t.i, pg, 'm', [[btn('🟢 Кінець', 'e:' + t.i), btn('✖️ Прибрати останнє', 'u:' + t.i)]]) };
  }
  const pick = (ty, pg = 0) => ({ text: `${TY.get(ty)[3]}: де? Допис вийде одразу, щойно натиснете місце. Можна й написати своє.`, k: places('n:' + ty, pg, 'm') });

  async function admin(uid) {   // пускаємо лише тих, хто сам може писати в канал
    if (!channel) return true; const a = adm.get(uid), t = now(); if (a && t - a[1] < (a[0] ? 5 * MIN : 20000)) return a[0];
    try { const r = await api('getChatMember', { chat_id: channel, user_id: uid }), ok = r.status === 'creator' || r.status === 'administrator' && r.can_post_messages !== false; adm.set(uid, [ok, t]); return ok; }
    catch (e) { lastErr = e.message; log('бот, перевірка адміна:', e.message); if (a && a[0] && t - a[1] < 60 * MIN) return true; if (e.code === 400 || e.code === 403) { if (/user not found|participant/i.test(e.message)) return false; e.bot = true; } throw e; }
  }
  // що показати після кнопки: { text, k } — нова картка, { alert } — віконце
  function act(uid, d) {
    const c = dest(uid), [a, x, y] = String(d || '').split(':'), S0 = ses.get(uid) || {}; let t;
    if (a === 'm') { ses.delete(uid); return menu(c); }
    if (a === 'T') return { text: 'Інші загрози', k: [...rows(cfg.types.slice(4).map(q => btn(`${q[2]} ${q[1]}`, 't:' + q[0])), 1), [btn('↩️ Меню', 'm')]] };
    if (a === 't' && TY.has(x)) { ses.set(uid, { ty: x }); return pick(x); }
    if (a === 'n' && TY.has(x)) { if (y === 'a' || y === 'b') return pick(x, y === 'b' ? 1 : 0); if (!PL[y]) return menu(c); t = open(x, c, uid, PL[y][1]); ses.set(uid, { i: t.i }); return { t }; }
    if (a === 'y') { const w = S0.w; if (!w) return menu(c); if (S0.ty) t = open(S0.ty, c, uid, w); else { t = by(S0.i); if (!t || t.e) return menu(c, 'Цю загрозу вже завершено.'); step(t, uid, w); } ses.set(uid, { i: t.i }); return { t }; }
    if (a === 'a' && channel) return { text: S.auto ? 'Вимкнути? Далі дописи йтимуть лише з кнопок.' : `Увімкнути? Бот сам писатиме в канал про цілі, які карта бачить біля Нововоронцовки, Осокорівки, Золотої Балки й Мар'янського. Дописів із закритого чату він не ${cfg.zakryte ? 'переказує дослівно, лише місця' : 'бере'}.`, k: [[btn(S.auto ? 'Вимкнути' : 'Увімкнути', S.auto ? 'a0' : 'a1')], [btn('↩️ Меню', 'm')]] };
    if ((a === 'a0' || a === 'a1') && channel) { S.auto = a === 'a1'; keep(); return menu(c, S.auto ? 'Тепер бот пише й сам, за картою.' : 'Тепер дописи лише з кнопок.'); }
    if (a === 'c') { const n = live(c).length; return n ? { text: `Завершити всі активні загрози (${n}) з позначкою «Відбій загрози»?`, k: [[btn('🟢 Так, відбій усіх', 'C')], [btn('↩️ Ні', 'm')]] } : menu(c); }
    if (a === 'C') { const L = live(c); for (const q of L) finish(q, uid, 'Відбій загрози'); return menu(c, L.length ? 'Відбій для всіх загроз.' : ''); }
    if (a === 'z') return { text: 'Написати в канал «🟢 Небо чисте»?', k: [[btn('🟢 Так', 'Z')], [btn('↩️ Ні', 'm')]] };
    if (a === 'Z') return live(c).length ? menu(c, 'Є активні загрози, тож «Небо чисте» не надсилаю.') : { clear: c };
    t = by(x); if (!t || t.c !== c) return menu(c, 'Цієї загрози вже немає.');
    if (a === 'o') { ses.set(uid, { i: t.i }); return card(t); }
    if (a === 'u') { if (!t.e && t.L.length < 2) { undo(t, uid); ses.delete(uid); return menu(c, 'Допис прибрано з каналу.'); } undo(t, uid); ses.set(uid, { i: t.i }); return { t }; }
    if (t.e) return card(t, 'Цю загрозу вже завершено.');
    ses.set(uid, { i: t.i });
    if (a === 'k') { t.q = now(); t.r = 0; keep(); return card(t, 'Добре, загроза лишається активною.'); }
    if (a === 'p') { if (y === 'a' || y === 'b') return card(t, '', y === 'b' ? 1 : 0); if (!PL[y]) return card(t); step(t, uid, PL[y][1]); return { t }; }
    if (a === 'e') return { text: name(t) + '\n\nЧим закінчилось?', k: [...rows((big(t.ty) === 'arty' ? cfg.ends.slice(0, 1) : cfg.ends).map(s => btn(s, `x:${t.i}:${cfg.ends.indexOf(s)}`)), 2), [btn('↩️ Назад', 'o:' + t.i)]] };
    if (a === 'x' && cfg.ends[y]) { finish(t, uid, cfg.ends[y]); return { t }; }
    return menu(c);
  }
  // картку показуємо, щойно допис надіслано (або за 3 с, якщо Telegram мовчить): людина бачить, чи він справді в каналі
  async function shown(r) { if (!r.t) return r; await Promise.race([busy.get(r.t.i), sleep(3000)]); return card(r.t); }
  const say = (chat, r, m) => { const p = { chat_id: chat, text: r.text.slice(0, 4000), reply_markup: { inline_keyboard: r.k || [] } }; return m ? api('editMessageText', { ...p, message_id: m }).catch(e => { if (/not modified/i.test(e.message)) return; return api('sendMessage', p); }) : api('sendMessage', p); };
  const SETUP = 'Я ще не адмін каналу або його назву записано з помилкою. Додайте мене адміном із правом публікувати дописи.';
  const NO = 'Цей бот для адмінів каналу. Якщо ви адмін, попросіть власника каналу дати вам право публікувати дописи.', WAIT = 'Бот перезапускається. Натисніть ще раз за хвилину.';

  async function update(u) {
    const q = u.callback_query, m = u.message, z = u.my_chat_member;
    if (z) { if (z.chat && z.chat.type !== 'private' && z.new_chat_member && ['administrator', 'member'].includes(z.new_chat_member.status) && !channel) await say(z.from.id, { text: `Мене додано в «${z.chat.title || 'канал'}». Номер каналу для налаштування TG_BOT_CHANNEL:\n${z.chat.username ? '@' + z.chat.username : z.chat.id}` }); return; }
    const from = (q || m || {}).from; if (!from || from.is_bot || q && !(q.message && q.message.chat && q.message.chat.type === 'private') || m && m.chat.type !== 'private') return;
    const uid = from.id, chat = q ? q.message.chat.id : m.chat.id, ack = (text, alert) => q ? api('answerCallbackQuery', { callback_query_id: q.id, ...(text ? { text, show_alert: !!alert } : {}) }).catch(() => { }) : text ? say(chat, { text }) : null;
    if (!ready) return ack(WAIT, true);
    let ok; try { ok = await admin(uid); } catch (e) { return ack(e.bot ? SETUP : 'Telegram не відповів, спробуйте ще раз.', true); } if (!ok) return ack(NO, true);
    if (q) {
      let r = act(uid, q.data); ack();
      if (r.clear) { try { await api('sendMessage', { chat_id: r.clear, text: '🟢 Небо чисте' }); r = menu(r.clear, 'Надіслано: «Небо чисте».'); } catch (e) { lastErr = e.message; r = menu(r.clear, '⚠️ Не надіслалось: Telegram відмовив або не відповів.'); } }
      return say(chat, await shown(r), q.message.message_id);
    }
    if (!m.text || /^\//.test(m.text)) { ses.delete(uid); return say(chat, menu(dest(uid))); }
    const s = ses.get(uid), w = own(m.text), t = s && s.i ? by(s.i) : null;
    if (!w) return say(chat, { text: 'Напишіть місце одним коротким рядком, до 60 знаків, без посилань.' });
    if (!s || !s.ty && (!t || t.e)) return say(chat, menu(dest(uid), 'Спершу виберіть загрозу, а тоді пишіть місце.'));
    s.w = w; return say(chat, { text: `Написати в канал?\n\n${s.ty ? TY.get(s.ty)[3] : name(t)}\n🔺 ${hm(now())} ${w}`, k: [[btn('✅ Написати', 'y')], [btn('↩️ Ні', s.ty ? 't:' + s.ty : 'o:' + s.i)]] });
  }

  // ---------- Сам за картою ----------
  // E — цілі карти. Беремо ті, що зараз у зоні; коли ціль її покинула — завершуємо, щоб канал не писав про чужі села. Ціль, яку вже ведуть люди, не дублюємо.
  const near = p => { const [a, b, r] = cfg.center, x = (p.lon - b) * 111.3 * Math.cos(a * Math.PI / 180), y = (p.lat - a) * 111.2; return x * x + y * y <= r * r; };
  const inZone = p => near(p) && String(p.label).split(/ — /)[0].split(', ').some(x => ZONE.has(bare(x)));
  const lineOf = p => { const s = String(p.label).split(/ — /)[0], i = PL.find(q => q[1] === s.split(', ').reverse().join(', ')); return i ? i[1] : label(s); };
  function feed(E) {
    if (!ready || !S.auto || !channel || !Array.isArray(E)) return; const at = now(), seen = new Set();
    for (const e of E) {
      const ty = e.pot ? 'pot' : TY.has(e.type) ? e.type : ['uav', 'orlan', 'zala', 'supercam'].includes(e.type) ? 'recon' : ['lancet', 'mavic'].includes(e.type) ? 'fpv' : ''; if (!ty || e.nopos || e.video || !e.pts) continue;
      if (!cfg.zakryte && local(e)) continue; const P = cfg.zakryte ? e.pts : e.pts.filter(p => !local(p)); if (!P.length) continue;
      const K = [String(e.k || e.id), [e.type, Math.floor(P[0].t / MIN), P[0].label].join('|')], l = P[P.length - 1], inz = inZone(l), end = e.status === 'ended';
      const a = K.map(k => S.A[k]).find(Boolean); for (const k of K) seen.add(k);
      let t = a && by(a[0]); if (a) for (const k of K) S.A[k] = [a[0], at];
      if (a && (!t || !t.k)) continue;   // цю ціль веде людина, або людина прибрала її допис
      if (!t || t.e && inz && !end && t.out) {
        if (end || !inz || at - l.t > FRESH) continue; const man = live(channel).find(q => !q.k && big(q.ty) === big(ty) && at - q.L[q.L.length - 1][0] < 15 * MIN);
        if (man) { for (const k of K) S.A[k] = [man.i, at]; keep(); continue; }
        t = { i: S.n++, ty, c: channel, by: 0, k: K[0], L: P.slice(-12).map(p => [p.t, lineOf(p)]), e: null, m: 0 }; S.T.push(t); for (const k of K) S.A[k] = [t.i, at]; push(t); continue;
      }
      if (t.e) continue;
      const L = P.slice(-12).map(p => [p.t, lineOf(p)]), sig = x => x.map(q => Math.floor(q[0] / MIN) + q[1]).join('|'), diff = sig(L) !== sig(t.L);
      if (end) { t.L = L; t.e = [Math.max(e.t, l.t), ENDK[e.endK] || ENDK.lost]; push(t); } else if (!inz) { t.L = L; t.e = [at, 'Вилетів за межі громади']; t.out = 1; push(t); } else if (diff) { t.L = L; push(t); }
    }
    for (const t of live(channel)) if (t.k) { if (seen.has(t.k) || Object.keys(S.A).some(k => S.A[k][0] === t.i && seen.has(k))) gone.delete(t.i); else if (!gone.has(t.i)) gone.set(t.i, at); else if (at - gone.get(t.i) > 5 * MIN) { gone.delete(t.i); t.e = [at, ENDK.lost]; push(t); } }
  }

  // ---------- Раз на хвилину: доробити недороблене й нагадати про забуту загрозу ----------
  async function tick() {
    if (!ready || stopped) return; const at = now();
    for (const t of S.T) { if (busy.has(t.i)) continue; if (t.w) push(t, t.w === 'edit'); else if (t.d) await wipe(t); }
    for (const t of S.T) if (!t.e && !t.k && t.by && t.L.length) {
      const every = cfg.nahaduvaty * MIN * (big(t.ty) === 'arty' ? 3 : 1), last = Math.max(t.L[t.L.length - 1][0], t.q || 0); if ((t.r || 0) >= 3 || at - last < every) continue;
      t.q = at; t.r = (t.r || 0) + 1; keep();
      try { await say(t.by, { text: `Загроза досі активна в каналі:\n${name(t)}\n\nВона ще є?`, k: [[btn('🟢 Кінець', 'e:' + t.i), btn('Ще є', 'k:' + t.i)]] }); } catch (e) { log('бот, нагадування:', e.message); }
    }
  }

  async function start() {   // спершу згадати незавершені загрози, інакше бот після перезапуску не знав би своїх дописів
    for (; !stopped;) { const o = await load().catch(() => undefined); if (o !== undefined) { if (o && o.v === 1) S = { ...S, ...o, T: (o.T || []).filter(t => TY.has(t.ty) && (!channel ? /^\d+$/.test(t.c) : t.c === channel)), A: o.A || {} }; ready = true; log('бот: готовий, активних загроз', S.T.filter(t => !t.e).length); return; } await sleep(15000); }
  }
  async function loop() {   // довге очікування: сервер питає Telegram сам, тож відкритих адрес у бота немає
    for (let off = 0, bad = 0; !stopped;) try {
      if (!me) { me = await api('getMe', {}); log('бот: @' + me.username); }
      const L = await api('getUpdates', { offset: off || undefined, timeout: 25, allowed_updates: ['message', 'callback_query', 'my_chat_member'] }); bad = 0; lastErr = '';
      for (const u of L) { off = u.update_id + 1; if (ready && u.update_id <= S.u && S.u - u.update_id < 1000) continue; if (ready) S.u = u.update_id; update(u).catch(e => { lastErr = e.message; log('бот:', e.message); }); }   // те саме натискання після перезапуску вдруге не виконуємо
    } catch (e) { lastErr = e.message; if (e.code === 401 || e.code === 404) { log('бот: Telegram не прийняв токен, перевірте TG_BOT_TOKEN'); return; } bad++; if (bad < 3 || bad % 50 === 0) log('бот, читання:', e.message); await sleep(e.retry ? e.retry * 1000 : e.code === 409 ? 4000 : Math.min(60000, 2000 * bad)); }
  }
  const stop = () => { stopped = true; };
  return { start, loop, stop, update, feed, tick, text, get S() { return S; }, idle: () => Promise.all([...busy.values()]), state: () => ({ ok: !!me && !lastErr, on: ready, ch: !!channel, auto: S.auto, act: S.T.filter(t => !t.e).length }) };
}
// Запит до Telegram. Токен є в адресі, тож у помилки й журнал адреса не потрапляє.
function http(token, fetch) {
  return async (method, p) => {
    let r, j; try { r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p), signal: AbortSignal.timeout(method === 'getUpdates' ? 40000 : 15000) }); j = await r.json(); }
    catch (e) { throw new Error(method + ': немає відповіді (' + String(e && e.name || 'помилка') + ')'); }
    if (!j || !j.ok) { const e = new Error(method + ': ' + String(j && j.description || 'HTTP ' + r.status).split(token).join('…')); e.code = j && j.error_code || r.status; e.retry = j && j.parameters && j.parameters.retry_after; throw e; }
    return j.result;
  };
}
// канал із налаштувань: @назва, назва, посилання t.me/назва або номер -100…
const chan = s => { s = String(s || '').trim(); const m = /^(?:https?:\/\/)?t\.me\/([A-Za-z]\w{3,})\/?$/.exec(s); if (m) return '@' + m[1]; return /^-\d+$/.test(s) ? s : /^@?[A-Za-z]\w{3,}$/.test(s) ? '@' + s.replace('@', '') : ''; };
module.exports = { create, http, own, chan };
