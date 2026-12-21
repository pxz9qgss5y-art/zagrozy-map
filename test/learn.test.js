'use strict';
// Лічильники навчання (переходи «після A летять у B») не мають рости вдруге після перезапуску сервера.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');

const T0 = Date.UTC(2026, 11, 21, 18, 0);
// ціль, що пролетіла 4 місцями (кожне ~3 км, ~1 хв) — достатньо, щоб навчання її врахувало
const route = (id, t0 = T0, names = ['aaa', 'bbb', 'ccc', 'ddd']) => ({ id, type: 'drone', t: t0, pts: names.map((nm, i) => ({ nm, label: nm, acc: 'село', lat: 47.4 + i * 0.027, lon: 34.3, t: t0 + i * 60000 })) });
const ab = T => (T.LEARN.trans.aaa || {}).bbb || 0;
const clone = o => JSON.parse(JSON.stringify(o));

test('повторний розбір тих самих цілей не додає переходів', () => {
  const T = load();
  T.learnFrom([route('x')]); T.learnFrom([route('x')]); T.learnFrom([route('інший-id')]);   // той самий переліт під іншим id (дзеркало, інший перший допис)
  assert.strictEqual(ab(T), 1);
});

test('перезапуск: збережене читається після того, як сервер уже перечитав канали — не вдвічі', () => {
  const A = load(); A.learnFrom([route('x')]); const saved = clone(A.LEARN);
  const B = load();                       // новий запуск: канали перечитано раніше, ніж прийшов learn.json з Telegram
  B.learnFrom([route('x')]);
  B.CACHE_MERGE[B.LFILE](saved);
  assert.strictEqual(ab(B), 1, 'перехід рахується один раз');
  assert.strictEqual(B.LEARN.names.aaa[0].n, 1, 'підтвердження місця — теж один раз');
  B.learnFrom([route('x')]);
  assert.strictEqual(ab(B), 1, 'і після злиття — без повторів');
});

test('перезапуск: нове після старту додається до збереженого', () => {
  const A = load(); A.learnFrom([route('x')]); const saved = clone(A.LEARN);
  const B = load();
  B.learnFrom([route('y', Date.now() - 60000)]);   // нова ціль тим самим маршрутом — справді другий переліт
  B.learnMerge(saved);
  assert.strictEqual(ab(B), 2);
});

test('кілька злиттів поспіль (диск, потім Telegram) не множать лічильники', () => {
  const A = load(); A.learnFrom([route('x')]); const saved = clone(A.LEARN);
  const B = load(); B.learnFrom([route('x')]);
  B.learnMerge(saved); B.CACHE_MERGE[B.LFILE](clone(B.LEARN)); B.CACHE_MERGE[B.LFILE](saved);
  assert.strictEqual(ab(B), 1);
});

test('старий learn.json без ключів: старі дописи вдруге не рахуються', () => {
  const A = load(); A.learnFrom([route('x')]); const saved = clone(A.LEARN); delete saved.seen;
  const B = load(); B.learnFrom([route('x')]);
  B.learnMerge(saved);
  assert.strictEqual(ab(B), 1);
});
