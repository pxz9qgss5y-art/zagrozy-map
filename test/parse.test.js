'use strict';
// Запуск: npm test   (або node --test --test-force-exit test/)
const test = require('node:test'), assert = require('node:assert');
const T = require('./harness').load();
const cases = require('./cases');

const kyiv = s => { // 'РРРР-ММ-ДД ГГ:ХХ' за Києвом → мітка часу
  for (const off of [2, 3]) { const t = Date.parse(s.replace(' ', 'T') + ':00+0' + off + ':00');
    const h = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', hour12: false }).format(t);
    if (+h === +s.slice(11, 13)) return t; }
  throw new Error('поганий час ' + s);
};

let n = 0;
for (const c of cases) test(c.name, () => {
  const r = T.parsePost('test/' + (++n), kyiv(c.at), c.text);
  const tracks = r.tracks || [];
  const e = c.expect || {};
  const why = '\nрозбір: ' + JSON.stringify(r.dbg);
  if (e.types) assert.deepStrictEqual([...new Set(tracks.map(t => t.type))].sort(), [...e.types].sort(), 'типи загроз' + why);
  const labels = tracks.flatMap(t => (t.pts || []).map(p => p.label || ''));
  for (const p of e.places || []) assert.ok(labels.some(l => l.includes(p)), 'немає точки «' + p + '», є: ' + JSON.stringify(labels) + why);
  for (const p of e.noPlaces || []) assert.ok(!labels.some(l => l.includes(p)), 'зайва точка «' + p + '»' + why);
  if (e.count != null) assert.strictEqual(tracks[0] && tracks[0].count, e.count, 'кількість цілей' + why);
  if (e.endK) assert.strictEqual(tracks[0] && tracks[0].endK, e.endK, 'як зникла ціль' + why);
  if (e.active) assert.ok(tracks.some(t => t.status === 'active'), 'немає активної загрози, хоча ціль ще летить' + why);
  if (e.notTransit) assert.ok(!tracks.some(t => t.toward && t.toward.transit), 'позначено «транзит, за межі району»: ' + JSON.stringify(tracks.map(t => t.toward)) + why);
  for (const k of e.kept || []) {
    const d = (r.dbg || []).find(x => String(x[0]).includes(k));
    assert.ok(d && !/пропуск|не показ|наші/i.test(String(d[1])), 'рядок «' + k + '» викинуто' + why);
  }
});

test('endKindOf(): як зникла ціль — для анімації', () => {
  const k = { 'Впав в акваторії': 'water', 'Упал в воду': 'water', 'Впав у Дніпро': 'water', 'Збили над водосховищем': 'down', 'Знешкоджено': 'down', 'Сбит': 'down', 'Сигнал зник': 'lost', 'Зник': 'lost', 'Відбій': 'clear', 'Відбій загрози': 'clear', 'Вилетів за межі району': 'out', 'Впав на відкритій території': 'open', 'Впав на відкритій місцевості': 'open', 'Упал в районе Каменки': 'fell', 'Впав з детонацією': 'fell', 'Впав': 'fell' };
  for (const [t, v] of Object.entries(k)) assert.strictEqual(T.endKindOf(t), v, t);
});

test('clean(): дивні символи не ламають читання каналу (п. 2)', () => {
  for (const h of ['&amp;#99999999;', '&#99999999;', '&#xD800;', '&#x110000;', '&#0;']) assert.doesNotThrow(() => T.clean(h), h);
});

test('itemTime(): час із рядка не потрапляє в майбутнє (п. 21)', () => {
  const now = Date.now();
  const cases = [['2026-12-21 23:30', 10, 0], ['2026-12-22 00:07', 12, 5], ['2026-12-21 23:58', 0, 2]];
  for (const [at, hh, mm] of cases) {
    const p = kyiv(at), x = T.itemTime(p, hh, mm);
    assert.ok(x <= Math.max(p, Math.min(now, p)) + 10 * 60e3, at + ' ' + hh + ':' + mm + ' дає майбутнє: ' + new Date(x).toISOString());
  }
  // ніч переходу на літній час: о 03:00 годинник стрибає на 04:00, тож між 02:55 і 04:10 лише 15 хвилин
  const p = kyiv('2026-03-29 04:10'), x = T.itemTime(p, 2, 55);
  assert.ok(Math.abs(p - x - 15 * 60e3) < 2 * 60e3, '29.03 02:55 має бути за 15 хв до 04:10, вийшло ' + Math.round((p - x) / 60e3) + ' хв');
});

test('Російські шаблони спрацьовують після norm() (п. 25)', () => {
  assert.ok(T.END.test(T.norm('Ушел за пределы района')), 'за пределы');
  assert.ok(T.SKIP.test(T.norm('Взрыв')), 'взрыв');
  assert.ok(!T.SKIP.test(T.norm('Шахед виходить на Марганець')), '«виходить» не має ховатись');
  assert.strictEqual(T.countOf(T.norm('2 Герані на Нікополь')), 2, '«2 Герані»');
});

test('«траса на Дніпро» — це Р73 від Придніпровського на північ, а не Марганець', () => {
  for (const text of ['🔴 Загроза FPV\n🔺 06:39 FPV на трасі на Дніпро', '🔴 Загроза FPV\n🔺 06:39 FPV в районі траси Р73', '🔴 Загроза FPV\n🔺 06:39 Р-73']) {
    const r = T.parsePost('test/r73-' + text.length, kyiv('2026-12-22 06:40'), text);
    const p = (r.tracks || []).flatMap(t => t.pts || []).find(q => /траса на Дніпро/.test(q.label || ''));
    assert.ok(p, 'немає точки «траса на Дніпро»\nрозбір: ' + JSON.stringify(r.dbg));
    assert.ok(Math.abs(p.lat - 47.67406) < 0.001 && Math.abs(p.lon - 34.48368) < 0.001, 'точка не на Р73: ' + p.lat + ', ' + p.lon);
  }
});

test('місцеві назви, яких карта не знаходила, стають на свої місця (з 23.12 — точки з таблиці місць каналу)', () => {
  const near = (p, la, lo) => Math.hypot((p.lat - la) * 111, (p.lon - lo) * 75) < 0.1;
  const cases = [
    ['🟢 Загроза FPV\n◻️ 16:00 Нікополь\n◻️ 16:02 Механічний завод', /^Механічний завод, Нікополь/, 47.5655, 34.4054, 'точка'],
    ['🟢 Загроза FPV\n◻️ 16:00 Нікополь\n◻️ 16:02 ТЦ «Епіцентр»', /^ТЦ «Епіцентр», Нікополь/, 47.5694, 34.4042, 'точка'],
    ['🟢 Загроза FPV\n◻️ 12:07 Марганецька МТГ\n◻️ 12:11 ЦОФ', /^ЦОФ, Марганець/, 47.6251, 34.6349, 'точка'],
    ['🟢 Загроза FPV\n◻️ 08:34 Стара частина\n◻️ 08:35 Площа Богдана Хмельницького', /^Площа Богдана Хмельницького, Нікополь/, 47.5502, 34.4077, 'точка'],
    ['🟢 Загроза FPV\n◻️ 14:28 Новопавлівка\n◻️ 14:29 Круча', /^Круча, Нікополь/, 47.5695, 34.4585, 'точка'],
    ["🟢 Загроза FPV\n◻️ 00:56 с. Кам'янське\n◻️ 00:58 Птахокомплекс «Дніпровський»", /^Птахокомплекс «Дніпровський»/, 47.6175, 34.388, 'точка'],
  ];
  for (const [text, re, la, lo, acc] of cases) {
    const r = T.parsePost('test/nazvy-' + text.length, kyiv('2026-12-22 16:10'), text);
    const p = (r.tracks || []).flatMap(t => t.pts || []).find(q => re.test(q.label || ''));
    assert.ok(p, 'немає ' + re + '\nрозбір: ' + JSON.stringify(r.dbg));
    assert.ok(near(p, la, lo), re + ' не на місці: ' + p.lat + ', ' + p.lon);
    assert.strictEqual(p.acc, acc, re + ' має бути «' + acc + '»');
  }
  // «Північний» — район Нікополя, але лише як вся назва в рядку
  for (const [line, yes] of [['Північний', true], ['р-н. Північний', true], ["Північний кар'єр ПГЗК", false], ["Північний в'їзд", false], ['Північна вулиця', false]]) {
    const r = T.parsePost('test/pivn-' + line.length, kyiv('2026-12-22 16:10'), '🟢 Загроза FPV\n◻️ 16:00 Нікополь\n◻️ 16:05 ' + line);
    const p = (r.tracks || []).flatMap(t => t.pts || []).find(q => /^Північний, Нікополь/.test(q.label || ''));
    assert.strictEqual(!!p, yes, '«' + line + '» ' + (yes ? 'має' : 'не має') + ' ставати районом Північний: ' + JSON.stringify(r.dbg));
    if (p) { assert.ok(near(p, 47.5956, 34.3654), 'Північний не на місці'); assert.strictEqual(p.acc, 'точка'); }
  }
  // однакова назва в іншому місті: «СШ №11» з допису про Нікополь — не школа в Марганці
  const r = T.parsePost('test/nazvy-sh2', kyiv('2026-12-22 16:10'), '🟢 Загроза FPV\n◻️ 15:00 Нікополь\n◻️ 15:01 СШ №11');
  assert.ok(!(r.tracks || []).flatMap(t => t.pts || []).some(q => /Марганець/.test(q.label || '')), 'СШ №11 з Нікополя пішла в Марганець: ' + JSON.stringify(r.dbg));
});

test('«Північний кар\'єр ПГЗК» — точка з таблиці власника (23.12), а не район Північний у Нікополі', () => {
  for (const ctx of ['Нікополь', 'Покров']) {
    const r = T.parsePost('test/pgzk-' + ctx, kyiv('2026-12-22 21:02'), '🔴 Загроза FPV\n◻️ 20:58 ' + ctx + '\n◻️ 21:01 Північний кар\'єр ПГЗК');
    const pts = (r.tracks || []).flatMap(t => t.pts || []);
    const p = pts.find(q => /Північний кар.єр ПГЗК/.test(q.label || ''));
    assert.ok(p, 'немає кар\'єру (' + ctx + ')\nрозбір: ' + JSON.stringify(r.dbg));
    assert.ok(Math.abs(p.lat - 47.67429) < 0.001 && Math.abs(p.lon - 34.22756) < 0.001, 'кар\'єр не на місці: ' + p.lat + ', ' + p.lon);
    assert.ok(!pts.some(q => /^Північний, Нікополь/.test(q.label || '')), 'кар\'єр потрапив у район Північний (' + ctx + ')');
  }
});
