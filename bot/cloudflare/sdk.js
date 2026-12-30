// Те, що в Telegram дає модуль 'sdk', тут зроблено на Cloudflare: виклики Telegram, пам'ять у базі D1 (прив'язка DB), токен у секреті BOT_TOKEN.
let E, READY = false;
const api = new Proxy({}, {
  get: (_, m) => async (p = {}) => {
    for (let i = 0; ; i++) {
      let r, j; try { r = await fetch(`https://api.telegram.org/bot${E.BOT_TOKEN}/${m}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p), signal: AbortSignal.timeout(15000) }); j = await r.json(); }
      catch { throw new Error('немає зв\'язку з Telegram'); }   // власний текст: у справжньому могла б бути адреса з токеном
      if (j.ok) return j.result;
      const w = j.parameters && j.parameters.retry_after; if (w && w <= 5 && !i) { await new Promise(f => setTimeout(f, w * 1000)); continue; }   // Telegram просить зачекати
      throw Object.assign(new Error(j.description || 'помилка ' + r.status), { code: j.error_code || r.status, description: j.description });
    }
  }
});
const q = (s, ...a) => E.DB.prepare(s).bind(...a), LIVE = '(x IS NULL OR x>?)', till = o => o && o.ttl ? Date.now() + o.ttl * 1000 : null;
const box = pre => ({
  async get(k) { const r = await q(`SELECT v FROM m WHERE k=? AND ${LIVE}`, pre + k, Date.now()).first(); return r ? JSON.parse(r.v) : null; },
  async set(k, v, o) { await q('INSERT INTO m(k,v,x) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,x=excluded.x', pre + k, JSON.stringify(v), till(o)).run(); return true; },
  async add(k, v, o) { const r = await q('INSERT INTO m(k,v,x) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v,x=excluded.x WHERE m.x IS NOT NULL AND m.x<=?', pre + k, JSON.stringify(v), till(o), Date.now()).run(); return r.meta.changes > 0; },
  async keys(p) { const r = await E.DB.prepare('SELECT k FROM m WHERE k>=? AND k<? LIMIT 50').bind(pre + p, pre + p + '\uffff').all(); return r.results.map(x => x.k.slice(pre.length)); },
  async delete(k) { const r = await q('DELETE FROM m WHERE k=?', pre + k).run(); return r.meta.changes > 0; },
  // запис проходить, лише якщо в базі досі те, що ми читали: так двоє адмінів не затруть одне одного
  async compareAndSwap(k, was, v) {
    const ok = was === null ? await this.add(k, v) : (await q('UPDATE m SET v=? WHERE k=? AND v=?', JSON.stringify(v), pre + k, JSON.stringify(was)).run()).meta.changes > 0;
    return ok ? { ok, value: v } : { ok, value: await this.get(k) };
  }
});
const kv = box(''), cache = box('~');
