'use strict';
// Точки Нововоронцовки й Осокорівки з файлу власника (02.01.2027): короткі дописи місцевого джерела ставлять ціль на них. Дописи вигадані.
const test = require('node:test'), assert = require('node:assert'), { load } = require('./harness'), Z = require('../zakryti');
const T = load(undefined, { exports: ['MIS', 'makeRe', 'km', 'typeOf', 'countOf', 'parsePost'] }), NVN = 'сел. Нововоронцовка', OSN = 'с. Осокорівка';
const P = Z.places({ rows: T.MIS.list, homes: [OSN, NVN, "с. Мар'янське"], norm: T.norm, makeRe: T.makeRe, km: T.km }), NV = P.one(NVN), OS = P.one(OSN), MIN = 60000;
const f = (s, v) => P.find(s, v).map(x => x.r.short + (x.dir ? '>' : '')).join('+');

test('кожна точка файлу знаходиться за своєю назвою і стає на карту саме там', () => {
  const L = T.MIS.list.filter(r => r.inner); assert.strictEqual(L.length, 59);
  for (const r of L) { const v = r.label.endsWith('Осокорівка') ? OS : NV; assert.strictEqual(f(r.short, v), r.short, r.label); assert.strictEqual(f('Кружляє біля ' + r.short, v), r.short, r.label);
    const p = T.parsePost('mis/1', Date.now(), `🔴 Загроза FPV\n🔺 12:05 ${r.label}`, 'web').tracks[0].pts.at(-1); assert.strictEqual(p.label, r.label); assert.ok(T.km(p, r) < .02, r.label); }
});
test('відмінки, скорочення й російське написання', () => {
  for (const [s, r] of Object.entries({ 'Біля школи': 'Школа', 'біля школи 2': 'Школа 2', 'над 2 школою': 'Школа 2', 'На Вишках': 'Вишки', 'біля колгоспного двору': 'Колхозний двір', 'на трасі': 'Траса', 'біля Літвінова': 'Магазин Літвінов', '1 травня': 'Перше Травня', 'на новому кладовищі': 'Нове кладовище', 'над Хмельницького': 'Б.Хмельницького', 'біля Чернишенка': 'К.Чернишенко', 'белые камни': 'Білі Камні', 'пекарня': 'Пікарня', 'на Гривні': 'Гривня', "Пішов в бік Мар'янського": "В бік Мар'янське", "у бік Мар'янського": "В бік Мар'янське", 'на трасу': 'Траса>', 'на пляж': 'Пляж>', 'на Осокорівку': 'с. Осокорівка>' })) assert.strictEqual(f(s, NV), r, s);
  assert.strictEqual(f('біля Голівуду', OS), 'Голлівуд'); assert.strictEqual(P.find('над центром', OS)[0].r.label, 'Центр, Осокорівка'); assert.strictEqual(P.find('над центром', NV)[0].r.label, 'Центр, Нововоронцовка'); assert.strictEqual(P.find('FPV над центром', null)[0].r.label, 'Центр, Нововоронцовка', 'село не назвали — селище');
});
test('звичайні слова, схожі на назви, цілі не пересувають', () => {
  for (const s of ['В основному тихо', 'Міська рада повідомляє', 'ідеально видно', 'щасливої дороги', 'зібрали 500 гривень', 'обережно, летить низько', 'школярам додому', 'центральна новина', 'тапки']) assert.strictEqual(f(s, NV), '', s);
  assert.strictEqual(f('біля школи', OS), '', 'школа в Осокорівці — не та, що за сім кілометрів');
});
test('FPV іде за дописами точками файлу; шахед «в бік Мар\'янського» — напрямок, а не місце', () => {
  const D = { norm: T.norm, typeOf: T.typeOf, countOf: T.countOf || (() => 1) }, run = (ty, A) => Z.threats([{ id: 1, t: 0, text: '', key: 'k' }, ...A.map((text, i) => ({ id: i + 2, t: (i + 1) * MIN, text }))], D, P, () => ({ k: ty, p: NVN })).list[0];
  const x = run('fpv', ['Біля стадіону', 'на Тапі', "в бік Мар'янського"]); assert.deepStrictEqual(x.pts.map(p => p.r.short), [NVN, 'Стадіон', 'Тапа', "В бік Мар'янське"]);
  const y = run('drone', ["Пішов в бік Мар'янського"]); assert.deepStrictEqual(y.pts.map(p => p.r.short), [NVN]); assert.strictEqual(y.to.r.short, "с. Мар'янське");
});
