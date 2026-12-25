'use strict';
// Перевіряльник карти: чи ловить помилки, що вже траплялись, чи мовчить на справній карті, і чи цілі каналу не ховаються одна за одною.
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { load } = require('./harness'), PV = require('../perevirka');
const clock = { t: 0 };
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const GZ = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gz-margantsi.json'), 'utf8'));
const HTML = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const K = (h, m, s = 0) => Date.UTC(2026, 11, 23, h - 2, m, s);
const mk = () => { const T = load(undefined, { Date: FakeDate, exports: ['ingest', 'compile', 'events', 'refreshEvents', 'posts', 'transitCourse', 'konState', 'isThPlace', 'netsUnres', 'konTell', 'FEED'] }); T.compile({ admins: [], ...GZ }); return T; };
const S = (T, id, h, m, s, text, ch = 'ShoKudaNik') => { clock.t = K(h, m, s) + 2000; T.ingest(ch, id, K(h, m, s), text, 'api'); };
const act = T => T.events().filter(e => e.status !== 'ended' && ['fpv', 'drone'].includes(e.type));
const has = (e, id) => (e.mem || []).some(x => x.startsWith('ShoKudaNik/' + id + '#'));

test('нова FPV не ховається за попередньою, яка щойно впала (пост 220848, 23.12)', () => {
  const T = mk();
  S(T, 220847, 15, 44, 11, '🔴 Загроза FPV\n🔺 15:44 Добра Надія\n◻️ 15:42 с. Іллінка\n◻️ 15:41 Марганецька МТГ');
  S(T, 220848, 15, 44, 46, '🔴 Загроза FPV\n🔺 15:44 Марганецька МТГ');
  T.posts.delete('ShoKudaNik/220847');
  S(T, 220849, 15, 45, 39, '🟢 Загроза FPV\n◻️ 15:45 Впав з детонацією\n◻️ 15:44 Добра Надія\n◻️ 15:42 с. Іллінка\n◻️ 15:41 Марганецька МТГ');
  const a = act(T); assert.strictEqual(a.length, 1); assert.ok(has(a[0], 220848), 'канал ще веде другу FPV — вона має бути активною');
  assert.ok(!has(a[0], 220849));
});

test('дві активні FPV з одного села в ту саму хвилину лишаються двома (пости 220489 і 220491, 23.12)', () => {
  const T = mk();
  S(T, 220489, 9, 29, 13, '🔴 Загроза FPV\n🔺 09:29 с. Іллінка\n◻️ 09:12 Марганецька МТГ');
  S(T, 220491, 9, 29, 41, '🔴 Загроза FPV\n🔺 09:30 Добра Надія\n◻️ 09:29 с. Іллінка\n◻️ 09:29 Марганецька МТГ');
  for (const dt of [5000, 60000, 150000]) { clock.t = K(9, 29, 41) + dt; assert.strictEqual(act(T).length, 2, 'через ' + dt / 1000 + ' с'); }
});

test('друга ціль з невідомим місцем не зникає в першій', () => {
  const T = mk();
  S(T, 1, 12, 5, 0, '🔴 Загроза FPV\n🔺 12:05 с. Іллінка\n◻️ 12:04 Марганецька МТГ');
  S(T, 2, 12, 6, 0, '🔴 Загроза FPV\n🔺 12:06 Зюзюкинський хутір');
  S(T, 902, 12, 6, 1, '🔴 Загроза FPV\n🔺 12:06 Зюзюкинський хутір', 'warningNK');   // дзеркало — до своєї цілі, а не до сусідньої й не третьою
  assert.strictEqual(act(T).length, 2);
});

test('оновлення тієї самої цілі не роздвоює її, навіть коли канал виправив хвилину в одному рядку', () => {
  const T = mk();
  S(T, 10, 12, 9, 0, '🔴 Загроза FPV\n🔺 12:09 с. Іллінка\n◻️ 12:07 Марганецька МТГ');
  S(T, 11, 12, 10, 0, '🔴 Загроза FPV\n🔺 12:10 Добра Надія\n◻️ 12:08 с. Іллінка\n◻️ 12:07 Марганецька МТГ');
  assert.strictEqual(act(T).length, 1);
});

test('нитки: дзеркало йде до цілі з тим самим текстом; кінець у дзеркалі завершує ціль', () => {
  const p = (t, text) => ({ t, seen: t, text }), now = K(12, 12);
  const R = PV.threads([['A/1', p(K(12, 5), '🔴 Загроза FPV\n🔺 12:05 Нікополь')], ['A/2', p(K(12, 7), '🔴 Загроза FPV\n🔺 12:07 Нікополь')], ['A/3', p(K(12, 8), '🔴 Загроза FPV\n🔺 12:08 Нікополь')], ['B/9', p(K(12, 7), '🔴 Загроза FPV\n🔺 12:07 Нікополь')], ['B/10', p(K(12, 9), '🟢 Загроза FPV\n◻️ 12:09 Впав\n◻️ 12:05 Нікополь')]], now);
  assert.strictEqual(R.main, 'A'); assert.strictEqual(R.of.get('B/9'), R.of.get('A/2')); assert.notStrictEqual(R.of.get('A/1'), R.of.get('A/2'));
  assert.ok(!R.live.has(R.of.get('A/1')), 'дзеркало написало, що перша впала'); assert.ok(R.live.has(R.of.get('A/2')) && R.live.has(R.of.get('A/3')));
});

// ---------- Правила на помилках, що вже були ----------
const rowTime = (hm, t) => { const d = new Date(t + 2 * 3600e3); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), +hm.slice(0, 2), +hm.slice(3, 5)) - 2 * 3600e3; };
const C = PV.create({ html: HTML, log: m => { throw new Error(m); } });
const P = (id, h, m, text, dbg) => ({ key: 'ShoKudaNik/' + id, ch: 'ShoKudaNik', id, t: K(h, m), seen: K(h, m), text, dbg });
const Q = (label, lat, lon, h, m, acc = 'село') => ({ label, lat, lon, acc, t: K(h, m) + 100 });
const E = (type, pts, mem, x = {}) => ({ id: mem[0] + '#0', type, status: 'active', count: 1, pts, t: pts[pts.length - 1].t, mem: mem.map(k => k + '#0'), ...x });
const codes = (now, evs, posts, x) => C.check({ now, evs, posts, rowTime, main: 'ShoKudaNik', ...x }).map(i => i.code);

test('рух рахує код самої сторінки: якщо його перейменують, перевірка про це скаже', () => assert.ok(C.motion));
test('перший рядок лише з громадою чи «Нікополь» — не хибне «значок не рухається: AREAS is not defined» (живі №64 і №66, 25.12)', () => {
  for (const [id, x] of [[221329, 'Марганецька МТГ'], [221330, 'Нікополь'], [221331, 'Червоногр. СТГ']]) {
    const T = mk(); S(T, id, 21, 40, 5, '🔴 Загроза FPV\n🔺 21:40 ' + x); T.refreshEvents(); clock.t += 60000; T.refreshEvents(); const k = T.konState();
    assert.strictEqual(act(T).length, 1, x); assert.ok(k.runs >= 1); assert.ok(!k.log.some(q => q.code === 'stoit'), x + ': ' + JSON.stringify(k.log)); }
});

test('усе, що потрібно коду руху зі сторінки, у перевіряльника є (26.12: «значок не рухається: genPl is not defined» на живій карті)', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'index.html'), 'utf8'), top = new Set();
  for (const m of html.matchAll(/^(?:async )?(?:function|const|let|var)\s+([\w$]+)/gm)) top.add(m[1]);
  const body = n => { const i = html.indexOf('function ' + n + '('); assert.ok(i >= 0, n); let d = 0; for (let k = html.indexOf('{', html.indexOf(')', i)); k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && !--d) return html.slice(i, k + 1); } };
  const bare = s => s.replace(/\/\/[^\n]*/g, '').replace(/'(?:[^'\\\n]|\\.)*'/g, "''"), seen = new Set(), STUB = ['predict', 'shortPl'], go = n => { if (seen.has(n) || STUB.includes(n)) return; seen.add(n); if (!html.includes('function ' + n + '(')) return; const b = bare(body(n)), own = new Set([...(b.match(/^function [\w$]+\(([^)]*)\)/) || ['', ''])[1].split(',').map(x => x.trim().split('=')[0]), ...[...b.matchAll(/(?:\(([\w$, ]*)\)|([\w$]+))=>/g)].flatMap(m => (m[1] ?? m[2]).split(',').map(x => x.trim())), ...[...b.matchAll(/(?:let|const|var|,)\s*([\w$]+)\s*=/g)].map(m => m[1])]);
    for (const m of b.matchAll(/(?<![.\w$])([A-Za-z_$][\w$]*)(?!\s*:(?!:))/g)) if (m[1] !== '$' && top.has(m[1]) && !own.has(m[1])) { assert.ok(C.mot.has(m[1]), n + ' на сторінці бере ' + m[1] + ', а перевіряльник його не має'); go(m[1]); } };
  go('motOf'); go('motPos'); assert.ok(seen.size > 15 && seen.has('genPl') && seen.has('areaNear'), [...seen].join());
});
test('громади з межами й нашим берегом: перший рядок, посеред маршруту, шахед — жодного «не рухається»', () => {
  const AR = {}; for (const [k, a, b] of [['Марганецька МТГ', 34.55, 34.75], ['Нікопольська МТГ', 34.3, 34.5], ['Червоногригорівська СТГ', 34.45, 34.6]]) AR[k] = [[[47.6, a], [47.6, b], [47.75, b], [47.75, a], [47.6, a]]];
  C.mot.areas(AR); C.mot.clock.t = K(15, 33);
  for (const type of ['fpv', 'drone']) for (const [lab, area] of [['Марганецька МТГ — від ЛБЗ', 'Марганецька МТГ'], ['Нікополь — від ЛБЗ', ''], ['Червоногригорівська СТГ — над водосховищем', 'Червоногригорівська СТГ']]) for (const sh of [null, { lat: 47.58, lon: 34.6 }]) {
    const p = { ...Q(lab, 47.54, 34.6, 15, 31, 'водосховище'), area, ...(sh ? { shore: sh } : {}) }, g = C.mot.of(E(type, [p], ['ShoKudaNik/1'])); assert.ok(g, lab); const a = g.at(K(15, 33)), b = g.at(K(15, 34)); assert.ok(Math.hypot(a.lat - b.lat, a.lon - b.lon) > 1e-4, type + ' ' + lab + ' стоїть'); }
});

test('дві FPV в одній цілі (№101, пости 220832 і 220833)', () => {
  const posts = [P(220832, 15, 25, '🔴 Загроза FPV\n🔺 15:25 Марганецька МТГ'), P(220833, 15, 30, '🔴 Загроза FPV\n🔺 15:30 Марганецька МТГ')];
  const e = E('fpv', [Q('Марганецька МТГ', 47.55, 34.65, 15, 25, 'громада')], ['ShoKudaNik/220832', 'ShoKudaNik/220833']);
  assert.ok(codes(K(15, 33), [e], posts).includes('zlyto'));
});

test('ціль каналу завершена або загублена на карті', () => {
  const posts = [P(5, 15, 44, '🔴 Загроза FPV\n🔺 15:44 с. Іллінка')], e = E('fpv', [Q('Іллінка', 47.60, 34.56, 15, 44)], ['ShoKudaNik/5']);
  assert.deepStrictEqual(codes(K(15, 46), [e], posts), []);
  assert.deepStrictEqual(codes(K(15, 46), [{ ...e, status: 'ended' }], posts), ['zavershena']);
  assert.deepStrictEqual(codes(K(15, 46), [], posts), ['zahubleno']);
});

test('шахед з прямим польотом, показаний переліком місць, стоїть (№105)', () => {
  const text = '🔴 Загроза шахедів\n🔺 16:58 с. Стрюківка\n◻️ 16:55 с. Мирове\n◻️ 16:52 с. Настасівка';
  const pts = [Q('Настасівка', 47.80, 34.20, 16, 52), Q('Мирове', 47.75, 34.45, 16, 55), Q('Стрюківка', 47.68, 34.80, 16, 58)];
  const posts = [P(7, 16, 58, text)];
  assert.ok(codes(K(16, 59), [E('drone', pts, ['ShoKudaNik/7'], { scatter: true })], posts).includes('marshrut'));
  assert.deepStrictEqual(codes(K(16, 59), [E('drone', pts, ['ShoKudaNik/7'])], posts), []);
});

test('надто швидкий рух (№144) і назва, прочитана не так: «Грушівка (Ленінське)» ≠ Іллінка', () => {
  const pts = [Q('Нікополь', 47.57, 34.40, 23, 40, 'місто'), Q('Грушівка', 47.75, 33.95, 23, 49)];
  const go = v => ({ course: { src: 'transit', transit: true, toward: 'Херсонщину', path: [[47.75, 33.95], [47.2, 33.0]], brg: 230, v, at: K(23, 49), until: K(23, 59) + 3600e3, km: 90 } });
  const posts = x => [P(9, 23, 49, '🔴 Загроза шахедів\n🔺 23:49 с. Грушівка (Ленінське)\n◻️ 23:40 Нікополь', [['🔺 23:49 с. Грушівка (Ленінське)', '→ ' + x + ' (село)']])];
  assert.ok(codes(K(23, 50), [E('drone', pts, ['ShoKudaNik/9'], go(400))], posts('Грушівка')).includes('shvydko'));
  assert.ok(!codes(K(23, 50), [E('drone', pts, ['ShoKudaNik/9'], go(180))], posts('Грушівка')).includes('shvydko'));
  assert.ok(codes(K(23, 50), [E('drone', pts, ['ShoKudaNik/9'], go(180))], posts('Іллінка')).includes('nazva'));
  assert.ok(PV.sameName('с. Грушівка (Іллінка)', 'Іллінка')); assert.ok(PV.sameName('СШ №3', 'Школа №3, Нікополь')); assert.ok(!PV.sameName('СШ №5', 'Школа №3, Нікополь'));
});

test('«Знешкоджено» — не місце; «напрямок НПТЗ» — теж', () => {
  assert.deepStrictEqual(codes(K(12, 0), [], [], { names: ['Знешкоджено', 'Чистопіль', 'Покров'] }), ['status']);
  const T = mk(); assert.ok(!T.isThPlace('Напрямок НПТЗ') && !T.isThPlace('Знешкоджено') && T.isThPlace('Чистопіль'));
});

test('точка, якої немає в дописах цілі, і місце, про яке карта мовчить', () => {
  const posts = [P(12, 12, 9, '🔴 Загроза FPV\n🔺 12:09 с. Іллінка\n◻️ 12:07 Марганецька МТГ')], a = Q('Іллінка', 47.60, 34.56, 12, 9);
  assert.ok(codes(K(12, 10), [E('fpv', [a, Q('Новокам’янка', 47.62, 34.60, 12, 9)], ['ShoKudaNik/12'])], posts).includes('chuzha'));
  assert.deepStrictEqual(codes(K(12, 10), [E('fpv', [Q('Марганецька МТГ', 47.55, 34.65, 12, 7, 'громада')], ['ShoKudaNik/12'])], posts), ['movchky']);
  assert.deepStrictEqual(codes(K(12, 10), [E('fpv', [Q('Марганецька МТГ', 47.55, 34.65, 12, 7, 'громада')], ['ShoKudaNik/12'], { hint: { txt: 'с. Іллінка', t: K(12, 9) } })], posts), [], 'карта сказала, що не знає місця');
});

test('журнал: коротка розбіжність, поки надходять дописи, — не помилка', () => {
  const J = PV.journal(10, 20000), x = [{ code: 'zlyto', id: 'a', posts: ['1', '2'], why: '' }];
  assert.strictEqual(J.note(x, 1000).length, 0); assert.strictEqual(J.note([], 20000).length, 0); assert.strictEqual(J.state().log.length, 0);
  J.note(x, 40000); assert.strictEqual(J.note(x, 61000).length, 1); assert.strictEqual(J.note(x, 63000).length, 0); assert.strictEqual(J.state().n.zlyto, 1);
});

test('на сервері: перевіряльник працює після кожного оновлення й на справній карті мовчить; транзит шахеда не швидше 180 км/год', () => {
  const T = mk();
  S(T, 21, 12, 5, 0, '🔴 Загроза FPV\n🔺 12:05 с. Іллінка\n◻️ 12:04 Марганецька МТГ'); T.refreshEvents();
  for (let i = 1; i < 12; i++) { clock.t = K(12, 5) + 2000 + i * 6000; T.refreshEvents(); }
  const s = T.konState(); assert.ok(s.runs >= 10); assert.deepStrictEqual([...s.log].map(x => x.code + ' ' + x.why), []);
  const c = T.transitCourse({ type: 'drone', status: 'active', pts: [Q('Мирове', 47.62, 34.70, 12, 5)], toward: { transit: true, far: 'zp', label: 'Запоріжжя', t: K(12, 6) } }, K(12, 7)); if (c) assert.ok(c.v <= 180);
});

test('повідомлення власнику в «Збережені»: за вимикачем, не одразу після запуску, один вид помилки не частіше разу на годину', () => {
  clock.t = K(11, 0); const T = mk(), x = { code: 'zlyto', sev: 3, id: 'ShoKudaNik/1#0', why: 'дві загрози каналу злито в одну ціль', t0: K(12, 0) };
  assert.strictEqual(require('../perevirka.json').telegram, true, 'власник вибрав писати йому в Telegram (23.12)');
  T.konTell([x], K(12, 1), false); T.konTell([x], K(11, 2), true); assert.strictEqual(T.FEED.queue.length, 0, 'вимкнено або щойно запустились');
  T.konTell([x], K(12, 1), true); T.konTell([x], K(12, 30), true); assert.strictEqual(T.FEED.queue.length, 1); T.konTell([x], K(13, 2), true); assert.strictEqual(T.FEED.queue.length, 2);
  T.konTell([{ ...x, code: 'zlyto0', sev: 1 }], K(13, 3), true); assert.strictEqual(T.FEED.queue.length, 2); assert.ok(/t\.me\/ShoKudaNik\/1$/.test(T.FEED.queue[0].msg));
});
