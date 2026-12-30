
// ---------- Cloudflare: вхід ----------
// Telegram надсилає сюди кожне натискання. Чужі запити відкидаємо: без ключа, відомого лише Telegram і нам, нічого не робимо.
hm(0);   // часовий пояс готуємо під час запуску, щоб перше натискання не вийшло за 10 мс процесора
const hookKey = async () => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hook:' + E.BOT_TOKEN)))].map(b => b.toString(16).padStart(2, '0')).join('');
const table = async () => { if (READY) return; await E.DB.prepare('CREATE TABLE IF NOT EXISTS m(k TEXT PRIMARY KEY, v TEXT NOT NULL, x INTEGER) WITHOUT ROWID').run(); READY = true; };
const page = (t, status = 200) => new Response(t, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
async function hook(url) {   // відкрили адресу бота в браузері: з'єднати його з Telegram, якщо ще не з'єднано
  const u = url.origin + '/tg', w = await api.getWebhookInfo(); if (w.url === u) return page('Бот працює.' + (w.pending_update_count ? ' У черзі: ' + w.pending_update_count + '.' : ''));
  const p = { url: u, secret_token: await hookKey(), allowed_updates: ['message', 'callback_query'], max_connections: 10, drop_pending_updates: true };
  try { await api.setWebhook(p); } catch (e) {   // щойно створену адресу Telegram може ще не знаходити: тоді підказуємо йому IP самі
    if (!/resolve host/i.test(why(e))) throw e;
    const r = await (await fetch('https://cloudflare-dns.com/dns-query?type=A&name=' + url.hostname, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(8000) })).json(), a = (r.Answer || []).find(x => x.type === 1); if (!a) throw e;
    await api.setWebhook({ ...p, ip_address: a.data });
  }
  return page('Бота з\'єднано з Telegram. Напишіть йому /start.');
}
async function handle(up) {
  try {
    await table(); const ctx = { update: up }; if (up.callback_query) await onButton(up.callback_query, ctx); else if (up.message) await onMessage(up.message, ctx);
    if (up.update_id % 50 === 0) await q('DELETE FROM m WHERE x<=?', Date.now()).run();   // прибрати прострочене
  } catch (e) { console.error('запит', why(e)); }
}
export default {
  async fetch(req, env, ctx) {
    E = env; const url = new URL(req.url);
    if (!env.DB) return page('Не під\'єднано базу: потрібна прив\'язка D1 з назвою DB.', 500); if (!env.BOT_TOKEN) return page('Не вписано токен: потрібен секрет BOT_TOKEN.', 500);
    if (req.method === 'POST' && url.pathname === '/tg') {
      if (req.headers.get('x-telegram-bot-api-secret-token') !== await hookKey()) return page('Ні.', 403);
      let up; try { up = await req.json(); } catch { return page('Ні.', 400); } const p = handle(up); ctx.waitUntil(p); await p; return page('ok');
    }
    if (req.method !== 'GET' || url.pathname !== '/') return page('Ні.', 404);
    try { await table(); return await hook(url); } catch (e) { return page('Не вийшло з\'єднати: ' + (e.code === 401 || e.code === 404 ? 'Telegram не прийняв токен, перевірте його.' : why(e)), 500); }
  }
};
