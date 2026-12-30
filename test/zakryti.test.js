'use strict';
// Закритий чат: з наліпок і коротких дописів виходять цілі, а назовні йде лише тип, час і місце. Назва чату, його номер, тексти, автори, посилання
// й картинки не з'являються за жодною адресою сервера, у журналі чи в правках, які бачить сторінка. Усі дописи тут вигадані.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { load } = require('./harness'), Z = require('../zakryti'), MIN = 60000, ROOT = path.join(__dirname, '..');
const clock = { t: 0 };
class D extends Date { constructor(...x) { if (x.length) super(...x); else super(clock.t); } static now() { return clock.t; } }
const T0 = Date.UTC(2026, 11, 24, 10, 0), CHAT = '5550001112', TITLE = 'Таємна_назва_групи', PERSON = 'Прізвище_учасника', RAW = 'секретнеслово';
const A = 'с. Капулівка', B = 'с. Покровське';
const doc = (n, set = 'Набір_наліпок', id) => ({ document: { id: 'doc' + n, size: 900, mimeType: 'image/webp', thumbs: [], attributes: [{ className: 'DocumentAttributeSticker', alt: '🦩', stickerset: { title: set, ...(id ? { className: 'InputStickerSetID', id, accessHash: '1' } : {}) } }] } });
const keyOf = n => require('crypto').createHash('sha1').update('ddoc' + n).digest('hex').slice(0, 12);
class Rq { constructor(x) { Object.assign(this, x); } }
class GetDialogs extends Rq { } class GetStickerSet extends Rq { } class Empty { }
function make({ show = true, label = true } = {}) {
  clock.t = T0; const T = load(undefined, { Date: D, exports: ['PR', 'PRAPI', 'posts', 'HIST', 'TG', 'ZAKR', 'HANDLE', 'refreshEvents', 'ingest', 'prApply', 'ZFILE', 'CACHE_GET', 'CACHE_MERGE', 'log', 'events'] });
  T.PR.load(null); T.sent = []; T.calls = []; T.msgs = []; T.id = 41000; T.fail = null;
  const ent = { className: 'Channel', id: CHAT, title: TITLE, accessHash: '987654321987', megagroup: true, participantsCount: 100 }, open = { className: 'Channel', id: '777', title: 'Відкритий', username: 'vidkrytyi' };
  T.TG.lib = { Api: { messages: { GetDialogs }, InputPeerEmpty: Empty }, helpers: { returnBigInt: x => x }, utils: { getInputPeer: x => x } }; T.TG.ok = true;
  T.TG.client = { invoke: async r => { T.calls.push(r.constructor.name); if (!(r instanceof GetDialogs)) throw new Error('заборонений запит'); return { className: 'messages.Dialogs', dialogs: [{}, {}], chats: [ent, open], messages: [], users: [] }; },
    getMessages: async (e, o) => { T.calls.push('getMessages'); if (T.fail) throw T.fail; return e === ent ? T.msgs.slice().sort((a, b) => b.id - a.id).slice(0, o.limit) : []; }, downloadMedia: async () => { T.calls.push('downloadMedia'); return Buffer.from('RIFF0000WEBP'); }, sendMessage: async (to, m) => { T.calls.push('sendMessage'); T.sent.push([to, m.message]); } };
  T.say = async (text, o = {}) => { const m = { id: ++T.id, date: Math.floor(clock.t / 1000), message: o.pic ? '' : text, media: o.pic ? doc(o.pic) : undefined, fromId: { className: 'PeerUser', userId: '4242424242' }, postAuthor: PERSON, replyTo: o.re ? { replyToMsgId: o.re } : undefined, peerId: { channelId: CHAT } }; T.msgs.push(m); T.TG.at = clock.t; T.ZAKR.on(m); T.refreshEvents(); return m.id; };
  T.pic = (n, o) => T.say('', { ...o, pic: n }); T.go = async m => { clock.t += m * MIN; T.TG.at = clock.t; await T.ZAKR.sync(); T.refreshEvents(); };
  T.get = async url => { const out = { code: 200, body: '' }; await new Promise(ok => { const res = { headersSent: false, writeHead(c) { out.code = c; return res; }, setHeader() { }, write(b) { out.body += String(b); return true; }, end(b) { out.body += Buffer.isBuffer(b) ? b.toString('latin1') + b.toString('utf8') : String(b ?? ''); ok(); } }; T.HANDLE({ url, method: 'GET', headers: {}, on() { }, socket: {} }, res); setTimeout(ok, 50); }); return out; };
  T.ev = async () => JSON.parse((await T.get('/api/events')).body); T.act = async (a, b = {}) => { const r = await T.PRAPI.act(a, b, true); return { c: r.c, ...r.o }; }; T.ok = async (a, b) => { const r = await T.act(a, b); assert.ok(r.ok, a + ': ' + r.err); return r; };
  T.texts = () => [...T.posts.values()].map(p => p.text); T.start = async () => { T.ZAKR.load(null); await T.ok('zakr.vybraty', { id: 'c' + CHAT });
    if (label) { clock.t = T0 - 40 * 60 * MIN; await T.pic(1); await T.pic(2); await T.pic(3); await T.pic(4); await T.ok('zakr.nalipka', { k: keyOf(1), m: 'fpv', p: A }); await T.ok('zakr.nalipka', { k: keyOf(2), m: 'fpv', p: B }); await T.ok('zakr.nalipka', { k: keyOf(3), m: 'drone' }); await T.ok('zakr.nalipka', { k: keyOf(4), m: 'end' }); clock.t = T0; T.TG.at = T0; T.id += 1000; if (show) await T.ok('zakr.pokaz', { v: 1 }); } return T; };
  return T; }
const labs = e => e.pts.map(p => p.label);

test('наліпка відкриває ціль, короткі дописи її ведуть, «відбій» завершує', async () => {
  const T = await make().start(); await T.pic(1); let e = await T.ev(); assert.strictEqual(e.length, 1); assert.strictEqual(e[0].type, 'fpv'); assert.strictEqual(e[0].status, 'active'); assert.match(labs(e[0])[0], /^Капулівка/);
  await T.go(1); await T.say('Крило'); await T.say('Кружляє над хатами'); await T.go(1); await T.say('Йде до ферми'); e = await T.ev(); assert.strictEqual(e.length, 1, 'це та сама ціль'); assert.deepStrictEqual(labs(e[0]).map(x => x.split(',')[0]), ['Капулівка'], 'ферма є лише в іншому селі');
  await T.go(1); await T.say('Відбій, видихаємо'); e = await T.ev(); assert.strictEqual(e[0].status, 'ended'); assert.strictEqual(e[0].endK, 'clear');
});
test('місце всередині села шукаємо лише біля цього села', async () => {
  const T = await make().start(); await T.pic(2); await T.go(6); await T.say('Ферма'); const e = (await T.ev())[0]; assert.match(labs(e)[1], /^Ферма/); assert.ok(Math.abs(e.pts[1].lat - 47.571389) < 0.001);
  await T.go(30); await T.pic(1); await T.go(1); await T.say('Біля вокзалу'); const f = (await T.ev())[0]; assert.strictEqual(f.pts.length, 1, 'вокзал є в Нікополі, але чат не про Нікополь'); assert.ok((await T.act('zakr')).un.some(u => u.n === 'Вокзал') || (await T.go(3), (await T.act('zakr')).un.some(u => u.n === 'Вокзал')));
});
test('частини села: різні відмінки й написання, «на вокзалі» — вже там, «на вокзал» — летить туди', () => {
  const T = load(undefined, { exports: ['makeRe', 'km', 'norm'] }), sel = (s, lat) => ({ short: 'с. ' + s, label: s, path: ['Громада', 'с. ' + s], vill: true, acc: 'село', lat, lon: 34 }), in1 = (s, v, i) => ({ short: s, label: s + ', ' + v, path: ['Громада', 'с. ' + v, s], acc: 'точка', lat: 47.5 + i / 1000, lon: 34 });
  const rows = [sel('Перше', 47.5), sel('Друге', 47.54), ...['Садибівка', 'Посьолок', 'Вокзал', 'Лікарня', 'Центр', 'Хімія', 'Промислова', 'Пташник', 'Задвір'].map((s, i) => in1(s, 'Перше', i))];
  const P = Z.places({ rows, homes: ['с. Перше', 'с. Друге'], norm: T.norm, makeRe: T.makeRe, km: T.km }), [n, o] = P.home, at = (s, v = n) => P.find(s, v).map(x => (x.dir ? '>' : '') + x.r.short).join(' ');
  for (const [s, w] of [['над Садибівкою', 'Садибівка'], ['на садибівці', 'Садибівка'], ['Садибовка', 'Садибівка'], ['на Садибівку', '>Садибівка'], ['на посьолку', 'Посьолок'], ['над посёлком', 'Посьолок'], ['на посьолок', '>Посьолок'], ['Біля вокзалу', 'Вокзал'], ['на вокзалі', 'Вокзал'], ['курсом на вокзал', '>Вокзал'],
    ['біля лікарні', 'Лікарня'], ['на лікарню', '>Лікарня'], ['над центром', 'Центр'], ['на задворі', 'Задвір'], ['на хімії', 'Хімія'], ['на промисловій', 'Промислова'], ['біля пташника', 'Пташник'], ['від вокзалу на Садибівку', 'Вокзал >Садибівка']]) assert.strictEqual(at(s), w, s);
  assert.strictEqual(at('Біля вокзалу', o), '', 'частини одного села в сусіднє не йдуть');
});
test('влучання, вибухи, обстріли й відповіді на них на карту не потрапляють', async () => {
  const T = await make().start(); await T.pic(1); await T.go(1); const id = await T.say('Вдарив у ферму'); await T.say('Ліцей', { re: id }); await T.say('Вибух'); await T.say('Обстріл не вщухає'); await T.say('Дрон здетонував'); assert.deepStrictEqual(T.texts(), ['🟢 Загроза FPV\n🟢 12:01 Сигнал зник\n🔺 12:00 Капулівка']); assert.strictEqual((await T.ev()).length, 1);
});
test('«Атакував …», «Вибух» і схожі слова завершують загрозу, а на карті лише «сигнал зник»', async () => {
  for (const w of ['Атакував авто', 'Атакував', 'Атакувала хату біля школи', 'Вибух', 'Гучний вибух', 'Вибухнув', 'Здетонував', 'Приліт', 'Влучив у сарай', 'Вдарив по дорозі', 'Удар', 'Атаковано трактор', 'Підірвався', 'Вибух FPV', 'Вибух у Капулівці', 'Вдарив, пожежа']) {
    const T = await make().start(); await T.pic(1); await T.go(2); await T.say(w); const e = await T.ev(); assert.strictEqual(e.length, 1, w); assert.strictEqual(e[0].status, 'ended', w); assert.strictEqual(e[0].endK, 'lost', w); assert.deepStrictEqual(labs(e[0]), ['Капулівка'], w);
    assert.deepStrictEqual(T.texts(), ['🟢 Загроза FPV\n🟢 12:02 Сигнал зник\n🔺 12:00 Капулівка'], w); assert.ok(!/атак|вибух|приліт|влуч|удар|авто|хат|сара|пожеж/i.test(JSON.stringify(e)), w);
  }
});
test('не кінець загрози: заперечення, далеко, майбутнє, наслідки, обстріл, інше село, ще один дрон', async () => {
  for (const w of ['Вибуху не було', 'Без вибуху', 'Не атакував', 'Може бути вибух', 'Вибух далеко', 'Де вибух', 'Чий вибух?', 'Атакує авто', 'Вибухи', 'Пожежа', 'Горить трава', 'Обстріл, вибух', 'Вибух у Покровському', 'Вибух КАБ', 'Вибух, ще один кружляє', 'Атакував і летить далі']) {
    const T = await make().start(); await T.pic(1); await T.go(2); await T.say(w); const e = await T.ev(); assert.strictEqual(e.length, 1, w); assert.strictEqual(e[0].status, 'active', w); assert.deepStrictEqual(labs(e[0]), ['Капулівка'], w);
  }
});
test('удар завершує свою ціль: ту, на яку відповіли, або останню; шахеда й артилерію не чіпає', async () => {
  let T = await make().start(); const st = async () => (await T.ev()).map(x => x.type + ':' + x.pts[0].label.split(',')[0] + ':' + x.status).sort();
  const a = await T.pic(1); await T.go(2); await T.pic(2); await T.go(1); await T.say('Атакував', { re: a }); assert.deepStrictEqual(await st(), ['fpv:Капулівка:ended', 'fpv:Покровське:active']); await T.go(1); await T.say('Вибух'); assert.deepStrictEqual(await st(), ['fpv:Капулівка:ended', 'fpv:Покровське:ended']);
  T = await make().start(); await T.pic(3); await T.say('Реактивний над Капулівкою'); await T.go(1); await T.pic(1); await T.go(3); await T.say('Реактивний над Капулівкою'); await T.go(1); await T.say('Вибух'); assert.deepStrictEqual(await st(), ['drone:Капулівка:active', 'fpv:Капулівка:ended']);
  await T.go(1); await T.say('Шахед впав, вибух'); assert.deepStrictEqual(await st(), ['drone:Капулівка:ended', 'fpv:Капулівка:ended']);
  // після удару пишуть про ще один дрон: це нова загроза в тому самому селі, а «ще одна новина» — ні
  T = await make().start(); await T.pic(1); await T.go(1); await T.say('Вибух'); await T.go(1); await T.say('Ще одна новина для всіх сьогодні'); assert.strictEqual((await T.ev()).filter(x => x.status === 'active').length, 0); await T.say('Ще кружляє'); const e = (await T.ev()).filter(x => x.status === 'active'); assert.strictEqual(e.length, 1); assert.strictEqual(e[0].type, 'fpv'); assert.deepStrictEqual(labs(e[0]), ['Капулівка']);
  // два дрони, один вибух — другий ще в небі
  T = await make().start(); await T.pic(1); await T.say('Два FPV'); assert.strictEqual((await T.ev())[0].count, 2); await T.go(1); await T.say('Вибух'); let q = (await T.ev())[0]; assert.strictEqual(q.status, 'active'); assert.strictEqual(q.count, 1); await T.go(1); await T.say('Атакував'); q = (await T.ev())[0]; assert.strictEqual(q.status, 'ended');
});
test('шахед із чату: наліпка чекає на місце, короткі дописи ведуть, відбій завершує саме шахеда', async () => {
  const T = await make().start(); await T.pic(3); assert.deepStrictEqual(await T.ev(), [], 'де він, ще не сказали: на карті нічого'); await T.say('Реактивний летить повз Капулівку'); let e = await T.ev(); assert.strictEqual(e.length, 1); assert.strictEqual(e[0].type, 'drone'); assert.deepStrictEqual(labs(e[0]), ['Капулівка']); assert.deepStrictEqual(e[0].srcs, [Z.SRC]);
  await T.go(1); await T.say('Пішов на Покровське'); await T.say('Над Покровським'); await T.go(1); await T.pic(3); await T.say('Ще один, теж реактивний'); e = await T.ev(); assert.strictEqual(e.length, 1); assert.deepStrictEqual(labs(e[0]).map(x => x.split(',')[0]), ['Капулівка', 'Покровське']); assert.strictEqual(e[0].count, 2);
  let z; await T.go(3); z = await T.act('zakr'); assert.strictEqual(z.th.drone, 3, 'дві ці й одна давніша'); assert.strictEqual(z.MEAN.drone, 'шахед');
  // поруч FPV: «відбій» і наліпка «відбій FPV» — про FPV, «по шахедам» — про шахедів
  await T.pic(1); await T.go(1); await T.pic(4); e = await T.ev(); const st = ty => e.filter(x => x.type === ty).map(x => x.status); assert.deepStrictEqual(st('fpv'), ['ended']); assert.deepStrictEqual(st('drone'), ['active']); await T.go(1); await T.say('Відбій.'); e = await T.ev(); assert.deepStrictEqual(st('drone'), ['active'], 'повтор того самого відбою шахеда не знімає');
  await T.go(6); await T.pic(2); await T.go(1); await T.say('Відбій'); e = await T.ev(); assert.ok(st('fpv').every(x => x === 'ended')); assert.deepStrictEqual(st('drone'), ['active']); await T.go(5); await T.pic(1); await T.say('Відбій по шахедам'); e = await T.ev(); assert.deepStrictEqual(st('drone'), ['ended']); assert.ok(st('fpv').includes('active'));
  await T.go(60); await T.say('БпЛА над Капулівкою'); await T.go(1); await T.say('Це шахед'); e = (await T.ev()).filter(x => x.status === 'active'); assert.deepStrictEqual(e.map(x => x.type), ['drone']);
});
test('про шахеда замовкли — за пів години ціль завершується сама', async () => {
  const T = await make().start(); await T.pic(3); await T.say('Реактивний над Капулівкою'); await T.go(28); assert.strictEqual((await T.ev())[0].status, 'active'); await T.go(4); const e = (await T.ev())[0]; assert.strictEqual(e.status, 'ended'); assert.strictEqual(e.endK, 'lost');
});
test('наліпку шахеда карта впізнає зі слів після неї й підписує раз; власник зняв підпис — вдруге не ставить', async () => {
  const wait = () => new Promise(ok => setTimeout(ok, 20)), T = await make().start(), pics = async n => ((await T.act('zakr')).pics.find(p => p.k === keyOf(n)) || {}).m;
  await T.pic(7); await T.say('Доброго ранку всім'); await T.go(30); await T.pic(8); await T.say('Реактивний повз Капулівку'); await wait(); assert.deepStrictEqual(await pics(8), { k: 'drone' }); assert.strictEqual(await pics(7), null); assert.strictEqual((await T.ev()).filter(x => x.type === 'drone').length, 1, 'і сама ціль уже на карті');
  await T.go(40); await T.pic(8); await T.say('Над Покровським'); assert.strictEqual((await T.ev()).filter(x => x.type === 'drone' && x.status === 'active').length, 1, 'далі досить самої наліпки, без слова «шахед»');
  await T.ok('zakr.nalipka', { k: keyOf(8), m: '' }); await T.go(40); await T.pic(8); await T.say('Реактивний повз Капулівку'); await wait(); assert.strictEqual(await pics(8), null);
});
test('той самий шахед у каналах і в чаті — одна ціль, маршрут веде канал; різні лишаються окремо', async () => {
  const hm = (d = 0) => new Date(clock.t + d * MIN + 72e5).toISOString().slice(11, 16), ch = (T, id, L, end) => { T.ingest('ShoKudaNik', id, clock.t, (end ? '🟢' : '🔴') + ' Загроза шахедів\n' + (end ? `◻️ ${hm()} Відбій загрози\n` : '') + L.map((x, i) => (i || end ? '◻️ ' : '🔺 ') + x).join('\n'), 'api'); T.refreshEvents(); };
  const T = await make().start(), on = async () => (await T.ev()).filter(x => x.type === 'drone' && x.status === 'active'); await T.pic(3); await T.say('Два реактивні повз Капулівку'); assert.strictEqual((await on())[0].count, 2);
  await T.go(1); const L = [`${hm()} с. Покровське`]; ch(T, 5, L); let e = await on(); assert.strictEqual(e.length, 1); assert.deepStrictEqual(e[0].srcs.slice().sort(), ['ShoKudaNik', Z.SRC].sort()); assert.strictEqual(e[0].count, 2, 'у чаті їх два, канал написав про одного'); assert.deepStrictEqual(labs(e[0]).map(x => x.split(',')[0]), ['Покровське'], 'назад до Капулівки маршрут не вертається');
  ch(T, 6, [`${hm()} с. Капулівка`]); e = await on(); assert.strictEqual(e.length, 2, 'канал веде обох — двох і показуємо'); assert.ok(e.every(x => x.count === 1));
  await T.go(1); await T.say('Відбій по шахедам'); assert.strictEqual((await on()).length, 2, 'цілі каналів завершує канал');
  // канал уже дав відбій, а чат веде далі: попередження не зникає
  const U = await make().start(), un = async () => (await U.ev()).filter(x => x.type === 'drone' && x.status === 'active'); ch(U, 5, [`${hm()} с. Покровське`]); await U.pic(3); await U.say('Реактивний над Капулівкою'); assert.strictEqual((await un()).length, 1); await U.go(1); ch(U, 5, [`${hm(-1)} с. Покровське`], true); await U.go(3); await U.say('Кружляє над Капулівкою'); e = await un(); assert.strictEqual(e.length, 1); assert.deepStrictEqual(e[0].srcs, [Z.SRC]);
  await U.go(1); ch(U, 9, [`${hm()} м. Марганець`]); assert.strictEqual((await un()).length, 2, 'далекий шахед — інший');
});
test('«на Дніпропетровщину» з Херсонщини — курс сюди, а не місце; невідома назва перед областю не заважає', async () => {
  const T = load(undefined, { exports: ['homeWay', 'km', 'CRS'] }), a = { lat: 47.4407, lon: 33.9186 }, w = T.homeWay({ label: 'Дніпропетровщини', transit: true }, a); assert.ok(Math.abs(T.km(a, w) - 10) < 0.2); assert.ok(w.lat > a.lat); assert.strictEqual(T.homeWay({ label: 'Дніпропетровщини', transit: true }, { lat: 47.567, lon: 34.396 }).lat, undefined, 'з Нікополя — ніде'); assert.strictEqual(T.homeWay({ label: 'Херсонщини' }, a).lat, undefined);
  const U = await make().start(); await U.pic(3); await U.say('Над Капулівкою'); await U.go(1); await U.say('Далі на Вигадане Село Дніпропетровщина'); assert.match(U.texts().join(), /Транзит в напрямку Дніпропетровщини/); await U.go(1); await U.say('Летить на Капулівку з Херсонщини'); assert.ok(!/напрямку Херсонщини/.test(U.texts().join()));
});
test('розбір шахедів лишається точним: кілька, напрямок, транзитом повз', () => {
  const T = load(undefined, { exports: ['makeRe', 'km', 'norm', 'typeOf', 'countOf', 'MIS'] }), P = Z.places({ rows: T.MIS.list, homes: [A, B], norm: T.norm, makeRe: T.makeRe, km: T.km }), run = L => Z.threats(L.map(([m, text], i) => ({ id: i + 1, t: T0 + m * MIN, text: text === '*' ? '' : text, key: text === '*' ? 'k' : '', re: 0 })), T, P, () => ({ k: 'drone' })).list;
  let x = run([[0, '*'], [0, 'Реактивний летить повз Капулівку'], [1, 'Курс на Дніпропетровщину'], [2, '*'], [2, 'Ще один, теж реактивний'], [3, 'Два пролетіли транзитом']]); assert.ok(x.every(q => q.ty === 'drone' && q.end)); assert.strictEqual(x[0].n, 2); assert.strictEqual(x[0].to.o, 'Дніпропетровщини');
  x = run([[0, '*'], [0, 'Звичайний і реактивний, летять до нас']]); assert.strictEqual(x.length, 1); assert.strictEqual(x[0].n, 2); assert.ok(x[0].pts.length > 0);
});
test('відбій в одному селі не знімає загрозу в іншому, а наліпка «відбій» знімає всі FPV', async () => {
  const T = await make().start(); await T.pic(1); await T.go(3); await T.pic(2); await T.say('Відбій'); let e = await T.ev(); assert.strictEqual(e.filter(x => x.status === 'active').length, 1); assert.match(labs(e.find(x => x.status === 'active'))[0], /^Капулівка/); await T.pic(2); await T.pic(4); e = await T.ev(); assert.ok(e.every(x => x.status === 'ended'));
});
test('оголошення, запитання й розмови цілей не створюють', async () => {
  const T = await make().start(); for (const x of ['Шановні учасники! ' + 'Правила групи: пишіть лише про дрони. '.repeat(6), 'Дрон у Капулівці?', 'https://t.me/+AbCdEf шахед Капулівка', 'Дрони сьогодні не фіксує детектор', 'Капулівка', 'Добрий ранок']) await T.say(x); assert.strictEqual(T.posts.size, 0); assert.strictEqual((await T.ev()).length, 0);
});
test('кожен тип загрози зі складеного рядка читається тим самим типом', () => {
  const T = make(), row = { label: 'Капулівка', short: A }, hm = () => '12:00'; T.ZAKR.load(null);
  for (const ty of Object.keys(Z.MEAN)) { if (/^end|^no$/.test(ty)) continue; for (const n of ty === 'arty' ? [1] : [1, 3]) { const x = Z.compose({ ty, n, pts: [{ r: row, t: T0 }] }, hm); T.ingest(Z.CH, 9, T0, x, 'api'); const tr = T.posts.get(Z.CH + '/9').tracks; assert.strictEqual(tr.length, 1, x); assert.strictEqual(tr[0].type, ty, x); if (ty !== 'recon') assert.strictEqual(tr[0].count, n, x + ' кількість'); assert.strictEqual(tr[0].pts[0].label.split(' ')[0], 'Капулівка'); } }
});
test('виправлений і видалений допис міняють ціль; після перезапуску ціль і підрахунки ті самі', async () => {
  const T = await make().start(); await T.pic(1); const id = await T.say('Відбій'); await T.go(1); assert.strictEqual((await T.ev())[0].status, 'ended'); await T.pic(1); await T.say('Дякую'); await T.go(1); T.msgs = T.msgs.filter(m => m.id !== id); await T.go(1); assert.ok((await T.ev()).some(x => x.status === 'active'));
  await T.go(5); const a = (await T.act('zakr')), ids = [...T.posts.keys()], rec = JSON.parse(JSON.stringify(T.ZAKR.record())), U = make(), prs = JSON.parse(JSON.stringify(T.PR.record())), msgs = T.msgs, t = T0 + 8 * MIN;
  clock.t = t; U.PR.load(prs); U.CACHE_MERGE[U.ZFILE](rec); U.msgs = msgs; await U.go(0); assert.deepStrictEqual([...U.posts.keys()], ids); const b = await U.act('zakr'); assert.deepStrictEqual(b.pl, a.pl); assert.deepStrictEqual(b.pics.map(x => [x.k, x.n]), a.pics.map(x => [x.k, x.n]));
});
test('тихий режим: на карті нічого, список іде лише власникові; показати можна тільки після підписів', async () => {
  const T = await make({ show: false }).start(); await T.pic(1); await T.go(1); await T.say('Біля пошти'); await T.go(3); assert.strictEqual(T.posts.size, 0); assert.strictEqual((await T.ev()).length, 0); const z = await T.act('zakr'); assert.ok(z.un.some(u => u.n === 'Пошта' && u.v === 'Капулівка')); assert.ok(z.pl.some(p => p.n === 'Капулівка')); assert.match(z.last[0].text, /Загроза FPV/);
  await T.ok('zakr.nadislaty'); assert.strictEqual(T.sent.length, 1); assert.strictEqual(T.sent[0][0], 'me'); assert.match(T.sent[0][1], /Пошта: 1, Капулівка/); assert.ok(!T.sent[0][1].includes(TITLE));
  // власник поставив точку: назва розпізнається, а в загальній таблиці її немає
  await T.ok('zakr.misce', { s: 'Пошта', lat: 47.545, lon: 34.23 }); const y = await T.act('zakr'); assert.ok(!y.un.some(u => u.n === 'Пошта')); assert.ok(y.pl.some(p => p.n === 'Пошта, Капулівка')); assert.strictEqual((await T.act('mistsia', { q: 'Пошта, Капулівка' })).list.length, 0); assert.ok(!(await T.act('zakr.misce', { s: 'Далеко', lat: 47.9, lon: 34.9 })).ok);
  const N = await make({ label: false }).start(); const r = await N.act('zakr.pokaz', { v: 1 }); assert.ok(!r.ok); assert.match(r.err, /підпишіть/);
  await T.ok('zakr.pokaz', { v: 1 }); T.refreshEvents(); assert.strictEqual((await T.ev()).length, 1); await T.ok('zakr.pokaz', { v: 0 }); T.refreshEvents(); assert.strictEqual((await T.ev()).length, 0, 'вимкнув — зникло одразу');
});
test('щодня о 20:00 у тихому режимі — один підсумок, і лише коли є нове', async () => {
  const T = await make({ show: false }).start(); await T.pic(1); await T.go(5); assert.strictEqual(T.sent.length, 0); await T.go(8 * 60 + 10); assert.strictEqual(T.sent.length, 1); await T.go(30); assert.strictEqual(T.sent.length, 1); await T.go(24 * 60); assert.strictEqual(T.sent.length, 1, 'нового не було');
});
test('карта в чаті лише читає: жодного вступу, запису чи реакції', async () => {
  const T = await make().start(); await T.pic(1); await T.go(1); await T.go(2); assert.ok(T.calls.every(x => ['GetDialogs', 'getMessages', 'downloadMedia', 'sendMessage'].includes(x))); assert.ok(T.sent.every(x => x[0] === 'me')); const L = (await T.act('zakr.spysok')).list; assert.deepStrictEqual(L.map(x => x.n), [TITLE], 'відкриті канали в списку закритих не потрібні');
});
test('збій читання: у журналі й панелі лише вид помилки, цілі каналів ідуть далі', async () => {
  const T = await make().start(); await T.pic(1); T.fail = Object.assign(new Error(`400: CHANNEL_PRIVATE (${TITLE} ${CHAT})`), { errorMessage: 'CHANNEL_PRIVATE' }); await T.go(1); const z = await T.act('zakr'); assert.strictEqual(z.bad, 'Акаунт карти більше не бачить цього чату'); T.ingest('ShoKudaNik', 5, clock.t, '🔴 Загроза FPV\n🔺 12:01 Острів', 'web'); T.refreshEvents(); assert.strictEqual((await T.ev()).length, 2);
});
test('жодна відкрита адреса не виказує чату: ні назви, ні номера, ні текстів, ні людей, ні картинок', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8'), urls = [...new Set([...src.matchAll(/\bp === '(\/[^']*)'/g)].map(m => m[1]))].filter(u => !/^\/(?:login|gl|osm|old)$/.test(u)); assert.ok(urls.length > 25, 'адреси знайдено: ' + urls.length);
  for (const show of [true, false]) {
    const T = await make({ show }).start(); await T.pic(1); await T.go(1); const id = await T.say(`Над ${RAW} ${PERSON}`); await T.say('Крило ' + RAW, { re: id }); await T.say('Біля пошти'); await T.go(3); await T.pic(2); await T.say('Відбій'); await T.go(3); await T.ok('zakr.misce', { s: 'Пошта', lat: 47.545, lon: 34.23 }); T.refreshEvents(); assert.strictEqual((await T.ev()).length, show ? 2 : 0);
    const bad = [TITLE, '🦩', CHAT, '987654321987', '4242424242', PERSON, RAW, 'Прізвище', 'Набір_наліпок', 'data:image/webp', keyOf(1), 'doc1', 'zakr', 't.me/' + Z.CH, String(id)];
    const all = urls.flatMap(u => [u, u + '?h=72', u + '?h=2&all=1&v=1&z=1&app=1&d=1&key=x']);
    for (const u of all) { let r; try { r = await T.get(u); } catch (e) { r = { body: String(e.message) }; } for (const w of bad) assert.ok(!r.body.includes(w), `${u}: видно «${w}»${show ? '' : ' у тихому режимі'}`); if (!show) assert.ok(!r.body.includes(Z.SRC), u + ': у тихому режимі джерела немає ніде'); }
    const v = JSON.stringify(T.PR.view()); for (const w of bad) assert.ok(!v.includes(w)); assert.ok(!Object.keys(T.HIST).some(k => k.startsWith(Z.CH + '/')), 'у журналі дописів чату немає');
    if (show) for (const e of await T.ev()) { assert.deepStrictEqual(e.srcs, [Z.SRC]); assert.ok((e.links || []).every(l => !l) && !e.link); }
  }
});
// ---- разове налаштування: карта сама вибирає чат і підписує наліпки ----
const cr = require('crypto'), HM = t => new Date(t).toLocaleTimeString('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' });
const seal = (w, L, p = 1) => { const s = cr.randomBytes(16), i = cr.randomBytes(12), c = cr.createCipheriv('aes-256-gcm', cr.scryptSync(w, s, 32, { N: 32768, r: 8, p, maxmem: 67108864 }), i), d = Buffer.concat([c.update(JSON.stringify(L)), c.final()]); return { v: 1, s: s.toString('hex'), i: i.toString('hex'), d: d.toString('hex'), t: c.getAuthTag().toString('hex') }; };
const T1 = Date.UTC(2026, 11, 24, 15, 0), at = (h, m, d = 24) => Date.UTC(2026, 11, d, h - 2, m), LAB = [['fpv', A], ['end', ''], ['fpv', B], ['drone', '', '06:06']];
const NAME = 'vyhadanyi_nabir', SETL = [['no'], ['molniya', A], ['molniya', B], ['endm', A], ['fpv', A], ['end', A], ['arty', A], ['endx', A]], EMO = ['🐢', '🦩', '🦩', '🐢', '🐢', '🍋\uFE0F', '🚲', '🐢'];
const PACK = (o = {}) => ({ className: 'messages.StickerSet', set: { shortName: o.name || 'Vyhadanyi_Nabir', title: 'Набір' }, documents: (o.ord || EMO.map((_, i) => i)).map(i => { const d = doc('n' + i).document; d.attributes[0].alt = EMO[i] || '🐙'; return d; }) }), keyN = i => keyOf('n' + i);
let SN; function auto({ key = '07:07|08:08|09:09', chats, msgs, cfg = {}, can = true, rec = null, pokaz }) {
  const X = { cfg: { ...cfg }, sent: [], asked: [], sets: [], getSet: () => PACK(), can, puts: 0 }, base = load(undefined, { exports: ['MIS', 'makeRe', 'km', 'norm', 'typeOf', 'countOf'] });
  const G = chats.map((c, i) => ({ className: 'Channel', id: '90' + i, title: TITLE + i, megagroup: true, date: c / 1000 })), P = msgs.map(([t, x], i) => ({ id: 500 + i, date: Math.floor(t / 1000), message: typeof x === 'string' ? x : '', media: typeof x === 'number' ? doc(x) : x.set ? doc(x.n, '', x.set) : undefined, peerId: { channelId: '900' } }));
  X.z = Z.create({ pokaz, seal: { ...seal(key, LAB), n: SN ||= seal(NAME, { e: [0, 1, 1, 0, 0, 2, 3, 0], l: SETL }, 8) }, canPut: () => X.can, rest: 0, now: () => T1, cfg: () => X.cfg, rows: () => base.MIS.list, norm: base.norm, makeRe: base.makeRe, typeOf: base.typeOf, countOf: base.countOf, km: base.km, hm: HM, save() { }, log: x => X.sent.push('журнал ' + x), emit() { X.emit = 1; }, send: async x => { X.sent.push(x); },
    put: L => { X.puts++; for (const [k, v] of L) if (v === null) delete X.cfg[k]; else X.cfg[k] = v; setTimeout(() => X.z.changed(), 0); return {}; },
    tg: () => ({ ok: true, lib: { Api: { messages: { GetDialogs, GetStickerSet }, InputPeerEmpty: Empty }, helpers: { returnBigInt: x => x } }, client: { invoke: async r => r instanceof GetStickerSet ? (X.sets.push(String(r.stickerset.id)), X.getSet(r)) : ({ className: 'messages.Dialogs', dialogs: [], chats: G, messages: [], users: [] }), getMessages: async (e, o) => { X.asked.push(e.id); return P.filter(m => !o.offsetId || m.id < o.offsetId).sort((a, b) => b.date - a.date).slice(0, o.limit); }, downloadMedia: async () => Buffer.from('RIFF') } }) });
  X.z.load(rec); X.run = async () => { for (let i = 0; i < 60 && !X.z.mini().auto; i++) { await X.z.sync(); await new Promise(ok => setTimeout(ok, 60)); } await X.z.sync(); await new Promise(ok => setTimeout(ok, 30)); return X; }; return X;
}
const DAY1 = 86400e3, GOOD = [[at(7, 7), 1], [at(7, 9), 'Біля ферми'], [at(8, 8), 2], [at(8, 30), 7], [at(9, 9), 3]];
test('карта сама вибирає чат, куди акаунт прийшов останнім, і підписує наліпки; люди нічого не бачать', async () => {
  const X = await auto({ chats: [T1 - DAY1, T1 - 90 * DAY1], msgs: GOOD }).run(); assert.strictEqual(X.cfg.chat.id, 'c900'); assert.deepStrictEqual(X.cfg['n.' + keyOf(1)], { k: 'fpv', p: A }); assert.deepStrictEqual(X.cfg['n.' + keyOf(2)], { k: 'end' }); assert.deepStrictEqual(X.cfg['n.' + keyOf(3)], { k: 'fpv', p: B });
  assert.ok(!X.cfg['n.' + keyOf(7)], 'про четверту наліпку нічого не сказано'); assert.ok(!X.cfg.show && !X.emit, 'показ вмикає лише власник'); assert.deepStrictEqual([...new Set(X.asked)], ['900'], 'інших чатів карта не читала'); const { on, lab, auto: a } = X.z.mini(); assert.deepStrictEqual([on, lab, a], [true, 3, 1]);
  const m = X.sent.filter(x => !x.startsWith('журнал')); assert.strictEqual(m.length, 1); assert.match(m[0], /сама вибрала.*Наліпки підписано: 3.*тихий режим/s); assert.match(m[0], /Наліпки і їхні смайли:\n.*🦩 FPV, Капулівка/s); assert.match(m[0], /🦩 відбій/); assert.match(m[0], /🦩 без підпису/); assert.ok(!X.sent.filter(x => x.startsWith('журнал')).join().includes('🦩'), 'у журналі смайлів немає'); assert.ok(!X.sent.join().includes(TITLE));
  X.z.drop(); await new Promise(ok => setTimeout(ok, 5)); await X.run(); assert.ok(!X.cfg.chat, 'власник прибрав чат — карта його знову не вибирає');
});
test('показ усім карта вмикає раз і лише для впізнаного чату; вимкнув власник — більше не вмикає', async () => {
  const wait = () => new Promise(ok => setTimeout(ok, 10)), W = { chats: [T1 - DAY1], msgs: [...GOOD, [at(16, 30), 1]], pokaz: true };
  const X = await auto(W).run(); assert.strictEqual(X.cfg.show, 1); assert.ok(X.z.mini().show); assert.ok(X.emit, 'цілі вже на карті');
  X.z.setShow(0); await wait(); await X.run(); assert.ok(!X.cfg.show, 'власник вимкнув'); const Y = await auto({ ...W, cfg: X.cfg, rec: JSON.parse(JSON.stringify(X.z.record())) }).run(); assert.ok(!Y.cfg.show, 'і після перезапуску теж');
  Y.z.drop(); await wait(); await Y.z.pick('c900').catch(() => { }); await wait(); await Y.run(); assert.ok(!Y.cfg.show, 'інший вибір власника сам не показується');
  const R = await auto({ ...W, pokaz: false }).run(), Q = await auto({ ...W, cfg: R.cfg, rec: JSON.parse(JSON.stringify(R.z.record())) }).run(); assert.strictEqual(Q.cfg.show, 1, 'чат уже вибрано до цього: показ вмикається після перезапуску');
  const N = await auto({ ...W, key: '01:01|02:02|03:03' }).run(); assert.ok(!N.cfg.chat && !N.cfg.show, 'чат не впізнано — нічого');
  const L = await auto({ ...W, cfg: R.cfg, rec: JSON.parse(JSON.stringify(R.z.record())), can: false }).run(); assert.ok(!L.cfg.show, 'правки власника ще не прочитано');
});
test('четверту наліпку підписує, якщо її допис ще є і він один такий', async () => {
  let X = await auto({ chats: [T1 - DAY1], msgs: [...GOOD, [at(6, 6, 23), 5]] }).run(); assert.deepStrictEqual(X.cfg['n.' + keyOf(5)], { k: 'drone' }); assert.strictEqual(X.z.mini().lab, 4);
  X = await auto({ chats: [T1 - DAY1], msgs: [...GOOD, [at(6, 6, 23), 5], [at(6, 6), 6]] }).run(); assert.strictEqual(X.z.mini().lab, 3, 'дві різні наліпки о тій самій хвилині: не вгадуємо');
});
test('наліпка шахеда глибоко в чаті: карта читає обидві доби й підписує її раз — з печатки або зі слів після неї', async () => {
  const fill = (n, s = 20000) => Array.from({ length: n }, (_, i) => [at(6, 8) + i * s, 'Дякую']), go = async X => { for (let i = 0; i < 60 && !X.z.mini().deep; i++) { await X.z.sync(); await new Promise(ok => setTimeout(ok, 60)); } await new Promise(ok => setTimeout(ok, 30)); return X; };
  const W = { chats: [T1 - DAY1], msgs: [[at(6, 6, 23), 5], ...fill(260, 10000), ...GOOD] }, X = await go(await (await auto(W)).run()); assert.deepStrictEqual(X.cfg['n.' + keyOf(5)], { k: 'drone' }); assert.strictEqual(X.z.mini().lab, 4); assert.strictEqual(X.z.mini().deep, 1);
  delete X.cfg['n.' + keyOf(5)]; const Y = await go(await auto({ ...W, cfg: X.cfg, rec: JSON.parse(JSON.stringify(X.z.record())) })); assert.ok(!Y.cfg['n.' + keyOf(5)], 'власник зняв підпис — після перезапуску карта його не вертає');
  // час у печатці інший, але одразу після наліпки написали, що це шахед. Старі дописи цілей не вертають
  const V = await go(await (await auto({ ...W, pokaz: true, msgs: [[at(5, 5, 23), 5], [at(5, 6, 23), 'Реактивний повз Капулівку'], ...fill(260, 10000), ...GOOD] })).run()); assert.deepStrictEqual(V.cfg['n.' + keyOf(5)], { k: 'drone' }); assert.ok(!V.emit);
  const N = await go(await (await auto({ chats: [T1 - DAY1], msgs: GOOD })).run()); assert.strictEqual(N.z.mini().deep, 2, 'наліпки шахеда в чаті немає — так і кажемо'); assert.strictEqual(N.z.mini().lab, 3);
});
test('печатку відкриває і день, у якому пів сотні наліпок: сусідні трійки перевіряє першими', async () => {
  const L = seal('09:09|10:10|11:11', [['fpv', A], ['end', ''], ['fpv', B]]), q = Array.from({ length: 50 }, (_, i) => ({ key: 'abca'[i % 4], t: at(12, 0) + i * 9 * MIN })).concat([['a', 7, 5], ['b', 8, 5], ['a', 9, 9], ['b', 10, 10], ['c', 11, 11]].map(([key, h, m]) => ({ key, t: at(h, m) }))); const r = await Z.unseal(L, q, HM, { rest: 0, most: 60 }); assert.deepStrictEqual(r.map(x => x[0]), ['a', 'b', 'c']);
});
test('наліпки з різних днів теж збираються, а підписане власником лишається', async () => {
  const X = await auto({ chats: [T1 - DAY1], msgs: [[at(9, 9, 23), 3], [at(7, 7), 1], [at(8, 8), 2]], cfg: { chat: { id: 'c900', kind: 'група', at: 1 }, ['n.' + keyOf(2)]: { k: 'no' } } }).run(); assert.deepStrictEqual(X.cfg['n.' + keyOf(2)], { k: 'no' }); assert.deepStrictEqual(X.cfg['n.' + keyOf(3)], { k: 'fpv', p: B }); assert.strictEqual(X.z.mini().lab, 3);
});
test('чат не впізнано напевно — карта нічого не читає й каже про це власнику раз', async () => {
  for (const o of [{ chats: [T1 - DAY1], msgs: [[at(7, 7), 1], [at(8, 9), 2], [at(9, 9), 3]] }, { chats: [T1 - DAY1], msgs: [[at(7, 7), 1], [at(8, 8), 1], [at(9, 9), 3]] }, { chats: [T1 - DAY1, T1 - DAY1], msgs: GOOD }, { chats: [T1 - 40 * DAY1], msgs: GOOD }, { chats: [], msgs: GOOD }]) {
    const X = await auto(o).run(); await X.z.sync(); assert.deepStrictEqual(X.cfg, {}); assert.strictEqual(X.z.mini().on, false); assert.strictEqual(X.z.mini().auto, -1); assert.strictEqual(X.sent.filter(x => /не змогла напевно/.test(x)).length, 1); if (o.chats.length !== 1 || o.chats[0] < T1 - 14 * DAY1) assert.deepStrictEqual(X.asked, []); }
});
test('поки правки власника не прочитано, карта сама нічого не вибирає', async () => {
  const X = auto({ chats: [T1 - DAY1], msgs: GOOD, can: false }); for (let i = 0; i < 3; i++) await X.z.sync(); assert.deepStrictEqual(X.cfg, {}); assert.strictEqual(X.z.mini().auto, 0); assert.deepStrictEqual(X.asked, []);
});
test('непідписана наліпка: дописи після неї не пересувають попередню FPV', async () => {
  const T = await make().start(); await T.pic(1); await T.go(1); await T.pic(8); await T.say('Низько йде'); await T.say('Біля ферми'); await T.go(1); const e = (await T.ev()).filter(x => x.status !== 'ended'); assert.strictEqual(e.length, 1); assert.deepStrictEqual(labs(e[0]), ['Капулівка']);
  await T.go(30); await T.pic(8); await T.say('FPV біля ферми'); assert.ok((await T.ev()).some(x => x.status !== 'ended' && x.type === 'fpv' && /^Ферма/.test(labs(x)[0])), 'тип назвали словами — ціль є');
});
// ---- набір наліпок цілком ----
const spin = async (X, f) => { for (let i = 0; i < 60 && !f(); i++) await new Promise(ok => setTimeout(ok, 50)); };
test('новий набір наліпок: першу ж його наліпку карта бачить у чаті, читає весь набір і підписує всі за порядком', async () => {
  const X = await (await auto({ chats: [T1 - DAY1], msgs: [...GOOD, [at(16, 50), { n: 'n1', set: '77' }]] })).run(); await spin(X, () => X.z.mini().nab); assert.strictEqual(X.z.mini().nab, 1); assert.strictEqual(X.z.mini().lab, 3 + SETL.length);
  SETL.forEach(([k, p], i) => assert.deepStrictEqual(X.cfg['n.' + keyN(i)], { k, ...(p ? { p } : {}) })); assert.deepStrictEqual(X.sets, ['77'], 'набір питаємо раз'); assert.ok(!X.sent.join().match(/nabir|77/i), 'ні назви, ні номера набору в журналі');
  // власник змінив підпис — після перезапуску карта його не чіпає й набору вдруге не питає
  X.cfg['n.' + keyN(1)] = { k: 'no' }; delete X.cfg['n.' + keyN(2)]; const Y = await auto({ chats: [T1 - DAY1], msgs: [[at(16, 50), { n: 'n2', set: '77' }]], cfg: X.cfg, rec: JSON.parse(JSON.stringify(X.z.record())) }); for (let i = 0; i < 4; i++) { await Y.z.sync(); await new Promise(ok => setTimeout(ok, 40)); } assert.deepStrictEqual(Y.sets, []); assert.ok(!Y.cfg['n.' + keyN(2)]); assert.strictEqual(Y.z.mini().nab, 1);
});
test('чужий набір, переставлений набір і збій читання: карта не вгадує', async () => {
  const go = async (getSet, f) => { const X = await auto({ chats: [T1 - DAY1], msgs: [...GOOD, [at(16, 50), { n: 'n1', set: '78' }], [at(16, 51), 'Реактивний']] }); X.getSet = getSet; await X.run(); await spin(X, () => f(X.z.mini().nab)); return X; };
  const a = await go(() => PACK({ name: 'Inshyi_nabir' }), n => n === 2); assert.strictEqual(a.z.mini().nab, 2); assert.ok(!a.cfg['n.' + keyN(5)]);
  const b = await go(() => PACK({ ord: [0, 5, 2, 3, 4, 1, 6, 7] }), n => n === 2); assert.ok(!b.cfg['n.' + keyN(5)] && !b.cfg['n.' + keyN(0)], 'порядок інший — підписів немає');
  const c = await go(() => PACK({ ord: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }), n => n === 1); assert.deepStrictEqual(c.cfg['n.' + keyN(7)], { k: 'endx', p: A }, 'нові наліпки в кінці набору не заважають'); assert.ok(!c.cfg['n.' + keyN(8)]); assert.deepStrictEqual(c.cfg['n.' + keyN(1)], { k: 'molniya', p: A }, 'слово після наліпки набору її підпису не міняє');
  const e = await go(() => { throw new Error('TIMEOUT nabir'); }, n => n === -1); assert.strictEqual(e.z.mini().nab, -1); assert.ok(!e.cfg['n.' + keyN(1)]); assert.ok(e.sent.every(x => !/nabir/.test(x)));
});
const setup = async () => { const T = await make().start(); for (const [i, k, p] of [[21, 'molniya', A], [22, 'endm', A], [23, 'end', A], [24, 'arty', A], [25, 'enda', A], [26, 'endx', A], [27, 'arty', B], [28, 'endx', B]]) { clock.t = T0 - 30 * 60 * MIN; await T.pic(i); await T.ok('zakr.nalipka', { k: keyOf(i), m: k, p }); } clock.t = T0; T.TG.at = T0; return T; }, liv = async T => (await T.ev()).filter(e => e.status !== 'ended');
test('крило — це Молнія: своя наліпка, свій відбій, і словом теж', async () => {
  const T = await setup(); await T.pic(21); await T.pic(1); await T.go(1); assert.deepStrictEqual((await liv(T)).map(e => e.type).sort(), ['fpv', 'molniya']);
  await T.pic(23); await T.go(1); assert.deepStrictEqual((await liv(T)).map(e => e.type), ['molniya'], 'відбій FPV Молнію не знімає'); await T.pic(1); await T.go(3); await T.pic(22); await T.go(1); assert.deepStrictEqual((await liv(T)).map(e => e.type), ['fpv'], 'відбій крила не знімає FPV'); await T.pic(4); await T.go(1); assert.deepStrictEqual(await liv(T), []);
  await T.go(30); await T.say('Крило біля ферми'); assert.deepStrictEqual((await liv(T)).map(e => [e.type, labs(e)[0].split(',')[0]]), [['molniya', 'Ферма']]); await T.pic(4); await T.go(1); assert.deepStrictEqual(await liv(T), [], 'наліпка «відбій FPV» без села знімає й крило');
});
test('відбій дістає ціль увесь час, поки її видно на карті', async () => {
  const T = await setup(); await T.pic(21); await T.go(30); assert.deepStrictEqual((await liv(T)).map(e => e.type), ['molniya']); await T.pic(22); await T.go(1); assert.deepStrictEqual(await liv(T), []); await T.go(30); await T.pic(21); await T.go(30); await T.say('Відбій'); await T.go(1); assert.deepStrictEqual(await liv(T), []);
});
test('артилерія: попередження із зоною навколо села; дописи про дрон її не рухають, відбій у неї свій', async () => {
  const T = await setup(); await T.pic(1); await T.go(2); await T.pic(24); await T.say('Біля кладовища'); await T.go(1); let L = await liv(T); const a = L.find(e => e.type === 'arty'), f = L.find(e => e.type === 'fpv'); assert.strictEqual(L.length, 2); assert.strictEqual(a.pot, 1, 'обстрілу ще немає'); assert.deepStrictEqual(labs(a), ['Капулівка']); assert.ok(labs(f).some(x => /^кладовище/i.test(x)), 'короткий допис — про FPV'); assert.ok(!a.course && !a.toward);
  await T.go(3); await T.pic(24); await T.go(1); assert.strictEqual((await liv(T)).filter(e => e.type === 'arty').length, 1, 'та сама наліпка — те саме попередження'); await T.pic(4); await T.go(1); assert.deepStrictEqual((await liv(T)).map(e => e.type), ['arty'], 'відбій FPV артилерії не знімає');
  await T.pic(27); await T.go(1); await T.pic(25); await T.go(1); assert.deepStrictEqual((await liv(T)).map(e => labs(e)[0]), ['Покровське'], 'відбій — лише для свого села'); await T.say('Відбій артилерії'); await T.go(1); assert.deepStrictEqual(await liv(T), []);
  await T.go(10); await T.say('Працює артилерія'); await T.say('Обстріл біля ферми'); await T.go(1); assert.deepStrictEqual(await liv(T), [], 'про обстріл словами карта з чату не пише');
});
test('відбій по всіх загрозах знімає все у своєму селі й нічого в сусідньому', async () => {
  const T = await setup(); await T.pic(1); await T.pic(21); await T.pic(24); await T.pic(3); await T.say('Реактивний над Капулівкою'); await T.pic(2); await T.go(1); assert.strictEqual((await liv(T)).length, 5); await T.pic(26); await T.go(1); assert.deepStrictEqual((await liv(T)).map(e => labs(e)[0]), ['Покровське']); await T.pic(28); await T.go(1); assert.deepStrictEqual(await liv(T), []);
});
test('загроза каналу без місця й обстріл деінде не губляться через цілі чату', async () => {
  const T = await setup(), feed = (id, x) => { T.ingest('kanal', id, clock.t, x, 'api'); T.refreshEvents(); }; await T.pic(1); await T.pic(24); await T.go(1); feed(1, '🔴 Загроза FPV'); feed(2, '🟠 Увага! Потенційна загроза застосування ворожої артилерії!'); const L = await liv(T); assert.strictEqual(L.filter(e => e.type === 'fpv').length, 2); assert.strictEqual(L.filter(e => e.type === 'arty').length, 2); assert.ok(L.every(e => e.srcs.length === 1));
  await T.go(2); feed(3, '🔴 Артобстріл\n🔺 м. Марганець'); assert.ok((await liv(T)).some(e => e.pot && labs(e)[0] === 'Капулівка'), 'обстріл в іншому місті попередження для села не прибирає');
});
test('ознак чату в репозиторії немає: печатка — лише шифр', () => {
  const L = JSON.parse(fs.readFileSync(path.join(ROOT, 'pechatka.json'), 'utf8')); assert.match(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8'), /^!pechatka\.json$/m, 'файл доїжджає до сервера разом із кодом'); assert.deepStrictEqual(Object.keys(L), ['v', 's', 'i', 'd', 't', 'n']); assert.deepStrictEqual(Object.keys(L.n), ['v', 's', 'i', 'd', 't']); for (const k of ['s', 'i', 'd', 't']) for (const x of [L, L.n]) assert.match(x[k], /^[0-9a-f]+$/); assert.deepStrictEqual([L.d.length, L.n.d.length], [512, 3072], 'довжина не залежить від змісту');
});
test('у репозиторії немає ні посилань-запрошень, ні номерів закритих чатів', () => {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(f => f.name === '.git' || f.name === 'node_modules' ? [] : f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]);
  for (const f of walk(ROOT)) { if (!/\.(js|json|md|csv|html|css)$/.test(f) || f.endsWith('zakryti.test.js') || fs.statSync(f).size > 5e6) continue; const s = fs.readFileSync(f, 'utf8'); assert.ok(!/t\.me\/(?:\+|joinchat\/)[\w-]{8,}/.test(s), f); assert.ok(!/-100\d{10}/.test(s), f); }
});
test('екран панелі: наліпки, назви й вимикач на місці, кожна кнопка щось робить', async () => {
  const red = fs.readFileSync(path.join(ROOT, 'adminka', 'redaktor.js'), 'utf8'), a = red.indexOf('let ZK = null'), code = red.slice(a, red.indexOf('SCR.perem = ', a)); assert.ok(a > 0 && code.length > 1000);
  const T = await make({ show: false }).start(); await T.pic(9); await T.pic(1); await T.go(1); await T.say('Біля пошти'); await T.go(3); const calls = [], one = n => red.match(new RegExp('^const ' + n + ' = .*;$', 'm'))[0];
  const box = new Function('api', 'save', 'esc', 'plural', 'hm', 'dm', 'T', 'draw', 'go', 'back', 'toast', 'confirm', 'prompt', 'pick', 'show', 'f', 'CH', 'DO', 'SCR', one('opt') + one('li') + one('sw') + code + ';return { SCR, DO, CH };');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), F = {}, { SCR, DO, CH } = box(async (x, b) => { const r = await T.act(x, b); if (!r.ok) throw new Error(r.err); return r; }, (x, b) => { calls.push([x, b]); }, esc, (n, x) => x, () => '12:00', () => '24.12, 12:00', {}, () => { }, n => calls.push(['go', n]), () => { }, x => calls.push(['toast', x]), () => true, (q, d) => d, async () => ({ lat: 47.545, lon: 34.23 }), () => { }, n => F[n], {}, {}, {});
  const h = await SCR.zakr.f(); assert.ok(h.includes('без підпису 1')); assert.ok(h.includes('Пошта')); assert.ok(h.includes('Тихий режим')); assert.ok(h.includes('data:image/webp;base64,') || h.includes('картинка ще вантажиться')); assert.strictEqual((h.match(/<div/g) || []).length, (h.match(/<\/div>/g) || []).length);
  for (const [, k, n] of h.matchAll(/data-(do|ch)="(\w+)"/g)) assert.ok((k === 'do' ? DO : CH)[n], n); await DO.zT(0); assert.deepStrictEqual(calls.pop(), ['zakr.misce', { s: 'Пошта', lat: 47.545, lon: 34.23 }]); F['zm' + keyOf(9)] = 'fpv'; F['zp' + keyOf(9)] = B; CH.zN(keyOf(9)); assert.deepStrictEqual(calls.pop(), ['zakr.nalipka', { k: keyOf(9), m: 'fpv', p: B }]);
  await DO.zL(); assert.deepStrictEqual(calls.pop(), ['go', 'zakrL']); assert.ok((await SCR.zakrL.f()).includes(TITLE)); await T.ok('zakr.prybraty'); assert.ok((await SCR.zakr.f()).includes('Вибрати чат'));
});
