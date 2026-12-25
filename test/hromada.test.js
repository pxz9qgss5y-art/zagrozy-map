'use strict';
// Канал назвав лише громаду («🔺 22:21 Червоногр. СТГ»): ціль летить у бік громади й не стоїть над селом (25.12, ShoKudaNik/221307).
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { load } = require('./harness');
const GZ = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gz-margantsi.json'), 'utf8'));
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const R = Math.PI / 180, km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);
const grab = name => { const i = html.indexOf('function ' + name + '('); assert.ok(i >= 0, name); let d = 0, j = html.indexOf('{', i); for (let k = j; k < html.length; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && !--d) return html.slice(i, k + 1); } };
const AREAS = {}, TRK = new Map();
const mkHromTo = () => new Function('km', 'bearing', 'dest', 'AREAS', 'TRK', 'R', 'const HTO = new Map();' + grab('inArea') + grab('areaNear') + grab('hromTo') + '; return hromTo;');
const pageHromTo = mkHromTo()(km,
  (a, b) => (Math.atan2((b.lon - a.lon) * Math.cos(a.lat * R), b.lat - a.lat) / R + 360) % 360,
  (p, brg, d) => { const la = p.lat + d / 111.2 * Math.cos(brg * R); return { lat: la, lon: p.lon + d / (111.2 * Math.cos(la * R)) * Math.sin(brg * R) }; }, AREAS, TRK, R);

test('сервер: рядок лише з громадою отримує точку громади з таблиці (aim), центр лишається для сповіщень', () => {
  const T = load(undefined, { exports: ['compile', 'parsePost'] }); T.compile({ admins: [], ...GZ });
  const r = T.parsePost('ShoKudaNik/221307', Date.UTC(2026, 11, 25, 20, 21, 30), '🔴 Загроза FPV\n🔺 22:21 Червоногр. СТГ\n◻️ 22:19 Марганецька МТГ');
  const last = r.tracks[0].pts[r.tracks[0].pts.length - 1];
  assert.strictEqual(last.acc, 'громада');
  assert.ok(last.aim && Math.abs(last.aim.lat - 47.556372) < 1e-6 && Math.abs(last.aim.lon - 34.51561) < 1e-6, JSON.stringify(last));
});

test('сторінка: ціль летить у бік Червоногригорівської громади й зупиняється до неї, а не над селом', () => {
  const start = { lat: 47.54558, lon: 34.64919, acc: 'водосховище' }, centre = { lat: 47.62161, lon: 34.52453 };
  const e = { type: 'fpv', pts: [start, { ...centre, acc: 'громада', label: 'Червоногригорівська СТГ', aim: { lat: 47.556372, lon: 34.51561 } }] };
  const h = pageHromTo(e);
  assert.ok(h, 'має бути точка «у бік громади»');
  assert.ok(km(h, centre) > 6, 'значок не над селом: ' + km(h, centre).toFixed(1) + ' км від центру');
  assert.ok(Math.abs(km(h, e.pts[1].aim) - 1.2) < .05, 'не долітає 1,2 км до точки громади');
  assert.ok(km(start, h) < km(start, e.pts[1].aim), 'летить у бік громади, а не повз');
});

test('сторінка: перший рядок-громада (старт) і точне місце не змінюються', () => {
  assert.strictEqual(pageHromTo({ type: 'fpv', pts: [{ lat: 47.5, lon: 34.5, acc: 'громада' }] }), null);
  assert.strictEqual(pageHromTo({ type: 'fpv', pts: [{ lat: 47.5, lon: 34.5, acc: 'водосховище' }, { lat: 47.6, lon: 34.5, acc: 'село' }] }), null);
});

test('сторінка: сповіщення «поруч» і відстань до вас рахуються й від центру громади', () => {
  assert.ok(/const nearOf=p=>p&&p\.c\?p\.c:p/.test(html));
  assert.ok(/km\(me,nearOf\(last\)\)<=3/.test(html));
  assert.ok(/L0\.label='у бік '\+/.test(html));
  assert.ok(/if\(last\.hto\)nn=null/.test(html));
});

test('голе «Нікополь» новим рядком — у бік Нікополя (точка з таблиці), а Марганець і Покров лишаються точними', () => {
  const T = load(undefined, { exports: ['compile', 'parsePost'] });
  T.compile({ admins: [], ...GZ, places: GZ.places.concat([{ name: 'Нікополь', n: ['Нікополь'], lat: 47.56921, lon: 34.39173, r: 5 }]) });
  const r = T.parsePost('ShoKudaNik/221279', Date.UTC(2026, 11, 25, 16, 21, 30), '🔴 Загроза FPV\n🔺 18:21 Нікополь\n◻️ 18:16 Червоногр. СТГ');
  const pts = r.tracks[0].pts, last = pts[pts.length - 1];
  assert.ok(last.aim && Math.abs(last.aim.lat - 47.518824) < 1e-6, JSON.stringify(last));
  const h = pageHromTo({ type: 'fpv', pts });
  assert.ok(h && km(h, last) > 3, 'значок не в центрі міста');
  const m = T.parsePost('ShoKudaNik/2', Date.UTC(2026, 11, 25, 16, 21, 30), '🔴 Загроза FPV\n🔺 18:21 Марганець\n◻️ 18:16 Червоногр. СТГ');
  const lm = m.tracks[0].pts[m.tracks[0].pts.length - 1];
  assert.ok(!lm.aim, 'Марганець — місце з таблиці, без «у бік»');
  const s = T.parsePost('ShoKudaNik/3', Date.UTC(2026, 11, 25, 16, 21, 30), '🔴 Загроза FPV\n🔺 18:21 Нікополь');
  assert.strictEqual(s.tracks[0].pts[0].acc, 'водосховище', 'перший рядок «Нікополь» — старт від ЛБЗ, як і був');
  assert.ok(/replace\(\/\^Нікополь\$\/,'Нікополя'\)/.test(html));
});

test('сторінка: з межею громади ціль летить до найближчої точки межі, кружляє там, а точка не стрибає з кожним оновленням', () => {
  // квадрат-громада 47.50–47.60 × 34.45–34.55; попередня точка — схід, за 7 км від межі
  const sq = [[[47.50, 34.45], [47.60, 34.45], [47.60, 34.55], [47.50, 34.55], [47.50, 34.45]]];
  const A = { 'Тестова СТГ': sq }, T2 = new Map();
  const f = mkHromTo()(km, (a, b) => (Math.atan2((b.lon - a.lon) * Math.cos(a.lat * R), b.lat - a.lat) / R + 360) % 360,
    (p, brg, d) => { const la = p.lat + d / 111.2 * Math.cos(brg * R); return { lat: la, lon: p.lon + d / (111.2 * Math.cos(la * R)) * Math.sin(brg * R) }; }, A, T2, R);
  const e = { id: 'x1', type: 'fpv', pts: [{ lat: 47.55, lon: 34.645, t: 1, acc: 'точно', label: 'Схід' }, { lat: 47.55, lon: 34.50, t: 2, acc: 'громада', label: 'Тестова СТГ', area: 'Тестова СТГ', aim: { lat: 47.51, lon: 34.46 } }] };
  const q = f(e);
  assert.ok(q, 'має бути точка');
  assert.ok(Math.abs(q.lat - 47.55) < 0.003 && q.lon < 34.55 && q.lon > 34.54, 'біля східної межі: ' + JSON.stringify(q));
  assert.ok(km(q, e.pts[1]) > 3, 'не в центрі громади');
  T2.set('x1', { D: { lat: 47.45, lon: 34.5 }, at: Date.now() });   // значок зрушив — та сама точка, поки рядок той самий
  assert.deepStrictEqual(f(e), q);
  const e2 = { ...e, id: 'x2' }; T2.set('x2', { D: { lat: 47.56, lon: 34.52 }, at: Date.now() });   // значок уже в громаді — лишається, де є
  const q2 = f(e2); assert.ok(km(q2, { lat: 47.56, lon: 34.52 }) < 0.01, JSON.stringify(q2));
});

test('сторінка: перший рядок лише з громадою — старт від ЛБЗ і політ до найближчої межі цієї громади, підпис «у бік …»', () => {
  assert.ok(/let edge=null;const snm=/.test(html), 'код старту до межі громади');
  assert.ok(/if\(edge\)\{path=edge;/.test(html), 'шлях до межі замість курсу мережі');
  assert.ok(/g\.src==='hrom'\?'Орієнтовно · у бік '\+g\.hn/.test(html), 'підпис «Орієнтовно · у бік …»');
  assert.ok(/snm==='Нікополь'&&AREAS\['Нікопольська МТГ'\]/.test(html), 'Нікополь — межа міської громади');
});

test('сервер: громада без місця — ціль кружляє біля нашого берега, за 1 км від найближчого місця громади з таблиці', () => {
  const T = load(undefined, { exports: ['compile', 'parsePost'] }); T.compile({ admins: [], ...GZ });
  const one = tx => T.parsePost('ShoKudaNik/1', Date.UTC(2026, 11, 25, 19, 36, 30), tx).tracks[0].pts;
  const a = one('🔴 Загроза FPV\n🔺 21:36 Марганецька МТГ')[0];
  assert.ok(a.shore && a.shore.near === 'Іллінка', JSON.stringify(a));
  assert.ok(a.shore.lat > a.lat + 0.02, 'біля нашого берега, не над водою: ' + JSON.stringify(a));
  const b = one('🔴 Загроза FPV\n🔺 21:36 Нікополь')[0];
  assert.ok(b.shore && /Нікополь/.test(b.shore.near), JSON.stringify(b));
  const c = one('🔴 Загроза FPV\n🔺 22:21 Червоногр. СТГ\n◻️ 22:19 Марганецька МТГ');
  assert.ok(c[1].shore && c[1].c === undefined && Math.abs(km(c[1].shore, c[1]) ) > 2, JSON.stringify(c[1]));
  const d = one('🔴 Загроза FPV\n🔺 21:36 с. Вищетарасівка')[0];
  assert.strictEqual(d.shore, undefined, 'точне місце — без цього');
});
