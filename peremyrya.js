'use strict';
// Перемир'я: скільки лишилось і скільки разів РФ його порушила (налаштування — peremyrya.json).
// Лише рахує й показує: цілей, тривог, сповіщень і руху на карті не змінює.
//
// Що вважаємо порушенням. Основний канал тримає на кожну загрозу один допис: оновлюючи, пише новий з усіма старими рядками, а попередній видаляє.
// Тому один допис, що стоїть у каналі, = одна загроза. Порушення — така загроза, якщо:
//  · це зброя: FPV, шахед, «Молнія», «Ланцет», ракета, КАБ або артобстріл;
//  · перший рядок допису (коли ціль помітили) — не раніше початку перемир'я і раніше за його кінець. Ціль, що вилетіла до початку, не рахуємо.
// Не рахуємо сумнівного: розвідників і БпЛА невідомого типу (їх видно окремо), «потенційну загрозу», «артдуель», «працюють наші», підсумки дня,
// а також загрози, які канал сам прибрав без продовження. Група шахедів в одному дописі — одне порушення. Тож число — «не менше ніж».
// Рахуємо один канал: решта пише про ті самі цілі, і одна ціль рахувалась би кілька разів.
const { read } = require('./perevirka'), { advicePost, digestPost } = require('./porady');
const MIN = 60000, HOUR = 3600e3;
const GRACE = 90000;   // стільки часу старий і новий допис однієї цілі можуть стояти разом (або жодного з них немає)
const STALE = 2 * HOUR;   // далі продовження вже не шукаємо
const OPEN = 30 * MIN;   // незавершений допис довше сам не стоїть: якщо є його продовження, це та сама ціль
const SKIP = /потенційн|можлив[аоі]|працюють наші|артдуель|небо чисте|навчальн|оперативна інформація/i;
const KINDS = [['kab', /(^|[^а-яіїєґ])(каб|фаб|умпк)([^а-яіїєґ]|и|ів|$)|авіабомб/i], ['missile', /ракет|баліст|іскандер|кинджал|калібр|бандерол/i], ['molniya', /молні|молни/i], ['lancet', /ланцет/i],
  ['doubt', /розвід|орлан|zala|supercam|суперкам/i], ['fpv', /fpv|фпв/i], ['drone', /шахед|мопед|геран|гербер/i], ['arty', /артобстр|обстріл/i], ['doubt', /бпла|дрон|безпілотн/i]];
const kindOf = text => { const h = String(text || '').split('\n')[0]; if (SKIP.test(h) || !/загроз|обстр|тривог|увага/i.test(h)) return null; const k = KINDS.find(([, re]) => re.test(h)); return k ? k[0] : null; };
const minOf = k => +k.slice(0, 2) * 60 + +k.slice(3, 5);
// b — продовження a: усі рядки старого на місці; один рядок канал інколи виправляє (у короткому дописі — лише хвилину, ±2 хв)
const goesOn = (a, b) => { const miss = [...a].filter(x => !b.has(x)); if (!miss.length) return true; if (miss.length > 1 || a.size < 2) return false;
  return a.size > 2 || [...b].some(y => y.slice(6) === miss[0].slice(6) && Math.abs(minOf(y) - minOf(miss[0])) <= 2); };

// posts: [[id, { t, text, gone }]] одного каналу; gone — коли сервер помітив, що допис видалено. rowTime('23:41', t) → мс
function count(posts, { from, to, now, rowTime }) {
  const L = [];
  for (const [id, p] of posts) {
    if (!p || p.t < from - 30 * MIN || p.t > now + 5 * MIN) continue;   // давніші дописи — не про перемир'я
    const kind = kindOf(p.text); if (!kind) continue;
    const r = read(p.text); if (!r.rows.length && (kind !== 'arty' || advicePost(p.text) || digestPost(p.text))) continue;   // «Артобстріл / Вихід артилерії» буває без часу; порада «Через постійні обстріли…» — не порушення
    const ts = r.rows.map(x => rowTime(x.hm, p.t)).filter(x => isFinite(x)), end = r.rows.find(x => x.kind === 'end'), pl = r.rows.filter(x => x.kind === 'place');
    L.push({ id: +id, t: p.t, gone: p.gone || 0, kind, core: r.core, ended: r.ended, t0: ts.length ? Math.min(...ts) : p.t, place: pl.length ? pl[0].x : '', first: pl.length ? pl[pl.length - 1].x : '', end: end ? end.x : '' });
  }
  L.sort((a, b) => a.id - b.id);
  const keep = L.filter((a, i) => {
    const nx = []; for (let j = i + 1; j < L.length && L[j].t - a.t < STALE; j++) if (L[j].kind === a.kind && goesOn(a.core, L[j].core)) nx.push(L[j]);   // можливі продовження цієї ж цілі
    if (a.gone) return !nx.length && now - a.gone < GRACE;   // допис прибрано: рахується його продовження; якщо його немає довше за GRACE — канал загрозу скасував
    if (nx.some(b => now - b.t < GRACE)) return false;   // оновлення щойно вийшло, а старий допис ще не прибрано
    return a.ended || !nx.length || now - a.t < OPEN;   // видалення могли не помітити, поки сервер не працював
  }).filter(a => a.t0 >= from && a.t0 < to);
  const list = keep.filter(a => a.kind !== 'doubt').sort((a, b) => a.t0 - b.t0), by = {};
  for (const a of list) by[a.kind] = (by[a.kind] || 0) + 1;
  return { n: list.length, by, doubt: keep.length - list.length, list: list.map(a => ({ id: a.id, t: a.t0, kind: a.kind, place: a.place || a.first, end: a.end, live: !a.ended })) };
}

// deps: conf — peremyrya.json; posts() — [[id, допис]] каналу або null, поки журнал не завантажено; fresh() — чи читається канал; rowTime
function create({ conf, posts, fresh, rowTime }) {
  const c = conf || {}, from = Date.parse(c.from), to = Date.parse(c.to), until = to + (+c.pislia || 0) * HOUR, ch = String(c.channel || '');
  const live = now => c.on === true && !!ch && now >= from && now < until;   // без дат порівняння хибне — нічого не показуємо
  let memo = null, at = 0;
  function calc(now) {
    if (memo && now - at < 5000 && now >= at) return memo;
    at = now; const P = posts();
    return memo = P ? count(P, { from, to, now, rowTime }) : null;
  }
  return { live, channel: ch,
    view(now = Date.now()) { if (!live(now)) return null; const r = calc(now); return { from, to, until, n: r ? r.n : null, ok: !!fresh() }; },   // те, що бачить кожна карта раз на 15 с
    full(now = Date.now()) { if (!live(now)) return { off: true }; const r = calc(now); return { from, to, until, channel: ch, now, ok: !!fresh(), ...(r || { n: null, by: {}, doubt: 0, list: [] }) }; } };
}
module.exports = { create, count, kindOf, goesOn };
