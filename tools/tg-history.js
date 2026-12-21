'use strict';
// Історія публічного каналу Telegram з веб-сторінки t.me/s/<канал> (без входу в Telegram) — для навчання нейромережі курсу.
// Запуск: node tools/tg-history.js <канал> <файл.jsonl> [днів=60] [пауза_мс=3000]
// Читає сторінки назад (?before=ID) по 20 дописів, помірним темпом; дописує у файл рядки {ch, id, t, text}.
// Якщо файл уже є — продовжує з найстарішого збереженого допису (можна зупиняти й запускати знову).
const fs = require('fs');
const [ch, out, days = 60, pause = 3000] = process.argv.slice(2);
if (!ch || !out) { console.log('node tools/tg-history.js <канал> <файл.jsonl> [днів] [пауза_мс]'); process.exit(1); }
const clean = h => h.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&#(\d+);/g, (_, n) => { n = +n; return n > 0 && n <= 0x10FFFF && !(n >= 0xD800 && n <= 0xDFFF) ? String.fromCodePoint(n) : ''; })
  .replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let before = null, have = new Set();
  if (fs.existsSync(out)) for (const l of fs.readFileSync(out, 'utf8').split('\n')) { if (!l) continue; const o = JSON.parse(l); have.add(o.id); if (before == null || o.id < before) before = o.id; }
  const stop = Date.now() - days * 864e5; let pages = 0, added = 0, bad = 0;
  for (;;) {
    const url = 'https://t.me/s/' + ch + (before ? '?before=' + before : '');
    let html = '';
    try { const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64)', 'accept-language': 'uk,ru;q=0.8' }, signal: AbortSignal.timeout(30000) });
      if (r.status === 429) { const w = (+r.headers.get('retry-after') || 60) * 1000; console.log('429, чекаю', w / 1000, 'с'); await sleep(w); continue; }
      if (!r.ok) throw new Error('HTTP ' + r.status); html = await r.text(); bad = 0; }
    catch (e) { if (++bad > 5) { console.log('зупинка:', e.message); break; } console.log('помилка', e.message, '— ще раз'); await sleep(pause * 4); continue; }
    const parts = html.split('data-post="').slice(1); let minId = Infinity, oldest = Infinity, lines = '';
    for (const part of parts) {
      const id = +part.slice(0, part.indexOf('"')).split('/')[1]; if (!id) continue; minId = Math.min(minId, id);
      const t = Date.parse((part.match(/<time[^>]*datetime="([^"]+)"/) || [])[1]); if (t) oldest = Math.min(oldest, t);
      const m = part.match(/js-message_text[^>]*>([\s\S]*?)<\/div>/); if (!t || !m || have.has(id)) continue;
      have.add(id); added++; lines += JSON.stringify({ ch, id, t, text: clean(m[1]) }) + '\n';
    }
    if (lines) fs.appendFileSync(out, lines);
    pages++;
    if (!isFinite(minId) || minId === before) { console.log('кінець історії'); break; }
    before = minId;
    if (pages % 20 === 0) console.log(new Date().toISOString().slice(11, 19), 'сторінок', pages, 'дописів', added, 'до', new Date(oldest).toISOString().slice(0, 16));
    if (oldest < stop) { console.log('досягнуто', days, 'днів'); break; }
    await sleep(+pause + Math.floor(Math.random() * 1000));
  }
  console.log('готово: сторінок', pages, 'нових дописів', added);
})();
