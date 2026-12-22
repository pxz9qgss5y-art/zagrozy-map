'use strict';
// Прогін старих дописів каналу через розпізнавання й склеювання цілей сервера «у минулому» (свій годинник),
// щоб отримати маршрути цілей за місяці — навчальні дані для нейромережі курсу.
// Запуск: node tools/replay-history.js <дописи.jsonl> [ще.jsonl …] --gz=gz.json --out=маршрути.json [--from=2026-10-01] [--to=…] [--life=життя.json]
//   --life: ще й життя кожної цілі (як і коли закінчилась) — дані для мережі часу (time.js)
//   gz.json — з tools/gazetteer-from-live.js (або --places=places.json — лише /api/places)
//   дописи.jsonl — з tools/tg-history.js; places.json — населені пункти й точки з /api/places живої карти
//   (повної бази OSM тут немає, тож вулиці розпізнаються гірше, ніж на живій карті).
// Вихід: масив цілей у форматі /api/replay (id, type, status, t, pts…), який читають tools/eval-course.js і course.samplesFrom.
const fs = require('fs'), path = require('path');
const { load } = require('../test/harness');
const args = process.argv.slice(2), files = args.filter(a => !a.startsWith('--')), opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const i = a.indexOf('='); return [a.slice(2, i < 0 ? undefined : i), i < 0 ? true : a.slice(i + 1)]; }));
if (!files.length || !opt.out) { console.log('node tools/replay-history.js дописи.jsonl --places=places.json --out=маршрути.json'); process.exit(1); }

const clock = { t: Date.UTC(2026, 0, 1) };
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const T = load(path.join(__dirname, '..', 'server.js'), { Date: FakeDate, exports: ['ingest', 'refreshEvents', 'compile', 'posts', 'HIST', 'events', 'EVLOG'] });

// база місць: населені пункти (r ≥ 3) як places, відомі точки (r = 1) як об'єкти
if (opt.gz) T.compile({ admins: [], ...JSON.parse(fs.readFileSync(opt.gz, 'utf8')) });   // з tools/gazetteer-from-live.js
else if (opt.places) {
  const pl = JSON.parse(fs.readFileSync(opt.places, 'utf8')), g = { places: [], streets: [], pois: [], admins: [] };
  for (const [name, lat, lon, r] of pl) if (r >= 3) g.places.push({ name, n: [name], lat, lon, r }); else g.pois.push({ name, n: [name], lat, lon });
  T.compile(g);
}
let posts = [];
for (const f of files) for (const l of fs.readFileSync(f, 'utf8').split('\n')) if (l) posts.push(JSON.parse(l));
const from = opt.from ? Date.parse(opt.from) : 0, to = opt.to ? Date.parse(opt.to) : Infinity;
posts = posts.filter(p => p.t >= from && p.t < to && p.text).sort((a, b) => a.t - b.t || a.id - b.id);
console.log('дописів:', posts.length, posts.length ? new Date(posts[0].t).toISOString().slice(0, 10) + ' … ' + new Date(posts[posts.length - 1].t).toISOString().slice(0, 10) : '');

const ARCH = {}, LIFE = {}; let lastRef = 0, lastSnap = 0, n = 0;
// життя кожної цілі так, як її бачить карта: точки, коли й як закінчилась (явний кінець у каналі чи тиша)
const life = () => { let ev; try { ev = T.events(); } catch (e) { return; }
  for (const o of ev) { if (o.nopos || o.video || !o.pts || !o.pts.length) continue;
    const L = LIFE[o.id] || (LIFE[o.id] = { id: o.id, type: o.type, seen: clock.t });
    L.type = o.type; L.pts = o.pts.map(p => ({ lat: p.lat, lon: p.lon, t: p.t, label: p.label, acc: p.acc })); L.t = o.t; L.scatter = !!o.scatter; L.srcs = o.srcs; L.last = clock.t;
    if (o.status === 'ended' && !L.end) L.end = { at: clock.t, t: o.t, k: o.endK || null, stale: !!o.stale, by: o.closedBy || null };
    if (o.status !== 'ended' && L.end) delete L.end; } };
const snap = () => { for (const [k, e] of Object.entries(T.EVLOG)) if (e && e.pts && e.pts.length) ARCH[k] = JSON.parse(JSON.stringify(e)); };
const refreshUntil = t => {   // щохвилини, поки є свіжі дописи (так само, як сервер оновлює загрози раз на секунду)
  const st = (+opt.step || 1) * 60000;   // --step=2: оновлювати раз на 2 хв (швидше, майже без різниці)
  for (let m = Math.max(lastRef + st, t - 3 * 3600e3); m <= t; m += st) { clock.t = m; try { T.refreshEvents(); } catch (e) { } if (opt.life) life(); lastRef = m; }
  if (t - lastSnap > 3 * 3600e3) { snap(); lastSnap = t;
    for (const [k, h] of Object.entries(T.HIST)) if (h.t < t - 12 * 3600e3) delete T.HIST[k]; }   // журнал дописів, як на сервері, не росте без меж (там — 72 год)
};
const t0 = Date.now();
for (const p of posts) {
  refreshUntil(p.t);
  clock.t = p.t + 1000; try { T.ingest(p.ch, p.id, p.t, p.text, 'web'); } catch (e) { }
  if (++n % 2000 === 0) console.log(n, new Date(p.t).toISOString().slice(0, 10), 'цілей', Object.keys(ARCH).length, Math.round((Date.now() - t0) / 1000) + ' с');
}
if (posts.length) refreshUntil(posts[posts.length - 1].t + 2 * 3600e3);
snap();
const out = Object.values(ARCH).sort((a, b) => a.t - b.t);
fs.writeFileSync(opt.out, JSON.stringify(out));
if (opt.life) fs.writeFileSync(opt.life, JSON.stringify(Object.values(LIFE)));
const by = {}; for (const e of out) by[e.type] = (by[e.type] || 0) + 1;
console.log('готово:', out.length, 'цілей', JSON.stringify(by), '→', opt.out);
