'use strict';
// Один шахед у каналі — один на карті, і маршрут лише росте: нове місце стає в кінець, показані не зникають і не міняються місцями.
// 2.01 це ламалось тричі: №87 (міста зникали з кола), №115 (один шахед став двома, №115 і №116) і №115 ще раз (значок летів на старе місце).
// Тут крізь сервер ідуть справжні дописи про шахедів 27.12–2.01 у справжні хвилини, і після кожного перевіряються ті самі правила.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const { load } = require('./harness'), { link } = require('../nytky');
const fx = f => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8')), GZ = fx('gz-margantsi.json');
const W = fx('shahedy.json').map(([post, t, del, s]) => ({ post, ch: post.split('/')[0], id: +post.split('/')[1], t, del, text: s.split('|').map(x => x.replace(/^·/, '◻️ ')).join('\n') }));
const hm = t => new Date(t + 72e5).toISOString().slice(5, 19).replace('T', ' ');
function replay(list, step) {
  const clock = { t: 0 }; class FD extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.t); } static now() { return clock.t; } }
  const T = load(undefined, { Date: FD, exports: ['compile', 'ingest', 'refreshEvents', 'posts', 'HIST', 'histTouch', 'parsePost', 'isList'] }); T.compile({ admins: [], ...GZ }); const cur = T.compile.constructor('return evCache');
  const E = []; for (const p of list) { E.push({ at: p.t + 3000, p }); if (p.del) E.push({ at: Math.max(p.del, p.t + 4000), p, del: 1 }); E.push({ at: p.t + 20000, look: 1 }, { at: p.t + 110000, look: 1 }); }
  E.sort((a, b) => a.at - b.at);
  for (const e of E) { clock.t = e.at; if (e.p) { const k = e.p.post; if (e.del) { T.posts.delete(k); if (T.HIST[k]) { T.HIST[k].del = e.at; T.histTouch(); } } else T.ingest(e.p.ch, e.p.id, e.p.t, e.p.text, 'web'); }
    T.refreshEvents(); const j = JSON.parse(cur()); step((Array.isArray(j) ? j : j.e || []).filter(x => x.type === 'drone' && !x.nopos), e.at, T, e); }
}
const names = e => e.pts.filter(p => !p.aim && p.acc !== 'громада' && p.acc !== 'водосховище').map(p => p.label.split(',')[0]);

test('забутий допис: новіший повторив усі його рядки — це та сама ціль, хоч старий і стоїть', () => {
  const post = (id, t, r, type) => ({ id, t: t * 60000, type, core: new Set(r), n: r.length, ended: false, del: 0, stands: true }), now = 1000 * 60000;
  const r = ['16:25 с. добра надія', '16:25 с. новокиївка', '16:24 с. вільне', '16:24 с. глухе', '16:23 с. новий мир'], more = ['16:25 с. грушівка (іллінка)', ...r];
  assert.strictEqual(link([post(1, 985, r, 'drone'), post(2, 986, more, 'drone')], now).get(2), 1);
  assert.strictEqual(link([post(1, 985, r.slice(2), 'drone'), post(2, 986, r, 'drone')], now).get(2), 1, 'три рядки шахеда');
  assert.strictEqual(link([post(1, 985, r.slice(3), 'drone'), post(2, 986, r, 'drone')], now).size, 0, 'двох рядків замало: двоє могли летіти разом');
  assert.strictEqual(link([post(1, 985, r.slice(2), 'fpv'), post(2, 986, r, 'fpv')], now).size, 0, 'FPV летять хвилею з однаковим початком');
  assert.strictEqual(link([post(1, 985, ['16:26 с. глухе', ...r.slice(4), '16:22 с. садове'], 'drone'), post(2, 986, more, 'drone')], now).size, 0, 'рядки різні — дві цілі');
});

test('шахед №115 (2.01, 16:23–16:35): один від початку до відбою, номер не змінюється', () => {
  const nums = new Set(), keys = new Set(); let most = 0, last = null, n = 0;
  replay(W.filter(p => p.t >= Date.UTC(2027, 0, 2, 14, 23) && p.t < Date.UTC(2027, 0, 2, 14, 36)), (ev, at) => {
    const act = ev.filter(e => e.status !== 'ended'); most = Math.max(most, act.length); n++; for (const e of ev) { if (e.num != null) nums.add(e.num); if (e.num != null) keys.add(e.k); } last = { ev, at }; });
  assert.ok(n > 60); assert.strictEqual(most, 1, 'більше одного шахеда на карті'); assert.strictEqual(nums.size, 1, 'номери: ' + [...nums]); assert.strictEqual(keys.size, 1);
  assert.strictEqual(last.ev.length, 1); assert.strictEqual(last.ev[0].status, 'ended');
  assert.strictEqual(names(last.ev[0]).join(' > '), 'Новий Мир > Глухе > Вільне > Новокиївка > Добра Надія > Іллінка > Червоногригорівка > Марганець > Миколаївка > Новий Мир > Виводове');
});

test('справжні шахеди 27.12–2.01, допис за дописом: маршрут лише росте, значок там, де каже канал, одна нитка — одна ціль', () => {
  const MAIN = W.filter(p => p.ch === 'ShoKudaNik'), was = new Map(), seen = new Set(); let checks = 0;
  replay(MAIN, (ev, at, T, e) => {
    const act = ev.filter(x => x.status !== 'ended'); assert.strictEqual(new Set(act.map(x => x.k)).size, act.length, hm(at) + ': одна ціль двічі');
    for (const x of act) { const id = +x.id.split('#')[0].split('/')[1], n = names(x), o = was.get(x.k); seen.add(x.k);
      if (o && id >= o.id) { assert.strictEqual(x.num, o.num, hm(at) + ': номер змінився'); let i = -1;   // старіший допис буває на карті мить, доки новий не прочитано
        for (const q of o.n) { const j = n.indexOf(q, i + 1); assert.ok(j >= 0, hm(at) + ' №' + x.num + ': «' + q + '» зникло чи переставлено: ' + o.n.join(' > ') + ' => ' + n.join(' > ')); i = j; } }
      if (!o || id >= o.id) was.set(x.k, { id, n, num: x.num });
      const p = T.posts.get(x.id.split('#')[0]), tr = p && p.tracks.find(q => q.type === 'drone' && q.pts.length); if (!tr || tr.toward && tr.toward.t >= tr.t) continue;
      const now = tr.pts[tr.pts.length - 1].label; checks++; assert.strictEqual(x.pts[x.pts.length - 1].label, now, hm(at) + ' №' + x.num + ': канал пише «' + now + '», а значок на «' + x.pts[x.pts.length - 1].label + '»'); }
  });
  assert.ok(seen.size >= 12 && checks > 300, [seen.size, checks].join());
});

test('розворот із відомим порядком — маршрут із лінією, а не перелік місць (30.12, 09:03–09:21)', () => {
  let list = 0, n = 0; replay(W.filter(p => p.ch === 'ShoKudaNik' && p.t >= Date.UTC(2026, 11, 30, 7) && p.t < Date.UTC(2026, 11, 30, 8)), ev => { for (const e of ev) if (e.status !== 'ended' && e.pts.length > 4) { n++; if (e.scatter) list++; } });
  assert.ok(n > 20); assert.strictEqual(list, 0);
});
