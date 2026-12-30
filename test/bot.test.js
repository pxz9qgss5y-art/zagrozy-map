'use strict';
// Телеграм-бот каналу: дописи як у «Шо? Куди?», кнопки лише для адмінів, збої мережі, перезапуск, робота за картою. Telegram тут несправжній, мережі немає.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), B = require('../bot'), { load } = require('./harness');
const CFG = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'bot.json'), 'utf8')), CH = '@kanal', MIN = 60000, T0 = Date.UTC(2026, 11, 28, 14, 44);
const hm = t => new Date(t).toLocaleTimeString('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' }), err = (code, m, retry) => Object.assign(new Error(m), { code, retry });
const plain = s => s.replace(/<\/?b>/g, '');
async function make({ channel = CH, cfg = {}, state = null, admins = [1, 2], t = T0 } = {}) {
  const X = { t, msgs: new Map(), id: 100, up: 0, calls: [], fail: null, saved: null, acks: [], admins: new Set(admins), log: [] };
  const api = async (m, p) => {
    X.calls.push([m, p]); if (X.fail) { const e = X.fail(m, p); if (e) throw e; }
    if (m === 'getChatMember') return X.admins.has(p.user_id) ? { status: 'administrator', can_post_messages: true } : { status: 'left' };
    if (m === 'sendMessage') { const id = ++X.id; X.msgs.set(id, { c: String(p.chat_id), text: p.text, k: p.reply_markup }); return { message_id: id }; }
    if (m === 'editMessageText') { const q = X.msgs.get(p.message_id); if (!q) throw err(400, 'message to edit not found'); q.text = p.text; q.k = p.reply_markup; return true; }
    if (m === 'deleteMessage') { if (!X.msgs.delete(p.message_id)) throw err(400, 'message to delete not found'); return true; }
    if (m === 'answerCallbackQuery') { X.acks.push(p.text || ''); return true; } return {};
  };
  X.b = B.create({ cfg: { ...CFG, ...cfg }, api, channel, map: true, now: () => X.t, hm, load: async () => state && JSON.parse(JSON.stringify(state)), save: s => { X.saved = JSON.parse(JSON.stringify(s)); }, log: (...a) => X.log.push(a.join(' ')), local: x => !!x.mis, label: x => ({ Осокорівка: 'с. Осокорівка', "Мар'янське": "с. Мар'янське", Нововоронцовка: 'сел. Нововоронцовка' })[x] || x, sleep: () => new Promise(r => setImmediate(r)) });
  await X.b.start(); X.posts = () => [...X.msgs.values()].filter(q => q.c === channel).map(q => plain(q.text)); X.dm = u => [...X.msgs.values()].filter(q => q.c === String(u)).pop();
  X.send = async (u, text, type = 'private') => { await X.b.update({ update_id: ++X.up, message: { from: { id: u }, chat: { id: type === 'private' ? u : -5, type }, text } }); await X.b.idle(); };
  X.card = {}; X.tap = async (u, d) => { if (!X.card[u]) { const id = ++X.id; X.msgs.set(id, { c: String(u), text: '' }); X.card[u] = id; } await X.b.update({ update_id: ++X.up, callback_query: { id: 'q', from: { id: u }, data: d, message: { message_id: X.card[u], chat: { id: u, type: 'private' } } } }); await X.b.idle(); return X.msgs.get(X.card[u]); };
  X.go = m => { X.t += m * MIN; }; return X;
}
const at = s => CFG.places.concat(CFG.more).findIndex(p => p[0] === s), end = s => CFG.ends.indexOf(s);

test('допис слово в слово як у «Шо? Куди?»: нове місце — новий допис, старий стерто, наприкінці зелений', async () => {
  const X = await make({ t: Date.UTC(2026, 11, 28, 14, 44) }); await X.tap(1, 't:drone'); assert.deepStrictEqual(X.posts(), [], 'поки місця немає, в канал нічого не йде');
  await X.tap(1, 'n:drone:' + at('Суміжні громади')); assert.deepStrictEqual(X.posts(), ['🔴 Загроза шахедів\n🔺 16:44 Суміжні громади']);
  X.go(1); await X.tap(1, 'p:1:' + at('Осокорівка')); assert.deepStrictEqual(X.posts(), ['🔴 Загроза шахедів\n🔺 16:45 с. Осокорівка\n◻️ 16:44 Суміжні громади']);
  X.go(1); const c = await X.tap(1, 'x:1:' + end('Відбій загрози')); assert.deepStrictEqual(X.posts(), ['🟢 Загроза шахедів\n◻️ 16:46 Відбій загрози\n◻️ 16:45 с. Осокорівка\n◻️ 16:44 Суміжні громади']); assert.match(c.text, /^🟢 Загроза шахедів/);
  // спершу новий допис, потім стираємо старий
  const s = X.calls.filter(q => q[1].chat_id === CH && /send|delete/.test(q[0])).map(q => q[0][0]).join(''); assert.strictEqual(s, 'ssdsd');
});
test('жирним — найновіший рядок, як у каналі', async () => {
  const X = await make(); await X.tap(1, 'n:fpv:0'); const raw = () => [...X.msgs.values()].find(q => q.c === CH).text; assert.strictEqual(raw(), '🔴 Загроза FPV\n🔺 <b>16:44 сел. Нововоронцовка</b>'); await X.tap(1, 'x:1:' + end('Впав')); assert.strictEqual(raw(), '🟢 Загроза FPV\n<b>◻️ 16:44 Впав</b>\n◻️ 16:44 сел. Нововоронцовка');
});
test('чужі нічого не можуть; адмін без права публікувати — теж; у групі бот мовчить', async () => {
  const X = await make(); await X.tap(9, 'n:fpv:0'); await X.send(9, '/start'); assert.deepStrictEqual(X.posts(), []); assert.match(X.dm(9).text, /для адмінів/); assert.match(X.acks[0], /для адмінів/);
  X.fail = m => m === 'getChatMember' ? err(400, 'user not found') : null; await X.tap(8, 'n:fpv:0'); assert.deepStrictEqual(X.posts(), []); X.fail = null; const n = X.calls.length; await X.send(1, '/start', 'supergroup'); assert.strictEqual(X.calls.length, n);
  X.admins.delete(1); await X.tap(1, 'm'); assert.deepStrictEqual(X.posts(), []); X.admins.add(2); await X.tap(2, 'm'); X.admins.delete(2); X.go(6); await X.tap(2, 'n:fpv:0'); assert.deepStrictEqual(X.posts(), [], 'кого зняли з адмінів, той за 5 хв уже не пише');
});
test('кожна кнопка вміщається в межі Telegram і веде на живий екран', async () => {
  const X = await make(); await X.tap(1, 'n:fpv:0'); const seen = new Set(), q = ['m']; while (q.length) { const d = q.pop(); if (seen.has(d) || /^[xCZu]|^n:|^p:\d+:\d/.test(d)) continue; seen.add(d); const r = await X.tap(1, d); assert.ok(r.text && r.text.length < 4000, d); for (const b of r.k.inline_keyboard.flat()) { assert.ok(Buffer.byteLength(b.callback_data) <= 64); assert.ok(b.text); q.push(b.callback_data); } } assert.ok(seen.size > 15);
});
test('двоє адмінів ведуть ту саму загрозу, а дві загрози не плутаються', async () => {
  const X = await make(); await X.tap(1, 'n:fpv:0'); X.go(2); await X.tap(1, 'n:molniya:1'); X.go(1); const m = await X.tap(2, 'm'); assert.match(JSON.stringify(m.k), /FPV 16:44/); assert.match(JSON.stringify(m.k), /Молнія 16:46/);
  await X.tap(2, 'p:1:2'); await X.tap(2, 'x:2:1'); assert.deepStrictEqual(X.posts().sort(), ['🔴 Загроза FPV\n🔺 16:47 с. Золота Балка\n◻️ 16:44 сел. Нововоронцовка', '🟢 Загроза Молнія\n◻️ 16:47 Сигнал зник\n◻️ 16:46 с. Осокорівка'].sort());
  const late = await X.tap(1, 'p:2:0'); assert.match(late.text, /вже завершено/); assert.strictEqual(X.posts().length, 2);
});
test('подвійне натискання не робить другого допису, а «ще один FPV» за хвилину — робить', async () => {
  const X = await make(); await X.tap(1, 'n:fpv:0'); await X.tap(1, 'n:fpv:0'); assert.strictEqual(X.posts().length, 1); await X.tap(1, 'p:1:1'); await X.tap(1, 'p:1:1'); assert.strictEqual(X.posts()[0].split('\n').length, 3); X.go(1); await X.tap(1, 'n:fpv:0'); assert.strictEqual(X.posts().length, 2);
});
test('помилкове натискання: останнє місце, кінець і весь допис можна прибрати, підписників це не турбує', async () => {
  const X = await make(); await X.tap(1, 'n:fpv:0'); await X.tap(1, 'p:1:1'); const n = X.calls.filter(q => q[0] === 'sendMessage').length; await X.tap(1, 'u:1'); assert.deepStrictEqual(X.posts(), ['🔴 Загроза FPV\n🔺 16:44 сел. Нововоронцовка']); assert.strictEqual(X.calls.filter(q => q[0] === 'sendMessage').length, n, 'виправлення без нового сповіщення');
  await X.tap(1, 'x:1:0'); await X.tap(1, 'u:1'); assert.match(X.posts()[0], /^🔴/); await X.tap(1, 'u:1'); assert.deepStrictEqual(X.posts(), []); assert.strictEqual(X.b.S.T.length, 0);
});
test('своє місце — лише після підтвердження, без посилань і коду', async () => {
  const X = await make(); await X.tap(1, 't:fpv'); await X.send(1, 'біля  <школи> & ферми'); assert.deepStrictEqual(X.posts(), []); await X.tap(1, 'y'); assert.deepStrictEqual([...X.msgs.values()].filter(q => q.c === CH).map(q => q.text), ['🔴 Загроза FPV\n🔺 <b>16:44 біля &lt;школи&gt; &amp; ферми</b>']);
  await X.send(1, 'https://x.y'); assert.match(X.dm(1).text, /без посилань/); await X.send(1, 'х'.repeat(61)); assert.match(X.dm(1).text, /до 60/); await X.send(2, 'Осокорівка'); assert.match(X.dm(2).text, /Спершу виберіть/); assert.strictEqual(X.posts().length, 1); for (const s of ['t.me/abc', '@kanal2', 'www.a.b', ' ']) assert.strictEqual(B.own(s), '');
});
test('Telegram мовчить або просить почекати: допис виходить один раз, найновішим станом', async () => {
  const X = await make(); let n = 0; X.fail = (m, p) => m === 'sendMessage' && p.chat_id === CH && ++n < 4 ? n === 1 ? err(429, 'Too Many Requests', 3) : new Error('немає відповіді') : null; await X.tap(1, 'n:fpv:0'); assert.strictEqual(X.posts().length, 1);
  X.fail = m => m === 'deleteMessage' ? new Error('немає відповіді') : null; await X.tap(1, 'p:1:1'); assert.strictEqual(X.posts().length, 2); X.fail = null; await X.b.tick(); assert.strictEqual(X.posts().length, 1, 'старий допис стерто пізніше'); assert.match(X.posts()[0], /Осокорівка/);
});
test('бота прибрали з адмінів: людина бачить, що допису в каналі немає; право повернули — допис виходить', async () => {
  const X = await make(); X.fail = (m, p) => m === 'sendMessage' && p.chat_id === CH ? err(400, 'Bad Request: not enough rights to send') : null; const c = await X.tap(1, 'n:fpv:0'); assert.match(c.text, /не може писати в канал/); X.fail = null; await X.b.tick(); await X.b.idle(); assert.strictEqual(X.posts().length, 1);
});
test('перезапуск: активна загроза лишається, старий допис стирається; до готовності бот просить повторити', async () => {
  const X = await make(); await X.tap(1, 'n:fpv:0'); const st = X.saved, Y = await make({ state: st }); const id = st.T[0].m; Y.msgs.set(id, { c: CH, text: 'старий' }); Y.id = 500; assert.match(JSON.stringify((await Y.tap(2, 'm')).k), /FPV 16:44/); await Y.tap(2, 'p:1:1'); assert.strictEqual(Y.posts().length, 1); assert.match(Y.posts()[0], /Осокорівка/);
  const calls = []; let res; const Z = B.create({ cfg: CFG, channel: CH, hm, api: async (m, p) => { calls.push([m, p]); return {}; }, load: () => new Promise(r => { res = r; }) }); Z.start(); await Z.update({ callback_query: { id: 'q', from: { id: 1 }, data: 'n:fpv:0', message: { message_id: 1, chat: { id: 1, type: 'private' } } } }); assert.deepStrictEqual(calls.map(q => q[0]), ['answerCallbackQuery']); assert.match(calls[0][1].text, /перезапускається/); res(null);
});
test('забута загроза: бот питає того, хто її вів, сам її не закриває', async () => {
  const X = await make(); await X.tap(1, 'n:fpv:0'); X.go(19); await X.b.tick(); assert.ok(!/досі активна/.test(X.dm(1).text)); X.go(2); await X.b.tick(); assert.match(X.dm(1).text, /досі активна/); X.go(5); await X.b.tick(); assert.strictEqual(X.calls.filter(q => /досі активна/.test(q[1].text || '')).length, 1); await X.tap(1, 'k:1'); assert.match(X.posts()[0], /^🔴/); X.go(21); await X.b.tick(); assert.strictEqual(X.calls.filter(q => /досі активна/.test(q[1].text || '')).length, 2);
});
test('відбій усіх і «Небо чисте» — з підтвердженням', async () => {
  const X = await make(); await X.tap(1, 'z'); assert.deepStrictEqual(X.posts(), []); await X.tap(1, 'n:fpv:0'); await X.tap(1, 'n:drone:1'); await X.tap(1, 'Z'); assert.ok(!X.posts().some(p => /Небо/.test(p))); await X.tap(1, 'c'); assert.ok(X.posts().every(p => /^🔴/.test(p))); await X.tap(1, 'C'); assert.ok(X.posts().every(p => /^🟢[^]*Відбій загрози/.test(p))); await X.tap(1, 'Z'); assert.ok(X.posts().includes('🟢 Небо чисте'));
});
test('проба без каналу: дописи бачить лише сама людина', async () => {
  const X = await make({ channel: '' }); await X.send(7, '/start'); assert.match(X.dm(7).text, /Це проба/); assert.ok(!/Сам за картою/.test(JSON.stringify(X.dm(7).k))); await X.tap(7, 'n:fpv:0'); assert.ok([...X.msgs.values()].every(q => q.c === '7')); assert.ok([...X.msgs.values()].some(q => /^🔴 Загроза FPV\n🔺 <b>/.test(q.text))); assert.match((await X.tap(8, 'o:1')).text, /вже немає/);
  await X.b.update({ my_chat_member: { from: { id: 7 }, chat: { id: -10055, type: 'channel', title: 'К' }, new_chat_member: { status: 'administrator' } } }); assert.match(X.dm(7).text, /-10055/);
});

// ---------- Сам за картою ----------
const P = (label, m, o = {}) => ({ label, t: T0 + m * MIN + 50, lat: 47.45, lon: 33.92, ...o }), E = (pts, o = {}) => ({ id: 'K/1#0', k: 'K:K/1#0', type: 'drone', status: 'active', t: pts[pts.length - 1].t, pts, srcs: ['K'], ...o });
const far = (l, m) => P(l, m, { lat: 47.65, lon: 34.1 });
test('за картою: вимкнено — мовчить; увімкнено — ціль у зоні стає дописом, поза зоною завершується', async () => {
  const X = await make(); const e = [E([far('Зеленодольськ', 0)])]; X.b.feed([E([P('Осокорівка', 0)])]); await X.b.idle(); assert.deepStrictEqual(X.posts(), []); await X.tap(1, 'a1');
  X.b.feed(e); await X.b.idle(); assert.deepStrictEqual(X.posts(), [], 'поки далеко — нічого'); X.go(1); e[0] = E([far('Зеленодольськ', 0), P('Осокорівка', 1)]); for (let i = 0; i < 3; i++) X.b.feed(e); await X.b.idle(); assert.deepStrictEqual(X.posts(), ['🔴 Загроза шахедів\n🔺 16:45 с. Осокорівка\n◻️ 16:44 Зеленодольськ']);
  X.go(2); e[0] = E([far('Зеленодольськ', 0), P('Осокорівка', 1), far('Шолохове', 3)]); X.b.feed(e); await X.b.idle(); assert.deepStrictEqual(X.posts(), ['🟢 Загроза шахедів\n◻️ 16:47 Вилетів за межі громади\n◻️ 16:47 Шолохове\n◻️ 16:45 с. Осокорівка\n◻️ 16:44 Зеленодольськ']);
  X.go(1); e[0] = E([...e[0].pts, far('Покров', 4)]); X.b.feed(e); await X.b.idle(); assert.strictEqual(X.posts().length, 1, 'чужих сіл канал більше не пише'); assert.match(X.posts()[0], /Шолохове/);
});
test('за картою: кінець, зникла ціль, давня ціль, однойменне село далеко', async () => {
  const X = await make({ cfg: { auto: true } }); X.b.feed([E([P('Нововоронцовка', 0)], { type: 'fpv' })]); X.go(3); X.b.feed([E([P('Нововоронцовка', 0)], { type: 'fpv', status: 'ended', endK: 'fell', t: X.t })]); await X.b.idle(); assert.deepStrictEqual(X.posts(), ['🟢 Загроза FPV\n◻️ 16:47 Впав\n◻️ 16:44 сел. Нововоронцовка']);
  X.b.feed([E([P('Осокорівка', 3)], { k: 'B', id: 'B' })]); await X.b.idle(); X.b.feed([]); X.go(4); X.b.feed([]); assert.match(X.posts()[1], /^🔴/, 'сервер лише перечитує канал'); X.go(2); X.b.feed([]); await X.b.idle(); assert.match(X.posts()[1], /^🟢[^]*Сигнал зник/);
  X.b.feed([E([P('Осокорівка', -20)], { k: 'C', id: 'C' }), E([P('Миролюбівка', 9, { lat: 47.8, lon: 34.7 })], { k: 'D', id: 'D' }), E([P('Осокорівка', 9)], { k: 'F', id: 'F', status: 'ended' }), E([far('Покровська СТГ — від ЛБЗ навпроти: Золота Балка', 9)], { k: 'G', id: 'G' })]); await X.b.idle(); assert.strictEqual(X.posts().length, 2);
});
test('за картою: ціль, яку вже веде людина, не дублюється; людина може перейняти допис бота', async () => {
  const X = await make({ cfg: { auto: true } }); await X.tap(1, 'n:drone:1'); X.b.feed([E([P('Осокорівка', 0)])]); await X.b.idle(); assert.strictEqual(X.posts().length, 1); X.b.feed([E([P('Осокорівка', 0), P("Мар'янське", 1)])]); await X.b.idle(); assert.strictEqual(X.posts()[0].split('\n').length, 2);
  const Y = await make({ cfg: { auto: true } }); Y.b.feed([E([P('Осокорівка', 0)])]); await Y.b.idle(); Y.go(1); await Y.tap(1, 'x:1:0'); Y.b.feed([E([P('Осокорівка', 0), P("Мар'янське", 1)])]); await Y.b.idle(); assert.strictEqual(Y.posts().length, 1); assert.match(Y.posts()[0], /^🟢[^]*Відбій/);
  const Z = await make({ cfg: { auto: true } }); Z.b.feed([E([P('Осокорівка', 0)])]); await Z.b.idle(); await Z.tap(1, 'u:1'); Z.b.feed([E([P('Осокорівка', 0)])]); await Z.b.idle(); assert.deepStrictEqual(Z.posts(), [], 'прибране людиною бот не повертає');
});
test('закритий чат: без дозволу не переказуємо ні його цілей, ні його точок', async () => {
  const X = await make({ cfg: { auto: true } }), chat = E([P('Осокорівка', 0)], { mis: 1, k: 'M', id: 'M' }), mix = E([far('Зеленодольськ', 0), P('Осокорівка', 0, { mis: 1 })]); X.b.feed([chat, mix]); await X.b.idle(); assert.deepStrictEqual(X.posts(), []);
  const Y = await make({ cfg: { auto: true, zakryte: true } }); Y.b.feed([chat]); await Y.b.idle(); assert.strictEqual(Y.posts().length, 1); assert.strictEqual(CFG.zakryte, false); assert.strictEqual(CFG.auto, false);
});
test('бота ще не додано в канал — каже саме це; назву каналу приймає в будь-якому вигляді', async () => {
  const X = await make(); X.fail = m => m === 'getChatMember' ? err(403, 'Forbidden: bot is not a member of the channel chat') : null; await X.send(1, '/start'); assert.match(X.dm(1).text, /ще не адмін/); X.fail = null; await X.send(1, '/start'); assert.match(X.dm(1).text, /Що летить/);
  assert.deepStrictEqual(['@kanal', 'kanal', 'https://t.me/kanal', 't.me/kanal/', ' -1005 ', 'https://t.me/+AbC', '', undefined].map(B.chan), ['@kanal', '@kanal', '@kanal', '@kanal', '-1005', '', '', '']);
});
test('читання: другий сервер під час оновлення, повтор тих самих натискань і хибний токен', async () => {
  const mk = (id, d) => ({ update_id: id, callback_query: { id: 'q', from: { id: 1 }, data: d, message: { message_id: 1, chat: { id: 1, type: 'private' } } } }), sent = []; let k = 0, b; const Q = [err(409, 'Conflict: terminated by other getUpdates request'), [mk(5, 'n:fpv:0'), mk(6, 'p:1:1')], [mk(5, 'n:fpv:0'), mk(6, 'p:1:1'), mk(7, 'x:1:0')]], offs = [];
  let mid = 100; const rest = () => new Promise(r => setTimeout(r, 5)), api = async (m, p) => {
    if (m === 'getUpdates') { offs.push(p.offset); await rest(); const r = Q[k++]; if (!r) { b.stop(); return []; } if (r instanceof Error) throw r; return r; }
    if (m === 'getChatMember') return { status: 'creator' }; if (m === 'sendMessage' && p.chat_id === CH) sent.push(plain(p.text)); return { message_id: ++mid, username: 'b' }; };
  b = B.create({ cfg: CFG, api, channel: CH, hm, now: () => T0, sleep: () => new Promise(r => setImmediate(r)) }); await b.start(); await b.loop(); await b.idle(); assert.deepStrictEqual(offs, [undefined, undefined, 7, 8]); assert.strictEqual(b.S.T.length, 1, 'повтор не відкрив другої загрози'); assert.match(sent.pop(), /^🟢 Загроза FPV\n◻️ 16:44 Відбій загрози\n◻️ 16:44 с. Осокорівка\n◻️ 16:44 сел. Нововоронцовка$/);
  let n = 0; const z = B.create({ cfg: CFG, api: async () => { n++; throw err(401, 'Unauthorized'); }, channel: CH, hm, sleep: async () => { } }); await z.start(); await z.loop(); assert.strictEqual(n, 1, 'з хибним токеном Telegram не смикаємо');
});
test('токен не потрапляє в помилки', async () => {
  const f = B.http('123:SECRET', async () => ({ status: 401, json: async () => ({ ok: false, error_code: 401, description: 'Unauthorized 123:SECRET' }) })), g = B.http('123:SECRET', async () => { throw new TypeError('fetch failed https://api.telegram.org/bot123:SECRET/x'); });
  for (const h of [f, g]) await assert.rejects(h('getMe', {}), e => !/SECRET/.test(e.message + e.stack)); assert.ok(!/\d{8,}:[\w-]{30,}/.test(['bot.js', 'bot.json', 'server.js', 'README.md'].map(x => fs.readFileSync(path.join(__dirname, '..', x), 'utf8')).join('')));
});
test('сервер: без токена бота немає; з токеном помилка бота карти не зупиняє; дописи бота карта розуміє', () => {
  const T = load(undefined, { exports: ['BOT', 'refreshEvents', 'log'] }); assert.strictEqual(T.BOT, null);
  const U = load(undefined, { env: { TG_BOT_TOKEN: 'x', TG_BOT_CHANNEL: CH }, files: { 'bot.json': { ...CFG, auto: true } }, exports: ['BOT', 'refreshEvents', 'evCache', 'log', 'typeOf', 'norm'] }); assert.ok(U.BOT); assert.deepStrictEqual({ ...U.BOT.state() }, { ok: false, on: false, ch: true, auto: true, act: 0 }); U.BOT.feed = () => { throw new Error('зламалось'); }; U.refreshEvents();
  const want = { fpv: 'fpv', drone: 'drone', molniya: 'molniya', arty: 'arty', pot: 'arty', kab: 'kab', missile: 'missile' }; for (const [k, , ic, h] of CFG.types) if (want[k]) { const r = U.parsePost('test/' + k, T0, `${ic} ${h}\n🔺 16:44 с. Осокорівка`), L = r.tracks; assert.strictEqual(L[0] && L[0].type, want[k], h); }
});
