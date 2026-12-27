'use strict';
// Щоденне навчання окремої мережі курсу «з 6 грудня 2026» і порівняння з теперішнім рецептом (найновіші 6000 перельотів).
// Власник, 27.12.2026: «Поки лишаємо, але окремо ще гілку вчимо від 6 грудня і щодня вчимо, поки не буде ще краще».
// Жива карта від цього не змінюється: скрипт лише вчить і порівнює на копії, а висновок пише в журнал.
//
// Запуск (з кореня репозиторію, гілка merezha-6-hrudnia):
//   node tools/merezha-6-hrudnia.js --dir=/mnt/project-files/zagrozy-map-review/merezha-6-hrudnia
// Мережа: https://zagrozy-map.onrender.com (/api/replay?h=72 — цілі за 72 год з точками з таблиці власника)
//         і, лише якщо від останнього запуску минуло понад 70 год, https://t.me/s/ShoKudaNik (дописи за пропущені дні).
// Що робить кожен запуск:
//   1. додає нові перельоти до власних даних (perelioty.json.gz у --dir; перший запуск бере історію з course-seed.json.gz);
//   2. відкладає для перевірки перельоти за останні TEST_DAYS днів, яких не бачить жодна мережа;
//      вчить мережу A (як зараз на сервері: найновіші 6000 до межі) і B (лише з 6 грудня до межі);
//   3. перевіряє обидві на тих самих відкладених перельотах, FPV і шахеди окремо, без легких «від ЛБЗ навпроти X → X»;
//   4. дописує рядок у zhurnal.csv і друкує висновок: «краще», «не краще» або «замало перельотів».
// Правило «краще» — у README.md поруч.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), https = require('https'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'course'));
const opt = Object.fromEntries(process.argv.slice(2).filter(a => a.startsWith('--')).map(a => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const DIR = opt.dir || path.join(ROOT, 'merezha-6-hrudnia'); fs.mkdirSync(DIR, { recursive: true });
const MAP = opt.map || 'https://zagrozy-map.onrender.com', D6 = Date.UTC(2026, 11, 6), TEST_DAYS = +(opt.days || 7);
// правило «краще» (README): на кожен тип — щонайменше стільки перевірних перельотів і стільки днів поспіль
const RULE = { fpv: { min: 150, days: 3 }, drone: { min: 60, days: 3 } }, P_MAX = 0.05, DIR_TOL = 2;
const loc = JSON.parse(fs.readFileSync(path.join(ROOT, 'local.json'), 'utf8'));
const [W, N, E, S] = String(loc.viewbox).split(',').map(Number), box = { S, W, N, E };
const t0 = Date.now(), say = (...a) => console.log(...a);
// точки місць і старти — як на сервері (таблиця власника mistsia.csv), щоб назви й координати місць збігались із живою картою
{ const { load } = require(path.join(ROOT, 'test', 'harness')); load(undefined, { exports: ['compile'] }); }

const get = url => new Promise((res, rej) => { https.get(url, { headers: { 'user-agent': 'zagrozy-map-merezha' }, timeout: 180000 }, r => {
  if (r.statusCode !== 200) { r.resume(); return rej(new Error('HTTP ' + r.statusCode + ' ' + url)); }
  const b = []; r.on('data', d => b.push(d)); r.on('end', () => res(Buffer.concat(b).toString('utf8'))); }).on('error', rej).on('timeout', function () { this.destroy(new Error('timeout ' + url)); }); });
const clean = s => s && s.h && s.y && !C.samePost(s) && !C.badPair(s);

(async () => {
  // 1. власні дані
  const DF = path.join(DIR, 'perelioty.json.gz');
  let D = fs.existsSync(DF) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(DF)).toString('utf8')) : null;
  if (!D) { const seed = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'course-seed.json.gz'))).toString('utf8')); D = { s: seed.s, last: seed.to || 0, src: 'course-seed ' + (seed.sv || '') }; say('перший запуск: історія з course-seed.json.gz,', Object.keys(D.s).length, 'перельотів'); }
  const before = Object.keys(D.s).length, add = o => { let n = 0; for (const [k, v] of Object.entries(o)) if (clean(v) && !D.s[k]) { D.s[k] = v; n++; } return n; };
  const maxT = () => Math.max(0, ...Object.values(D.s).map(s => s.y[2]));
  // пропущені дні (понад 70 год від останнього перельоту) — з історії t.me через той самий розбір і склеювання цілей, що й на сервері
  if (Date.now() - maxT() > 70 * 3600e3) {
    const tmp = path.join(DIR, 'tmp'); fs.mkdirSync(tmp, { recursive: true });
    const days = Math.ceil((Date.now() - maxT()) / 864e5) + 1, tg = path.join(tmp, 'tg.jsonl'), rt = path.join(tmp, 'routes.json');
    try { fs.unlinkSync(tg); } catch { }
    say('пропущено днів:', days, '— беру дописи з t.me/s/ShoKudaNik');
    execFileSync('node', [path.join(ROOT, 'tools', 'tg-history.js'), 'ShoKudaNik', tg, String(days), '1500'], { stdio: 'inherit' });
    const gz = path.join(DIR, '..', 'dani', 'gz.json');
    execFileSync('node', [path.join(ROOT, 'tools', 'replay-history.js'), tg, '--gz=' + gz, '--out=' + rt, '--from=' + new Date(maxT() - 6 * 3600e3).toISOString()], { stdio: 'inherit', cwd: ROOT });
    say('з історії t.me:', add(C.samplesFrom(JSON.parse(fs.readFileSync(rt, 'utf8')))), 'нових перельотів');
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  const rp = JSON.parse(await get(MAP + '/api/replay?h=72')), evs = Array.isArray(rp) ? rp : Object.values(rp);
  say('з живої карти за 72 год:', add(C.samplesFrom(evs)), 'нових перельотів');
  D.last = Date.now(); fs.writeFileSync(DF, zlib.gzipSync(JSON.stringify(D)));
  const all = Object.values(D.s).filter(clean).sort((a, b) => a.t - b.t);
  say('усього перельотів:', all.length, '(+' + (Object.keys(D.s).length - before) + ')', '· останній', new Date(maxT()).toISOString().slice(0, 16));

  // 2. межа: усе, що новіше, — перевірка
  const cut = maxT() - TEST_DAYS * 864e5, train = all.filter(s => s.y[2] < cut), test = all.filter(s => s.t >= cut);
  const obj = a => Object.fromEntries(a.map((s, i) => ['k' + i, s]));
  const mA = C.trainModel(obj(train), box, { max: 6000 }), nA = Math.min(6000, train.length);
  const trB = train.filter(s => s.t >= D6), mB = C.trainModel(obj(trB), box, { max: 1e9 }), nB = trB.length;
  say('навчання: A (як зараз) —', nA, 'перельотів; B (з 6 грудня) —', nB, '· межа', new Date(cut).toISOString().slice(0, 16));

  // 3. перевірка на тих самих перельотах
  const easy = s => /від лбз навпроти|над водосховищем навпроти/.test(s.la || '');
  const one = (m, s) => { const pts = s.h.map((q, i) => ({ lat: q[0], lon: q[1], t: q[2], label: i === s.h.length - 1 ? s.la : (s.pa || 'x'), acc: 'точка' })), y = { lat: s.y[0], lon: s.y[1] };
    const pl = (m.trusted || m.R ? C.placesOf(m, s.ty, pts) : null) || [], ok = p => !!p && (p.lb === s.lb || C.km(p, y) < 1);
    let c = null; try { c = C.courseOf(m, s.ty, pts); } catch { } const last = pts[pts.length - 1];
    return { t1: ok(pl[0]), t3: pl.slice(0, 3).some(ok), dir: !!(c && c.brg != null && C.angD(c.brg, C.brg(last, y)) <= 34) }; };
  const res = {};
  for (const [ty, g] of [['fpv', 1], ['drone', 0]]) {
    const L = test.filter(s => C.GROUP(s.ty) === g && !easy(s)), a = L.map(s => one(mA, s)), b = L.map(s => one(mB, s)), pc = (x, k) => x.length ? Math.round(x.filter(r => r[k]).length / x.length * 100) : null;
    // McNemar (точний, двобічний) на «місце серед трьох»: лише перельоти, де мережі розійшлися
    let bw = 0, aw = 0; L.forEach((_, i) => { if (b[i].t3 && !a[i].t3) bw++; if (a[i].t3 && !b[i].t3) aw++; });
    const n = bw + aw, k = Math.min(bw, aw); let p = 1; if (n) { let s = 0, c = 1; for (let i = 0; i <= k; i++) { if (i) c = c * (n - i + 1) / i; s += c; } p = Math.min(1, 2 * s / Math.pow(2, n)); }
    res[ty] = { n: L.length, A: { t1: pc(a, 't1'), t3: pc(a, 't3'), dir: pc(a, 'dir') }, B: { t1: pc(b, 't1'), t3: pc(b, 't3'), dir: pc(b, 'dir') }, bw, aw, p: +p.toFixed(4) };
    const r = res[ty]; r.today = r.n < RULE[ty].min ? 'замало' : bw > aw && p < P_MAX && r.B.dir >= r.A.dir - DIR_TOL ? 'краще' : 'не краще';
  }

  // 4. журнал і висновок (днів поспіль — за попередніми рядками журналу)
  const LF = path.join(DIR, 'zhurnal.csv'), H = 'дата,межа,A_навчання,B_навчання,тип,перевірка,A_місце1,B_місце1,A_серед3,B_серед3,A_напрямок,B_напрямок,B_краще_разів,A_краще_разів,p,сьогодні,днів_поспіль,висновок\n';
  const prev = fs.existsSync(LF) ? fs.readFileSync(LF, 'utf8').trim().split('\n').slice(1).map(l => l.split(',')) : [];
  const day = new Date().toISOString().slice(0, 10), out = [];
  for (const ty of ['fpv', 'drone']) { const r = res[ty];
    let streak = r.today === 'краще' ? 1 : 0; if (streak) for (let i = prev.length - 1; i >= 0; i--) { const x = prev[i]; if (x[4] !== ty || x[0] === day) continue; if (x[15] === 'краще') streak++; else break; }
    r.streak = streak; r.verdict = r.today === 'замало' ? 'замало перельотів' : streak >= RULE[ty].days ? 'краще' : r.today === 'краще' ? 'краще сьогодні, ще ' + (RULE[ty].days - streak) + ' дн. для висновку' : 'не краще';
    out.push([day, new Date(cut).toISOString().slice(0, 16), nA, nB, ty, r.n, r.A.t1, r.B.t1, r.A.t3, r.B.t3, r.A.dir, r.B.dir, r.bw, r.aw, r.p, r.today, streak, r.verdict].join(',')); }
  if (!prev.length) fs.writeFileSync(LF, H); fs.appendFileSync(LF, out.join('\n') + '\n');
  say('');
  for (const [ty, nm] of [['fpv', 'FPV'], ['drone', 'Шахеди']]) { const r = res[ty];
    say(nm + ':', r.n, 'перевірних перельотів · місце першим A', r.A.t1 + '%', 'B', r.B.t1 + '%', '· серед трьох A', r.A.t3 + '%', 'B', r.B.t3 + '%', '· напрямок A', r.A.dir + '%', 'B', r.B.dir + '%', '· p =', r.p); }
  const v = t => res[t].verdict, all3 = ['fpv', 'drone'].map(v);
  const verdict = all3.includes('краще') ? 'КРАЩЕ (' + ['fpv', 'drone'].filter(t => v(t) === 'краще').map(t => t === 'fpv' ? 'FPV' : 'шахеди').join(', ') + ')' : all3.every(x => x === 'замало перельотів') ? 'ЗАМАЛО ПЕРЕЛЬОТІВ' : 'НЕ КРАЩЕ';
  say('Висновок:', verdict, '· FPV:', v('fpv'), '· шахеди:', v('drone'), '·', Math.round((Date.now() - t0) / 1000), 'с');
})().catch(e => { console.error('помилка:', e.message); process.exit(1); });
