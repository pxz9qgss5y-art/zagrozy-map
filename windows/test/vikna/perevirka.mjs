// Перевірка програми на справжній Windows: node perevirka.mjs встановлювач.exe тека_карти тека_результатів
import { spawn, execFileSync, spawnSync } from 'child_process';
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { fileURLToPath } from 'url';
const [, , SETUP, ROOT, OUT] = process.argv, HERE = path.dirname(fileURLToPath(import.meta.url)), SRV = 'http://127.0.0.1:8099', SCN = path.join(OUT, 'dopysy.json');
fs.mkdirSync(OUT, { recursive: true });
const L = []; let bad = 0; const T0 = Date.now();
const say = s => { s = `[${((Date.now() - T0) / 1000).toFixed(1)}] ${s}`; L.push(s); console.log(s); fs.writeFileSync(path.join(OUT, 'rezultat.txt'), L.join('\n') + '\n'); };
const is = (n, ok, x = '') => { if (!ok) bad++; say((ok ? 'ТАК ' : 'НІ  ') + n + (x !== '' ? ' — ' + x : '')); return ok; };
const wait = ms => new Promise(r => setTimeout(r, ms));
const ps = (...a) => spawnSync('pwsh', ['-NoProfile', '-File', path.join(HERE, 'pomich.ps1'), ...a.map(String)], { encoding: 'utf8', timeout: 40000 }), P = (...a) => { const r = ps(...a); return (r.stdout || '').trim() || 'ПОМИЛКА ' + (r.stderr || '').trim().slice(0, 300); };
const centr = () => (spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(HERE, 'centr.ps1')], { encoding: 'utf8', timeout: 40000 }).stdout || '').trim();
const reg = (k, v) => { const r = spawnSync('reg', ['query', k, ...(v ? ['/v', v] : [])], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.trim() : null; };
const procs = () => { const r = spawnSync('pwsh', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process -Filter \"Name='Zagrozy.exe' or Name='msedgewebview2.exe'\" | ForEach-Object { $_.Name+'|'+$_.ProcessId+'|'+[int]($_.WorkingSetSize/1MB)+'|'+$_.CommandLine }"], { encoding: 'utf8' }); return (r.stdout || '').trim().split(/\r?\n/).filter(Boolean); };
const mine = () => procs().filter(x => /^Zagrozy/.test(x) || /\\Zagrozy(Test)?\\WebView2/.test(x));
const MYSHA = process.env.MYSHA !== '0';      // на машині з Windows 11 робочий стіл закрито вітальним екраном Windows: там без миші, а знімаємо саме вікно
const MAP = 'Карта загроз Нікопольщини', SET = 'Налаштування: Карта загроз', BAN = 'Карта загроз: дуже близько';
const shot = (n, w = MAP) => say('знімок ' + n + ' ' + (MYSHA ? P('shot', path.join(OUT, n + '.png')) : P('wshot', path.join(OUT, n + '.png'), w)));
const press = (w, b) => say(P(MYSHA ? 'press' : 'invoke', w, b));
const until = async (f, ms = 20000, step = 700) => { const t = Date.now(); for (; ;) { let v; try { v = await f(); } catch { } if (v) return v; if (Date.now() - t > ms) return null; await wait(step); } };
const LA = process.env.LOCALAPPDATA, AD = process.env.APPDATA, DIR = path.join(LA, 'Programs', 'Zagrozy'), EXE = path.join(DIR, 'Zagrozy.exe');
const jr = (d = 'ZagrozyTest') => { try { return fs.readFileSync(path.join(LA, d, 'zhurnal.txt'), 'utf8'); } catch { return ''; } };
const set = (d = 'ZagrozyTest') => { try { return JSON.parse(fs.readFileSync(path.join(AD, d, 'nalashtuvannia.json'), 'utf8')); } catch { return {}; } };

// ---- канал і сервер карти ----
const hm = t => new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' }).format(t);
const posts = new Map(); let pid = 300000;
const put = (id, kind, lines, end) => { const t = Date.now(), p = posts.get(id) || { id: ++pid, t, l: [] }; for (const x of lines) p.l.unshift([t, x]); if (end) p.end = 1; p.kind = kind; posts.set(id, p);
  fs.writeFileSync(SCN, JSON.stringify({ ShoKudaNik: [...posts.values()].map(p => ({ id: p.id, t: p.t, text: `${p.end ? '🟢' : '🔴'} Загроза ${p.kind}\n` + p.l.map(([t, x], i) => `${i ? '◻️' : '🔺'} ${hm(t)} ${x}`).join('\n') })) })); };
let srv; const up = () => { srv = spawn(process.execPath, ['-r', path.join(HERE, 'pidstavnyi-kanal.js'), 'server.js'], { cwd: ROOT, env: { ...process.env, ROOT, SCN, PORT: '8099', TG_SESSION: '' }, stdio: ['ignore', fs.openSync(path.join(OUT, 'server.txt'), 'a'), 'ignore'] }); };
const km = (a, b) => { const k = Math.PI / 180; return 6371 * Math.hypot((b.lon - a.lon) * k * Math.cos(a.lat * k), (b.lat - a.lat) * k); };
const MIS = fs.readFileSync(path.join(ROOT, 'mistsia.csv'), 'utf8').split(/\r?\n/).slice(1).map(l => { const m = l.match(/^\d+,("(?:[^"]|"")*"|[^,]*),("(?:[^"]|"")*"|[^,]*),(\w+),(\w+),([\d.]+),([\d.]+)/); return m && { t: m[1].replace(/^"|"$/g, '').replace(/""/g, '"'), n: m[2].replace(/^"|"$/g, '').replace(/""/g, '"'), k: m[3], c: m[4], lat: +m[5], lon: +m[6] }; }).filter(x => x && x.k !== 'region');
const uniq = MIS.filter(x => MIS.filter(y => y.n === x.n).length === 1 && x.c === 'nikopol' && /^[А-ЯІЇЄҐ][а-яіїєґ' -]+$/.test(x.n));

say('Windows: ' + execFileSync('cmd', ['/c', 'ver'], { encoding: 'utf8' }).trim() + ' · ' + process.arch + ' · ' + (process.env.RUNNER_LABEL || ''));
say('екран: ' + P('size', 1600, 900));
// на машинах GitHub сповіщення Windows вимкнено — вмикаємо, як у звичайній Windows
spawnSync('reg', ['add', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\PushNotifications', '/v', 'ToastEnabled', '/t', 'REG_DWORD', '/d', '1', '/f']);
say('правила сповіщень: ' + [reg('HKCU\\Software\\Policies\\Microsoft\\Windows\\CurrentVersion\\PushNotifications'), reg('HKLM\\Software\\Policies\\Microsoft\\Windows\\CurrentVersion\\PushNotifications'), reg('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Notifications\\Settings')].join(' | ').replace(/\s+/g, ' '));
say('служба: ' + (spawnSync('pwsh', ['-NoProfile', '-Command', 'Get-Service WpnService,WpnUserService* | ForEach-Object { "$($_.Name) $($_.Status) $($_.StartType)" }; Get-Service WpnUserService* | Restart-Service -Force -ErrorAction Continue'], { encoding: 'utf8' }).stdout || '').replace(/\s+/g, ' '));

// ---- встановлення ----
say('встановлювач ' + fs.statSync(SETUP).size + ' байтів, sha256 ' + crypto.createHash('sha256').update(fs.readFileSync(SETUP)).digest('hex'));
{ const r = spawnSync(SETUP, ['/S'], { timeout: 60000 }); is('встановилось', r.status === 0 && fs.existsSync(EXE), 'код ' + r.status); }
{ const m = path.join(process.env.ProgramFiles, 'Windows Defender', 'MpCmdRun.exe'); if (fs.existsSync(m)) for (const f of [SETUP, DIR]) { const r = spawnSync(m, ['-Scan', '-ScanType', '3', '-File', f, '-DisableRemediation'], { encoding: 'utf8', timeout: 90000 }); say('Захисник Windows: ' + path.basename(f) + ' код ' + r.status + ' ' + (r.stdout || '').trim().split(/\r?\n/).slice(-2).join(' ')); } }
say('програма sha256 ' + crypto.createHash('sha256').update(fs.readFileSync(EXE)).digest('hex'));
const LNK = path.join(AD, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Карта загроз.lnk');
is('є в меню «Пуск»', fs.existsSync(LNK)); is('є в списку програм', !!reg('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Zagrozy', 'DisplayName'));
is('із Windows сама не запускається', !reg('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', 'Zagrozy'));

// межі двох громад, грубо: у перевірці OpenStreetMap вимкнено, а без меж сторінка не показує кнопок громад
const NV = 'Нововоронцовська СТГ', sq = (a, b, c, d) => [[[a, c], [a, d], [b, d], [b, c], [a, c]]];
fs.writeFileSync(path.join(ROOT, 'boundaries.json'), JSON.stringify({ at: Date.now(), bb: '', list: [{ n: ['Нововоронцовська селищна громада'], lines: sq(47.40, 47.62, 33.75, 34.05) }, { n: ['Нікопольська міська громада'], lines: sq(47.50, 47.66, 34.20, 34.60) }] }));

// ---- перший запуск на підставному каналі ----
put('far', 'FPV', ['Держбуд']); up();
await until(async () => (await fetch(SRV + '/api/events').then(r => r.json())).length, 40000);
const run = (...a) => spawn(EXE, a, { detached: true, stdio: 'ignore' }).unref();
let t = Date.now(); run('--server', SRV);
is('вікно карти є', !!await until(() => P('windows').includes('|' + MAP)), Date.now() - t + ' мс');
is('перше пояснення є', !!await until(() => P('windows').split(/\r?\n/).some(x => x.endsWith('|Карта загроз'))));
is('зв\'язок із сервером', !!await until(() => /зв'язок є/.test(jr())));
is('місць немає — сповістило про весь район', !!await until(() => /рівень 1/.test(jr())), (jr().match(/сповіщення .*/) || [''])[0]);
await wait(2500); shot('01-pershyi-zapusk', 'Карта загроз');
press('Карта загроз', 'Зрозуміло');
say('центр сповіщень: ' + centr().replace(/\r?\n/g, ' | '));

// ---- сторінка карти всередині програми ----
const { chromium } = await import('playwright-core');
const page = async () => { const b = await chromium.connectOverCDP('http://127.0.0.1:9222'); return { b, p: b.contexts()[0].pages()[0] }; };
let c = await until(page, 15000); is('сторінка карти працює', !!c, c ? '' : await page().then(() => '', e => e.message.slice(0, 300)));
let box;
if (c) {
  await c.p.waitForFunction(() => document.querySelector('#chips .chip'), null, { timeout: 20000 }).catch(() => { });
  await wait(4000);
  await c.p.evaluate(() => document.querySelectorAll('.mdl.show').forEach(x => x.classList.remove('show')));
  say('сторінка: ' + JSON.stringify(await c.p.evaluate(() => ({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio, mova: navigator.language, zagrozy: document.querySelectorAll('.mk').length, zvuk: (() => { try { return new AudioContext().state } catch (e) { return String(e) } })() }))));
  await c.p.evaluate(() => { document.querySelector('#setBtn') && document.querySelector('#setBtn').click(); }); await wait(900);
  say('розділ «Сповіщення»: ' + JSON.stringify(await c.p.evaluate(() => { const s = document.querySelector('#pushSt'); if (s) s.scrollIntoView({ block: 'center' }); return s && [s.closest('.grp').previousElementSibling.textContent, s.textContent, document.querySelector('#pushOn').textContent, [...s.closest('.grp').querySelectorAll('.row')].filter(r => r.offsetParent).map(r => r.querySelector('span:not(.ri)').firstChild.textContent)]; })));
  await wait(500); shot('02-karta-rozdil-spovishchennia');
  await c.p.evaluate(() => document.querySelector('#setBtn').click()); await wait(700);
  box = await c.p.evaluate(() => ({ x: screenX + (outerWidth - innerWidth) / 2, w: innerWidth, h: innerHeight }));
  await c.b.close();                       // від'єднуємось, щоб діалоги показувала сама програма
}
if (!MYSHA && (c = await until(page, 8000))) { await c.p.evaluate(() => { P.places = [{ n: 'Дім', lat: 47.56109, lon: 34.45917, r: 3 }]; save(); drawPlaces(); drawLevel(); }); await c.b.close(); }
// справжня миша: права кнопка на карті → «＋ Моє місце» → назва
if (MYSHA) {
  const w = P('windows').split(/\r?\n/).find(x => x.endsWith('|' + MAP)), [x, y, ww, hh] = w.split('|')[2].split(',').map(Number), cx = Math.round(x + ww * .64), cy = Math.round(y + hh * .55);
  say(P('click', cx, cy, 'right')); await wait(1500); shot('03-prava-knopka');
  c = await until(page, 8000); const q = c && await c.p.evaluate(() => { const b = document.querySelector('#pm [data-a=place]'), r = b && b.getBoundingClientRect(); return r && r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2, d: devicePixelRatio, h: innerHeight } : null; }); if (c) await c.b.close();
  is('меню «Що тут?» на праву кнопку', !!q);
  if (q) { const top = y + hh - 8 - q.h * q.d; say(P('click', Math.round(x + 8 + q.x * q.d), Math.round(top + q.y * q.d))); await wait(1500); shot('04-nazva-mistsia'); say(P('keys', '{ENTER}')); }
}
const home = await until(() => { const s = set(); const a = s.places && JSON.parse(s.places); return a && a[0]; }, 10000);
is('місце з карти дійшло до програми', !!home, JSON.stringify(home));
if (home) {
  const near = uniq.map(x => ({ ...x, d: km(home, x) })).sort((a, b) => a.d - b.d), v = near.find(x => x.d < 1.8), cl = near.find(x => x.d > 2.15 && x.d < 2.85) || near.find(x => x.d > 2.05 && x.d < 2.95);
  say('поруч: ' + JSON.stringify([v, cl].map(x => x && [x.t, +x.d.toFixed(2)])));
  // ---- поблизу → звичайне сповіщення Windows ----
  let n0 = jr().length; put('blyzko', 'FPV', [cl.t.split(', ').slice(1).join(', ') || cl.n]);
  is('загроза в радіусі місця', !!await until(() => /рівень 2/.test(jr().slice(n0))), (jr().slice(n0).match(/сповіщення .*/) || [''])[0].trim()); await wait(1200); shot('05-poblyzu'); say('«Не турбувати»: ' + /Не турбувати/.test(jr().slice(n0)));
  // ---- дуже близько → червоне вікно й сирена ----
  n0 = jr().length; put('duzhe', 'БпЛА Шахед', [v.t.split(', ').slice(1).join(', ') || v.n]);
  is('дуже близько', !!await until(() => /рівень 3/.test(jr().slice(n0))), (jr().slice(n0).match(/сповіщення .*/) || [''])[0].trim()); await wait(900);
  is('червоне вікно поверх усього', P('windows').includes('|Карта загроз: дуже близько')); shot('06-duzhe-blyzko', BAN);
  say('центр сповіщень: ' + centr().replace(/\r?\n/g, ' | '));
  // ---- відбій ----
  put('duzhe', 'БпЛА Шахед', ['Знищений'], true); put('blyzko', 'FPV', ['Сигнал зник'], true);
  is('відбій прибрав червоне вікно', !!await until(() => !P('windows').includes('|Карта загроз: дуже близько'))); await wait(600);
  say('центр сповіщень після відбою: ' + centr().replace(/\r?\n/g, ' | '));
}
// ---- громади: вибираємо на сторінці карти, сповіщає лише програма ----
if (home) {
  if (!P('windows').includes('|' + MAP)) { run('--server', SRV); await until(() => P('windows').includes('|' + MAP)); }
  c = await until(page, 15000);
  if (c) {
    await c.p.evaluate(() => APPset()); await wait(2500);
    say('громади на сторінці: ' + JSON.stringify(await c.p.evaluate(() => { const g = document.querySelector('#pushH'); return g && [g.previousElementSibling.textContent, [...g.children].map(b => b.textContent)]; })));
    await c.p.evaluate(() => [...document.querySelectorAll('#pushH [data-ph]')].find(b => /Нововоронц/.test(b.textContent)).click()); await wait(700); shot('06b-hromady-na-karti');
    is('вибір громади дійшов до програми', !!await until(() => (set().hroms || []).includes(NV)), JSON.stringify(set().hroms)); await c.b.close();
    const chuzha = uniq.map(x => ({ ...x, d: km(home, x) })).filter(x => x.d > 4 && x.lat > 47.52 && x.lat < 47.64 && x.lon > 34.25 && x.lon < 34.55)[0]; let n0 = jr().length;
    put('chuzha', 'FPV', [chuzha.t.split(', ').slice(1).join(', ') || chuzha.n]); put('svoia', 'FPV', ['Нововоронцовка']);
    is('загроза у вибраній громаді', !!await until(() => jr().slice(n0).includes('рівень 1 · FPV-дрон · ' + NV)), (jr().slice(n0).match(/сповіщення .*/) || [''])[0].trim()); await wait(6000);
    is('про іншу громаду мовчить', (jr().slice(n0).match(/сповіщення .*/g) || []).length === 1, chuzha.t + ' · ' + (jr().slice(n0).match(/сповіщення .*/g) || []).join(' ; '));
    put('chuzha', 'FPV', ['Сигнал зник'], true); put('svoia', 'FPV', ['Сигнал зник'], true); await wait(1500);
  }
}
// ---- налаштування ----
run('--server', SRV, '--settings'); is('вікно налаштувань', !!await until(() => P('windows').includes('|' + SET))); await wait(700); shot('07-nalashtuvannia', SET);
is('друга копія не запускається', mine().filter(x => /^Zagrozy/.test(x)).length === 1);
if (MYSHA) {
press(SET, 'Запускати разом із Windows'); await wait(500); is('запуск із Windows вмикається', /--tray/.test(reg('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', 'Zagrozy') || ''));
press(SET, 'Запускати разом із Windows'); await wait(500); is('і вимикається', !reg('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run', 'Zagrozy')); }
if (MYSHA) { const n0 = jr().length; press(SET, 'Біля цього комп\'ютера'); await wait(4000); shot('07b-heolokatsiia'); say('геолокація: ' + (jr().slice(n0).match(/геолокація[^\n]*/) || ['без скарг'])[0].trim() + ' · ' + JSON.stringify(set().geo) + ' · вікна: ' + P('windows').split(/\r?\n/).map(x => x.split('|')[3]).join('; ')); const ASK = 'Let Windows and apps access your location?'; if (P('windows').includes(ASK)) { say('Windows питає про місце, відповідаю «Ні»: ' + P('click', 946, 528)); await wait(1500); say('вікно запитання: ' + (P('windows').includes(ASK) ? 'ще є' : 'закрите')); }      // інакше це вікно накриває екран і далі натискання не доходять
  is('геолокація не валить програму', set().geo === true && !/помилка:|збій:/.test(jr())); press(SET, 'Біля цього комп\'ютера'); await wait(500); }
press(SET, 'Перевірити'); await wait(1500); shot('08-perevirka-spovishchen', BAN); press(BAN, 'Зрозуміло'); await wait(400); is('«Зрозуміло» прибирає вікно', !P('windows').includes('|Карта загроз: дуже близько'));
say(P('close', SET));
// ---- вікно закрито: сторінки немає, сповіщення є ----
say('з відкритою картою: ' + mine().map(x => x.split('|').slice(0, 3).join(' ')).join(', '));
say(P('close', MAP)); await wait(3500);
{ const m = mine(); is('вікно закрито, програма стежить далі', m.filter(x => /^Zagrozy/.test(x)).length === 1); is('сторінку звільнено', m.every(x => /^Zagrozy/.test(x)), m.map(x => x.split('|').slice(0, 3).join(' ')).join(', ')); }
if (MYSHA) shot('09-vikno-zakryto');
let tgt = '';
if (home) {
  const v = uniq.map(x => ({ ...x, d: km(home, x) })).sort((a, b) => a.d - b.d).find(x => x.d < 1.8); let n0 = jr().length; put('nichna', 'FPV', [v.t.split(', ').slice(1).join(', ') || v.n]);
  is('сповіщення з закритим вікном', !!await until(() => /рівень 3/.test(jr().slice(n0))), tgt = (jr().slice(n0).match(/сповіщення .*/) || [''])[0].trim()); await wait(900); shot('10-spovishchennia-bez-vikna', BAN);
  // натискання: «Показати на карті» і сповіщення Windows відкривають саме цю ціль
  press(BAN, 'Показати на карті'); is('карта відкрилась', !!await until(() => P('windows').includes('|' + MAP)));
  c = await until(page, 15000); if (c) { is('відкрито саме цю ціль', !!await until(() => c.p.evaluate(() => view === 'det' && String(sel)), 15000), await c.p.evaluate(() => [view, String(sel)].join(' '))); await c.b.close(); } await wait(2500); shot('11-tsil-na-karti');
  await wait(600); if (MYSHA) say(P('min', MAP)); const id = tgt.split(' ')[1]; spawnSync('pwsh', ['-NoProfile', '-Command', `Start-Process 'zagrozy-map:target/${encodeURIComponent(id)}'`], { timeout: 20000 });
  is('натиснуте сповіщення піднімає карту', !!await until(() => !MYSHA || P('front').includes('|' + MAP), 12000), P('front'));
}
// ---- зв'язок зник і повернувся ----
srv.kill(); { const n0 = jr().length; is('помітило, що зв\'язку немає', !!await until(() => /немає зв'язку|закрив з'єднання/.test(jr()), 8000)); up(); is('з\'єдналось саме', !!await until(() => /зв'язок є/.test(jr().slice(n0)), 45000)); }
is('помилок немає', !/помилка:|збій:/.test(jr()), (jr().match(/(помилка|збій)[^\n]*/g) || []).slice(0, 3).join(' ; '));
spawnSync(EXE, ['--server', SRV, '--quit'], { timeout: 20000 }); await wait(2500); is('вихід', mine().length === 0, mine().join(' ; ').slice(0, 200)); say('центр сповіщень після виходу: ' + centr().replace(/\r?\n/g, ' | '));
fs.writeFileSync(path.join(OUT, 'zhurnal.txt'), jr()); srv.kill();
// ---- жива карта, як у людини ----
if (process.env.ZHYVA !== '0') {
  t = Date.now(); run(); is('жива карта відкрилась', !!await until(() => /зв'язок є/.test(jr('Zagrozy')), 40000), Date.now() - t + ' мс'); await wait(3000); press('Карта загроз', 'Зрозуміло');
  await wait(6000); { const [x, y, w, h] = P('windows').split(/\r?\n/).find(x => x.endsWith('|' + MAP)).split('|')[2].split(',').map(Number); say(P('click', x + (w >> 1), y + h - 40)); } await wait(1500); shot('12-zhyva-karta');
  spawnSync(EXE, ['--quit'], { timeout: 20000 }); await wait(2000); fs.writeFileSync(path.join(OUT, 'zhurnal-zhyva.txt'), jr('Zagrozy'));
}
// ---- повторне встановлення поверх і видалення ----
{ run('--server', SRV, '--tray'); await wait(2500); const r = spawnSync(SETUP, ['/S'], { timeout: 60000 }); is('встановлюється поверх', r.status === 0 && fs.existsSync(EXE)); }
if (MYSHA) {      // те саме, але як людина: вікна встановлювача
  spawnSync(path.join(DIR, 'Vydalyty.exe'), ['/S'], { timeout: 30000 }); await until(() => !fs.existsSync(DIR), 25000);
  spawn(SETUP, [], { detached: true, stdio: 'ignore' }).unref(); const W = () => (P('windows').split(/\r?\n/).find(x => /Карта загроз/.test(x.split('|')[3] || '') && !/Нікоп/.test(x)) || '').split('|')[3];
  const w = await until(W, 15000); is('вікно встановлювача', !!w, w); await wait(800); shot('13-vstanovliuvach'); press(w, 'Встановити');
  is('встановило', !!await until(() => fs.existsSync(LNK), 20000)); await wait(2500); shot('14-gotovo'); press(W(), 'Завершити'); is('після встановлення карта відкрилась', !!await until(() => P('windows').includes('|' + MAP), 25000));
  await wait(6000); shot('15-pislia-vstanovlennia'); spawnSync(EXE, ['--quit'], { timeout: 20000 }); await wait(1500);
}
{ const u = path.join(DIR, 'Vydalyty.exe'); spawnSync(u, ['/S'], { timeout: 30000 }); is('видалилась', !!await until(() => !fs.existsSync(DIR), 25000), fs.existsSync(DIR) ? fs.readdirSync(DIR).join(', ') : ''); is('слідів немає', !fs.existsSync(LNK) && !reg('HKCU\\Software\\Classes\\zagrozy-map') && !reg('HKCU\\Software\\Classes\\AppUserModelId\\ua.zagrozy.map') && !reg('HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Zagrozy') && !fs.existsSync(path.join(AD, 'Zagrozy')) && !fs.existsSync(path.join(LA, 'Zagrozy'))); }
say(bad ? 'НЕ ПРОЙШЛО: ' + bad : 'УСЕ ПРОЙШЛО'); process.exit(0);
