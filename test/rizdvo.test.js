'use strict';
// Різдвяні прикраси: лише шар поверх меню, зникають самі після 7 січня й не чіпають нічого, від чого залежить безпека.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..'), H = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8'), CSS = fs.readFileSync(path.join(root, 'public', 'rizdvo.css'), 'utf8');
const END = Date.UTC(2027, 0, 7, 22, 0);   // 8 січня 00:00 за Києвом
const SRC = (H.match(/<script>\n(\/\/ Різдвяні прикраси меню[\s\S]*?)<\/script>/) || [])[1];
// правила без коментарів і без самих малюнків
const RULES = [...CSS.replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\("[^"]*"\)/g, 'url()').replace(/@media[^{]*\{((?:[^{}]*\{[^{}]*\})*)\}/g, '$1').replace(/@keyframes\s+\w+\s*\{(?:[^{}]*\{[^{}]*\})*\}/g, '')
  .matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => [m[1].trim(), m[2]]);
function run(t) { const cls = new Set(), links = []; let tick = null, now = t;
  const ctx = { Date: Object.assign(function () { }, { parse: Date.parse, now: () => now }), setInterval: f => { tick = f; return 1; }, clearInterval: () => { tick = null; },
    document: { documentElement: { classList: { add: c => cls.add(c), remove: c => cls.delete(c) } }, createElement: () => { const l = { remove() { links.splice(links.indexOf(l), 1); } }; return l; }, head: { append: l => links.push(l) } } };
  vm.runInNewContext(SRC, ctx); return { cls, links, at(x) { now = x; if (tick) tick(); }, get tick() { return tick; } }; }
test('прикраси є до кінця 7 січня за Києвом і зникають самі, і на відкритій карті теж', () => {
  assert.ok(SRC, 'рядок вмикання в голові сторінки');
  const p = run(Date.UTC(2026, 11, 24, 0, 10)); assert.ok(p.cls.has('rz')); assert.strictEqual(p.links[0].href, 'rizdvo.css');
  p.at(END - 1000); assert.ok(p.cls.has('rz'), '7 січня ще є'); p.at(END); assert.ok(!p.cls.has('rz') && !p.links.length && !p.tick, 'опівночі зникли');
  const q = run(END); assert.ok(!q.cls.has('rz') && !q.links.length, 'пізніше файл навіть не вантажиться');
});
test('прикраси не затримують карту: стиль не стоїть у сторінці напряму', () => { assert.ok(!/<link[^>]*rizdvo/.test(H)); });
test('кожне правило діє лише з класом rz і нічого не міняє місцями', () => {
  assert.ok(RULES.length > 30);
  for (const [sel, body] of RULES) { for (const s of sel.split(/,(?![^(]*\))/)) assert.match(s.trim(), /^(html)?\.rz\b/, s);
    if (!/::(before|after)/.test(sel)) for (const d of body.split(';').map(x => x.split(':')[0].trim()).filter(Boolean)) if (!d.startsWith('--rz-')) assert.ok(/^background(-|$)/.test(d) || (d === 'position' && sel === '.rz #hud .cap'), sel + ' → ' + d); }
});
test('привітання новорічне скрізь: на заставці й наприкінці «Шарів» і «Налаштувань»', () => {
  const said = RULES.filter(([, b]) => /content:"З /.test(b));
  for (const id of ['#splash::after', '#lay::after', '#set::after']) assert.ok(said.some(([s, b]) => s.includes(id) && b.includes('content:"З Новим роком!"')), id);
  assert.ok(!/З Різдвом/.test(CSS + H));
});
test('прикраси не ловлять дотиків', () => {
  for (const [sel, body] of RULES) if (/content:/.test(body)) assert.match(body, /pointer-events:none/, sel);
});
test('карта, цілі, смуга «УВАГА», лічильник, картки й сповіщення без прикрас', () => {
  for (const [sel] of RULES) for (const s of sel.split(/,(?![^(]*\))/)) { const last = s.trim().split(/[\s>~+]+/).pop();
    assert.ok(!/#(map|cnt|banner|flash|alr|bigEta|toast|lvl)\b|\.(mk|card|thr|maplibregl)/.test(last), s); }
});
test('рух вимкнено в економ-режимі й коли телефон просить менше руху; під час небезпеки прикраси відступають', () => {
  assert.match(CSS, /prefers-reduced-motion:reduce/); assert.match(CSS, /body\.eco[^}]*animation:none/); assert.match(CSS, /#lvl\.l3~#tabbar::before[^{}]*#sheet::after\{opacity:\.35/); assert.match(CSS, /#tbC\.hot::before/);
  assert.match(CSS, /#lvl\.l1~#tabbar::after\{display:block;animation/, 'вогники миготять лише коли спокійно'); assert.match(CSS, /body\.eco #tabbar::after\{animation:none/); assert.match(CSS, /#lvl:not\(\.l1\)~#sheet :is\(#lay,#set\)::after\{color:transparent/, 'привітання видно лише в спокої');
});
test('зміна прикрас — нова версія сторінки', () => {
  const src = fs.readFileSync(path.join(root, 'server.js'), 'utf8'); assert.strictEqual(src.split("'public/rizdvo.css'").length, 3);
});
