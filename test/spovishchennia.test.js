'use strict';
// Сповіщення біля води: чотири місця, які таблиця поставила ближче до берега, рахуються ще й від попередніх точок (local.json, alertAlso)
const test = require('node:test'), assert = require('node:assert'), { load } = require('./harness');
const T = load(undefined, { exports: ['pushCheck', 'markAlso', 'forApp', 'isAppBg', 'ALSO', 'MIS', 'km', 'CACHE_STATE', 'SFILE', 'VFILE', 'loc'] });
const at = (la, lo) => ({ lat: la, lon: lo });
const ev = (label, id = 'ShoKudaNik/1#0', more = {}) => { const r = T.MIS.labels.get(label), t = Date.now(); return { id, type: 'fpv', status: 'active', t, pts: [{ label: 'Нікополь — від ЛБЗ', acc: 'водосховище', lat: 47.511, lon: 34.396, t: t - 60000 }, { label, acc: r.acc, lat: r.lat, lon: r.lon, t }], ...more }; };
let sent = [];
function run(evs, places, prefs = {}) { sent = []; T.VAPID = { k: 1 }; T.CACHE_STATE[T.SFILE] = T.CACHE_STATE[T.VFILE] = 'ok'; T.sendPush = (id, m) => { sent.push(m); };
  T.SUBS = { ['п' + Math.random()]: { prefs: { places, ...prefs } } }; T.markAlso(evs); T.pushCheck(evs); T.pushCheck(evs); return sent; }

test('чотири місця: друга точка є в таблиці місць і далі ніж за 0,9 км від неї', () => {
  assert.deepStrictEqual([...T.ALSO.keys()].sort(), ['Капулівка', 'Новопавлівка, Нікополь', 'Покровське', 'Стара частина, Нікополь']);
  for (const [k, q] of T.ALSO) { const r = T.MIS.labels.get(k); assert.ok(r, k); const d = T.km(r, at(...q)); assert.ok(d > 0.9 && d < 3.5, k + ' ' + d); }
});
test('людина біля попередньої точки з малим радіусом отримує сповіщення — одне', () => {
  for (const [k, q] of T.ALSO) { const s = run([ev(k)], [{ n: 'Дім', lat: q[0], lon: q[1], r: 0.9 }]); assert.strictEqual(s.length, 1, k); assert.match(s[0].title, /дуже близько/); assert.match(s[0].body, /до точки на карті \d,\d км/); }
});
test('людина біля обох точок отримує одне сповіщення, а біля точки з таблиці — як раніше', () => {
  for (const [k, q] of T.ALSO) { const r = T.MIS.labels.get(k);
    assert.strictEqual(run([ev(k)], [{ n: 'Дім', lat: (r.lat + q[0]) / 2, lon: (r.lon + q[1]) / 2, r: 5 }]).length, 1, k);
    const s = run([ev(k)], [{ n: 'Дім', lat: r.lat, lon: r.lon, r: 1 }]); assert.strictEqual(s.length, 1, k); assert.doesNotMatch(s[0].body, /до точки на карті/); }
});
test('далеко від обох точок і біля інших місць нічого не змінилось', () => {
  assert.strictEqual(run([ev('Покровське')], [{ n: 'Дім', lat: 47.6, lon: 34.5, r: 3 }]).length, 0);
  const e = ev('Іллінка'); T.markAlso([e]); assert.ok(!e.pts[1].also);
  const o = ev('Капулівка', 'a/2#0', { status: 'ended' }); T.markAlso([o]); assert.ok(!o.pts[1].also, 'відбій не рахуємо');
});
test('сама ціль лишається на точці з таблиці, а вхідні точки не змінюються', () => {
  const e = ev('Стара частина, Нікополь'), p = e.pts[1]; T.markAlso([e]);
  assert.strictEqual(e.pts.length, 2); assert.strictEqual(e.pts[1].lat, p.lat); assert.strictEqual(e.pts[1].lon, p.lon); assert.ok(!p.also);
});
test('фонова служба додатка Android отримує другу точку перед останньою; сторінка в додатку — звичайні дані', () => {
  assert.ok(T.isAppBg('ZagrozyApp/1 Android')); assert.ok(!T.isAppBg('Mozilla/5.0 (Linux; Android 14) Chrome/120 ZagrozyApp/1')); assert.ok(!T.isAppBg(undefined));
  const e = ev('Новопавлівка, Нікополь'); T.markAlso([e]); const a = JSON.parse(T.forApp([e]))[0], q = T.ALSO.get('Новопавлівка, Нікополь');
  assert.strictEqual(a.pts.length, 3); assert.deepStrictEqual([a.pts[1].lat, a.pts[1].lon], [...q]); assert.strictEqual(a.pts[2].label, 'Новопавлівка, Нікополь'); assert.strictEqual(a.pts[2].lat, e.pts[1].lat);
});
test('сторінка: рівень небезпеки, звук і повідомлення рахують від ближчої точки', () => {
  const s = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'index.html'), 'utf8');
  const m = s.match(/\nconst (kmA=[^\n]*);/); assert.ok(m);
  const kmA = new Function('const R=Math.PI/180,km=(a,b)=>6371*Math.hypot((b.lon-a.lon)*R*Math.cos((a.lat+b.lat)/2*R),(b.lat-a.lat)*R);let ' + m[1] + ';return kmA')();
  const q = T.ALSO.get('Покровське'), r = T.MIS.labels.get('Покровське');
  assert.ok(kmA(at(...q), { lat: r.lat, lon: r.lon, also: q }) < 0.01); assert.ok(kmA(at(...q), r) > 3);
  assert.match(s, /kmA\(me,last\)<=3\)\|\|P\.places\.some\(pl=>kmA\(pl,last\)/); assert.match(s, /if\(kmA\(pl,L\)<=pl\.r\)/); assert.match(s, /da=kmA\(x,last\)/);
});
