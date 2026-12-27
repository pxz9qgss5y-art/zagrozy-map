'use strict';
// Карта показує саме те, що каже канал: нове місце не губиться, після завершення ціль не стрибає назад, попередження — це попередження,
// новини про минуле — не загрози, а небезпека рахується й для громади, у бік якої ціль ще летить (25.12).
const test = require('node:test'), assert = require('node:assert');
const fs = require('fs'), path = require('path');
const { load } = require('./harness');
const GZ = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'gz-margantsi.json'), 'utf8'));
const html = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const clock = { t: Date.UTC(2026, 11, 25, 6, 26) };
class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const T = load(undefined, { Date: FD, exports: ['compile', 'ingest', 'refreshEvents', 'events', 'threatChains', 'posts', 'HIST', 'waterOpposite', 'evCache'] });
T.compile({ admins: [], ...GZ });
const R = Math.PI / 180, km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);
const parse = (text, t = clock.t) => T.parsePost('ShoKudaNik/9', t, text), one = (text, t) => parse(text, t).tracks[0], last = tr => tr.pts[tr.pts.length - 1];
const at = (h, m) => Date.UTC(2026, 11, 25, h - 2, m, 30);

test('нове місце, яке назвав канал, лишається, навіть якщо «за годинником» туди не встигнути (№7, 25.12: Стрюківка, Долинське)', () => {
  const P = '🔴 Загроза FPV\n🔺 08:25 с. Долинське\n◻️ 08:22 с. Стрюківка\n◻️ 08:20 Червонодніпровка\n◻️ 08:16 Марганецька МТГ', a = one(P, at(8, 25));
  assert.match(last(a).label, /Долинськ/, JSON.stringify(a.pts.map(p => p.label)));
  const b = one(P.replace('🔺 08:25 с. Долинське\n◻️ 08:22', '🔺 08:22'), at(8, 22)); assert.match(last(b).label, /Стрюківк/);
});

test('помилкове місце посередині, без якого сусіди узгоджені, відкидається, як і раніше', () => {
  const tr = one('🔴 Загроза FPV\n🔺 14:05 Переїзд\n◻️ 14:04 ЦОФ\n◻️ 14:03 Переїзд\n◻️ 14:01 Нікополь', at(14, 5));
  assert.ok(!tr.pts.some(p => /ЦОФ/.test(p.label)), JSON.stringify(tr.pts.map(p => p.label)));
});

test('після «Впав в акваторії» остання назва громади лишається: ціль не стрибає назад на старт (№62, 25.12)', () => {
  const on = one('🔴 Загроза FPV\n🔺 22:21 Червоногр. СТГ\n◻️ 22:19 Марганецька МТГ', at(22, 21)), off = one('🟢 Загроза FPV\n◻️ 22:26 Впав в акваторії\n◻️ 22:21 Червоногр. СТГ\n◻️ 22:19 Марганецька МТГ', at(22, 26));
  assert.strictEqual(off.status, 'ended'); assert.strictEqual(off.endK, 'water'); assert.strictEqual(last(off).label, last(on).label); assert.ok(km(last(on), last(off)) < 0.1);
});

test('«Впав в акваторії» після місця на березі: сервер дає точку на воді, інші завершення — ні', () => {
  const run = end => { T.posts.clear(); clock.t = at(12, 11); T.ingest('ShoKudaNik', 5000, clock.t, '🟢 Загроза FPV\n◻️ 12:10 ' + end + '\n◻️ 12:08 с. Мусіївка\n◻️ 12:05 Марганецька МТГ', 'web'); return T.events().find(e => e.type === 'fpv'); };
  const e = run('Впав в акваторії'), l = e.pts[e.pts.length - 1]; assert.strictEqual(e.endK, 'water');
  if (l.acc !== 'водосховище') { assert.ok(e.endP, JSON.stringify(l)); assert.ok(km(e.endP, l) < 25 && e.endP.lat < l.lat, 'вода — на південь від берега'); }
  assert.ok(!run('Сигнал зник').endP); T.posts.clear();
});

test('чим закінчилась ціль — словами каналу', () => {
  for (const [t, k] of Object.entries({ 'Вилетів за межі району': 'out', 'Відбій загрози': 'clear', 'Впав на відкритій території': 'open', 'Впав з детонацією': 'fell', 'Впав в акваторії': 'water', 'Сигнал зник': 'lost', 'Знешкоджено': 'down' })) assert.strictEqual(T.endKindOf(t), k, t);
  const w = new Function(html.split('\n').find(l => l.startsWith('const ENDW=')) + html.split('\n').find(l => l.startsWith('const endW=')) + ';return{ENDW,endW}')();
  for (const k of ['out', 'clear', 'open', 'fell', 'water', 'lost']) assert.ok(w.ENDW[k], k); assert.ok(!('down' in w.ENDW));
  assert.strictEqual(w.endW({ stale: true, endK: 'lost' }), 'канал мовчить'); assert.ok(!/детонац|вибух|влуч/i.test(JSON.stringify(w.ENDW)), 'влучань не показуємо');
  const ed = fs.readFileSync(path.join(__dirname, '..', 'adminka', 'redaktor.js'), 'utf8'), pr = fs.readFileSync(path.join(__dirname, '..', 'pravky.js'), 'utf8');
  for (const k of ['open', 'out', 'clear']) { assert.ok(ed.includes("['" + k + "',"), 'редактор: ' + k); assert.ok(new RegExp('ENDS = .*\\b' + k + ':').test(pr), 'правки: ' + k); }
});

test('«Потенційна загроза застосування ворожої артилерії» — попередження на карті, а не тиша і не обстріл', () => {
  const tr = one('🟠 11:18 Увага! Потенційна загроза застосування ворожої артилерії!'); assert.ok(tr, 'раніше карта писала «СПОКІЙНО»');
  assert.strictEqual(tr.type, 'arty'); assert.strictEqual(tr.pot, 1); assert.strictEqual(tr.status, 'active'); assert.strictEqual(tr.pts.length, 0);
  const real = one('🔴 Артобстріл\n🔺 11:30 Нікополь', at(11, 30)); assert.ok(real && !real.pot && real.type === 'arty');
  const d = one('🟠 Увага! Артдуель, пройдіть в найближче укриття!'); assert.strictEqual(d.type, 'arty'); assert.ok(!d.pot, 'артдуель уже триває');
});

test('попередження зникає, щойно канал пише про справжній обстріл, і саме — за годину', () => {
  T.posts.clear(); clock.t = at(11, 18); T.ingest('ShoKudaNik', 6000, clock.t, '🟠 11:18 Увага! Потенційна загроза застосування ворожої артилерії!', 'web');
  let a = T.events().filter(e => e.type === 'arty' && e.status !== 'ended'); assert.strictEqual(a.length, 1); assert.ok(a[0].pot);
  clock.t = at(12, 10); assert.strictEqual(T.events().filter(e => e.type === 'arty' && e.status !== 'ended').length, 1, 'за 52 хв ще діє'); 
  clock.t = at(12, 22); assert.strictEqual(T.events().filter(e => e.type === 'arty' && e.status !== 'ended').length, 0, 'через годину без нових дописів зникає');
  clock.t = at(11, 40); T.ingest('ShoKudaNik', 6001, clock.t, '🔴 Артобстріл\n🔺 11:40 Новопавлівка\n◻️ 11:40 Нікополь', 'web');
  a = T.events().filter(e => e.type === 'arty' && e.status !== 'ended'); assert.strictEqual(a.length, 1, JSON.stringify(a)); assert.ok(!a[0].pot, 'лишається справжній обстріл'); T.posts.clear();
});

test('Android-застосунок не отримує попередження як артобстріл', () => {
  const app = require('../potik').app({ now: () => clock.t }); const e = { type: 'arty', status: 'active', t: clock.t, pts: [], nopos: true, lines: ['x'], srcs: ['ShoKudaNik'], links: [''] };
  app.set([{ ...e, id: 'p1#n0', pot: 1 }, { ...e, id: 'p2#n0' }]); const s = app.all(); assert.ok(!s.includes('p1#n0') && s.includes('p2#n0'), s);
});

test('«Напрямок уточнюється» — ціль у районі, а не «транзит за межі району»', () => {
  const tr = one('🔴 Загроза FPV\n🔺 09:44 Напрямок уточнюється\n◻️ 09:43 Марганецька МТГ', at(9, 44)); assert.strictEqual(tr.status, 'active'); assert.ok(!tr.toward, JSON.stringify(tr.toward)); assert.ok(tr.pts.length >= 1);
});

test('«Бандероль» — ракета, а не порожній допис', () => { const tr = one('🔴 Бандероль на Нікополь!'); assert.ok(tr); assert.strictEqual(tr.type, 'missile'); });

test('новини про те, що вже сталося, — не загрози; справжні загрози новинами не стають', () => {
  const { newsPost } = require('../porady');
  const N = 'Окупанти протягом дня били дронами й артилерією по Нікополю, Марганецькій та Покровській громадах. Пошкоджені чотири приватні оселі, господарська споруда та автомобіль. На щастя, люди не постраждали.';
  assert.strictEqual(newsPost(N), true); assert.strictEqual(parse(N).tracks.length, 0);
  for (const y of ['🔴 Загроза FPV\n🔺 08:25 с. Долинське\n◻️ 08:22 с. Стрюківка', 'Артобстріл Нікополя! Терміново в укриття', '🔴 11:40 Артобстріл Нікополя! Перебувайте в укритті, уже є пошкоджені будинки, люди постраждали, не виходьте на вулицю, поки обстріл не закінчиться і не буде відбою від каналу',
    'Зараз обстріл Марганця, пошкоджено кілька будинків, люди, будь ласка, перебувайте в укриттях і не виходьте на вулицю, поки не буде відбою, бо можливі повторні удари по місту',
    'Ще один FPV летить на Нікополь, перший щойно вдарив по будинку, є пошкодження, люди, не виходьте на вулицю і тримайтеся подалі від вікон та відкритих місць у місті']) assert.strictEqual(newsPost(y), false, y);
});

// ---- сторінка
const line = s => { const l = html.split('\n').find(x => x.startsWith(s)); assert.ok(l, s); return l + '\n'; };
const page = () => new Function('km', 'AREAS', 'hromOf', line('const nearOf=') + line('const kmE=') + line('const hromE=') + line('const genPl=') + line('const toHr=') + line(' hrTxt=') + 'const endHold=()=>null;' + line('function endPt(') + ';return{kmE,hromE,toHr,hrTxt,endPt}')(km, { 'Марганецька МТГ': [], 'Нікопольська МТГ': [] }, p => p.lat > 47.6 ? 'Марганецька МТГ' : null);

test('людина в центрі громади, у бік якої летить ціль, бачить небезпеку, а не «далеко»', () => {
  const p = page(), me = { lat: 47.64, lon: 34.62 }, l = { lat: 47.545, lon: 34.65, c: { lat: 47.645, lon: 34.62 }, hto: 1, label: 'у бік Марганецької МТГ', acc: 'громада' };
  assert.ok(km(me, l) > 9); assert.ok(p.kmE(me, l) < 1); assert.ok(p.toHr(me, l, 3)); assert.strictEqual(p.hrTxt(l), 'летить у бік Марганецької МТГ'); assert.strictEqual(p.hromE({ pts: [l] }), 'Марганецька МТГ');
  // перший рядок — лише «Нікополь»: точка каналу — старт біля ЛБЗ, а значок кружляє біля берега (shore); небезпека — там, де значок
  const st = { lat: 47.513, lon: 34.392, label: 'від ЛБЗ · Нікополь', acc: 'водосховище', shore: { lat: 47.545, lon: 34.392 } }, m2 = { lat: 47.553, lon: 34.392 };
  assert.ok(km(m2, st) > 3 && p.kmE(m2, st) < 1); assert.ok(p.toHr(m2, st, 3)); assert.strictEqual(p.hrTxt(st), 'летить у бік Нікополя'); assert.strictEqual(p.hromE({ pts: [st] }), 'Нікопольська МТГ');
  assert.strictEqual(p.hromE({ pts: [{ ...st, label: 'від ЛБЗ · Марганецька МТГ' }] }), 'Марганецька МТГ'); assert.strictEqual(p.hrTxt({ label: 'від ЛБЗ · Марганецька МТГ' }), 'летить у бік Марганецької МТГ');
  assert.strictEqual(p.kmE(me, { lat: 47.64, lon: 34.62 }), 0); assert.ok(!p.toHr(me, { lat: 47.64, lon: 34.62, label: 'x' }, 3));
  assert.strictEqual(p.hrTxt({ label: 'Марганецька МТГ' }), 'поруч: Марганецька МТГ');
});

test('впала у воду: значок і сплеск на воді, у громаді рахується за останнім названим місцем', () => {
  const p = page(), e = { status: 'ended', endK: 'water', t: 5, endP: { lat: 47.55, lon: 34.6 }, pts: [{ lat: 47.65, lon: 34.62, t: 4, label: 'Марганець' }] };
  p.endPt(e); p.endPt(e); assert.strictEqual(e.pts.length, 2, 'додається один раз'); assert.ok(e.pts[1].fin && e.pts[1].lat === 47.55); assert.strictEqual(p.hromE(e), 'Марганецька МТГ');
  const f = { ...e, endK: 'fell', pts: [e.pts[0]] }; p.endPt(f); assert.strictEqual(f.pts.length, 1);
});

test('мовчання каналу — не «неактивна»; перегляд минулого — за тими самими правилами', () => {
  assert.ok(!/неактивна · /.test(html)); assert.ok(!/можливо, вже не летить/.test(html)); assert.ok(/може ще летіти/.test(html));
  assert.ok(/try\{hromPt\(v\)\}catch\{\}try\{endPt\(v\)\}catch\{\}/.test(html));
  const srv = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8'); assert.ok(/acc: p\.acc, \.\.\.\(p\.aim \? \{ aim: p\.aim \} : \{\}\)/.test(srv));
});
