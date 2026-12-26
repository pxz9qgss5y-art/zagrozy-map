'use strict';
// «Транзит в напрямку Херсонщини» з Осокорівки (26.12, ціль №70): найближча межа Херсонської області — позаду, бо Осокорівка сама в ній,
// і значок летів на північний схід. Тепер — до точки виходу з таблиці власника.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./harness');
test('транзит на Херсонщину летить до точки з таблиці, а не назад до межі області', () => {
  const T = load(undefined, { exports: ['transitCourse'] });
  const t = Date.UTC(2026, 11, 26, 18, 49);
  const e = { id: 'x', type: 'drone', status: 'active', exp: t + 40 * 60000, toward: { label: 'Херсонщини', transit: true, t, obl: '23' },
    pts: [{ lat: 47.44067, lon: 33.91856, t: t - 3 * 60000, label: 'Осокорівка', acc: 'село' }] };
  const c = T.transitCourse(e, t + 60000);
  assert.ok(c && c.src === 'transit', JSON.stringify(c));
  const end = c.path[c.path.length - 1];
  assert.ok(Math.abs(end[0] - 47.409145) < 1e-4 && Math.abs(end[1] - 33.986988) < 1e-4, 'точка з таблиці: ' + JSON.stringify(end));
  assert.ok(c.brg > 90 && c.brg < 180, 'на південний схід, над водою, а не на північний схід: ' + c.brg);
});
