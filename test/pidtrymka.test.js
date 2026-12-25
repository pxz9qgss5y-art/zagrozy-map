'use strict';
// Кнопка «Підтримати проект»: веде лише на Банку, на карті немає номера картки, місце — перший екран і «Ще», загроза завжди важливіша
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const PUB = path.join(__dirname, '..', 'public'), H = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8'), URL_ = 'https://send.monobank.ua/jar/2TJ469PLK2';
const cut = (a, b) => { const i = H.indexOf(a), j = H.indexOf(b, i); assert.ok(i > 0 && j > i, a); return H.slice(i, j); };
function page() {
  const els = {}, $ = q => els[q] || (els[q] = { innerHTML: '', onclick: null, cls: new Set(), classList: { add: x => els[q].cls.add(x), remove: x => els[q].cls.delete(x) } }), timers = [], c = { $, esc: s => String(s).replace(/[&<>"']/g, x => '&#' + x.charCodeAt(0) + ';'), setTimeout: f => timers.push(f) };
  c.window = c; vm.createContext(c); vm.runInContext(cut('const PID_URL=', "let fbKind='idea'"), c); return { c, $, timers, html: () => vm.runInContext('pidHtml()', c), open: () => vm.runInContext('openPid()', c) };
}
test('посилання, заголовок і текст — слово в слово, як дав власник', () => {
  const h = page().html(); assert.ok(h.includes(`href="${URL_}" target="_blank" rel="noopener"`)); assert.match(h, /<\/svg>Підтримати проект<\/a>/); assert.ok(h.includes('>На підтримку проекту</div>'));
  assert.ok(h.includes('<p>На підтримку проекту, оплату всіх серверних мереж та подальший розвиток проекту</p>')); assert.strictEqual(h.split('<div').length, h.split('</div>').length);
});
test('посилання з адмін-панелі замінює звичайне і не ламає розмітку', () => {
  const p = page(); p.c.PIDU = 'https://send.monobank.ua/jar/NEW"><img>'; assert.ok(!p.html().includes(URL_)); assert.ok(!p.html().includes('<img')); p.c.PIDU = ''; assert.ok(p.html().includes(URL_));
});
test('у «Ще» розділ стоїть після інструментів, тож «Укриття поруч» не зсувається; сховати його може власник', () => {
  const s = cut('function drawSettings(){', "bindSw($('#set'))"), a = s.indexOf('id="aCal"'), b = s.indexOf('${pidHtml()}'), z = s.indexOf('Зручність'); assert.ok(s.indexOf('id="aSh"') < a && a > 0 && b > a && z > b); assert.strictEqual(H.split('${pidHtml()}').length, 2, 'лише в одному місці'); assert.ok(H.includes('body.pvNoPid :is(.pidW,.pidCh){display:none!important}'));
});
test('перший екран: кнопка в ряду під рівнем, дотик показує текст, перехід до Банки закриває вікно', () => {
  const s = cut('function chips(){', '\n}'); assert.match(s, /innerHTML='<button class="pidCh">'\+HEART\+'Підтримати проект<\/button>'\+Object/); assert.ok(s.includes("$('#chips .pidCh').onclick=openPid"));
  const p = page(); p.open(); const h = p.$('#helpB').innerHTML; assert.ok(h.startsWith('<h3>На підтримку проекту</h3>')); assert.ok(h.includes('оплату всіх серверних мереж та подальший розвиток проекту')); assert.ok(h.includes(URL_)); assert.ok(p.$('#help').cls.has('show'));
  p.$('#helpB .pidGo').onclick(); assert.ok(p.$('#help').cls.has('show'), 'посилання встигає спрацювати'); p.timers.shift()(); assert.ok(!p.$('#help').cls.has('show'));
});
test('загроза важливіша: за УВАГИ кнопка стихає, за НЕБЕЗПЕКИ зникає разом зі своїм вікном', () => {
  assert.ok(H.includes('#lvl.l3~#chips .pidCh{display:none}')); assert.ok(H.includes('#lvl.l2~#chips .pidCh{')); assert.ok(H.indexOf('id="lvl"') < H.indexOf('id="chips"'), 'правило ~ працює лише для наступних елементів'); assert.ok(H.indexOf('.pidCh{flex:none') < H.indexOf('#lvl.l3~#chips .pidCh'));
  assert.ok(cut("if(lv===3&&!was.includes('l3')){", '\n').includes("if($('#helpB .pidM'))$('#help').classList.remove('show')")); assert.match(H, /c\.style\.order=n>0\?-n:0/, 'типи, які зараз у небі, стають перед кнопкою');
});
test('на карті немає номера картки', () => {
  const luhn = s => [...s].reverse().reduce((a, x, i) => { let n = +x; if (i % 2 && (n *= 2) > 9) n -= 9; return a + n; }, 0) % 10 === 0;
  for (const f of ['index.html', 'pravky.js']) for (const m of fs.readFileSync(path.join(PUB, f), 'utf8').matchAll(/(?<![\d.])[2-6]\d{3}(?:[ -]?\d{4}){3}(?![\d.])/g)) assert.ok(!luhn(m[0].replace(/\D/g, '')), f + ': схоже на номер картки');
});
