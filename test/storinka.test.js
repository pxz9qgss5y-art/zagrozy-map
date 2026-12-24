'use strict';
// Сторінка: налаштування не губляться після перезавантаження, а телефонні місця блоків справді діють
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const H = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');

test('кожне налаштування, яке сторінка читає, вона й зберігає («Офіційні тривоги» забувались)', () => {
  const i = H.indexOf('const P={on:'), code = H.slice(i, H.indexOf('let REPLAY=false', i)); assert.ok(i > 0 && code.includes('const save='));
  const run = store => { const c = { ls: { get: (k, d) => k in store ? JSON.parse(store[k]) : d, set: (k, v) => { store[k] = JSON.stringify(v); } } }; vm.createContext(c); vm.runInContext(code + ';globalThis.P=P;globalThis.save=save', c); return c; };
  const store = {}, a = run(store); assert.strictEqual(a.P.alarm, false, 'спершу шар вимкнений'); a.P.alarm = true; a.save(); assert.strictEqual(run(store).P.alarm, true, 'після перезавантаження лишається увімкненим');
  const read = [...code.matchAll(/ls\.get\('(\w+)'/g)].map(m => m[1]), lost = read.filter(k => !(k in store) && !H.includes("ls.set('" + k + "',"));
  assert.ok(read.length > 40); assert.deepStrictEqual(lost, []);
});

// Останнє слово в стилях: важить і точність правила, і місце у файлі. Лише для блоків #id, без !important
function bottom(id, cls = []) {
  const css = [...H.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, ''), rules = [];
  (function walk(s, on) { let i = 0; while (i < s.length) { const o = s.indexOf('{', i); if (o < 0) return; let d = 1, j = o + 1; while (d && j < s.length) { if (s[j] === '{') d++; else if (s[j] === '}') d--; j++; }
    const sel = s.slice(i, o).trim(), body = s.slice(o + 1, j - 1); if (sel.startsWith('@media')) walk(body, on && /max-width:899px/.test(sel) && !/landscape/.test(sel)); else if (sel[0] !== '@' && on) for (const x of sel.split(',')) rules.push([x.trim(), body]); i = j; } })(css, true);
  let best = null; rules.forEach(([sel, body], k) => { const m = sel.match(/^(?:body((?:\.[\w-]+)*) )?#(\w+)$/); if (!m || m[2] !== id || (m[1] || '').split('.').filter(Boolean).some(c => !cls.includes(c))) return;
    const b = body.match(/(?:^|;)\s*bottom:([^;]+)/); if (!b) return; const w = (sel.startsWith('body') ? 1 : 0) + 10 * (m[1] || '').split('.').filter(Boolean).length; if (!best || w >= best.w) best = { w, v: b[1].trim() }; });
  return best && best.v;
}
test('телефон: таймлайн над нижнім меню, радар і час «до вас» над шторкою', () => {
  const px = (v, vars) => { const e = v.replace(/var\(--(\w+)\)/g, (m, k) => vars[k]).replace(/calc|px/g, ''); assert.match(e, /^[\d\s+()-]+$/, v); return vm.runInNewContext(e); };
  for (const bot of [0, 34]) { const menu = 64 + bot, peek = { bot, shp: 176, eta: 0 }, hide = { bot, shp: 8, eta: 36 };
    assert.ok(px(bottom('tl'), peek) >= menu + 18, 'смуга часу вище за меню разом із круглою кнопкою');
    for (const id of ['radar', 'bigEta']) { assert.ok(px(bottom(id), peek) >= menu + 176, id + ' над згорнутою шторкою'); assert.ok(px(bottom(id), hide) >= menu, id + ' над меню, коли шторку сховано'); } }
});
