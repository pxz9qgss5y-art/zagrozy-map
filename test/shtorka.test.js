'use strict';
// Нижня шторка: ховається зовсім і повертається. Беремо справжній код і стилі з index.html, розміри — як на телефонах.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const H = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');
const cut = (a, b) => { const i = H.indexOf(a), j = H.indexOf(b, i); assert.ok(i > 0 && j > i, a); return H.slice(i, j); };
const MENU = 64, SCREENS = { 'iPhone 15': [393, 852, 59, 34], 'iPhone 15, коротка сторінка': [393, 793, 59, 34], 'iPhone SE': [375, 548, 0, 0], 'Android 360': [360, 740, 0, 0], 'Android 412': [412, 867, 0, 0], 'малий': [320, 500, 0, 0] };

function page([w, h, top, bot], store = {}) {
  const els = {}, win = {}, calls = [], timers = [];
  const mk = id => {
    const cl = new Set(), L = {};
    return els[id] = { id, L, style: { transform: '' }, dataset: {}, scrollTop: 0, textContent: '', innerHTML: '', offsetHeight: id === '#tabbar' ? MENU + bot : 0, offsetLeft: 0, offsetWidth: 40, setAttribute() { }, addEventListener: (k, f) => { L[k] = f; }, click() { this.onclick && this.onclick({}); },
      closest: () => id === '#shUp' ? els[id] : null, querySelectorAll: () => id === '#tabbar' ? ['tbMap', 'tbList', 'tbC', 'tbLay', 'tbMore'].map(x => Object.assign($('#' + x), { id: x })) : [], getBoundingClientRect: () => id === '#tabbar' ? { top: c.innerHeight - MENU - bot } : { top: 0, bottom: top + 154 },
      classList: { add: (...a) => a.forEach(x => cl.add(x)), remove: (...a) => a.forEach(x => cl.delete(x)), contains: x => cl.has(x), toggle: (x, on) => { const v = on === undefined ? !cl.has(x) : !!on; v ? cl.add(x) : cl.delete(x); return v; } } };
  };
  const $ = q => els[q] || mk(q), body = mk('body');
  const c = { console, Math, Object, Set, $, innerWidth: w, innerHeight: h, PIN: null, REPLAY: false, P: {}, view: 'list', sel: null, closePm() { }, drawMap() { }, drawList() { }, drawLayers() { }, drawSettings() { }, openShelter() { }, openSum() { }, openDetail(id) { c.sel = id; c.go('det'); }, visible: () => [], thrN: a => a.length, filtersOn: () => 0, dangerOf: () => null,
    ls: { get: (k, d) => k in store ? store[k] : d, set: (k, v) => { store[k] = v; } }, performance: { now: () => c.now }, now: 0, requestAnimationFrame() { }, setInterval() { }, setTimeout: f => timers.push(f), addEventListener: (k, f) => { (win[k] = win[k] || []).push(f); }, document: { body, querySelectorAll: () => [], querySelector: $ }, map: { flyTo() { }, project: () => ({ add: a => a }), unproject: p => { calls.push(p); return p; }, getZoom: () => 12 }, L: { latLng: x => x }, reduce: 1 };
  Object.defineProperty($('#sheet'), 'offsetHeight', { get: () => c.innerHeight - top - 128 - bot });   // як у стилях телефона: calc(100% - top - 128px - bot)
  c.window = c; vm.createContext(c);
  const code = cut('const wideUI=', '\n') + '\n' + cut('const sheetVisible=', '// ===================== Прогноз руху') + cut('const sheet=$(', '// ===================== Список / хроніка') + cut('function tabUI(){', 'function drawSettings(){') + cut("$('#tbMap').onclick", 'setInterval(()=>{try{tabUI') + H.match(/window\.APPtap=.*/)[0] + '\n' + H.match(/window\.APPback=.*/)[0] + '\nvar PICK=null;setSheet(lowS,false);';
  vm.runInContext(code, c);
  const ev = s => vm.runInContext(s, c), fire = (k, y) => (win[k] || []).forEach(f => f({ clientY: y }));
  return { c, $, ev, store, calls, st: () => ev('sheetState'), has: x => body.classList.contains(x), y: () => +$('#sheet').style.transform.match(/-?[\d.]+/)[0], run: () => { while (timers.length) timers.shift()(); }, resize: (a, b) => { c.innerWidth = a; c.innerHeight = b; fire('resize'); },
    drag(id, dy, ms = 600) { const e = $(id); e.L.pointerdown({ target: e, clientY: 300 }); for (let i = 1; i <= 10; i++) { c.now += ms / 10; fire('pointermove', 300 + dy * i / 10); } c.dragCls = $('#sheet').classList.contains('drag'); fire('pointerup', 300 + dy); if (Math.abs(dy) < 5 && e.onclick) e.onclick({}); } };
}

for (const [name, scr] of Object.entries(SCREENS)) test('шторка ховається зовсім і повертається: ' + name, () => {
  const p = page(scr), h = p.$('#sheet').offsetHeight; assert.strictEqual(p.st(), 'peek'); assert.strictEqual(h - p.y(), 176, 'спершу — смужка');
  p.drag('#grab', 170); assert.strictEqual(p.st(), 'hide'); assert.strictEqual(p.y(), h, 'над меню нічого не лишилось'); assert.ok(p.has('sh-hide') && p.has('sh-peek'), 'таймлайн, радар і час «до вас» працюють, як біля смужки');
  assert.strictEqual(p.ev('sheetVisible()'), MENU + scr[3], 'карту закриває лише меню'); assert.ok(p.$('#tbMap').classList.contains('on'));
  p.drag('#shUp', 0); assert.strictEqual(p.st(), 'peek', 'дотик до ручки'); assert.ok(!p.has('sh-hide')); p.drag('#grab', 60, 60); assert.strictEqual(p.st(), 'hide', 'короткий змах униз'); p.drag('#shUp', -150); assert.ok(p.c.dragCls && p.st() !== 'hide', 'протяг угору за ручку');
});
test('меню: «Карта» звільняє карту й повертає смужку, інші вкладки відкривають панель', () => {
  const p = page(SCREENS['iPhone 15']); p.$('#tbMap').click(); assert.strictEqual(p.st(), 'hide'); p.$('#tbMap').click(); assert.strictEqual(p.st(), 'peek'); p.$('#tbMap').click();
  p.$('#tbList').click(); assert.strictEqual(p.st(), 'half'); p.$('#tbMap').click(); assert.strictEqual(p.st(), 'hide');
  for (const b of ['#tbLay', '#tbMore']) { p.$(b).click(); assert.strictEqual(p.st(), 'full'); p.$(b).click(); assert.strictEqual(p.st(), 'hide', 'закрита панель не лишає смужки'); assert.strictEqual(p.c.view, 'list'); }
  p.c.REPLAY = true; p.$('#tbMap').click(); assert.strictEqual(p.st(), 'hide', 'на таймлайні «Карта» нічого не перемикає');
});
test('сховані налаштування: ручка повертає список загроз, а не їх', () => {
  const p = page(SCREENS['iPhone 15']); p.$('#tbMore').click(); p.ev("setSheet('hide')"); p.run(); assert.strictEqual(p.c.view, 'list'); assert.strictEqual(p.st(), 'hide');
  p.ev("go('det');setSheet('hide')"); p.run(); assert.strictEqual(p.c.view, 'det', 'обрана ціль лишається обраною');
});
test('загрозу видно й зі схованою шторкою: сповіщення, дотик у застосунку, «Показати»', () => {
  for (const act of ["openDetail('x')", "APPtap('x')"]) { const p = page(SCREENS['Android 412'], { shLow: 'hide' }); assert.strictEqual(p.st(), 'hide'); p.ev(act); assert.strictEqual(p.st(), 'half'); assert.strictEqual(p.ev('APPback()'), true); assert.strictEqual(p.c.view, 'list'); }
  const p = page(SCREENS['Android 412'], { shLow: 'hide' }); assert.strictEqual(p.ev('APPback()'), false, 'кнопка «Назад» з вільної карти закриває застосунок, як і раніше');
});
test('шторка лишається, як її лишили: і після перезавантаження, і після повороту', () => {
  const p = page(SCREENS['iPhone 15']); assert.strictEqual(p.store.shLow, undefined); p.drag('#grab', 170); assert.strictEqual(p.store.shLow, 'hide'); assert.strictEqual(page(SCREENS['iPhone 15'], p.store).st(), 'hide');
  p.resize(852, 393); p.$('#tbMap').click(); assert.strictEqual(p.st(), 'hide', 'боком панель збоку, шторка не рухається'); p.resize(393, 852); assert.strictEqual(p.y(), p.$('#sheet').offsetHeight);
  p.drag('#shUp', 0); assert.strictEqual(page(SCREENS['iPhone 15'], p.store).st(), 'peek'); assert.strictEqual(page(SCREENS['iPhone 15'], { shLow: 'щось' }).st(), 'peek');
});
test('карта центрує ціль у вільній частині: сховали шторку — ціль нижче', () => {
  const p = page(SCREENS['iPhone 15']), off = () => { p.calls.length = 0; p.ev("focus([47.5,34.3],14)"); return p.calls[0][1]; }, a = off(); p.ev("setSheet('hide')"); assert.strictEqual(a - off(), 88);
});
test('стилі: схована шторка не лишає сліду, ручка є лише на телефоні, боком панель на місці', () => {
  const ph = cut('@media(max-width:899px){\n #tabbar', '\n}\n'), wide = cut('@media(min-width:900px),(orientation:landscape)', '/* хвиля 3');
  assert.match(ph, /body\.sh-hide #sheet\{visibility:hidden\}/); assert.match(ph, /#sheet\.drag\{visibility:visible!important\}/); assert.match(ph, /body\.sh-hide #shUp\{display:grid\}body\.replay #shUp,body\.pick #shUp,body\.tv #shUp\{display:none\}/); assert.match(ph, /#shUp\{[^}]*touch-action:none/);
  assert.match(H, /\n#tabbar,#shUp\{display:none\}/); assert.match(wide, /body\.sh-hide #sheet\{visibility:visible\}#shUp\{display:none!important\}/);
  const z = id => +H.match(new RegExp('\\n ?' + id + '\\{[^}]*z-index:(\\d+)'))[1]; assert.ok(z('#shUp') < z('#pm') && z('#shUp') < z('#toast'), 'ручка нижче за меню шпильки й сповіщення про загрозу');
  assert.ok(!/setSheet\('peek'\)/.test(H.replace(/pull\.onclick=.*/, '')), 'карту показуємо так, як людина лишила шторку');
});
test('комп’ютер: те саме меню, що й на телефоні; «Карта» ховає панель, решта її повертає', () => {
  for (const scr of [[1440, 900, 0, 0], [1024, 768, 0, 0], [932, 430, 0, 21], [844, 390, 0, 21]]) {
    const p = page(scr), off = () => p.has('w-hide'), on = () => ['tbMap', 'tbList', 'tbLay', 'tbMore'].filter(b => p.$('#' + b).classList.contains('on')).join();
    p.ev('tabUI()'); assert.deepStrictEqual([off(), on(), p.c.view], [false, 'tbList', 'list'], scr.join());
    p.$('#tbLay').click(); assert.deepStrictEqual([off(), on(), p.c.view], [false, 'tbLay', 'lay']); p.$('#tbLay').click(); assert.strictEqual(p.c.view, 'list', 'повторне натискання закриває «Шари»');
    p.$('#tbMore').click(); assert.deepStrictEqual([on(), p.c.view], ['tbMore', 'set']); p.$('#tbLay').click(); assert.strictEqual(p.c.view, 'lay');
    p.$('#tbMap').click(); assert.deepStrictEqual([off(), on(), p.c.view], [true, 'tbMap', 'list']); p.$('#tbMap').click(); assert.deepStrictEqual([off(), on()], [false, 'tbList']);
    for (const f of [() => p.$('#tbList').click(), () => p.$('#tbLay').click(), () => p.$('#tbMore').click(), () => p.ev("openDetail('x')"), () => p.ev("openDetail('x')")]) { p.$('#tbMap').click(); assert.ok(off()); f(); assert.ok(!off(), 'панель повернулась'); }
    assert.strictEqual(p.st(), 'peek', 'телефонна шторка не рухається'); assert.strictEqual(p.store.shLow, undefined);
  }
  const m = page(SCREENS['iPhone 15']); for (const b of ['#tbMap', '#tbLay', '#tbMore', '#tbMap']) { m.$(b).click(); assert.ok(!m.has('w-hide'), 'на телефоні — як було'); }
});
test('стилі комп’ютера: меню видно, панель стоїть над ним, кнопки ті самі, що й на телефоні', () => {
  const pc = cut('@media(min-width:900px){\n #tabbar', '\n@media(min-width:900px) and (max-height:500px)'), px = (q, k) => +pc.match(new RegExp(q + '\\{(?:[^}]*;)?' + k + ':(\\d+)px'))[1];
  assert.match(pc, /#tabbar\{[^}]*display:flex/); assert.match(pc, /body\.tv #tabbar\{display:none\}/); assert.match(pc, /#setBtn\{display:none!important\}/, 'налаштування — у «Ще», як на телефоні');
  assert.ok(px('#sheet', 'bottom') >= px('#tabbar', 'bottom') + px('#tabbar', 'height') + 8, 'панель не лягає на меню');
  const b = H.indexOf('\n#tabbar>button{'), ph = H.indexOf('@media(max-width:899px){\n #tabbar'); assert.ok(b > 0 && b < ph, 'вигляд кнопок спільний'); assert.match(H, /body\.w-hide #sheet\{visibility:hidden\}/);
});
test('iPhone, карта з іконки: сторінка заввишки з екран, без смуги під меню; в інших браузерах без змін', () => {
  assert.match(H, /@supports \(-webkit-touch-callout:none\)\{@media\(display-mode:standalone\)\{html\{min-height:min\(100lvh,calc\(100% \+ env\(safe-area-inset-top\)\)\)\}html,body\{overflow:visible\}\}\}/);
  assert.ok(H.indexOf('html,body{height:100%') < H.indexOf('@supports (-webkit-touch-callout:none)'), 'правило має стояти після загального');
});
