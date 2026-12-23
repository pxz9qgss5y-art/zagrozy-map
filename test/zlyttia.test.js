'use strict';
// Окремі дописи FPV — окремі цілі (23.12: дві FPV з Марганецької МТГ о 15:25 і 15:30 карта показувала однією, №101).
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { load } = require('./harness');
const clock = { t: 0 };
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const GZ = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gz-margantsi.json'), 'utf8'));
const K = (h, m) => Date.UTC(2026, 11, 23, h - 2, m);   // київський час
function mk() { const T = load(undefined, { Date: FakeDate, exports: ['ingest', 'compile', 'eventsMerge'] }); T.compile({ admins: [], ...GZ }); return T; }
const fpv = T => T.eventsMerge().filter(e => e.type === 'fpv' && !e.nopos);
const ids = e => (e.mem || [e.id]).map(x => x.split('#')[0]).sort().join(',');

test('два дописи «🔺 15:25 Марганецька МТГ» і «🔺 15:30 Марганецька МТГ» — дві FPV одразу', () => {
  const T = mk();
  clock.t = K(15, 25) + 20000; T.ingest('ShoKudaNik', 220832, K(15, 25) + 10000, '🔴 Загроза FPV\n🔺 15:25 Марганецька МТГ', 'api');
  clock.t = K(15, 30) + 20000; T.ingest('ShoKudaNik', 220833, K(15, 30) + 10000, '🔴 Загроза FPV\n🔺 15:30 Марганецька МТГ', 'api');
  const ev = fpv(T);
  assert.strictEqual(ev.length, 2, ev.map(ids).join(' | '));
  assert.ok(ev.every(e => e.status !== 'ended'));
});

test('дзеркала не дублюють: дві FPV у двох каналах — усе одно дві цілі', () => {
  const T = mk();
  clock.t = K(15, 25) + 20000;
  T.ingest('ShoKudaNik', 220832, K(15, 25) + 10000, '🔴 Загроза FPV\n🔺 15:25 Марганецька МТГ', 'api');
  T.ingest('warningNK', 203266, K(15, 25) + 11000, '🔴 Загроза FPV\n🔺 15:25 Марганецька МТГ', 'api');
  clock.t = K(15, 30) + 20000;
  T.ingest('ShoKudaNik', 220833, K(15, 30) + 10000, '🔴 Загроза FPV\n🔺 15:30 Марганецька МТГ', 'api');
  T.ingest('warningNK', 203267, K(15, 30) + 11000, '🔴 Загроза FPV\n🔺 15:30 Марганецька МТГ', 'api');
  const ev = fpv(T);
  assert.strictEqual(JSON.stringify(ev.map(ids).sort()), JSON.stringify(['ShoKudaNik/220832,warningNK/203266', 'ShoKudaNik/220833,warningNK/203267']));
});

test('оновлення допису з повтором рядків (старий ще не видалено) — одна ціль, а якщо старий стоїть 1,5 хв — дві', () => {
  const T = mk();
  clock.t = K(12, 7) + 20000; T.ingest('ShoKudaNik', 1, K(12, 7) + 10000, '🔴 Загроза FPV\n🔺 12:07 Марганецька МТГ', 'api');
  clock.t = K(12, 9) + 20000; T.ingest('ShoKudaNik', 2, K(12, 9) + 10000, '🔴 Загроза FPV\n🔺 12:09 с. Іллінка\n◻️ 12:07 Марганецька МТГ', 'api');
  assert.strictEqual(fpv(T).length, 1, 'одразу після нового допису — це оновлення тієї самої FPV');
  clock.t = K(12, 9) + 120000;
  assert.strictEqual(fpv(T).length, 2, 'канал не видалив старий допис — це друга FPV');
});

test('ціль лише з громадою не поглинає наступний допис того ж каналу з маршрутом', () => {
  const T = mk();
  clock.t = K(16, 18) + 20000; T.ingest('ShoKudaNik', 219088, K(16, 9) + 10000, '🟢 Загроза FPV\n◻️ 16:18 Сигнал зник\n◻️ 16:09 Марганецька МТГ', 'api');
  clock.t = K(16, 25) + 20000; T.ingest('ShoKudaNik', 219101, K(16, 22) + 10000, '🔴 Загроза FPV\n🔺 16:25 Добра Надія\n◻️ 16:23 с. Іллінка\n◻️ 16:22 Марганецька МТГ', 'api');
  assert.strictEqual(fpv(T).length, 2);
});

test('дописи дзеркала йдуть до своєї цілі, навіть коли дзеркало лишило допис, який основний канал видалив', () => {
  const T = mk();
  clock.t = K(12, 0) + 20000; T.ingest('warningNK', 203096, K(11, 59) + 10000, '🟢 Загроза FPV\n◻️ 12:00 Сигнал зник\n◻️ 11:59 Марганецька МТГ', 'api');
  clock.t = K(12, 3) + 20000;
  T.ingest('ShoKudaNik', 220674, K(12, 1) + 10000, '🔴 Загроза FPV\n🔺 12:03 с. Іллінка\n◻️ 12:01 Марганецька МТГ', 'api');
  T.ingest('warningNK', 203106, K(12, 1) + 11000, '🔴 Загроза FPV\n🔺 12:03 с. Іллінка\n◻️ 12:01 Марганецька МТГ', 'api');
  const ev = fpv(T).map(ids).sort();
  assert.strictEqual(JSON.stringify(ev), JSON.stringify(['ShoKudaNik/220674,warningNK/203106', 'warningNK/203096']));
});

test('підсумок: «Знешкоджено», «Вилетів за межі району», «Транзит…» — не місця', () => {
  const T = load(undefined, { exports: ['isThPlace'] });
  for (const x of ['Знешкоджено', 'Вилетів за межі району', 'Впав в акваторії', 'Сигнал зник', 'Транзит в напрямку м. Дніпро', 'Уражено']) assert.strictEqual(T.isThPlace(x), false, x);
  for (const x of ['Нікополь', 'Грушівка (Іллінка)', 'меморіал «Гармата»', 'Вищетарасівка']) assert.strictEqual(T.isThPlace(x), true, x);
});

test('меморіал «Гармата» — за координатами власника, вивчена приблизна точка його не перекриває', () => {
  const T = load(undefined, { exports: ['compile', 'parsePost'] });
  T.LEARN.auto = { 'мемориал гармата': { name: 'меморіал «Гармата»', town: 'Нікополь', lat: 47.56391, lon: 34.40032, n: 4 } };
  T.compile({ admins: [], streets: [], pois: [], places: [{ name: 'Нікополь', n: ['Нікополь'], lat: 47.567, lon: 34.396, r: 4 }] });
  const r = T.parsePost('ShoKudaNik/220827', Date.UTC(2026, 11, 23, 13, 6), '🟢 Загроза FPV\n◻️ 15:06 Знешкоджено\n◻️ 14:56 меморіал «Гармата»\n◻️ 14:56 Нікополь');
  const p = r.tracks[0].pts.find(q => /Гармата/.test(q.label) && q.acc !== 'водосховище');
  assert.ok(p, JSON.stringify(r.tracks[0].pts));
  assert.strictEqual(p.acc, 'точка'); assert.ok(Math.abs(p.lat - 47.55428) < 1e-4 && Math.abs(p.lon - 34.40828) < 1e-4);
});

test('№143: два села в одну хвилину за 11 км — обидва в маршруті, у порядку каналу', () => {
  const T = load(undefined, { exports: ['compile', 'parsePost'] });
  T.compile({ admins: [], streets: [], pois: [], places: [
    { name: 'Вищетарасівка', n: ['Вищетарасівка'], lat: 47.5638, lon: 34.8826, r: 3 }, { name: 'Стрюківка', n: ['Стрюківка'], lat: 47.6650, lon: 34.8876, r: 3 },
    { name: 'Новопавлівка', n: ['Новопавлівка'], lat: 47.6825, lon: 34.9284, r: 3 }] });
  const r = T.parsePost('ShoKudaNik/221004', Date.UTC(2026, 11, 23, 18, 4, 30), '🔴 Загроза FPV\n🔺 20:04 с. Стрюківка\n◻️ 20:03 с. Новопавлівка\n◻️ 20:02 с. Стрюківка\n◻️ 20:02 с. Вищетарасівка\n◻️ 20:02 Мирівська СТГ');
  const t = r.tracks[0], names = t.pts.filter(p => p.acc !== 'водосховище').map(p => p.label);
  assert.strictEqual(JSON.stringify(names), JSON.stringify(['Вищетарасівка', 'Стрюківка', 'Новопавлівка', 'Стрюківка']));
  assert.ok(!(t.doubt || []).length, JSON.stringify(t.doubt));
});

test('два села в одну хвилину, але маршрут тоді кидається туди-назад — далеке село в маршрут не йде', () => {
  const T = load(undefined, { exports: ['compile', 'parsePost'] });
  T.compile({ admins: [], streets: [], pois: [], places: [
    { name: 'Альфа', n: ['Альфа'], lat: 47.60, lon: 34.60, r: 3 }, { name: 'Бета', n: ['Бета'], lat: 47.70, lon: 34.60, r: 3 }, { name: 'Гама', n: ['Гама'], lat: 47.61, lon: 34.61, r: 3 }, { name: 'Дельта', n: ['Дельта'], lat: 47.58, lon: 34.62, r: 3 }] });
  const r = T.parsePost('ShoKudaNik/1', Date.UTC(2026, 11, 23, 18, 10), '🔴 Загроза FPV\n🔺 20:09 Дельта\n◻️ 20:05 Гама\n◻️ 20:02 Бета\n◻️ 20:02 Альфа');
  assert.ok(!r.tracks[0].pts.some(p => p.label === 'Бета'), JSON.stringify(r.tracks[0].pts.map(p => p.label)));
});

test('сторінка: підписи біля цілі не налазять один на одного; точка каналу не повторює час і місце', () => {
  const html = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'index.html'), 'utf8');
  assert.ok(/function unclash\(\)/.test(html) && /\.clH\{visibility:hidden/.test(html));
  assert.ok(/class=\\?"chp\\?"[^>]*>канал</.test(html), 'підпис точки каналу — лише «канал»');
  assert.ok(!/<span class="chp">\$\{hm\(g\.t0\)\}/.test(html));
});
