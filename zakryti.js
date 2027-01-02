'use strict';
// ===================== Закритий чат =====================
// Telegram-акаунт карти може бути учасником закритого чату, де попереджають про дрони. Адміни чату дозволили читати його, але сам чат лишається
// закритим. Тому назовні (на карту, у відкриті адреси, сповіщення, журнали) йде лише рядок, який карта складає сама: тип, час і місце з таблиці
// власника. Назви чату, посилання, номера, текстів, авторів і картинок там немає ніколи, а джерело підписане нейтрально (SRC).
//
//  · чат власник вибирає сам в адмін-панелі зі списку тих, де його акаунт уже є. Карта нікуди не вступає, нічого не пише й посилань не відкриває;
//  · вибір і підписи до наліпок лежать у правках власника (pravky.js, розділ zakr), а не в репозиторії;
//  · тексти живуть лише в пам'яті сервера й не довше двох діб. Зберігаються самі підрахунки: назва місця, скільки разів, коли;
//  · тихий режим (show вимкнено): на карті немає нічого, а власник бачить у панелі й у своїх «Збережених», що карта розпізнала і яких місць бракує.
//
// Як пишуть у таких чатах: загроза починається наліпкою без тексту («FPV» і назва села намальовані на ній), далі йдуть дуже
// короткі дописи без часу («кружляє над хатами», «біля школи», «відбій»). Тож розбір має пам'ять: наліпка відкриває ціль, наступні дописи її уточнюють.
const crypto = require('crypto'), { spell, plainly } = require('./mistsia');
const CH = 'mis', SRC = 'місцеве джерело';   // код джерела коротший за будь-яку назву каналу Telegram, тож посилання з нього скласти не можна
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, KEEP = 2 * DAY, FRESH = 3 * HOUR;
const err = m => Object.assign(new Error(m), { user: true });

// ---------- Слова (після norm() із server.js: «і/ї» → «и», «є» → «е», без «ь» й апострофів) ----------
// вибухи, влучання й обстріли на карту не йдуть ніколи: і саме повідомлення, і відповіді на нього
const HIT = /(?:^| )(?:вдар|удар(?!н)|влуч|влетил|прилит|прилет|попал|попад|вибух|взрыв|взрив|\S{0,3}детон|артобстр|артилер|арта|обстр|пошкодж|повреж|поранен|ранен|загин|загибл|погиб|пожеж|пожар|горит)/;
// Удар теж кінець загрози (власник карти, 30.12: «Атакував (щось)», «Вибух»): того дрона вже немає. Сам допис на карту не йде, вона пише лише «Сигнал зник».
// Множина («вибухи»), майбутнє («атакує») й наслідки («пожежа») нічого не завершують: краще, щоб загроза погасла пізніше, ніж щоб зникла завчасно
const BOOM = /(?:^| )(?:(?:з|про)?атакував\S{0,2}|атакувал[аио]|атаковал[аио]?|атакован[оаи]|вибух(?:у|ом|нув|нула|нуло)?|взрыв(?:а|ом)?|взорвал\S*|пидирвав\S*|пидорвал\S*|розирвав\S*|\S{0,3}детон\S*|прил[ие]т|прилетил[оа]|влучи[вл]\S{0,2}|влучанн?я|попав|попал[аои]?|попадан\S*|влети[вл]\S{0,2}|[ву]дари[вл]\S{0,2}|удар)(?= |$)/;
const NOBOOM = /(?:^| )(?:не|без|нема\S*|можлив\S*|може|якщо|буде|будуть|чи|де|хто|що за|чий|далек\S*|вчора|учора|вноч\S*|зранку|вранци|ранише|продовж\S*|дал[ии]|дальше|(?:ще|еще|доси|знову?|опять) \S+)(?= |$)/;   // «без вибуху», «вибух далеко», «вибух, ще один кружляє»: небезпека лишається
const AGAIN = /(?:^| )(?:ще|еще|доси|знову?|опять) (?:лит|лет|круж|вис)/;   // «ще кружляє» після удару — це вже інший дрон
const OFF = /(?:^| )(?:видбий|отбой|чисто)(?= |$)/, GONE = /(?:^| )(?:збит|сбит|збил|сбил|впав|упав|впал|упал|знищ|уничтож|знешкодж|зник(?!а)|пропал|пропав)/, PASS = /(?:пройш|прошл|пролет|пролит)\S*(?: \S+)? транзит/;
const MORE = /(?:^| )(?:ще|еще) (?:один|одна|одне|1)(?= |$)/, TWO = /(?:^| )(?:два|двое|две|дви|обидва|оба|пара)(?= |$)|реактивн\S* (?:та|и|й) звичайн|звичайн\S* (?:та|и|й) реактивн/, OURS = /(?:^| )(?:в нашому напрям|у нашому напрям|в наш\S* сторон|над нами|до нас(?= |$)|на нас(?= |$)|над селищем|над селом)/;
// «На Таке-то Село Дніпропетровщина»: між «на» й областю стоїть назва, якої в таблиці немає. «На Нікополь з Херсонщини» — не туди, а звідти
const FARW = /(?:^| )(?:на|в бик|у бик|в сторону|у сторону|курс\S*|напрям\S*)(?: (?!(?:з|из|зи|вид|од|от)(?: |$))\S+){1,3}$/;
const DIR = /(?:^| )(?:на|в бик|у бик|в сторону|у сторону|курс\S*|курс\S* на|напрям\S*|напрям\S* на|прямуе на|прямуе до|идут на|иде на|летит на|летить на)$/;
// «на вокзалі», «на Садибівці» — це вже там, а «на вокзал», «на Садибівку» — летить туди. w — слово з допису, k — назва в таблиці (обидва після norm)
const THERE = (w, k) => /(?:ци|ий|ии|ах|ях)$|ому /.test(w) || /[аяе]$/.test(k) && /и$/.test(w) || /(?:ова|ева|енка|ого)$/.test(k) && w.endsWith(k) || /[бвгджзклмнпрстфхцчшщ]$/.test(k) && /[уи]$/.test(w);
const OBL = [[/днипропетровщин|днепропетровщин|днипропетровськ\S* област/, 'Дніпропетровщини'], [/херсонщин/, 'Херсонщини'], [/миколаивщин/, 'Миколаївщини'], [/кировоградщин/, 'Кіровоградщини'], [/запоризк\S* област|запорижжя/, 'м. Запоріжжя'], [/крив\S* р[ио][гз]/, 'м. Кривий Ріг']];
// слова, які нічого не кажуть про місце: решта короткого допису під час загрози — ймовірна назва, якої карта не знає
const NOISE = /^(?:усим?|вси|всим|всем|все|укрит\S*|укрыт\S*|сховищ\S*|над|пид|биля|бил|через|до|на|в|у|з|из|зи|вид|од|по|за|та|и|й|а|але|не|ни|ще|еще|вже|уже|знов\S*|опять|снова|там|тут|десь|где|де|тепер|зараз|сейчас|будинк\S*|будивл\S*|домами|хатами|без|фикс\S*|прилад\S*|пишит\S*|якщо|если|бачите|чуете|чути|слышно|чуемо|видно|крил\S*|реактивн\S*|звичайн\S*|цифров\S*|оптик\S*|село|сели|села|селу|селом|селищ\S*|меж\S*|вийш\S*|виход\S*|вилет\S*|залет\S*|залит\S*|зайш\S*|заход\S*|иде|идут|йде|летит\S*|лети\S*|летять|летае|литае|кружля\S*|кружит\S*|висит\S*|низьк\S*|висок\S*|увага|внимание|обережн\S*|осторожн\S*|небезпе\S*|загроз\S*|угроз\S*|пройд\S*|пройш\S*|зайд\S*|перебув\S*|наш\S*|напрям\S*|напрямок|бик|сторон\S*|повз|мимо|русл\S*|один|одна|два|три|обидв\S*|транзит\S*|чекаем\S*|ждем|тихо|дрон\S*|дякую|дякуемо|добр\S*|ранок|ранку|ноч\S*|нич|доба|для|нас|нам|нами|вас|вам|це|вин|вона|вони|його|ее|их|також|тоже|можлив\S*|мабуть|швидко|будьте|уважн\S*|ховай\S*|ховаемось|сховай\S*|был|було|е|есть|нема|немае|нет|плюс|так|да|ок|мисц\S*|вулиц\S*|улиц\S*|район\S*|люди|люде)$/;
const HEAD = { fpv: 'FPV', drone: 'шахед', uav: 'БпЛА', mavic: 'Мавік (скиди)', molniya: 'Молнія', lancet: 'Ланцет', orlan: 'Орлан', zala: 'ZALA', supercam: 'Суперкам', recon: 'розвідник', missile: 'ракета', kab: 'КАБ', arty: 'артилерія' };
const TYN = { fpv: 'FPV', drone: 'шахед', uav: 'дрон без назви типу', mavic: 'мавік чи скиди', molniya: 'Молнія', lancet: 'Ланцет', orlan: 'Орлан', zala: 'ZALA', supercam: 'Supercam', recon: 'розвідник', missile: 'ракета', kab: 'КАБ', arty: 'загроза артилерії' };
// hz — наліпка без підпису: що на ній, карта не знає, тож короткі дописи після неї не приписує іншій цілі
const SKIP = new Set(['hz']);
const MEAN = { ...TYN, end: 'відбій FPV', endm: 'відбій Молнії (крила)', endd: 'відбій по шахедах', enda: 'відбій артилерії', endx: 'відбій по всіх загрозах', no: 'не загроза' };   // що може означати наліпка
// «крило» — так у чаті звуть Молнію (власник карти, 29.12). «Крилата» — це ракета, її тип визначає typeOf
const WING = /(?:^| )крил(?!ат)/, GUN = /артилер|(?:^| )арт[аиу](?= |$)|артобстр|обстр/;
const WAIT = { arty: 60, drone: 30, missile: 15, kab: 15, recon: 45, orlan: 45, zala: 45, supercam: 45 };   // скільки хвилин короткий допис без типу ще належить до попередньої загрози
const SEEN = { mavic: 45, molniya: 40, lancet: 40, orlan: 60, zala: 60, supercam: 60, recon: 60, uav: 60 };   // стільки хвилин мовчання ціль ще видно на карті (MAX_ACTIVE у server.js): увесь цей час її має діставати відбій
const waitOf = ty => (WAIT[ty] || 20) * MIN, seenOf = ty => Math.max(waitOf(ty), (SEEN[ty] || 0) * MIN), big = ty => ty === 'drone' || ty === 'missile' || ty === 'kab';
const bare = s => String(s).replace(/^(?:с|сел|смт|м)\. /, '').replace(/\s*\([^)]*\)/g, '').trim();
// скорочення назви села великими літерами: «Велика Долина» — ВД, «Новопавлівка» — НП
const abbr = s => { const w = bare(s).split(/[\s-]+/); if (w.length > 1) return w.map(x => x[0]).join('').toUpperCase(); const m = /^(ново|старо|червоно|верхньо|нижньо|біло)(\p{L})/iu.exec(w[0]); return m ? (m[1][0] + m[2]).toUpperCase() : ''; };
const rootOf = n => n.replace(/(ив|ов|ев|ян|ин|ир)ц[иеи]$/, '$1к').replace(/(?:ого|ому|ою|ой|им|ом|ое|ею|ями|ах|ам|ов)$/, '').replace(/[аеиоуюя]{1,2}$/, '');
const top = (m, n = 1e9) => Object.entries(m).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n);

// ---------- Місця: лише рядки таблиці власника ----------
// D: rows — рядки таблиці (label, short, vill, acc, lat, lon); homes — села цього чату (за підписами до наліпок); norm, makeRe, km
// Назва села підходить, якщо воно за 45 км від сіл чату (однойменних у таблиці буває кілька, беремо найближче). Назва всередині села («Вокзал»,
// «Центр») — лише в селі, про яке зараз ідеться (за таблицею або до 6 км від нього): такі самі назви є в кожному місті.
function places(D) {
  const { norm, km } = D, sett = r => r.vill || r.acc === 'місто', cache = new Map();
  const home = D.homes.map(h => D.rows.find(r => sett(r) && norm(bare(r.short)) === norm(bare(h)))).filter(Boolean);
  const homes = home.slice().sort((a, b) => /^(?:м|смт|сел)\. /.test(b.short) - /^(?:м|смт|сел)\. /.test(a.short));   // «Центр» без назви села — у селищі, а не в сусідньому селі
  const far = r => home.length ? Math.min(...home.map(h => km(h, r))) : 0, S = new Map();
  for (const r of D.rows) if (sett(r) && far(r) <= 45) { const k = norm(bare(r.short)), o = S.get(k); if (!home.length && o) { o.two = 1; continue; } if (!o || far(r) < far(o.r)) S.set(k, { r, k, re: D.makeRe(bare(r.short), 4) }); }
  const V = [...S.values()].filter(x => x.re && !x.two), AB = new Map(home.map(r => [abbr(r.short), r]).filter(x => x[0].length > 1));
  // чиє це місце: у таблиці село названо в повній назві рядка; немає його там — вирішує відстань
  const own = r => { const x = (r.path || []).slice(0, -1).reverse().find(q => /^(?:с|сел|смт)\. /.test(q)); return x ? norm(bare(x)) : ''; }, of = (v, r) => { const o = own(r); return o ? o === norm(bare(v.short)) && km(v, r) < 20 : km(v, r) <= 6; };
  const inner = v => { if (!v) return []; let a = cache.get(v); if (!a) cache.set(v, a = D.rows.filter(r => !sett(r) && of(v, r)).flatMap(r => spell(bare(r.short)).map(w => ({ r, w: norm(w), re: D.makeRe(w, 3) }))).filter(x => x.re).sort((x, y) => y.w.split(' ').length - x.w.split(' ').length)); return a; };   // довші назви — першими: «школа 2», а не «школа»
  // усі місця допису за порядком; v — село, про яке зараз ідеться
  function find(text, v) {
    const n = norm(text), out = [], put = (r, i, len) => { if (!out.some(o => i < o.i + o.len && o.i < i + len)) out.push({ r, i, len }); };
    const run = L => { for (const { r, re } of L) { if (re.lit && !n.includes(re.lit)) continue; const m = re.exec(n); if (m && plainly(bare(r.short), text)) put(r, m.index + (m[0][0] === ' ' ? 1 : 0), m[0].trim().length); } };
    // спершу — місця цього села, названі буква в букву: «Хмельницького» в Нововоронцовці — вулиця, а не село Хмельницьке, а «в бік Мар'янського» — місце з точкою
    // власника, а не напрямок
    const nu = ' ' + n.replace(/(^| )у (?=бик |сторону |напрямку )/g, '$1в ') + ' '; for (const x of inner(v)) { const i = nu.indexOf(' ' + x.w + ' '); if (i >= 0 && plainly(bare(x.r.short), text)) put(x.r, i, x.w.length); }
    run(V); for (const m of String(text).matchAll(/(?<!\p{L})\p{Lu}{2,3}(?!\p{L})/gu)) { const r = AB.get(m[0]); if (r) put(r, n.indexOf(norm(m[0])), m[0].length); }
    for (const m of n.matchAll(/(\S{5,}?)(?:ск|цк)\S{1,3} громад/g)) { const x = V.filter(q => q.k.startsWith(m[1].slice(0, Math.max(5, m[1].length - 2)))); if (x.length) put(x.sort((a, b) => far(a.r) - far(b.r))[0].r, m.index, m[0].length); }
    for (const x of v ? [v] : homes) run(inner(x)); return out.sort((a, b) => a.i - b.i).map(o => { const pre = n.slice(0, o.i).trim(), z = n.slice(o.i) + ' ', w = z.slice(0, z.indexOf(' ', o.len)); return { r: o.r, dir: DIR.test(pre) && !/(?:^| )до$/.test(pre) && !(/(?:^| )на$/.test(pre) && THERE(w, norm(bare(o.r.short)))) }; });
  }
  const villOf = r => { if (!r) return null; if (sett(r)) return r; const o = own(r); if (o) return home.find(h => norm(bare(h.short)) === o) || null; let b = null; for (const h of home) if (!b || km(h, r) < km(b, r)) b = h; return b && km(b, r) <= 6 ? b : null; };
  return { find, home, villOf, one: name => { const x = V.find(q => q.k === norm(bare(name))); return x ? x.r : null; }, villages: () => V.map(x => x.r) };
}

// ---------- Розбір: дописи чату → загрози ----------
// L — дописи [{ id, t, text, key (відбиток наліпки), re (на що відповідь) }] за порядком; D: norm, typeOf, countOf; P — places(); mean(key) → { k: тип | end | endd | no, p: село }
// Щоразу розбираємо все вікно заново: так виправлений чи видалений допис одразу міняє результат.
function threats(L, D, P, mean) {
  const T = [], of = new Map(), dead = new Set(), booms = new Set(), miss = [], main = P.home.find(r => /^(?:м|смт|сел)\. /.test(r.short)) || P.home[0] || null;   // «до нас», «в нашому напрямку» — центр громади, а не село, про яке писали найчастіше
  const live = (t, f = () => true, w = waitOf) => T.filter(x => !x.end && t - x.last <= w(x.ty) && f(x)), lastOf = (t, f, w) => live(t, f, w).sort((a, b) => b.last - a.last || b.t - a.t || b.mid - a.mid)[0] || null;
  const open = (m, ty, how) => { const x = { mid: m.id, ids: [m.id], t: m.t, last: m.t, ty, n: 1, pts: [], v: null, how, typed: how === 'text' }; T.push(x); return x; };
  const at = (x, r, t) => { x.v = P.villOf(r) || x.v; const l = x.pts[x.pts.length - 1]; if (l && l.r === r) { if (t - l.t >= 4 * MIN) l.t = t; return; } x.pts.push({ r, t }); if (x.to && x.to.t < t) x.to = null; };
  const stop = (x, t, why) => { x.end = { t, why }; x.last = Math.max(x.last, t); };
  // кого завершує наліпка відбою. Відбій FPV з назвою села не чіпає Молнію, про яку була своя наліпка: для крила в наборі є окремий відбій
  const offs = (s, x) => s.k === 'endx' || (s.k === 'endd' ? big(x.ty) : s.k === 'enda' ? x.ty === 'arty' : s.k === 'endm' ? x.ty === 'molniya' || x.how === 'text' && (x.ty === 'fpv' || x.ty === 'uav') : !big(x.ty) && x.ty !== 'arty' && !(s.p && x.sk === 'molniya'));
  for (const m of L) {
    const s = m.key ? mean(m.key) : null;
    if (m.key) {
      if (s && s.k === 'no') continue; if (!s) { const x = open(m, 'hz', 'pic'); x.key = m.key; of.set(m.id, x); continue; }
      if (/^end/.test(s.k)) { for (const x of live(m.t, q => offs(s, q), seenOf)) if (!s.p || x.v && x.v.short === s.p) stop(x, m.t, 'off'); continue; }
      // та сама наліпка двічі поспіль — та сама загроза; наліпка одразу після слів про те саме село — теж
      const r = s.p ? P.one(s.p) : null, same = lastOf(m.t, x => s.k === 'arty' || x.ty === 'arty' ? x.ty === s.k && (x.pts[0] || {}).r === (r || undefined) : x.how === 'pic' ? x.ty === s.k && m.t - x.t < 90000 && (x.pts[0] || {}).r === (r || undefined) : m.t - x.t < 3 * MIN && (x.ty === 'uav' ? !big(s.k) : big(x.ty) === big(s.k)) && (!r || !x.v || x.v === P.villOf(r)));
      const x = same || open(m, s.k, 'pic'); if (!same) x.sk = s.k; if (same && same.how === 'text') same.ty = s.k; if (r) at(x, r, m.t); x.last = m.t; x.ids.push(m.id); of.set(m.id, x); continue;
    }
    const text = String(m.text || '').trim(), n = D.norm(text); if (!n) continue;
    if (text.length > 160 || /https?:|t\.me|@\w{4}/i.test(text) || /\?\s*$/.test(text)) { dead.add(m.id); continue; }   // правила чату, оголошення, запитання
    if (OFF.test(n) && GUN.test(n)) { const r = P.find(text, null).map(q => P.villOf(q.r)).filter(Boolean); for (const x of live(m.t, q => q.ty === 'arty' && (!r.length || r.includes(q.v)))) stop(x, m.t, 'off'); dead.add(m.id); continue; }   // «відбій артилерії» словами
    const again = MORE.test(n) || AGAIN.test(n), hurt = HIT.test(n) || BOOM.test(n);
    if (hurt || dead.has(m.re) && !(again && booms.has(m.re))) {
      dead.add(m.id); if (hurt && BOOM.test(n)) booms.add(m.id); if (!hurt || !BOOM.test(n) || NOBOOM.test(n) || GUN.test(n) || dead.has(m.re)) continue;
      // чий це удар: на який допис відповіли, інакше остання ціль, про яку писали. Назвали інше село — то не вона; шахеда удар без назви типу не знімає, поки є дрон поблизу
      const tb = D.typeOf(n), up = of.get(m.re), here = x => { const r = P.find(text, x.v).map(q => P.villOf(q.r)).filter(Boolean); return !r.length || !x.v || r.includes(x.v); };
      const kin = x => x.ty !== 'arty' && x.ty !== 'hz' && here(x) && (!tb || tb === 'uav' || x.ty === 'uav' || big(x.ty) === big(tb));
      const x = up ? !up.end && kin(up) ? up : null : lastOf(m.t, q => kin(q) && !big(q.ty), seenOf) || lastOf(m.t, kin, seenOf);
      if (x) { if (x.n > 1) { x.n--; x.last = m.t; } else stop(x, m.t, 'gone'); } continue;
    }
    const ty0 = D.typeOf(n), ty = WING.test(n) && (!ty0 || ty0 === 'fpv' || ty0 === 'uav') ? 'molniya' : ty0 || (/(?:^| )реактивн/.test(n) ? 'drone' : null), up = of.get(m.re), kin = x => x.ty !== 'arty' && (!ty || ty === 'uav' || x.ty === 'uav' || (x.ty === 'hz' && big(ty) ? m.t - x.t <= 3 * MIN : big(x.ty) === big(ty)));   // короткі дописи після наліпки «артилерія» — не про неї
    if (OFF.test(n) || GONE.test(n) || PASS.test(n)) {
      const why = PASS.test(n) ? 'pass' : GONE.test(n) && !OFF.test(n) ? 'gone' : 'off', all = TWO.test(n) || /(?:^| )(?:всих|всим|загроз|шахедам|дронам|усих)/.test(n), r = P.find(text, null).map(q => P.villOf(q.r)).filter(Boolean);
      let g = live(m.t, x => kin(x) && (!r.length || !x.v || r.includes(x.v)), seenOf); if (up && !up.end && kin(up)) g = all ? [...new Set([up, ...g])] : [up];
      // просто «відбій», коли чату загрожують і FPV, і шахед: про шахедів там дописують «по шахедам», тож це про FPV. А «відбій» одразу після відбою — повтор, іншу загрозу він не знімає
      else if (!all && !ty) { const q0 = T.filter(q => q.end && q.end.why === 'off' && m.t - q.end.t <= 3 * MIN).pop(); if (q0) g = g.filter(q => big(q.ty) === big(q0.ty)); if (g.some(q => !big(q.ty))) g = g.filter(q => !big(q.ty)); const x = lastOf(m.t, q => g.includes(q), seenOf); g = x ? g.filter(q => q.v === x.v && big(q.ty) === big(x.ty)) : []; }
      else if (!all && ty === 'molniya' && g.some(q => q.ty === ty)) g = g.filter(q => q.ty === ty); else if (!all && ty === 'fpv' && g.some(q => q.sk !== 'molniya')) g = g.filter(q => q.sk !== 'molniya');
      if (OFF.test(n) && !ty && (all || !g.length && !T.some(q => q.end && m.t - q.end.t <= 3 * MIN))) g = g.concat(live(m.t, q => q.ty === 'arty' && (!r.length || r.includes(q.v))));   // «відбій», коли діє лише артилерія, — про неї
      for (const x of g) stop(x, m.t, why); continue;
    }
    let x = up && !up.end && m.t - up.last <= waitOf(up.ty) && kin(up) ? up : ty && ty !== 'uav' && lastOf(m.t, q => q.ty === ty) || lastOf(m.t, kin);   // «крило», коли в чаті є і Молнія, і FPV, — про Молнію
    const more = MORE.test(n), hit = P.find(text, x ? x.v : again ? (T.filter(q => q.end && m.t - q.end.t <= 10 * MIN).pop() || {}).v : null).map(h => big(x ? x.ty : ty) && /^В бік /.test(h.r.short) && P.one(h.r.short.slice(6)) ? { r: P.one(h.r.short.slice(6)), dir: true } : h)   /* шахед «в бік Мар'янського» пролітає далі: для нього це напрямок, а не місце */, here = hit.filter(h => !h.dir), way = OBL.find(([re]) => { const q = re.exec(n); if (!q) return false; const z = n.slice(0, q.index).trim(); return DIR.test(z) || big(x ? x.ty : ty) && FARW.test(z); });
    if (more && x && (x.typed || m.t - x.t > 3 * MIN)) x = open(m, ty && ty !== 'uav' ? ty : x.ty, 'text');
    // «ще один», «ще кружляє», а попередню ціль щойно знято: це нова загроза такого самого типу, і мовчати про неї не можна
    if (!x && !ty && again) { const y = T.filter(q => q.end && q.end.why === 'gone' && q.ty !== 'arty' && q.ty !== 'hz' && m.t - q.end.t <= 10 * MIN).pop(); if (y && (hit.length || AGAIN.test(n) || n.split(' ').length <= 3)) { x = open(m, y.ty, 'text'); x.v = y.v; const l = y.pts[y.pts.length - 1]; if (l && !hit.length) at(x, y.v || l.r, m.t); } }
    if (!x && ty) { if (!hit.length && !OURS.test(n) && (text.length > 60 || /(?:^| )(?:не|без) (?:\S+ )?фикс/.test(n))) continue; x = open(m, ty, 'text'); }
    if (!x) { of.delete(m.id); continue; }
    if (ty && x.ty === 'hz') { x.ty = ty; if (ty === 'drone' && x.key && m.t - x.t <= 2 * MIN && x.ids.length === 1) x.lrn = x.key; } if (ty && ty !== 'uav' && ty !== x.ty && (x.ty === 'uav' || !x.typed && x.how === 'pic' && big(x.ty) === big(ty) && ty !== 'fpv')) x.ty = ty; if (ty) x.typed = true;
    x.n = Math.max(x.n, Math.min(9, ty ? D.countOf(n, text) : 1), ty && TWO.test(n) ? 2 : 1); of.set(m.id, x); x.ids.push(m.id); x.last = m.t;
    for (const h of here) at(x, h.r, m.t);
    if (!here.length && hit.length) { const h = hit[hit.length - 1]; if (x.pts.length && x.pts[x.pts.length - 1].r !== h.r) x.to = { r: h.r, t: m.t }; else at(x, h.r, m.t); }
    else if (!hit.length && OURS.test(n) && !x.pts.length && main) at(x, main, m.t);
    if (way) x.to = { o: way[1], t: m.t };
    if (!hit.length && !way) { const w = left(text, D); if (w) miss.push({ id: m.id, t: m.t, w, v: x.v ? bare(x.v.short) : '' }); }
  }
  // «Ще один», а де — не сказали: рахуємо його до попередньої такої самої цілі, місце якої відоме
  for (const x of T) if (!x.pts.length && big(x.ty)) { const y = T.filter(q => q !== x && q.pts.length && q.ty === x.ty && q.t <= x.t && x.t - q.last < 10 * MIN && (!q.end || q.end.t > x.t)).pop(); if (y) { y.n = Math.min(9, y.n + x.n); x.into = y; } }
  return { list: T, miss };
}
// те, що лишилось від короткого допису без звичайних слів: «Біля школи» → «школи». Більше трьох слів — це вже речення, а не назва
function left(text, D) {
  const w = [...String(text).matchAll(/[\p{L}][\p{L}'’ʼ-]*\.?/gu)].map(m => m[0]).filter(o => { const n = D.norm(o); return n && !NOISE.test(n) && !D.typeOf(n); });
  if (!w.length || w.length > 3 || w.every(o => D.norm(o).length < 3)) return ''; return w.join(' ').replace(/\.$/, '').slice(0, 40).replace(/^\p{L}/u, c => c.toUpperCase());
}
// рядки, які бачить карта: рівно те, що пише звичайний канал, і нічого з самого чату. Загрози без місця не показуємо: у чаті одного села слово
// «шахед» зрозуміле, а на карті всього району воно налякало б усіх
function compose(x, hm) {
  if (!x.pts.length || !HEAD[x.ty]) return ''; const L = x.pts.slice(-12).reverse().map((p, i) => `${i ? '◻️' : '🔺'} ${hm(p.t)} ${p.r.label}`);
  if (x.to && (x.to.o || x.to.r)) L.unshift(`🔺 ${hm(x.to.t)} ${x.to.o ? 'Транзит в напрямку ' + x.to.o : 'Напрямок ' + x.to.r.label}`);
  if (x.end) L.unshift(`🟢 ${hm(x.end.t)} ${{ pass: 'Вилетів за межі району', gone: 'Сигнал зник' }[x.end.why] || 'Відбій загрози'}`);
  if (x.ty === 'arty') return [`${x.end ? '🟢' : '🟠'} Потенційна загроза застосування артилерії`, ...L].join('\n');   // попередження, а не обстріл: карта малює зону навколо села
  return [`${x.end ? '🟢' : '🔴'} ${x.n > 1 ? `Загроза: ${x.n} ${x.ty === 'drone' ? 'шахеди' : HEAD[x.ty]}` : x.ty === 'fpv' ? 'Загроза FPV' : 'Загроза: ' + HEAD[x.ty]}`, ...L].join('\n');
}

// ---------- Підрахунок для власника: лише назви й числа ----------
// R — записи [допис, коли, вид, назва, село]: p — відоме місце, u — невідома назва, t — загроза за типом, n — загроза без місця, s — наліпка. Живуть 30 діб
const empty = (t, auto = 0) => ({ v: 2, from: t, R: [], pic: {}, sent: 0, fresh: 0, auto });
const sum = (st, k) => { const o = {}; for (const r of st.R) if (r[2] === k) o[r[3]] = (o[r[3]] || 0) + 1; return o; };
const dayS = t => new Date(t).toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit' });
// невідомі назви: одна назва в різних відмінках — один рядок, правильним вважаємо найчастіше написання
const NOM = [[/^центр/, 'Центр'], [/^вокзал/, 'Вокзал'], [/^гараж/, 'Гаражі'], [/^школ/, 'Школа'], [/^ликарн/, 'Лікарня'], [/^кладовищ/, 'Кладовище'], [/^ферм/, 'Ферма'], [/^пошт/, 'Пошта'], [/^парк/, 'Парк'], [/^стадион/, 'Стадіон']];
function unknown(st, norm) {
  const U = {}; for (const [, t, k, w, v] of st.R) if (k === 'u') { const n = norm(w), q = rootOf(n) || n, u = U[q] || (U[q] = { c: 0, f: {}, v: {}, last: 0, n }); u.c++; u.f[w] = (u.f[w] || 0) + 1; if (v) u.v[v] = (u.v[v] || 0) + 1; u.last = Math.max(u.last, t); }
  return Object.values(U).map(u => { const f = top(u.f).map(x => x[0]), nm = NOM.find(x => x[0].test(u.n) && !u.n.includes(' ')), n = nm ? nm[1] : f.find(x => /(?:ка|ське|цьке|ово|ове|ево|еве)$/i.test(x)) || f[0]; return { n, c: u.c, v: top(u.v).map(x => x[0])[0] || '', forms: f.filter(x => x !== n).slice(0, 3), last: u.last }; }).sort((a, b) => b.c - a.c || (a.n < b.n ? -1 : 1));
}
function report(st, now, nal, norm, L = []) {
  const th = sum(st, 't'), nop = st.R.filter(r => r[2] === 'n').length, n = Object.values(th).reduce((a, b) => a + b, 0), U = unknown(st, norm), K = top(sum(st, 'p')), out = [`Карта, тихе читання чату: ${dayS(st.from)}–${dayS(now)}`, `Загроз розпізнано: ${n}${n ? ' (' + top(th).map(([k, c]) => (TYN[k] || k) + ' ' + c).join(', ') + ')' : ''}. На карті їх немає.`];
  if (nop) out.push(`Без жодного відомого місця: ${nop}.`);
  if (U.length) out.push('', 'Карта не знає цих назв (додайте в таблицю місць, якщо це місця):', ...U.slice(0, 40).map(u => `• ${u.n}: ${u.c}${u.v ? ', ' + u.v : ''}${u.forms.length ? ` (пишуть ще: ${u.forms.join(', ')})` : ''}`));
  if (K.length) out.push('', 'Уже є в таблиці:', ...K.slice(0, 40).map(([k, c]) => `• ${k}: ${c}`));
  if (L.length) out.push('', 'Наліпки і їхні смайли:', ...L);
  if (nal) out.push('', `Наліпок без підпису: ${nal}. Підпишіть їх в адмін-панелі, інакше карта не знає, що вони означають.`);
  return out.join('\n').slice(0, 3900);
}

// ---------- Читання чату через акаунт карти ----------
// Разове налаштування замість власника (pechatka.json): який чат читати й що означають його наліпки. У репозиторії з цього нічого не видно: підписи
// зашифровані ключем, який складається лише з самих дописів чату, тож відкрити їх може тільки карта і тільки в тому самому чаті.
// q — наліпки чату [{ key, t }]; повертає [[відбиток, { k, p }]] або null, якщо чат не той
const scrypt = (k, salt, p = 1) => new Promise((ok, no) => crypto.scrypt(k, salt, 32, { N: 32768, r: 8, p, maxmem: 67108864 }, (e, x) => e ? no(e) : ok(x)));
async function unseal(L, q, hm, { most = 1500, rest = 3, only } = {}) {
  const salt = Buffer.from(L.s, 'hex'), seen = new Set(), D = {}, A = only ? q.filter(x => only(x.key)) : q; for (const x of A) (D[dayS(x.t)] ||= []).push(x);
  // спершу наліпки одного дня, потім — усіх днів разом. Між спробами відпочиваємо, щоб карта не відповідала повільніше
  for (const a of [...Object.values(D), A].map(a => a.map(x => ({ key: x.key, w: hm(x.t) })).sort((x, y) => x.w < y.w ? -1 : x.w > y.w ? 1 : 0))) for (let w = 2; w < a.length; w++) for (let i = 0; i + w < a.length; i++) for (let j = i + 1; j < i + w; j++) {   // спершу сусідні: так перебір коротший у десятки разів
    const T = [a[i], a[j], a[i + w]], z = T.map(x => x.w).join('|'), id = z + T.map(x => x.key).join(); if (new Set(T.map(x => x.key)).size < 3 || seen.has(id)) continue; seen.add(id); if (seen.size > most) return null;
    const t0 = Date.now(), key = await scrypt(z, salt);
    try { const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(L.i, 'hex')); d.setAuthTag(Buffer.from(L.t, 'hex')); const r = JSON.parse(Buffer.concat([d.update(Buffer.from(L.d, 'hex')), d.final()])); const lab = z => ({ k: z[0], ...(z[1] ? { p: z[1] } : {}) }), out = T.map((x, n) => [x.key, lab(r[n])]);
      for (const z of r.slice(3)) { const K = [...new Set(q.filter(x => hm(x.t) === z[2] && !(only && only(x.key))).map(x => x.key))]; if (K.length === 1 && !out.some(o => o[0] === K[0])) out.push([K[0], lab(z)]); }   // решта наліпок — якщо їхні дописи ще є
      return out; } catch { }
    if (rest) await new Promise(ok => setTimeout(ok, rest * (Date.now() - t0)));
  }
  return null;
}
// Набір наліпок цілком. Наліпка в дописі сама каже, з якого вона набору, а Telegram віддає весь набір за порядком. Підписи до нього зашифровано
// назвою набору: у репозиторії її немає, карта дізнається її з чату. Порядок звіряємо за смайлами (рахується лише, де вони однакові, а де різні):
// якщо набір переставили, нічого не підписуємо, бо переплутати «загрозу» з «відбоєм» гірше, ніж не знати наліпки
const same = (a, b) => a.length === b.length && a.every((x, i) => a.indexOf(x) === i ? b.indexOf(b[i]) === i : b.indexOf(b[i]) === a.indexOf(x));
async function openSet(L, name, docs) {
  let r; try { const key = await scrypt(String(name).toLowerCase(), Buffer.from(L.s, 'hex'), 8), d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(L.i, 'hex')); d.setAuthTag(Buffer.from(L.t, 'hex')); r = JSON.parse(Buffer.concat([d.update(Buffer.from(L.d, 'hex')), d.final()])); } catch { return null; }
  const n = r.l.length, em = docs.slice(0, n).map(x => x.e); return docs.length >= n && same(r.e, em) ? r.l.map((z, i) => [docs[i].key, { k: z[0], ...(z[1] ? { p: z[1] } : {}) }]) : null;
}
// S: tg() → { ok, client, lib }; cfg() → розділ zakr правок власника; put([[ключ, значення]], що зроблено); rows() → рядки таблиці; norm, makeRe, typeOf, countOf, km, hm;
//    emit({ set: [[id, t, текст]], del: [id] }) — лише складені рядки; send(текст) — у «Збережені» власника; seal — разове налаштування; canPut() — чи правки власника вже прочитано; save() — підрахунки змінились; log; now
function create(S) {
  const now = S.now || Date.now, D = { norm: S.norm, typeOf: S.typeOf, countOf: S.countOf };
  let ready = false, rowM = { a: null, sig: '', v: [] };
  // місця: таблиця власника й точки, які він поставив саме для цього чату. Такі точки не йдуть у загальну таблицю: «Пошта» інакше знайшлась би й у дописах про інше місто
  const rows = () => { const a = S.rows(), O = Object.entries(cfg()).filter(([k, v]) => k.startsWith('m.') && v), sig = JSON.stringify(O); if (rowM.a !== a || rowM.sig !== sig) rowM = { a, sig, v: a.concat(O.map(([k, v]) => ({ id: k, short: v.s, label: v.l, vill: false, acc: 'точка', lat: v.lat, lon: v.lon }))) }; return rowM.v; };
  let MS = new Map(), EM = new Map(), IDS = new Map(), ents = new Map(), st = empty(now()), at = 0, bad = '', next = 0, busy = false, first = true, LAST = [], pk = null, warned = 0, imgAt = 0, cap = 600;
  const cfg = () => S.cfg() || {}, chat = () => cfg().chat || null, mean = k => cfg()['n.' + k] || null, show = () => !!cfg().show;
  const wait = (p, ms = 30000) => { let h; return Promise.race([p, new Promise((_, no) => { h = setTimeout(() => no(err('Telegram не відповів. Спробуйте за хвилину')), ms); if (h && h.unref) h.unref(); })]).finally(() => clearTimeout(h)); };
  // у журнал і панель — лише вид помилки: текст помилки бібліотеки інколи містить номер чи назву чату
  const secs = e => e && (e.seconds || +(String(e.message).match(/wait of (\d+)/i) || [])[1]) || 0;
  const why = e => { if (e && e.user) return e.message; if (secs(e)) return `Telegram просить зачекати ${Math.ceil(secs(e) / 60)} хв`; const c = (String(e && (e.errorMessage || e.message)).match(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/) || [])[0] || ''; return /CHANNEL_PRIVATE|CHAT_FORBIDDEN|CHANNEL_INVALID|CHAT_ID_INVALID|USER_BANNED/.test(c) ? 'Акаунт карти більше не бачить цього чату' : 'Не вдалося прочитати чат' + (c ? ' (' + c + ')' : ''); };
  const link = () => { const g = S.tg(); if (!g || !g.ok || !g.client) throw err('Telegram карти зараз не підключений. Спробуйте за хвилину'); return g; };
  const idOf = e => (e.className === 'Chat' ? 'g' : 'c') + String(e.id), kindOf = e => e.className === 'Channel' && e.broadcast ? 'канал' : 'група';
  const closed = e => e && (e.className === 'Channel' || e.className === 'Chat') && !e.left && !e.deactivated && !e.migratedTo && !e.username && !(e.usernames && e.usernames.length);

  // закриті чати, де акаунт карти вже є: його власний список чатів, без жодного посилання
  async function chats() {
    const { client, lib } = link(), Api = lib.Api, out = new Map(); let q = { offsetDate: 0, offsetId: 0, offsetPeer: new Api.InputPeerEmpty() };
    for (let k = 0; k < 8; k++) {
      const r = await wait(client.invoke(new Api.messages.GetDialogs({ ...q, limit: 100, hash: lib.helpers.returnBigInt(0) }))), L = (r.dialogs || []).filter(d => d.className !== 'DialogFolder');
      for (const e of r.chats || []) if (closed(e)) out.set(idOf(e), e); if (r.className !== 'messages.DialogsSlice' || L.length < 50) break;
      const pid = p => p ? String(p.channelId ?? p.chatId ?? p.userId) : '', z = L.filter(d => !d.pinned).reverse().map(d => ({ d, m: (r.messages || []).find(m => m.id === d.topMessage && pid(m.peerId) === pid(d.peer)) })).find(x => x.m && x.m.date); if (!z) break;
      const e = [...(r.chats || []), ...(r.users || [])].find(x => String(x.id) === pid(z.d.peer)); if (!e || q.offsetId === z.m.id && q.offsetDate === z.m.date) break; q = { offsetDate: z.m.date, offsetId: z.m.id, offsetPeer: lib.utils.getInputPeer(e) };
    }
    return ents = out;
  }
  const list = async () => { try { return { list: [...(await chats()).entries()].map(([id, e]) => ({ id, n: String(e.title || 'без назви').slice(0, 80), kind: kindOf(e), users: +e.participantsCount || 0 })).sort((a, b) => a.n.localeCompare(b.n, 'uk')) }; } catch (e) { throw err(why(e)); } };
  async function entity(id) { if (!ents.has(id)) await chats(); const e = ents.get(id); if (!e) throw err('Акаунт карти більше не бачить цього чату'); return e; }

  // наліпка чи картинка без тексту: відбиток файла. Та сама наліпка щоразу має той самий
  const sha = x => crypto.createHash('sha1').update(x).digest('hex').slice(0, 12);
  function picOf(m) { const d = m.media && (m.media.document || m.media.photo); if (!d || String(m.message || '').trim()) return ''; if (m.media.document) { const a = d.attributes || [], mt = String(d.mimeType || ''); return a.some(x => /Sticker|CustomEmoji|Animated/.test(x.className || '')) || /^image\/|tgsticker/.test(mt) ? sha('d' + d.id) : ''; }
    const z = (d.sizes || []).find(x => x.className === 'PhotoStrippedSize' && x.bytes && x.bytes.length); return sha(z ? Buffer.from(z.bytes) : 'p' + d.id); }   // фото, надіслане вдруге, має новий номер, але той самий крихітний відбиток
  // смайл, який автор закріпив за наліпкою: підказка власнику, а не ознака (в різних наліпок він буває той самий)
  const altOf = m => { const a = (m.media && m.media.document && m.media.document.attributes || []).find(x => /Sticker|CustomEmoji/.test(x.className || '') && x.alt); return a ? String(a.alt).slice(0, 16) : ''; };
  const slim = m => { const key = picOf(m); return { id: m.id, t: (m.date || 0) * 1000, text: key ? '' : String(m.message || '').slice(0, 1200), key, re: m.replyTo && m.replyTo.replyToMsgId || 0 }; };
  // маленька картинка для панелі, щоб власник бачив, яку наліпку підписує
  async function image(m) { const x = st.pic[picOf(m)]; if (!x || x.img || x.no) return; try { const d = m.media.document || m.media.photo, T = (d.thumbs || d.sizes || []).filter(q => q.className === 'PhotoSize' && q.size < 60000).sort((a, b) => a.size - b.size), whole = m.media.document && +d.size < 60000 && d.mimeType === 'image/webp';
      const b = await wait(link().client.downloadMedia(m, whole ? {} : T.length ? { thumb: T[T.length - 1] } : { thumb: 0 }), 20000); if (!b || !b.length || b.length > 70000) throw 0; const j = b[0] === 0xff && b[1] === 0xd8, p = b[0] === 0x89; x.img = `data:image/${j ? 'jpeg' : p ? 'png' : 'webp'};base64,${Buffer.from(b).toString('base64')}`; } catch (e) { if (!secs(e)) x.no = 1; } S.save(); }

  const P = () => { const R = rows(), cnt = sum(st, 's'), c = {}, H = []; for (const [k, v] of Object.entries(cfg())) if (k.startsWith('n.') && v && v.p) c[v.p] = (c[v.p] || 0) + 1 + (cnt[k.slice(2)] || 0); for (const [p] of top(c)) H.push(p); const sig = H.join('|'); if (!pk || pk.rows !== R || pk.sig !== sig) pk = { rows: R, sig, v: places({ rows: R, homes: H, norm: S.norm, makeRe: S.makeRe, km: S.km }) }; return pk.v; };
  // номер загрози — за часом її початку: після перезапуску той самий, а про номери дописів чату не каже нічого
  // про шахеда замовкли на пів години, а відбою не написали: він уже давно не тут. Без цього позначка кружляла б над селом ще півтори години
  const quiet = (R, t) => { for (const x of R.list) if (big(x.ty) && !x.end && t - x.last > waitOf(x.ty)) x.end = { t: x.last + waitOf(x.ty), why: 'gone' }; return R; };
  const taken = R => { const off = new Set(R.list.filter(x => SKIP.has(x.ty)).flatMap(x => x.ids)); return { off, list: R.list.filter(x => !SKIP.has(x.ty)), miss: R.miss.filter(u => !off.has(u.id)) }; };
  const idAt = (t, used) => { let i = Math.floor(t / 1000); while (used.has(i)) i++; used.add(i); return i; };

  // наліпка без підпису, після якої одразу пишуть «реактивний» чи «шахед», — це наліпка шахеда. Карта підписує її сама, один раз: зніме власник підпис — вдруге не ставить
  function learn(list) {
    if (S.canPut && !S.canPut()) return; const K = [...new Set(list.map(x => x.lrn).filter(Boolean))].filter(k => !mean(k) && !pend(k) && st.pic[k] && !st.pic[k].g && !list.some(x => x.key === k && !x.lrn && x.typed)); if (!K.length) return;
    for (const k of K) st.pic[k].g = 1; S.save(); setTimeout(() => S.put(K.map(k => ['n.' + k, { k: 'drone' }]), 'Наліпку шахеда із закритого чату занесено'), 0); S.log('закритий чат: наліпку шахеда підписано');
  }
  function recount() {
    const t = now(); for (const [k, m] of MS) if (t - m.t > KEEP) MS.delete(k); if (MS.size > cap) for (const k of [...MS.keys()].sort((a, b) => a - b).slice(0, MS.size - cap)) MS.delete(k); const L = [...MS.values()].sort((a, b) => a.id - b.id), R = taken(quiet(threats(L, D, P(), mean), t)), set = [], used = new Set(), cur = new Map(); LAST = [];
    for (const x of R.list) { const id = idAt(x.t, used), text = compose(x, S.hm), tl = Math.max(x.end ? x.end.t : 0, x.to ? x.to.t : 0, ...x.pts.map(p => p.t), x.t); LAST.push({ id, t: x.t, ty: x.ty, n: x.n, text, end: !!x.end }); if (text && t - tl < FRESH) cur.set(id, [tl, text]); }
    learn(R.list);
    const del = []; if (show()) for (const [id, [tl, text]] of cur) if (EM.get(id) !== text) { EM.set(id, text); set.push([id, tl, text]); }
    for (const id of [...EM.keys()]) if (!show() || !cur.has(id)) { EM.delete(id); del.push(id); } if (set.length || del.length) S.emit({ set, del });
    // підрахунки: записи про дописи, які ще в пам'яті, складаємо заново (наліпку могли щойно підписати, а місце — додати), старіші лишаються як є.
    // Допис рахуємо, коли йому вже дві хвилини: наліпку й перше уточнення пишуть підряд
    if (!ready || !L.length) return; const lo = L[0].id, lim = t - 2 * MIN, pr = P(), old = JSON.stringify(st.R), N = st.R.filter(r => r[0] < lo && t - r[1] < 30 * DAY); if (N.length < st.R.filter(r => r[0] < lo).length) st.from = Math.max(st.from, t - 30 * DAY);
    const vill = new Map(); for (const x of R.list) for (const id of x.ids) vill.set(id, x.v);
    for (const m of L) if (m.t <= lim && !(R.off.has(m.id) && !m.key)) { if (m.key) { N.push([m.id, m.t, 's', m.key]); const s = mean(m.key), r = s && s.p && pr.one(s.p); if (r && !R.off.has(m.id)) N.push([m.id, m.t, 'p', r.label]); } else if (m.text.length <= 160 && !HIT.test(S.norm(m.text))) for (const h of pr.find(m.text, vill.get(m.id))) N.push([m.id, m.t, 'p', h.r.label]); }
    for (const u of R.miss) if (u.t <= lim && !cfg()['x.' + rootOf(S.norm(u.w))]) N.push([u.id, u.t, 'u', u.w, u.v]); for (const x of R.list) if (x.t <= lim) { N.push([x.mid, x.t, 't', x.ty]); if (!x.pts.length && !x.into) N.push([x.mid, x.t, 'n', x.ty]); }
    st.R = N.slice(-6000); st.from = Math.min(st.from, L[0].t); if (JSON.stringify(st.R) !== old) { if (N.length > JSON.parse(old).length) st.fresh = t; prune(); S.save(); }
  }
  // картинки: підписані — завжди, непідписані — сорок найновіших
  const prune = () => { const Q = Object.entries(st.pic).filter(([k]) => !mean(k)); if (Q.length > 40) for (const [k] of Q.sort((a, b) => a[1].t - b[1].t).slice(0, Q.length - 40)) delete st.pic[k]; };
  // назва, яку власник уже поставив на карту чи відкинув, з невідомих зникає й у давніших записах
  const settle = () => { const pr = P(), v0 = pr.home; st.R = st.R.filter(r => r[2] !== 'u' || !cfg()['x.' + rootOf(S.norm(r[3]))]).map(r => { if (r[2] !== 'u') return r; const h = v0.filter(v => !r[4] || bare(v.short) === r[4]).map(v => pr.find(r[3], v)[0]).find(Boolean); return h ? [r[0], r[1], 'p', h.r.label] : r; }); };

  // набори, з яких у чаті були непідписані наліпки: Telegram питаємо про кожен раз. nab — для сторінки стану: 0 — набору ще не було, 1 — підписано, 2 — був лише чужий, -1 — не прочитався
  let nab = 0, nabOn = false; const NS = new Map();
  const setOf = m => { const a = (m.media && m.media.document && m.media.document.attributes || []).find(x => /Sticker/.test(x.className || '') && x.stickerset && x.stickerset.id != null); return a ? a.stickerset : null; };
  function seeSet(m, key) { const L = S.seal && S.seal.n; if (!L || mean(key)) return; const q = setOf(m); if (!q) return; const id = sha('s' + q.id), old = st.nab && st.nab.v === L.v ? st.nab.s[id] : 0; if (old) { nab = Math.max(nab, 0) === 1 ? 1 : old; return; } const x = NS.get(id) || { q, at: 0, K: new Set() }; x.K.add(key); NS.set(id, x); }
  const pend = k => [...NS.values()].some(x => x.K.has(k));   // набір цієї наліпки ще не прочитано: зі слів її поки не підписуємо
  async function sets() {
    if (nabOn || !NS.size || !chat() || !ready || S.canPut && !S.canPut()) return; nabOn = true; let c = 0;
    try {
      for (const [id, x] of [...NS]) { if (now() < x.at) continue; x.at = now() + MIN; const L = S.seal.n, c0 = chat();
        try {
          const { client, lib } = link(), r = await wait(client.invoke(new lib.Api.messages.GetStickerSet({ stickerset: x.q, hash: 0 }))), docs = (r.documents || []).map(d => ({ key: sha('d' + d.id), e: altOf({ media: { document: d } }).replace(/\uFE0F/g, '') }));
          const got = r.set && docs.length ? await openSet(L, r.set.shortName, docs) : null; if (!chat() || chat().id !== c0.id) return; NS.delete(id); c = 1;
          if (!st.nab || st.nab.v !== L.v) st.nab = { v: L.v, s: {} }; st.nab.s[id] = got ? 1 : 2; nab = got ? 1 : nab === 1 ? 1 : 2; S.save();
          const add = (got || []).filter(([k, v]) => !mean(k) && MEAN[v.k] && (!v.p || S.rows().some(q => q.short === v.p))); if (add.length) { S.put(add.map(([k, v]) => ['n.' + k, v]), `Новий набір наліпок закритого чату підписано: ${add.length}`); S.log('закритий чат: набір наліпок підписано'); }
        } catch (e) { x.at = now() + Math.max(MIN, secs(e) * 1000 + 2000); if (nab !== 1) nab = -1; S.log('закритий чат, набір наліпок:', why(e)); } }
    } finally { nabOn = false; } if (c && MS.size) recount();
  }

  const take = m => { if (!m || !m.id || m.className === 'MessageService' || m.action || !m.date) return false; const x = slim(m); if (now() - x.t > KEEP || !x.text && !x.key) { return false; } const o = MS.get(m.id); if (o && o.text === x.text && o.key === x.key) return false; MS.set(m.id, x); if (x.key) { seeSet(m, x.key); const q = st.pic[x.key] || (st.pic[x.key] = { t: 0 }); q.t = Math.max(q.t, x.t); const e = altOf(m); if (e) q.e = e; } return true; };
  // звірка: останні дописи, виправлення й видалення. Викликає цикл читання каналів (раз на 15 с); помилка тут каналам не заважає
  async function sync() {
    if (S.seal && !st.auto) auto().catch(() => { }); const c = chat(), t = now(); if (!c) { if (EM.size || MS.size) clear(); return; } if (busy || t < next) return; busy = true;
    try {
      const e = await entity(c.id), L = await wait(link().client.getMessages(e, { limit: first ? 100 : 40 })); if (!chat() || chat().id !== c.id) return; const ids = new Set(); for (const m of L) { ids.add(m.id); take(m); }
      if (ids.size > 3) { const lo = Math.min(...ids), hi = Math.max(...ids); for (const k of [...MS.keys()]) if (k > lo && k < hi && !ids.has(k)) MS.delete(k); }
      first = false; at = now(); bad = ''; next = t + 14000; await sets(); recount(); once(); restOf().catch(() => { });
      if (now() - imgAt > 60000) { const m = L.find(q => { const x = st.pic[picOf(q)]; return x && !x.img && !x.no; }); if (m) { imgAt = now(); await image(m); } }
      if (autoNote) { const x = autoNote; autoNote = ''; await S.send(x + '\n\n' + tell()); st.sent = now(); S.save(); } else await daily();
    } catch (e) { const w = why(e); if (w !== bad) S.log('закритий чат:', w); bad = w; next = now() + Math.max(secs(e) * 1000 + 2000, /більше не бачить/.test(w) ? 10 * MIN : MIN); if (/більше не бачить/.test(w)) ents.delete(c.id); if (show() && (!at || now() - at > 15 * MIN) && now() - warned > DAY) { warned = now(); try { await S.send('Карта зараз не може прочитати закритий чат, тож цілей із нього немає. ' + w + '.'); } catch { } } }
    finally { busy = false; }
  }
  // разове налаштування: кандидат один — закритий чат, куди акаунт прийшов останнім. Не відкрилось — нічого не читаємо й кажемо про це власнику
  let autoAt = 0, autoOn = false, autoNote = '';
  // показ усім: власник сказав «показувати», тож карта вмикає його раз — лише для чату, який сама впізнала. Далі вирішує перемикач у панелі
  function once() { if (!S.pokaz || st.pok || !ready || !(st.auto > 0) || !chat() || !st.R.length || S.canPut && !S.canPut()) return; if (!show()) { if (!Object.values(cfg()).some(x => x && x.p)) return; S.put([['show', 1]], 'Цілі із закритого чату: показувати на карті'); S.log('закритий чат: показ увімкнено'); } st.pok = 1; S.save(); }
  async function auto() {
    const L = S.seal, t = now(); if (!L || autoOn || !ready || st.auto || t < autoAt || S.canPut && !S.canPut()) return; autoOn = true; autoAt = t + 2 * MIN;
    try {
      const c = chat(), J = c ? [] : [...(await chats()).values()].sort((a, b) => (b.date || 0) - (a.date || 0)), e = c ? await entity(c.id) : J[0], sure = c || e && t - e.date * 1000 < 14 * DAY && (!J[1] || (J[1].date || 0) < e.date);
      const q = sure ? (await wait(link().client.getMessages(e, { limit: 100 }))).filter(m => m && m.date && !m.action).map(slim).filter(x => x.key) : [], r = sure && await unseal(L, q, S.hm, S.rest === undefined ? {} : { rest: S.rest }), known = r && r.every(([, v]) => MEAN[v.k] && (!v.p || S.rows().some(x => x.short === v.p)));
      if (chat() && !c) { st.auto = -L.v; S.save(); return; }   // власник тим часом вибрав сам
      if (!known) { st.auto = -L.v; S.save(); S.log('закритий чат: автоматично не налаштовано'); if (!c) await S.send('Карта не змогла напевно впізнати закритий чат, тому нічого з нього не читає. Вибрати його можна в адмін-панелі: «Закритий чат».'); return; }
      if (!c) { clear(); st = empty(t); } st.auto = L.v; S.save(); const add = r.filter(([k]) => !mean(k)).map(([k, v]) => ['n.' + k, v]);
      if (!c || add.length) S.put([...(c ? [] : [['chat', { id: idOf(e), kind: kindOf(e), at: t }]]), ...add], c ? 'Наліпки закритого чату підписано' : 'Закритий чат вибрано й наліпки підписано: тихе читання');
      S.log('закритий чат: налаштовано'); next = 0; autoNote = (c ? '' : 'Карта сама вибрала закритий чат. ') + `Наліпки підписано: ${add.length}.` + (show() ? '' : ' Це тихий режим: люди на карті нічого з чату не бачать.');
    } catch (e) { S.log('закритий чат:', why(e)); } finally { autoOn = false; }
  }
  // Раз на запуск читаємо чат на всю глибину, яку він береже (дві доби): перше читання бере лише сто дописів, а наліпка шахеда буває рідше.
  // Впізнаємо її двома шляхами: зі слів одразу після неї (learn) або з печатки, яку відкриває трійка вже підписаних. deep — чим скінчилось, для сторінки стану:
  // 0 — ще шукаємо, 1 — підписано, 2 — дописів із нею в чаті немає, -1 — прочитати не вдалося (спробуємо ще)
  let deep = 0, deepOn = false, deepAt = 0;
  const shah = () => Object.entries(cfg()).some(([k, v]) => k.startsWith('n.') && v && v.k === 'drone');
  async function restOf() {
    const c = chat(), t = now(); if (deepOn || deep > 0 || !c || !ready || t < deepAt || S.canPut && !S.canPut()) return; deepOn = true; deepAt = t + 5 * MIN;
    try {
      const e = await entity(c.id), M = []; for (let i = 0, off = 0; i < 20; i++) { const a = await wait(link().client.getMessages(e, { limit: 100, offsetId: off })); if (!a.length) break; M.push(...a); const z = a[a.length - 1]; if (z.id === off || z.date * 1000 < t - KEEP) break; off = z.id; if (S.rest !== 0) await new Promise(ok => setTimeout(ok, 1000)); }
      if (!chat() || chat().id !== c.id) return; cap = 2000; try { for (const m of M) take(m); await sets(); recount(); } finally { cap = 600; } await new Promise(ok => setTimeout(ok, 50));
      const L = S.seal; if (L && st.auto > 0 && !st.rest && !shah()) {
        const q = M.filter(m => m && m.date && !m.action).map(slim).filter(x => x.key), r = await unseal(L, q, S.hm, { only: k => !!mean(k), ...(S.rest === undefined ? {} : { rest: S.rest }) }); if (!chat() || chat().id !== c.id) return;
        const add = (r || []).slice(3).filter(([k, v]) => !mean(k) && MEAN[v.k] && !(st.pic[k] && st.pic[k].g)); if (add.length) { st.rest = 1; for (const [k] of add) (st.pic[k] ||= { t: now() }).g = 1; S.save(); S.put(add.map(([k, v]) => ['n.' + k, v]), 'Наліпку шахеда із закритого чату занесено'); S.log('закритий чат: решту наліпок підписано'); }
      }
      deep = shah() ? 1 : 2;
    } catch (x) { deep = -1; S.log('закритий чат, давніші дописи:', why(x)); } finally { deepOn = false; }
  }
  // новий чи виправлений допис приходить одразу, не чекаючи звірки
  function on(m) { const c = chat(); if (!c || !m || !m.peerId) return false; const p = m.peerId, id = p.channelId != null ? 'c' + p.channelId : p.chatId != null ? 'g' + p.chatId : ''; if (id !== c.id) return false; if (take(m)) { recount(); if (NS.size) sets().catch(() => { }); } return true; }
  const unl = () => Object.keys(st.pic).filter(k => !mean(k)).length;
  async function daily() { if (show() || !ready || !(st.fresh > st.sent)) return; const h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', hour: '2-digit', hourCycle: 'h23' }).format(now()); if (h < 20 || dayS(st.sent) === dayS(now())) return; await S.send(tell()); st.sent = now(); S.save(); }
  const nal = () => { const c = sum(st, 's'); return Object.entries(st.pic).sort((a, b) => !!mean(b[0]) - !!mean(a[0]) || b[1].t - a[1].t).slice(0, 12).map(([k, x]) => { const m = mean(k); return `• ${x.e || 'без смайла'} ${m ? MEAN[m.k] + (m.p ? ', ' + bare(m.p) : '') : 'без підпису'}${c[k] ? `: ${c[k]}` : ''}`; }); };
  const tell = () => report(st, now(), unl(), S.norm, nal());
  const own = () => ({ ...empty(now(), st.auto || -1), pok: 1 });   // чат вибирає чи прибирає власник: сама карта більше нічого не вмикає
  function clear() { MS = new Map(); LAST = []; const del = [...EM.keys()]; EM = new Map(); first = true; at = 0; bad = ''; next = 0; if (del.length) S.emit({ set: [], del }); }

  return { sync, on, list, CH, SRC,
    // точка для складеного рядка: назва — це підпис рядка таблиці, тож пошук тут не потрібен і помилитися селом не можна
    at: label => { const r = rows().find(x => x.label === label); return r ? { lat: r.lat, lon: r.lon, label: r.label, acc: r.acc, hrom: undefined, tb: 1 } : null; },
    state() { const c = chat(), e = c && ents.get(c.id), cnt = sum(st, 's'); return { chat: c ? { n: e ? String(e.title || '').slice(0, 80) : '', kind: c.kind, at: c.at } : null, show: show(), at, bad, MEAN, vill: c ? P().villages().map(r => r.short).sort((a, b) => bare(a).localeCompare(bare(b), 'uk')) : [],
      pics: Object.entries(st.pic).map(([k, x]) => ({ k, n: cnt[k] || 0, t: x.t, e: x.e || '', img: x.img || '', m: mean(k) })).sort((a, b) => !!a.m - !!b.m || b.n - a.n), own: Object.entries(cfg()).filter(([k, v]) => k.startsWith('m.') && v).map(([k, v]) => ({ k, l: v.l })), last: LAST.slice(-12).reverse(), pl: top(sum(st, 'p')).map(([n, c1]) => ({ n, c: c1 })), un: unknown(st, S.norm), th: sum(st, 't'), from: st.from }; },
    // для сторінки стану: чи працює читання, без жодної ознаки самого чату
    mini: () => ({ on: !!chat(), lab: Object.keys(cfg()).filter(k => k.startsWith('n.') && cfg()[k]).length, ok: !!chat() && !bad && !!at && now() - at < 5 * MIN, auto: st.auto || 0, show: show(), deep, nab }),
    async pick(id) { let e; try { e = await entity(String(id || '')); } catch (x) { throw err(why(x)); } clear(); st = own(); S.save(); const old = Object.keys(cfg()).filter(k => k !== 'chat').map(k => [k, null]); const r = S.put([...old, ['chat', { id: idOf(e), kind: kindOf(e), at: now() }]], 'Закритий чат вибрано: тихе читання'); setTimeout(() => sync().catch(() => { }), 10); return r; },
    drop() { if (!chat()) throw err('Чат не вибрано'); const r = S.put(Object.keys(cfg()).map(k => [k, null]), 'Закритий чат прибрано'); clear(); st = own(); S.save(); return r; },
    setShow(v) { if (!chat()) throw err('Спершу виберіть чат'); if (v && !Object.values(cfg()).some(x => x && x.p)) throw err('Спершу підпишіть наліпки: за ними карта знає, про які села чат'); return S.put([['show', v ? 1 : null]], v ? 'Цілі із закритого чату: показувати на карті' : 'Цілі із закритого чату: не показувати'); },
    label(k, m, p) { if (!st.pic[k] && !mean(k)) throw err('Такої наліпки вже немає'); if (m && !MEAN[m]) throw err('Виберіть, що означає наліпка'); if (p && !S.rows().some(r => r.short === p)) throw err('Цього села немає в таблиці місць'); return S.put([['n.' + k, m ? { k: m, ...(p && m !== 'no' ? { p } : {}) } : null]], m ? `Наліпка: ${MEAN[m]}${p && m !== 'no' ? ', ' + bare(p) : ''}` : 'Наліпку знову не підписано'); },
    // точка для назви з цього чату; назва, яка не місце, зникає зі списку
    place(b) { if (!chat()) throw err('Спершу виберіть чат'); const s = String(b.s || '').replace(/\s+/g, ' ').trim().slice(0, 60), lat = +b.lat, lon = +b.lon; if (S.norm(s).length < 3) throw err('Напишіть назву так, як її пишуть у чаті'); if (!(lat > 46.8 && lat < 48.6 && lon > 33 && lon < 36)) throw err('Місце далеко за межами району карти'); const h = P().home.slice().sort((x, y) => S.km(x, { lat, lon }) - S.km(y, { lat, lon }))[0]; if (h && S.km(h, { lat, lon }) > 6) throw err('Точка далі ніж 6 км від сіл цього чату. Село краще додати в «Місця й назви»');
      const l = h && S.norm(bare(h.short)) !== S.norm(s) ? s + ', ' + bare(h.short) : s; if (rows().some(r => r.label === l)) throw err('Місце з такою назвою вже є: ' + l); return S.put([['m.' + sha(S.norm(l)), { s, l, lat: +lat.toFixed(6), lon: +lon.toFixed(6) }]], 'Місце додано: ' + l); },
    unplace(k) { const v = cfg()[k]; if (!v || !String(k).startsWith('m.')) throw err('Такого місця немає'); return S.put([[k, null]], 'Місце прибрано: ' + v.l); },
    notPlace(n) { const k = rootOf(S.norm(n)) || n; if (!k) throw err('Порожня назва'); const r = S.put([['x.' + k, 1]], 'Не місце: ' + String(n).slice(0, 40)); return r; },
    async sendNow() { if (!chat()) throw err('Спершу виберіть чат'); link(); try { await S.send(tell()); } catch (e) { throw err(why(e)); } st.sent = now(); S.save(); return { sent: 1 }; },
    changed() { pk = null; if (!chat()) return clear(); settle(); if (MS.size || EM.size) recount(); S.save(); }, record: () => st, load(o) { if (o === undefined) return; if (o && o.v === 2 && !ready) { const pic = st.pic; st = { ...empty(now()), ...o }; for (const [k, x] of Object.entries(pic)) if (!st.pic[k]) st.pic[k] = x; } ready = true; if (MS.size) recount(); }, stat: tell, feed(L) { let c = 0; for (const m of L) if (take(m)) c = 1; recount(); return c; } };
}
// Шахед із чату й шахеди каналів: один чи різні? Канали ведуть шахеда село за селом, а чат пише, коли той проходить повз. Тож ціль із чату приєднуємо
// до цілі каналів, якщо якась точка однієї й точка іншої сходяться: до 8 хв різниці й не далі, ніж шахед за цей час пролітає (реактивний — до 5 км/хв).
// Маршрут веде канал: із чату беремо лише те, чого в каналу ще нема й куди ціль могла долетіти. Повертає true, якщо приєднали
const LAG = 8 * MIN, reach = dt => Math.min(12, 3 + 5 * Math.max(1, dt / MIN)), rough = p => p.acc === 'громада' || p.acc === 'водосховище';
function join(out, e, km, kind = (a, b) => a === b) {
  const t0 = e.pts[0].t, tl = Math.max(e.pts[e.pts.length - 1].t, e.status === 'ended' ? 0 : e.t);
  const gap = o => Math.min(...o.pts.filter(p => !rough(p)).flatMap(p => e.pts.map(q => { const dt = Math.abs(p.t - q.t), d = km(p, q); return dt <= LAG && d <= reach(dt) ? d + dt / MIN : Infinity; })), Infinity);
  // канал уже дав відбій, а в чаті ціль ще є (чи про неї писали й далі) — це не вона: показуємо окремо, щоб попередження не зникло раніше
  const M = out.filter(o => !o.nopos && kind(o.type, e.type) && !o.srcs.includes(e.src) && (o.status !== 'ended' || o.t >= t0 - 30000 && e.status === 'ended' && tl <= o.t + 2 * MIN)).map(o => [gap(o), o]).filter(x => x[0] < Infinity).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  if (!M.length) return false; const o = M.find(q => q.status !== 'ended') || M[0];
  o.srcs.push(e.src); o.links.push(e.link); (o.mem ||= [o.id]).push(e.id);
  if (e.count > M.length) o.count = Math.max(o.count, e.count - M.length + 1);   // «два шахеди» в чаті й дві окремі цілі в каналах — це ті самі два
  if (o.status !== 'ended') for (const p of e.pts) { const l = o.pts[o.pts.length - 1]; if (p.t > l.t + 30000 && !o.pts.some(q => km(p, q) < 1.5) && km(p, l) <= reach(p.t - l.t)) o.pts = o.pts.concat([p]); }
  // напрямок із чату годиться, лише поки канал не повів ціль далі: «на Дніпропетровщину» для шахеда, який уже тут, — ні про що
  if (e.toward && !o.toward && km(o.pts[o.pts.length - 1], e.pts[e.pts.length - 1]) < 1.5) o.toward = e.toward;
  return true;
}
module.exports = { create, join, unseal, openSet, threats, places, compose, report, CH, SRC, MEAN };
