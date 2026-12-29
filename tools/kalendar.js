'use strict';
// Відновлює календар активності з дописів каналу: на кожну загрозу канал лишає один, останній допис із усім її шляхом, тож скільки таких дописів, стільки й загроз.
// node tools/kalendar.js 2026-12-19 2026-12-28 [дописи.json] > kalendar.json     (дописи.json — {номер: {t: час, h: HTML}}, якщо їх уже завантажено)
// Перевірено 29.12 на днях, які календар порахував повністю: 27.12 — 77 проти 79, 28.12 — 83 проти 85 (кілька дописів канал прибрав зовсім).
const fs = require('fs'), path = require('path'), { load } = require('../test/harness');
const CH = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'channels.json'), 'utf8')).channels[0], [from, to, file] = process.argv.slice(2);
const FIX = { '2026-12-23': 1 };   // день був завищений: 243 замість 155
async function read() {
  const got = {}; let before = '';
  for (; ;) {
    const h = await (await fetch('https://t.me/s/' + CH + before)).text(); let n = 0;
    for (const x of h.split('data-post="' + CH + '/').slice(1)) { const id = parseInt(x), t = (x.match(/<time datetime="([^"]+)"/) || [])[1], m = x.match(/<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/); if (t && !got[id]) { n++; got[id] = { t, h: m ? m[1] : '' }; } }
    const ids = Object.keys(got).map(Number); if (!n || Math.min(...ids.map(i => Date.parse(got[i].t))) < Date.parse(from) - 24 * 3600e3) return got;
    before = '?before=' + Math.min(...ids); await new Promise(r => setTimeout(r, 400));
  }
}
(async () => {
  const T = load(undefined, { exports: ['clean', 'rowsOf', 'isoDay', 'kyivHour'] }), g = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : await read(), days = {};
  for (const id of Object.keys(g).map(Number).sort((a, b) => a - b)) {
    const t = Date.parse(g[id].t), r = T.rowsOf({ text: T.clean(g[id].h), route: [] }); if (!r.all.size || !r.type) continue;
    const pm = T.kyivHour(t) * 60 + new Date(t).getUTCMinutes(); let back = 0; for (const l of r.all) { const d = (pm - (+l.slice(0, 2) * 60 + +l.slice(3, 5)) + 1440) % 1440; if (d <= 720 && d > back) back = d; }   // початок — найраніший рядок
    const t0 = t - back * 60000, k = T.isoDay(t0); if (k < from || k > to) continue;
    const d = days[k] || (days[k] = { n: 0, ty: {}, h: Array(24).fill(0), ...(FIX[k] ? { fix: 1 } : {}) }); d.n++; d.ty[r.type] = (d.ty[r.type] || 0) + 1; d.h[T.kyivHour(t0)]++;
  }
  console.log('{"about": "Дні календаря активності, відновлені з дописів каналу (tools/kalendar.js)", "days": {\n' + Object.keys(days).sort().map(k => '  "' + k + '": ' + JSON.stringify(days[k])).join(',\n') + '\n}}');
})();
