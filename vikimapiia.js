'use strict';
// Вікімапія (окремий шар): назви й межі місць, які люди позначили на Wikimapia.org. Дані — CC BY-SA, показ на інших сайтах
// дозволяють умови API (безкоштовно, некомерційно, із посиланням на Вікімапію й на сам об'єкт).
// Питає лише сервер: ключ (Render → WIKIMAPIA_KEY) не потрапляє в браузер, а Вікімапія не бачить ні адрес людей, ні того, що вони дивляться.
// Відповідь розрізано на квадрати трьох рівнів; кожен квадрат питаємо раз і пам'ятаємо, тож ліміт ключа й наш трафік майже не витрачаються.
const LEV = [11, 13, 15], PER = 100;   // рівні квадратів і скільки найбільших об'єктів беремо з кожного (більше API не дає)
const FRESH = 14 * 864e5, FEW = 90, WIN = 5 * 60000, KEEP = 6e6;   // пам'ять 2 тижні; не більше 90 запитів за 5 хв; кеш до ~6 МБ
// Карта свідомо не показує наших військових — тож і підписи Вікімапії про них не показуємо. Меморіали, цвинтарі й музеї лишаються.
const MIL = /військов|воинск|військомат|військкомат|военкомат|военн|(^|[^а-яіїєґ])(в\/ч|вч|тцк|ппо|пво|рлс|нгу|нацгвард[а-яіїєґ]*|сбу|зсу|всу)([^а-яіїєґ]|$)|казарм|гарнізон|гарнизон|аеродром|аэродром|авіабаз|авиабаз|полігон|полигон|блокпост|бліндаж|блиндаж|арсенал|боєприпас|боеприпас|ракетн|зенітн|зенитн|радіолокац|радиолокац|military|air ?base|barracks/i;
const PEACE = /меморіал|мемориал|кладовищ|цвинтар|кладбищ|пам['’ʼ`]?ятник|памятник|музей|могил|тпв|тбо|сміт|мусор|відход|отход/i;
const military = n => MIL.test(n) && !PEACE.test(n);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', ndash: '–', mdash: '—' };
const tidy = s => String(s ?? '').replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (a, d, h, w) => { const c = d ? +d : h ? parseInt(h, 16) : 0; return c ? (c < 0x110000 ? String.fromCodePoint(c) : '') : ENT[String(w).toLowerCase()] ?? a; })
  .replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
const lonOf = (x, z) => x / 2 ** z * 360 - 180, latOf = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI;
const xOf = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z), yOf = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
// менше точок у контурі: на цьому наближенні різниці не видно, а трафіку в рази менше (Дуглас — Пекер, без рекурсії)
function thin(p, eps) {
  if (p.length < 5) return p; const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st = [[0, p.length - 1]];
  while (st.length) { const [a, b] = st.pop(), [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, L = Math.hypot(dx, dy); let m = 0, i = 0;
    for (let k = a + 1; k < b; k++) { const ex = p[k][0] - ax, ey = p[k][1] - ay, d = L ? Math.abs(ex * dy - ey * dx) / L : Math.hypot(ex, ey); if (d > m) { m = d; i = k; } }
    if (m > eps) { keep[i] = 1; st.push([a, i], [i, b]); } }
  return p.filter((_, i) => keep[i]);
}
// об'єкт API → [номер, назва, довгота, широта, контур]; координати — цілі ×1e5, у контурі кожна наступна точка — різниця з попередньою
function pack(o, z) {
  const id = +o.id, n = tidy(o.name ?? o.title), l = o.location || {}, w = 360 / 2 ** z;
  if (!(id > 0) || !n || military(n) || !isFinite(+l.lon) || !isFinite(+l.lat)) return null;
  if (Math.abs(l.east - l.west) > w * 3 || Math.abs(l.north - l.south) > w * 3) return null;   // район чи водосховище, більше за весь екран, лише заважало б
  let p = (Array.isArray(o.polygon) ? o.polygon : []).map(q => [Math.round(q.x * 1e5), Math.round(q.y * 1e5)]).filter(q => isFinite(q[0]) && isFinite(q[1]));
  if (p.length > 2) { p.push(p[0]); p = thin(p, w * 1e5 / 700).slice(0, 400); if (p.length > 3) p.pop(); }
  const c = []; if (p.length > 2) p.forEach((q, i) => i ? c.push(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : c.push(q[0], q[1]));
  return [id, n, Math.round(l.lon * 1e5), Math.round(l.lat * 1e5), c];
}
function create({ key = '', fetch: get = (...a) => fetch(...a), now = Date.now, log = () => { }, box, ua = '' }) {
  const mem = new Map(), wait = new Map(), hits = []; let size = 0, err = '', stop = 0, n = 0, okAt = 0;
  const inBox = (z, x, y) => x >= xOf(box.W, z) && x <= xOf(box.E, z) && y >= yOf(box.N, z) && y <= yOf(box.S, z);
  const put = (k, s) => { const o = mem.get(k); if (o) { size -= o.s.length; mem.delete(k); } mem.set(k, { s, t: now() }); size += s.length;
    while (size > KEEP && mem.size > 1) { const [k0, o0] = mem.entries().next().value; mem.delete(k0); size -= o0.s.length; } };
  async function ask(k, z, x, y) {
    hits.push(now()); n++;
    const bb = [lonOf(x, z), latOf(y + 1, z), lonOf(x + 1, z), latOf(y, z)].map(v => v.toFixed(6)).join(',');
    // function=box: новіша place.getbyarea на 26.12.2026 відповідає порожнім списком навіть на приклад із документації
    const u = 'https://api.wikimapia.org/?key=' + encodeURIComponent(key) + '&function=box&coordsby=bbox&bbox=' + encodeURIComponent(bb) + '&format=json&language=uk&count=' + PER;
    try {
      const r = await get(u, { headers: { 'user-agent': ua }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(), d = j && j.debug;
      if (d) { const m = String(d.message || d.code || ''); err = /limit/i.test(m) ? 'limit' : /key/i.test(m) ? 'badkey' : 'err'; stop = now() + (err === 'badkey' ? 30 : err === 'limit' ? 2 : 1) * 60000; log('вікімапія:', err, m.slice(0, 80)); return null; }
      if (!j || !Array.isArray(j.folder)) throw new Error('незрозуміла відповідь');
      const s = JSON.stringify({ o: j.folder.map(o => { try { return pack(o, z); } catch { return null; } }).filter(Boolean) }); err = ''; stop = 0; okAt = now(); put(k, s); return s;
    } catch (e) { err = 'err'; stop = now() + 20000; log('вікімапія:', String(e.message).replace(key || '\u0000', '…').slice(0, 120)); return null; }
  }
  // → { code, body, s }: 200 — список; 204 — поза районом; 503 — зараз ні (body.why), спитати ще раз за s секунд
  async function tile(z, x, y) {
    if (!LEV.includes(z) || !inBox(z, x, y)) return { code: 204 };
    const k = z + '/' + x + '/' + y, o = mem.get(k), no = (why, s) => o ? { code: 200, body: o.s } : { code: 503, s, body: JSON.stringify({ why, s }) };   // краще старе, ніж нічого
    if (o && now() - o.t < FRESH) { mem.delete(k); mem.set(k, o); return { code: 200, body: o.s }; }
    if (!key) return no('nokey', 600);
    if (stop > now()) return no(err || 'err', Math.ceil((stop - now()) / 1000));
    while (hits.length && now() - hits[0] > WIN) hits.shift();
    if (!wait.has(k)) { if (hits.length >= FEW) return no('limit', Math.max(3, Math.ceil((WIN - now() + hits[0]) / 1000))); wait.set(k, ask(k, z, x, y).finally(() => wait.delete(k))); }
    const s = await wait.get(k); return s ? { code: 200, body: s } : no(err || 'err', Math.max(5, Math.ceil((stop - now()) / 1000)));
  }
  const WHY = { badkey: 'ключ не прийнято', limit: 'вичерпано ліміт ключа, чекаємо', err: 'не відповідає' };
  const stat = () => !key ? 'ключ не додано (WIKIMAPIA_KEY)' : (err ? WHY[err] : n ? 'працює' : 'ще не запитували') + ', квадратів у пам’яті ' + mem.size + ', запитів ' + n;
  return { tile, stat, on: !!key, bad: () => !!err };
}
module.exports = { create, pack, tidy, military, thin, LEV, xOf, yOf, lonOf, latOf };
