'use strict';
// Мережа місць бачить маршрут цілі (звідки прилетіла, як повертала) і вчиться на лічильниках, якими вони були в ту мить (29.12)
const test = require('node:test'), assert = require('node:assert');
const C = require('../course');
const box = { S: 47.28, W: 33.55, N: 47.95, E: 35 }, T0 = Date.UTC(2026, 9, 1), MIN = 60000;
const A = { lat: 47.60, lon: 34.10 }, B = { lat: 47.60, lon: 34.40 }, X = { lat: 47.60, lon: 34.25 }, D = { lat: 47.60, lon: 34.33 }, E = { lat: 47.60, lon: 34.17 };
const rnd = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Із «Хрестове» летять однаково часто на схід і на захід — лічильник переходів тут безсилий; вирішує лише те, звідки ціль прилетіла.
// Щоразу інша назва попереднього місця, тож і лічильник «попереднє → звідси» нічого не підказує.
function world(n, ty, seed = 1) { const r = rnd(seed), out = [];
  for (let i = 0; i < n; i++) { const west = r() < 0.5, from = west ? A : B, to = west ? D : E, t = T0 + i * 40 * MIN, j = () => (r() - 0.5) * 0.01;
    out.push({ id: 'e' + i, type: ty, status: 'ended', pts: [
      { lat: from.lat + j(), lon: from.lon + j(), t, label: 'Звідки ' + i, acc: 'село' },
      { ...X, t: t + 5 * MIN, label: 'Хрестове', acc: 'село' },
      { ...to, t: t + 10 * MIN, label: west ? 'Східне' : 'Західне', acc: 'село' }] }); }
  return out; }
const live = (from, t = T0 + 400 * 864e5) => [{ ...from, t, label: 'Нове місце', acc: 'село' }, { ...X, t: t + 5 * MIN, label: 'Хрестове', acc: 'село' }];

test('наступне місце залежить від того, звідки ціль прилетіла, навіть коли лічильники порівну', () => {
  const m = C.trainModel(C.samplesFrom(world(260, 'drone')), box);
  const e = C.placesOf({ ...m, trustP: null }, 'drone', live(A)), w = C.placesOf({ ...m, trustP: null }, 'drone', live(B));
  assert.strictEqual(e[0].lb, 'східне', JSON.stringify(e)); assert.strictEqual(w[0].lb, 'західне', JSON.stringify(w));
  assert.ok(C.angD(e.dir.brg, 90) < 25 && C.angD(w.dir.brg, 270) < 25, JSON.stringify([e.dir, w.dir]));
});

test('шахед «Орієнтовно» дивиться туди, куди вказує мережа місць; шлях, як і був, до 2 км', () => {
  const m = C.trainModel(C.samplesFrom(world(260, 'drone')), box); m.trusted = true; m.trustG = [false, true, false]; m.trustP = [true, true, false]; m.moveP = [[false, false], [false, false], [false, false]];
  const c = C.courseOf(m, 'drone', live(B), { recent: [] });
  assert.ok(c && c.approx === true && c.conf == null && c.src === 'nn', JSON.stringify(c)); assert.ok(C.angD(c.brg, 270) < 25, JSON.stringify(c));
  assert.ok(C.km({ lat: c.path[0][0], lon: c.path[0][1] }, { lat: c.path[1][0], lon: c.path[1][1] }) <= 2.01);
  // мережа місць не надійна для шахедів — як раніше: «хвиля» або дві останні точки
  const k = C.courseOf({ ...m, trustP: [false, true, false] }, 'drone', live(B), { recent: [] }); assert.strictEqual(k.src, 'kin');
});

test('збережена стара мережа місць (14 входів) працює, доки не навчиться нова, і напрямку шахедам не задає', () => {
  const m = C.trainModel(C.samplesFrom(world(260, 'drone')), box), o = JSON.parse(JSON.stringify(C.serialize(m)));
  assert.strictEqual(o.rin, 23);
  o.rin = 14; delete o.R.nin; const W = []; for (let j = 0; j < o.R.H; j++) for (let k = 0; k < 14; k++) W.push(o.R.W1[j * 23 + k]); o.R.W1 = W;
  const b = C.deserialize(o); assert.ok(b && b.R.nin === 14); b.trusted = true; b.trustG = [false, true, false]; b.trustP = [true, true, false]; b.moveP = [[false, false], [false, false], [false, false]];
  const pl = C.placesOf(b, 'drone', live(A)); assert.ok(pl.length && pl.every(q => isFinite(q.p)), JSON.stringify(pl));
  assert.strictEqual(C.courseOf(b, 'drone', live(A), { recent: [] }).src, 'kin');
  const again = C.deserialize(JSON.parse(JSON.stringify(C.serialize(b)))); assert.strictEqual(again.R.nin, 14, 'стара мережа переживає ще одне збереження');
  assert.ok(C.RULES >= 4, 'нові правила навчання: сервер одразу вчить нову мережу');
});

test('навчальний приклад не бачить майбутнього: лічильники — лише з перельотів, що вже завершились', () => {
  // перші 200 цілей летять на схід, останні 60 — на захід; у прикладах перших двохсот «Західного» серед лічильників ще немає
  const ev = world(260, 'fpv').map((e, i) => { const p = e.pts.slice(); p[2] = { ...p[2], ...(i < 200 ? D : E), label: i < 200 ? 'Східне' : 'Західне' }; return { ...e, pts: p }; });
  const list = Object.values(C.samplesFrom(ev)).sort((a, b) => a.t - b.t), it = C.itemsLive(list, 1000, list); let r; do r = it.next(); while (!r.done);
  const at = i => r.value[i], cross = r.value.filter(x => x.n === 1);
  assert.ok(cross.length > 50, 'поки «Західного» ніхто не називав, його немає й серед кандидатів: ' + cross.length);
  assert.ok(at(r.value.length - 1).n >= 2);
});

test('навчання не займає сервер надовго: між паузами — мала частка роботи, результат той самий', () => {
  // навчання йде в тому самому процесі, що й карта: 29.12 два проходи без пауз на хвилину зупинили відповіді людям
  const S = C.samplesFrom(world(1500, 'fpv')), it = C.trainModelSteps(S, box, {}); let max = 0, sum = 0, n = 0, r;
  do { const c0 = process.cpuUsage(); r = it.next(); const c = process.cpuUsage(c0), ms = (c.user + c.system) / 1000; sum += ms; n++; if (ms > max) max = ms; } while (!r.done);
  assert.ok(n > 60, 'пауз замало: ' + n); assert.ok(max < Math.max(120, sum * 0.08), 'найдовший шматок без паузи ' + Math.round(max) + ' мс із ' + Math.round(sum));
  const strip = m => { const o = JSON.parse(JSON.stringify(C.serialize(m))); delete o.at; delete o.stat.at; return o; };
  assert.deepStrictEqual(strip(r.value), strip(C.trainModel(S, box, {})));
});
