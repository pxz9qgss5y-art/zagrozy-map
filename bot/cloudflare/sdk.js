// Те, що в Telegram дає модуль 'sdk', тут зроблено на Cloudflare: виклики Telegram, пам'ять у базі D1 (прив'язка DB), токен у секреті BOT_TOKEN.
import { AsyncLocalStorage } from 'node:async_hooks';
let E, READY = false; const REQ = new AsyncLocalStorage();   // у кожного натискання своя пам'ять: спільне читаємо з бази один раз, одним запитом

const api = new Proxy({}, {
  get: (_, m) => (p = {}) => { const w = REQ.getStore(), r = tg(m, p); if (m !== 'deleteMessages' || !w) return r; w.later(r.catch(() => 0)); return Promise.resolve(true); }   // прибирання розмови людину не затримує
});
async function tg(m, p) {
  const files = Object.values(p).some(v => v instanceof File), body = () => { if (!files) return JSON.stringify(p); const f = new FormData(); for (const [k, v] of Object.entries(p)) f.append(k, v instanceof File ? v : typeof v === 'object' ? JSON.stringify(v) : String(v)); return f; };   // файл іде формою, решта як звичайно
  for (let i = 0; ; i++) {
    let r, j; try { r = await fetch(`https://api.telegram.org/bot${E.BOT_TOKEN}/${m}`, { method: 'POST', headers: files ? {} : { 'content-type': 'application/json' }, body: body(), signal: AbortSignal.timeout(15000) }); j = await r.json(); }
    catch { throw new Error('немає зв\'язку з Telegram'); }   // власний текст: у справжньому могла б бути адреса з токеном
    if (j.ok) return j.result;
    const w = j.parameters && j.parameters.retry_after; if (w && w <= 5 && !i) { await new Promise(f => setTimeout(f, w * 1000)); continue; }   // Telegram просить зачекати
    throw Object.assign(new Error(j.description || 'помилка ' + r.status), { code: j.error_code || r.status, description: j.description });
  }
}
const q = (s, ...a) => E.DB.prepare(s).bind(...a), LIVE = '(x IS NULL OR x>?)', till = o => o && o.ttl ? Date.now() + o.ttl * 1000 : null;
const note = (k, v) => { const w = REQ.getStore(); if (w) w.m.set(k, v); };
// Усе, що потрібно одному натисканню, одним запитом: люди, канал, списки, екран людини й загрози
async function prime(m, uid) {
  const ks = ['liudy', 'kanal', 'mistsia', 'ses:' + uid, 'msg:' + uid];
  const r = await q(`SELECT k,v FROM m WHERE (k IN (?,?,?,?,?) OR k>='stan:' AND k<'stan;') AND ${LIVE}`, ...ks, Date.now()).all(), D = new Map(r.results.map(x => [x.k, x.v]));
  for (const k of new Set([...ks, ...D.keys()])) if (!m.has(k)) m.set(k, D.get(k) || 'null');
}
const box = pre => ({
  async get(k, o) { const w = REQ.getStore(); if (w && !(o && o.fresh)) { await w.ready; if (w.m.has(pre + k)) return JSON.parse(w.m.get(pre + k)); } const r = await q(`SELECT v FROM m WHERE k=? AND ${LIVE}`, pre + k, Date.now()).first(); note(pre + k, r ? r.v : 'null'); return r ? JSON.parse(r.v) : null; },
  async set(k, v, o) { note(pre + k, JSON.stringify(v)); await q('INSERT INTO m(k,v,x) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,x=excluded.x', pre + k, JSON.stringify(v), till(o)).run(); return true; },
  async add(k, v, o) { const r = await q('INSERT INTO m(k,v,x) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,x=excluded.x WHERE m.x IS NOT NULL AND m.x<=?', pre + k, JSON.stringify(v), till(o), Date.now()).run(), ok = r.meta.changes > 0; if (ok) note(pre + k, JSON.stringify(v)); return ok; },
  async keys(p) { const r = await E.DB.prepare('SELECT k FROM m WHERE k>=? AND k<? LIMIT 50').bind(pre + p, pre + p + '\uffff').all(); return r.results.map(x => x.k.slice(pre.length)); },
  async delete(k) { note(pre + k, 'null'); const r = await q('DELETE FROM m WHERE k=?', pre + k).run(); return r.meta.changes > 0; },
  // запис проходить, лише якщо в базі досі те, що ми читали: так двоє адмінів не затруть одне одного
  async compareAndSwap(k, was, v) {
    const ok = was === null ? await this.add(k, v) : (await q('UPDATE m SET v=? WHERE k=? AND v=?', JSON.stringify(v), pre + k, JSON.stringify(was)).run()).meta.changes > 0;
    if (ok) note(pre + k, JSON.stringify(v)); return ok ? { ok, value: v } : { ok, value: await this.get(k, { fresh: true }) };
  }
});
const kv = box(''), cache = box('~');
