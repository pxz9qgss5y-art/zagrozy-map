'use strict';
// Той самий бот на Cloudflare (bot/cloudflare/worker.js): справжній файл, замість D1 — sqlite, замість Telegram — підставний.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), { createHash } = require('crypto'), { DatabaseSync } = require('node:sqlite');
const FILE = path.join(__dirname, '..', 'bot', 'cloudflare', 'worker.js'), TOK = '1:проба', KEY = createHash('sha256').update('hook:' + TOK).digest('hex'), realF = globalThis.fetch;
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cf-')), 'w.mjs'); fs.copyFileSync(FILE, tmp); let X, W, up = 0; console.error = () => { };
const D1 = db => ({ prepare: s => { const o = { a: [], bind(...a) { o.a = a; return o; }, run: async () => { await null; return { meta: { changes: Number(db.prepare(s).run(...o.a).changes) } }; }, first: async () => { await null; return db.prepare(s).get(...o.a) || null; } }; return o; } });
test.beforeEach(async () => {
  X = { msgs: new Map(), id: 100, calls: [], hook: '', fail: null, db: new DatabaseSync(':memory:') }; X.env = { DB: D1(X.db), BOT_TOKEN: TOK }; X.db.exec('CREATE TABLE m(k TEXT PRIMARY KEY, v TEXT NOT NULL, x INTEGER) WITHOUT ROWID');
  globalThis.fetch = async (u, o) => {
    if (/cloudflare-dns/.test(u)) { assert.match(String(u), /name=b\.example$/); return new Response(JSON.stringify({ Answer: [{ type: 5, data: 'x.' }, { type: 1, data: '104.16.0.1' }] })); }
    const m = String(u).split('/').pop(), p = JSON.parse(o.body), J = r => new Response(JSON.stringify(r)), bad = (c, d, q) => J({ ok: false, error_code: c, description: d, parameters: q }); X.calls.push([m, p]); const e = X.fail && X.fail(m, p); if (e === 'net') throw new Error('fetch failed ' + u); if (e) return bad(...e);
    if (m === 'getWebhookInfo') return J({ ok: true, result: { url: X.hook } }); if (m === 'setWebhook') { X.hook = p.url; X.key = p.secret_token; }
    if (m === 'sendMessage') { X.msgs.set(++X.id, { c: p.chat_id, text: p.text, k: p.reply_markup }); return J({ ok: true, result: { message_id: X.id } }); }
    if (m === 'editMessageText') { const q = X.msgs.get(p.message_id); if (!q) return bad(400, 'message to edit not found'); q.text = p.text; } if (m === 'deleteMessage' && !X.msgs.delete(p.message_id)) return bad(400, 'not found'); return J({ ok: true, result: true });
  };
  W ||= (await import('file://' + tmp)).default; X.get = async (p = '/', env = X.env) => { const r = await W.fetch(new Request('https://b.example' + p), env, { waitUntil() { } }); return [r.status, await r.text()]; };
  X.post = async (o, key = KEY, id) => (await W.fetch(new Request('https://b.example/tg', { method: 'POST', headers: { 'x-telegram-bot-api-secret-token': key }, body: JSON.stringify({ update_id: id || ++up, ...o }) }), X.env, { waitUntil() { } })).status;
  X.tap = (d, id) => { if (!X.msgs.has(1)) X.msgs.set(1, { c: 5, text: '', k: 1 }); return X.post({ callback_query: { id: 'q', from: { id: 5 }, data: d, message: { message_id: 1, chat: { id: 5, type: 'private' } } } }, KEY, id); }; X.posts = () => [...X.msgs.values()].filter(q => !q.k).map(q => q.text.replace(/<\/?b>|\d\d:\d\d /g, ''));
});
test.after(() => { globalThis.fetch = realF; fs.rmSync(path.dirname(tmp), { recursive: true, force: true }); });

test('worker.js складено з теперішнього коду бота', () => assert.strictEqual(fs.readFileSync(FILE, 'utf8'), require('../bot/cloudflare/build.js')()));
test('без бази чи токена каже, чого бракує, а адреса сама з\'єднує бота з Telegram один раз', async () => {
  assert.match((await X.get('/', { BOT_TOKEN: TOK }))[1], /D1/); assert.match((await X.get('/', { DB: X.env.DB }))[1], /BOT_TOKEN/); assert.match((await X.get())[1], /з'єднано/); assert.strictEqual(X.hook, 'https://b.example/tg'); assert.strictEqual(X.key, KEY); assert.match((await X.get())[1], /працює/); assert.strictEqual(X.calls.filter(c => c[0] === 'setWebhook').length, 1); assert.strictEqual((await X.get('/tg'))[0], 404);
});
test('нову адресу Telegram ще не знаходить: підказуємо IP', async () => { X.fail = (m, p) => m === 'setWebhook' && !p.ip_address ? [400, 'Bad Request: bad webhook: Failed to resolve host: Temporary failure in name resolution'] : null; assert.match((await X.get())[1], /з'єднано/); assert.strictEqual(X.calls.pop()[1].ip_address, '104.16.0.1'); });
test('чужий запит без ключа нічого не робить, токен у відповідях не показуємо', async () => {
  for (const k of ['', 'x', TOK]) assert.strictEqual(await X.post({ message: {} }, k === TOK ? 'y' : k), 403); assert.strictEqual(X.calls.length, 0); X.fail = () => 'net'; const [s, t] = await X.get(); assert.strictEqual(s, 500); assert.ok(!t.includes(TOK) && !t.includes('api.telegram')); X.fail = () => [401, 'Unauthorized']; assert.match((await X.get())[1], /не прийняв токен/);
});
test('проба: новий допис, старий стерто, зелений кінець; повторний запит не дублює; лише особиста розмова', async () => {
  await X.tap('n:fpv:0'); await X.tap('p:1:1', 9001); await X.tap('p:1:1', 9001); assert.deepStrictEqual(X.posts(), ['🔴 Загроза FPV\n🔺 с. Осокорівка\n◻️ сел. Нововоронцовка']); await X.tap('x:1:1'); assert.deepStrictEqual(X.posts(), ['🟢 Загроза FPV\n◻️ Сигнал зник\n◻️ с. Осокорівка\n◻️ сел. Нововоронцовка']); assert.ok(X.calls.every(c => c[1].chat_id === undefined || String(c[1].chat_id) === '5'));
});
test('водночас: жодне натискання не губиться', async () => { await X.tap('n:fpv:0'); await Promise.all([1, 2, 3, 4, 5, 6].map(i => X.tap('p:1:' + i))); await X.tap('m'); assert.strictEqual(X.posts().length, 1); assert.strictEqual(X.posts()[0].split('\n').length, 8); });
test('Telegram просить зачекати або збоїть: допис усе одно виходить', async () => { let n = 0; X.fail = m => m === 'sendMessage' && !n++ ? [429, 'Too Many Requests', { retry_after: 1 }] : null; await X.tap('n:fpv:0'); assert.strictEqual(X.posts().length, 1); n = 0; X.fail = m => m === 'sendMessage' && n++ < 2 ? 'net' : null; await X.tap('p:1:1'); assert.strictEqual(X.posts().length, 1); assert.match(X.posts()[0], /Осокорівка/); });
