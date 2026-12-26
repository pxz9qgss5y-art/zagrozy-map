'use strict';
// Адмін-панель карти за таємним посиланням: https://сайт/<32 випадкові символи>. За ним відкривається та сама карта, а поверх неї — числа для адміна.
//  • Посилання сервер придумує сам і надсилає власнику в «Збережені» Telegram разом із кодом першого входу. Тут, у коді, на карті, в /debug і в журналі його немає;
//    зберігається лише його відбиток (sha256). Будь-яка інша адреса відповідає звичайним 404 — так само, як і раніше.
//  • Логін і пароль власник придумує при першому вході. Зберігається лише їхній повільний відбиток із сіллю (scrypt). Змінити їх можна тільки зсередини,
//    знаючи теперішні; скинути через сайт не можна ніяк. Забули — видалити у «Збережених» файл «#zagrozy_cache adminka.json» і перезапустити сервер: прийде нове посилання.
//  • Змінювати карту можна лише після другого замка: логін і пароль ще раз на окремій сторінці (/zamok), відкрито 12 годин від останньої дії.
//    Тож ані чужа людина з телефоном, ані викрадений вхід самі нічого на карті не змінять. «Замкнути» закриває редагування на всіх пристроях одразу.
//  • Сторінки з полями для пароля — окремі, без карти й без жодного чужого скрипта (CSP), щоб бібліотека карти не могла побачити пароль.
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const ADDR = /^\/([A-Za-z0-9_-]{32})(\/[a-z0-9.-]{0,30})?$/, COOKIE = 'zadm', DAY = 86400e3, LIVE = 180 * DAY, OPEN = DAY / 2;
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const normL = s => String(s || '').normalize('NFKC').trim().toLowerCase(), normP = s => String(s || '').normalize('NFKC');
const PLAIN_CSP = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; manifest-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";
const CARD = '.c{background:#141926;border:1px solid #222838;border-radius:14px;padding:12px 14px;margin:0 0 10px}h2{font-size:16px;margin:0 0 8px}.r{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.r b{display:block;font-size:26px;line-height:1.15;font-variant-numeric:tabular-nums}.r span,.mu{color:#98a1b5;font-size:13px}.r span{display:block}.mu{margin:8px 0 0}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #222838;padding:7px 4px;text-align:right;font-variant-numeric:tabular-nums}td:first-child,th:first-child{text-align:left}th{color:#98a1b5;font-weight:600;font-size:13px}';
// Бібліотеки карти на сторінці адміна — лише ті самі байти, що в npm: підмінений файл браузер не запустить (integrity)
const SRI = { maplibre: 'sha384-SYKAG6cglRMN0RVvhNeBY0r3FYKNOJtznwA0v7B5Vp9tr31xAHsZC0DqkQ/pZDmj', deck: 'sha384-paGNIdvc5jHDlOq9Lcg+VKOSmOzm82uTvGpZhDNwTtNu7l5EONhLnqs9skE1bP2w', qr: 'sha384-8FWZA6BGMXhsfO+BLtrJK0We6gg5o1JyO8xQm6peWDEUs17ACA5ziE/NIAkl9z2k' };
const MAP_CSP = "script-src 'self' 'unsafe-inline' https://unpkg.com https://cdn.jsdelivr.net; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'";
const device = ua => /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : 'комп’ютер';

module.exports = function ({ dir, save, send, base, numbers, when, teplo = null, log = () => { }, now = Date.now, later = setTimeout, N = 32768 }) {
  let ACT = null;   // дії редактора (pravky-api.js); без них панель показує лише числа
  let rec;   // undefined — збережене ще не прочитано; null — панель вимкнено (сервер без Telegram: нікуди надіслати посилання)
  let queue = Promise.resolve();   // відбиток пароля рахуємо по одному: 32 МБ пам'яті на кожен
  const hash = (l, p, salt) => { const r = queue.then(() => new Promise((ok, no) => crypto.scrypt(JSON.stringify([normL(l), normP(p)]), Buffer.from(salt, 'hex'), 32, { N, r: 8, p: 1, maxmem: 256 * N * 8 }, (e, k) => e ? no(e) : ok(k.toString('hex'))))); queue = r.catch(() => { }); return r; };
  const check = async (l, p) => !!(rec && rec.h) && same(await hash(l, p, rec.salt), rec.h);
  const note = t => Promise.resolve().then(() => send(t)).catch(e => log('адмін-панель → Telegram:', e.message));
  async function fresh() {   // нове посилання й код; самі вони лишаються тільки в повідомленні, у записі — відбитки
    const tok = crypto.randomBytes(24).toString('base64url'), code = String(crypto.randomInt(1e8)).padStart(8, '0');
    const r = rec = { v: 1, th: sha(tok), ch: sha(tok + code), k: crypto.randomBytes(32).toString('hex'), ver: 1, sent: false, at: now() };
    await save(r); await deliver(r, tok, code);
  }
  async function deliver(r, tok, code) {
    if (rec !== r) return;
    try { await send(`🔑 Адмін-панель карти загроз\n\nВаше таємне посилання:\n${base()}/${tok}\n\nКод першого входу: ${code}\n\nНе пересилайте це нікому. Відкрийте посилання в Safari, додайте на початковий екран, відкрийте з нової іконки й придумайте логін і пароль. Після цього код більше не діє, а змінити логін і пароль зможе лише той, хто їх знає.`); }
    catch (e) { log('адмін-панель: посилання ще не надіслано —', e.message); later(() => deliver(r, tok, code).catch(() => { }), 60000); return; }
    if (rec !== r) return; r.sent = true; await save(r); log('адмін-панель: посилання надіслано у «Збережені»');
  }
  // o — збережений запис; null — його точно немає ніде
  async function load(o) {
    if (o && o.v === 1 && /^[a-f0-9]{64}$/.test(o.th) && (o.h || o.sent)) { rec = o; return; }
    if (rec) return; await fresh();   // запис є, але посилання так і не дійшло, — теж робимо нове
  }
  // ---- вхід: печатка в cookie, яку скрипти сторінки прочитати не можуть; після зміни пароля старі входи не діють
  const sig = exp => crypto.createHmac('sha256', Buffer.from(rec.k, 'hex')).update(exp + '|' + rec.ver).digest('hex');
  const cookie = (tok, v, age) => `${COOKIE}=${v}; Path=/${tok}; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
  const pass = tok => { const exp = now() + LIVE; return cookie(tok, exp + '.' + sig(exp), LIVE / 1000); };
  const signed = req => { if (!rec.h) return 0; const m = String(req.headers.cookie || '').match(/(?:^|;\s*)zadm=(\d{13})\.([a-f0-9]{64})(?:;|$)/); return m && +m[1] > now() && same(m[2], sig(m[1])) ? +m[1] : 0; };
  // ---- другий замок: редагування. Печатка прив'язана саме до цього входу (zadm), тож сама по собі нічого не відкриває
  const rsig = (exp, z) => crypto.createHmac('sha256', Buffer.from(rec.k, 'hex')).update('red|' + exp + '|' + z + '|' + rec.ver + '|' + (rec.rv || 0)).digest('hex');
  const redCookie = (tok, v, age) => `zred=${v}; Path=/${tok}; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
  const redPass = (tok, z) => { const exp = now() + OPEN; return redCookie(tok, exp + '.' + rsig(exp, z), OPEN / 1000); };
  const opened = (req, z) => { const m = String(req.headers.cookie || '').match(/(?:^|;\s*)zred=(\d{13})\.([a-f0-9]{64})(?:;|$)/); return m && +m[1] > now() && same(m[2], rsig(m[1], z)) ? +m[1] : 0; };
  // запит саме з нашої сторінки: чужий сайт такого не підробить (потрібні й заголовок x-zadm, і те саме походження)
  const ours = req => { const f = req.headers['sec-fetch-site']; if (f) return f === 'same-origin'; const o = req.headers.origin; if (!o) return false; try { return new URL(o).host === req.headers.host; } catch { return false; } };
  // ---- невдалі спроби: 10 за 10 хв з однієї адреси і 60 за годину разом
  const FAIL = new Map(); let ALL = [];
  const blocked = ip => { const t = now(), f = (FAIL.get(ip) || []).filter(x => t - x < 600e3); ALL = ALL.filter(x => t - x < 3600e3); if (f.length) FAIL.set(ip, f); else FAIL.delete(ip); return f.length >= 10 || ALL.length >= 60; };
  const failed = ip => { FAIL.set(ip, [...(FAIL.get(ip) || []), now()]); ALL.push(now()); if (ALL.length === 10 || ALL.length === 60) note(`⚠️ Адмін-панель карти: ${ALL.length} невдалих спроб входу за годину. Якщо це не ви, хтось дізнався посилання; пароль його не пускає.`); };
  const WAIT = 'Забагато невдалих спроб. Спробуйте за 10 хвилин.';

  const head = tok => `<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="Адмін карти"><meta name="theme-color" content="#0b0e15">` + (tok ? `<link rel="manifest" href="/${tok}/app.webmanifest"><link rel="apple-touch-icon" href="/${tok}/icon-180.png">` : '');
  const plain = (tok, body, extra = '') => `<!doctype html><html lang="uk"><head><meta charset="utf-8">${head(tok)}${extra}<title>Адмін карти</title><style>*{box-sizing:border-box}body{font:16px/1.45 -apple-system,system-ui,sans-serif;background:#0b0e15;color:#e8ebf2;margin:0 auto;padding:calc(env(safe-area-inset-top) + 24px) 16px 40px;max-width:460px}h1{font-size:22px;margin:0 0 6px}p{margin:0 0 14px;color:#a9b1c4}form{margin:0}label{display:block;margin:14px 0 0;font-weight:600}label small{display:block;font-weight:400;color:#98a1b5}input,button{font:inherit;width:100%;padding:13px;border-radius:12px;border:1px solid #333c52;background:#141926;color:inherit;margin:6px 0 0}button{background:#3a56d6;border:0;font-weight:700;margin-top:20px}.bad{background:#3a1720;border:1px solid #7a2b3b;color:#ffc2cb;border-radius:12px;padding:11px 13px;margin:12px 0}a{color:#9db2ff}.b{margin-top:22px;text-align:center}</style></head><body>${body}</body></html>`;
  const err = m => m ? `<div class="bad" role="alert">${esc(m)}</div>` : '', back = '<p class="b"><a href="/">Відкрити звичайну карту</a></p>';
  const IL = 'autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="40" required';
  const NEWP = (l, p) => `<label>${l}<small>Від 3 символів.</small><input name="nl" autocomplete="username" ${IL} minlength="3"></label><label>${p}<small>Від 10 символів, не такий, як в інших місцях.</small><input name="np" type="password" autocomplete="new-password" minlength="10" maxlength="200" required></label><label>Пароль ще раз<input name="np2" type="password" autocomplete="new-password" maxlength="200" required></label>`;
  const setupPage = (tok, m) => plain(tok, `<h1>Перший вхід</h1><p>Придумайте логін і пароль адміна. Далі змінити їх зможе лише той, хто їх знає.</p>${err(m)}<form method="post" action="/${tok}/pershyi"><label>Код першого входу<small>Він у тому ж повідомленні в «Збережених» Telegram, що й посилання.</small><input name="code" inputmode="numeric" autocomplete="off" maxlength="12" required></label>${NEWP('Логін', 'Пароль')}<button>Створити й увійти</button></form>${back}`);
  const loginPage = (tok, m) => plain(tok, `<h1>Адмін карти</h1>${err(m)}<form method="post" action="/${tok}/vhid"><label>Логін<input name="l" autocomplete="username" ${IL}></label><label>Пароль<input name="p" type="password" autocomplete="current-password" maxlength="200" required></label><button>Увійти</button></form>${back}`);
  const changePage = (tok, m) => plain(tok, `<h1>Змінити логін і пароль</h1><p>Після зміни всі інші пристрої доведеться ввести заново.</p>${err(m)}<form method="post" action="/${tok}/zmina"><label>Теперішній логін<input name="l" autocomplete="off" ${IL}></label><label>Теперішній пароль<input name="p" type="password" autocomplete="current-password" maxlength="200" required></label>${NEWP('Новий логін', 'Новий пароль')}<button>Змінити</button></form><p class="b"><a href="/${tok}">Назад до карти</a></p>`);
  const lockPage = (tok, m) => plain(tok, `<h1>Відкрити редагування</h1><p>Введіть логін і пароль адміна ще раз. Редагування буде відкрите 12 годин від останньої дії.</p>${err(m)}<form method="post" action="/${tok}/zamok"><label>Логін<input name="l" autocomplete="username" ${IL}></label><label>Пароль<input name="p" type="password" autocomplete="current-password" maxlength="200" required></label><button>Відкрити</button></form><p class="b"><a href="/${tok}">Назад до карти</a></p>`);
  const waitPage = () => plain('', `<h1>Карта запускається</h1><p>Сервер щойно оновився. Сторінка відкриється сама, зазвичай до хвилини.</p>${back}`, '<meta http-equiv="refresh" content="5">');
  const badNew = b => normL(b.nl).length < 3 ? 'Логін закороткий: потрібно від 3 символів.' : normP(b.np).length < 10 ? 'Пароль закороткий: потрібно від 10 символів.' : normP(b.np) !== normP(b.np2) ? 'Паролі не збігаються.' : normP(b.np).toLowerCase().includes(normL(b.nl)) ? 'Пароль не має містити логін.' : '';

  // Карта та сама, що й у всіх: public/index.html, лише інша іконка й назва для початкового екрана і кнопка «Адмін»
  function mapPage(tok) {
    let h = fs.readFileSync(path.join(dir, 'public', 'index.html'), 'utf8');
    const put = (a, b) => { if (!h.includes(a)) log('адмін-панель: у сторінці карти немає', a.slice(0, 50)); h = h.replace(a, () => b); };
    put('href="/manifest.webmanifest"', `href="/${tok}/app.webmanifest"`); put('href="/apple-touch-icon.png"', `href="/${tok}/icon-180.png"`);
    put('name="apple-mobile-web-app-title" content="Загрози"', 'name="apple-mobile-web-app-title" content="Адмін карти"');
    // бібліотеки — із печаткою вмісту; версію deck.gl закріплено, бо печатка належить одному файлу
    for (const u of ['https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js', 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js']) { const q = u.includes('jsdelivr') ? '&quot;' : '"'; put(`src=${q}${u}${q}`, `src=${q}${u}${q} integrity=${q}${SRI.maplibre}${q} crossorigin=${q}anonymous${q}`); }
    put('src="https://unpkg.com/deck.gl@9.0/dist.min.js"', `src="https://unpkg.com/deck.gl@9.0.41/dist.min.js" integrity="${SRI.deck}" crossorigin="anonymous"`);
    put("s.src='https://unpkg.com/qrcode-generator@1.4.4/qrcode.js';", `s.integrity='${SRI.qr}';s.crossOrigin='anonymous';s.src='https://unpkg.com/qrcode-generator@1.4.4/qrcode.js';`);
    const i = h.lastIndexOf('</body>'), at = i < 0 ? h.length : i; return h.slice(0, at) + (ACT ? `<div id="zred" data-root="/${tok}"></div><script src="/${tok}/redaktor.js" defer></script>` : panel(tok)) + h.slice(at);
  }
  const panel = tok => `<div id="zadm"></div><script>(()=>{const root='/${tok}',s=document.getElementById('zadm').attachShadow({mode:'open'});
s.innerHTML=${JSON.stringify(`<style>:host{all:initial}*{box-sizing:border-box}.pill{position:fixed;right:12px;top:calc(env(safe-area-inset-top) + 206px);z-index:1000;height:38px;padding:0 13px;border-radius:19px;border:1px solid rgba(255,255,255,.2);background:rgba(14,17,26,.88);color:#fff;font:700 13px -apple-system,system-ui,sans-serif;cursor:pointer}.w{position:fixed;inset:0;z-index:5001;background:#0b0e15;color:#e8ebf2;font:15px/1.45 -apple-system,system-ui,sans-serif;overflow:auto;-webkit-overflow-scrolling:touch;display:none}.w.on{display:block}.i{max-width:560px;margin:0 auto;padding:calc(env(safe-area-inset-top) + 10px) 14px calc(env(safe-area-inset-bottom) + 24px)}.t{display:flex;align-items:center;justify-content:space-between;margin:0 0 10px;font-size:20px;font-weight:700}.x{height:44px;padding:0 16px;border-radius:22px;border:1px solid #2c3448;background:#1c2334;color:inherit;font:600 15px -apple-system,system-ui,sans-serif;cursor:pointer}.f{display:flex;gap:8px;margin-top:14px}.f>*{flex:1}.f a,.f button{display:block;width:100%;text-align:center;text-decoration:none;padding:12px 8px;border-radius:12px;border:1px solid #2c3448;background:#1c2334;color:inherit;font:inherit;cursor:pointer}form{margin:0}${CARD}</style><button class="pill" aria-haspopup="dialog">Адмін</button><div class="w" role="dialog" aria-label="Адмін-панель"><div class="i"><div class="t"><span>Адмін-панель</span><button class="x">До карти</button></div><div class="n"><p class="mu">Завантажую…</p></div><div class="f"><a>Змінити логін і пароль</a><form method="post"><button>Вийти</button></form></div></div></div>`).replace(/</g, '\\u003c')};
const q=x=>s.querySelector(x),w=q('.w'),n=q('.n');q('.f a').href=root+'/zmina';q('.f form').action=root+'/vyhid';let t=0;
const go=async()=>{try{const r=await fetch(root+'/chysla',{cache:'no-store',credentials:'same-origin'});if(r.status===401)return location.reload();if(!r.ok)throw 0;n.innerHTML=await r.text()}catch{if(!n.querySelector('.e'))n.insertAdjacentHTML('afterbegin','<p class="mu e">Немає зв’язку. Числа нижче можуть бути застарілі.</p>')}};
const open=()=>{w.classList.add('on');go();clearInterval(t);t=setInterval(()=>{if(!document.hidden)go()},15000)},shut=()=>{w.classList.remove('on');clearInterval(t)};
q('.pill').onclick=open;q('.x').onclick=shut;addEventListener('keydown',e=>{if(e.key==='Escape'&&w.classList.contains('on'))shut()});
if(/[?&]panel\\b/.test(location.search)){history.replaceState(null,'',root);open()}})()</script>`;

  // 'yes' — це таємне посилання; 'wait' — схоже на нього, але збережене ще не прочитано; '' — звичайна адреса
  function match(p) { const m = ADDR.exec(p); if (!m || rec === null) return ''; return rec === undefined ? 'wait' : same(sha(m[1]), rec.th) ? 'yes' : ''; }
  async function serve(req, res, p, { ip, readBody, readRaw }) {
    const [, tok, sub0] = ADDR.exec(p), sub = (sub0 || '').slice(1), root = '/' + tok;
    const out = (body, c = 200, h = {}) => { res.writeHead(c, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', 'content-security-policy': PLAIN_CSP, ...h }); res.end(req.method === 'HEAD' ? undefined : body); };
    const go = (to, set) => { res.writeHead(303, { location: to, 'cache-control': 'no-store', ...(set ? { 'set-cookie': set } : {}) }); res.end(); };
    if (match(p) === 'wait') return out(waitPage(), 503, { 'retry-after': '5' });
    if (sub === 'api' && ACT) {   // дії панелі: читати — з входом адміна, змінювати — ще й з відкритим замком
      const js = (o, c = 200, h = {}) => out(JSON.stringify(o), c, { 'content-type': 'application/json; charset=utf-8', ...h });
      if (req.method !== 'POST' || !ours(req) || req.headers['x-zadm'] !== '1' || !/^application\/json/.test(req.headers['content-type'] || '')) return js({ ok: false, err: 'не звідси' }, 403);
      const z = signed(req); if (!z) return js({ ok: false, err: 'Потрібно ввійти ще раз' }, 401); const op = opened(req, z);
      let b; try { b = JSON.parse(await readRaw(req, 5e5) || '{}'); } catch { return js({ ok: false, err: 'Запит не прочитано' }, 400); } if (!b || typeof b !== 'object') return js({ ok: false, err: 'Запит не прочитано' }, 400);
      if (b.act === 'zamknuty') { rec.rv = (rec.rv || 0) + 1; await save(rec); return js({ ok: true }, 200, { 'set-cookie': redCookie(tok, '', 0) }); }
      const r = await ACT.act(String(b.act || ''), b.d && typeof b.d === 'object' ? b.d : {}, !!op); return js({ ...r.o, open: op }, r.c, op && op - now() < OPEN - 600e3 ? { 'set-cookie': redPass(tok, z) } : {});
    }
    if (sub === 'nejronka' && ACT) {
      const z = signed(req); if (!z) return go(root); if (req.method === 'POST' && (!ours(req) || !opened(req, z))) return go(opened(req, z) ? root : root + '/zamok');
      res.setHeader('x-robots-tag', 'noindex'); return ACT.nejronka(req, res);
    }
    if (req.method === 'POST') {
      if (req.headers['sec-fetch-site'] === 'cross-site') return out('', 403);
      const b = await readBody(req), ua = device(String(req.headers['user-agent'] || ''));
      if (sub === 'vyhid') return go(root, cookie(tok, '', 0));
      if (sub === 'pershyi') {
        if (rec.h) return go(root);
        if (blocked(ip)) return out(setupPage(tok, WAIT), 429);
        if (!same(sha(tok + String(b.code || '').replace(/\D/g, '')), rec.ch)) { failed(ip); return out(setupPage(tok, 'Код не підійшов. Візьміть його з останнього повідомлення у «Збережених».'), 403); }
        const bad = badNew(b); if (bad) return out(setupPage(tok, bad), 400);
        const salt = crypto.randomBytes(16).toString('hex'), h = await hash(b.nl, b.np, salt); if (rec.h) return go(root);   // хтось устиг першим, поки рахували, — нічого не міняємо
        rec.h = h; rec.salt = salt; delete rec.ch; await save(rec); note(`✅ Адмін-панель карти: логін і пароль створено (${ua}, ${when(now())}). Якщо це не ви, напишіть Claude.`); return go(root + '?panel', pass(tok));
      }
      if (sub === 'vhid') {
        if (!rec.h) return go(root); if (blocked(ip)) return out(loginPage(tok, WAIT), 429);
        if (!await check(b.l, b.p)) { failed(ip); return out(loginPage(tok, 'Логін або пароль не підійшли.'), 403); }
        FAIL.delete(ip); note(`Адмін-панель карти: новий вхід (${ua}, ${when(now())}).`); return go(root + '?panel', pass(tok));
      }
      if (sub === 'zamok') {
        const z = signed(req); if (!z) return go(root); if (blocked(ip)) return out(lockPage(tok, WAIT), 429);
        if (!await check(b.l, b.p)) { failed(ip); return out(lockPage(tok, 'Логін або пароль не підійшли.'), 403); }
        FAIL.delete(ip); note(`Адмін-панель карти: відкрито редагування (${ua}, ${when(now())}).`); return go(root + '?red', redPass(tok, z));
      }
      if (sub === 'zmina') {
        if (!signed(req)) return go(root); if (blocked(ip)) return out(changePage(tok, WAIT), 429);
        if (!await check(b.l, b.p)) { failed(ip); return out(changePage(tok, 'Теперішній логін або пароль не підійшли.'), 403); }
        const bad = badNew(b); if (bad) return out(changePage(tok, bad), 400);
        const salt = crypto.randomBytes(16).toString('hex'), h = await hash(b.nl, b.np, salt); rec.h = h; rec.salt = salt; rec.ver++; await save(rec);
        note(`✅ Адмін-панель карти: логін і пароль змінено (${ua}, ${when(now())}). Інші пристрої вийшли.`); return go(root + '?panel', pass(tok));
      }
      return out('', 404);
    }
    if (sub === 'app.webmanifest') return out(JSON.stringify({ name: 'Адмін карти загроз', short_name: 'Адмін карти', id: root, start_url: root, scope: '/', display: 'standalone', background_color: '#0b0e15', theme_color: '#0b0e15', icons: [180, 512].map(n => ({ src: `${root}/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })) }), 200, { 'content-type': 'application/manifest+json' });
    if (/^icon-(180|512)\.png$/.test(sub)) { let f; try { f = fs.readFileSync(path.join(dir, 'adminka', sub)); } catch { return out('', 404); } return out(f, 200, { 'content-type': 'image/png', 'cache-control': 'private, max-age=604800' }); }
    const till = signed(req);
    if (sub === 'chysla') return till ? out(numbers()) : out('', 401);
    if (sub === 'zamok') return till ? out(lockPage(tok)) : go(root);
    if (/^redaktor\.(js|css)$/.test(sub)) { if (!till) return out('', 401); let f; try { f = fs.readFileSync(path.join(dir, 'adminka', sub)); } catch { return out('', 404); } return out(f, 200, { 'content-type': sub.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8', 'cache-control': 'private, no-cache' }); }
    // Теплова карта без меню карти (teplo.js, adminka/teplo.html): сторінка з новими цілями і вся історія — готовим стиснутим файлом
    if (sub === 'teplo') { if (!till) return go(root); const X = teplo && teplo(); if (!X) return out(plain('', `<h1>Теплова карта ще не готова</h1><p>Спробуйте за хвилину.</p><p class="b"><a href="${root}?panel">Назад</a></p>`), 503);
      return out(X.page({ ...X.admin(), home: root, back: root + '?panel' }, SRI.maplibre), 200, { 'content-security-policy': MAP_CSP }); }
    if (sub === 'teplo-istoriia') { const X = till && teplo && teplo(); if (!X) return out('', till ? 503 : 401); return out(X.gz, 200, { 'content-type': 'application/json; charset=utf-8', 'content-encoding': 'gzip', 'cache-control': 'private, max-age=2592000' }); }
    if (sub === 'zmina') return till ? out(changePage(tok)) : go(root);
    if (sub || sub0) return go(root);
    if (!rec.h) return out(setupPage(tok)); if (!till) return out(loginPage(tok));
    const h = { 'content-security-policy': MAP_CSP }; if (till - now() < LIVE - 14 * DAY) h['set-cookie'] = pass(tok);   // користуєтесь — вхід подовжується сам
    return out(mapPage(tok), 200, h);
  }
  return { SRI, MAP_CSP, load, actions: a => { ACT = a; }, off: () => { rec = null; }, match, serve, record: () => rec || undefined };
};
