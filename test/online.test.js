'use strict';
// Лічильник «онлайн»: рахує людей, у яких карта зараз на екрані, а не вкладки чи потоки.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');

const T0 = Date.UTC(2026, 11, 22, 10, 0), SEC = 1000;
const PHONE = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36';
const id = n => String(n).padStart(16, '0');
// новий запуск сервера; see — запит сторінки до /api/status, n — що сервер відповів би в цю мить
const start = () => {
  const T = load(undefined, { exports: ['onlineSeen', 'onlineN'] });
  return { see: (query, sec, ip = '1.1.1.1', ua = PHONE) => T.onlineSeen(new URLSearchParams(query), ip, ua, T0 + sec * SEC), n: sec => T.onlineN(T0 + sec * SEC) };
};
const S = start();   // спільний сервер: кожен тест починає через годину після попереднього, коли всі вже «вийшли»
let hour = 0; const later = () => { const h = ++hour * 3600; return { see: (q, s, ip, ua) => S.see(q, h + s, ip, ua), n: s => S.n(h + s) }; };
S.see('v=' + id(1), 0);

test('дві вкладки однієї людини — одна людина', () => {
  const A = later();
  A.see('v=' + id(1), 0); A.see('v=' + id(1), 3); A.see('v=' + id(1), 15); A.see('v=' + id(1), 18);
  assert.strictEqual(A.n(20), 1);
});

test('різні люди за однією адресою мобільного оператора рахуються окремо', () => {
  const A = later();
  for (let i = 1; i <= 30; i++) A.see('v=' + id(i), i / 10, '100.64.0.1');
  assert.strictEqual(A.n(10), 30);
});

test('закрита сторінка зникає з лічби за 45 с, один загублений запит — ні', () => {
  const A = later();
  A.see('v=' + id(1), 0); A.see('v=' + id(2), 0);
  A.see('v=' + id(1), 15); A.see('v=' + id(1), 30); A.see('v=' + id(1), 45);
  assert.strictEqual(A.n(40), 2, 'запити другої на 15-й і 30-й секунді загубились — ще рахуємо');
  assert.strictEqual(A.n(46), 1, 'друга сторінка закрита');
});

test('згорнута карта не рахується, а повернення додає людину одразу', () => {
  const A = later();
  A.see('v=' + id(1), 0); A.see('v=' + id(2), 0);
  for (const s of [15, 30, 45, 60]) { A.see('v=' + id(1), s); A.see('h', s); }
  assert.strictEqual(A.n(61), 1);
  A.see('v=' + id(2), 62);
  assert.strictEqual(A.n(62), 2);
});

test('перезапуск сервера: поки сторінки не озвались — без числа, потім усі на місці', () => {
  const B = start();
  assert.strictEqual(B.n(0), null, 'ще ніхто не озвався');
  for (let i = 0; i < 15; i++) B.see('v=' + id(i), 100 + i);   // сторінки питають раз на 15 с, кожна у свою секунду
  assert.strictEqual(B.n(101), null, 'не показуємо «2 онлайн», коли людей 15');
  assert.strictEqual(B.n(120), 15);
});

test('сторінки, відкриті до оновлення карти, рахуються приблизно, а програми — ні', () => {
  const A = later();
  A.see('', 0, '2.2.2.2'); A.see('', 15, '2.2.2.2'); A.see('', 1, '3.3.3.3');
  A.see('', 2, '4.4.4.4', 'curl/8.5.0'); A.see('', 2, '5.5.5.5', 'ZagrozyApp/1 Android'); A.see('', 2, '6.6.6.6', 'Mozilla/5.0+(compatible; UptimeRobot/2.0)');
  assert.strictEqual(A.n(20), 2);
});

test('вигаданими номерами лічильник не накрутити', () => {
  const A = later();
  A.see('v=1', 0); A.see('v=' + 'x'.repeat(16), 0); A.see('v=', 0);
  assert.strictEqual(A.n(1), 0, 'номер не того вигляду');
  for (let i = 0; i < 1000; i++) A.see('v=' + id(i), 1, '7.7.7.7');
  assert.strictEqual(A.n(2), 200, 'з однієї адреси — не більше 200');
  A.see('v=' + id(5000), 2, '8.8.8.8');
  assert.strictEqual(A.n(2), 201, 'іншим людям це не заважає');
});
