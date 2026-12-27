'use strict';
// «Транзит в напрямку Херсонщини» з Осокорівки (26.12, ціль №70): найближча межа області — позаду, у бік Дніпропетровщини, і значок летів на
// північний схід. Правило власника (27.12): до найближчої межі в бік неокупованої Херсонщини, долітає й зникає, тільки не в бік Дніпропетровщини.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');
const t = Date.UTC(2026, 11, 26, 18, 49);
const run = (T, p) => T.transitCourse({ id: 'x', type: 'drone', status: 'active', exp: t + 40 * 60000, toward: { label: 'Херсонщини', transit: true, t, obl: '23' },
  pts: [{ ...p, t: t - 3 * 60000, label: 'x', acc: 'село' }] }, t + 60000);
test('транзит на Херсонщину з Осокорівки (вже в неокупованій частині) — далі вглиб, на південний захід, не назад у Дніпропетровщину', () => {
  const T = load(undefined, { exports: ['transitCourse'] });
  const c = run(T, { lat: 47.44067, lon: 33.91856 });
  assert.ok(c && c.src === 'transit', JSON.stringify(c));
  assert.ok(c.brg > 180 && c.brg < 270, 'на південний захід: ' + c.brg);
  const end = c.path[c.path.length - 1]; assert.ok(end[0] < 47.44 && end[1] < 33.9, JSON.stringify(end));
});
test('транзит на Херсонщину з Нікополя чи Покрова — до найближчої межі неокупованої Херсонщини, на захід', () => {
  const T = load(undefined, { exports: ['transitCourse'] });
  for (const p of [{ lat: 47.567, lon: 34.396 }, { lat: 47.65, lon: 34.12 }, { lat: 47.55, lon: 33.98 }]) {
    const c = run(T, p); assert.ok(c, JSON.stringify(p));
    assert.ok(c.brg > 200 && c.brg < 270, 'на захід чи південний захід: ' + c.brg + ' з ' + JSON.stringify(p));
    const end = c.path[c.path.length - 1]; assert.ok(end[1] < 34.05 && end[0] < 47.53, 'біля межі Херсонщини: ' + JSON.stringify(end));
  }
});
