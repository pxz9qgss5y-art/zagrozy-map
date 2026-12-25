'use strict';
// Кнопка «Підтримати проект»: веде лише на Банку, на карті немає номера картки, місце — у «Ще» після інструментів
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const PUB = path.join(__dirname, '..', 'public'), H = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8'), URL_ = 'https://send.monobank.ua/jar/2TJ469PLK2';
const cut = (a, b) => { const i = H.indexOf(a), j = H.indexOf(b, i); assert.ok(i > 0 && j > i, a); return H.slice(i, j); };
function page() { const c = { esc: s => String(s).replace(/[&<>"']/g, x => '&#' + x.charCodeAt(0) + ';') }; c.window = c; vm.createContext(c); vm.runInContext(cut('const PID_URL=', "let fbKind='idea'"), c); return { c, html: () => vm.runInContext('pidHtml()', c) }; }
test('посилання, заголовок і текст — слово в слово, як дав власник', () => {
  const h = page().html(); assert.ok(h.includes(`href="${URL_}" target="_blank" rel="noopener"`)); assert.match(h, /<\/svg>Підтримати проект<\/a>/); assert.ok(h.includes('>На підтримку проекту</div>'));
  assert.ok(h.includes('<p>На підтримку проекту, оплату всіх серверних мереж та подальший розвиток проекту</p>')); assert.strictEqual(h.split('<div').length, h.split('</div>').length);
});
test('посилання з адмін-панелі замінює звичайне і не ламає розмітку', () => {
  const p = page(); p.c.PIDU = 'https://send.monobank.ua/jar/NEW"><img>'; assert.ok(!p.html().includes(URL_)); assert.ok(!p.html().includes('<img')); p.c.PIDU = ''; assert.ok(p.html().includes(URL_));
});
test('у «Ще» розділ стоїть після інструментів, тож «Укриття поруч» не зсувається; сховати його може власник', () => {
  const s = cut('function drawSettings(){', "bindSw($('#set'))"), a = s.indexOf('id="aCal"'), b = s.indexOf('${pidHtml()}'), z = s.indexOf('Зручність'); assert.ok(s.indexOf('id="aSh"') < a && a > 0 && b > a && z > b); assert.strictEqual(H.split('${pidHtml()}').length, 2, 'лише в одному місці'); assert.ok(H.includes('body.pvNoPid .pidW{display:none}'));
});
test('на карті немає номера картки', () => {
  const luhn = s => [...s].reverse().reduce((a, x, i) => { let n = +x; if (i % 2 && (n *= 2) > 9) n -= 9; return a + n; }, 0) % 10 === 0;
  for (const f of ['index.html', 'pravky.js']) for (const m of fs.readFileSync(path.join(PUB, f), 'utf8').matchAll(/(?<![\d.])[2-6]\d{3}(?:[ -]?\d{4}){3}(?![\d.])/g)) assert.ok(!luhn(m[0].replace(/\D/g, '')), f + ': схоже на номер картки');
});
