'use strict';
// Версія карти рахується сама з вмісту файлів: зміна — нова версія (відкриті сторінки оновлюються), той самий вміст — та сама.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path');
const { load } = require('./harness');
const root = path.join(__dirname, '..');
function copy() { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'zagrozy-ver-'));
  for (const f of ['server.js', 'potik.js', 'course.js', 'time.js', 'nytky.js', 'mistsia.js', 'mistsia.csv', 'ukryttia.js', 'channels.json', 'local.json', 'far-cities.json']) if (fs.existsSync(path.join(root, f))) fs.copyFileSync(path.join(root, f), path.join(d, f));
  fs.cpSync(path.join(root, 'public'), path.join(d, 'public'), { recursive: true }); fs.cpSync(path.join(root, 'nets'), path.join(d, 'nets'), { recursive: true }); return d; }
test('версія: той самий вміст — та сама, змінена сторінка — нова', () => {
  const a = copy(), b = copy();
  fs.appendFileSync(path.join(b, 'public', 'index.html'), '\n<!-- зміна -->\n');
  const va = load(path.join(a, 'server.js')).VERSION, va2 = load(path.join(a, 'server.js')).VERSION, vb = load(path.join(b, 'server.js')).VERSION;
  assert.match(va, /^\d{4}-\d{2}-\d{2}\.[0-9a-f]{7}$/);
  assert.strictEqual(va, va2, 'перезапуск без змін нічого не перезавантажує');
  assert.notStrictEqual(va, vb, 'нова сторінка — нова версія');
});
test('мережа ризику прибрана з публічної карти', () => {
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(root, 'nets', 'vymykachi.json'), 'utf8')).ryzyk, false);
});
test('сторінка перезавантажується лише коли змінились її власні файли: версія сторінки окремо від версії сервера', () => {
  const a = copy(), b = copy();
  const lj = path.join(b, 'local.json'); fs.writeFileSync(lj, fs.readFileSync(lj, 'utf8').replace(/\s*$/, '\n\n'));   // зміна лише на сервері
  const A = load(path.join(a, 'server.js'), { exports: ['PAGE_VERSION'] }), B = load(path.join(b, 'server.js'), { exports: ['PAGE_VERSION'] });
  assert.notStrictEqual(A.VERSION, B.VERSION, 'версія сервера змінилась');
  assert.strictEqual(A.PAGE_VERSION, B.PAGE_VERSION, 'версія сторінки та сама — відкриті карти не перезавантажуються');
  const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
  assert.match(html, /v\.textContent=s\.server\|\|s\.version/, 'у налаштуваннях і відгуках — повна версія сервера');
});
test('усі файли, які читає сервер, входять до версії: інакше зміна в них не мала б нової версії', () => {
  const src = fs.readFileSync(path.join(root, 'server.js'), 'utf8'), list = src.slice(src.indexOf('const VERSION'), src.indexOf('const PAGE_VERSION'));
  const used = [...src.matchAll(/require\('\.\/([\w-]+(?:\.json)?)'\)|\brd\('([\w.-]+)'\)/g)].map(m => m[1] || m[2]).filter(f => f !== 'nets').map(f => /\.json$/.test(f) ? f : f + '.js');
  assert.ok(used.includes('alarms.js') && used.includes('alarm-regions.json'));
  for (const f of used) assert.ok(list.includes("'" + f + "'"), f + ' не враховано у версії');
  const page = src.slice(src.indexOf('const PAGE_VERSION'), src.indexOf("const http = require('http')"));
  assert.ok(page.includes('public/alarm-geo.json'), 'нові межі — нова сторінка: стара не знала б нових номерів');
});
