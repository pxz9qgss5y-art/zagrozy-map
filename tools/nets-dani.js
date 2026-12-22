'use strict';
// Навчальні дані для допоміжних мереж (nets/) з історії каналу.
// Запуск: node tools/nets-dani.js дописи.jsonl --gz=gz.json --areas=areas.json --out=nets-dani.json [--part=0/4]
//   дописи.jsonl — tools/tg-history.js; gz.json — tools/gazetteer-from-live.js; areas.json — /api/areas живої карти.
// Що всередині: ev — цілі [початок, тип, громада, кінець, номер допису]; rows — часи всіх рядків каналу;
//   snaps — що карта показала б одразу після кожного рядка і чи підтвердили це наступні рядки (для мережі помилок);
//   read — рядки з відомим місцем і громадою (для мережі читання); miss — рядки, яких карта не зрозуміла.
const fs = require('fs'), path = require('path');
const { load } = require('../test/harness'), P = require('../nets/podii'), E = require('../nets/pomylky'), C = require('../nets/chytannia');
const args = process.argv.slice(2), files = args.filter(a => !a.startsWith('--')), opt = Object.fromEntries(args.filter(a => a.startsWith('--')).map(a => { const i = a.indexOf('='); return [a.slice(2, i < 0 ? undefined : i), i < 0 ? true : a.slice(i + 1)]; }));
if (!files.length || !opt.out || !opt.gz || !opt.areas) { console.log('node tools/nets-dani.js дописи.jsonl --gz=gz.json --areas=areas.json --out=nets-dani.json [--part=0/4]'); process.exit(1); }
const areas = JSON.parse(fs.readFileSync(opt.areas, 'utf8')).map(a => ({ ...a, centre: a.centre ? { lat: a.centre[0], lon: a.centre[1] } : null }));
const HC = new Map(), hrom = p => { const k = p.lat + ',' + p.lon; let v = HC.get(k); if (v === undefined) HC.set(k, v = P.hromOf(p, areas)); return v; };

const clock = { t: Date.UTC(2026, 0, 1) };
class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
const T = load(path.join(__dirname, '..', 'server.js'), { Date: FakeDate, exports: ['compile'] });
T.compile({ admins: [], ...JSON.parse(fs.readFileSync(opt.gz, 'utf8')) });
let posts = []; for (const f of files) for (const l of fs.readFileSync(f, 'utf8').split('\n')) if (l) posts.push(JSON.parse(l));
posts = [...new Map(posts.map(p => [p.id, p])).values()].filter(p => p.text).sort((a, b) => a.t - b.t || a.id - b.id);
if (opt.part) { const [i, n] = opt.part.split('/').map(Number), N = posts.length; posts = posts.slice(Math.floor(N * i / n), Math.floor(N * (i + 1) / n)); }

const HM = /^(\d{1,2})[:.](\d{2})\s*[-–—:]?\s*(.*)$/, strip = l => l.replace(/^[^\p{L}\p{N}]+/u, '');
const isEnd = b => T.END.test(T.norm(b)) && !/продовж|повторн/i.test(b);
const slim = q => ({ lat: +q.lat.toFixed(5), lon: +q.lon.toFixed(5), t: q.t, label: q.label, acc: q.acc, ...(q.src ? { src: q.src } : {}) });
const out = { ev: [], rows: [], snaps: [], read: [], miss: [] };
for (const p of posts) {
  const L = p.text.split('\n').map(s => s.trim()).filter(Boolean), rows = [];
  L.forEach((l, i) => { const m = strip(l).match(HM); if (m && +m[1] < 24 && +m[2] < 60) { const t = T.itemTime(p.t, +m[1], +m[2]); if (t > 0) rows.push({ i, t, b: m[3] }); } });
  clock.t = p.t + 1000; let F; try { F = T.parsePost(p.ch + '/' + p.id, p.t, p.text); } catch { continue; }
  if (F.tracks.length) for (const r of rows) out.rows.push(r.t);
  for (const x of F.tracks) {
    if (!x.type) continue; const c = x.pts[x.pts.length - 1];   // як і нитки на живій карті: громада останньої точки
    out.ev.push([rows.length ? Math.min(...rows.map(r => r.t)) : (x.pts[0] ? x.pts[0].t : x.t), P.TY(x.type), c ? hrom(c) : -1, rows.length ? Math.max(...rows.map(r => r.t)) : x.t, p.id]);
  }
  for (const [l, x] of F.dbg) if (/НЕ ЗНАЙДЕНО|шукаю|поза районом|^—$/.test(x)) out.miss.push([p.id, l.slice(0, 90), x.slice(0, 40)]);
  const ft = F.tracks[0]; if (!ft || F.tracks.length !== 1 || ft.nopos || ft.type === 'arty' || rows.length < 2 || L.length > 45) continue;
  // мережа читання: кожна точна точка маршруту, ніби її назва невідома
  ft.pts.forEach((q, i) => { if (!i || E.VAGUE.has(q.acc)) return; const h = hrom(q); if (h < 0) return; const pr = ft.pts[i - 1], pc = ft.pts.slice(0, i).reverse().find(z => !E.VAGUE.has(z.acc));
    const row = rows.find(r => Math.abs(r.t - q.t) < 60000 && C.clean(r.b).slice(0, 4) === C.clean(q.label).slice(0, 4)); if (!row) return;
    out.read.push({ t: q.t, n: C.clean(row.b), g: ft.type === 'drone' ? 0 : 1, h1: hrom(pr), h2: pc ? hrom(pc) : -1, h0: hrom(ft.pts[0]), dt: (q.t - pr.t) / 60000, lat: pr.lat, lon: pr.lon, y: h }); });
  // мережа помилок: відтворюємо допис рядок за рядком, як він з'являвся наживо
  const fin = ft.pts.map(slim), live = rows.filter(r => !isEnd(r.b));
  for (let k = live.length - 1; k >= 0; k--) {
    const r = live[k], txt = [L[0].replace('🟢', '🔴'), ...L.slice(r.i).map((l, j) => j ? l : l.replace(/^◻️?/u, '🔺'))].join('\n');
    clock.t = r.t + 60000; let S; try { S = T.parsePost(p.ch + '/' + p.id + 'x', r.t + 30000, txt); } catch { continue; }
    const st = S.tracks[0]; if (!st || st.nopos || !st.pts.length) continue;
    const c = st.pts[st.pts.length - 1]; if (Math.abs(c.t - r.t) > 120000 || E.VAGUE.has(c.acc)) continue;   // карта ще не поставила цей рядок точкою
    const same = fin.some(q => (q.label === c.label || Math.abs(q.t - c.t) < 90000) && E.km(q, c) < 1.5);
    // FPV, яка «встигла» за хвилину на 30 км і назад: остаточний маршрут теж лишив хибну назву — фізика сильніша
    const cc = slim(c), pv = st.pts.slice(0, -1).reverse().find(q => !E.VAGUE.has(q.acc)), nx = fin.find(q => q.t > c.t + 20 && !E.VAGUE.has(q.acc) && E.km(q, cc) > 0.3), far = (a, b) => E.km(a, b) > 2 * (Math.abs(a.t - b.t) / 60000 + 1) + 3;
    const wild = ft.type === 'fpv' && pv && nx && far(pv, cc) && far(nx, cc) && !far(pv, nx);
    out.snaps.push({ id: p.id, ty: ft.type, t: r.t, pts: st.pts.map(slim), y: k > 0 ? (same && !wild ? 0 : 1) : null, ...(wild && same ? { wild: 1 } : {}) });
  }
}
fs.writeFileSync(opt.out, JSON.stringify(out));
console.log(opt.part || '', 'дописів', posts.length, '· цілей', out.ev.length, '· рядків', out.rows.length, '· знімків', out.snaps.length, 'хибних', out.snaps.filter(s => s.y).length, '· для читання', out.read.length);
