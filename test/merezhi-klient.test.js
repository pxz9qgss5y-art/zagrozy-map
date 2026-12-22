'use strict';
// Підказки допоміжних мереж на сторінці (public/merezhi.js): перевіряємо в пісочниці без браузера.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'public', 'merezhi.js'), 'utf8');

function page(S, o = {}) {
  const store = { ...(o.ls || {}) }, els = {}, el = id => els[id] || (els[id] = { id, textContent: '', innerHTML: '', added: [], insertAdjacentHTML(w, h) { this.added.push(h); } }), lines = [];
  const ctx = { console, Date, Math, JSON, Object, Array, String, Set, Map, Number, Promise, setInterval() { }, setTimeout() { },
    document: { head: { appendChild() { } }, createElement: () => ({ set textContent(v) { } }), querySelector: q => el(q), addEventListener() { }, hidden: true },
    ls: { get: (k, d) => k in store ? store[k] : d, set: (k, v) => { store[k] = v; } }, esc: s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])),
    hm: () => '16:10', shortPl: s => String(s).split(',')[0], $: q => el(q), P: { tab: 'now', places: o.places || [] }, me: null, REPLAY: !!o.replay, data: o.data || [], AREAS: { 'Марганецька МТГ': [[[1, 1], [2, 2]]], 'Покровська СТГ': [[[1, 1], [2, 2]]] },
    hromOf: p => p.h, TO: () => undefined, map: {}, L: { layerGroup: () => ({ addTo() { return this; }, clearLayers() { lines.length = 0; } }), polyline: (l, s) => ({ addTo() { lines.push(s); } }) },
    fetch: () => Promise.reject(new Error('без мережі')) };
  ctx.window = ctx; vm.createContext(ctx);
  // сторінка карти оголошує ці функції сама; merezhi.js лише обгортає їх
  vm.runInContext(`function icon(e){return {html:'<span class="mk"><span class="lift">X</span></span>'}} function card(e){return '<button><span class="cp">місце</span><span class="cm">час</span></button>'}
    function quickCard(id){} function openDetail(id){} function setList(l,h){last=h;return true} function quietText(){return 'Тихо вже 20 хв'} function drawLevel(){} function drawHot(){return new Map(hot)} function drawLayers(){} function drawAll(){}
    var last='', hot=[];`, ctx);
  vm.runInContext(SRC, ctx); ctx.__nets.S = S; return { ctx, els, lines, el };
}
const S0 = { wave: [{ h: 'Марганецька МТГ', g: 'fpv', p: 82 }], risk: [{ h: 'Покровська СТГ', p: 57, u: 31 }], quiet: null, on: {} };

test('блок над списком каже лише «можуть летіти ще» і «вища, ніж зазвичай»', () => {
  const { ctx } = page(S0), h = ctx.__nets.block();
  assert.match(h, /Марганецька: можуть летіти ще/); assert.match(h, /8 з 10/); assert.match(h, /Покровська \(57% за годину, зазвичай о цій порі 31%\)/);
  assert.doesNotMatch(h.replace(/не означає, що безпечно/g, ''), /безпечно|спокійно|низьк|можна виходити/i);
});
test('без підказок блоку немає зовсім: карта не каже, що загрози мало', () => { const { ctx } = page({ wave: [], risk: [], quiet: null, on: {} }); assert.strictEqual(ctx.__nets.block(), ''); ctx.setList(null, 'СПИСОК'); assert.strictEqual(ctx.last, 'СПИСОК'); });
test('є свої місця — показуємо підказки лише для їхніх громад', () => { const { ctx } = page(S0, { places: [{ n: 'Дім', h: 'Покровська СТГ' }] }), h = ctx.__nets.block(); assert.doesNotMatch(h, /Марганецька/); assert.match(h, /Покровська/); });
test('незвична тиша: зеленого «Тихо вже…» немає, а «СПОКІЙНО» пояснено', () => {
  const { ctx, el } = page({ ...S0, wave: [], quiet: { since: 1, min: 200 } }); assert.strictEqual(ctx.quietText(), ''); el('#lvlT').textContent = 'СПОКІЙНО'; ctx.drawLevel(); assert.match(el('#lvlD').textContent, /не означає, що загроз немає/);
  const b = page({ ...S0, wave: [] }); assert.strictEqual(b.ctx.quietText(), 'Тихо вже 20 хв');
});
test('сумнівне місце: «?» на значку, пояснення в картці; завершена ціль — без позначки', () => {
  const e = { id: 'a', status: 'active', sus: { p: 80, km: 28, from: 'Стара частина' } }, { ctx, el } = page(S0, { data: [e] });
  assert.match(ctx.icon(e).html, /nsus/); assert.match(ctx.card(e), /Місце під сумнівом/); ctx.openDetail('a'); assert.match(el('#det .facts').added[0], /Сама загроза справжня/); assert.match(el('#det .facts').added[0], /за 28 км/);
  assert.doesNotMatch(ctx.icon({ ...e, status: 'ended' }).html, /nsus/);
});
test('невідоме місце: громада лише коли мережа впевнена; текст каналу екрановано', () => {
  const e = { id: 'a', status: 'active', hint: { txt: '<img src=x>', t: 1, h: 'Покровська СТГ', p: 91 } }, { ctx } = page(S0, { data: [e] }), h = ctx.card(e);
  assert.match(h, /Покровська громада \(91%\)/); assert.doesNotMatch(h, /<img/); assert.doesNotMatch(ctx.card({ ...e, hint: { txt: 'Х', t: 1 } }), /громада/);
});
test('контур ризику: громаду з ціллю не перемальовуємо', () => { const a = page(S0); a.ctx.drawHot(); assert.strictEqual(a.lines.length, 1); const b = page(S0); b.ctx.hot = [['Покровська СТГ', 1]]; b.ctx.drawHot(); assert.strictEqual(b.lines.length, 0); });
test('кожну підказку можна вимкнути окремо', () => {
  const e = { id: 'a', status: 'active', sus: { p: 80, km: 28, from: 'X' }, hint: { txt: 'Y', t: 1 } };
  assert.doesNotMatch(page(S0, { ls: { nets: { khvyli: false } } }).ctx.__nets.block(), /летіти ще/); assert.doesNotMatch(page(S0, { ls: { nets: { ryzyk: false } } }).ctx.__nets.block(), /Вища ймовірність/);
  assert.doesNotMatch(page(S0, { ls: { nets: { pomylky: false } } }).ctx.icon(e).html, /nsus/); assert.match(page(S0, { ls: { nets: { pomylky: false } } }).ctx.card(e), /карта цього місця не знає/);
  assert.doesNotMatch(page({ ...S0, on: { khvyli: false } }).ctx.__nets.block(), /летіти ще/, 'вимкнено на сервері');
});
test('таймлайн минулого — без підказок', () => assert.strictEqual(page(S0, { replay: true }).ctx.__nets.block(), ''));
