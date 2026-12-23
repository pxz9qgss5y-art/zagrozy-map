'use strict';
// Шахеди: маршрут не розсипається на «перелік місць» через кілька сіл в одну хвилину, «Грушівка (Ленінське)» — не Іллінка,
// транзит в область без міста веде значок у бік цієї області
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');
const clock = { t: Date.UTC(2026, 11, 22, 21, 52, 30) };
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const T = load(undefined, { Date: FakeDate, exports: ['parsePost', 'compile', 'transitCourse', 'zigzag', 'orderSameMinute', 'FARO', 'routeByMinute'] });
const pl = (name, lat, lon) => ({ name, n: [name], lat, lon, r: 3 });
T.compile({ admins: [], streets: [], pois: [], places: [pl('Південне', 47.6643, 34.3548), pl('Олексіївка', 47.5969, 34.2390), pl('Чортомлик', 47.6159, 34.1365), pl('Красне', 47.6094, 34.0818),
  pl('Гранітне', 47.6148, 34.0339), pl('Грушівка', 47.58898, 34.01291), pl('Новосеменівка', 47.5913, 33.8065), pl("Мар'янське", 47.5523, 33.9236), pl('Іллінка', 47.583476, 34.6565347)] });
// допис ShoKudaNik/220383, 22.12.2026 (час за Києвом)
const POST = "🟢 Загроза шахедів\n◻️ 23:54 Відбій загрози\n◻️ 23:52 Транзит в напрямку Херсонщини\n◻️ 23:49 с. Мар'янське\n◻️ 23:49 с. Новосеменівка\n◻️ 23:49 с. Грушівка (Ленінське)\n◻️ 23:47 с. Гранітне\n◻️ 23:47 с. Красне\n◻️ 23:46 сел. Чортомлик\n◻️ 23:45 с. Олексіївка\n◻️ 23:43 с. Південне\n◻️ 23:41 Марганець\n◻️ 23:41 Марганецька МТГ";
const t0 = Date.UTC(2026, 11, 22, 21, 54);

test('шахед №144: «Грушівка (Ленінське)» у дописі з Марганцем — село біля Гранітного, а не Іллінка', () => {
  const tr = T.parsePost('ShoKudaNik/220383', t0, POST).tracks.find(x => x.type === 'drone');
  const g = tr.pts.find(p => /Грушівк|Іллінк/.test(p.label));
  assert.ok(g && g.lon < 34.1 && /Грушівк/.test(g.label), JSON.stringify(g));
  const il = T.parsePost('ShoKudaNik/1', t0, '🔴 Загроза FPV\n◻️ 23:26 с. Грушівка (Іллінка)\n◻️ 23:26 Марганецька МТГ').tracks.find(x => x.type === 'fpv');
  assert.ok(il.pts.some(p => p.lon > 34.6), '«Грушівка (Іллінка)» лишається Іллінкою біля Марганця');
});

test('шахед №144: три села в одну хвилину стають у порядку польоту на захід, маршрут не розсипається', () => {
  const tr = T.parsePost('ShoKudaNik/220383', t0, POST).tracks.find(x => x.type === 'drone');
  const o = T.orderSameMinute(tr.pts), names = o.filter(p => p.t >= Date.UTC(2026, 11, 22, 21, 49)).map(p => p.label.replace(/^с\.\s*/, ''));
  assert.ok(names.length === 3 && /^Грушівк/.test(names[0]) && /^Мар/.test(names[1]) && /^Новосем/.test(names[2]), names.join(' → '));
  assert.strictEqual(T.zigzag(o), 0);
});

test('шахед №144: «транзит в напрямку Херсонщини» — значок летить у бік області й зникає на межі', () => {
  assert.ok(T.FARO['23'] && T.FARO['23'].pts.length > 50, 'межа Херсонщини завантажена');
  const tr = T.parsePost('ShoKudaNik/220383', t0 - 2 * 60000, POST.replace('◻️ 23:54 Відбій загрози\n', '').replace('🟢', '🔴')).tracks.find(x => x.type === 'drone');
  assert.strictEqual(tr.toward && tr.toward.obl, '23', JSON.stringify(tr.toward));
  const e = { id: 's', type: 'drone', status: 'active', pts: T.orderSameMinute(tr.pts), toward: tr.toward, exp: t0 + 30 * 60000 };
  const c = T.transitCourse(e); assert.ok(c && c.src === 'transit' && c.toward === 'Херсонщину', JSON.stringify(c));
  const last = e.pts[e.pts.length - 1], end = { lat: c.path[1][0], lon: c.path[1][1] };
  assert.ok(end.lat < last.lat, 'Херсонщина — на південь від Новосеменівки: ' + JSON.stringify(end));
  assert.ok(c.km > 0.5 && c.km < 60, 'до межі ' + c.km + ' км');
});

test('шахед №144 лишається маршрутом, а №136 (22:00–22:05, стрибки на 6–8 км назад за хвилину) — переліком', () => {
  const tr = T.parsePost('ShoKudaNik/220383', t0, POST).tracks.find(x => x.type === 'drone');
  assert.strictEqual(T.routeByMinute(T.orderSameMinute(tr.pts)), true);
  const q = (h, m, lat, lon, label) => ({ lat, lon, t: Date.UTC(2026, 11, 22, h - 2, m), label, acc: 'село' });
  const p136 = [q(23, 59, 47.6611, 34.5849, 'Максимівка'), q(0, 0, 47.6908, 34.6336, 'Максимівка'), q(0, 1, 47.6882, 34.8274, 'Долинське'), q(0, 1, 47.7043, 34.9029, 'Виводове'),
    q(0, 2, 47.7159, 34.7924, 'Новий Мир'), q(0, 3, 47.7303, 34.8704, 'Садове'), q(0, 4, 47.7493, 34.9317, 'Новомихайлівка')].map((p, i) => ({ ...p, t: Date.UTC(2026, 11, 22, 19, 59) + [0, 1, 2, 2, 3, 4, 5][i] * 60000 }));
  assert.ok(T.zigzag(T.orderSameMinute(p136)) >= 1);
  assert.strictEqual(T.routeByMinute(T.orderSameMinute(p136)), false, 'Максимівка двічі і стрибки назад — перелік');
});

test('загальна точка старту для навчання — та сама, що жива карта показує до другого місця', () => {
  const T2 = load(undefined, { Date: FakeDate, exports: ['courseStarts', 'STARTS', 'compile'] });
  assert.strictEqual(T2.courseStarts({ a: { ty: 'fpv', h: [[47.5, 34.6, 1]], la: 'марганецька мтг — від лбз навпроти: іллінка', t: 1 } }), false, 'без бази місць — не рахуємо');
  T2.compile(JSON.parse(require('fs').readFileSync(require('path').join(__dirname, 'fixtures', 'gz-margantsi.json'), 'utf8')));
  T2.courseStarts({ a: { ty: 'fpv', h: [[47.5, 34.6, 1]], la: 'марганецька мтг — від лбз навпроти: іллінка', t: 1 } });
  const g = T2.STARTS['марганецька мтг'];
  assert.ok(g && / — від ЛБЗ$/.test(g.label) && Math.abs(g.lat - 47.5456) < 0.01 && Math.abs(g.lon - 34.6492) < 0.01, JSON.stringify(g));   // на живій карті: 47.5456, 34.6492
});
