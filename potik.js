'use strict';
// Економний трафік: хостинг дає на місяць обмежену кількість гігабайтів, а раніше кожна зміна однієї цілі надсилала кожному телефону весь список.
// Тут лише «скільки байтів і яких» — ні цілей, ні сповіщень, ні частоти перевірки каналів цей файл не змінює:
//  • сторінка карти (/api/stream?d=1) дістає повний список один раз, далі лише змінені цілі; версія рахується, і якщо щось пропущено — добирає (/api/events?d=1);
//  • фонова служба застосунку Android дістає ті самі «events», але тільки поля, які вона читає, і лише коли вони змінились;
//  • усі інші (старі відкриті сторінки, /old, /gl) отримують повний список, як і раніше;
//  • стиснення й «не змінилось» (ETag, 304) для сторінки, файлів і довідкових даних;
//  • запит до t.me/s — без зайвих заголовків (перевірок стільки ж, байтів утричі менше).
const crypto = require('crypto'), zlib = require('zlib'), https = require('https');

// ---------- Зміни замість повного списку ----------
const KEEP = 400;   // скільки останніх змін пам'ятаємо: хто відстав більше — дістане повний список
function create({ now = Date.now, boot = crypto.randomBytes(3).toString('hex') } = {}) {
  let n = 0, cur = new Map(), order = [], dup = false, full = '[]';   // cur: id → { s: текст цілі, t }
  const hist = [];   // { n, order, ch: [id…] } — порядок цілей після кроку n і що цим кроком змінилось чи зникло
  const ver = k => boot + '.' + k;
  // Що зробить сторінка: прибере зниклі, замінить змінені на тому самому місці, нові додасть у кінець і впорядкує за часом (новіші вгорі).
  // Якщо справжній порядок інший (цілі з однаковим часом) — додаємо його явно, щоб список на екрані був рівно той самий.
  function part(from, was, touched) {
    const s = [], x = [], add = []; const had = new Set(was);
    for (const id of touched) if (cur.has(id)) { s.push(id); if (!had.has(id)) add.push(id); } else if (had.has(id)) x.push(id);
    const sim = was.filter(id => cur.has(id)).concat(add); sim.map((id, i) => [id, i]).sort((a, b) => cur.get(b[0]).t - cur.get(a[0]).t || a[1] - b[1]).forEach(([id], i) => { sim[i] = id; });
    const same = sim.length === order.length && sim.every((id, i) => id === order[i]), at = same ? null : new Map(sim.map((id, i) => [id, i]));
    if (!same && (sim.length !== order.length || !order.every(id => at.has(id)))) return null;   // не зійшлось — надійніше повний список
    return `{"f":"${ver(from)}","v":"${ver(n)}"${s.length ? ',"s":[' + s.map(id => cur.get(id).s).join(',') + ']' : ''}${x.length ? ',"x":' + JSON.stringify(x) : ''}${same ? '' : ',"o":' + JSON.stringify(order.map(id => at.get(id)))}}`;
  }
  const whole = () => `{"v":"${ver(n)}","e":${full}}`;
  const P = {
    get ver() { return ver(n); },
    // новий список цілей (json — він же текстом); повертає повідомлення для сторінок
    set(evs, json) {
      const next = new Map(); dup = false; for (const e of evs) { if (next.has(e.id) || e.id == null) dup = true; next.set(e.id, { s: JSON.stringify(e), t: +e.t || 0 }); }
      const touched = []; for (const [id, x] of next) { const o = cur.get(id); if (!o || o.s !== x.s) touched.push(id); } for (const id of cur.keys()) if (!next.has(id)) touched.push(id);
      const was = order, from = n; cur = next; order = evs.map(e => e.id); full = json; n++;
      if (dup) { hist.length = 0; return whole(); }   // двоє з одним номером: змінами не передати — усім повний список
      hist.push({ n, order, ch: touched }); if (hist.length > KEEP) hist.shift();
      const d = part(from, was, touched); return d && d.length < full.length ? d : whole();
    },
    // що надіслати сторінці, яка вже має версію v: порожня зміна (усе свіже), накопичені зміни або повний список
    since(v) {
      const m = String(v || '').match(/^([0-9a-z]+)\.(\d+)$/); if (!m || m[1] !== boot || dup) return whole();
      const k = +m[2]; if (k === n) return `{"f":"${ver(n)}","v":"${ver(n)}"}`;
      const i = hist.findIndex(h => h.n === k); if (i < 0) return whole();
      const touched = new Set(); for (let j = i + 1; j < hist.length; j++) for (const id of hist[j].ch) touched.add(id);
      const d = part(k, hist[i].order, touched); return d && d.length < full.length ? d : whole();
    },
    fresh: v => String(v || '') === ver(n),
  };
  return P;
}

// ---------- Застосунок Android ----------
// Служба застосунку (усі версії від 2.0) читає в кожної активної цілі id, type, count, num, t і три останні точки (назву — лише в останньої),
// а завершеній потрібен тільки id: за ним вона прибирає своє сповіщення. Решту полів (маршрут, джерела, курс) вона не відкриває.
// h — громада, де ціль зараз («» — поза громадами карти): за нею Android 2.4 і Windows 1.1 сповіщають лише про вибрані. Невідомо — поля немає, і додаток сповіщає.
const r5 = x => typeof x === 'number' ? +x.toFixed(5) : x;
const appOne = (e, h) => { const p = (e.pts || []).slice(-3); return { id: e.id, type: e.type, ...(typeof h === 'string' ? { h } : {}), ...(e.count > 1 ? { count: e.count } : {}), ...(e.num != null ? { num: e.num } : {}), t: e.t,
  pts: p.map((q, i) => ({ lat: r5(q.lat), lon: r5(q.lon), ...(i === p.length - 1 ? { label: q.label } : {}) })) }; };
const ENDED_MS = 60000;   // щойно завершені повторюємо ще хвилину; при новому з'єднанні йдуть усі
function app({ now = Date.now, hrom = () => undefined } = {}) {
  let sig = '', list = [], ended = new Map();   // ended: id → коли вперше побачили завершеною
  const text = all => { const t = now(); return JSON.stringify(list.concat([...ended].filter(([, at]) => all || t - at < ENDED_MS).map(([id]) => ({ id, status: 'ended' })))); };
  return {
    // повертає текст для застосунків, якщо для них щось змінилось, інакше null
    set(evs) {
      const was = ended; ended = new Map(); let neu = false; const t = now();
      for (const e of evs) if (e.status === 'ended') { if (!was.has(e.id)) neu = true; ended.set(e.id, was.get(e.id) || t); }
      list = evs.filter(e => e.status !== 'ended' && !e.pot).map(e => appOne(e, hrom(e)));   // «потенційну загрозу» застосунок назвав би артобстрілом: він знає лише тип, тож її показує сама сторінка
      const s = JSON.stringify(list); if (s === sig && !neu) return null; sig = s; return text(false);
    },
    all: () => text(true),
  };
}

// ---------- Відповіді: стиснення і «не змінилось» ----------
const enc = req => { const a = String(req.headers['accept-encoding'] || '').toLowerCase(), ok = k => new RegExp('(^|[,\\s])' + k + '\\s*(;\\s*q=(?!0(\\.0*)?\\s*(,|$))|,|$)').test(a); return ok('br') ? 'br' : ok('gzip') ? 'gzip' : ''; };
const etagOf = b => 'W/"' + crypto.createHash('sha1').update(b).digest('base64url').slice(0, 16) + '"';
const MIN = 700;   // коротше стискати немає сенсу
const pack = (kind, buf, strong) => new Promise((ok, no) => { const cb = (e, r) => e ? no(e) : ok(r);
  if (kind === 'br') zlib.brotliCompress(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: strong ? 9 : 5, [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_TEXT, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length } }, cb);
  else zlib.gzip(buf, { level: strong ? 9 : 6 }, cb); });
const PACKED = new Map();   // etag + вид → стиснений вміст: сторінку й довідкові дані стискаємо один раз, а не для кожного
async function packed(kind, buf, tag) {
  const k = kind + tag; let p = PACKED.get(k); if (p) { PACKED.delete(k); PACKED.set(k, p); return p; }
  p = pack(kind, buf, true); PACKED.set(k, p); while (PACKED.size > 40) PACKED.delete(PACKED.keys().next().value);
  try { return await p; } catch (e) { PACKED.delete(k); throw e; }
}
// Одна готова відповідь на всіх. Раніше сервер для кожної людини, яка відкриває карту, наново збирав, рахував відбиток і стискав ті самі дані:
// коли карту відкривали десятки людей водночас (тривога, сповіщення, оновлення), процесора не вистачало, і всі чекали по пів хвилини.
// ver — від чого залежить вміст (змінилось — збираємо одразу); ms — скільки готове годиться, якщо ver той самий; make — зібрати рядок чи Buffer.
// Зібране вийшло таким самим — лишаємо попереднє разом зі стисненим.
function shared({ now = Date.now, max = 40 } = {}) {
  const M = new Map(), same = (a, b) => typeof a === 'string' ? a === b : Buffer.isBuffer(b) && a.equals(b);
  return (key, ver, ms, make) => {
    const t = now(); let x = M.get(key); if (x && x.ver === ver && t >= x.at && t - x.at < ms) return x;
    const body = make(); if (x && same(x.body, body)) { x.ver = ver; x.at = t; } else x = { ready: true, body, ver, at: t, buf: null, tag: '', z: {} };
    M.delete(key); M.set(key, x); while (M.size > max) M.delete(M.keys().next().value); return x;
  };
}
const packReady = (x, kind, strong) => { const k = kind + (strong ? 9 : 5); return x.z[k] || (x.z[k] = pack(kind, x.buf, strong).catch(e => { delete x.z[k]; throw e; })); };
// body — рядок, Buffer чи готове із shared; head — заголовки (з content-type); keep: true — вміст змінюється рідко: дати ETag і пам'ятати стиснене
function send(req, res, body, head = {}, { code = 200, keep = false } = {}) {
  const x = body && body.ready ? body : null; if (x) { body = x.body; x.buf = x.buf || (Buffer.isBuffer(body) ? body : Buffer.from(String(body))); }
  const buf = x ? x.buf : Buffer.isBuffer(body) ? body : Buffer.from(String(body)), h = { ...head }, tag = !keep ? '' : x ? x.tag || (x.tag = etagOf(buf)) : etagOf(buf);
  if (keep) { h.etag = tag; const inm = String(req.headers['if-none-match'] || ''); if (inm && inm.split(',').some(x => x.trim().replace(/^W\//, '') === tag.slice(2))) { delete h['content-type']; res.writeHead(304, h); return res.end(); } }
  const e = buf.length >= MIN ? enc(req) : '';
  if (buf.length >= MIN) h.vary = 'accept-encoding';
  if (!e || req.method === 'HEAD') { res.writeHead(code, h); return res.end(body); }
  return (x ? packReady(x, e, keep) : keep ? packed(e, buf, tag) : pack(e, buf, false)).then(z => { if (res.destroyed) return; res.writeHead(code, { ...h, 'content-encoding': e, 'content-length': z.length }); res.end(z); })
    .catch(() => { if (!res.headersSent) { res.writeHead(code, h); res.end(body); } });
}

// ---------- Запит до t.me/s: той самий, але без зайвих заголовків ----------
const AG = new https.Agent ? new https.Agent({ keepAlive: true, maxSockets: 6, keepAliveMsecs: 30000 }) : undefined;
function tme(ch, ms = 20000, host = 't.me') {
  return new Promise((ok, no) => {
    let done = false; const fin = (f, x) => { if (!done) { done = true; clearTimeout(t); f(x); } };
    const rq = https.request({ host, path: '/s/' + ch + '?_=' + Date.now().toString(36), agent: AG, headers: { 'user-agent': 'Mozilla/5.0', 'accept-encoding': 'gzip' } }, r => {
      if (r.statusCode !== 200) { r.resume(); return fin(no, Object.assign(new Error('HTTP ' + r.statusCode), { http: r.statusCode })); }
      const z = /gzip/.test(r.headers['content-encoding'] || ''), b = []; r.on('data', d => b.push(d)); r.on('error', e => fin(no, e));
      r.on('end', () => { const x = Buffer.concat(b); if (!z) return fin(ok, x.toString('utf8')); zlib.gunzip(x, (e, y) => e ? fin(no, e) : fin(ok, y.toString('utf8'))); });
    });
    const t = setTimeout(() => { rq.destroy(new Error('t.me: немає відповіді за ' + ms / 1000 + ' с')); fin(no, new Error('t.me: немає відповіді за ' + ms / 1000 + ' с')); }, ms);
    rq.on('error', e => fin(no, e)); rq.end();
  });
}
module.exports = { create, app, send, shared, enc, etagOf, tme, KEEP, ENDED_MS };
