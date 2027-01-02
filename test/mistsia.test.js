'use strict';
// Місця каналу за таблицею mistsia.csv: рядок допису стає рівно на точку з таблиці, однакові назви розрізняє громада й маршрут.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { load } = require('./harness');
const root = path.join(__dirname, '..'), T = load(undefined, { exports: ['MIS', 'misLocate', 'inRegion'] }), M = require('../mistsia'), C = require('../course');
const km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * Math.PI / 180 * Math.cos(a.lat * Math.PI / 180), (b.lat - a.lat) * Math.PI / 180);
const t0 = Date.UTC(2026, 11, 23, 15, 0);
const parse = (rows, id = 1) => T.parsePost('ShoKudaNik/' + id, t0, '🔴 Загроза FPV\n' + rows.map((r, i) => (i ? '◻️ ' : '🔺 ') + r).join('\n'));
const last = r => { const p = (r.tracks[0] || { pts: [] }).pts; return p[p.length - 1]; };

test('кожне місце таблиці: рядок каналу стає рівно на його точку', () => {
  assert.deepStrictEqual(T.MIS.bad, []); assert.ok(T.MIS.list.length > 500);
  const bad = [];
  for (const r of T.MIS.list) {
    if (/^напрямок - м\. /.test(r.short) || r.inner) continue;   // транзит у бік міста й частини сіл за межами громад: окремі правила
    const p = last(parse(['16:41 ' + r.short, '16:40 ' + r.reg]));
    if (!p || km(p, r) > 0.02 && !(T.MIS.list.some(q => q !== r && q.key === r.key && q.reg === r.reg && km(p, q) < 0.02))) bad.push(r.title + ' → ' + (p ? p.label + ' ' + p.lat + ', ' + p.lon : 'немає'));
  }
  assert.deepStrictEqual(bad, []);
});
test('місця, яких карта не знала: Миколаївка, Хирівка, Тимошівка, Закам\'янка, Новопавлівський кар\'єр', () => {
  for (const [reg, n, la, lo] of [['Марганецька МТГ', 'Миколаївка', 47.6732, 34.6474], ['Покровська СТГ', 'Хирівка', 47.6119, 34.2336], ['Марганецька МТГ', 'Тимошівка', 47.6457, 34.5432], ['Марганецька МТГ', "Закам'янка", 47.6658, 34.6092], ['Червоногр. СТГ', "Новопавлівський кар'єр", 47.6547, 34.4411]]) {
    const p = last(parse(['16:41 ' + n, '16:40 ' + reg])); assert.ok(p && km(p, { lat: la, lon: lo }) < 0.05, n + ': ' + JSON.stringify(p)); }
});
test('однакова назва в різних громадах: допис про громаду вирішує, яке це місце', () => {
  const at = (n, reg) => last(parse(['18:49 ' + n, '18:41 ' + reg])).label;
  assert.strictEqual(at('Острів', 'Покровська СТГ'), 'Острів, Олексіївка'); assert.strictEqual(at('Острів', 'Марганецька МТГ'), 'Острів, Марганець');
  assert.strictEqual(at('СШ №11', 'Нікополь'), 'СШ №11, Нікополь'); assert.strictEqual(at('СШ №11', 'Марганецька МТГ'), 'СШ №11, Марганець');
  assert.strictEqual(at('Міська лікарня', 'Марганецька МТГ'), 'Міська лікарня, Марганець'); assert.strictEqual(at('Насосна', 'Червоногр. СТГ'), 'Насосна, Червоногригорівка');
  assert.strictEqual(at("с. Мар'ївка", 'Марганецька МТГ'), "Мар'ївка"); assert.ok(last(parse(["18:49 с. Мар'ївка", '18:41 Марганецька МТГ'])).lon > 34.5);
});
test('дві «Насосні» в одному місті: вибирає маршрут', () => {
  assert.strictEqual(last(parse(['12:03 Насосна', '12:02 3-я дільниця', '12:00 Нікополь'])).label, 'Насосна, 1-й квартал');
  assert.strictEqual(last(parse(['12:03 Насосна', '12:02 Круча', '12:00 Нікополь'])).label, 'Насосна, Новопавлівка');
});
test('громади й транзит — не місця: старт від ЛБЗ і курс до міста лишаються своїми', () => {
  assert.ok(!T.MIS.has(T.norm('Марганецька МТГ'))); assert.ok(!T.MIS.has(T.norm('Транзит в напрямку м. Дніпро')));
  assert.match(parse(['16:40 Марганецька МТГ']).tracks[0].pts[0].label, /від ЛБЗ/);
  assert.strictEqual(parse(['16:41 напрямок - м. Запоріжжя', '16:40 с. Вищетарасівка']).tracks[0].toward.far, 'zp');
  assert.strictEqual(last(parse(['16:41 Центр міста', '16:40 Нікополь'])).label.includes('Покров'), false, '«Центр міста» в дописі про Нікополь — не Покров');
});
test('точка, яку власник виправив сам у /debug, сильніша за таблицю', () => {
  const src = fs.readFileSync(path.join(root, 'server.js'), 'utf8'); assert.match(src, /uPoints\(\)\) \|\| \{\}\); if \(u\.length && u\.some/);
});
test('назви з таблиці, що є і в local.json, стоять там само (інакше вільний текст і рядок каналу вели б у різні місця)', () => {
  const L = JSON.parse(fs.readFileSync(path.join(root, 'local.json'), 'utf8')), bad = [];
  for (const [raw, v] of Object.entries({ ...L.points, ...L.approxPoints })) { const [k, t] = raw.split('|').map(x => x.trim());
    const c = T.MIS.list.filter(r => r.key === T.norm(k) && (!t || r.path.some(p => p.includes(t)) || r.label.endsWith(', ' + t))); if (c.length !== 1) continue;
    if (km({ lat: v[0], lon: v[1] }, c[0]) > 0.05) bad.push(raw); }
  assert.deepStrictEqual(bad, []);
});
test('мережа курсу: місце з новим підписом вона знає під старою назвою, а точку бере з таблиці', () => {
  C.setPlaces(T.MIS.course());
  assert.strictEqual(C.normLabel('дачі «Гігант», Марганець'), 'дачі гігант, марганець'); assert.strictEqual(C.normLabel('Іллінка'), 'іллінка');
  const s = { ty: 'fpv', h: [[47.58348, 34.65653, 1]], y: [47.58912, 34.64551, 2], t: 1, la: 'іллінка', lb: 'дачі гігант, марганець', pa: '' }, f = C.fixPlace(s);
  assert.ok(km({ lat: f.y[0], lon: f.y[1] }, { lat: 47.60911, lon: 34.65208 }) < 0.02); assert.ok(km({ lat: f.h[0][0], lon: f.h[0][1] }, { lat: 47.58672, lon: 34.65963 }) < 0.02);
  assert.strictEqual(s.y[0], 47.58912, 'сам запис не змінюється'); const o = { ...s, la: 'невідоме', lb: 'теж невідоме' }; assert.strictEqual(C.fixPlace(o), o);
});
test('рядок таблиці з помилкою не йде на карту, а потрапляє до списку помилок', () => {
  const r = M.read('ID,Title,Short title,Location type,Location code,Lat,Lng\n1,"Нікополь, А",А,area,nikopol,34.4,47.5\n2,"Нікополь, Б",Б,area,nikopol,,\n3,"Нікополь, В",В,area,nikopol,47.55,34.4\n4,Нікополь,Нікополь,region,nikopol,47.5,34.4\n');
  assert.deepStrictEqual(r.list.map(x => x.label), ['В, Нікополь']); assert.strictEqual(r.bad.length, 2);
});
test('частини Нововоронцовки: точка є, але «Центр» чи «Лікарня» звичайного каналу туди не потрапляє', () => {
  const L = T.MIS.list.filter(r => r.inner), v = T.MIS.list.find(r => r.label === 'Нововоронцовка'); assert.strictEqual(L.length, 59); const os = T.MIS.list.find(r => r.label === 'Осокорівка');
  for (const r of L) { const o = r.label.endsWith(', Осокорівка'); assert.ok(o || r.label.endsWith(', Нововоронцовка'), r.label); assert.ok(km(r, o ? os : v) < 4, r.label + ' далеко від свого села'); assert.ok(!(T.MIS.find(r.short, '', null) || []).some(x => x.r.inner), r.short); assert.strictEqual(T.MIS.find(r.label, '', null)[0].r, r);
    const p = last(parse(['16:41 ' + r.short, '16:40 Нікополь'])); assert.ok(!p || km(p, v) > 10, r.short); }
  assert.strictEqual(last(parse(['16:41 Лікарня', '16:40 Покровська СТГ'])).label, 'Лікарня, Покровське'); assert.strictEqual(T.MIS.one(T.MIS.find('Лікарня', '', null)[0].r.key).label, 'Лікарня, Покровське');
});
test('файл власника від 02.01.2027: місце, додане раніше в панелі, не двоїться з таблицею; додане пізніше — сильніше за неї', () => {
  const key = t => 'a' + t.toString(36) + '9', csv = fs.readFileSync(path.join(__dirname, '..', 'mistsia.csv'), 'utf8'), t = 'Суміжні громади, Бериславський район, сел. Нововоронцовка, Вишки';
  const old = key(Date.UTC(2026, 11, 30, 7)), nov = key(Date.UTC(2027, 0, 5)), P = { lat: 47.49693, lon: 33.915818 }, of = r => r.list.filter(x => /^Вишки, /.test(x.label));
  let r = M.read(csv, { [old]: { s: 'Вишки', t, ...P } }), a = of(r); assert.strictEqual(a.length, 1); assert.strictEqual(a[0].label, 'Вишки, Нововоронцовка'); assert.strictEqual(a[0].lat, 47.496596); assert.ok(r.hid.has(old));
  r = M.read(csv, { [old]: { s: 'Вишки', l: 'Вишки, Нововоронцовка', ...P } }); assert.strictEqual(of(r).length, 1, 'і коли в панелі записано лише підпис');
  r = M.read(csv, { [nov]: { s: 'Вишки', t, ...P } }); a = of(r); assert.strictEqual(a.length, 1); assert.strictEqual(a[0].lat, P.lat); assert.ok(!r.hid.size);
  r = M.read(csv, { r910: { s: 'Вишки', t, ...P } }); a = of(r); assert.strictEqual(a.length, 1); assert.strictEqual(a[0].lat, P.lat, 'правка рядка таблиці діє');
});
