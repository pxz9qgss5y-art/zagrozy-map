'use strict';
// Карта повітряних загроз — Нікопольщина (один або кілька Telegram-каналів).
// Node 18+, без залежностей. Поруч мають лежати: channels.json, local.json, public/index.html
// Версія — сама з вмісту файлів карти: будь-яка зміна коду чи сторінки дає нову версію, і відкриті сторінки оновлюються самі
// (раніше номер вписувався вручну й цілий день стояв .39, тож зміни не доходили до людей без ручного перезавантаження).
// Той самий вміст — та сама версія: звичайний перезапуск сервера нічого не перезавантажує.
const VERSION = (() => { const base = '2026-12-22'; try { const h = require('crypto').createHash('sha1'), fs0 = require('fs'), p0 = require('path');
  const files = ['server.js', 'potik.js', 'perevirka.js', 'perevirka.json', 'course.js', 'time.js', 'alarms.js', 'ukryttia.js', 'ukryttia.csv', 'mistsia.js', 'mistsia.csv', 'prohannia.js', 'prohannia.json', 'public/vitannia.json', 'public/vitannia.js', 'peremyrya.js', 'peremyrya.json', 'porady.js', 'nytky.js', 'local.json', 'channels.json', 'far-cities.json', 'alarm-regions.json', 'kalendar.json', 'public/index.html', 'public/merezhi.js', 'public/vidguk.js', 'public/peremyrya.js', 'public/rizdvo.css', 'public/gl.html', 'public/alarm-geo.json']
    .concat((() => { try { return fs0.readdirSync(p0.join(__dirname, 'nets')).filter(f => /\.(js|json)$/.test(f)).sort().map(f => 'nets/' + f); } catch { return []; } })());
  files.push('zakryti.js', 'pechatka.json', 'onlain.js', 'adminka.js', 'adminka/redaktor.js', 'adminka/teplo.html', 'teplo.js', 'istoriia-teplo.json.gz', 'pravky.js', 'pravky-api.js', 'public/pravky.js');
  for (const f of files) { try { h.update(f + '\n'); h.update(fs0.readFileSync(p0.join(__dirname, f))); } catch { } }
  return base + '.' + h.digest('hex').slice(0, 7); } catch { return base; } })();   // видно в /debug, у налаштуваннях карти й у відгуках
// Версія самої сторінки (лише її файли): відкриті карти порівнюють саме її й перезавантажуються лише тоді, коли змінилось те,
// що бачать люди. Зміна лише сервера (мережі, розпізнавання) сторінку не перезавантажує — і не просить знову торкнутися екрана для звуку.
const PAGE_VERSION = (() => { try { const h = require('crypto').createHash('sha1'), fs0 = require('fs'), p0 = require('path');
  for (const f of ['public/index.html', 'public/merezhi.js', 'public/vidguk.js', 'public/vitannia.js', 'public/peremyrya.js', 'public/pravky.js', 'public/rizdvo.css', 'public/gl.html', 'public/alarm-geo.json']) { try { h.update(f + '\n'); h.update(fs0.readFileSync(p0.join(__dirname, f))); } catch { } }
  return 'стор.' + h.digest('hex').slice(0, 7); } catch { return VERSION; } })();
const http = require('http'), fs = require('fs'), path = require('path');
const DIR = __dirname, rd = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const cfg = rd('channels.json'), loc = rd('local.json');
const CHANNELS = [].concat(cfg.channel || cfg.channels || [])
  .map(s => String(s).trim().replace(/^https?:\/\/t\.me\/(s\/)?/, '').replace(/^@/, '').replace(/[/?#].*$/, ''))
  .filter(c => /^[A-Za-z0-9_]{4,}$/.test(c));
let TTL = (cfg.ttlMinutes || 120) * 60000, POLL = Math.max(2, cfg.pollSeconds || 15) * 1000;
const [W, N, E, S] = String(loc.viewbox || '33.55,47.95,35.0,47.28').split(',').map(Number); // захід,північ,схід,південь
const CENTER = { lat: (N + S) / 2, lon: (W + E) / 2 };
// Правки власника з адмін-панелі (pravky.js, нижче — «Правки власника»). Поки їх немає, усе як у файлах карти
// Закритий чат (zakryti.js): у карту йде лише складений нею рядок — тип, час, місце з таблиці. ZCH — код цього джерела, ZSRC — як його бачать люди
const ZKM = (() => { try { return require('./zakryti'); } catch (e) { console.log('закритий чат:', e.message); return null; } })(), ZCH = ZKM ? ZKM.CH : '', ZSRC = ZKM ? ZKM.SRC : ''; let ZAKR = null;
let PR = null, PRV = { ver: '', online: true }, PRV0 = ''; const SETS = { course: true, time: true, push: true };
const UA = 'nikopol-threatmap/2.0 (self-hosted; data © OpenStreetMap)';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const R = Math.PI / 180;
const km = (a, b) => 6371 * Math.hypot((b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), (b.lat - a.lat) * R);

// ---------- Нормалізація: українські й російські написання зводяться до однієї форми ----------
const LAT2CYR = { a: 'а', e: 'е', o: 'о', c: 'с', p: 'р', x: 'х', y: 'у', i: 'і', k: 'к', m: 'м', t: 'т', h: 'н', b: 'в' };
const fixMixed = s => String(s || '').replace(/[A-Za-zА-Яа-яІіЇїЄєҐґ'’]+/g, w => /[А-Яа-яІіЇїЄєҐґ]/.test(w) && /[A-Za-z]/.test(w) ? w.replace(/[A-Za-z]/g, c => LAT2CYR[c.toLowerCase()] || c) : w);
const normRaw = s => fixMixed(s).normalize('NFC').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ё/g, 'е').replace(/[ʼ’'`‘´ьъ]/g, '')
  .replace(/[іїы]/g, 'и').replace(/[єэ]/g, 'е').replace(/ґ/g, 'г').replace(/[^a-zа-я0-9]+/g, ' ').trim();
// Ті самі назви й рядки нормалізуються сотні тисяч разів (найбільше — на старті, коли перечитується журнал за 72 год): пам'ятаємо готове
const NORMS = new Map(), norm = s => {
  if (typeof s !== 'string' || s.length > 160) return normRaw(s);
  let r = NORMS.get(s); if (r === undefined) { if (NORMS.size >= 20000) NORMS.clear(); NORMS.set(s, r = normRaw(s)); } return r;
};
// Шаблони, що перевіряються на нормалізованому тексті, теж нормалізуємо: інакше «взрыв», «за пределы», «Герань», «по всьому району»
// (з ы/э/ь/і) ніколи не збігались би — у тексті ці літери вже замінено
const nre = re => new RegExp(re.source.replace(/ё/g, 'е').replace(/[ʼ’`‘´ьъ]/g, '').replace(/[іїы]/g, 'и').replace(/[єэ]/g, 'е').replace(/ґ/g, 'г'), re.flags);
const stem = w => { if (w.length <= 3 || /^\d+$/.test(w)) return w; const s = w.replace(/[аеиоуюяй]{1,2}$/, ''); return s.length >= 3 ? s : w; };
// Відмінки: Марганець/у Марганці, Новопавлівка/у Новопавлівці, Нікополь/Никополе
const wordPat = w => (w.length <= 3 || /^\d+$/.test(w)) ? w :
  stem(w).replace(/ец$/, '(?:е)?ц').replace(/ок$/, '(?:о)?к').replace(/к$/, '[кц]').replace(/г$/, '[гз]').replace(/х$/, '[хс]') + (/с[кц]$/.test(stem(w)) ? '' : '(?!с[кц])') + '[а-я]{0,4}';
function makeRe(name, min = 4) {
  const ws = norm(name).split(' ').filter(Boolean);
  if (!ws.length || ws.join('').length < min) return null;
  const re = new RegExp('(?:^| )' + ws.map(w => w.length < 4 && min < 4 ? w : wordPat(w)).join(' ') + '(?= |$)');
  // швидкий фільтр: шматок тексту, який обов'язково є в будь-якому збігу (корінь без 2 останніх літер — закінчення в шаблоні змінні)
  re.lit = ws.map(w => (w.length <= 3 || /^\d+$/.test(w)) ? w : stem(w).slice(0, -2)).sort((x, y) => y.length - x.length)[0] || '';
  return re;
}

const STYPE = new Set(['вулиця', 'вул', 'улица', 'ул', 'проспект', 'просп', 'пр', 'провулок', 'пров', 'переулок', 'пер', 'бульвар', 'бульв', 'б', 'р',
  'площа', 'площадь', 'пл', 'шосе', 'шоссе', 'узвиз', 'спуск', 'произд', 'проезд', 'тупик', 'набережна', 'набережная', 'майдан', 'алея', 'аллея',
  'дорога', 'линия', 'квартал', 'микрорайон', 'мкр', 'мкрн']);
// Слова, після/перед якими назва — НЕ вулиця («мис Новопавлівський», «Залізничний вокзал», «дачі Гірник»)
const NOTSTREET = nre(/^(мис|мыс|острив|остров|балк|заток|залив|озер|ставок|ставк|пляж|база|бази|дачи|дача|ранчо|магазин|вокзал|станци|завод|фабрик|кафе|ресторан|школ|лице|ликарн|больниц|цвинтар|кладовищ|кладбищ|пирс|причал|порт|урочищ|плавни|ферм|елеватор|элеватор|котельн|подстанц|пидстанц|коледж|колледж|техникум|училищ|гимназ|университ|институт|басейн|бассейн|садок|дитсад|ринок|рынок|поликлин|пологов|стадион|сквер|молокозавод|хлибозавод|автошкол|тц|трц|птахофабр|птахокомпл|птицефабр|тов|пк|пп|фг)/);
const TYPEW = nre(/^(вулиц|вул$|улиц|ул$|просп|пр$|провул|пров$|переул|пер$|бульв|площ|пл$|шос|узв|спуск|произд|проезд|тупик|набережн|майдан|але|линия|квартал|мкр|микрорайон)/);
const coreOf = n => norm(n).split(' ').filter(w => !STYPE.has(w)).join(' ');

// ---------- Типи загроз, завершення, і що свідомо не показуємо ----------
const TYPES = [
  ['kab', /(?:^| )(?:каб|каби|кабы|кабив|кабов|кабами|кабах)(?= |$)|авиабомб|умпк|(?:^| )фаб ?\d/],
  ['missile', /ракет|(?:^| )бандерол\S*(?= |$)|калибр|искандер|(?:^| )х ?(?:101|59|22|69|31)(?= |$)|кинджал|кинжал|циркон|балистик|крилат|крылат|оникс/],
  // конкретні моделі БпЛА — раніше за загальні слова
  ['molniya', /молни|блискавк/],
  ['lancet', /ланцет|lancet/],
  ['orlan', /орлан/],
  ['zala', /zala|(?:^| )зала(?= |$)/],
  ['supercam', /суперкам|supercam/],
  ['mavic', /мавик|mavic|(?:^| )скид|сброс/],
  ['fpv', /fpv|фпв/],
  ['drone', /шахед|шахеед|герань|гербер|мопед/],
  ['recon', /розвидувальн|разведывательн|розвидник|разведчик/],
  ['uav', /бпла|дрон|безпилотн|беспилотн|пташк|птичк/],
];
TYPES.forEach(t => { t[1] = nre(t[1]); });
const typeOf = nb => (TYPES.find(([, r]) => r.test(nb)) || [])[0] || null;
const END = nre(/(?:за межи|за пределы)|впав|упал|детонац|сигнал зник|сигнал пропал|(?:^| )зник(?= |$)|(?:^| )пропал|видбий|отбой|збит|сбит|збил|знищен|уничтож|приземл|минув|миновал|(?:^| )чисто(?= |$)|знешкодж|обезвред|нейтраліз|нейтрализ|подавлен|придушен|заглушен/);
// «1 збит, 1 продовжує рух…», «зник з радарів, можливий повторний захід», «пропал из виду, продолжает движение» — ціль ще летить, це не завершення
const CONT = nre(/продовж|продолжа|повторн|(?:^| )ще (?:\d|одн|один|одна)|(?:^| )еще (?:\d|один|одна)|(?:^| )ещё|далі рух|дальше/);
// Влучання, наслідки, робота ППО — не показуємо: це допомагає коригувати удари.
const SKIP = nre(/прилит|прилет|влучан|влучил|попадан|вибух|взрыв|наслидк|загинул|загибл|погиб|постражд|пострада|поранен|ранен|пошкодж|повреж|(?:^| )ппо(?= |$)|(?:^| )пво(?= |$)|руйнув|зруйн|пожеж|пожар|горит|працюю?т наши|работают наши|наши працюю?т|наши работают|(?<!(?:^| )на)(?:^| )(?:вихид|выход|выходы|виходи|выходов|виходив(?! (?:на|в|у|з|до|над|через|за|к|по)(?= |$)))(?= |$)|артобстрил|артобстрел|обстрил|обстрел|артилер|артиллер|атакувал|атаковал|атакував|обстрилювал|обстреливал|зазнал|зазнав|отримал|получил/);
// Артобстріл, «працюють наші», «вихід» — увесь розділ не показуємо.
const SKIPSEC = nre(/працюю?т наши|работают наши|робота наших|работа наших|наши сили|наши силы|(?<!(?:^| )на)(?:^| )(?:вихид|выход|выходы|виходи|выходов|виходив(?! (?:на|в|у|з|до|над|через|за|к|по)(?= |$)))(?= |$)/);   // лише слово «вихід/выход», а не «виходить», «на виході»   // наші сили — ніколи не показуємо
// Артобстріл ворога — показуємо як зони небезпеки на рівні району/села (без точних місць і без влучань)
const ARTSEC = /артобстрил|артобстрел|обстрил|обстрел|артилер|артиллер|минометн|миномет|(?:^| )рсзв(?= |$)|(?:^| )град(?= |$)/;
// Підсумки за ніч/добу, статистика, новини про минулі події — це не активні загрози, повідомлення пропускається цілком.
const DIGEST = nre(/оперативна информаци|за минулу (?:нич|добу|ничь)|за минули|за добу|за ничь|за нич та ден|минулого дня|за вчора|статистик|пидсумк|итог|(?:^| )\d+ атак|зазнав\S* \d+|обстрили за|нич (?:у|в|на) \S+ (?:район|громад)\S* минул|(?:нич|доба|день|вечир) минул\S* (?:пид|неспок|спок|тривож|гучн)|пид (?:прицилом|обстрилами|ударами) перебувал|протягом (?:ноч|доби|дня|вечор)|впродовж (?:ноч|доби|дня)/);
const isDigest = (text, lines) => DIGEST.test(norm(text)) ||
  lines.filter(l => /^\W*\d+ ?(?:х )?(?:fpv|фпв|шахед|бпла|дрон|каб|ракет)/.test(norm(l)) || /^\W*\d+ (?:fpv|фпв)/i.test(l.replace(/^[^\p{L}\p{N}]+/u, ''))).length >= 2;
// Поради й звернення каналів («Не ігноруйте повідомлення про загрозу обстрілів…») — не загрози (porady.js). Без файлу карта працює, як раніше.
let PORADY = { advicePost: () => false, adviceLine: () => false, digestPost: () => false, newsPost: () => false }; try { PORADY = require('./porady'); } catch (e) { log('поради вимкнено:', e.message); }
// «🟠 11:18 Увага! Потенційна загроза застосування ворожої артилерії!» — попередження: обстрілу ще немає, але за історією 2026 у двох випадках із трьох
// він починається протягом години. Раніше карта такий допис пропускала («артилерія» з часом у рядку читалась як наслідки) і писала «СПОКІЙНО».
const POTEN = nre(/потенційн\S* загроз/), POT_KAB = nre(/(?:^| )(?:каб|фаб)(?= |$)|авіабомб/), DUEL = nre(/артдуел|артилерійськ\S* дуел/), POT_MIN = 60;
const VAGUE = nre(/сумижн|сумежн|по всьому району|по всему району|весь район/);
const DIRW = nre(/курс|напрям|в бик|у бик|в сторону|летит|летить|рухаеть|движет|прямуе|з боку|со сторон/);
const countOf = (nb, raw = '') => {
  if (/^\s*\d{1,2}\.\d{1,2}(?!\d)/.test(raw)) nb = nb.replace(/^\d{1,2} \d{1,2}(?= |$)/, '');   // «21.12 FPV на Марганець» — дата (з крапкою), а не «FPV ×12»; «10-15 шахедів» — не дата
  const rg = nb.match(/(?:^| )(\d{1,2}) (\d{1,2}) ?(?:х )?(?:шт )?(?:шахед|бпла|дрон|ракет|каб|fpv|фпв|мопед|геран|гербер|орлан|ланцет|мавик|молни|зала|zala|суперкам)/);
  if (rg && +rg[2] > +rg[1]) return Math.min(+rg[2], 99);   // «10-15 шахедів» — до 15
  const m = nb.match(/(?:^| )(\d{1,2}) ?(?:х )?(?:шт )?(?:шахед|бпла|дрон|ракет|каб|fpv|фпв|мопед|геран|гербер|орлан|ланцет|мавик|молни|зала|zala|суперкам)/) ||
    nb.match(/(?:шахед|бпла|дрон|ракет|каб|fpv|фпв|мопед)[а-я]* ?(?:х|x) ?(\d{1,2})(?= |$)/);
  return m ? Math.max(1, Math.min(+m[1], 99)) : 1;
};

// ---------- База місць з OpenStreetMap (населені пункти, вулиці, об'єкти, громади) ----------
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
// Запит до Overpass. Перевантажений сервер відповідає не JSON, а XML/HTML з помилкою — показуємо зрозуміло.
async function overpassJSON(ep, q) {
  const r = await fetch(ep, { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'application/x-www-form-urlencoded' },
    body: 'data=' + encodeURIComponent(q), signal: AbortSignal.timeout(240000) });
  const t = await r.text();
  if (!r.ok || t.trimStart()[0] === '<') {
    const why = (t.match(/<remark>\s*([\s\S]*?)\s*<\/remark>/) || t.match(/<strong[^>]*>([\s\S]*?)<\/strong>/) || [])[1];
    throw new Error('сервер OSM ' + new URL(ep).host + ' зайнятий' + (r.ok ? '' : ' (HTTP ' + r.status + ')') + (why ? ': ' + why.replace(/<[^>]+>/g, '').slice(0, 120) : ''));
  }
  const j = JSON.parse(t);
  if (j && j.remark && /timed out|timeout|error|out of memory|abort/i.test(j.remark)) throw new Error('сервер OSM ' + new URL(ep).host + ': ' + String(j.remark).slice(0, 120));   // неповна відповідь — не база
  return j;
}
// Кеш бази: файл на диску + копія в «Збережених» акаунта Telegram (диск безкоштовного Render стирається при кожному оновленні,
// а Overpass часто перевантажений — тож після перезапуску база береться з Telegram за кілька секунд).
const zlib = require('zlib'), POT = require('./potik');
const tgReady = () => { try { return !!TG.ok; } catch { return false; } };   // TG оголошено нижче — до ініціалізації звертання до нього кидає помилку
let startAt = 0;   // коли сервер почав приймати відвідувачів: до того за нього ще працює попередній, і Telegram теж за ним
const waitTG = ms => new Promise(r => { const t0 = Date.now(); const k = () => tgReady() || startAt && Date.now() - Math.max(t0, startAt) > ms ? r() : setTimeout(k, 500); k(); });
// Кеш у «Збережених» Telegram. Важливо розрізняти «файлу там немає» і «Telegram ще не підключився»:
// раніше обидва випадки давали null — і сервер після повільного старту генерував НОВИЙ ключ сповіщень та перезаписував
// ним старий (усі підписки мовчки переставали працювати), а журнали/номери перезаписувались порожніми.
// запис через тимчасовий файл і перейменування: зупинка посеред запису не лишає зіпсований файл
const writeAtomic = (file, data) => { const t = file + '.tmp' + process.pid; fs.writeFile(t, data, e => { if (!e) fs.rename(t, file, () => { }); }); };
const CACHE_STATE = {}, CACHE_MERGE = {}, CACHE_RETRY = new Map(), CACHE_GET = {}, CACHE_SUM = {};   // CACHE_SUM — відбиток того, що вже лежить у Telegram: те саме вдруге не надсилаємо
const cacheTag = file => '#zagrozy_cache ' + path.basename(file);
async function cacheFind(file) {   // пошуком, а не «останні 100 повідомлень» — старий файл міг опинитися глибше
  const tag = cacheTag(file);
  let ms = []; try { ms = await TG.client.getMessages('me', { search: tag, limit: 10 }); } catch { }
  let hit = (ms || []).filter(x => x.message === tag);
  if (!hit.length) hit = (await TG.client.getMessages('me', { limit: 300 })).filter(x => x.message === tag);   // пошук повернув інше — дивимось і останні 300
  return hit;
}
async function cacheGet(file) {
  const m = (await cacheFind(file)).find(x => x.media);
  if (!m) return null;
  return JSON.parse(zlib.gunzipSync(await TG.client.downloadMedia(m, {})).toString('utf8'));
}
function cacheLater(file) {   // Telegram ще не готовий — пробуємо відновити пізніше; доти не перезаписуємо збережене в Telegram
  if (CACHE_STATE[file] === 'unknown') return; CACHE_STATE[file] = 'unknown';
  const t = setInterval(async () => {
    if (!tgReady()) return;
    try { const o = await cacheGet(file); CACHE_STATE[file] = 'ok'; clearInterval(t);
      if (o) { writeAtomic(file, JSON.stringify(o)); log('кеш відновлено пізніше:', path.basename(file)); }
      if (CACHE_MERGE[file]) try { CACHE_MERGE[file](o); } catch (e) { log('кеш: злиття', path.basename(file), e.message); }
      if (CACHE_GET[file]) { const x = CACHE_GET[file](); if (x) writeCache(file, x); }   // зберегти злите (старе з Telegram + нове з цього запуску)
    } catch (e) { }
  }, 30000);
}
async function readCache(file, wait = 25000) {
  try { const o = JSON.parse(fs.readFileSync(file, 'utf8')); CACHE_STATE[file] = 'ok'; return o; } catch { }
  let noTG = false; try { noTG = !TG.session || !TG.lib; } catch { }   // TG оголошено нижче: на самому старті — просто чекаємо
  if (noTG) { CACHE_STATE[file] = 'ok'; return null; }   // режим без Telegram — копій там немає, не чекаємо
  try {
    await waitTG(wait); if (!tgReady()) { cacheLater(file); return undefined; }
    const o = await cacheGet(file); CACHE_STATE[file] = 'ok';
    if (!o) return null;
    writeAtomic(file, JSON.stringify(o));
    log('кеш з Telegram:', path.basename(file)); return o;
  } catch (e) { log('кеш з Telegram', file, e.message); cacheLater(file); return undefined; }
}
async function writeCache(file, o) {
  writeAtomic(file, JSON.stringify(o));
  if (CACHE_STATE[file] === 'unknown') {   // ще не знаємо, що збережено в Telegram — не затираємо; злите збережеться після відновлення
    if (!CACHE_GET[file]) { const fresh = !CACHE_RETRY.has(file); CACHE_RETRY.set(file, o); if (fresh) setTimeout(() => { const x = CACHE_RETRY.get(file); CACHE_RETRY.delete(file); if (x !== undefined) writeCache(file, x); }, 60000); }   // ціла база (OSM, межі) — запишемо, коли стане ясно
    return; }
  try {
    await waitTG(25000);
    if (!tgReady() || CACHE_STATE[file] === 'unknown') {   // Telegram зараз не готовий — не губимо збереження, пробуємо ще раз за хвилину (з найсвіжішими даними)
      const fresh = !CACHE_RETRY.has(file); CACHE_RETRY.set(file, o);
      if (fresh) setTimeout(() => { const x = CACHE_GET[file] ? CACHE_GET[file]() : CACHE_RETRY.get(file); CACHE_RETRY.delete(file); if (x !== undefined) writeCache(file, x); }, 60000);
      return;
    }
    if (CACHE_RETRY.has(file)) CACHE_RETRY.set(file, o);
    const tag = cacheTag(file), json = JSON.stringify(o), sum = crypto.createHash('sha1').update(json).digest('hex'); if (CACHE_SUM[file] === sum) return true;
    const buf = zlib.gzipSync(json);
    const old = (await cacheFind(file)).map(x => x.id);
    const { CustomFile } = require('telegram/client/uploads');
    await TG.client.sendFile('me', { file: new CustomFile(path.basename(file) + '.gz', buf.length, '', buf), caption: tag, forceDocument: true });
    if (old.length) await TG.client.deleteMessages('me', old, { revoke: true });
    CACHE_SUM[file] = sum; log('кеш збережено в Telegram:', path.basename(file)); return true;
  } catch (e) { log('кеш у Telegram', file, e.message); }
}
const BB = `(${S},${W},${N},${E})`;
const OQ = `[out:json][timeout:180];(
node["place"~"^(city|town|village|hamlet|suburb|quarter|neighbourhood|locality|isolated_dwelling)$"]${BB};
way["highway"]["name"]${BB};
nwr["amenity"~"^(hospital|clinic|school|college|university|kindergarten|marketplace|bus_station|townhall|police|fire_station|place_of_worship|fuel|cinema|theatre|community_centre|post_office)$"]["name"]${BB};
nwr["landuse"="industrial"]["name"]${BB};
nwr["man_made"~"^(works|water_tower|pier)$"]["name"]${BB};
nwr["leisure"~"^(park|stadium)$"]["name"]${BB};
nwr["railway"~"^(station|halt)$"]["name"]${BB};
nwr["shop"]["name"]${BB};
nwr["landuse"~"^(cemetery|farmyard)$"]${BB};
nwr["amenity"~"^(grave_yard|rescue_station)$"]${BB};
nwr["man_made"~"^(pumping_station|water_works|wastewater_plant)$"]${BB};
nwr["natural"="beach"]${BB};
nwr["emergency"~"^(water_rescue|lifeguard_base|lifeguard)$"]${BB};
nwr["power"="plant"]["name"]${BB};
relation["boundary"="administrative"]["admin_level"~"^(6|7|8|9)$"]${BB};
);out tags center qt;`;
const OSM_SMALL = (() => {
  const body = OQ.slice(OQ.indexOf('(') + 2, OQ.lastIndexOf(');out')).trim().split('\n');
  const wrap = ls => `[out:json][timeout:90];(\n${ls.join('\n')}\n);out tags center qt;`;
  const places = body.filter(l => /^node\["place"|^relation\["boundary"/.test(l)), roads = body.filter(l => /^way\["highway"/.test(l));
  const rest = body.filter(l => !places.includes(l) && !roads.includes(l));
  return [['населені пункти', wrap(places), true], ['вулиці', wrap(roads), false],
    ...rest.map((l, i) => ["об'єкти " + (i + 1) + '/' + rest.length, wrap([l]), false])];
})();
// Та сама база трьома меншими запитами: перевантажений Overpass охочіше віддає маленькі. Населені пункти — першими.
const OQ_PARTS = (() => {
  const body = OQ.slice(OQ.indexOf('(') + 2, OQ.lastIndexOf(');out')).trim().split('\n');
  const wrap = ls => `[out:json][timeout:120];(\n${ls.join('\n')}\n);out tags center qt;`;
  return [wrap(body.filter(l => /^node\["place"|^relation\["boundary"/.test(l))), wrap(body.filter(l => /^way\["highway"/.test(l))),
    wrap(body.filter(l => !/^node\["place"|^relation\["boundary"|^way\["highway"/.test(l)))];
})();
const NAMEKEYS = ['name', 'name:uk', 'name:ru', 'old_name', 'old_name:uk', 'old_name:ru', 'alt_name', 'alt_name:uk', 'alt_name:ru', 'loc_name', 'short_name', 'official_name'];
const namesOf = tg => [...new Set(NAMEKEYS.flatMap(k => String(tg[k] || '').split(';')).map(s => s.trim()).filter(Boolean))];
// Об'єкти без назви отримують загальну: «кладовище», «ферма», «пляж», «насосна»…
const GENERIC = tg => tg.landuse === 'cemetery' || tg.amenity === 'grave_yard' ? 'кладовище' : tg.landuse === 'farmyard' ? 'ферма' :
  tg.natural === 'beach' ? 'пляж' : /pumping_station|water_works/.test(tg.man_made || '') ? 'насосна' : tg.man_made === 'wastewater_plant' ? 'очисні' :
  tg.amenity === 'rescue_station' || /lifeguard|water_rescue/.test(tg.emergency || '') ? 'рятувальна станція' : null;
const PRANK = { city: 5, town: 4, village: 3, hamlet: 2, suburb: 2, quarter: 2, neighbourhood: 2, locality: 1, isolated_dwelling: 1 };
const GZFILE = path.join(DIR, 'gazetteer.json');

function extract(els) {
  const g = { at: Date.now(), bb: BB, places: [], streets: [], pois: [], admins: [] };
  for (const e of els || []) {
    const tg = e.tags || {}, lat = e.lat ?? (e.center && e.center.lat), lon = e.lon ?? (e.center && e.center.lon);
    if (lat == null || lon == null) continue;
    const gen = GENERIC(tg), n = namesOf(tg); if (gen) n.push(gen); if (!n.length) continue;
    const o = { name: tg['name:uk'] || tg.name || n[0], n, g: !!gen && !tg.name, lat: +(+lat).toFixed(5), lon: +(+lon).toFixed(5) };
    if (tg.place && PRANK[tg.place]) g.places.push({ ...o, r: PRANK[tg.place] });
    else if (tg.boundary === 'administrative') g.admins.push(o);
    else if (tg.highway) g.streets.push(o);
    else g.pois.push(o);
  }
  return g;
}

// Місця каналу (mistsia.csv): рядок допису дорівнює назві з таблиці — точка береться звідти, до будь-якого іншого розпізнавання
let MIS = require('./mistsia').create('', norm);
try { MIS = require('./mistsia').create(fs.readFileSync(path.join(__dirname, 'mistsia.csv'), 'utf8'), norm); if (MIS.bad.length) log('місця каналу: пропущено рядків', MIS.bad.length, MIS.bad.slice(0, 5).map(b => b.row + ' ' + b.a + ' — ' + b.why).join('; ')); }
catch (e) { log('місця каналу: таблиці немає —', e.message); }   // без неї — звичайне розпізнавання
let GZ = { places: [], towns: [], streets: [], pois: [], admins: [], points: [], aliases: [] };
let DEF = { name: loc.default || 'Нікополь', ...CENTER };
const gzInfo = { at: 0, err: null, places: 0, streets: 0, pois: 0 };
const AMB = new Set((loc.ambiguous || []).map(norm));

function compile(g) {
  lastG = g; g = mergeExtra(g);
  const places = (g.places || []).map(p => ({ kind: 'place', ...p, res: p.n.map(x => makeRe(x)).filter(Boolean), amb: AMB.has(norm(p.name)) }));
  for (const [name, v] of Object.entries(loc.fallback || {}))   // якщо OSM недоступний — хоча б великі міста
    if (!places.some(p => p.n.some(x => norm(x) === norm(name))))
      places.push({ kind: 'place', name, n: [name], lat: v[0], lon: v[1], r: 4, res: [makeRe(name)].filter(Boolean), amb: false });
  // ручне уточнення координат села (OSM ставить точку не там): «Іллінка»: [47.58, 34.65] — пересуваємо найближче село з такою назвою (≤ 10 км),
  // однойменні села деінде не чіпаємо
  for (const [name, v] of Object.entries(loc.placeFix || {})) {
    if (!Array.isArray(v) || v.length < 2) continue; const q = { lat: +v[0], lon: +v[1] }, nn = norm(name);
    const c = places.filter(p => p.n.some(x => norm(x) === nn)).sort((a, b) => km(a, q) - km(b, q))[0];
    if (c && km(c, q) <= 10) { c.lat = q.lat; c.lon = q.lon; c.fixed = true; }
    else places.push({ kind: 'place', name, n: [name], lat: q.lat, lon: q.lon, r: 1, res: [makeRe(name)].filter(Boolean), amb: AMB.has(nn), fixed: true });
  }
  // села з таблиці місць: точка та сама, що й у рядку каналу; центри громад не рухаємо — від них рахуються старти «від ЛБЗ»
  const centres = new Set(Object.values(loc.hromadas || {}).map(h => norm(h.centre || '')));
  for (const v of MIS.list) { if (!v.vill) continue; const nn = norm(v.label); if (centres.has(nn)) continue;
    const c = places.filter(p => p.r >= 2 && p.n.some(x => norm(x) === nn)).sort((a, b) => km(a, v) - km(b, v))[0]; if (c && !c.fixed && km(c, v) <= 5) { c.lat = v.lat; c.lon = v.lon; c.fixed = true; } }
  for (const [name, townName] of Object.entries(loc.near || {})) {
    const nn = norm(name), tn = norm(townName);
    const town = places.find(p => p.r >= 3 && p.n.some(x => norm(x) === tn));
    if (!town) continue;
    const same = places.filter(p => p.n.some(x => norm(x) === nn));
    const inside = same.filter(p => km(p, town) < 12);
    for (const p of same) if (!inside.includes(p)) places.splice(places.indexOf(p), 1);
    for (const p of inside) { p.r = Math.min(p.r, 2); p.name = name + ', ' + town.name; }
    if (!inside.length) places.push({ kind: 'place', name: name + ', ' + town.name, n: [name], lat: town.lat, lon: town.lon, r: 2, res: [makeRe(name)].filter(Boolean), amb: false, approx: true });
  }
  const towns = places.filter(p => p.r >= 3);
  const nearTown = p => { let b = null, d = 1e9; for (const t of towns) { const x = km(p, t); if (x < d) { d = x; b = t; } } return b && d < 10 ? b : null; };
  const sm = new Map();
  for (const s of g.streets || []) {
    const cores = [...new Set(s.n.map(coreOf))].filter(c => c.replace(/ /g, '').length >= 5 && /[а-я]{4}/.test(c));
    if (!cores.length) continue;
    const town = nearTown(s), key = cores[0] + '|' + (town ? town.name : '');
    let x = sm.get(key);
    if (!x) sm.set(key, x = { name: s.name, cores: new Set(), la: 0, lo: 0, c: 0, town });
    cores.forEach(c => x.cores.add(c)); x.la += s.lat; x.lo += s.lon; x.c++;
  }
  const streets = [...sm.values()].map(x => ({ kind: 'street', name: x.name, lat: x.la / x.c, lon: x.lo / x.c, town: x.town,
    res: [...x.cores].map(c => ({ re: makeRe(c), multi: c.includes(' ') })).filter(o => o.re) }));
  const pois = (g.pois || []).map(p => ({ kind: 'poi', ...p, town: nearTown(p),
    toks: [...new Set(p.n.flatMap(x => toks(x)))],
    res: p.n.filter(x => norm(x).split(' ').length >= 2).map(x => makeRe(x)).filter(Boolean) }));
  const admins = (g.admins || []).map(a => ({ kind: 'admin', ...a, adj: a.n.map(x => norm(x).split(' ')[0]) }));
  // «СЕС | Нікополь»: [47.5, 34.4] — назва і (необов'язково) місто, щоб розрізняти однакові назви
  // «Назва | Місто»: місто/громада потрібні, щоб розрізняти однакові назви («СЕС», «Ферма»)
  const pt = (raw, lat, lon, extra) => { const [key, town] = raw.split('|').map(x => x.trim());
    return { kind: 'point', key, town: town || null, name: town ? key + ', ' + town : key, lat, lon, res: [makeRe(key, 2)].filter(Boolean), ...extra }; };
  const points = [
    ...Object.entries({ ...(loc.points || {}), ...(typeof USER !== 'undefined' ? uPoints() : {}) }).filter(([, v]) => Array.isArray(v)).map(([raw, v]) => pt(raw, +v[0], +v[1], { whole: (loc.wholeLine || []).includes(raw) || undefined, ...(/^траса /.test(raw) ? { accO: 'траса' } : {}) })),
    // приблизні точки: місце визначене за сусідніми місцями в дописах, а не з мапи — на карті показується як «приблизне місце»
    // «wholeLine»: коротка назва, яка береться лише як весь рядок («Північний», «р-н Північний»), а не «Північний ринок» чи «Північна вулиця»
    ...Object.entries(loc.approxPoints || {}).filter(([raw, v]) => Array.isArray(v) && !(loc.points || {})[raw]).map(([raw, v]) => pt(raw, +v[0], +v[1], { accO: 'приблизно', whole: (loc.wholeLine || []).includes(raw) || undefined })),
    // вивчена точка не перекриває місце, яке вже задано вручну (23.12: меморіал «Гармата» за координатами власника)
    ...(typeof LEARN !== 'undefined' ? Object.values(LEARN.auto || {}) : []).filter(a => !MIS.has(norm(a.name)) && !Object.keys({ ...(loc.points || {}), ...(loc.approxPoints || {}), ...(typeof USER !== 'undefined' ? uPoints() : {}) }).some(k => norm(k.split('|')[0]) === norm(a.name))).map(a => { const tw = GZ.towns && GZ.towns.length ? townAt([a.lat, a.lon]) || a.town : a.town; return pt(a.name + (tw ? ' | ' + tw : ''), a.lat, a.lon, { accO: 'навчено', src: 'навчено' }); }),   // місто — за координатами зараз («…, Нікополь», а не «…, Воля»)
    ...Object.entries(loc.areas || {}).filter(([, v]) => Array.isArray(v) && v.length).map(([raw, v]) =>   // район: центр меж
      pt(raw, v.reduce((a, p) => a + +p[0], 0) / v.length, v.reduce((a, p) => a + +p[1], 0) / v.length, { area: v })),
    ...Object.entries(loc.routes || {}).filter(([, v]) => Array.isArray(v) && v.length === 2).map(([raw, v]) =>  // траса: відрізок
      pt(raw, (+v[0][0] + +v[1][0]) / 2, (+v[0][1] + +v[1][1]) / 2, { seg: v.map(p => ({ lat: +p[0], lon: +p[1] })) })),
  ];
  const aliases = Object.entries({ ...(loc.aliases || {}), ...(typeof USER !== 'undefined' ? USER.aliases : {}) }).map(([k, target]) => ({ re: target === '@town' ? new RegExp('(?:^| )' + norm(k).split(' ').map(w => w + '(?:а|у|и|і|ом|ах)?').join(' ') + '(?= |$)') : makeRe(k, 2), target })).filter(a => a.re);   // «центр», але не «Центральна прохідна»; закороткий псевдонім («Б», «№4») — пропускаємо
  GZ = { places, towns, streets, pois, admins, points, aliases };
  const d = norm(loc.default || 'Нікополь');
  const dt = towns.find(t => t.n.some(x => norm(x) === d)) || points.find(p => norm(p.name) === d);
  if (dt) DEF = dt;
  Object.assign(gzInfo, { places: places.length, streets: streets.length, pois: pois.length });
  buildHroms();
  for (const p of posts.values()) p.dirty = true;
}

let gzTry = 0, bndTry = 0;
async function loadGazetteer(force) {
  let old = force ? lastG : null;   // повторне завантаження не повинно стирати вже наявні вулиці й об'єкти (і базу, залиту з телефону)
  if (!force) try {
    const g = old = await readCache(GZFILE, 120000);   // після перезапуску Telegram підключається довго — чекаємо кеш бази до 2 хв, щоб не лишитись без вулиць
    if (g && g.places.length) { compile(g); gzInfo.at = g.at; gzInfo.err = null; log('база з кешу:', gzInfo.places, 'н.п.,', gzInfo.streets, 'вулиць');
      if (Date.now() - g.at < 7 * 864e5 && g.bb === BB) return; }   // район змінився — завантажити базу наново
  } catch { }
  // частинами: населені пункти → вулиці → об'єкти; кожну частину пробуємо на всіх серверах
  const els = [], got = []; let lastErr = '';
  for (let i = 0; i < OQ_PARTS.length; i++) {
    for (const ep of OVERPASS) {
      try {
        log('завантажую базу OSM, частина', i + 1, ep);
        els.push(...((await overpassJSON(ep, OQ_PARTS[i])).elements || [])); got.push(i);
        break;
      } catch (e) { lastErr = e.message; log('overpass', ep, e.message); }
    }
    if (i === 0 && !got.includes(0)) break;            // без населених пунктів далі немає сенсу
    if (got.length && ((!old && !(GZ.places && GZ.places.length > 50)) || got.length === OQ_PARTS.length)) {   // показати те, що вже є, не чекаючи решти — лише коли бази ще немає зовсім
      const g = extract(els);
      if (g.places.length) { compile(g); gzInfo.at = g.at; gzInfo.err = got.length < i + 1 ? 'частина бази не завантажилась: ' + lastErr : null; }
    }
  }
  if (got.length === OQ_PARTS.length) {
    const g = extract(els); writeCache(GZFILE, g); gzInfo.err = null; gzTry = 0;
    log('база OSM:', gzInfo.places, 'н.п.,', gzInfo.streets, 'вулиць,', gzInfo.pois, "об'єктів");
    return;
  }
  if (old && got.includes(0) && got.length < OQ_PARTS.length) {   // нові села (ширший район) — одразу, а вулиці й об'єкти поки зі старого кешу
    const g = extract(els), m = { ...old, at: old.at, places: g.places.length ? g.places : old.places, admins: g.admins.length ? g.admins : old.admins };
    if (!got.includes(1)) m.streets = old.streets || []; else m.streets = g.streets;
    if (!got.includes(2)) m.pois = old.pois || []; else m.pois = g.pois;
    compile(m); gzInfo.err = 'частина бази зі старого кешу: ' + lastErr;
  }
  if (!old) gzInfo.err = (got.length ? 'завантажено частину бази; ' : '') + lastErr;
  gzTry = Math.min((gzTry || 1) * 2, 30);
  setTimeout(() => loadGazetteer(!!old), gzTry * 60000);   // повторити через 2, 4, 8… до 30 хв; кешу ще не було — спершу знову спробувати кеш у Telegram
}

// ---------- Додаткові бази (автоматично): GeoNames і Wikidata ----------
// Доповнюють OSM тим, чого в ньому немає (села, кладовища, пляжі, бухти, школи, храми…). Пріоритет: твої точки → OSM → GeoNames → Wikidata.
// Дублікати (та сама назва поруч) відкидаються. Оновлюються раз на тиждень, копія — у «Збережених» Telegram.
let lastG = null, EXTRA = null;
const XFILE = path.join(DIR, 'extra.json');
const xInfo = { geonames: null, wikidata: null, err: {} };
const CYR = /[а-яіїєґё]/i, UKR = /[іїєґ]/i;
function mergeExtra(g) {
  if (!EXTRA || !g) return g;
  const out = { ...g, places: [...(g.places || [])], pois: [...(g.pois || [])] };
  const idx = new Map();
  const add = o => { for (const x of o.n) { const k = norm(x); if (!idx.has(k)) idx.set(k, []); idx.get(k).push(o); } };
  out.places.forEach(add); out.pois.forEach(add);
  const dup = (o, lim) => o.n.some(x => (idx.get(norm(x)) || []).some(y => km(y, o) < lim));
  for (const p of EXTRA.places) if (!dup(p, 2.5)) { out.places.push(p); add(p); }
  for (const p of EXTRA.pois) if (!dup(p, 0.5)) { out.pois.push(p); add(p); }
  return out;
}
function unzipEntry(buf, want) {
  const e = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); if (e < 0) throw new Error('не zip');
  let p = buf.readUInt32LE(e + 16); const n = buf.readUInt16LE(e + 10);
  for (let i = 0; i < n; i++) {
    const meth = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), fl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lh = buf.readUInt32LE(p + 42);
    const fn = buf.toString('utf8', p + 46, p + 46 + fl);
    if (fn === want) { const d = buf.subarray(lh + 30 + buf.readUInt16LE(lh + 26) + buf.readUInt16LE(lh + 28)).subarray(0, cs); return meth === 8 ? zlib.inflateRawSync(d) : d; }
    p += 46 + fl + xl + cl;
  }
  throw new Error('у архіві немає ' + want);
}
const inArea = (lat, lon) => lat >= S && lat <= N && lon >= W && lon <= E;
function cyrNames(name, alt) {
  const all = [name, ...String(alt || '').split(',')].map(x => x.trim()).filter(x => x && CYR.test(x) && x.length <= 60);
  const uniq = [...new Set(all)];
  uniq.sort((a, b) => UKR.test(b) - UKR.test(a));   // українська назва — першою
  return uniq.slice(0, 8);
}
async function fetchGeoNames() {
  const r = await fetch('https://download.geonames.org/export/dump/UA.zip', { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(180000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const txt = unzipEntry(Buffer.from(await r.arrayBuffer()), 'UA.txt').toString('utf8');
  const places = [], pois = [];
  for (const line of txt.split('\n')) {
    const c = line.split('\t'); if (c.length < 15) continue;
    const lat = +c[4], lon = +c[5]; if (!inArea(lat, lon)) continue;
    const fc = c[6], code = c[7], pop = +c[14] || 0;
    if (fc === 'A' || /^(PPLH|PPLQ|PPLW|ADM)/.test(code)) continue;
    const n = cyrNames(c[1], c[3]); if (!n.length) continue;
    const o = { name: n[0], n, lat: +lat.toFixed(5), lon: +lon.toFixed(5), src: 'GeoNames' };
    if (fc === 'P') places.push({ ...o, r: code === 'PPLX' ? 2 : pop >= 50000 ? 5 : pop >= 10000 ? 4 : 3 });
    else {
      const gen = code === 'CMTY' ? 'кладовище' : code === 'BCH' || code === 'BCHS' ? 'пляж' : code === 'FRM' ? 'ферма' : null;
      if (gen && !o.n.includes(gen)) o.n.push(gen);
      pois.push(o);
    }
  }
  return { places, pois };
}
async function fetchWikidata() {
  const q = `SELECT ?item ?lat ?lon ?uk ?ru ?settl WHERE {
 SERVICE wikibase:box { ?item wdt:P625 ?loc . bd:serviceParam wikibase:cornerSouthWest "Point(${W} ${S})"^^geo:wktLiteral . bd:serviceParam wikibase:cornerNorthEast "Point(${E} ${N})"^^geo:wktLiteral . }
 BIND(geof:latitude(?loc) AS ?lat) BIND(geof:longitude(?loc) AS ?lon)
 OPTIONAL { ?item rdfs:label ?uk FILTER(lang(?uk) = "uk") } OPTIONAL { ?item rdfs:label ?ru FILTER(lang(?ru) = "ru") }
 OPTIONAL { ?item wdt:P31 ?t . ?t wdt:P279* wd:Q486972 . BIND(1 AS ?settl) } } LIMIT 20000`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers: { 'user-agent': UA + ' (zagrozy-map)', accept: 'application/sparql-results+json' }, signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const by = new Map();
  for (const b of (await r.json()).results.bindings) {
    const id = b.item.value, o = by.get(id) || { n: [], lat: +b.lat.value, lon: +b.lon.value, settl: false };
    for (const k of ['uk', 'ru']) if (b[k] && CYR.test(b[k].value) && !o.n.includes(b[k].value)) o.n.push(b[k].value);
    if (b.settl) o.settl = true; by.set(id, o);
  }
  const places = [], pois = [];
  for (const o of by.values()) {
    if (!o.n.length || !inArea(o.lat, o.lon) || /громада|район|область|рада$/i.test(o.n[0])) continue;
    o.n.sort((a, b) => UKR.test(b) - UKR.test(a));
    const x = { name: o.n[0], n: o.n, lat: +o.lat.toFixed(5), lon: +o.lon.toFixed(5), src: 'Wikidata' };
    if (o.settl) places.push({ ...x, r: 3 }); else pois.push(x);
  }
  return { places, pois };
}
async function loadExtra(force) {
  if (!force) {
    const c = await readCache(XFILE);
    if (c && c.places) { EXTRA = c; Object.assign(xInfo, c.info || {}); compile(lastG || {}); for (const p of posts.values()) p.dirty = true; log('дод. бази з кешу:', c.places.length, 'н.п.,', c.pois.length, "об'єктів");
      if (Date.now() - c.at < 7 * 864e5) return; }
  }
  const parts = { geonames: fetchGeoNames, wikidata: fetchWikidata }, got = {};
  for (const [k, f] of Object.entries(parts)) {
    try { got[k] = await f(); xInfo[k] = { places: got[k].places.length, pois: got[k].pois.length, at: Date.now() }; delete xInfo.err[k]; }
    catch (e) { xInfo.err[k] = e.message; log('дод. база', k, e.message); }
  }
  if (!Object.keys(got).length) return setTimeout(() => loadExtra(true), 30 * 60000);
  const prev = EXTRA || { places: [], pois: [] };
  const pick = (k, f) => got[k] ? got[k][f] : prev[f].filter(x => x.src === (k === 'geonames' ? 'GeoNames' : 'Wikidata'));
  EXTRA = { at: Date.now(), places: [...pick('geonames', 'places'), ...pick('wikidata', 'places')], pois: [...pick('geonames', 'pois'), ...pick('wikidata', 'pois')],
    info: { geonames: xInfo.geonames, wikidata: xInfo.wikidata } };
  writeCache(XFILE, EXTRA);
  compile(lastG || {}); for (const p of posts.values()) p.dirty = true;
  log('дод. бази:', EXTRA.places.length, 'н.п.,', EXTRA.pois.length, "об'єктів");
  if (Object.keys(got).length < 2) setTimeout(() => loadExtra(true), 60 * 60000);
}

// ---------- Громади: склад (local.json, з decentralization.gov.ua) і межі (OpenStreetMap) ----------
const BQ = `[out:json][timeout:240];relation["boundary"="administrative"]["name"~"громада"]${BB};out geom;`;
const BFILE = path.join(DIR, 'boundaries.json');
let BND = [], HROMS = [], curHroms = new Set();
// точка всередині межі (метод променя; порядок відрізків межі не важливий)
function pip(pt, lines) {
  let inside = false;
  for (const ln of lines) for (let i = 1; i < ln.length; i++) {
    const [y1, x1] = ln[i - 1], [y2, x2] = ln[i];
    if ((y1 > pt.lat) !== (y2 > pt.lat) && pt.lon < (x2 - x1) * (pt.lat - y1) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}
function buildHroms() {
  const list = Object.entries(loc.hromadas || {}).map(([label, v]) => {
    const m = norm(label).match(/^([а-я]+) (мтг|стг|сгт|тг|сг)/);
    const adj = m ? m[1] : norm(label).split(' ')[0];
    return { key: label, label, adj, adjs: [adj, ...(v.aka || []).map(x => norm(x).split(' ')[0])], kind: m ? hrKind(m[2]) : '', centreName: v.centre,
      members: new Set((v.settlements || []).map(norm)) };
  });
  for (const h of list) {
    const b = BND.find(x => x.n.some(y => { const ny = norm(y);
      return ny.slice(0, 6) === h.adj.slice(0, 6) && (h.kind === 'm' ? /миска/.test(ny) : h.kind === 's' ? /селищна|силска/.test(ny) : true); }));
    h.lines = b ? b.lines : null;
    const cands = GZ.places.filter(p => p.r >= 2 && p.n.some(x => norm(x) === norm(h.centreName || '')));
    const fit = p => h.kind === 'm' ? p.r >= 4 : h.kind === 's' ? p.r === 3 || p.r === 4 : true;   // МТГ — місто, СТГ — село/селище
    const own = (loc.hromadas || {})[h.key] || {};
    if (Array.isArray(own.centreLL)) h.centre = { name: h.centreName, n: [h.centreName], lat: +own.centreLL[0], lon: +own.centreLL[1], r: 3 };
    else h.centre = (h.lines && cands.find(p => pip(p, h.lines))) || cands.sort((a, b) => fit(b) - fit(a))[0] || null;
    if (!h.centre) {   // центр не знайдено за назвою — середина сіл громади, які є в базі
      const mem = GZ.places.filter(p => p.r >= 3 && p.n.some(x => h.members.has(norm(x))) && km(p, DEF) < 60);
      if (mem.length >= 1) h.centre = { name: h.centreName || h.label, n: [h.centreName || h.label], r: 3,
        lat: mem.reduce((a, q) => a + q.lat, 0) / mem.length, lon: mem.reduce((a, q) => a + q.lon, 0) / mem.length };
    }
    if (!h.centre && h.centreName) try {   // бази OSM ще немає — центр громади з пошуку Nominatim
      const g = GEO[norm(h.centreName)];
      if (g && g.lat != null) h.centre = { name: h.centreName, n: [h.centreName], lat: g.lat, lon: g.lon, r: h.kind === 'm' ? 4 : 3 };
      else geocodeLater(norm(h.centreName), h.centreName, { settl: true });
    } catch { }
    if (!h.centre && h.lines) { const all = h.lines.flat(); h.centre = { name: h.label, lat: all.reduce((a, q) => a + q[0], 0) / all.length, lon: all.reduce((a, q) => a + q[1], 0) / all.length, r: 3 }; }
  }
  HROMS = list; gzInfo.hroms = list.filter(h => h.lines).length;
  for (const h of list) {
    if (!h.centreName || !h.centre || GZ.places.some(p => p.n.some(x => norm(x) === norm(h.centreName)))) continue;
    const vp = { kind: 'place', name: h.centreName, n: [h.centreName], lat: h.centre.lat, lon: h.centre.lon, r: h.kind === 'm' ? 4 : 3,
      res: [makeRe(h.centreName)].filter(Boolean), amb: false, accO: 'центр громади (приблизно)', hrom: h.key };
    GZ.places.push(vp); if (vp.r >= 3) GZ.towns.push(vp);
  }
  // до якої громади належить кожен населений пункт: спершу за межею, інакше за офіційним складом (найближча до центру громади)
  for (const p of GZ.places) {
    const inB = HROMS.find(h => h.lines && pip(p, h.lines));
    if (inB) { p.hrom = inB.key; continue; }
    const byList = HROMS.filter(h => h.centre && p.n.some(x => h.members.has(norm(x))) && km(p, h.centre) < 40).sort((a, b) => km(p, a.centre) - km(p, b.centre))[0];
    p.hrom = byList ? byList.key : null;
  }
}
function setBoundaries(els) {
  const list = els.filter(e => e.tags && e.tags.name).map(e => ({ name: e.tags['name:uk'] || e.tags.name, n: namesOf(e.tags),
    lines: (e.members || []).filter(m => m.type === 'way' && m.geometry && m.role !== 'inner')
      .map(m => m.geometry.filter((q, i, a) => i % 2 === 0 || i === a.length - 1).map(q => [+q.lat.toFixed(5), +q.lon.toFixed(5)])) }))
    .filter(x => x.lines.length);
  if (!list.length) throw new Error('порожня відповідь');
  BND = list; writeCache(BFILE, { at: Date.now(), bb: BB, list });
  buildHroms(); for (const p of posts.values()) p.dirty = true;
  gzInfo.hroms = HROMS.filter(h => h.lines).length; gzInfo.bndErr = null; log('межі громад:', list.length);
  return list.length;
}
async function loadBoundaries(force) {
  if (!force) try {
    const b = await readCache(BFILE);
    if (b && b.list.length) { BND = b.list; buildHroms(); for (const p of posts.values()) p.dirty = true; log('межі громад з кешу:', BND.length);
      if (b.bb === BB && b.list.length >= Object.keys(loc.hromadas || {}).length) return; }   // неповні межі (таймаут OSM) — довантажуємо, а не тримаємо назавжди
  } catch { }
  for (const ep of OVERPASS) {
    try {
      setBoundaries((await overpassJSON(ep, BQ)).elements || []);
      return;
    } catch (e) { gzInfo.bndErr = e.message; log('межі громад', ep, e.message); }
  }
  bndTry = Math.min((bndTry || 1) * 2, 30);
  setTimeout(() => loadBoundaries(true), bndTry * 60000);
}

// ---------- Колишнє Каховське водосховище: звідки заходять дрони ----------
// Лінія русла Дніпра береться з OpenStreetMap; її можна замінити своєю в local.json ("reservoir": [[ш, д], …]).
const RQ = `[out:json][timeout:120];way["waterway"="river"]["name"~"Дніпро|Днепр|Dnipro|Dnieper"]${BB};out geom;`;
const RFILE = path.join(DIR, 'river.json');
let RIVER = Array.isArray(loc.reservoir) && loc.reservoir.length > 1 ? [loc.reservoir.map(q => [+q[0], +q[1]])] : [];
function nearestOnRiver(p) {
  let best = null;
  for (const ln of RIVER) for (let i = 1; i < ln.length; i++) {
    const a = { lat: ln[i - 1][0], lon: ln[i - 1][1] }, b = { lat: ln[i][0], lon: ln[i][1] };
    const kx = Math.cos(a.lat * R), dx = (b.lon - a.lon) * kx, dy = b.lat - a.lat;
    let u = ((p.lon - a.lon) * kx * dx + (p.lat - a.lat) * dy) / (dx * dx + dy * dy || 1); u = Math.max(0, Math.min(1, u));
    const q = { lat: a.lat + dy * u, lon: a.lon + (b.lon - a.lon) * u }; q.d = km(p, q);
    if (!best || q.d < best.d) best = q;
  }
  return best;
}
async function loadRiver(force) {
  if (Array.isArray(loc.reservoir) && loc.reservoir.length > 1) return;
  if (!force) try { const r = JSON.parse(fs.readFileSync(RFILE, 'utf8')); if (r.lines && r.lines.length) { RIVER = r.lines; log('русло з кешу'); return; } } catch { }
  for (const ep of OVERPASS) {
    try {
      const r = await fetch(ep, { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(RQ), signal: AbortSignal.timeout(180000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const lines = ((await r.json()).elements || []).filter(e => e.geometry).map(e => e.geometry.map(q => [+q.lat.toFixed(5), +q.lon.toFixed(5)]));
      if (!lines.length) throw new Error('порожня відповідь');
      RIVER = lines; gzInfo.river = 'OpenStreetMap'; fs.writeFile(RFILE, JSON.stringify({ at: Date.now(), lines }), () => { });
      for (const p of posts.values()) p.dirty = true; log('русло Дніпра:', lines.length, 'ліній'); return;
    } catch (e) { log('русло', ep, e.message); }
  }
  setTimeout(() => loadRiver(true), 10 * 60000);
}
// Перша точка загрози, названа лише громадою / містом / селом біля води, ставиться навпроти — над водосховищем.

gzInfo.river = RIVER.length ? (Array.isArray(loc.reservoir) ? 'своя лінія з налаштувань' : 'OpenStreetMap') : 'немає';
// Точка над колишнім водосховищем навпроти місця p. Найточніше — південна межа громади (вона йде серединою водосховища,
// там межа з Запорізькою областю): найпівденніша точка межі на тій самій довготі. Запасний варіант — лінія з налаштувань.
// На заході (Грушівка, Мар'янське, Нововоронцовка) колишнє водосховище дуже широке, середина — за 10–15 км від берега.
// Там дрон з'являється над водою не далі ~5 км від названого місця, а не посеред водосховища.
// Лінія фронту (ЛБЗ) з налаштувань — у межах району. FPV і «мавіки» летять з лівого берега, тож їхній старт —
// точка на ЛБЗ навпроти громади/місця, а не середина водосховища.
const frontSegs = () => { const out = []; const L = loc.front && Array.isArray(loc.front.lines) ? loc.front.lines : [];
  for (const ln of L) for (let i = 1; i < ln.length; i++) { const a = ln[i - 1], b = ln[i];
    if (Math.max(a[0], b[0]) < 47.2 || Math.min(a[0], b[0]) > 47.95 || Math.max(a[1], b[1]) < 33.5 || Math.min(a[1], b[1]) > 35.1) continue; out.push([a, b]); }
  return out; };
let FRONT_SEGS = frontSegs();
const FRONT_START = { fpv: 1, mavic: 1 };
function frontNear(q, maxKm = 15) {
  if (!FRONT_SEGS.length || !q) return null;
  // рівно на південь від місця — найближчий перетин меридіана з ЛБЗ (так різні місця мають різні старти, а не одну вершину лінії)
  let sb = null;
  for (const [a, b] of FRONT_SEGS) { if ((a[1] - q.lon) * (b[1] - q.lon) > 0 || a[1] === b[1]) continue;
    const f = (q.lon - a[1]) / (b[1] - a[1]), lat = a[0] + (b[0] - a[0]) * f;
    if (lat < q.lat - 0.003 && (!sb || lat > sb.lat)) sb = { lat, lon: q.lon }; }
  if (sb && km(sb, q) <= maxKm) return { ...sb, lbz: true };
  const c = Math.cos(q.lat * R); let best = null, bd = 1e9;
  for (const [a, b] of FRONT_SEGS) { const ax = (a[1] - q.lon) * c, ay = a[0] - q.lat, bx = (b[1] - q.lon) * c, by = b[0] - q.lat, dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const t = L2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L2)) : 0, x = ax + dx * t, y = ay + dy * t, d = Math.hypot(x, y);
    if (d < bd) { bd = d; best = { lat: q.lat + y, lon: q.lon + x / c }; } }
  if (!best || km(best, q) > maxKm || best.lat > q.lat + 0.01) return null;   // ЛБЗ має бути з боку лівого берега (південніше), не в тилу
  return { ...best, lbz: true };
}
// Старт загрози біля води: для FPV — на ЛБЗ навпроти місця, для решти — над водосховищем
function startPoint(type, q, hromKey) { return (FRONT_START[type] && frontNear(q)) || waterOpposite(q, hromKey); }
const oppLabel = w => w && w.lbz ? ' — від ЛБЗ навпроти: ' : ' — над водосховищем навпроти: ';
function waterOpposite(p, hromKey) {
  const w = waterOpposite0(p, hromKey); if (!w || p.lon >= 34.05) return w;   // східніше (Покров, Горняк) — як і раніше
  const d = km(p, w); if (d <= 6) return w;
  const f = 5 / d; return { lat: p.lat + (w.lat - p.lat) * f, lon: p.lon + (w.lon - p.lon) * f };
}
function waterOpposite0(p, hromKey) {
  // спершу — середина колишнього водосховища навпроти місця (лінія з налаштувань): так старт справді над водою,
  // а не на набережній, і для різних місць він різний
  for (const ln of RIVER) for (let i = 1; i < ln.length; i++) {   // точка лінії на тій самій довготі — рівно на південь від місця
    const [a0, a1] = [ln[i - 1], ln[i]];
    if (Math.abs(a1[0] - a0[0]) > Math.abs(a1[1] - a0[1]) * Math.cos(a0[0] * R)) continue;   // відрізок «північ–південь» — нижче
    if ((a0[1] - p.lon) * (a1[1] - p.lon) > 0 || a0[1] === a1[1]) continue;
    const f = (p.lon - a0[1]) / (a1[1] - a0[1]), lat = a0[0] + (a1[0] - a0[0]) * f;
    if (lat < p.lat - 0.005 && p.lat - lat < 0.15) return { lat, lon: p.lon };
  }
  for (const ln of RIVER) for (let i = 1; i < ln.length; i++) {   // там, де водосховище йде на південь (Нововоронцовка, Осокорівка) — рівно на схід
    const [a0, a1] = [ln[i - 1], ln[i]];
    if (Math.abs(a1[0] - a0[0]) <= Math.abs(a1[1] - a0[1]) * Math.cos(a0[0] * R)) continue;
    if ((a0[0] - p.lat) * (a1[0] - p.lat) > 0) continue;
    const f = (p.lat - a0[0]) / (a1[0] - a0[0]), lon = a0[1] + (a1[1] - a0[1]) * f;
    if (lon > p.lon + 0.007 && lon - p.lon < 0.3) return { lat: p.lat, lon };
  }
  for (const ln of RIVER) {   // місце за краєм лінії — рівно на південь, на широті найближчого кінця (лише якщо край іде зі сходу на захід)
    const ends = [ln[0], ln[ln.length - 1]], e0 = ends.sort((a, b) => Math.abs(a[1] - p.lon) - Math.abs(b[1] - p.lon))[0];
    const nb = e0 === ln[0] ? ln[1] : ln[ln.length - 2];
    if (!nb || Math.abs(nb[0] - e0[0]) > Math.abs(nb[1] - e0[1]) * Math.cos(e0[0] * R)) continue;
    const out = p.lon < Math.min(ln[0][1], ln[ln.length - 1][1]) || p.lon > Math.max(ln[0][1], ln[ln.length - 1][1]);
    if (out && Math.abs(e0[1] - p.lon) < 0.15 && e0[0] < p.lat - 0.005 && p.lat - e0[0] < 0.15) return { lat: e0[0], lon: p.lon };
  }
  const q0 = RIVER.length ? nearestOnRiver(p) : null;
  if (q0 && q0.d <= (loc.reservoirKm || 15) && q0.lat < p.lat - 0.005) return { lat: q0.lat, lon: q0.lon };
  const h = HROMS.find(x => x.lines && (x.key === hromKey || (!hromKey && pip(p, x.lines))));
  if (h) {
    const vs = h.lines.flat().map(v => ({ lat: v[0], lon: v[1] }));
    for (const w of [0.03, 0.06, 0.12]) {
      const near = vs.filter(v => Math.abs(v.lon - p.lon) < w && v.lat < p.lat - 0.005);
      if (!near.length) continue;
      const sv = near.reduce((a, b) => b.lat < a.lat ? b : a);
      if (km(sv, p) > 30) break;
      return { lat: sv.lat - 0.006, lon: sv.lon };   // трохи південніше межі — у воду, а не на берег
    }
  }
  const q = nearestOnRiver(p);
  return q && q.d <= (loc.reservoirKm || 15) ? { lat: q.lat, lon: q.lon } : null;
}
// Початок загрози біля води:
//  • прибережний район/місце (Новопавлівка, Стара частина, Пляжі…) — дрон з'являється над водою навпроти саме цього району;
//  • лише громада / місто / село прибережної громади — над водою навпроти нього.
const FROM_WATER = { fpv: 1, mavic: 1, molniya: 1, lancet: 1, orlan: 1, zala: 1, supercam: 1, recon: 1, uav: 1, drone: 1, other: 1 }, WHOLE = ['громада', 'місто', 'село', 'центр'];
function startOverWater(tr) {
  const p = tr.pts[0];
  if (!p || !FROM_WATER[tr.type] || (!RIVER.length && !HROMS.some(h => h.lines))) return;
  const RA = (loc.riversideAreas || []).map(norm);
  const isRA = q => q && q.acc !== 'водосховище' && RA.some(k => norm(q.label).startsWith(k));
  const ai = tr.pts.slice(0, 3).findIndex(isRA), anchor = ai >= 0 ? tr.pts[ai] : null;
  const RS = new Set((loc.riverside || []).map(norm));
  const wholeRiverside = WHOLE.includes(p.acc) && (!RS.size || (p.hrom && RS.has(norm(p.hrom))));
  if (anchor && (ai === 0 || wholeRiverside)) {
    const w = startPoint(tr.type, anchor);
    if (!w) return;
    const name = anchor.label.split(',')[0]; delete w.lbz;
    if (ai === 0) tr.pts.unshift({ ...w, t: p.t - 1, label: oppLabel(startPoint(tr.type, anchor)).replace(/^ — /, '') + name, acc: 'водосховище' });
    else Object.assign(p, w, { label: p.label + oppLabel(startPoint(tr.type, anchor)) + name, acc: 'водосховище' });
    return;
  }
  if (!wholeRiverside) return;
  // Названо лише громаду/місто, але далі є конкретне місце — дрон з'являється над водою навпроти нього,
  // а не в одній і тій самій «середній» точці громади (інакше всі маршрути віялом з однієї точки і зиґзаґи).
  const firstReal = tr.pts.slice(1, 4).find(q => !['громада', 'місто', 'центр'].includes(q.acc) && q.acc !== 'водосховище' && !/^пошук/.test(q.acc));
  if (firstReal) {
    const w2 = startPoint(tr.type, firstReal, p.hrom);
    if (w2 && km(w2, firstReal) < (w2.lbz ? 15 : 8)) {
      const lb = oppLabel(w2); delete w2.lbz;
      Object.assign(p, w2, { label: p.label + lb + firstReal.label.split(',')[0], acc: 'водосховище' });
      return;
    }
  }
  // «Нікополь → Олексіївка»: дрон назвали над самим прибережним містом — старт над водою навпроти міста, а не в його центрі
  if (firstReal && p.acc === 'місто') { const w = startPoint(tr.type, p, p.hrom); if (w && km(w, p) < (w.lbz ? 15 : 8)) { const lb = w.lbz ? ' — від ЛБЗ' : ' — над водосховищем'; delete w.lbz; Object.assign(p, w, { label: p.label + lb, acc: 'водосховище' }); } return; }
  if (firstReal) return;   // перше місце далеко від води — звідки дрон з'явився, невідомо, тож не вигадуємо
  const w = startPoint(tr.type, p, p.hrom);
  // конкретне місце (село, вулиця) — лише якщо вода поруч (як і вище): «с. Виводове» за 17 км від водосховища не стає точкою над водою;
  // названа лише громада чи місто — як і раніше, старт над водою навпроти неї
  if (w && (['громада', 'місто', 'центр'].includes(p.acc) || km(w, p) < (w.lbz ? 15 : 8))) { const lb = w.lbz ? ' — від ЛБЗ' : ' — над водосховищем'; delete w.lbz; Object.assign(p, w, { label: p.label + lb, acc: 'водосховище' }); }
}

// ---------- Пошук місця в рядку ----------
const wordBefore = (t, i) => t.slice(0, i).trim().split(' ').pop() || '';
const wordAfter = (t, i, len) => t.slice(i + len).trim().split(' ')[0] || '';
const blank = (t, h) => t.slice(0, h.i) + ' '.repeat(h.len) + t.slice(h.i + h.len);
var NOLIT = false;   // для перевірки: true — вимкнути швидкий фільтр
// Покажчик за першими літерами: кожен шаблон починається з початку слова, тож перевіряємо лише ті назви, чий «обов'язковий шматок» починається як якесь слово рядка
const HIX = new WeakMap();
function hIndex(list) {
  let ix = HIX.get(list); if (ix) return ix;
  ix = { map: new Map(), always: [] };
  list.forEach((e, i) => {
    const keys = new Set(); let all = false;
    for (const x of e.res || []) { const re = x.re || x; if (!re.lit) { all = true; break; } keys.add(re.lit.slice(0, 3)); }
    if (all) ix.always.push(i); else for (const k of keys) { let a = ix.map.get(k); if (!a) ix.map.set(k, a = []); a.push(i); }
  });
  HIX.set(list, ix); return ix;
}
function hitsIn(t, list, accept) {
  const out = [];
  let idx = null;
  if (NOLIT !== true && list.length > 40) {
    const ix = hIndex(list), set = new Set(ix.always);
    for (const w of t.split(' ')) if (w) for (let n = 1; n <= 3 && n <= w.length; n++) { const a = ix.map.get(w.slice(0, n)); if (a) for (const i of a) set.add(i); }
    idx = [...set].sort((x, y) => x - y);
  }
  for (const e of idx ? idx.map(i => list[i]) : list) for (const x of e.res) {
    const re = x.re || x;
    if (re.lit && NOLIT !== true && !t.includes(re.lit)) continue;   // без цього шматка збігу точно немає — регулярний вираз не запускаємо
    const m = re.exec(t);
    if (!m) continue;
    const h = { e, i: m.index + (m[0][0] === ' ' ? 1 : 0), len: m[0].trim().length, multi: !!x.multi };
    if (!accept || accept(h)) { out.push(h); break; }
  }
  return out;
}
const close = (h, t) => { const w = t.slice(h.i, h.i + h.len); let b = 0;
  for (const x of h.e.n || [h.e.name]) { const nx = norm(x); let k = 0; while (k < nx.length && nx[k] === w[k]) k++; b = Math.max(b, k - Math.abs(nx.length - w.length) / 10); } return b; };
const rankHits = (hits, t) => hits.sort((a, b) => b.len - a.len || close(b, t) - close(a, t) || (b.e.r || 0) - (a.e.r || 0));
const noOverlap = (hits, t) => {
  const keep = [];
  for (const h of rankHits(hits, t))
    if (!keep.some(k => h.i < k.i + k.len && k.i < h.i + h.len)) keep.push(h);
  return keep;
};
// Слова для пошуку об'єктів: «СШ №16» = школа 16, «ЦРЛ» = лікарня, «кладбище» = кладовище…
const SYN = [[/^(школ|лице|лици|гимназ|сш$|зош$|нвк$|гимн)/, 'школ'], [/^(ликарн|больниц|црл$|лечебн|шпитал)/, 'ликарн'],
  [/^(кладовищ|кладбищ|цвинтар)/, 'кладов'], [/^(пляж)/, 'пляж'], [/^(насосн)/, 'насосн'], [/^(садоч|садик|дитсад|дс$|днз$)/, 'садоч'],
  [/^(ринок|рынок|базар)/, 'ринок'], [/^(вокзал|автовокзал|автостанц)/, 'вокзал'], [/^(рятувальн|спасательн)/, 'рятувальн']];
const STOPT = new Set(['прат', 'пат', 'тов', 'ват', 'зат', 'ооо', 'оао', 'пп', 'кп', 'комунальне', 'коммунальное', 'имени', 'имени', 'номер', 'ступенив', 'ступеней']);
const toks = s => norm(String(s).replace(/корп\S*\s*№?\s*\d+/gi, ' ')).split(' ')
  .filter(w => w && !STOPT.has(w)).map(w => { for (const [r, v] of SYN) if (r.test(w)) return v; return w; })
  .filter(w => /^\d+$/.test(w) || w.length >= 4).map(w => /^\d+$/.test(w) ? w : stem(w));
const accOf = p => p.accO ? p.accO : p.seg ? 'траса' : p.area ? 'район' : p.approx ? 'місто' : p.kind === 'street' ? 'вулиця' : p.kind === 'poi' ? "об'єкт" : p.kind === 'point' ? 'точка' :
  p.kind === 'admin' ? 'громада' : p.r >= 4 ? 'місто' : p.r === 3 ? 'село' : 'місцевість';
const mk = (p, label) => ({ lat: p.lat, lon: p.lon, acc: accOf(p), hrom: p.hrom || undefined, src: p.src || undefined,
  label: label || ((p.kind === 'street' || p.kind === 'poi') && p.town ? (p.g ? p.name[0].toUpperCase() + p.name.slice(1) : p.name) + ', ' + p.town.name : p.name) });

const PIX = new WeakMap();
function poiMatch(n, ctx) {
  const bt = toks(n), nn = norm(n);
  if (!bt.length || bt.every(b => /^\d+$/.test(b))) return null;
  if (/^(сади|садах|садів|садив|дачи|дачах|поле|поля|балка|база|бази)$/.test(nn)) return null;   // одне загальне слово — не «Дитячий садок №8» за 15 км
  const gardens = /(^| )(сади|садах|садив|садам)( |$)/.test(nn);
  const found = [];
  // покажчик за першими 3 літерами слів назви: збіг вимагає, щоб слово запиту і слово назви починались однаково
  const b0 = bt.find(b => !/^\d+$/.test(b));
  let pix = PIX.get(GZ.pois);
  if (!pix) { pix = new Map(); GZ.pois.forEach((p, i) => { for (const k of new Set(p.toks.filter(x => !/^\d+$/.test(x)).map(x => x.slice(0, 3)))) { let a = pix.get(k); if (!a) pix.set(k, a = []); a.push(i); } }); PIX.set(GZ.pois, pix); }
  const cand = NOLIT !== true && b0 && b0.length >= 3 ? (pix.get(b0.slice(0, 3)) || []).map(i => GZ.pois[i]) : GZ.pois;
  for (const p of cand) {
    if (gardens && p.n.some(x => /садок|дитсад|ясла|ясел/.test(norm(x)))) continue;   // «сади» — дачі, а не дитячий садок
    // «Миколаївка» ≠ «Церква Святого Миколая»: довше слово запиту може лише трохи відрізнятись закінченням
    if (!bt.every(b => /^\d+$/.test(b) ? p.toks.includes(b) : p.toks.some(x => !/^\d+$/.test(x) && (x.startsWith(b) || (b.startsWith(x) && b.length - x.length <= 2))))) continue;
    if (p.toks.length > 3 * bt.length + 1) continue;   // запит покриває лише дрібну частину назви — випадковий збіг
    const d = km(p, ctx); if (d < (p.g ? 6 : ctx.r >= 4 ? 8 : 10)) found.push([d, p]);   // «Центральний ринок» біля Покрова — не ринок Нововоронцовки за 18 км
  }
  if (!found.length) return null;
  found.sort((a, b) => a[0] - b[0]);
  const r = mk(found[0][1]);
  if (found.length > 1) r.alts = found.slice(0, 6).map(([d, p]) => ({ ...mk(p), bias: 0 }));
  return r;
}
function nearestStreet(cands, ctx, maxKm = 15) {
  let best = null, bd = 1e9;
  for (const s of cands) { const d = km(s, ctx); if (d < bd) { bd = d; best = s; } }
  return best && bd < maxKm ? best : null;
}
function resolveTarget(target, ctx) {
  if (target === '@town') return { lat: ctx.lat, lon: ctx.lon, label: 'центр, ' + ctx.name, acc: 'центр' };
  const n = norm(target);
  const p = GZ.points.find(x => norm(x.name) === n) || GZ.places.find(x => x.n.some(y => norm(y) === n));
  if (p) return mk(p);
  if (/завод|комбинат|фабрик|ринок|школ|лице|ликарн|кладовищ|цвинтар|стадион|парк|сквер|вокзал|елеватор|порт/.test(n)) { const q = poiMatch(n, ctx); if (q) return q; }
  const c = ' ' + coreOf(target) + ' ', s = nearestStreet(GZ.streets.filter(x => x.res.some(o => o.re.test(c))), ctx);
  if (s) return mk(s);
  return poiMatch(n, ctx);
}
const HR = /(?:^| )([а-я]{4,}) (мтг|стг|сгт|сг|тг|отг|миска громада|селищна громада|силска громада|громада|громади)(?= |$)/;
// Тип громади важливий: «Покровська МТГ» — місто Покров, «Покровська СТГ» — громада з центром у селі/селищі.
const hrKind = k => /^м/.test(k) ? 'm' : /^(с|селищн|силск)/.test(k) ? 's' : '';
function hromadaTown(adj, kind) {
  let best = null, score = -1;
  for (const t of GZ.towns) for (const x of t.n) {
    const nx = norm(x); let k = 0; while (k < nx.length && nx[k] === adj[k]) k++;
    if (k < 5) continue;
    const mCentre = HROMS.some(h => h.kind === 'm' && t.n.some(y => norm(y) === norm(h.centreName || '')));
    const fits = kind === 'm' ? t.r >= 4 : kind === 's' ? t.r <= 4 && !mCentre : true;  // місто для МТГ; село/селище для СТГ (не Покров)
    if (kind && !fits) continue;                 // краще «не знайдено», ніж не те місто
    const sc = k;
    if (sc > score) { score = sc; best = t; }
  }
  return best;
}
function hromadaInfo(adj, kind) {
  const same = h => (h.adjs || [h.adj]).some(a => a.slice(0, 6) === adj.slice(0, 6));   // «Ленінська» = стара назва Грушівської
  return HROMS.find(h => same(h) && (!kind || !h.kind || h.kind === kind) && h.centre) || null;
}
function hromada(adj, kindWord) {
  const hi = hromadaInfo(adj, hrKind(kindWord));
  if (hi) return { lat: hi.centre.lat, lon: hi.centre.lon, label: hi.label, acc: 'громада', area: hi.lines ? hi.key : undefined, hrom: hi.key };
  const kind = hrKind(kindWord), want = kind === 'm' ? /миска/ : kind === 's' ? /селищна|силска/ : /./;
  const same = x => x.adj.some(y => y.length >= 6 && y.slice(0, 6) === adj.slice(0, 6));
  const a = GZ.admins.find(x => same(x) && x.n.some(y => want.test(norm(y)))) || (kind ? null : GZ.admins.find(same));
  if (a) return mk(a);
  const best = hromadaTown(adj, kind);
  return best && { lat: best.lat, lon: best.lon, label: best.name + ' (громада)', acc: 'громада' };
}

// Nominatim — запасний пошук для назв, яких немає в базі (1 запит/с, кеш на диску)
const GCF = path.join(DIR, 'geocache.json');
let GEO = {}; try { GEO = JSON.parse(fs.readFileSync(GCF, 'utf8')); } catch { }
// Знайдене через Visicom/пошук зберігаємо і в Telegram («Збережені»): після перезапуску Render не питаємо ті самі назви вдруге
let geoDirty = false;
setTimeout(async () => { try {
  CACHE_MERGE[GCF] = g => { if (g) for (const [k, v] of Object.entries(g)) if (v && !(GEO[k] && GEO[k].lat != null)) GEO[k] = v; };
  CACHE_GET[GCF] = () => { const keep = {}; for (const [k, v] of Object.entries(GEO)) if (v && v.src !== 'Visicom' && (v.lat != null || v.miss != null)) keep[k] = v; return keep; };
  const g = await readCache(GCF);
  if (g) { let n = 0; for (const [k, v] of Object.entries(g)) if (v && (v.lat != null || (v.miss != null && !(k in GEO))) && !(GEO[k] && GEO[k].lat != null)) { GEO[k] = v; if (v.lat != null) n++; }
    if (n) { log('пошук назв: з кешу відновлено ' + n); for (const p of posts.values()) p.dirty = true; } }
} catch (e) { log('кеш пошуку', e.message); } }, 5000);
// Зберігаємо все, що можна: знайдене через OpenStreetMap (Photon/Nominatim) і «не знайдено» (щоб після перезапуску не питати знову).
// Результати Visicom — лише до перезапуску: права на їхні дані у Visicom, а назва все одно потрапляє в журнал невідомих («під питанням»)
const geoSave = () => { const keep = {}; for (const [k, v] of Object.entries(GEO)) if (v && v.src !== 'Visicom' && (v.lat != null || v.miss != null)) keep[k] = v;
  return writeCache(GCF, keep); };
setInterval(() => { if (!geoDirty) return; geoDirty = false; geoSave(); }, 2 * 60000);
const gq = new Map(); let gbusy = false;
const geoKnown = key => key in GEO && !(GEO[key] == null || (GEO[key].miss != null && Date.now() - GEO[key].miss > (GEO[key].soft ? 1800e3 : 6 * 3600e3)));
function geocodeLater(key, q, o = {}) { if (geoKnown(key) || gq.has(key) || gq.size > 100) return; gq.set(key, { q, ...o }); drainGeo(); }
// Visicom (український геосервіс) — основний пошук назв, яких немає в базі. Ключ: Render → Environment → VISICOM_KEY.
// Без ключа або при помилці — Nominatim (OpenStreetMap), як раніше.
const VKEY = process.env.VISICOM_KEY || '';
const vStat = { n: 0, ok: 0, err: '', day: '' };
const VTC = new Map(), vtStat = { ok: null, n: 0, err: '' };   // тайли карти Visicom
const inBox = (lat, lon) => lat >= S - 0.1 && lat <= N + 0.1 && lon >= W - 0.15 && lon <= E + 0.15;
async function visicom(job) {
  const d = new Date().toISOString().slice(0, 10); if (vStat.day !== d) { vStat.day = d; vStat.n = 0; }
  vStat.n++;
  const c = job.near || DEF;
  const u = 'https://api.visicom.ua/data-api/5.0/uk/geocode.json?text=' + encodeURIComponent(String(job.base || job.q).replace(/[«»"“”„]/g, '')) +
    '&near=' + c.lon.toFixed(5) + ',' + c.lat.toFixed(5) + '&radius=' + (job.settl ? 60000 : 25000) + '&country=ua&limit=5' +
    (job.settl ? '&categories=adm_settlement' : '') + '&key=' + encodeURIComponent(VKEY);
  const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15000) });
  const t = await r.text();
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + t.slice(0, 80));
  const j = JSON.parse(t), fs1 = j.type === 'FeatureCollection' ? j.features || [] : j.type === 'Feature' ? [j] : Array.isArray(j) ? j : [];
  for (const f of fs1) {
    let xy = (f.geo_centroid && f.geo_centroid.coordinates) || (f.geometry && f.geometry.type === 'Point' && f.geometry.coordinates);
    if (!xy && f.bbox) xy = [(f.bbox[0] + f.bbox[2]) / 2, (f.bbox[1] + f.bbox[3]) / 2];
    if (!xy) continue;
    let [lon, lat] = xy.map(Number); if (inBox(lon, lat) && !inBox(lat, lon)) [lat, lon] = [lon, lat];
    if (!inBox(lat, lon)) continue;
    vStat.ok++; vStat.err = '';
    return { lat, lon, name: (f.properties && f.properties.name) || job.q, src: 'Visicom' };
  }
  return null;
}
function geoDone(key) {
  fs.writeFile(GCF, JSON.stringify(GEO), () => { }); if (GEO[key] && GEO[key].src !== 'Visicom' && !GEO[key].soft) geoDirty = true;
  if (HROMS.some(h => norm(h.centreName || '') === key)) { buildHroms(); for (const p of posts.values()) p.dirty = true; }
  for (const p of posts.values()) if (p.pending) p.dirty = true;
}
async function drainGeo() {
  if (gbusy) return; gbusy = true;
  while (gq.size) {
    const [key, job] = gq.entries().next().value; gq.delete(key); const q = job.q;
    if (VKEY) try {   // спершу OpenStreetMap, якщо там є саме ця назва: таке зберігається назавжди і не витрачає запити Visicom
      const c = job.near || DEF, t = String(job.base || job.q).replace(/[«»"“”„]/g, ''), want = toks(t).filter(w => w.length >= 3);
      const r = await fetch('https://photon.komoot.io/api/?q=' + encodeURIComponent(t) + '&limit=5&lat=' + c.lat.toFixed(4) + '&lon=' + c.lon.toFixed(4) + '&bbox=' + [W, S, E, N].join(','), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(12000) });
      if (r.ok && want.length) {
        const f = ((await r.json()).features || []).map(x => ({ lon: +x.geometry.coordinates[0], lat: +x.geometry.coordinates[1], name: x.properties && x.properties.name }))
          .find(x => x.name && inBox(x.lat, x.lon) && km(x, c) < (job.settl ? 45 : 15) && want.every(w => toks(x.name).some(y => y.startsWith(w.slice(0, Math.max(3, w.length - 2))))));
        if (f) { GEO[key] = { lat: f.lat, lon: f.lon, name: f.name, src: 'Photon', q: job.q, at: Date.now() }; geoDone(key); await new Promise(r => setTimeout(r, 300)); continue; }
      }
    } catch (e) { log('photon', e.message); }
    if (VKEY) try {
      const v = await visicom(job);
      if (v) { GEO[key] = { ...v, q, at: Date.now() }; geoDone(key); await new Promise(r => setTimeout(r, 300)); continue; }
    } catch (e) { vStat.err = e.message; log('visicom', e.message); }
    try {   // Photon (komoot) — пошук по OpenStreetMap з іншого сервера, без ключа
      const c = job.near || DEF, t = String(job.base || job.q).replace(/[«»"“”„]/g, '');
      const r = await fetch('https://photon.komoot.io/api/?q=' + encodeURIComponent(t) + '&limit=5&lat=' + c.lat.toFixed(4) + '&lon=' + c.lon.toFixed(4) + '&bbox=' + [W, S, E, N].join(','), { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(12000) });
      if (r.ok) {
        const f = ((await r.json()).features || []).map(x => ({ lon: +x.geometry.coordinates[0], lat: +x.geometry.coordinates[1], name: x.properties && x.properties.name }))
          .find(x => inBox(x.lat, x.lon) && km(x, c) < (job.settl ? 45 : 15));
        if (f) { GEO[key] = { lat: f.lat, lon: f.lon, name: f.name || q, src: 'Photon', q, at: Date.now() }; geoDone(key); await new Promise(r => setTimeout(r, 300)); continue; }
      }
    } catch (e) { log('photon', e.message); }
    try {
      const u = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ua&accept-language=uk&bounded=1&viewbox=' +
        [W, N, E, S].join(',') + '&q=' + encodeURIComponent(q);
      const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15000) });
      if (r.ok) {
        const a = await r.json();
        GEO[key] = a[0] ? { lat: +a[0].lat, lon: +a[0].lon, name: String(a[0].display_name).split(',')[0], src: 'Nominatim', q, at: Date.now() } : { miss: Date.now() };   // «не знайдено» — повторимо через 6 год
        geoDone(key);
      }
    } catch (e) { log('nominatim', e.message); }
    if (!(key in GEO) || GEO[key] == null) { GEO[key] = { miss: Date.now(), soft: 1 }; geoDone(key); }
    await new Promise(r => setTimeout(r, 1200));
  }
  gbusy = false;
}

// Рядок допису цілком є назвою з таблиці місць. Кілька місць з однією назвою («Насосна», «Острів») — беремо громаду з допису, далі вирішує маршрут.
// Точка, яку власник сам виправив у /debug для цієї назви, сильніша за таблицю.
function misLocate(line, post) {
  const a = MIS.find(line, post, curHroms); if (!a) return null;
  const n = norm(line), u = a.some(x => x.r.own) ? [] : Object.keys((typeof USER !== 'undefined' && uPoints()) || {}); if (u.length && u.some(k => norm(k.split('|')[0]) === n)) return null;
  const own = a.some(x => x.own), L = a.map(({ r, own: o }) => ({ lat: r.lat, lon: r.lon, label: r.label, acc: r.acc, hrom: undefined, tb: 1, bias: own && !o ? 6 : 0 }));
  const { bias, ...first } = L[0]; return { ...first, alts: L.length > 1 ? L : undefined };
}
const WHOLE_PFX = ['мікрорайон', 'мкр', 'м-н', 'район', 'р-н', 'ж/м', 'житловий масив'].map(x => norm(x));
const wholeOk = (t, key) => { let x = norm(t).trim(); for (const p of WHOLE_PFX) if (x.startsWith(p + ' ')) { x = x.slice(p.length + 1).trim(); break; } return x === norm(key); };
function locate(body, isItem, ctx, hint) {
  let t = norm(body).replace(/слава украин\S*|героям слава|слава героям|слава нации|смерть ворогам/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return { locs: [], town: null, pending: false };
  const T0 = t, res = [];
  if (VAGUE.test(t)) return { locs: [], town: null, pending: false, vague: true };
  // «балка Велика Кам'янка» — не село Кам'янка: перед назвою «балка/річка/…» або «Велика/Мала/Нова…», якої немає в назві села
  const placeOk = h => !/^(балк|рички|ричка|река|озер|ставок|ставк|урочищ|кар.?ер|велика|велик|мала|малои|нова|стара|верхн|нижн)/.test(wordBefore(t, h.i)) &&
    !/^(ринок|ринку|рынок|сквер|парк|стадион|кар.?ер|карьер)/.test(wordAfter(t, h.i, h.len)) && (!h.e.amb || /^(с|село|сел|смт|селище|селищ)$/.test(wordBefore(t, h.i)) || (isItem && h.len >= T0.length - 3));
  const tw = rankHits(hitsIn(t, GZ.towns, placeOk), t)[0];
  const lctx = tw ? tw.e : ctx;
  { // Свої точки. Якщо точка прив'язана до міста/громади, вона береться, коли це місто є в повідомленні
    // або точка ближче 10 км до місця з повідомлення; з кількох однакових — та, що відповідає повідомленню, потім найближча.
    const hintOk = e => !e.town || (hint || '').includes(norm(e.town).slice(0, 6));
    const byName = new Map();
    for (const h of hitsIn(t, GZ.points)) { const k = norm(h.e.key); if (!byName.has(k)) byName.set(k, []); byName.get(k).push(h); }
    // довші назви — першими: «Міська лікарня № 4» не має з'їсти коротша «Міська лікарня»
    for (const hs of [...byName.values()].sort((a, b) => Math.max(...b.map(h => h.len)) - Math.max(...a.map(h => h.len)))) {
      const ok = hs.filter(h => t.slice(h.i, h.i + h.len).trim().length === h.len).filter(h => !h.e.whole || wholeOk(T0, h.e.key)).filter(h => hintOk(h.e) || km(h.e, lctx) < 10)
        .sort((a, b) => hintOk(b.e) - hintOk(a.e) || km(a.e, lctx) - km(b.e, lctx));
      if (!ok.length) continue;
      const h = ok[0];
      const vill = GZ.places.filter(p => p.r >= 3 && !p.approx && p.n.some(x => norm(x) === norm(h.e.key)));
      if (vill.length && /^(с|село|сел|смт|селище|селищ)$/.test(wordBefore(t, h.i))) continue;   // «с. Новопавлівка» — село, не район міста
      // запасні варіанти з тією ж назвою поблизу (напр. Нікопольська і Покровська СЕС) — остаточно вибере маршрут
      // якщо в дописі назване місто цієї точки (напр. «Нікополь» → «СЕС | Нікополь»), однойменні точки інших міст не розглядаємо
      const alts = [h, ...hs.filter(o => o !== h && (hintOk(h.e) && h.e.town ? hintOk(o.e) : (hintOk(o.e) || km(o.e, lctx) < 25)))].map(o => ({ ...mk(o.e), bias: hintOk(o.e) ? 0 : 1.5 }));
      for (const p of vill) if (km(p, lctx) < 40) alts.push({ ...mk(p), bias: 2 });
      if (alts.length > 1 && alts[0].label !== mk(h.e).label) alts.unshift({ ...mk(h.e), bias: 0 });
      res.push({ ...mk(h.e), seg: h.e.seg, alts: alts.length > 1 ? alts : undefined, i: h.i }); t = blank(t, h);
    }
  }
  for (const a of GZ.aliases) {
    const m = a.re.exec(t); if (!m) continue;
    const h = { i: m.index + (m[0][0] === ' ' ? 1 : 0), len: m[0].trim().length };
    const r = resolveTarget(a.target, lctx);
    if (r) { res.push({ ...r, i: h.i }); t = blank(t, h); }
  }
  const hm = HR.exec(t);
  if (hm) { const r = hromada(hm[1], hm[2]); if (r) res.push({ ...r, i: hm.index }); t = blank(t, { i: hm.index, len: hm[0].length }); }
  // вулиці: якщо поруч слово «вул./просп./пров.» тощо, або назва з кількох слів, або весь рядок — це назва
  const VILL = /^(с|село|сел|смт|селище|селищ)$/;   // «с. Вільне» — село, а не «Вільний провулок»
  const objLine = NOTSTREET.test(String(t).trim().split(/\s+/)[0] || '');   // «Птахофабрика №13 (ТОВ ПК «Дніпровський»)» — назва підприємства, а не вулиця
  const sh = objLine ? [] : hitsIn(t, GZ.streets, h => !VILL.test(wordBefore(t, h.i)) && !NOTSTREET.test(wordBefore(t, h.i)) && !NOTSTREET.test(wordAfter(t, h.i, h.len)) && (TYPEW.test(wordBefore(t, h.i)) || TYPEW.test(wordAfter(t, h.i, h.len)) || h.multi) ||
    (isItem && h.len >= t.trim().length * 0.6 && !VILL.test(wordBefore(t, h.i)) && !NOTSTREET.test(wordBefore(t, h.i)) && !NOTSTREET.test(wordAfter(t, h.i, h.len))));
  const groups = new Map();
  for (const h of sh) { const k = h.i + ':' + h.len; if (!groups.has(k)) groups.set(k, { h, c: [] }); groups.get(k).c.push(h.e); }
  for (const { h, c } of [...groups.values()].sort((a, b) => b.h.len - a.h.len)) {
    if (res.some(r => r.span && h.i < r.span[1] && r.span[0] < h.i + h.len)) continue;
    const s = nearestStreet(c, lctx, 9);   // однакові назви вулиць є в різних містах: «площа Б. Хмельницького» з допису про Нікополь — не вулиця в Покрові за 20 км
    if (s) { res.push({ ...mk(s), i: h.i, span: [h.i, h.i + h.len] }); t = blank(t, h); }
  }
  // населені пункти, мікрорайони
  const ph = hitsIn(t, GZ.places, placeOk);
  const inH = o => !!(o.e.hrom && curHroms.has(o.e.hrom));
  const score = o => (/^(с|село|сел|смт|селище|селищ)$/.test(wordBefore(t, o.i)) && o.e.r >= 3 ? 1000 : 0) + (inH(o) ? 100 : 0) - km(o.e, lctx);
  for (const h of ph) { h.twins = ph.filter(o => o.i === h.i && o.len === h.len && norm(o.e.name) === norm(h.e.name)); h.dup = h.twins.some(o => o !== h && score(o) > score(h)); }
  for (const h of noOverlap(ph.filter(h => !h.dup), t)) {
    // однакові назви сіл (Іллінка, Вільне, Високе…): беремо всі в районі, а яке саме — вирішує маршрут (час і відстань до сусідніх точок)
    const tw = h.twins.filter(o => o !== h && km(o.e, h.e) > 3 && (km(o.e, lctx) < 40 || inRegion(o.e)));   // те саме село з іншої бази (GeoNames) — не «інше місце»
    if (tw.length) h.alts = [h, ...tw].map(o => ({ ...mk(o.e), bias: (curHroms.size && !inH(o) ? 3 : 0) + (o.e.src ? 4 : 0) }));   // додаткові бази — лише якщо OSM-варіант зовсім не підходить
    if (h.e.r >= 3 && res.some(r => km(r, h.e) < 8 && r.acc !== 'громада')) continue;  // уже є точніше місце в цьому місті
    res.push({ ...mk(h.e), alts: h.alts, i: h.i });
  }
  if (!res.length) for (const h of hitsIn(t, GZ.pois)) res.push({ ...mk(h.e), i: h.i });
  let pending = false;
  if (!res.length && isItem && T0.length >= 4 && T0.length <= 60) {
    const r = poiMatch(T0, lctx);
    if (r) res.push({ ...r, i: 0 });
    else {
      const br = (body.match(/\(([^)]{3,40})\)/) || [])[1];   // «с. Грушівка (Іллінка)» — у дужках офіційна назва, шукаємо її
      const q = (br && !/або|район|громад/i.test(br) ? br : body.replace(/\s*\([^)]*\)/g, '')).replace(/(^|\s)(с|смт|м|с-ще|сел)\.\s*/gi, '$1').replace(/(^|\s)МТГ(?=\s|$)/gi, '$1міська громада')
        .replace(/(^|\s)СТГ(?=\s|$)/gi, '$1селищна громада').replace(/(^|\s)(ОТГ|ТГ)(?=\s|$)/gi, '$1громада').trim();
      // Село/селище (є «с.», «смт» або назва зі складу громади) шукаємо саме по собі в межах району — не прив'язуючи до міста
      const nm = norm(q).replace(/ \(.*$/, '');
      const settl = /(^|\s)(с|смт|с-ще|сел|село|селище)\.?\s/i.test(body) || HROMS.some(h => h.members.has(nm));
      const q2 = !settl && lctx && lctx.name && !norm(q).includes(norm(lctx.name).slice(0, 5)) ? q + ', ' + lctx.name : q;   // «Медичний коледж, Нікополь»
      const key = norm(q2), lim = settl ? 45 : lctx && lctx.r >= 4 ? 8 : 12;
      if (geoKnown(key)) { const g = GEO[key]; if (g && g.lat != null && (!lctx || km(g, lctx) < lim)) (g.used = (g.used || 0) + 1, res.push({ lat: g.lat, lon: g.lon, label: body.trim(), acc: g.src === 'Visicom' ? 'пошук Visicom' : 'пошук OSM', i: 0 })); }
      else { geocodeLater(key, q2, { base: q, settl, near: lctx && lctx.lat ? lctx : null }); pending = true; }
    }
  }
  res.sort((a, b) => a.i - b.i);
  return { locs: res.map(({ i, span, ...x }) => x), town: tw && !tw.e.amb ? tw.e : null, pending };
}

// ---------- Час «14:46» у повідомленні → мітка часу (за Києвом) ----------
let TZ = 'Europe/Kyiv'; try { new Intl.DateTimeFormat('en', { timeZone: TZ }); } catch { TZ = 'Europe/Kiev'; }
const FMT = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
// зсув київського часу; він міняється лише рівно о годині, тож для однієї години рахуємо раз (Intl тут — найдорожча частина розбору допису)
const KOFF = new Map();
function kyivOffset(t) { const h = Math.floor(t / 3600e3); let o = KOFF.get(h); if (o === undefined) { o = kyivOffsetRaw(t); if (KOFF.size >= 5000) KOFF.clear(); KOFF.set(h, o); } return o; }
function kyivOffsetRaw(t) { const p = Object.fromEntries(FMT.formatToParts(new Date(t)).map(x => [x.type, x.value])); return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(t / 1000) * 1000; }
const isDateDM = (dd, mo, t) => { const d = new Date(t + kyivOffset(t)), y = new Date(t + kyivOffset(t) - 864e5); return (dd === d.getUTCDate() && mo === d.getUTCMonth() + 1) || (dd === y.getUTCDate() && mo === y.getUTCMonth() + 1); };
function itemTime(postT, hh, mm) {
  if (hh > 23 || mm > 59) return postT;
  // рядок «10:00» у дописі о 23:30 — це сьогодні вранці, а не «завтра о 10:00»: беремо найпізніший час, не пізніший за допис (+3 год на правки);
  // зсув часового поясу рахуємо для самої дати рядка — інакше двічі на рік помилка на годину
  const d = new Date(postT + kyivOffset(postT)); let best = null;
  for (const k of [-1, 0, 1]) {
    const loc0 = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + k, hh, mm);
    let x = loc0 - kyivOffset(loc0 - kyivOffset(postT)); x = loc0 - kyivOffset(x);
    if (x <= postT + 3 * 3600e3 && (best == null || x > best)) best = x;   // допис могли доповнити пізніше (правка), але не на добу вперед
  }
  return best == null ? postT : best;
}

// Яке одне місто/село названо в рядку (Покров і Покровське в одному слові — це одне); «Червоногр. СТГ» → Червоногригорівка
function townOfLine(l) {
  let t = norm(l);
  for (const h of hitsIn(t, GZ.points)) t = blank(t, h);          // «траса на Марганець» — не Марганець
  const m = HR.exec(t);
  if (m) { const hi = hromadaInfo(m[1], hrKind(m[2])); return hi && hi.centre && hi.centre.n ? hi.centre : hromadaTown(m[1], hrKind(m[2])); }
  const hs = noOverlap(hitsIn(t, GZ.towns, h => !h.e.amb), t);
  if (hs.length === 1) return hs[0].e;
  if (hs.length > 1) return undefined;                               // «Нікополь/Марганець» — заголовок, не контекст
  return null;
}
// ---------- Вибір маршруту серед усіх варіантів ----------
// Кожен неоднозначний пункт має кілька варіантів (дві СЕС, кілька кладовищ…). Перебираються ВСІ комбінації варіантів
// (динамічним програмуванням — результат той самий, що й при повному переборі, але миттєво) і береться найправдоподібніший
// маршрут: найкоротший, і такий, що дрон встигає пролетіти відстань за час між рядками.
// Реактивні шахеди: найбільша зафіксована швидкість — 640 км/год, тож межа «фізично не міг долетіти» — 650 (плюс запас на хвилинну точність часу)
const VMAX = { fpv: 120, mavic: 70, molniya: 150, lancet: 150, orlan: 150, zala: 100, supercam: 120, recon: 150, uav: 650, drone: 650, kab: 1000, missile: 5000, other: 200 };   // км/год
function bestPath(pts, type) {
  const n = pts.length; if (!pts.some(p => p.alts && p.alts.length > 1)) return;
  const C = pts.map(p => p.alts && p.alts.length > 1 ? p.alts : [p]), v = VMAX[type] || 200;
  const node = (c, i) => (c.bias || 0) - (!c.tb && typeof learnedBonus === 'function' ? learnedBonus(pts[i] && pts[i].nm, c) : 0);
  // «Нікополь», «Покровська СТГ» — орієнтир, а не точка: між однойменними місцями таблиці відстань до нього не вирішує (вирішують громада з допису й сусідні місця)
  const wide = x => !x.tb && (x.acc === 'громада' || x.acc === 'місто');
  const step = (a, b, dt) => { if ((b.tb && wide(a)) || (a.tb && wide(b))) return 0; const d = km(a, b), lim = v * Math.max(dt, 60000) / 3600e3 + 1; return d + (d > lim ? 50 + (d - lim) * 5 : 0); };
  const F = C.map(c => c.map(() => 0)), Bk = C.map(c => c.map(() => 0)), P = C.map(c => c.map(() => 0));
  C[0].forEach((c, j) => F[0][j] = node(c, 0));
  for (let i = 1; i < n; i++) C[i].forEach((c, j) => {
    let best = Infinity, bi = 0;
    C[i - 1].forEach((q, k) => { const x = F[i - 1][k] + step(q, c, pts[i].t - pts[i - 1].t); if (x < best) { best = x; bi = k; } });
    F[i][j] = best + node(c, i); P[i][j] = bi;
  });
  for (let i = n - 2; i >= 0; i--) C[i].forEach((c, j) => { Bk[i][j] = Math.min(...C[i + 1].map((q, k) => Bk[i + 1][k] + node(q, i + 1) + step(c, q, pts[i + 1].t - pts[i].t))); });
  const total = Math.min(...F[n - 1]);
  let j = F[n - 1].indexOf(total); const pick = [];
  for (let i = n - 1; i >= 0; i--) { pick[i] = j; j = P[i][j]; }
  pts.forEach((p, i) => {
    if (C[i].length < 2) return;
    const c = C[i][pick[i]];
    Object.assign(p, { lat: c.lat, lon: c.lon, label: c.label, acc: c.acc });
    // інший варіант, що дає майже такий самий маршрут (до +30 %) і лежить поруч — показуємо як «або»
    const close = C[i].filter((q, k) => k !== pick[i] && norm(q.label).slice(0, 6) !== norm(c.label).slice(0, 6) && km(q, c) >= 0.05 && km(q, c) < 12 && F[i][k] + Bk[i][k] <= total * 1.3 + 1.5);   // те саме місце під іншим написанням («ТПЦ 2») — не «або»
    if (close.length) { p.acc = 'неточно'; p.label += ' (або ' + close.slice(0, 2).map(q => q.label).join(', ') + ')'; }
  });
}

// Точка, до якої дрон фізично не міг долетіти (або «викид» далеко від обох сусідів), прибирається з маршруту
// й показується в /debug як сумнівна. Надійні точки (свої точки, вулиці, райони, села, міста) не прибираються.
// Межа району: точка далі ніж ~10 км за межами району — помилка розпізнавання (дрон «під Києвом»), не показуємо
const inRegion = x => x && (x.tb || x.lat >= S - 0.09 && x.lat <= N + 0.09 && x.lon >= W - 0.13 && x.lon <= E + 0.13 && !leftBank(x));   // місце з таблиці каналу — не помилка розпізнавання, навіть якщо воно за межами району
// Правий (наш) берег як багатокутник: лінія з налаштувань, продовжена на південь і на схід, і далека північ/захід
const rightBank = () => { const l = Array.isArray(loc.reservoir) && loc.reservoir.length > 1 ? loc.reservoir.map(q => [+q[0], +q[1]]) : null;
  if (!l) return null; const f = l[0], e = l[l.length - 1];
  const poly = [[f[0] - 1, f[1]], ...l, [e[0], e[1] + 1], [N + 1, e[1] + 1], [N + 1, W - 1], [f[0] - 1, W - 1]]; poly.push(poly[0]); return poly; };
let RIGHT = rightBank();
// Лінія нашого берега, яку власник виставив у панелі (25.12). Канал назвав лише громаду — FPV летить до цієї лінії навпроти громади й кружляє там,
// доки новий допис не назве місце. Точка — де шлях від дрона (from) до громади (m) перетинає лінію; шлях її не перетинає — найближча до громади
// точка лінії, якщо до неї не більш як 8 км. Лінії немає чи вона не дістає до громади — діє загальне правило (1 км від найближчого місця громади).
let BEREH = null;
function onBereh(from, m) {
  if (!BEREH || !m) return null; const c = Math.cos(m.lat * R), X = q => [(q.lon - m.lon) * c * 111.32, (q.lat - m.lat) * 111.2], P = BEREH.map(q => X({ lat: q[0], lon: q[1] }));
  const back = (x, y) => ({ lat: +(m.lat + y / 111.2).toFixed(5), lon: +(m.lon + x / (c * 111.32)).toFixed(5) });
  if (from) { const [fx, fy] = X(from), dx = -fx, dy = -fy; let bt = 2, b = null;   // дрон — (fx, fy), громада — початок координат
    for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], ex = P[i][0] - ax, ey = P[i][1] - ay, det = dx * ey - dy * ex; if (Math.abs(det) < 1e-9) continue;
      const t = ((ax - fx) * ey - (ay - fy) * ex) / det, u = ((ax - fx) * dy - (ay - fy) * dx) / det; if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && t < bt) { bt = t; b = [fx + dx * t, fy + dy * t]; } }
    if (b) return back(...b); }
  let bd = 8, b = null; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], ex = P[i][0] - ax, ey = P[i][1] - ay, L2 = ex * ex + ey * ey, u = L2 ? Math.max(0, Math.min(1, -(ax * ex + ay * ey) / L2)) : 0, x = ax + ex * u, y = ay + ey * u, d = Math.hypot(x, y); if (d <= bd) { bd = d; b = [x, y]; } }
  return b ? back(...b) : null;
}
function leftBank(x) {   // на південь від середини водосховища більш ніж на ~2,5 км
  if (!x || x.acc === 'водосховище' || typeof RIVER === 'undefined' || !RIVER.length) return false;
  const q = nearestOnRiver(x); if (!q || q.d >= 25 || q.d <= 2.8) return false;
  if (RIGHT) return !pip(x, [RIGHT]);   // своя лінія: правий берег — усе на захід/північ від неї (і там, де водосховище повертає на південь)
  return x.lat < q.lat - 0.025;
}
// Стрибок, якого дрон фізично не міг зробити за цей час (з запасом на неточність часу в каналі)
const tooFar = (a, b, type) => km(a, b) > (VMAX[type] || 200) * Math.max(Math.abs(a.t - b.t), 60000) / 3600e3 * 1.3 + 4;
const SURE = new Set(['точка', 'вулиця', 'район', 'траса', 'село', 'місто', 'громада', 'центр', 'водосховище']);
function dropOutliers(tr, dbg, unres) {
  const v = VMAX[tr.type] || 200;
  for (let pass = 0; pass < Math.min(12, tr.pts.length) && tr.pts.length > 1; pass++) {   // кілька поганих точок в одному дописі — чистимо всі, не лише перші три
    // Із двох точок, між якими «неможливий стрибок», прибираємо ту, без якої маршрут стає нормальним
    // (а не просто першу по черзі): «ЗОШ №12 → Вакулове» — прибрати Вакулове, а не школу.
    // «Покровська СТГ — над водосховищем» — загальна точка громади, а не місце: від неї до наступного місця може бути 15+ км
    const vague = q => q && (q.acc === 'громада' || (q.acc === 'водосховище' && (!/навпроти/.test(q.label) || /ЛБЗ/.test(q.label))));   // старт на ЛБЗ — орієнтир, а не точне місце
    // час у каналі — з точністю до хвилини: «14:10 → 14:11» може бути й 119 с, тож додаємо хвилину запасу
    const lim = (a, b) => v * (Math.max(Math.abs(a.t - b.t), 60000) + 60000) / 3600e3 + 2 + (vague(a) || vague(b) ? 15 : 0);
    const cand = [];
    tr.pts.forEach((p, i) => {
      // надійна назва (село, місто) не прибирається — хіба що до неї неможливо долетіти з обох боків навіть реактивному шахеду,
      // а сусіди між собою узгоджені: «Покров 12:43 → Іллінка 12:44 (за 42 км) → Шолохове 12:48» — це друга ціль у нитці, а не цей маршрут
      if (SURE.has(p.acc) && !p.src) { const a = tr.pts[i - 1], b = tr.pts[i + 1];
        if (!(a && b && !vague(a) && !vague(b) && km(p, a) > lim(p, a) && km(p, b) > lim(p, b) && km(a, b) <= lim(a, b))) return; }
      const pr = tr.pts[i - 1], nx = tr.pts[i + 1], nb = [pr, nx].filter(Boolean);
      const excess = nb.reduce((a, q) => a + Math.max(0, km(p, q) - lim(p, q)), 0);
      const spike = nb.length === 2 && km(pr, nx) < 6 && nb.every(q => km(p, q) > 8);
      const lone = nb.length === 1 && km(p, nb[0]) > (vague(nb[0]) ? 25 : 12);
      if (!(excess > 0 || spike || lone)) return;
      const fixes = !(pr && nx) || km(pr, nx) <= lim(pr, nx);          // без цієї точки сусіди узгоджені
      const far = tr.pts.filter(q => q !== p).every(q => km(p, q) > 6) ? 1 : 0;   // далеко від усіх інших точок
      // Точка лежить по дорозі між сусідами («Марганець → Червоногригорівка → Нікополь» при шахедах), а прибирання нічого не виправляє — лишаємо:
      // інакше лишались крайні точки з прямою через 70 км
      if (!fixes && !spike && pr && nx && km(pr, p) + km(p, nx) <= km(pr, nx) * 1.3 + 3) return;
      cand.push({ i, score: (fixes ? 100 : 0) + far * 50 + (/село|н\.п|місто/.test(p.acc) ? 5 : 0) + Math.min(excess, 40) });
    });
    if (!cand.length) {
      // Обидві точки «надійні» (точка/вулиця/село), але стрибок неможливий: не стрибаємо маркером —
      // сумнівну точку відкладаємо окремо (показується «?» на карті), маршрут іде по узгоджених точках.
      const firm = p => ['точка', 'вулиця', 'район', 'траса', 'село'].includes(p.acc);
      // Шахеди/БпЛА: канал перелічує села по черзі, коли ціль іде повз них, і час у рядках грубий.
      // Якщо крок іде в загальному напрямку руху (перше → останнє місце) — це не помилка назви, а перелік по дорозі.
      const P0 = tr.pts[0], PN = tr.pts[tr.pts.length - 1];
      const head = /^(drone|uav|other|missile)$/.test(tr.type) && tr.pts.length >= 3 && km(P0, PN) > 5 ? brg(P0, PN) : null;
      const along = (a, b) => head != null && km(a, b) < 40 && Math.abs(((brg(a, b) - head) % 360 + 540) % 360 - 180) < 60;
      let q = -1;
      // Кілька сіл з однаковою хвилиною поспіль («20:02 Вищетарасівка, 20:02 Стрюківка») — канал так пише початок загрози чи кілька місць
      // за одну хвилину; час у рядках грубий, тож це не помилка назви. Обидва місця з таблиці лишаємо в порядку каналу (23.12, №143:
      // Вищетарасівка відкидалась як «сумнівна», і старт малювався навпроти Новопавлівки). Межа — 25 км, далі це вже інша ціль.
      // Але лише коли маршрут з усіма місцями не кидається туди-назад: розворот означає, що одне з місць, найімовірніше, інше (тезка).
      const noRev = zigzag(tr.pts) === 0, sameMin = (a, b) => noRev && Math.abs(a.t - b.t) < 60000 && km(a, b) <= 25;
      for (let i = 1; i < tr.pts.length; i++) if (firm(tr.pts[i]) && firm(tr.pts[i - 1]) && tooFar(tr.pts[i - 1], tr.pts[i], tr.type) && !along(tr.pts[i - 1], tr.pts[i]) && !sameMin(tr.pts[i - 1], tr.pts[i])) {
        const a = tr.pts[i - 1], b = tr.pts[i], others = tr.pts.filter(x => x !== a && x !== b);
        const farA = others.length && others.every(x => km(x, a) > 8), farB = !others.length || others.every(x => km(x, b) > 8);
        q = farA && !farB ? i - 1 : i;
        // Нове місце з таблиці каналу не відкидаємо: час у рядках грубий, а де ціль зараз, каже саме останній рядок (25.12, №7: «08:22 Стрюківка,
        // 08:25 Долинське» відкидались як «неможливий стрибок», і значок лишався на Червонодніпровці за 17 км, без сповіщень у нових селах).
        // Викидом лишається тільки місце посередині, без якого сусіди узгоджені між собою.
        if (q === i && b.tb) { const c = tr.pts[i + 1]; if (!c || !tooFar(b, c, tr.type) || tooFar(a, c, tr.type)) { q = -1; continue; } }
        break;
      }
      if (q < 0) break;
      const d = tr.pts.splice(q, 1)[0];
      (tr.doubt = tr.doubt || []).push(d);
      dbg.push([d.label, 'сумнівно: не збігається з маршрутом — показано окремо «?»']);
      if (QC) QC.push({ name: d.raw || d.label, status: 'під питанням', guess: 'неможливий стрибок: ' + d.label, near: [tr.pts[q - 1], tr.pts[q]].filter(Boolean) });
      continue;
    }
    const bad = cand.sort((a, b) => b.score - a.score)[0].i;
    const p = tr.pts.splice(bad, 1)[0];
    if (p.acc === 'навчено') learnStrike(p.label.split(',')[0]);   // вивчена точка знову «стрибає» — після 2 разів забути її
    dbg.push([p.label, 'прибрано: неможливий стрибок маршруту (' + p.acc + ')']); if (QC) QC.push({ name: p.raw || p.label, status: 'під питанням', guess: 'прибрано з маршруту: було ' + p.label, near: [tr.pts[bad - 1], tr.pts[bad]].filter(Boolean) }); unres.push(p.label.split(',')[0]);
  }
}

// ---------- Розбір повідомлення каналу ----------
// Формат: «🔴 Загроза FPV» + рядки «⬜ 14:46 с. Добра Надія» (нові зверху), «🔺» — поточне місце,
// «🟢 … Впав / Сигнал зник» — загроза завершена. Також розуміє звичайний текст («3 шахеди курсом на Марганець»).
const posts = new Map(), chanCtx = new Map();
// куди летить ціль, коли канал назвав лише громаду nm: ref — де дрон зараз (null — ще не відомо: від ЛБЗ навпроти), mid — точка самої громади
function shoreOf(nm, type, ref, mid) {
  let from = ref, q = null, bd = 1e9; for (const r of MIS.members(nm)) { if (RIGHT && !pip(r, [RIGHT])) continue; const w = ref || startPoint(type, r); if (!w) continue; const d = km(w, r); if (d < bd) { bd = d; q = r; from = w; } }
  if (BEREH && FRONT_START[type]) { const m = q || mid, b = onBereh(from || (m && startPoint(type, m)), m); if (b) return { ...b, near: q ? q.label : '', bl: 1 }; }
  if (!q || bd > 30 || bd < 1.5) return null;
  const f = 1 / bd; return { lat: +(q.lat + (from.lat - q.lat) * f).toFixed(5), lon: +(q.lon + (from.lon - q.lon) * f).toFixed(5), near: q.label };
}
const srcOf = (ch, post) => ch === ZCH ? { src: ZSRC, link: '' } : { src: ch, link: 'https://t.me/' + post };
function parsePost(post, postT, text) {
  const ch = post.split('/')[0];
  // Дві різні «Грушівки»: «Грушівка (Іллінка)» — Іллінка біля Марганця; «Грушівка (Ленінське)» — село Грушівської громади біля Покрова.
  // Без дужок: якщо допис про Марганець — Іллінка, інакше — село Грушівка.
  const marg = /марганец|марганц/i.test(norm(text));
  const rawLines = text.split('\n').map(s => s.trim()).filter(Boolean), lines = rawLines
    // уточнення в дужках сильніше за згадку Марганця в іншому рядку: «с. Грушівка (Ленінське)» у дописі, що почався з Марганця, — не Іллінка
    .map(l => /грушівк\S*\s*\(\s*іллінк/i.test(l) ? l.replace(/грушівк\S*\s*\(\s*іллінк\S*\s*\)/i, 'Іллінка') : /грушівк\S*\s*\(\s*ленінськ/i.test(l) ? l.replace(/грушівк\S*\s*\(\s*ленінськ\S*\s*\)/i, 'Грушівка')
      : l.replace(/(^|[\s.])грушівк(а|у|и|і|ою)(?=[\s,.;:!?)]|$)/i, (m, pre) => pre + (marg ? 'Іллінка' : 'Грушівка')));
  if (/обмин(у|ом)? полонен|обмин полон|повернул\S* додому|звильнен\S* з полону|з полону повернул/.test(norm(text))) return { tracks: [], dbg: [[lines[0] || '', 'новина (не загроза) — не показується']], unres: [], pending: false };
  if (isDigest(text, lines)) return { tracks: [], dbg: [[lines[0] || '', 'підсумок / статистика — не показується']], unres: [], pending: false };
  if (PORADY.digestPost(text)) return { tracks: [], dbg: [[lines[0] || '', 'зведення про минуле (не загроза) — не показується']], unres: [], pending: false };
  if (PORADY.advicePost(text)) return { tracks: [], dbg: [[lines[0] || '', 'поради / звернення (не загроза) — не показується']], unres: [], pending: false };
  if (PORADY.newsPost(text)) return { tracks: [], dbg: [[lines[0] || '', 'новина про те, що вже сталося (не загроза) — не показується']], unres: [], pending: false };
  let ctx = null;
  for (const l of lines) { const tw = townOfLine(l); if (tw) { ctx = tw; break; } }
  const cc = chanCtx.get(ch);
  if (ctx) { if (!cc || postT >= cc.t) chanCtx.set(ch, { town: ctx, t: postT }); }
  else if (cc && Math.abs(postT - cc.t) < 3 * 3600e3) ctx = cc.town;
  ctx = ctx || DEF;
  const lineTown = lines.map(townOfLine), postN = norm(text);
  curHroms = new Set();   // громади, названі в повідомленні (явно «… СТГ» або через місто/село)
  for (const l of lines) { const m = HR.exec(norm(l)); if (m) { const hi = hromadaInfo(m[1], hrKind(m[2])); if (hi) curHroms.add(hi.key); } }
  for (const tw of lineTown) if (tw && tw.hrom) curHroms.add(tw.hrom);
  // підказка «яке місто»: міста й громади з допису; Нікополь за замовчуванням — лише якщо допис не називає іншого міста/громади
  // (інакше «Міська лікарня | Нікополь» підставлялась у маршрут Марганця)
  const named = lines.filter((l, k) => lineTown[k] !== undefined).map(norm).join(' ') + ' ' + [...curHroms].map(norm).join(' ');
  const hint = named + (/марганец|покров|мирив|червоногриг|томак|мозол|грушив|зеленодол|нововоронц/.test(named) ? '' : ' ' + norm(DEF.name || ''));
  const ctxAt = k => { for (let d = 0; d < lines.length; d++) { if (lineTown[k - d]) return lineTown[k - d]; if (lineTown[k + d]) return lineTown[k + d]; } return ctx; };
  const tracks = [], dbg = [], unres = [];
  const lineLoc = [];
  QC = []; const twn = k => { const c = tm0 => (tm0 && tm0.name) || ''; return c(lineTown[k] || ctxAt(k) || ctx); };
  let cur = null, pending = false;
  const newTrack = (type, status, header) => { cur = { type, status, count: 1, pts: [], header: header || '' }; tracks.push(cur); return cur; };
  const addPt = (tr, x, at, isCur) => { const l = tr.pts[tr.pts.length - 1]; if (!l || l.label !== x.label) tr.pts.push({ ...x, t: at, cur: !!isCur }); };
  for (let li = 0; li < lines.length; li++) {
    const raw = lines[li];
    const st0 = /🟢|✅|☑/u.test(raw) ? 'ended' : /🔴|🟠|🟡|🚨|⚠|❗|‼/u.test(raw) ? 'active' : null;
    const s = raw.replace(/^[^\p{L}\p{N}]+/u, '').trim();
    let tm = s.match(/^(\d{1,2})[:.](\d{2})\s*[-–—:]?\s*(.*)$/);
    if (tm && s[tm[1].length] === '.' && isDateDM(+tm[1], +tm[2], postT)) tm = null;   // «21.12 Загроза FPV» — дата
    const body = (tm ? tm[3] : s).trim(), nb = norm(body);
    if (!nb) continue;
    if (!tm && PORADY.adviceLine(body)) { dbg.push([raw, 'порада (не загроза) — не показується']); continue; }
    const ty = typeOf(nb), isEnd = END.test(nb) && !CONT.test(nb), isSkip = SKIP.test(nb);
    const at = (tm ? itemTime(postT, +tm[1], +tm[2]) : postT) + (lines.length - li) * 50;
    if (nb.length <= 140 && !isEnd && (POTEN.test(nb) || DUEL.test(nb))) {   // попередження одним рядком, з часом чи без
      const duel = DUEL.test(nb), pt = duel ? 'arty' : POT_KAB.test(nb) ? 'kab' : ARTSEC.test(nb) ? 'arty' : ty;
      if (pt) { const tr = newTrack(pt, 'active', body); if (!duel) tr.pot = 1; if (pt === 'arty') tr.scatter = true; tr.lastT = at; tr.unres = [duel ? 'Артдуель' : 'Попередження каналу, без місця'];
        dbg.push([raw, duel ? 'артобстріл: артдуель, без місця' : 'попередження: потенційна загроза — ' + TYPESN[pt]]); continue; }
    }
    if (/^(?:в |у )?напрям\S* (?:руху )?уточн/.test(nb)) {   // канал ще не знає, куди летить: це не транзит за межі району
      if (!cur || cur.skip) newTrack(cfg.defaultType || 'other', st0 || 'active');
      cur.lastT = Math.max(cur.lastT || 0, at); if (!cur.pts.length) (cur.unres = cur.unres || []).push(body); dbg.push([raw, 'канал ще уточнює напрямок — не місце і не напрямок']); continue;
    }
    if (isEnd && !(ty && !tm)) { if (cur && !cur.skip) { cur.status = 'ended'; cur.endK = endKindOf(body); cur.lastT = Math.max(cur.lastT || 0, at); } dbg.push([raw, 'завершення загрози']); continue; }
    if (!tm && SKIPSEC.test(nb)) { cur = { skip: true }; dbg.push([raw, 'розділ не показується (наші сили)']); continue; }
    if (!tm && ARTSEC.test(nb) && !/працюю?т наши|работают наши|наши /.test(nb)) {
      const tr = newTrack('arty', st0 || 'active', body); tr.scatter = true;
      const L = locate(body, false, ctx, hint); if (L.town) ctx = L.town; L.locs.forEach((x, k) => addPt(tr, x, at + k, false));
      dbg.push([raw, 'артобстріл' + (L.locs.length ? ' → ' + L.locs.map(x => x.label).join(', ') : ' (заголовок)')]); continue;
    }
    if (cur && cur.skip && !(ty && !tm)) { dbg.push([raw, 'не показується']); continue; }
    if (isSkip && !(cur && cur.type === 'arty' && tm && !/прилит|прилет|влучан|влучил|попадан|вибух|взрив|наслидк|загин|загибл|погиб|постражд|пострада|поранен|ранен|пошкодж|повреж|руйн|зруйн|пожеж|пожар|горит/.test(nb))) { dbg.push([raw, 'не показується (влучання/наслідки/ППО/наші сили)']); continue; }
    if (!tm && ty) {
      const L = isEnd ? { locs: [] } : locate(body, false, ctx, hint);
      if (L.town) ctx = L.town;
      if (L.locs.length) {   // звичайний текст з місцем
        const groups = DIRW.test(nb) && L.locs.length > 1 ? [L.locs] : L.locs.map(x => [x]);
        for (const g of groups) { const tr = newTrack(ty, st0 || 'active', body); tr.count = countOf(nb, body); g.forEach((x, k) => addPt(tr, x, at + k, k === g.length - 1)); }
        dbg.push([raw, TYPESN[ty] + ' → ' + L.locs.map(x => x.label + ' (' + x.acc + ')').join(', ')]);
      } else {               // заголовок «Загроза FPV»
        newTrack(ty, st0 || (isEnd ? 'ended' : 'active'), body).count = countOf(nb, body);
        dbg.push([raw, 'заголовок: ' + TYPESN[ty] + (cur.status === 'ended' ? ' (завершено)' : '')]);
      }
      continue;
    }
    if (!tm && !cur) { dbg.push([raw, '—']); continue; }
    if (tm && PR && PR.offLine(body)) { dbg.push([raw, 'власник карти сказав не показувати цю назву']); continue; }
    const mis = tm && !farCity(body) ? ch === ZCH && ZAKR ? ZAKR.at(body) : misLocate(body, postN) : null;   // «Напрямок НПТЗ» — теж місце каналу, а «напрямок - м. Запоріжжя» — транзит
    if (!mis && /^(транзит|напрям|в напрям|у напрям|курс|курсом|в бик|у бик|в сторону|у сторону|рухаеться (?:на|в|у)(?= )(?! район)|рухается (?:на|в|у)(?= )(?! район)|летить (?:на|в|у)(?= )|прямуе)/.test(nb)) {
      if (!cur || cur.skip) newTrack(ty || cfg.defaultType || 'other', st0 || 'active');
    if (ty) cur.count = Math.max(cur.count || 1, countOf(nb, body));   // «14:00 10-15 шахедів…» — кількість і в рядку з часом
      const tgtTxt = body.replace(/^\s*(транзит(ом)?|напрям(ок|ку)|в напрямку|у напрямку|курс(ом)?|в бік|у бік|в сторону|у сторону|рухається|летить|прямує)\s*(?:(?:в|у)\s+(?:бік|напрямку|сторону)|(?:на|до|в|у)(?=\s))?\s*[-–—:]?\s*/i, '').trim();   // «Напрямок Вокзал»: перша літера назви — не прийменник
      const LT = tgtTxt ? locate(tgtTxt, true, tm ? ctxAt(li) : ctx, hint) : { locs: [] };
      // «в напрямку м. Кривий Ріг», «напрямок - м. Запоріжжя» — велике місто за межами району, а не схожа назва поруч (29.12, 22:31: карта прочитала
      // Кривий Ріг як «Цех №2 Криворізької ТЕС» у Зеленодольську: підпис був хибний, а без слова «транзит» туди летів би й значок)
      const g = ch === ZCH && ZAKR && ZAKR.at(tgtTxt) || (farHead(tgtTxt) ? null : LT.locs[0]);   // закритий чат: назва — підпис рядка таблиці
      const tw = { label: (g && inRegion(g) ? g.label : tgtTxt.replace(/^м\.?\s*/i, '')) || 'невідомо', ...(g && inRegion(g) ? { lat: g.lat, lon: g.lon } : {}), transit: /^транзит/.test(nb) || !(g && inRegion(g)), t: at };
      // напрямків у нитці може бути кілька: діє найновіший, а рядки йдуть від нового до старого (2.01, №87: «13:59 Транзит на Дніпро» нижче мав ще «13:50 Транзит на Кривий Ріг», і карта лишала старий)
      if (!cur.toward || tw.t > cur.toward.t) cur.toward = tw;
      { const fc = farCity(tgtTxt); if (fc && tw.transit) tw.far = fc; else if (tw.transit) { const ob = farObl(tgtTxt); if (ob) tw.obl = ob; } }   // «транзит у бік Запоріжжя» — до межі міста; «… Херсонщини» — у бік області   // «транзит у бік Запоріжжя» — значок летить до межі міста
      cur.lastT = Math.max(cur.lastT || 0, at);
      dbg.push([raw, 'напрямок руху → ' + tw.label + (tw.transit ? ' (транзит, за межі району)' : '') + ' — не позиція']);
      continue;
    }
    if (!cur || cur.skip) newTrack(ty || cfg.defaultType || 'other', st0 || 'active');
    if (ty) cur.count = Math.max(cur.count || 1, countOf(nb, body));   // «14:00 10-15 шахедів…» — кількість і в рядку з часом
    const bodyMain = body.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim() || body;
    let L = mis ? { locs: [mis], town: lineTown[li] || null, pending: false } : locate(bodyMain, !!tm, tm ? ctxAt(li) : ctx, hint);
    if (!L.locs.length && bodyMain !== body) { const inner = (body.match(/\(([^)]*)\)/) || [])[1]; if (inner) { const L2 = locate(inner, !!tm, tm ? ctxAt(li) : ctx, hint); if (L2.locs.length) L = L2; } }
    if (L.town) ctx = L.town;
    if (L.vague) { dbg.push([raw, 'загальне місце — без точки']); continue; }
    cur.lastT = Math.max(cur.lastT || 0, at);
    if (L.locs.length && !inRegion(L.locs[0])) { const alt = L.locs.find(inRegion);
      if (alt) L.locs = [alt, ...L.locs.filter(x => x !== alt)];
      else { dbg.push([raw, 'поза районом — відкинуто: ' + L.locs[0].label]); QC.push({ name: body, town: twn(li), li, status: 'під питанням', guess: 'знайдено поза районом: ' + L.locs[0].label, sample: raw }); L.locs = []; continue; } }
    if (L.locs.length) { addPt(cur, { ...L.locs[0], raw: body, nm: norm(mainName(body)).slice(0, 40), ...(VMAX[cur.type] > 200 ? { rk: rowKey(rawLines[li]) } : {}) }, at, /🔺|▲|📍|➡|🔻/u.test(raw)); lineLoc[li] = L.locs[0]; dbg.push([raw, '→ ' + L.locs[0].label + ' (' + L.locs[0].acc + ')']);
      if (L.locs[0].src || /^пошук/.test(L.locs[0].acc)) QC.push({ name: body, town: twn(li), li, status: 'під питанням', guess: L.locs[0].label + ' (' + (L.locs[0].src || L.locs[0].acc) + ')', sample: raw }); }
    else if (tm) { pending = pending || L.pending; unres.push(body); if (!L.pending) QC.push({ name: body, town: twn(li), li, status: 'не знайдено', sample: raw }); (cur.unres = cur.unres || []).push(body); dbg.push([raw, L.pending ? 'шукаю в OpenStreetMap…' : 'НЕ ЗНАЙДЕНО']); }
    else dbg.push([raw, '—']);
  }
  const onSeg = (p, a, b) => { const kx = Math.cos(a.lat * R), dx = (b.lon - a.lon) * kx, dy = b.lat - a.lat;
    let u = ((p.lon - a.lon) * kx * dx + (p.lat - a.lat) * dy) / (dx * dx + dy * dy || 1); u = Math.max(0, Math.min(1, u));
    return { lat: a.lat + dy * u, lon: a.lon + (b.lon - a.lon) * u }; };
  const out = tracks.filter(tr => tr.pts.length).map((tr, k) => {
    tr.pts.sort((a, b) => (a.cur - b.cur) || (a.t - b.t));
    tr.pts.forEach((p, j) => {
      if (!p.seg) return;
      const nb = [tr.pts[j - 1], tr.pts[j + 1]].filter(q => q && !q.seg);
      if (nb.length) Object.assign(p, onSeg({ lat: nb.reduce((a, q) => a + q.lat, 0) / nb.length, lon: nb.reduce((a, q) => a + q.lon, 0) / nb.length }, p.seg[0], p.seg[1]));
    });
    if (tr.type === 'arty') {   // зона обстрілу: лише район/село, координати огрублені до ~1 км — без точних місць
      tr.scatter = true;
      tr.pts = tr.pts.map(p => { const fine = !['село', 'місто', 'громада', 'район', 'центр'].includes(p.acc);
        return { ...p, lat: Math.round(p.lat * 100) / 100, lon: Math.round(p.lon * 100) / 100, label: fine ? (townAt(p) ? 'район: ' + townAt(p).name : p.label.split(',').slice(-1)[0].trim()) : p.label, acc: fine ? 'район' : p.acc }; })
        .filter((p, i, a) => a.findIndex(q => q.label === p.label) === i);
    } else {
    bestPath(tr.pts, tr.type);
    dropOutliers(tr, dbg, unres);
    // «Марганець» після «Грушівський кар'єр, Марганець» — повтор того самого міста, прибираємо; але сусіднє місто на шляху (Червоногригорівка після Марганця) — ні
    // Останній рядок лишаємо завжди: позначка 🔺 (cur) зникає, коли ціль завершилась чи канал дописав «транзит», і ціль стрибала назад на старт
    // (25.12, №62: «22:19 Марганецька МТГ, 22:21 Червоногр. СТГ, 22:26 Впав в акваторії» — сплеск за 12,6 км). Місто з таблиці — точне місце, а не повтор громади,
    // і для FPV, і для шахеда. Назва громади місця не повторює: «09:46 Томаківська СТГ, 09:46 сел. Томаківка» —
    // Томаківка тут перше місце маршруту (30.12: з трьох транзитів на Дніпро вона випадала)
    tr.pts = tr.pts.filter((p, i, a) => i === 0 || i === a.length - 1 || p.cur || p.tb || !['місто', 'громада'].includes(p.acc) ||
      !tr.pts.slice(0, i).some(q => km(q, p) < 10 && !(p.tb && q.acc === 'громада') && (p.acc === 'громада' || norm(q.label).includes(norm(mainName(p.label)).slice(0, 6)))));
    startOverWater(tr);
    }
    if (tr.type !== 'arty') {
    // «Мирівська СТГ», «Томаківська СТГ» тощо — це лише назва громади, а не місце дрона. Центр громади може бути
    // за 20+ км від реальних точок, тож лінію з нього не малюємо, якщо далі є конкретне місце.
    while (tr.pts.length > 1 && tr.pts[0].acc === 'громада') tr.pts.shift();
    // «Нікополь», «Покровська СТГ» посеред маршруту — це підказка, де шукати, а не місце дрона: центр міста дає зиґзаґ
    // але місто, через яке ціль справді пролітає (Покров між Приміським і Шолоховим), лишаємо — це важлива точка маршруту
    // Місто, яке в таблиці власника є місцем (Марганець, Покров, Томаківка, Апостолове, Зеленодольськ), — точка маршруту завжди, хоч би ціль там і розвернулась:
    // поки воно останнє, карта його показує, тож із наступним рядком воно не має зникати (2.01, шахед №87: «Гранітне, Апостолове, Зеленодольськ, Рудник» —
    // щойно канал дописав Рудник, обидва міста пропали, і слід став прямою Гранітне → Рудник). «Нікополь» у таблиці — рядок громади, він і далі підказка
    tr.pts = tr.pts.filter((p, i, a) => i === 0 || i === a.length - 1 || !['місто', 'громада'].includes(p.acc) ||
      (p.acc === 'місто' && (p.tb || km(a[i - 1], p) + km(p, a[i + 1]) <= km(a[i - 1], a[i + 1]) * 1.25 + 2)));
    // одне й те саме місце двічі поспіль — одна точка
    tr.pts = tr.pts.filter((p, i, a) => i === 0 || p.label !== a[i - 1].label);
    }
    // сумнівні «?» далеко від маршруту (інша громада, збіг назви) — не показуємо зовсім
    if (tr.doubt) tr.doubt = tr.doubt.filter(d => tr.pts.some(p => km(p, d) < 8));
    tr.pts = tr.pts.map(({ seg, alts, hrom, raw, tb, ...p }) => p);
    // рядок лише з громадою («22:21 Червоногр. СТГ»): точка — центр громади (від неї рахуються старти й сповіщення), а aim — точка громади
    // з таблиці власника; сторінка показує, що ціль летить у бік громади, а не стоїть над селом (25.12)
    // те саме для голого «Нікополь»: у таблиці це теж рядок громади (region), а не місце; Марганець і Покров у таблиці — місця, вони точні
    for (const p of tr.pts) if (p.acc === 'громада' || p.acc === 'місто') { const a = MIS.region(String(p.label).replace(/ \(громада\)$/, '')); if (a) p.aim = a;
      // місто-громада («Нікополь»): межа його громади — щоб сторінка вела ціль до найближчої межі, як і для громад
      if (a && p.acc === 'місто') { const h = HROMS.find(h => h.lines && h.kind === 'm' && norm(h.centreName || '') === norm(p.label)); if (h) p.hr = h.key; } }
    // «Біля нашого берега» (25.12, власник): поки канал називає лише громаду, ціль кружляє біля нашого берега цієї громади — за 1 км від найближчого
    // до неї місця громади з таблиці, з боку, звідки вона летить (від попередньої точки; для першого рядка — від старту над водою). Лише місця
    // на правому березі. Ціль уже біля такого місця (ближче 1,5 км) — нічого не міняємо.
    // Перший і єдиний рядок — громада, для якої старту над водою немає («🔺 08:19 Мирівська СТГ»): FPV летить від ЛБЗ, тож це місце громади, найближче
    // до ЛБЗ (Вищетарасівка: так канал далі й пише у 85% випадків), а не її центр за 17 км від берега
    tr.pts.forEach((p, i) => { const st = i === 0 && / — (від ЛБЗ|над водосховищем)$/.test(String(p.label || '')), one = i === 0 && !st && tr.pts.length === 1 && p.acc === 'громада' && FRONT_START[tr.type];
      if (!(st || one || (i > 0 && p.aim))) return;
      const nm = String(p.label).replace(/ — (від ЛБЗ|над водосховищем)$/, '').replace(/ \(громада\)$/, ''), rg = MIS.region(nm); if (!rg && !one) return;
      const z = shoreOf(nm, tr.type, st ? p : one ? null : tr.pts[i - 1], p.aim || p); if (z) p.shore = z; });
    const doubt = (tr.doubt || []).map(({ seg, alts, hrom, raw, tb, ...p }) => p);
    return { id: post + '#' + k, type: tr.type, status: tr.status, count: tr.count, t: tr.status === 'ended' ? Math.max(tr.pts[tr.pts.length - 1].t, tr.lastT || 0) : tr.pts[tr.pts.length - 1].t, pts: tr.pts,
      header: tr.header, ...srcOf(ch, post), ...(tr.pot ? { pot: 1 } : {}), ...(tr.endK ? { endK: tr.endK } : {}), ...(doubt.length ? { doubt } : {}), ...(tr.toward ? { toward: tr.toward } : {}) };
  });
  // Загроза є, але жодного місця не вдалося визначити — все одно показуємо (у списку, без точки на карті),
  // щоб карта ніколи не «мовчала», коли канал пише про загрозу.
  tracks.filter(tr => !tr.skip && !tr.pts.length && tr.type).forEach((tr, k) => {
    out.push({ id: post + '#n' + k, type: tr.type, status: tr.status, count: tr.count, t: tr.lastT || postT, pts: [], nopos: true,
      lines: (tr.unres || []).slice(0, 4), header: tr.header, ...srcOf(ch, post), ...(tr.pot ? { pot: 1 } : {}), ...(tr.endK ? { endK: tr.endK } : {}), ...(tr.toward ? { toward: tr.toward } : {}) });
  });
  for (const q of QC) if (!q.near && q.li != null) {   // сусідні знайдені рядки того ж допису — щоб було зрозуміло, де шукати
    const vg = x => ['місто', 'громада', 'водосховище', 'центр'].includes(x.acc);   // загальні місця — лише якщо нічого точнішого
    const find = (from, step) => { let fb = null; for (let k = from; k >= 0 && k < lines.length; k += step) if (lineLoc[k]) { if (!vg(lineLoc[k])) return lineLoc[k]; fb = fb || lineLoc[k]; } return fb; };
    const a = find(q.li - 1, -1), b = find(q.li + 1, 1);     // вище = пізніше, нижче = раніше
    q.near = [b, a].filter(Boolean);
  }
  const qs = QC; QC = null; noteQ(post, qs);
  return { tracks: out, dbg, unres, pending };
}
const TYPESN = { arty: 'артобстріл', kab: 'КАБ', missile: 'ракета', fpv: 'FPV', molniya: 'Молнія', lancet: 'Ланцет', orlan: 'Орлан', zala: 'ZALA', supercam: 'Supercam', mavic: 'Мавік/скиди', drone: 'шахед', recon: 'розвідник', uav: 'БпЛА (тип не визначено)', other: 'загроза' };

// ---------- Читання каналу (публічна веб-версія t.me/s/…) ----------
// «&#99999999;» у дописі раніше кидав помилку й зупиняв читання каналу через t.me на 2 години
const safeCP = n => Number.isInteger(n) && n > 0 && n <= 0x10FFFF && !(n >= 0xD800 && n <= 0xDFFF) ? String.fromCodePoint(n) : '\uFFFD';
function clean(h) {
  return h.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, n) => safeCP(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => safeCP(parseInt(n, 16))).replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}
const chStat = {};
// Журнал розпізнаних дописів за 3 доби — для аналізу помилок (лише текст публічних каналів і що з нього розпізнано)
const HFILE = path.join(DIR, 'history.json');
let HIST = {}, hDirty = false, hVer = 0;   // hVer — щось змінилось у журналі дописів (новий, виправлений чи прибраний допис)
const NYT = require('./nytky');   // який новий допис продовжує який старий
CACHE_GET[HFILE] = () => HIST;
// Збережений журнал + те, що цей запуск уже встиг прочитати. Коли допис побачено вперше і коли його прибрано, лишається зі збереженого: за цим
// видно, чи новий допис продовжує старий, чи це друга ціль (nytky.js). Раніше після перезапуску всі дописи ставали «щойно побаченими»
function histMerge(h) {
  if (!h || typeof h !== 'object') return; const cur = HIST; HIST = { ...h, ...cur };
  for (const k in cur) { const a = h[k], b = cur[k]; if (!a || a === b) continue; if (a.at && a.text === b.text && !(b.at < a.at)) b.at = a.at; if (a.del && !b.del && !posts.has(k)) b.del = a.del; }
  hVer++;
}
CACHE_MERGE[HFILE] = h => { histMerge(h); histPosts(); logTodo = true; };
(async () => { histMerge(await readCache(HFILE, 120000)); histPosts(); logTodo = true; })();
// Сторінка каналу показує останні 20 дописів, а новий сервер знав лише їх: решта цілей зникала з карти, а дві різні на мить ставали однією.
// Дописи, які попередній сервер бачив і які канал не прибирав, повертаємо на карту одразу
function histPosts(now = Date.now()) {
  let n = 0; for (const [post, h] of Object.entries(HIST)) { if (posts.has(post) || !h || !h.t || h.del || h.gone || now - h.t > TTL) continue; const [ch, id] = post.split('/'); if (!CHANNELS.includes(ch)) continue;
    const at = h.at; if (ingest(ch, +id, h.t, h.orig ?? h.text, 'hist')) { n++; const q = posts.get(post); if (at) { q.seen = q.changed = at; if (HIST[post]) HIST[post].at = at; } } }
  if (n) bump(); return n;
}
// Оновлення карти: новий сервер запускається, поки старий ще працює, і читав збережене до того, як старий це зберіг. Дописи, які канал прибрав за
// останню годину, губились, нитки рвались, і номери зсувались (27.12, 23:26: бракувало 52 дописів; 28.12, 11:17: ще 10). Тепер, перш ніж приймати
// відвідувачів, новий сервер бере журнал дописів просто у старого — за адресою самої карти, якою той ще відповідає
let handOk = false;
function handTake(list) {
  const h = {}; let n = 0; for (const x of Array.isArray(list) ? list : []) { if (!x || !/^\w+\/\d+$/.test(x.post) || !(x.t > 0) || typeof x.text !== 'string') continue; const { post, time, ...v } = x; h[post] = v; n++; }
  if (n) { histMerge(h); handOk = hDirty = true; histPosts(); } return n;
}
// Беремо дописи від київської півночі (і 3 год до неї): їх досить, щоб цілі й номери були ті самі, а старий сервер не завмирає, збираючи всі 72 год.
// Решта за хвилину приходить зі збереженого
const handHours = (now = Date.now()) => { let h = 1; while (h < 25 && kyivDay(now - h * 3600e3) === kyivDay(now)) h++; return h + 3; };
async function handover(base, get = fetch, ms = 8000) {
  if (!base) return 0; const t0 = Date.now();
  try { const r = await get(base + '/api/history?h=' + handHours(), { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error('HTTP ' + r.status); const n = handTake(await r.json()); log('від попереднього сервера: дописів ' + n + ' за ' + (Date.now() - t0) + ' мс'); return n; }
  catch (e) { log('попередній сервер не відповів — журнал візьму зі збереженого:', e.message); return 0; }
}
const histNote = (post, p) => {
  const was = HIST[post];
  HIST[post] = { t: p.t, text: p.text, ...(p.orig !== undefined ? { orig: p.orig } : {}), dbg: (p.dbg || []).slice(0, 40), route: (p.tracks || []).map(tr => ({ type: tr.type, end: !!tr.end,
    pts: tr.pts.map(q => [q.label, q.acc, +q.lat.toFixed(5), +q.lon.toFixed(5)]), doubt: (tr.doubt || []).map(q => q.label) })), at: was && was.at && was.text === p.text ? was.at : Date.now() };
  hDirty = true; hVer++;
};
const histTouch = () => { hVer++; };
// Канал прибрав допис (оновлюючи ціль, він видаляє попередній) — запам'ятовуємо, коли це помічено: так видно, яку саме ціль продовжує новий допис
function histDel(ch, ids, lo, hi, now = Date.now()) {
  for (const k in HIST) { if (!k.startsWith(ch + '/')) continue; const id = +k.slice(ch.length + 1); if (!(id > lo && id < hi)) continue; const h = HIST[k];
    if (ids.has(id)) { if (h.del) { delete h.del; hDirty = true; hVer++; } } else if (!h.del) { h.del = h.gone || now; hDirty = true; hVer++; } }
}
// ===== Скільки було загроз насправді =====
// Канал на кожну загрозу веде «нитку»: щоразу новий допис зі всім списком (🔺 нове місце, ◻️ попередні). Одна нитка = одна загроза.
// Рахуємо нитки одного каналу (того, де їх найбільше — ShoKudaNik і warningNK дзеркальні), щоб не множити ту саму ціль.
const thLine = l => l.replace(/^[^0-9A-Za-zА-Яа-яЄєІіЇїҐґ]*/, '').replace(/\s+/g, ' ').trim().toLowerCase();
const rowKey = l => { const q = thLine(String(l).replace(/^\s*(🔺|◻️)\s*/u, '')); return /^\d:/.test(q) ? '0' + q : q; };   // рядок допису так, як його бачать нитки: «16:25 с. добра надія»
const thType = h => { if (POTEN.test(norm(h.text || '')) && String(h.text).length < 200) return null;   // попередження — не загроза, у підсумки дня не йде
  const r = (h.route || []).find(x => x.type); if (r) return r.type === 'mavic' ? 'fpv' : r.type;
  const hd = (h.text || '').split('\n')[0]; return /fpv|фпв/i.test(hd) ? 'fpv' : /шахед|бпла|мопед/i.test(hd) ? 'drone' : /артобстр|обстріл/i.test(hd) ? 'arty' : /ракет/i.test(hd) ? 'missile' : /каб/i.test(hd) ? 'kab' : null; };
const thEnd = /впав|сигнал зник|відбій|збит|знищ|завершен/i;
const thEndL = x => thEnd.test(x) && !CONT.test(norm(x));
// рядок нитки — місце для підсумку, а не кінець чи напрямок: «Знешкоджено», «Вилетів за межі», «Транзит…» (23.12: «Знешкоджено» було третім у «Найчастіше згадуваних місцях»)
const isThPlace = x => !!x && !thEnd.test(x) && !END.test(norm(x)) && !/^(транзит|напрямок|уражен|дорозвід|загроза)/i.test(x);   // «1 збит, 1 продовжує рух» — нитка не завершена
// як саме ціль зникла — для анімації на карті: «down» (знешкоджено — людям показуємо як «lost», див. endPub), «water» (упала у воду — сплеск), «lost» (сигнал зник / відбій)
const END_DOWN = nre(/збит|сбит|збил|сбил|знищ|уничтож|знешкодж|обезвред|нейтраліз|нейтрализ|подавлен|придушен|заглушен|приземл/);
const END_WATER = nre(/акватор|водосхов|(?:^| )(?:у|в) вод|(?:^| )(?:у|в) (?:дніпр|днепр|річк|реку|затон|лиман)|кахов/);
const END_FALL = nre(/впав|упал|впала|упала|падін|паден|детонац|зник|пропал/);
// «Вилетів за межі району» і «Відбій загрози» — не «сигнал зник»: у першому випадку ціль полетіла далі, у другому канал зняв загрозу. «Впав на відкритій
// території» — не в самому селі, яке названо перед цим.
const END_OUT = nre(/за меж|за предел/), END_CLEAR = nre(/відбій|отбой/), END_OPEN = nre(/відкрит\S* (?:територ|місцев)|открыт\S* (?:террит|местн)/);
const endKindOf = t => { const x = norm(String(t || '')); return END_DOWN.test(x) ? 'down' : END_WATER.test(x) && END_FALL.test(x) ? 'water' : /впав|упал|впала|упала|детонац/.test(x) ? (END_OPEN.test(x) ? 'open' : 'fell') : END_OUT.test(x) ? 'out' : END_CLEAR.test(x) ? 'clear' : 'lost'; };   // fell — упала на землю (без вибуху на карті)   // «Транзит у напрямку…» — це напрямок руху, ціль ще летить
// Людям «знешкоджено» не показуємо (27.12, власник: «хай зникає як наче сигнал зник»): усе, що віддає сайт, має в такої цілі той самий кінець, що й
// «сигнал зник». Сам сервер, мережі, підсумки й адмін-панель далі знають справжній.
const endPub = e => { const h = e.header && END_DOWN.test(norm(e.header)); if (e.endK !== 'down' && !h) return e; const o = { ...e }; if (o.endK === 'down') o.endK = 'lost'; if (h) o.header = ''; return o; };
const peremPub = r => r && Array.isArray(r.list) ? { ...r, list: r.list.map(x => x.end && END_DOWN.test(norm(x.end)) ? { ...x, end: 'Сигнал зник' } : x) } : r;
let thMemo = { k: '', v: null };
// Одна нитка каналу = одна загроза. Склеювання інколи лишало дві «активні» загрози з однієї нитки:
// а) канал-дзеркало (huevuy_mn) не публікує «Відбій» — його стара нитка висіла другою загрозою;
// б) маршрут розривався на неможливому стрибку — старий шматок висів активним ще пів години.
// Тепер: загроза бере нитку свого останнього допису; нитка з «Відбоєм» — завершена; з кількох активних у нитці лишається найсвіжіша.
function threadEnded(out, now) {
  const tn = x => x === 'mavic' ? 'fpv' : x;   // нитка «FPV» і Mavic у ній — один тип
  const th = threatChains(); if (!th.list.length) return;
  const by = new Map();
  for (const o of out) {
    if (o.status === 'ended' || o.video || o.led) continue;   // led — основний канал просто зараз тримає про неї окремий допис: вона не завершена й не копія іншої
    const c = th.postMap.get(String(o.id).split('#')[0]); if (!c || !c.id || c.type !== tn(o.type)) continue;
    if (c.end && c.t1 >= o.t - 60000) { o.status = 'ended'; o.closedBy = 'thread'; o.endK = o.endK || c.endK; continue; }
    const key = c.id + '|' + (String(o.id).split('#')[1] || '0');      // окремі цілі в одній нитці (#0, #1…) — не копії одна одної
    const g = by.get(key); if (g) g.push(o); else by.set(key, [o]);
  }
  // «Шахед в бік Зорі!», «Борисівка.» — короткі вигуки без часу (huevuy_mn) поруч із загрозою, яку веде основний канал:
  // це уточнення до неї, а не ще один шахед (інакше лічильник «бачив» 4 шахеди при 3 нитках)
  const act = out.filter(o => o.status !== 'ended' && !o.video);
  for (const o of act) {
    if (th.postMap.get(String(o.id).split('#')[0]) || (o.srcs && o.srcs.length > 1) || o.pts.length > 2) continue;
    const h = HIST[String(o.id).split('#')[0]]; if (!h || /\d{1,2}[:.]\d{2}/.test(h.text || '')) continue;
    const l = o.pts[o.pts.length - 1]; if (!l) continue;
    const host = out.find(x => x !== o && tn(x.type) === tn(o.type) && !x.video && th.postMap.get(String(x.id).split('#')[0]) &&
      Math.abs(x.t - o.t) < 10 * 60000 && x.pts.slice(-4).some(q => km(q, l) < 25));
    if (host) { o.status = 'ended'; o.closedBy = 'hint'; o.hintOf = host.id; }
  }
  for (const g of by.values()) if (g.length > 1) {
    g.sort((a, b) => b.t - a.t);
    for (const o of g.slice(1)) { o.status = 'ended'; o.closedBy = 'same-thread'; g[0].count = Math.max(g[0].count || 1, o.count || 1); }
  }
}
const thRows = new WeakMap();   // рядки допису з часом: усі, без рядків про кінець, і чи ціль завершена
function rowsOf(h) {
  let x = thRows.get(h); if (x && x.text === h.text) return x;
  const rows = String(h.text || '').split('\n').map(q => q.replace(/^\s*(🔺|◻️)\s*/u, '')).filter(q => /^\W*\d{1,2}:\d\d/.test(q)).map(thLine).map(q => /^\d:/.test(q) ? '0' + q : q), all = new Set(rows);
  const core = new Set(), endRow = q => thEndL(q) || (END.test(norm(q)) && !CONT.test(norm(q))); let ended = /^[^\p{L}\p{N}]*(🟢|✅)/u.test(String(h.text || '')); for (const q of all) if (endRow(q)) ended = true; else core.add(q);
  thRows.set(h, x = { text: h.text, all, core, ended, n: rows.filter(q => core.has(q)).length, type: thType(h) }); return x;
}
// чи про одну загрозу дві нитки: кожен рядок коротшої є в довшій (назва та сама, хвилина ±2; один рядок із трьох і більше канал міг виправити).
// Єдиний рядок має збігтись точно, а на хвилину може різнитись, лише якщо основний канал цю загрозу ще веде. Більше число — схожіші
function thAlike(c, o) {
  const [a, b] = c.core.size <= o.core.size ? [c.core, o.core] : [o.core, c.core]; if (!a.size) return 0; const mm = q => +q.slice(0, 2) * 60 + +q.slice(3, 5); let n = 0, miss = 0;
  for (const x of a) { if (b.has(x)) { n += 1; continue; } const w = x.slice(6), t = mm(x), lim = a.size === 1 ? 1 : 2; let ok = false; for (const y of b) if (y.slice(6) === w && Math.abs((mm(y) - t + 2160) % 1440 - 720) <= lim) { ok = true; break; }
    if (!ok) { if (++miss > (a.size > 2 ? 1 : 0)) return 0; } else { if (a.size === 1 && [...o.last].some(thEndL)) return 0; n += .5; } }
  return n ? n + 1 / (2 + Math.abs(c.t0 - o.t0) / 60000) : 0;
}
function threatChains() {
  const k = Object.keys(HIST).length + '|' + hVer + '|' + Math.floor(Date.now() / 60000); if (thMemo.k === k) return thMemo.v;
  const byCh = {}, now = Date.now();
  for (const [post, h] of Object.entries(HIST)) { const ch = post.split('/')[0]; (byCh[ch] = byCh[ch] || []).push([+post.split('/')[1] || 0, post, h]); }
  const all = {};
  for (const [ch, arr] of Object.entries(byCh)) {
    arr.sort((a, b) => a[0] - b[0]); const out = [], L = [];
    for (const [id, post, h] of arr) { const r = rowsOf(h); if (r.all.size && r.type) L.push({ id, post, h, t: h.t, seen: h.at || 0, type: r.type, core: r.core, n: r.n, all: r.all, ended: r.ended, del: h.del || h.gone || 0, stands: posts.has(post) }); }
    const prev = NYT.link(L, now), cOf = new Map();
    for (const x of L) { const h = x.h, c = cOf.get(prev.get(x.id));
      const pts = (h.route || []).flatMap(r => r.pts || []).filter(q => q && q[2]);
      if (c) { c.last = x.all; c.core = x.core; c.t1 = h.t; c.posts.push(x.post); if (pts.length) c.pt = pts[pts.length - 1]; for (const q of x.all) c.lines.add(q); cOf.set(x.id, c); }
      else { const c = { type: x.type, t0: h.t, t1: h.t, last: x.all, core: x.core, lines: new Set(x.all), posts: [x.post], ch, pt: pts.length ? pts[pts.length - 1] : null }; out.push(c); cOf.set(x.id, c); }
    }
    all[ch] = out;
  }
  // основний канал — перший у списку, доки він справді веде загрози: за самою кількістю ниток він майже рівний із дзеркалом, і всі номери «перестрибували» б
  const most = Object.keys(all).sort((a, b) => all[b].length - all[a].length)[0], prim = (all[CHANNELS[0]] || []).length * 2 >= (all[most] || []).length && all[CHANNELS[0]] ? CHANNELS[0] : most;
  const P = prim ? all[prim] : [];
  P.forEach(c => { c.id = prim + ':' + c.posts[0]; });
  const postMap = new Map();   // будь-який допис будь-якого каналу → нитка основного каналу
  for (const c of P) for (const pp of c.posts) postMap.set(pp, c);
  const twin = new Set();   // дописи дзеркал, які слово в слово повторюють допис основного каналу: чиї вони, відомо напевно
  // дзеркало пише той самий текст: спершу шукаємо точну копію допису, далі — допис, усі рядки якого в ньому є, і лише потім — схожі місця й час
  const byTxt = new Map(), tkey = x => { const r = rowsOf(HIST[x]); return r.type + '|' + [...r.all].join('|'); };
  for (const c of P) for (const pp of c.posts) { const q = tkey(pp); if (!byTxt.has(q)) byTxt.set(q, []); byTxt.get(q).push([HIST[pp].t, c]); }
  const near = (l, t, w) => { let b = null; for (const [x, c] of l || []) { const d = Math.abs(x - t); if (d < w && (!b || d < b[0])) b = [d, c]; } return b && b[1]; };
  for (const [ch, arr] of Object.entries(all)) if (ch !== prim) for (const c of arr) {
    let m = null; const lone = [];
    for (const pp of c.posts) { const q = near(byTxt.get(tkey(pp)), HIST[pp].t, 3 * 60000); if (q) { postMap.set(pp, q); twin.add(pp); m = q; } else lone.push(pp); }
    if (!lone.length) continue;
    // схожа нитка — лише та, з якою збігаються самі рядки. Немає такої — це загроза, про яку основний канал ще не написав: вона окрема. Раніше її
    // приписували найближчій за часом нитці, і коли та завершувалась, карта показувала завершеною й цю (25.12, 17:10: Вищетарасівка, 11 хв)
    if (!m) { let bs = 0; for (const o of P) { if (o.type !== c.type || o.t0 > c.t1 + 5 * 60000 || o.t1 < c.t0 - 5 * 60000) continue; const n = thAlike(c, o); if (n > bs) { bs = n; m = o; } } }
    if (m) for (const pp of lone) postMap.set(pp, m);
  }
  // денна нумерація: по порядку початку нитки (за київським часом)
  // 2.01 друга половина шахеда №115 встигла побути на карті як №116. Тепер це одна ціль, а номер 116 того дня лишається зайнятим, щоб №117 і далі не зсунулись
  const dayN = {}; for (const c of P.slice().sort((a, b) => a.t0 - b.t0)) { const d = kyivDay(c.t0); c.num = dayN[d] = (dayN[d] || 0) + 1; if (c.posts.includes('ShoKudaNik/225093')) dayN[d]++; c.end = [...c.last].some(x => thEndL(x) || (END.test(norm(x)) && !CONT.test(norm(x)))); if (c.end) c.endK = endKindOf([...c.last].filter(x => thEndL(x) || END.test(norm(x))).join(' ')); }
  thMemo = { k, v: { list: P, postMap, prim, twin } }; return thMemo.v;
}
function thDaystat() {   // календар — із ниток (за дні, які покриває журнал дописів)
  const { list } = threatChains(); if (!list.length) return;
  const d0 = isoDay(Math.min(...list.map(c => c.t0))), fresh = {};
  for (const c of list) { if (PR && c.posts.some(PR.hiddenPost)) continue; const k = isoDay(c.t0); const d = fresh[k] || (fresh[k] = { n: 0, ty: {}, h: Array(24).fill(0), v: 3 }); d.n++; d.ty[c.type] = (d.ty[c.type] || 0) + 1; d.h[kyivHour(c.t0)]++; }
  // перший день журнал покриває вже не весь (72 год), тож він лише доповнює збережене
  for (const [k, v] of Object.entries(fresh)) if (k > d0 || !DAYSTAT[k] || v.n > DAYSTAT[k].n) DAYSTAT[k] = v;
  rDirty = true;
}
setInterval(() => { try { thDaystat(); } catch (e) { log('календар: ' + e.message); } }, 5 * 60000);
const histSave = () => { const lim = Date.now() - 72 * 3600e3; for (const k of Object.keys(HIST)) if (HIST[k].t < lim) delete HIST[k]; return writeCache(HFILE, HIST); };
// раз на годину (і при зупинці): останні 2 години після збою сервер однаково перечитує з каналів; поки йде перемир'я — кожні 15 хв, бо з журналу рахуються порушення
let hTick = 0; setInterval(() => { if (!hDirty || (++hTick % 4 && !(PEREM && PEREM.live(Date.now())))) return; hDirty = false; histSave(); }, 15 * 60000);
// ---------- Нумерація цілей за добу і журнал подій для перегляду (таймлайн, теплова карта, підсумок) ----------
const NFILE = path.join(DIR, 'nums.json'), EVFILE = path.join(DIR, 'evlog.json');
let NUMS = { day: '', n: 0, ids: {} }, EVLOG = {}, DAYSTAT = {}, rDirty = false;
const DSFILE = path.join(DIR, 'daystat.json');
CACHE_GET[NFILE] = () => NUMS; CACHE_GET[EVFILE] = () => EVLOG; CACHE_GET[DSFILE] = () => DAYSTAT;
CACHE_MERGE[NFILE] = a => { if (a && a.ids) NUMS = { ...a, ids: { ...a.ids, ...NUMS.ids }, n: Math.max(a.n || 0, NUMS.n) }; };
CACHE_MERGE[EVFILE] = b => { if (b && typeof b === 'object') { EVLOG = { ...b, ...EVLOG }; logFix(); } };
// Календар активності. До 29.12 кожен перезапуск обрізав день три доби тому: журнал дописів уже покривав лише його вечір, а той неповний підрахунок
// ставав замість повного (26.12: 55 → 18 → 15 цілей). Тепер день із ниток каналу (v3) не замінюють ні підрахунком із журналу цілей (v2), ні меншим.
// kalendar.json — дні, зіпсовані раніше, відновлені з дописів каналу (tools/kalendar.js); fix — день, який був завищений: одну ціль рахували кілька разів
const DAYSEED = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'kalendar.json'), 'utf8')).days || {}; } catch { return {}; } })();
const dayBest = (a, b) => !a ? b : (a.v === 3) !== (b.v === 3) ? (a.v === 3 ? a : b) : b.n > a.n ? b : a;
function dayMerge(c) {
  if (c && typeof c === 'object') for (const [k, v] of Object.entries(c)) if (v && v.n >= 0 && Array.isArray(v.h)) DAYSTAT[k] = dayBest(DAYSTAT[k], v);
  for (const [k, x] of Object.entries(DAYSEED)) { const o = DAYSTAT[k]; if (!o || o.n < x.n || x.fix && o.n !== x.n) DAYSTAT[k] = { n: x.n, ty: { ...x.ty }, h: x.h.slice(), v: 3 }; }
}
CACHE_MERGE[DSFILE] = dayMerge;
(async () => { const a = await readCache(NFILE, 120000); if (a && a.ids) NUMS = { ...a, ids: { ...a.ids, ...NUMS.ids }, n: Math.max(a.n || 0, NUMS.n) };
  const b = await readCache(EVFILE, 120000); if (b && typeof b === 'object') EVLOG = { ...b, ...EVLOG };
  logFix();
  dayMerge(await readCache(DSFILE, 120000));
  for (const [id, ty, t] of dPend) if (!(b && b[id])) dayAdd(ty, t);   // після перезапуску не рахуємо вдруге ті, що вже були
  dPend = null;
  try { await waitTG(0); setTimeout(() => { try { thDaystat(); } catch { } }, 20000); } catch { }
  // календар за дні, повністю покриті журналом, — перераховуємо з очищеного журналу (раніше одна ціль рахувалась багато разів)
  const es = Object.values(EVLOG).filter(e => e.pts && e.pts.length);
  if (es.length) { const t0s = es.map(e => e.t0 || e.pts[0].t), d0 = isoDay(Math.min(...t0s)), fresh = {};
    for (const e of es) { const t = e.t0 || e.pts[0].t, k = isoDay(t); const d = fresh[k] || (fresh[k] = { n: 0, ty: {}, h: Array(24).fill(0), v: 2 }); d.n++; d.ty[e.type] = (d.ty[e.type] || 0) + 1; d.h[kyivHour(t)]++; }
    // день, уже порахований із ниток каналу, не чіпаємо: тут той самий день міг бути неповним
    for (const [k, v] of Object.entries(fresh)) if (!DAYSTAT[k] || DAYSTAT[k].v !== 3 && k > d0) DAYSTAT[k] = v; rDirty = true; }
  // нумерація: стара версія роздавала номери кожному перепосту (#646 до обіду). Перенумеровуємо сьогоднішні цілі по порядку — один раз
  if (NUMS.v !== 2) { const day = kyivDay(Date.now()), today = es.filter(e => kyivDay(e.t0 || e.pts[0].t) === day).sort((a, b) => (a.t0 || a.pts[0].t) - (b.t0 || b.pts[0].t));
    NUMS = { day, n: 0, ids: {}, v: 2 }; for (const e of today) { NUMS.ids[e.id] = ++NUMS.n; e.num = NUMS.n; } rDirty = true; log('нумерацію впорядковано: сьогодні ' + NUMS.n + ' цілей'); }
  })().catch(e => { dPend = null; log('відновлення журналу: ' + e.message); });
// Журнал, записаний до виправлення, містить ту саму ціль під десятками ключів — зливаємо записи зі спільною точкою (те саме місце в ту саму хвилину)
// чи могла ціль долетіти з a до b за цей час (з запасом: хвилинна точність часу в каналах)
const plausible = (a, b, type) => { const v = { missile: 1500, kab: 900 }[type] || 260; return km(a, b) <= 3 + v * Math.max(0, (b.t - a.t) + 120000) / 3600e3; };
// Уривки маршрутів. До 27.12 після кожного перезапуску журнал «ремонтувався»: запис різали там, де маршрут стрибає (наслідок злиття двох
// цілей у старих версіях). Відколи ціль — це нитка дописів каналу, різало вже справжні цілі: канал пише місця одного шахеда з точністю до хвилини,
// тож між сусідніми рядками буває 12–19 км. У повторі за 72 год з'являлися «цілі» без номера (27.12: шахеди №76 і №77), а в завершених
// відрізаний хвіст так і лишався окремо. Тепер нічого не ріжемо, а вже збережені уривки («ключ~1», «ключ~2») повертаємо у свою ціль, без втрати точок
function logStitch() {
  let n = 0; const key = p => p.label + '|' + Math.round(p.t / 60000);
  for (const [k, f] of Object.entries(EVLOG)) {
    const m = /^(.+)~\d+$/.exec(k), a = m && EVLOG[m[1]]; if (!a || !a.pts || !f || !f.pts || (PR && PR.hiddenRec(f))) continue;
    const seen = new Set(a.pts.map(key));
    a.pts = a.pts.concat(f.pts.filter(p => !seen.has(key(p)))).sort((x, y) => x.t - y.t).slice(-300);
    a.t = Math.max(a.t, f.t); a.t0 = Math.min(a.t0 || a.pts[0].t, a.pts[0].t); a.srcs = [...new Set([...(a.srcs || []), ...(f.srcs || [])])];
    delete EVLOG[k]; n++;
  }
  // шахеди, записані як «перелік місць» до 30.12: у повторі за 72 год вони теж мають лінію
  let m = 0; for (const r of Object.values(EVLOG)) if (r && r.scatter && r.type === 'drone' && Array.isArray(r.pts) && r.pts.length > 2 && !isList(r)) { r.scatter = false; m++; }
  if (n) log('журнал: повернуто в маршрути ' + n + ' уривків'); if (m) log('журнал: лінію повернуто шахедам: ' + m); if (n || m) rDirty = true;
  return n;
}
function logDedupe() {
  logStitch();
  const es = Object.values(EVLOG).filter(e => e && e.pts && e.pts.length).sort((a, b) => (a.t0 || a.pts[0].t) - (b.t0 || b.pts[0].t));
  const owner = new Map(), th = chainsNow(), of = new Map(), chain = k => { let c = of.get(k); if (c === undefined) of.set(k, c = ownerOf(k, th)); return c; }; let merged = 0;
  for (const e of es) {
    const keys = e.pts.map(p => e.type + '|' + p.label + '|' + Math.round(p.t / 60000));
    // зливаємо лише «копії»: більшість точок меншого запису є в більшому (кілька шахедів однієї групи мають спільну точку, але це різні цілі)
    // і лише з однієї нитки каналу: дві FPV, що вилетіли одночасно з того самого місця, — не копії
    const cnt = new Map(), mine = chain(e.id); for (const x of keys) { const o = owner.get(x); if (o && EVLOG[o] && o !== e.id && !(mine && chain(o) && chain(o) !== mine)) cnt.set(o, (cnt.get(o) || 0) + 1); }
    const k = [...cnt.entries()].filter(([o, n]) => n >= Math.max(1, Math.ceil(0.6 * Math.min(keys.length, EVLOG[o].pts.length)))).sort((a, b) => b[1] - a[1]).map(x => x[0])[0];
    if (k) { const a = EVLOG[k]; const seen = new Set(a.pts.map(p => p.label + '|' + p.t));
      a.pts = a.pts.concat(e.pts.filter(p => !seen.has(p.label + '|' + p.t))).sort((x, y) => x.t - y.t).slice(-300);
      a.t = Math.max(a.t, e.t); a.count = Math.max(a.count || 1, e.count || 1); a.mem = [...new Set([...(a.mem || [k]), ...(e.mem || [e.id])])].slice(-200); if (e.status === 'active') a.status = e.status;
      delete EVLOG[e.id]; merged++; for (const x of keys) owner.set(x, k); }
    else for (const x of keys) owner.set(x, e.id);
  }
  for (const [k, e] of Object.entries(EVLOG)) for (const x of e.mem || [k]) ALIAS.set(x, k);
  if (merged) { log('журнал: злито ' + merged + ' дублікатів цілей'); rDirty = true; }
  return merged;
}
// Журнал відновлено (після перезапуску): дублікати — разом, а цілі, які раніше злились в один запис або зникли з ним, — кожна своїм записом
let logTodo = false;
function logFix(evs) {
  logTodo = !logReady(); if (logTodo) return 0;   // журнал дописів іще вантажиться: різні цілі від копій не відрізнити
  logDedupe(); if (cacheWait(EVFILE)) return 0;   // журнал цілей не відновився: «загублених» не шукаємо, інакше зібрали б наново всі 300 і карта завмерла б на секунди
  let n = 0; try { n = logHeal(evs); } catch (e) { log('журнал: ремонт', e.message); } return n;
}
const ptKey = p => String(p.label).split(' — ')[0] + '|' + Math.round(p.t / 60000);
function chainPts(c) {   // усі місця, які нитка називала у своїх дописах
  const m = new Map(); for (const p of c.posts) { const h = HIST[p]; if (h && h.text && !(PR && PR.hiddenPost(p))) for (const tr of parsePost(p, h.t, h.text).tracks) for (const q of tr.pts) { const k = ptKey(q); if (!m.has(k)) m.set(k, { ...q, sub: subOf(tr.id) }); } } return m;
}
function chainPre(c, e) {   // те, з чого ціль почалась, коли канал ці рядки згодом прибрав
  const t0 = e.pts[0].t - 30000, pre = [...chainPts(c).values()].filter(p => p.sub === subOf(e.id) && p.t < t0).sort((a, b) => a.t - b.t); return pre.length && plausible(pre[pre.length - 1], e.pts[0], e.type) ? pre : [];
}
// Ціль за самими дописами каналу: останній допис нитки (він містить усі попередні рядки) і останні дописи дзеркал про неї
function chainEvents(c, th = chainsNow()) {
  const last = {}; for (const p of c.posts) last[p.split('/')[0]] = p;
  for (const [p, q] of th.postMap) if (q === c) { const [ch, id] = p.split('/'); if (!last[ch] || +id > +last[ch].split('/')[1]) last[ch] = p; }
  const list = Object.values(last).filter(p => HIST[p] && HIST[p].text && !(PR && PR.hiddenPost(p))).map(p => { const h = HIST[p]; return { t: h.t, text: h.text, ch: p.split('/')[0], seen: h.t, ...parsePost(p, h.t, h.text) }; });
  if (!list.length) return []; const own = e => e.srcs.includes(c.ch) ? 1 : 0;   // дзеркало могло відстати на кілька рядків: беремо допис основного каналу
  const evs = eventsMerge(list, Math.max(...list.map(p => p.t)) + 60000, null).filter(e => !e.nopos && !e.video && e.pts.length).sort((a, b) => own(b) - own(a) || b.pts.length - a.pts.length).filter((e, i, l) => l.findIndex(x => subOf(x.id) === subOf(e.id)) === i);
  // перші місця, які канал згодом викинув з переліку, — з ранніх дописів цієї ж нитки
  for (const e of evs) e.pts = chainPre(c, e).concat(e.pts);
  for (const e of evs) { if (e.type === 'arty') e.scatter = true; else if (e.type === 'drone') e.pts = orderSameMinute(e.pts); if (e.status !== 'ended' && Date.now() - e.t > (MAX_ACTIVE[e.type] || 30) * 60000) e.status = 'ended'; }
  return evs;
}
function logHeal(evs) {
  const th = chainsNow(); if (!th || !th.list.length) return 0; const by = new Map(), mixed = new Set(), now = Date.now(); let n = 0;
  for (const [k, r] of Object.entries(EVLOG)) { const c = ownerOf(k, th); if (!c) continue; if (!by.has(c)) by.set(c, []); by.get(c).push(k);
    const own = (r.mem || [k]).filter(x => { const q = th.postMap.get(postOf(x)); return !q || q === c; }); if (own.length === (r.mem || [k]).length) continue;
    if ((r.mem || []).some(x => !own.includes(x) && postOf(x).startsWith(th.prim + '/')) && !r.adm) mixed.add(c); r.mem = own.length ? own : [k]; }
  // два записи однієї нитки — одна ціль: лишається повніший
  for (const [c, ks] of by) if (ks.length > 1) { const keep = []; for (const k of ks.sort((a, b) => (EVLOG[b].adm || 0) - (EVLOG[a].adm || 0) || EVLOG[b].pts.length - EVLOG[a].pts.length || EVLOG[b].t - EVLOG[a].t)) {
    const a = EVLOG[keep.find(x => subOf(x) === subOf(k))], r = EVLOG[k]; if (!a || r.adm) { keep.push(k); continue; } a.mem = [...new Set([...(a.mem || [a.id]), ...(r.mem || [k])])].slice(-200); a.srcs = [...new Set([...(a.srcs || []), ...(r.srcs || [])])]; delete EVLOG[k]; n++; } by.set(c, keep); }
  const live = new Set(); for (const e of evs || []) if (!e.video && !e.nopos) { const c = chainOfEv(th, e); if (c) live.add(c); }   // ці цілі карта зараз напише сама
  for (const c of th.list) { const ks = by.get(c) || [], lost = !ks.length && c.pt; if (!lost && !mixed.has(c)) continue; if (lost && live.has(c) || now - c.t1 > 72 * 3600e3) continue;
    if (!lost) { const own = chainPts(c), near = p => own.has(ptKey(p)) || own.has(ptKey({ ...p, t: p.t - 60000 })) || own.has(ptKey({ ...p, t: p.t + 60000 })); if (ks.every(k => EVLOG[k].num === c.num && EVLOG[k].pts.every(near))) continue; }   // чужі дописи були, але маршрут лише свій
    const list = chainEvents(c, th); if (!list.length) continue;
    for (const e of list) { const s = subOf(e.id), k = ks.find(x => subOf(x) === s) || [c.posts[0] + '#' + s, e.id].find(x => !EVLOG[x]); if (!k) continue; const old = EVLOG[k];
      EVLOG[k] = { id: k, type: e.type, status: e.status, t: e.t, srcs: e.srcs, t0: e.pts[0].t, count: Math.max(e.count || 1, old && old.count || 1), num: c.num, scatter: !!e.scatter,
        mem: [...new Set([...(old && old.mem || []), ...c.posts.map(p => p + '#' + s), ...e.mem])].slice(-200), pts: e.pts.map(logPt).slice(-300), ...(e.status === 'ended' && (e.endK || c.endK) ? { endK: e.endK || c.endK } : {}) }; n++; } }
  ALIAS.clear(); for (const [k, r] of Object.entries(EVLOG)) for (const x of r.mem || [k]) ALIAS.set(x, k);
  if (n) { log('журнал: відновлено ' + n + ' цілей, які злились з іншими або загубились'); rDirty = true; }
  return n;
}
const isoDay = t => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
const kyivHour = t => +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(t);
let dPend = [];
function dayCount(e, t) { if (dPend) dPend.push([e._k || e.id, e.type, t]); else dayAdd(e.type, t); }
function dayAdd(ty, t) {   // календар активності: скільки нових цілей за добу, за типами й годинами (60 днів)
  const k = isoDay(t), d = DAYSTAT[k] || (DAYSTAT[k] = { n: 0, ty: {}, h: Array(24).fill(0), v: 2 });
  d.n++; d.ty[ty] = (d.ty[ty] || 0) + 1; d.h[kyivHour(t)]++;
  const keys = Object.keys(DAYSTAT).sort(); while (keys.length > 60) delete DAYSTAT[keys.shift()];
}
const KDC = new Map(), kyivDay = t => { const k = Math.floor(t / 3600e3); let v = KDC.get(k); if (v === undefined) { v = new Date(t).toLocaleDateString('uk-UA', { timeZone: TZ }); if (KDC.size > 5000) KDC.clear(); KDC.set(k, v); } return v; };   // дата за Києвом: зміщення завжди ціле число годин — кеш по годинах (раніше дорогий формат щосекунди для кожної цілі)
// Одна ціль = один запис, навіть коли канал перепощує оновлений список і «головний» допис цілі змінюється:
// ALIAS: будь-який допис цілі → її постійний ключ (той, під яким вона вперше потрапила в журнал)
const ALIAS = new Map(), postOf = x => String(x).split('#')[0], subOf = x => String(x).split('#')[1] || '0', chainsNow = () => { try { return threatChains(); } catch { return null; } };
const chOf = (th, x) => { const m = th.of || (th.of = new Map()); let c = m.get(x); if (c === undefined) m.set(x, c = th.postMap.get(postOf(x)) || null); return c; };   // чия нитка: перевіряємо щосекунди для всіх дописів цілі
// Чий запис журналу: нитка допису, під яким він записаний, а якщо того вже немає в журналі дописів — найстаршого допису цілі в основному каналі
function ownerOf(k, th = chainsNow()) {
  if (!th || !EVLOG[k]) return null; const c = th.postMap.get(postOf(k)); if (c) return c;
  let b = null, bi = Infinity; for (const x of EVLOG[k].mem || []) { const q = postOf(x), i = +q.split('/')[1]; if (i < bi && q.startsWith(th.prim + '/') && th.postMap.get(q)) { b = th.postMap.get(q); bi = i; } } return b;
}
// Дві нитки каналу — дві цілі, тож і записи різні назавжди. На мить карта може прийняти їх за одну (новий сервер ще не бачить усіх дописів; канал
// щойно написав другу FPV з того самого місця) — раніше журнал такі записи зливав, і одна ціль зникала з повтору (29.12: FPV №47 — у №43)
function canonOf(e, c, th = chainsNow()) {
  const all = e.mem && e.mem.length ? e.mem : [e.id]; if (c === undefined) c = th && chainOfEv(th, e);
  const alien = x => { const q = c && chOf(th, x); return !!q && q !== c; }, mem = all.filter(x => !alien(x));
  const keys = [...new Set(mem.map(x => ALIAS.get(x)).filter(k => k && EVLOG[k]))].filter(k => { const o = c && ownerOf(k, th); return !o || o === c; });
  let k = keys.length ? keys.sort((a, b) => (EVLOG[a].t0 || EVLOG[a].t) - (EVLOG[b].t0 || EVLOG[b].t))[0] : null;
  if (!k && c) k = Object.keys(EVLOG).find(x => subOf(x) === subOf(e.id) && !EVLOG[x].adm && ownerOf(x, th) === c) || null;   // та сама нитка вже має запис
  if (!k) { const al = ALIAS.get(e.id); k = al && !EVLOG[al] && !alien(al) ? al : [e.id, ...mem].find(x => !EVLOG[x] && !alien(x)) || e.id; }
  for (const o of keys) if (o !== k) {   // дві «окремі» цілі виявились однією — зливаємо записи
    const p = ownerOf(o, th), q = ownerOf(k, th); if (p && q && p !== q) continue;
    const a = EVLOG[o]; if (a) { for (const x of a.mem || [o]) ALIAS.set(x, k); EVLOG[k].mem = [...new Set([...(EVLOG[k].mem || [k]), ...(a.mem || [o])])].slice(-200); delete EVLOG[o]; }
    if (NUMS.ids[o] && !NUMS.ids[k]) NUMS.ids[k] = NUMS.ids[o];
  }
  for (const x of mem) ALIAS.set(x, k); if (!alien(e.id)) ALIAS.set(e.id, k);
  return k;
}
// нитка цілі — за дописом основного каналу, який стоїть зараз (найновішим), і лише без нього — за попередніми дописами чи дзеркалом
function chainOfEv(th, e) {
  const id = x => String(x).split('#')[0], mem = [...new Set([id(e.id), ...(e.links || []).map(l => String(l || '').replace('https://t.me/', '')), ...(e.mem || []).map(id)])].filter(x => th.postMap.get(x));
  const pr = mem.filter(x => x.startsWith(th.prim + '/')).sort((a, b) => +b.split('/')[1] - +a.split('/')[1]); return th.postMap.get(pr[0] || mem[0]) || null;
}
// Журнал цілей пишемо, коли відновлено те, що зберіг попередній сервер (або минуло 3 хв і чекати нема чого): до того не видно, які дописи — з однієї нитки
const LOG_T0 = Date.now(), cacheWait = f => CACHE_STATE[f] !== 'ok' && (CACHE_STATE[f] === 'unknown' || !!(TG.session && TG.lib));
const histKnown = (now = Date.now()) => handOk || !cacheWait(HFILE) || now - LOG_T0 > 3 * 60000, logReady = (now = Date.now()) => now - LOG_T0 > 3 * 60000 || !cacheWait(HFILE) && !cacheWait(EVFILE);   // номерам досить сьогоднішніх дописів, журналу цілей — потрібні всі 72 год
const logPt = p => ({ lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5), t: p.t, label: p.label, acc: p.acc, ...(p.aim ? { aim: p.aim } : {}), ...(typeof p.area === 'string' ? { area: p.area } : {}), ...(p.hr ? { hr: p.hr } : {}) });
const MIXED = new Map();   // запис → відколи на карті дві нитки каналу злиті в одну ціль
function numberEvents(evs) {
  const ready = logReady(); if (ready && logTodo) logFix(evs);
  const day = kyivDay(Date.now()); if (NUMS.day !== day) NUMS = { day, n: 0, ids: {}, v: 2 };
  const first = e => (e.pts && e.pts.length ? e.pts[0].t : e.t), th = chainsNow();
  for (const e of evs.slice().sort((a, b) => first(a) - first(b))) { if (e.video) continue; let c0 = null; try { c0 = th && chainOfEv(th, e); } catch { }
    const k = e.nopos || !ready ? e.id : canonOf(e, c0, th); e._k = k; if (ready && !NUMS.ids[k]) { NUMS.ids[k] = ++NUMS.n; rDirty = true; } e.num = NUMS.ids[k] ?? null;
    try { const c = c0; e._c = c; e._o = c;   // номер = номер нитки каналу за добу (одна оголошена загроза — один номер)
      e.num = c && histKnown() && kyivDay(c.t0) === day ? c.num : null;   // журнал дописів іще не прочитано — краще без номера, ніж із чужим
      e.k = c ? c.id + '#' + (String(e.id).split('#')[1] || '0') : k; } catch { }
    if (e.numA !== undefined) e.num = e.numA; }   // номер, який поставив власник
  // дві різні цілі ніколи не мають одного номера й одного ключа: номер лишається тій, яку канал веде зараз (її допис — останній у нитці)
  { const by = new Map(), rank = e => (e.status !== 'ended' ? 4 : 0) + (e._c && (e.links || [e.link]).some(l => String(l || '').endsWith('/' + e._c.posts[e._c.posts.length - 1])) ? 2 : 0);
    for (const e of evs) if (e._c && !e.video) { const q = e.k; if (!by.has(q)) by.set(q, []); by.get(q).push(e); }
    for (const g of by.values()) if (g.length > 1) for (const e of g.sort((a, b) => rank(b) - rank(a) || b.t - a.t).slice(1)) { e.k = e._k; if (e.numA === undefined) e.num = null; }
    // і один запис у журналі (повтор за 72 год): друга ціль із тим самим ключем — копія чи FPV, яку поки ведуть лише дзеркала, — його не затирає (29.12: №149 лишилась без номера й маршруту)
    const byK = new Map(); for (const e of evs) if (!e.video && !e.nopos && e._k) { if (!byK.has(e._k)) byK.set(e._k, []); byK.get(e._k).push(e); }
    for (const g of byK.values()) if (g.length > 1) for (const e of g.sort((a, b) => !!b._c - !!a._c || rank(b) - rank(a) || b.t - a.t).slice(1)) e._2 = 1;
    const seen = new Set(); for (const e of evs) { if (e.k && seen.has(e.k)) e.k = e.id; if (e.k) seen.add(e.k); delete e._c; } }
  const lim = Date.now() - 72 * 3600e3, now = Date.now();
  for (const e of evs) { const c = e._o; delete e._o; const mem0 = e.mem; delete e.mem; const k = e._k, two = e._2; delete e._k; delete e._2; if (!ready || two || e.video || e.nopos || !e.pts || !e.pts.length) continue;
    // дописи інших ниток — не цієї цілі: у записі їх не лишаємо. А поки карта тримає дві нитки разом (секунди), запис не чіпаємо, щоб чужі місця в нього не потрапили
    const alien = x => { const q = c && th && chOf(th, x); return !!q && q !== c; }, mem = (mem0 || [e.id]).filter(x => !alien(x));
    if ((mem0 || []).some(x => alien(x) && postOf(x).startsWith(th.prim + '/'))) { if (!MIXED.has(k)) MIXED.set(k, now); if (EVLOG[k] && now - MIXED.get(k) < 3 * 60000) continue; } else MIXED.delete(k);
    const mine = e.adm && !e.admL, old0 = EVLOG[k], old = old0 && (old0.mem || []).some(alien) ? { ...old0, mem: old0.mem.filter(x => !alien(x)), pts: [] } : old0;   // mine — маршрут виправив чи намалював власник: заміняємо, а не доповнюємо
    EVLOG[k] = { id: k, type: e.type, status: e.status, t: e.t, srcs: [...new Set([...(old && old.srcs || []), ...(e.srcs || [])])], t0: old && old.t0 ? Math.min(old.t0, first(e)) : first(e), count: e.count, num: e.num == null && c && histKnown() && kyivDay(c.t0) !== day ? c.num : e.num, scatter: !!e.scatter, ...(mine ? { adm: 1 } : {}),
      mem: [...new Set([...(old && old.mem || []), ...mem])].slice(-200),
      pts: (old && old.pts && !mine && !old.adm ? (pre => pre.length && plausible(pre[pre.length - 1], e.pts[0], e.type) ? pre : [])(old.pts.filter(p => p.t < first(e) - 30000)) : !old0 && c && !mine ? chainPre(c, e).map(logPt) : []).concat(e.pts.map(logPt)).slice(-300),
      ...(e.endK && e.status === 'ended' ? { endK: e.endK } : {}), ...(e.endP ? { endP: e.endP } : {}) };   // ранні точки, що вже випали з каналів, не губимо
    rDirty = true; }
  for (const k of Object.keys(EVLOG)) if (EVLOG[k].t < lim) { for (const x of EVLOG[k].mem || []) if (ALIAS.get(x) === k) ALIAS.delete(x); delete EVLOG[k]; }
}
const rSave = () => Promise.allSettled([writeCache(NFILE, NUMS), writeCache(EVFILE, EVLOG), writeCache(DSFILE, DAYSTAT)]);
// номери цілей — кожні 10 хв (вони не повинні збитись після збою), великий журнал — кожні 30 хв
let rTick = 0; setInterval(() => { if (!rDirty) return; if (++rTick % 3) writeCache(NFILE, NUMS); else { rDirty = false; rSave(); } }, 10 * 60000);
// Записати допис (з веб-сторінки або з Telegram API). Повертає true, якщо щось змінилось.
// raw — текст каналу; text — те, що читає карта: власник може сказати не читати допис чи виправити рядок (pravky.js)
function ingest(ch, id, t, raw, via) {
  const post = ch + '/' + id, old = posts.get(post);
  if (!t || !raw || Date.now() - t > TTL) return false;
  const text = PR ? PR.postText(post, raw, t) : raw, was = old && (old.orig ?? old.text);
  if (old && via === 'web' && old.via === 'api' && apiOKch(ch)) return false;      // API свіжіший — веб-копію не слухаємо
  if (old && old.text === text && was === raw && !old.dirty) { if (via === 'api') old.via = 'api'; return false; }
  posts.set(post, { t, text, ch, ...(text !== raw ? { orig: raw } : {}), ...(text ? parsePost(post, t, text) : { tracks: [], dbg: [[raw.split('\n')[0], 'власник карти сказав не читати цей допис']], unres: [], pending: false }), dirty: false, via, seen: old ? old.seen || old.changed || Date.now() : Date.now(),
    changed: old && was !== raw ? Date.now() : (old ? old.changed : Date.now()),
    edits: (old ? old.edits || 0 : 0) + (old && was !== raw ? 1 : 0) });
  if (ch !== ZCH) try { histNote(post, posts.get(post)); } catch { }   // рядки закритого чату в журнал дописів не йдуть: він про відкриті канали
  return true;
}
async function poll(ch) {
  try {
    let html; try { html = await POT.tme(ch); } catch (e) { if (e.http === 429) throw e; }   // короткий запит (potik.js); не вийшло — одразу звичайним способом, щоб не втратити жодної перевірки
    if (html === undefined) { const r = await fetch('https://t.me/s/' + ch + '?_=' + Date.now(), { cache: 'no-store', headers: { 'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15', 'accept-language': 'uk,ru;q=0.8', 'cache-control': 'no-cache', pragma: 'no-cache' },
      signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    html = await r.text(); }
    if (!/tgme_widget_message/.test(html)) throw new Error('канал не знайдено або в нього вимкнено веб-перегляд');
    let n = 0; const seenIds = [];
    for (const part of html.split('data-post="').slice(1)) {
      const post = part.slice(0, part.indexOf('"')), id = +post.split('/')[1];
      seenIds.push(id);
      const t = Date.parse((part.match(/<time[^>]*datetime="([^"]+)"/) || [])[1]);
      const m = part.match(/js-message_text[^>]*>([\s\S]*?)<\/div>/);
      if (!t || !m || Date.now() - t > TTL) continue;
      n++;
      if (ingest(ch, id, t, clean(m[1]), 'web')) bump();
    }
    if (seenIds.length > 3 && !apiOKch(ch)) {
      const lo = Math.min(...seenIds), hi = Math.max(...seenIds), ids = new Set(seenIds);   // новіший за сторінку допис (кеш t.me запізнюється) — не видаляємо
      for (const k of [...posts.keys()]) { const [c, id] = k.split('/'); if (c === ch && +id > lo && +id < hi && !ids.has(+id)) posts.delete(k); }
      histDel(ch, ids, lo, hi); peremSeen(ch, ids, lo, hi);
    }
    chStat[ch] = { ok: true, at: Date.now(), posts: n, every: POLL / 1000, via: apiOKch(ch) ? 'API + веб' : 'веб' };
    return true;
  } catch (e) { chStat[ch] = { ok: false, at: Date.now(), err: e.message }; log(ch, e.message); return false; }
}
// Опитування кожні POLL мс; якщо Telegram відповідає помилкою (напр. 429 «забагато запитів»),
// інтервал для цього каналу подвоюється до 60 с, а після успіху знову стає звичайним.
async function pollLoop(ch, delay = POLL) {
  if (!CHANNELS.includes(ch)) { delete POLLING[ch]; return; } POLLING[ch] = 1;   // канал прибрали в адмін-панелі
  const t0 = Date.now(), ok = await poll(ch);
  const next = ok ? POLL + Math.floor(Math.random() * 500) : Math.min(60000, Math.max(POLL, delay) * 2);   // невеликий розкид, щоб не виглядати як бот
  if (!ok) chStat[ch].retryIn = next / 1000;
  setTimeout(() => pollLoop(ch, next), Math.max(0, next - (Date.now() - t0)));
}
const POLLING = {};
setInterval(() => { for (const [k, p] of posts) if (Date.now() - p.t > TTL + 30 * 60000) posts.delete(k); }, 60000);

// ---------- Telegram API (акаунт користувача) ----------
// Читає канали як звичайний застосунок Telegram: нові дописи і ПРАВКИ приходять одразу.
// Потрібно: package.json з бібліотекою "telegram", у Render → Environment: TG_API_ID, TG_API_HASH, а після входу на /login — TG_SESSION.
// Якщо чогось немає — карта працює як раніше, через веб-сторінки t.me/s.
const TG = { id: +process.env.TG_API_ID || 0, hash: process.env.TG_API_HASH || '', session: process.env.TG_SESSION || '',
  lib: null, client: null, ok: false, at: 0, err: '', ents: {}, login: null };
try { TG.lib = require('telegram'); } catch { TG.err = 'бібліотека telegram не встановлена (потрібен package.json і Build Command: npm install)'; }
// Запит до Telegram, що «завис» (напіврозірване з'єднання), не повинен назавжди зупиняти синхронізацію
const withTO = (p, ms, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('немає відповіді від Telegram (' + what + ') за ' + ms / 1000 + ' с')), ms).unref())]);
function apiOK() { return TG.ok && Date.now() - TG.at < 120000; }
const apiOKch = ch => apiOK() && !!(TG.ents && TG.ents[ch]) && !(TG.bad && TG.bad[ch]);
let bump = () => { };
function tgClient(session) {
  const { TelegramClient } = TG.lib, { StringSession } = require('telegram/sessions');
  const c = new TelegramClient(new StringSession(session || ''), TG.id, TG.hash, { connectionRetries: 1e9, retryDelay: 3000, autoReconnect: true });
  try { c.setLogLevel('error'); } catch { }
  return c;
}
function tgIngest(ch, m) {
  if (!m || !m.id) return false;
  return ingest(ch, m.id, (m.date || 0) * 1000, String(m.message || '').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(), 'api');
}
async function tgSync(ch) {      // повна звірка останніх дописів (на випадок пропущених оновлень і видалень)
  const msgs = await withTO(TG.client.getMessages(TG.ents[ch], { limit: 40 }), 30000, 'дописи ' + ch);
  let ch1 = false; const ids = new Set();
  for (const m of msgs) { ids.add(m.id); if (tgIngest(ch, m)) ch1 = true; }
  if (ids.size > 3) {
    const lo = Math.min(...ids), hi = Math.max(...ids);   // допис, що прийшов під час звірки (новіший за hi), не видаляємо
    for (const k of [...posts.keys()]) { const [c, id] = k.split('/'); if (c === ch && +id > lo && +id < hi && !ids.has(+id)) { posts.delete(k); ch1 = true; } }
    histDel(ch, ids, lo, hi); peremSeen(ch, ids, lo, hi);
  }
  return ch1;
}
async function tgStart() {
  if (TG.starting && Date.now() - TG.starting < 120000) return; TG.starting = Date.now();   // не два підключення одночасно
  try { return await tgStart0(); } finally { TG.starting = 0; }
}
async function tgStart0() {
  if (!TG.lib || !TG.id || !TG.hash) { if (TG.lib) TG.err = 'не вказано TG_API_ID / TG_API_HASH'; return; }
  if (!TG.session) { TG.err = 'не виконано вхід — відкрий /login'; return; }
  try {
    if (TG.client) { try { await TG.client.disconnect(); } catch { } }
    TG.client = tgClient(TG.session);
    await withTO(TG.client.connect(), 60000, 'підключення');
    if (!(await withTO(TG.client.checkAuthorization(), 30000, 'перевірка сесії'))) throw new Error('сесія недійсна — увійди знову на /login і онови TG_SESSION');
    const { Api } = TG.lib, byId = TG.byId = {};
    TG.bad = {};
    for (const ch of CHANNELS) {   // один перейменований/закритий канал не вимикає Telegram для решти — його читаємо через сайт
      try {
        const e = TG.ents[ch] || await withTO(TG.client.getEntity(ch), 30000, 'канал ' + ch);   // уже знайдені канали не шукаємо знову (менше запитів — менше блокувань)
        TG.ents[ch] = e; byId[String(e.id)] = ch;
        if (e.left !== false) { try { await TG.client.invoke(new Api.channels.JoinChannel({ channel: e })); } catch (er) { log('join', ch, er.message); } }
      } catch (er) { const w = er.seconds || +(String(er.message).match(/wait of (\d+)/i) || [])[1]; if (w) throw er; TG.bad[ch] = er.message; log('Telegram API: канал', ch, '—', er.message, '(читаю через сайт)'); }
    }
    const chOf = m => byId[String(m && m.peerId && m.peerId.channelId)];
    const { NewMessage } = require('telegram/events'), { EditedMessage } = require('telegram/events/EditedMessage');
    const on = ev => { const m = ev.message, ch = chOf(m); if (ch && tgIngest(ch, m)) { TG.at = Date.now(); bump(); } else if (!ch && ZAKR) try { ZAKR.on(m); } catch (e) { log('закритий чат', e.name); } };
    TG.client.addEventHandler(on, new NewMessage({}));
    TG.client.addEventHandler(on, new EditedMessage({}));
    TG.ok = true; TG.err = '';
    let fails = 0; const gen = (TG.gen = (TG.gen || 0) + 1);
    const loop = async () => {
      if (gen !== TG.gen) return;   // уже є новіше підключення — цей цикл завершуємо
      try { let c = false, firstErr = null;
        let okN = 0, tried = 0;
        for (const ch of CHANNELS) { if (!TG.ents[ch]) continue; tried++; try { if (await tgSync(ch)) c = true; okN++; if (TG.bad) delete TG.bad[ch]; } catch (e) { if (e.seconds || /wait of|немає відповіді|AUTH_KEY|SESSION_REVOKED|USER_DEACTIVATED|SESSION_EXPIRED/i.test(e.message)) throw e; (TG.bad = TG.bad || {})[ch] = e.message; firstErr = firstErr || e; } }
        if (tried && !okN) throw firstErr || new Error('жоден канал не читається');   // усі канали впали — це не «справний» API
        TG.at = Date.now(); TG.ok = true; TG.err = firstErr ? firstErr.message : ''; fails = 0; if (c) bump(); if (ZAKR) ZAKR.sync().catch(() => { });
        if (TG.bad) for (const ch of CHANNELS) if (!TG.ents[ch] && Date.now() - ((TG.badAt = TG.badAt || {})[ch] || 0) > 6 * 3600e3 && (TG.badAt[ch] = Date.now())) TG.client.getEntity(ch).then(e => { TG.ents[ch] = e; delete TG.bad[ch]; log('Telegram API: канал', ch, 'знову доступний'); }).catch(() => { }); }
      catch (e) { TG.err = e.message; const w = e.seconds || +(String(e.message).match(/wait of (\d+)/i) || [])[1]; if (w) return setTimeout(loop, (w + 2) * 1000);   // Telegram просить почекати — чекаємо, не перепідключаємось
        if (/AUTH_KEY|SESSION_REVOKED|USER_DEACTIVATED|SESSION_EXPIRED/i.test(e.message)) { TG.ok = false; TG.err = 'сесію Telegram відкликано — увійди знову на /login і онови TG_SESSION'; log('Telegram API:', TG.err); return; }
        if (++fails >= 3) { log('Telegram API: не відповідає — перепідключаюсь'); TG.ok = false; return setTimeout(tgStart, 1000); } }
      setTimeout(loop, 15000);
    };
    loop();
    log('Telegram API: підключено, канали:', CHANNELS.join(', '));
  } catch (e) { TG.ok = false; TG.err = e.message; log('Telegram API:', e.message); const w = e.seconds || +(String(e.message).match(/wait of (\d+)/i) || [])[1]; setTimeout(tgStart, Math.max(60, (w || 0) + 5) * 1000); }
}
const tgSoon = () => setTimeout(tgStart, process.env.RENDER ? 20000 : 500);   // відлік — від першого відвідувача (listen): лише тоді Render зупиняє старий процес. На Render старий процес ще кілька секунд живий — одна сесія з двох місць може бути скасована
function loginPage(msg, step, extra = '') {
  const f = {
    key: `<label>api_hash (з my.telegram.org — як пароль, щоб чужі не увійшли)</label><input name="key" type="password" required>
<label>Номер телефону акаунта, наприклад +380…</label><input name="phone" type="tel" required><button>Надіслати код</button>`,
    code: `<label>Код, який прийшов у Telegram</label><input name="code" inputmode="numeric" autocomplete="one-time-code" required>
<label>Хмарний пароль (двоетапна перевірка), якщо є</label><input name="pw" type="password"><button>Увійти</button>`,
    done: '' }[step];
  return `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>Вхід у Telegram</title>
<style>body{font:16px -apple-system,system-ui;background:#0f1117;color:#e8e8ee;margin:0;padding:20px;max-width:520px}input,textarea{width:100%;box-sizing:border-box;font:16px monospace;padding:12px;border-radius:10px;border:1px solid #333;background:#1a1d26;color:#fff;margin:6px 0 14px}
button{width:100%;padding:14px;border:0;border-radius:12px;background:#2f7cf6;color:#fff;font-size:17px}label{color:#9a9bb0;font-size:14px}.m{background:#1a1d26;padding:12px;border-radius:10px;margin-bottom:16px}</style>
<h2>Вхід у Telegram для карти</h2>${msg ? `<div class="m">${msg}</div>` : ''}${f ? `<form method="post">${f}</form>` : ''}${extra}`;
}
function readBody(req) { return new Promise(r => { let b = ''; req.on('data', d => { b += d; if (b.length > 1e4) { req.destroy(); r({}); } }); req.on('end', () => r(Object.fromEntries(new URLSearchParams(b)))); req.on('error', () => r({})); req.on('close', () => r(Object.fromEntries(new URLSearchParams(b.slice(0, 1e4))))); }); }
async function handleLogin(req, res) {
  const send = h => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(h); };
  if (!TG.lib) return send(loginPage('❌ ' + esc(TG.err), 'done'));
  if (!TG.id || !TG.hash) return send(loginPage('❌ Спершу додай у Render → Environment змінні <b>TG_API_ID</b> і <b>TG_API_HASH</b>.', 'done'));
  if (apiOK()) return send(loginPage('✅ Сервер уже підключений до Telegram. Нічого робити не треба.', 'done'));
  if (req.method !== 'POST') return send(loginPage(TG.login ? 'Код уже надіслано. Введи його нижче.' : '', TG.login ? 'code' : 'key'));
  const b = await readBody(req), { Api } = TG.lib;
  try {
    if (b.key !== undefined) {
      if (b.key.trim() !== TG.hash) return send(loginPage('❌ Невірний api_hash.', 'key'));
      const c = tgClient(''); await c.connect();
      const phone = b.phone.replace(/[^\d+]/g, '');
      const r = await c.sendCode({ apiId: TG.id, apiHash: TG.hash }, phone);
      TG.login = { c, phone, hash: r.phoneCodeHash, at: Date.now() };
      return send(loginPage('📩 Код надіслано в Telegram (у чат «Telegram» на цьому акаунті).', 'code'));
    }
    const L = TG.login;
    if (!L || Date.now() - L.at > 10 * 60000) { TG.login = null; return send(loginPage('Час вийшов — почни спочатку.', 'key')); }
    try { await L.c.invoke(new Api.auth.SignIn({ phoneNumber: L.phone, phoneCodeHash: L.hash, phoneCode: String(b.code).trim() })); }
    catch (e) {
      if (!/SESSION_PASSWORD_NEEDED/.test(e.errorMessage || e.message)) throw e;
      if (!b.pw) return send(loginPage('🔒 На акаунті є хмарний пароль. Введи код ще раз і пароль.', 'code'));
      await L.c.signInWithPassword({ apiId: TG.id, apiHash: TG.hash }, { password: async () => b.pw, onError: async er => { throw er; } });
    }
    const ses = L.c.session.save(); TG.login = null;
    try { await L.c.disconnect(); } catch { }
    TG.session = ses; setTimeout(tgStart, 1000);
    return send(loginPage('✅ Вхід виконано! Сервер уже читає канали через API.<br><br>Щоб вхід не злетів після перезапуску: <b>скопіюй рядок нижче</b> і додай у Render → Environment змінну <b>TG_SESSION</b> з цим значенням. Нікому його не показуй — це як ключ від акаунта.', 'done',
      `<textarea rows="8" readonly onclick="this.select()">${esc(ses)}</textarea><button onclick="navigator.clipboard.writeText(document.querySelector('textarea').value);this.textContent='Скопійовано ✓'">Скопіювати</button>`));
  } catch (e) {
    const m = e.errorMessage || e.message;
    const ua = { PHONE_CODE_INVALID: 'невірний код', PHONE_CODE_EXPIRED: 'код застарів — почни спочатку', PASSWORD_HASH_INVALID: 'невірний хмарний пароль', PHONE_NUMBER_INVALID: 'невірний номер' }[m];
    if (/EXPIRED/.test(m)) TG.login = null;
    return send(loginPage('❌ ' + esc(ua || m), TG.login ? 'code' : 'key'));
  }
}

// ---------- Завантаження бази OSM через телефон ----------
// Якщо Overpass не віддає дані серверу Render (спільні IP часто блокуються), базу завантажує браузер телефона
// (інша мережа) і пересилає серверу. Сервер зберігає її в Telegram — робиться один раз.
function importPage() {
  return `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>База OSM</title>
<style>body{font:16px -apple-system,system-ui;background:#0f1117;color:#e8e8ee;margin:0;padding:20px;max-width:560px}input{width:100%;box-sizing:border-box;font:16px monospace;padding:12px;border-radius:10px;border:1px solid #333;background:#1a1d26;color:#fff;margin:6px 0 14px}
button{width:100%;padding:14px;border:0;border-radius:12px;background:#2f7cf6;color:#fff;font-size:17px}label{color:#9a9bb0;font-size:14px}#log{white-space:pre-wrap;background:#1a1d26;padding:12px;border-radius:10px;margin-top:16px;font-size:14px;line-height:1.5}</style>
<h2>Завантажити базу OSM через телефон</h2>
<p style="color:#9a9bb0">Займе 1–5 хв. Не закривай сторінку і не блокуй телефон, поки не з'явиться ✅. Краще через Wi-Fi.</p>
<label>api_hash (з my.telegram.org — як пароль)</label><input id="k" type="password">
<button id="go">Почати</button><div id="log"></div>
<script>
const EPS=${JSON.stringify(OVERPASS)}, P=${JSON.stringify(OSM_SMALL)}, BQ=${JSON.stringify(BQ)};
const L=t=>{document.getElementById('log').textContent+=t+'\\n'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function q(name,query,tries){for(let a=0;a<tries;a++){for(const ep of EPS){try{L('⏳ '+name+' ← '+new URL(ep).host);
  const r=await fetch(ep,{method:'POST',body:'data='+encodeURIComponent(query),headers:{'content-type':'application/x-www-form-urlencoded'}});
  const t=await r.text(); if(!r.ok||t.trim()[0]==='<')throw new Error('сервер зайнятий'+(r.ok?'':' ('+r.status+')')); const j=JSON.parse(t);L('   ✓ '+(j.elements||[]).length+' записів');return j.elements||[];}
  catch(e){L('   ✗ '+e.message);await sleep(4000)}} L('   … чекаю 15 с і пробую ще');await sleep(15000);} return null;}
document.getElementById('go').onclick=async()=>{const b=document.getElementById('go');b.disabled=true;b.textContent='Завантажую…';
 try{const base=[],miss=[];
  for(const [name,query,need] of P){const e=await q(name,query,need?4:2); if(e)base.push(...e); else if(need)throw new Error('не вдалося: '+name); else {miss.push(name);L('   ⚠ пропускаю: '+name);}}
  const bnd=await q('межі громад',BQ,3)||[]; if(!bnd.length)miss.push('межі громад');
  if(miss.length)L('⚠ Не завантажилось: '+miss.join(', ')+'. Решту збережу — можна буде повторити пізніше.');
  L('⏳ надсилаю на сервер…');const r=await fetch('api/osm-upload',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:document.getElementById('k').value.trim(),base,bnd})});
  const j=await r.json(); if(!j.ok)throw new Error(j.err); L('✅ Готово! Населених пунктів: '+j.places+', вулиць: '+j.streets+", об'єктів: "+j.pois+', меж громад: '+j.hroms+'. Можна закривати.');b.textContent='Готово';}
 catch(e){L('❌ '+e.message);b.disabled=false;b.textContent='Спробувати ще раз';}};
</script>`;
}
// ---------- Анонімні відгуки: приходять власнику в Telegram («Збережені») з позначкою #відгук_карта ----------
// З відгуком зберігаються лише слова, оцінка, час, версія карти й тип пристрою (iPhone, Android чи комп'ютер).
// Адресу відвідувача не зберігаємо й не пишемо в журнал: проти спаму тримаємо в пам'яті до 10 хв її відбиток із випадковою сіллю цього запуску.
const FFILE = path.join(DIR, 'feedback.json');
let FEED = { n: 0, list: [], queue: [] }, feedDirty = false;
CACHE_GET[FFILE] = () => FEED;
CACHE_MERGE[FFILE] = f => { if (f && f.list) FEED = { n: Math.max(f.n || 0, FEED.n), list: f.list.concat(FEED.list).slice(-300), queue: (f.queue || []).concat(FEED.queue) }; };
setTimeout(async () => { try { CACHE_MERGE[FFILE](await readCache(FFILE)); } catch { } }, 6000);
const FB_MIN10 = 10 * 60000, FB_ONE = 8, FB_HOUR = 120, fbRate = new Map(), fbSalt = require('crypto').randomBytes(16);
const fbWho = ip => require('crypto').createHmac('sha256', fbSalt).update(ip).digest('base64').slice(0, 16);
setInterval(() => { const now = Date.now(); for (const [k, l] of fbRate) if (now - l[l.length - 1] > FB_MIN10) fbRate.delete(k); }, 60000);
let feedBusy = false;   // двоє написали одночасно: без цього перший відгук надсилався двічі, а другий губився
async function feedFlush() {
  if (feedBusy || !FEED.queue.length || !apiOK()) return;
  feedBusy = true;
  try {
    while (FEED.queue.length) {
      const f = FEED.queue[0];
      // parseMode: false — слова чужих людей лишаються простим текстом: жодних посилань, схованих під іншими словами, і жодного попереднього перегляду
      try { await TG.client.sendMessage('me', { message: f.msg, parseMode: false, linkPreview: false }); FEED.queue = FEED.queue.filter(x => x !== f); feedDirty = true; }
      catch (e) { log('відгук → Telegram', e.message); break; }
    }
  } finally { feedBusy = false; }
}
setInterval(() => { feedFlush().catch(() => { }); if (feedDirty) { feedDirty = false; writeCache(FFILE, FEED); } }, 60000);
let FB_ALL = [];
const FB_MARK = { 3: '🙂 Зрозуміло', 2: '😐 Не завжди', 1: '🙁 Незрозуміло' };
const fbClean = (x, n) => String(x || '').replace(/[\u0000-\u0008\u000b-\u001f\u202a-\u202e\u2066-\u2069]/g, '').replace(/#(?=zagrozy_cache)/gi, '').trim().slice(0, n);   // позначку кешу прибираємо: за нею сервер шукає свої збереження в тих самих «Збережених»
async function handleFeedback(req, res) {
  const out = (o, c = 200) => { res.writeHead(c, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  try {
    if (req.method !== 'POST') return out({ ok: false }, 405);
    if (req.headers['sec-fetch-site'] === 'cross-site') return out({ ok: false }, 403);   // форма на чужому сайті не надішле відгук від імені відвідувачів карти
    const who = fbWho(ipOf(req)), now = Date.now();
    const hist = (fbRate.get(who) || []).filter(t => now - t < FB_MIN10);
    FB_ALL = FB_ALL.filter(t => now - t < 3600e3);
    if (FB_ALL.length >= FB_HOUR) return out({ ok: false, err: 'Зараз забагато відгуків — спробуйте пізніше' }, 429);   // щоб спам не засипав «Збережені» в Telegram
    if (hist.length >= FB_ONE) return out({ ok: false, err: 'Забагато відгуків поспіль — спробуйте за кілька хвилин' }, 429);   // за однією адресою оператора бувають десятки людей
    const b = JSON.parse(await readRaw(req, 2e4) || '{}');
    const text = fbClean(b.text, 2000), mark = Object.hasOwn(FB_MARK, b.mark) ? +b.mark : 0, kind = mark ? '⭐ Оцінка' : ({ bug: '🐞 Помилка', idea: '💡 Пропозиція', other: '💬 Інше' })[b.kind] || '💬 Інше';
    if (!mark && text.length < 3) return out({ ok: false, err: 'Напишіть хоча б кілька слів' }, 400);
    hist.push(now); FB_ALL.push(now); fbRate.set(who, hist); if (fbRate.size > 5000) fbRate.clear();
    FEED.n++;
    const ver = fbClean(b.ver, 40).replace(/^—$/, '') || VERSION, dev = ['iPhone', 'Android', 'комп’ютер'].includes(b.dev) ? b.dev : '';
    FEED.list.push({ n: FEED.n, t: now, kind, ...(mark ? { mark } : {}), text, ver, dev }); if (FEED.list.length > 300) FEED.list.shift();
    const sum = mark ? '\n\nУсього оцінок: ' + [3, 2, 1].map(m => FB_MARK[m].split(' ')[0] + ' ' + FEED.list.filter(x => x.mark === m).length).join(' · ') : '';
    const msg = `#відгук_карта №${FEED.n} · ${mark ? FB_MARK[mark] : kind}\n${new Date().toLocaleString('uk-UA', { timeZone: TZ })} · версія ${ver}${dev ? ' · ' + dev : ''}${text ? '\n\n' + text : ''}${sum}`;
    FEED.queue.push({ msg }); if (FEED.queue.length > 300) FEED.queue.shift();
    feedDirty = true; feedFlush().catch(() => { });
    log('відгук №' + FEED.n);
    out({ ok: true, n: FEED.n });
  } catch (e) { out({ ok: false, err: 'Не вдалося надіслати' }, 400); }
}
// Великі тіла запитів (файли точок, бази) — не більше одного одночасно: інакше кілька чужих запитів по 80 МБ переповнюють пам'ять Render
let BIG_BUSY = 0;
async function readRawSafe(req, max) {
  const cl = +req.headers['content-length'] || 0;
  if (cl > max) { req.destroy(); throw new Error('завеликий файл'); }
  if (max <= 1e6) return readRaw(req, max);
  const hk = req.headers['x-key']; if (hk !== undefined && (!TG.hash || hk !== TG.hash)) { req.destroy(); throw new Error('невірний api_hash'); }   // ключ у заголовку — перевіряємо ще до читання файлу
  if (BIG_BUSY && Date.now() - BIG_BUSY < 600000) { req.destroy(); throw new Error('сервер зайнятий іншим завантаженням — спробуйте за хвилину'); }
  BIG_BUSY = Date.now(); const tmo = setTimeout(() => { try { req.destroy(); } catch { } }, 600000);   // повільний запит не блокує завантаження назавжди
  try { return await readRaw(req, max); } finally { clearTimeout(tmo); BIG_BUSY = 0; }
}
function readRaw(req, max) { return new Promise((ok, no) => { const ch = []; let n = 0; req.on('data', d => { n += d.length; if (n > max) { no(new Error('завеликий файл')); req.destroy(); } else ch.push(d); }); req.on('end', () => ok(Buffer.concat(ch).toString('utf8'))); req.on('error', () => no(new Error('з\'єднання обірвано'))); req.on('close', () => no(new Error('з\'єднання обірвано'))); }); }   // обірване з'єднання не лишає «вічних» очікувань
async function handleUpload(req, res) {
  const out = o => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  try {
    if (req.method !== 'POST') return out({ ok: false, err: 'POST' });
    const b = JSON.parse(await readRawSafe(req, 80e6));
    if (!TG.hash || b.key !== TG.hash) return out({ ok: false, err: 'невірний api_hash' });
    const g = extract(b.base || []);
    if (!g.places.length) return out({ ok: false, err: 'у базі немає населених пунктів' });
    compile(g); gzInfo.at = g.at; gzInfo.err = null; gzTry = 0; writeCache(GZFILE, g);
    let hroms = 0; try { setBoundaries(b.bnd || []); hroms = gzInfo.hroms; } catch (e) { gzInfo.bndErr = e.message; }
    log('база OSM з телефона:', gzInfo.places, 'н.п.,', gzInfo.streets, 'вулиць');
    out({ ok: true, places: gzInfo.places, streets: gzInfo.streets, pois: gzInfo.pois, hroms });
  } catch (e) { out({ ok: false, err: e.message }); }
}

// ---------- Невідомі назви → Excel → твої координати ----------
// Сервер збирає назви, які не знайшов або знайшов сумнівно, у таблицю /unknown.xlsx.
// Ти дописуєш координати (з Google Maps) і завантажуєш файл назад на /points — точки одразу працюють
// (найвищий пріоритет) і зберігаються в «Збережених» Telegram.
var USER = { points: {}, aliases: {}, ok: [] };
// точки, завантажені через /points, крім тих, що власник прибрав у адмін-панелі
const uPoints = () => { const d = PR ? Object.keys(PR.s.usr) : []; if (!d.length) return USER.points; const o = { ...USER.points }; for (const k of d) delete o[k.slice(2)]; return o; };
const UFILE = path.join(DIR, 'userdata.json'), QFILE = path.join(DIR, 'questions.json');
var QLOG = {}, qDirty = false, QC = null;
// Новий журнал невідомих починається з цієї позначки: усе, що було записано раніше, відкидається
const QLOG_EPOCH = '2026-12-16.17';
const qSave = () => writeCache(QFILE, { __epoch: QLOG_EPOCH, items: QLOG });
// Де шукати невідому назву: між якими знайденими точками вона стоїть, найближчий населений пункт і громада
function whereInfo(near) {
  const c = { lat: near.reduce((a, p) => a + p.lat, 0) / near.length, lon: near.reduce((a, p) => a + p.lon, 0) / near.length };
  let pl = null, d = 1e9;
  for (const t of GZ.places) { if (t.r < 2) continue; const x = km(c, t) - (t.r >= 4 ? 3 : 0); if (x < d) { d = x; pl = t; } }
  const h = HROMS.find(h => h.lines && pip(c, h.lines)) || (pl && pl.hrom && HROMS.find(x => x.key === pl.hrom));
  const lbl = p => String(p.label).split(' — ')[0];
  return { place: pl ? pl.name.split(',')[0] : '', hromada: h ? h.label : '', ll: [+c.lat.toFixed(5), +c.lon.toFixed(5)],
    between: near.length === 2 ? 'після «' + lbl(near[0]) + '», перед «' + lbl(near[1]) + '»' + ' (між ними ' + km(near[0], near[1]).toFixed(1) + ' км)' : 'поруч із «' + lbl(near[0]) + '»' };
}
const qKey = (name, town) => norm(name) + '|' + norm(town || '');
function noteQ(post, list) {
  const now = Date.now();
  for (const q of list || []) {
    if (!q.name || q.name.length > 80) continue;
    const k = qKey(q.name, q.town);
    if (USER.ok.includes(k)) continue;
    const e = QLOG[k] || (QLOG[k] = { name: q.name, town: q.town || '', first: now, posts: [] });
    Object.assign(e, { status: q.status, guess: q.guess || '', sample: q.sample || e.sample || '', last: now });
    if (q.near && q.near.length) { Object.assign(e, whereInfo(q.near));
      if (q.near.length === 2 && km(q.near[0], q.near[1]) < 4) { const k2 = post + '|' + e.ll.join(','); e.lk = e.lk || []; if (!e.lk.includes(k2)) { e.lk.push(k2); if (e.lk.length > 40) e.lk.shift(); (e.lls = e.lls || []).push(e.ll); if (e.lls.length > 30) e.lls.shift(); } } }
    if (!e.posts.includes(post)) { e.posts.push(post); if (e.posts.length > 50) e.posts.shift(); }
    qDirty = true;
  }
}
setInterval(() => { if (qDirty) { qDirty = false; qSave(); } }, 30 * 60000);
const mainName = s => String(s).replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim() || String(s).trim();
function townAt(ll) {   // місто для точки — за координатами (місто до 7 км має перевагу над селом поруч, далі найближче до 8 км, інакше село до 3 км)
  let c = null, dc = 1e9; for (const t of GZ.towns) { if (t.r < 4) continue; const x = km({ lat: ll[0], lon: ll[1] }, t); if (x < dc) { dc = x; c = t; } }
  if (c && dc < 7) return c.name;
  let b = null, d = 1e9;
  for (const t of GZ.towns) { const x = km({ lat: ll[0], lon: ll[1] }, t); if (x < d) { d = x; b = t; } }
  if (b && d < 8) return b.name;
  let v = null, dv = 1e9; for (const t of GZ.places) { if (t.r < 3) continue; const x = km({ lat: ll[0], lon: ll[1] }, t); if (x < dv) { dv = x; v = t; } }
  return v && dv < 3 ? v.name : '';
}
function userResolved(e) {
  const n = norm(mainName(e.name)), t = norm(e.town || '');
  return Object.keys(USER.points).some(k => { const [a, b] = k.split('|').map(x => norm(x || '')); return a === n && (!b || !t || b === t); }) ||
    Object.keys(USER.aliases).some(k => norm(k) === n);
}
// --- мінімальний запис/читання .xlsx без бібліотек ---
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = b => { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function zipFiles(files) {
  const parts = [], cen = []; let off = 0;
  for (const [name, str] of files) {
    const data = Buffer.from(str, 'utf8'), z = zlib.deflateRawSync(data), nm = Buffer.from(name, 'utf8'), crc = crc32(data);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nm.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nm.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, nm, z); cen.push(c, nm); off += 30 + nm.length + z.length;
  }
  const cd = Buffer.concat(cen), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10);
  e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, e]);
}
function unzipAll(buf) {
  const e = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); if (e < 0) throw new Error('це не Excel-файл (.xlsx)');
  let p = buf.readUInt32LE(e + 16); const n = buf.readUInt16LE(e + 10), out = {};
  for (let i = 0; i < n; i++) {
    const meth = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), fl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lh = buf.readUInt32LE(p + 42);
    const fn = buf.toString('utf8', p + 46, p + 46 + fl);
    const d = buf.subarray(lh + 30 + buf.readUInt16LE(lh + 26) + buf.readUInt16LE(lh + 28)).subarray(0, cs);
    out[fn] = meth === 8 ? zlib.inflateRawSync(d) : d; p += 46 + fl + xl + cl;
  }
  return out;
}
const xesc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
const unx = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => safeCP(+n)).replace(/&amp;/g, '&');
const COLS = ['Назва (як пише канал)', 'Населений пункт поруч', 'Громада', 'Де саме (сусідні точки маршруту)', 'Відкрити район на карті', 'Статус', 'Що знайшов сервер', 'Скільки дописів', 'Останній раз', 'Приклад рядка',
  'КООРДИНАТИ (встав з Google Maps, напр. 47.6318, 34.6245)', 'АБО це те саме, що… (назва, яку карта знає)', 'Правильно? (напиши «так», якщо сервер знайшов вірно)'];
function buildXlsx(pre, preW, sheetName) {
  const junk = e => { const n = norm(String(e.name).replace(/^\d{1,2}[:.]\d{2}\s*/, '')); return END.test(n) || SKIP.test(n) || /^(транзит|напрям|в напрям|у напрям|курс)/.test(n); };
  const rows = Object.values(QLOG).filter(e => !userResolved(e) && !junk(e) && Date.now() - e.last < 30 * 864e5)
    .sort((a, b) => (a.status === 'не знайдено' ? 0 : 1) - (b.status === 'не знайдено' ? 0 : 1) || b.posts.length - a.posts.length);
  const col = i => String.fromCharCode(65 + i);
  const cell = (r, i, v, st) => v && v.url ? `<c r="${col(i)}${r}" t="str"${st ? ` s="${st}"` : ''}><f>${xesc('HYPERLINK("' + v.url + '","' + v.text + '")')}</f><v>${xesc(v.text)}</v></c>` : typeof v === 'number' ? `<c r="${col(i)}${r}"${st ? ` s="${st}"` : ''}><v>${v}</v></c>` :
    `<c r="${col(i)}${r}" t="inlineStr"${st ? ` s="${st}"` : ''}><is><t xml:space="preserve">${xesc(v)}</t></is></c>`;
  const F = 10;   // з цієї колонки — те, що заповнюєш ти
  const data = pre || [COLS.map((h, i) => cell(1, i, h, i >= F ? 2 : 1)).join('')];
  if (!pre) rows.forEach((e, k) => { const r = k + 2;
    const map = e.ll ? { url: 'https://www.google.com/maps/search/?api=1&query=' + e.ll[0] + ',' + e.ll[1], text: '🗺 ' + (e.place || 'відкрити') } : '';
    data.push([e.name, e.place || e.town || '', e.hromada || '', e.between || '(сусідніх точок немає — дивись приклад рядка)', map, e.status, e.guess, e.posts.length,
      new Date(e.last).toLocaleString('uk-UA', { timeZone: TZ }), e.sample, '', '', '']
      .map((v, i) => cell(r, i, v, i >= F ? 3 : 0)).join('')); });
  const widths = preW || [26, 18, 24, 44, 16, 13, 30, 9, 17, 36, 30, 26, 22];
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${data.map((d, i) => `<row r="${i + 1}">${d}</row>`).join('')}</sheetData></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE2EFDA"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" applyFont="1"><alignment wrapText="1"/></xf><xf fontId="1" fillId="2" applyFont="1" applyFill="1"><alignment wrapText="1"/></xf><xf fillId="3" applyFill="1"/></cellXfs></styleSheet>`;
  return zipFiles([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xesc(sheetName || 'Невідомі місця') + '" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml', sheet], ['xl/styles.xml', styles]]);
}
// «Знайдене автоматично»: усе, що сервер знайшов сам (OpenStreetMap, Visicom) або вивчив із каналів — з джерелом, щоб виправити координати
const SRCN = { Photon: 'OpenStreetMap (Photon)', Nominatim: 'OpenStreetMap (Nominatim)', Visicom: 'Visicom — лише до перезапуску' };
function foundRows() {
  const rows = [];
  for (const [k, g] of Object.entries(GEO)) {
    if (!g || g.lat == null) continue;
    const name = g.q || k, ll = { lat: g.lat, lon: g.lon };
    const tw = townAt([g.lat, g.lon]); if (userResolved({ name, town: tw }) || USER.ok.includes(qKey(name, tw)) || USER.ok.includes(qKey(name, ''))) continue;
    const h = HROMS.find(h => h.lines && pip(ll, h.lines));
    rows.push({ name, town: townAt([g.lat, g.lon]), hrom: h ? h.label : '', lat: g.lat, lon: g.lon, src: SRCN[g.src] || 'OpenStreetMap', what: g.name || '', at: g.at || 0, used: g.used || 0 });
  }
  for (const a of Object.values((typeof LEARN !== 'undefined' && LEARN.auto) || {})) {
    if (userResolved({ name: a.name, town: a.town }) || USER.ok.includes(qKey(a.name, a.town || ''))) continue;
    const h = HROMS.find(h => h.lines && pip(a, h.lines));
    rows.push({ name: a.name, town: a.town || townAt([a.lat, a.lon]), hrom: h ? h.label : '', lat: a.lat, lon: a.lon, src: 'вивчено з каналів (' + a.n + ' дописів)', what: 'середнє між сусідніми точками маршрутів', at: 0, used: a.n });
  }
  return rows.sort((a, b) => b.used - a.used || b.at - a.at);
}
function buildFoundXlsx() {
  const col = i => String.fromCharCode(65 + i);
  const cell = (r, i, v, st) => v && v.url ? `<c r="${col(i)}${r}" t="str"${st ? ` s="${st}"` : ''}><f>${xesc('HYPERLINK("' + v.url + '","' + v.text + '")')}</f><v>${xesc(v.text)}</v></c>` : typeof v === 'number' ? `<c r="${col(i)}${r}"${st ? ` s="${st}"` : ''}><v>${v}</v></c>` :
    `<c r="${col(i)}${r}" t="inlineStr"${st ? ` s="${st}"` : ''}><is><t xml:space="preserve">${xesc(v)}</t></is></c>`;
  const H = ['Назва (як пише канал)', 'Населений пункт поруч', 'Громада', 'Зараз на карті (шир., довг.)', 'Подивитись на карті', 'Джерело', 'Що саме знайдено', 'Коли знайдено', 'Скільки разів використано',
    'КООРДИНАТИ (якщо помилка — встав свої з Google Maps)', 'Правильно? (напиши «так», щоб більше не показувати)'];
  const F = 9, data = [H.map((h, i) => cell(1, i, h, i >= F ? 2 : 1)).join('')];
  foundRows().forEach((e, k) => { const r = k + 2;
    data.push([e.name, e.town || '', e.hrom || '', e.lat.toFixed(5) + ', ' + e.lon.toFixed(5), { url: 'https://www.google.com/maps/search/?api=1&query=' + e.lat.toFixed(6) + ',' + e.lon.toFixed(6), text: '🗺 відкрити' },
      e.src, e.what, e.at ? new Date(e.at).toLocaleString('uk-UA', { timeZone: TZ }) : '—', e.used, '', ''].map((v, i) => cell(r, i, v, i >= F ? 3 : 0)).join('')); });
  const x = buildXlsx(data, [26, 20, 24, 22, 13, 30, 30, 18, 12, 34, 26], 'Знайдене автоматично');
  return x;
}
function readTable(buf) {           // .xlsx (Excel / Numbers) або .csv → масив рядків
  if (buf[0] === 0x50 && buf[1] === 0x4b) {
    const f = unzipAll(buf);
    const ss = f['xl/sharedStrings.xml'] ? [...f['xl/sharedStrings.xml'].toString('utf8').matchAll(/<si>([\s\S]*?)<\/si>/g)]
      .map(m => unx([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(''))) : [];
    const sh = Object.keys(f).filter(k => /^xl\/worksheets\/sheet\d+\.xml$/.test(k)).sort()[0];
    if (!sh) throw new Error('у файлі немає аркуша');
    const rows = [];
    for (const m of f[sh].toString('utf8').matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
      const r = [];
      for (const c of m[1].matchAll(/<c ([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = (c[1].match(/r="([A-Z]+)\d+"/) || [])[1]; if (!ref) continue;
        const i = [...ref].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1, t = (c[1].match(/t="(\w+)"/) || [])[1], body = c[2] || '';
        const v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        r[i] = t === 's' ? ss[+v] ?? '' : t === 'inlineStr' ? unx([...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')) : v != null ? unx(v) : '';
      }
      rows.push(r);
    }
    return rows;
  }
  const txt = buf.toString('utf8').replace(/^﻿/, ''), sep = (txt.split('\n')[0].match(/;/g) || []).length > (txt.split('\n')[0].match(/,/g) || []).length ? ';' : txt.includes('\t') ? '\t' : ',';
  return txt.split(/\r?\n/).map(l => { const out = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur); return out; });
}
const parseLL = s => { const m = String(s || '').match(/(4[6-9][.,]\d{2,})[^\d]+?(3[2-6][.,]\d{2,})/) || String(s || '').match(/(3[2-6][.,]\d{2,})[^\d]+?(4[6-9][.,]\d{2,})/);
  if (!m) return null; let a = +m[1].replace(',', '.'), b = +m[2].replace(',', '.'); if (a < 40) [a, b] = [b, a]; return inArea(a, b) || inBox(a, b) ? [+a.toFixed(6), +b.toFixed(6)] : null; };
function applyTable(rows) {
  const head = (rows[0] || []).map(x => norm(x || ''));
  const ci = re => head.findIndex(h => re.test(h));
  const cN = Math.max(0, ci(/^назва/)), cT = ci(/^(населении|мисто)/), cLL = ci(/координат/), cA = ci(/те саме|alias/), cOk = ci(/^правил/);
  let pts = 0, als = 0, oks = 0; const bad = [];
  for (const r of rows.slice(1)) {
    const name = String(r[cN] || '').trim(); if (!name) continue;
    const town = cT >= 0 ? String(r[cT] || '').trim() : '';
    const llRaw = cLL >= 0 ? r[cLL] : '', al = cA >= 0 ? String(r[cA] || '').trim() : '', ok = cOk >= 0 && /^(так|да|yes|\+|ок|ok|вірно)/i.test(String(r[cOk] || '').trim());
    if (String(llRaw || '').trim()) {
      const ll = parseLL(llRaw);
      if (!ll) { bad.push(name + ': «' + llRaw + '»'); continue; }
      const tw = townAt(ll) || town, main = mainName(name), inner = (name.match(/\(([^)]{3,40})\)/) || [])[1];
      for (const k of Object.keys(USER.points)) if (norm(mainName(k.split('|')[0])) === norm(main) && norm(k.split('|')[1] || '') === norm(tw)) delete USER.points[k];
      USER.points[tw ? main + ' | ' + tw : main] = ll; pts++;
      if (inner && !/або|район|громад/i.test(inner)) USER.points[tw ? inner.trim() + ' | ' + tw : inner.trim()] = ll;   // «Жовтневе (стара 3-я школа)» — обидві назви
    }
    else if (al) { USER.aliases[name] = al; als++; }
    else if (ok) { const k = qKey(name, town); if (!USER.ok.includes(k)) USER.ok.push(k); oks++; }
  }
  for (const k of Object.keys(QLOG)) { const e = QLOG[k]; if (userResolved(e) || USER.ok.includes(k)) delete QLOG[k]; }
  writeCache(UFILE, USER); qSave();
  compile(lastG || {}); for (const p of posts.values()) p.dirty = true;
  return { pts, als, oks, bad };
}
CACHE_GET[UFILE] = () => USER;
CACHE_MERGE[UFILE] = u => { if (u && u.points) { USER = { points: {}, aliases: {}, ok: [], ...u, points: { ...u.points, ...USER.points }, aliases: { ...(u.aliases || {}), ...(USER.aliases || {}) }, ok: [...new Set([...(u.ok || []), ...(USER.ok || [])])] }; compile(lastG || {}); for (const p of posts.values()) p.dirty = true; } };
async function loadUser() {
  const u = await readCache(UFILE); if (u && u.points) { USER = { points: {}, aliases: {}, ok: [], ...u }; compile(lastG || {}); for (const p of posts.values()) p.dirty = true; log('твої точки:', Object.keys(USER.points).length); }
  const q = await readCache(QFILE);
  CACHE_MERGE[QFILE] = q2 => { if (q2 && q2.__epoch === QLOG_EPOCH && q2.items) QLOG = { ...q2.items, ...QLOG }; };
  CACHE_GET[QFILE] = () => ({ __epoch: QLOG_EPOCH, items: QLOG });
  if (q && q.__epoch === QLOG_EPOCH && q.items) QLOG = { ...q.items, ...QLOG };
  else { log('журнал невідомих: почато новий (' + QLOG_EPOCH + ')'); qDirty = true; setTimeout(qSave, 60000); }
}
setTimeout(() => loadUser().catch(e => log('твої точки', e.message)), 2000);
function pointsPage(msg) {
  return `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>Мої точки</title>
<style>body{font:16px -apple-system,system-ui;background:#0f1117;color:#e8e8ee;margin:0;padding:20px;max-width:560px}input{width:100%;box-sizing:border-box;font:16px monospace;padding:12px;border-radius:10px;border:1px solid #333;background:#1a1d26;color:#fff;margin:6px 0 14px}
a.b,button{display:block;text-align:center;text-decoration:none;width:100%;box-sizing:border-box;padding:14px;border:0;border-radius:12px;background:#2f7cf6;color:#fff;font-size:17px;margin:8px 0}label{color:#9a9bb0;font-size:14px}.m{background:#1a1d26;padding:12px;border-radius:10px;margin:12px 0;white-space:pre-wrap}ol{color:#c8c9d6;padding-left:20px;line-height:1.5}</style>
<h2>Невідомі місця → мої координати</h2>
<ol><li>Завантаж таблицю: у ній усі назви, які карта не знайшла або знайшла під питанням.</li>
<li>Відкрий її в Excel або Numbers. У жовтій колонці <b>КООРДИНАТИ</b> встав координати з Google Maps (затисни місце на карті → скопіюй цифри). Або в колонці «те саме, що» напиши назву, яку карта вже знає. Або «так», якщо сервер знайшов правильно.</li>
<li>Збережи як .xlsx і завантаж нижче.</li></ol>
<a class="b" href="unknown.xlsx">📥 Завантажити таблицю (${Object.values(QLOG).filter(e => !userResolved(e)).length} назв)</a>
<a class="b" href="found.xlsx" style="background:#2fa36b">📥 Знайдене автоматично (${foundRows().length}) — з джерелом, щоб виправити</a>
<p style="color:#9a9bb0;font-size:14px;margin-top:0">У ній усе, що сервер знайшов сам або вивчив із каналів: координати, джерело (OpenStreetMap / Visicom / вивчено), коли знайдено й скільки разів використано. Неправильне — встав свої координати в жовту колонку й завантаж файл нижче, так само як таблицю невідомих.</p>
${msg ? `<div class="m">${msg}</div>` : ''}
<label>api_hash (з my.telegram.org — як пароль)</label><input id="k" type="password">
<label>Заповнена таблиця (.xlsx або .csv)</label><input id="f" type="file" accept=".xlsx,.csv,.numbers,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv">
<button id="go">📤 Завантажити мої координати</button><div class="m" id="out" style="display:none"></div>
<p style="color:#9a9bb0">Зараз твоїх точок: ${Object.keys(USER.points).length}, інших назв: ${Object.keys(USER.aliases).length}.</p>
<script>
document.getElementById('go').onclick=async()=>{const o=document.getElementById('out'),f=document.getElementById('f').files[0];o.style.display='block';
 if(!f){o.textContent='Вибери файл';return} if(/\\.numbers$/i.test(f.name)){o.textContent='Це файл Numbers. Збережи як Excel: Поділитися → Експортувати → Excel.';return}
 o.textContent='⏳ Надсилаю…';const b=new Uint8Array(await f.arrayBuffer());let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));
 const r=await fetch('api/points-upload',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:document.getElementById('k').value.trim(),data:btoa(s)})});
 const j=await r.json();o.textContent=j.ok?('✅ Додано точок: '+j.pts+', інших назв: '+j.als+', підтверджено: '+j.oks+(j.bad.length?'\\n⚠ Не зміг прочитати координати:\\n'+j.bad.join('\\n'):'')+'\\nКарта вже використовує нові точки.'):('❌ '+j.err);};
</script>`;
}
async function handlePointsUpload(req, res) {
  const out = o => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  try {
    const b = JSON.parse(await readRawSafe(req, 20e6));
    if (!TG.hash || b.key !== TG.hash) return out({ ok: false, err: 'невірний api_hash' });
    const rows = readTable(Buffer.from(b.data || '', 'base64'));
    if (rows.length < 2) return out({ ok: false, err: 'таблиця порожня' });
    out({ ok: true, ...applyTable(rows) });
  } catch (e) { out({ ok: false, err: e.message }); }
}

// ===================== «Штурман»: самонавчання маршрутів =====================
// 1) Підтверджені місця: якщо назва стоїть у послідовному маршруті (сусіди узгоджені за швидкістю) — запам'ятовуємо, де вона.
//    Далі для неоднозначних назв перевага тому варіанту, який уже багато разів підтверджувався.
// 2) Переходи: «після A дрон зазвичай летить у B» — для прогнозу.
// 3) Автоточки: невідома назва, яка кілька разів стоїть між тими самими знайденими точками, отримує приблизні координати
//    (позначка «навчено», у таблиці Excel — «перевір»). Твої точки завжди важливіші.
var LEARN = { names: {}, trans: {}, auto: {}, seen: {} };
const LFILE = path.join(DIR, 'learn.json');
// Кожен перехід/підтвердження рахується один раз: ключ (ціль + місце) зберігається разом з лічильниками в learn.json (LEARN.seen).
// Раніше ключі жили лише в пам'яті: після перезапуску сервер перечитував ті самі дописи з каналів і додавав переходи вдруге
// (злиття складало старі лічильники з новими), а при 20 000 ключів пам'ять очищалась — і все рахувалось знову.
// lRun — що порахував цей запуск до того, як прочиталось збережене: при злитті додаємо лише те, чого там ще немає.
let lDirty = false, lTick = 0; const lRun = new Map(), L_START = Date.now(), L_KEEP = 4 * 864e5;
const lSeenHas = k => !!(LEARN.seen && LEARN.seen[k]);
const lMark = (k, op) => { (LEARN.seen || (LEARN.seen = {}))[k] = Date.now(); lRun.set(k, op); };
const VAGUE_ACC = new Set(['місто', 'громада', 'водосховище', 'центр', 'неточно']);
function lConfirm(nm, p, L = LEARN) {
  if (!nm || nm.length < 3) return;
  const cl = L.names[nm] || (L.names[nm] = []);
  let c = cl.find(c => km(c, p) < 1.2);
  if (c) { c.lat = +((c.lat * c.n + p.lat) / (c.n + 1)).toFixed(5); c.lon = +((c.lon * c.n + p.lon) / (c.n + 1)).toFixed(5); c.n++; c.at = Date.now(); }
  else { cl.push({ lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5), n: 1, at: Date.now() }); if (cl.length > 6) cl.sort((a, b) => b.n - a.n).pop(); }
  lDirty = true;
}
function learnFrom(evs) {
  for (const e of evs) {
    if (e.nopos || e.scatter || e.type === 'arty' || e.pts.length < 3) continue;
    const ps = e.pts;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i]; if (!p.nm || VAGUE_ACC.has(p.acc)) continue;
      const a = ps[i - 1], b = ps[i + 1];
      const ok = [a, b].filter(Boolean).every(q => !tooFar(q, p, e.type)) && (a || b);
      if (!ok) continue;
      const k = e.type + '|' + p.nm + '|' + p.lat.toFixed(3) + '|' + Math.round(p.t / 60000);   // за змістом, а не за id цілі: id після перезапуску може бути іншим
      if (!lSeenHas(k)) { const pp = { lat: p.lat, lon: p.lon }; lMark(k, { n: p.nm, p: pp, t: p.t }); lConfirm(p.nm, pp); }
      if (b && b.nm && !VAGUE_ACC.has(b.acc) && b.nm !== p.nm) {
        const tk = e.type + '|' + p.nm + '|' + Math.round(p.t / 60000) + '>' + b.nm + '|' + Math.round(b.t / 60000);
        if (!lSeenHas(tk)) { lMark(tk, { a: p.nm, b: b.nm, t: p.t }); lTrans(LEARN, p.nm, b.nm); lDirty = true; }
      }
    }
  }
  lPrune(LEARN);
}
const lTrans = (L, a, b) => { const t = L.trans[a] || (L.trans[a] = {}); t[b] = (+t[b] || 0) + 1; };
function lPrune(L) {   // ключі старші за 4 доби більше не потрібні: таких дописів у каналах уже не перечитуємо
  const s = L.seen || {}, lim = Date.now() - L_KEEP; let ks = Object.keys(s);
  if (ks.length < 5000) return;
  for (const k of ks) if (s[k] < lim) delete s[k];
  ks = Object.keys(s); if (ks.length > 60000) ks.sort((a, b) => s[a] - s[b]).slice(0, ks.length - 60000).forEach(k => delete s[k]);
}
// Злиття збереженого навчання (learn.json з диска чи Telegram) з тим, що цей запуск уже встиг порахувати.
// Збережене — основа; поверх додаємо лише ті переходи цього запуску, ключів яких у збереженому немає (тобто нові).
// Старий файл без LEARN.seen (до виправлення): переходи з дописів, написаних до старту сервера, в ньому вже пораховані — не додаємо.
function learnMerge(l) {
  if (!l || !l.names) return false;
  const base = JSON.parse(JSON.stringify(l)); base.names = base.names || {}; base.trans = base.trans || {};
  const legacy = !base.seen; base.seen = base.seen || {};
  for (const [k, op] of lRun) {
    if (base.seen[k]) continue;
    if (legacy && op.t && op.t < L_START - 60000) continue;
    base.seen[k] = Date.now();
    if (op.b) lTrans(base, op.a, op.b); else if (op.n) lConfirm(op.n, op.p, base);
  }
  lRun.clear();
  const cur = LEARN;
  LEARN = { names: {}, trans: {}, auto: {}, ...base, auto: Object.keys(cur.auto || {}).length ? cur.auto : (base.auto || {}), bad: { ...(base.bad || {}), ...(cur.bad || {}) } };
  lPrune(LEARN); lDirty = true;
  return true;
}
// перевага підтвердженим місцям у виборі між варіантами (bestPath): чим частіше підтверджено — тим більший бонус
function learnedBonus(nm, c) {
  const cl = nm && LEARN.names[nm]; if (!cl) return 0;
  const m = cl.filter(x => km(x, c) < 1.5).reduce((a, x) => a + x.n, 0);
  return m ? Math.min(4, Math.log2(1 + m)) : 0;
}
// куди зазвичай летять далі з цього місця
const PTIX = new WeakMap();   // покажчик назва → ваша точка (раніше — перебір усіх точок щосекунди)
const ptOf = nm => { if (!nm) return nm; let ix = PTIX.get(GZ.points);
  if (!ix) { ix = new Map(); for (const x of GZ.points) if (x.src !== 'навчено' && !x.seg) { const k = norm(x.key); if (!ix.has(k)) ix.set(k, x); } PTIX.set(GZ.points, ix); }
  return ix.get(nm) || MIS.one(nm); };   // місце з таблиці каналу — теж ваша точка
// Вивчене, що суперечить вашим точкам (наприклад, «НЗФ» на набережній через стару помилку розпізнавання), — забуваємо
function cleanLearn() {
  let n = 0;
  for (const k of Object.keys(LEARN.names)) {
    const pt = ptOf(k); if (!pt) continue;
    const keep = LEARN.names[k].filter(c => km(c, pt) < 1.5);
    if (keep.length !== LEARN.names[k].length) { n += LEARN.names[k].length - keep.length; if (keep.length) LEARN.names[k] = keep; else delete LEARN.names[k]; }
    if (LEARN.auto && LEARN.auto[k]) { delete LEARN.auto[k]; n++; }
  }
  if (n) { lDirty = true; log('навчання: забуто ' + n + ' хибних запам\'ятовувань, що суперечать вашим точкам'); }
}
setInterval(cleanLearn, 5 * 60000); setTimeout(cleanLearn, 40000);
function nextFrom(nm) {
  const t = nm && LEARN.trans[nm]; if (!t) return [];
  const tot = Object.values(t).reduce((a, b) => a + b, 0);
  return Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, c]) => {
    const pt = ptOf(n);   // якщо для назви є ваша точка — беремо її, а не те, що карта колись «вивчила»
    if (pt) return { n: pt.name, nm: n, lat: pt.lat, lon: pt.lon, p: c / tot, seen: c };
    const cl = (LEARN.names[n] || []).slice().sort((a, b) => b.n - a.n)[0];
    return cl ? { n: LEARN.auto[n] ? LEARN.auto[n].name : (cl.name || n.replace(/^./, x => x.toUpperCase())), nm: n, lat: cl.lat, lon: cl.lon, p: c / tot, seen: c } : null;
  }).filter(Boolean);
}
// Вивчена точка, яку двічі прибрано як неможливий стрибок (ЦОФ, Інститут, Шламосховище) — хибна: забуваємо й вчимося наново
function learnStrike(name) {
  const k = norm(mainName(name)); LEARN.bad = LEARN.bad || {}; LEARN.bad[k] = (LEARN.bad[k] || 0) + 1; lDirty = true;
  if (LEARN.bad[k] < 2) return;
  for (const e of Object.values(QLOG)) if (norm(mainName(e.name)) === k) e.lls = [];
  delete LEARN.bad[k]; if (LEARN.auto) delete LEARN.auto[k]; qDirty = true;
  log('навчання: забуто хибну вивчену точку «' + name + '»'); setTimeout(buildAuto, 1000);
}
// автоточки з невідомих назв: ≥3 спостереження, розкид ≤1,5 км
function buildAuto() {
  const out = {};
  for (const e of Object.values(QLOG)) {
    if (e.status !== 'не знайдено' || !e.lls || e.lls.length < 3 || userResolved(e)) continue;
    const c = { lat: e.lls.reduce((a, x) => a + x[0], 0) / e.lls.length, lon: e.lls.reduce((a, x) => a + x[1], 0) / e.lls.length };
    if (e.lls.some(x => km({ lat: x[0], lon: x[1] }, c) > 1.5)) continue;
    const name = mainName(e.name);
    out[norm(name)] = { name, town: e.place || '', lat: +c.lat.toFixed(5), lon: +c.lon.toFixed(5), n: e.lls.length };
  }
  const changed = JSON.stringify(out) !== JSON.stringify(LEARN.auto);
  LEARN.auto = out;
  if (changed) { lDirty = true; compile(lastG || {}); for (const p of posts.values()) p.dirty = true; }
}
setInterval(() => { try { buildAuto(); } catch (e) { log('автоточки', e.message); } if (lDirty && !(++lTick % 6)) { lDirty = false; writeCache(LFILE, LEARN); } }, 5 * 60000);   // зберігаємо раз на пів години (і при зупинці)
CACHE_GET[LFILE] = () => LEARN;
// і пізнє відновлення з Telegram, і звичайне читання на старті йдуть через learnMerge: нічого не губиться і нічого не рахується двічі
CACHE_MERGE[LFILE] = l => { if (l === null) lRun.clear(); if (learnMerge(l)) { compile(lastG || {}); for (const p of posts.values()) p.dirty = true; } };
setTimeout(async () => { try { const l = await readCache(LFILE); if (l === null) lRun.clear();   /* файлу ще немає ніде — порахованого цим запуском досить */ if (learnMerge(l)) { compile(lastG || {}); for (const p of posts.values()) p.dirty = true; log('навчання:', Object.keys(LEARN.names).length, 'назв'); } } catch (e) { log('навчання', e.message); } }, 4000);

// ===================== Прогноз на сервері (для сповіщень) =====================
const PREDS = { fpv: [40, 70, 110, 5], mavic: [20, 40, 65, 8], molniya: [60, 95, 140, 8], lancet: [60, 95, 130, 8], drone: [110, 165, 200, 15],
  orlan: [60, 100, 150, 10], zala: [60, 90, 130, 10], supercam: [60, 90, 130, 10], recon: [40, 80, 140, 10], uav: [40, 80, 180, 8], other: [40, 70, 150, 6] };
// Ширина сектора — як на сторінці (SEKT у public/index.html), з перельотів 2026 року: FPV ±90° — 75% наступних місць, шахед ±72° — 80%
const SEKTS = { fpv: 90, drone: 72 }, FPV_KM = 5;
// Чи може ціль летіти до місця pl. FPV — у півколі до 5 км (стільки намальовано на карті) або не далі 3 км від одного з трьох здогадів
// мережі. На перельотах 27.11–27.12 проти вузького сектора до 10 км: сповіщень у середньому на 17% менше (у центрі
// Нікополя на 40% більше), про ціль, що справді підлетіла, 28% проти 18%, а попереджено 82% місць, куди вона прилетіла, проти 65%.
// Саме лише півколо до 10 км — 83%, але сповіщень у 1,6 раза більше, ніж було.
function letytDo(e, p, pl, d) {
  if (d <= (e.type === 'fpv' ? FPV_KM : p.dist * 1.1) && angD(brgOf(p.last, pl), p.brg) <= p.half) return true;
  return e.type === 'fpv' && !!(e.course && Array.isArray(e.course.next)) && e.course.next.slice(0, 3).some(n => km(n, pl) <= 3);
}
const brgOf = (a, b) => (Math.atan2((b.lon - a.lon) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat) * 180 / Math.PI + 360) % 360;
const angD = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
function predictS(e) {
  if (e.status === 'ended' || e.nopos || e.pts.length < 2) return null;
  const [mn, typ, mx, h] = PREDS[e.type] || PREDS.other, pts = e.pts.slice(-6), segs = [];
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = km(a, b); if (d < 0.15) continue; const dt = (b.t - a.t) / 3600e3; segs.push({ b: brgOf(a, b), v: dt > 0.004 ? d / dt : null }); }
  if (!segs.length) return null;
  let sx = 0, sy = 0, sw = 0; segs.forEach((s, k) => { const w = 2 ** k; sx += Math.sin(s.b * Math.PI / 180) * w; sy += Math.cos(s.b * Math.PI / 180) * w; sw += w; });
  const brg = (Math.atan2(sx, sy) * 180 / Math.PI + 360) % 360, Rb = Math.min(1, Math.hypot(sx, sy) / sw);
  let half = Math.max(18, Math.min(70, 16 + Math.sqrt(Math.max(0, -2 * Math.log(Rb || 1e-6))) * 180 / Math.PI * 0.9)); if (segs.length === 1) half = Math.max(half, 34); if (SEKTS[e.type]) half = SEKTS[e.type];
  const vs = segs.map(s => s.v).filter(v => v && v > mn * .5 && v < mx * 1.6).sort((a, b) => a - b);
  const v = Math.max(mn, Math.min(mx, vs.length ? vs[vs.length >> 1] : typ)), last = e.pts[e.pts.length - 1];
  if ((Date.now() - last.t) / 60000 > h * 1.6) return null;
  return { brg, half, v, dist: v * h / 60, h, last };
}

// ===================== Нейромережа ймовірного курсу (course.js) =====================
// Приклади для навчання — підтверджені каналами перельоти з журналу цілей (EVLOG, 72 год). Журнал старіший за 72 год стирається,
// тож приклади зберігаються окремо (course.json, як і решта кешу — на диску й у «Збережених» Telegram) і накопичуються тижнями.
// Ключ прикладу — за змістом, тож повторне читання тих самих дописів після перезапуску нічого не дублює.
// Модель перенавчається після 200 нових перельотів (перевірка щогодини); навчання йде шматками, сервер не зависає.
const CRS = require('./course');
CRS.setPlaces(MIS.course());   // точки місць — з таблиці каналу, назви для мережі — ті, на яких вона вчилась
const CFILE = path.join(DIR, 'course.json'), CMFILE = path.join(DIR, 'course-model.json'), CBOX = { S, W, N, E }, C_MAX = 90000;
let CSMP = {}, cDirty = false, cModel = null, cBest = null, cBusy = false, cVer = 0, cRecent = [], cRecVer = 0; const cCache = new Map();
// CBAD — перельоти, які адмін вилучив з навчання (хибно розпізнані); CLOG — живі прогнози та що справдилось; CHIST — версії мережі
let CBAD = {}, CLOG = [], CHIST = [];
// Версія історії каналу в course-seed.json.gz: коли історію перераховано (нові точки місць), перельоти за той самий час, збережені
// в кеші за старою історією, відкидаються, а мережа одразу вчиться заново. Інакше ті самі польоти лічилися б двічі, на старих і нових точках.
let CSEED = { sv: '', to: 0 };
function courseAdd(o) { let n = 0; for (const [k, v] of Object.entries(o || {})) if (v && v.h && v.y && !CSMP[k] && !CBAD[k] && !CRS.samePost(v) && !CRS.badPair(v)) { CSMP[k] = v; n++; }   // повтори з одного допису, нові вильоти й неможливо швидкі стрибки не вчать
  const ks = Object.keys(CSMP); if (ks.length > C_MAX) ks.sort((a, b) => CSMP[a].t - CSMP[b].t).slice(0, ks.length - C_MAX).forEach(k => delete CSMP[k]);
  if (n) cDirty = true; return n; }
// «хвиля»: перельоти за останні 2 год — щохвилини, щоб курс враховував, куди щойно полетіли попередні цілі
function courseCollect() { const n = courseAdd(CRS.samplesFrom(Object.values(EVLOG).filter(e => !e.adm))), lim = Date.now() - 2 * 3600e3;
  if (n || cRecent.some(s => s.t < lim)) { cRecent = Object.values(CSMP).filter(s => s.t >= lim).sort((a, b) => a.t - b.t); cRecVer++; } return n; }
// Самонавчання. Нова версія вчиться, коли з часу чинної прибуло щонайменше 200 нових підтверджених перельотів (перевірка щогодини;
// раніше — кожні 10 хв навіть після 1–2 нових, що навантажувало сервер і без потреби смикало курс на карті).
// Чесне порівняння: кандидат учиться лише на тому, що було до чинної версії включно, і обидві версії вгадують ті самі нові
// перельоти, яких жодна з них не бачила; рахуються звичайні перельоти, без легких «від ЛБЗ навпроти X → X». Чинна версія — завжди
// найкраща з прийнятих: кандидат замінює її, лише якщо не гірший (похибка напрямку не більша ніж на 1°, наступне місце не менше
// ніж на 2 пункти, показаний рух до місця не рідше ніж на 3 пункти). Тоді остаточна версія вчиться на всіх перельотах.
const C_NEW_MIN = 200, C_FORCE_MIN = 50;
// Загальні точки старту «Громада — від ЛБЗ», як їх бачить жива карта до того, як канал назвав наступне місце: тим самим розбором
// допису з одним рядком. Мережа вчиться на стартах саме в такому вигляді (course.js, liveView).
const STARTS = {};
let cStartWait = 0;
function courseStarts(set, anyway) {
  if (!anyway && !(lastG && (lastG.places || []).length)) return false;   // база місць ще не завантажилась — точки вийшли б не ті, що на живій карті
  let n = 0; for (const p of CRS.livePrefixes(set)) { if (p in STARTS || p.length > 60) continue;
    let q = null; try { const r = parsePost('start/0', Date.now(), '🔴 Загроза FPV\n◻️ ' + new Date(Date.now() + 2 * 3600e3).toISOString().slice(11, 16) + ' ' + p); q = r.tracks[0] && r.tracks[0].pts[0]; } catch { }
    STARTS[p] = q ? { lat: +q.lat.toFixed(5), lon: +q.lon.toFixed(5), label: q.label } : null; n++; }
  if (n) { CRS.setStarts(Object.fromEntries(Object.entries(STARTS).filter(([, v]) => v))); log('курс: загальних точок старту', Object.values(STARTS).filter(Boolean).length); }
  return true;
}
async function courseTrain(force) {
  if (cBusy) return;
  const set = {}; for (const [k, v] of Object.entries(CSMP)) if (!CBAD[k]) set[k] = v;
  let st = false; try { st = courseStarts(set, cStartWait >= 15); } catch (e) { log('курс: старти', e.message); }
  if (!st && CRS.livePrefixes(set).length) { cStartWait++; setTimeout(() => courseTrain(force), 60000); return; }   // до 15 хв чекаємо базу місць, далі — як є   // спершу база місць, потім навчання
  const all = Object.values(set).sort((a, b) => a.t - b.t), n = all.length;
  const fresh = cModel && cModel.lastT ? all.filter(s => s.t > cModel.lastT).length : n;
  const rules = cModel && (!cModel.thr || (cModel.rules || 1) < CRS.RULES || (cModel.sv || '') !== CSEED.sv);   // модель за старими правилами навчання — замінюємо одразу, без порівняння
  if (cModel && cModel.lastT && !rules && fresh < (force ? C_FORCE_MIN : C_NEW_MIN)) return;   // замало нових перельотів — чинна версія лишається
  cBusy = true;
  try {
    let mine = null, old = null, best = null, ok = true, cand = null;
    if (cModel && cModel.lastT && !rules && fresh >= C_FORCE_MIN) {
      const sub = all.slice(Math.max(0, n - fresh - 6000)), sObj = Object.fromEntries(sub.map((s, i) => ['s' + i, s]));
      cand = await CRS.trainModelAsync(sObj, CBOX, { fold: [sub.length - fresh, sub.length], noFinal: true });
      mine = CRS.scoreOn(cand, set, { after: cModel.lastT }) || {}; old = CRS.scoreOn(cModel, set, { after: cModel.lastT }) || {};
      // ще й найкраща з прийнятих версій — на тих самих нових перельотах (жодна з них їх не бачила); мірило — краща з двох
      best = cBest && cBest !== cModel ? CRS.scoreOn(cBest, set, { after: cModel.lastT }) || {} : null;
      const ea = x => x && (x.hard || x).err, bestWins = best && ea(best) != null && ea(old) != null && ea(best) < ea(old);
      const a = mine.hard || mine, b = bestWins ? (best.hard || best) : (old.hard || old);
      ok = (b.err == null || a.err == null || !cand.trusted || a.err <= b.err + 1) && (b.p1 == null || a.p1 == null || a.p1 >= b.p1 - 2) && (old.shHit == null || mine.shHit == null || mine.shHit >= old.shHit - 3);
    }
    const m = ok ? await CRS.trainModelAsync(set, CBOX, { max: 6000 }) : cand; m.at = Date.now(); m.sv = CSEED.sv;
    m.lastT = all.length ? all[all.length - 1].t : 0;
    if (!mine) mine = CRS.heldOut(m) || {};
    CHIST.unshift({ at: m.at, n, fresh, ok: !!ok, trusted: !!m.trusted, trustG: m.trustG, trustP: m.trustP, moveP: m.moveP, err: mine.err, hit: mine.hit, p1: mine.p1, sh: mine.sh, shHit: mine.shHit,
      hard: mine.hard || null, oldHard: old && old.hard || null, bestHard: best && best.hard || null, oldErr: old && old.err, oldP1: old && old.p1, oldShHit: old && old.shHit, why: m.stat.why || '' });
    CHIST = CHIST.slice(0, 30);
    if (ok) {
      // найкраща версія: нова, якщо на тих самих нових перельотах не гірша за попередню найкращу
      const eb = best && (best.hard || best).err, en = (mine.hard || mine).err;
      if (!cBest || cBest === cModel && !best || eb == null || en == null || en <= eb) cBest = m;
      cModel = m; cVer++; cCache.clear(); writeCache(CMFILE, CACHE_GET[CMFILE]()); }
    log('курс: ' + (ok ? 'нова версія мережі' : 'нова версія гірша — лишається попередня') + ' · ' + JSON.stringify({ n, fresh, trusted: m.trusted, trustG: m.trustG, moveP: m.moveP, mine, old }));
  } catch (e) { log('курс: навчання', e.message); } finally { cBusy = false; }
}
CACHE_GET[CMFILE] = () => ({ model: CRS.serialize(cModel), best: cBest && cBest !== cModel ? CRS.serialize(cBest) : null, hist: CHIST });
CACHE_MERGE[CMFILE] = o => { if (o && o.model && !cModel) { const m = CRS.deserialize(o.model); if (m) { cModel = m; cVer++; cCache.clear(); } } if (o && o.best && !cBest) cBest = CRS.deserialize(o.best); if (o && o.hist && !CHIST.length) CHIST = o.hist; };
(async () => { const o = await readCache(CMFILE, 120000); if (o && o.model && !cModel) { const m = CRS.deserialize(o.model); if (m) { cModel = m; cVer++; cCache.clear(); log('курс: мережу відновлено з кешу'); } } if (o && o.best && !cBest) cBest = CRS.deserialize(o.best); if (o && o.hist && !CHIST.length) CHIST = o.hist; })().catch(e => log('курс: модель з кешу', e.message));
// Живий журнал прогнозів: що мережа передбачила від точки з каналу і куди ціль насправді полетіла далі (наступна точка з каналу)
const CPEND = new Map();
// Перевірка очікуваного прогнозу, коли канал назвав наступне місце. Працює й для цілі, що вже завершилась (наступна точка
// прийшла разом із «впав», «відбій», «сигнал зник» — раніше цей останній відрізок губився), і після злиття з каналом-дзеркалом:
// прогноз шукаємо і за старими номерами цілі (mem). Після перевірки прогноз прибирається, тож той самий відрізок не рахується двічі.
function pendKey(e) { if (CPEND.has(e.id)) return e.id; for (const k of e.mem || []) if (CPEND.has(k)) return k; return null; }
function courseCheck(e) {
  if (!e || !e.pts || !e.pts.length || !CPEND.size) return;
  const k = pendKey(e); if (!k) return;
  const last = e.pts[e.pts.length - 1], prev = CPEND.get(k);
  if (prev && prev.t !== last.t) {   // прийшла нова точка — перевіряємо попередній прогноз
    const a = { lat: prev.lat, lon: prev.lon }, d = km(a, last);
    // наступна точка над водою (канал лише уточнив «від ЛБЗ» → «від ЛБЗ навпроти X» або новий виліт) — не переліт, прогноз не перевіряємо
    const water = (/від ЛБЗ|над водосховищем/i.test(String(last.label || '')) || last.acc === 'водосховище') && !(/навпроти/i.test(prev.label) && /навпроти/i.test(String(last.label || '')));
    if (!water && d >= 0.3 && (last.t - prev.t) < 30 * 60000 && last.t - prev.t >= CRS.SAME_POST_MS) {
      const real = CRS.brg(a, last), err = Math.round(CRS.angD(prev.brg, real)), lbl = String(last.label || '');
      const top = prev.top || [], place = top.some(x => x.lb === CRS.normLabel(lbl) || km(x, last) < 1);
      Object.assign(prev, { real: Math.round(real), err, hit: err <= 34, place, next: lbl, nt: last.t, key: e.type + '|' + prev.label + '|' + Math.round(prev.t / 60000) + '>' + lbl + '|' + Math.round(last.t / 60000) });
      // та сама ціль під двома номерами (дзеркальний канал або новий допис до злиття) — той самий відрізок не рахуємо двічі
      if (!CLOG.slice(0, 200).some(x => x.key === prev.key)) { CLOG.unshift(prev); CLOG = CLOG.slice(0, 600); cDirty = true; }
    }
    CPEND.delete(k);
  }
}
function courseLog(e, v) {
  const last = e.pts[e.pts.length - 1];
  courseCheck(e);
  if (v && !pendKey(e)) {
    let top = []; try { top = (v.next || CRS.placesOf(cModel, e.type, e.pts) || []).map((x, i) => ({ lb: x.lb, lat: x.lat, lon: x.lon, p: Math.round((i ? x.raw : x.p) * 100) })); } catch { }
    CPEND.set(e.id, { id: e.id, ty: e.type, t: last.t, lat: last.lat, lon: last.lon, label: String(last.label || ''), brg: v.brg, conf: v.conf, src: v.src, approx: !!v.approx, easy: /від лбз навпроти|над водосховищем навпроти/.test(CRS.normLabel(last.label)), top, at: Date.now() }); cDirty = true;
  }
  if (CPEND.size > 300) for (const [k, x] of CPEND) if (Date.now() - x.at > 3600e3) CPEND.delete(k);
}
// ймовірний курс для активної цілі (шахед або FPV); null — курсу немає (замало даних, низька впевненість, неточне місце)
// ===================== Мережа часу (time.js): коли ціль долетить =====================
// Окрема від мережі курсу: свої ваги, свій файл стану (time-model.json), свій вимикач (TIME_NET=off у Render → Environment).
// Вгадує, за скільки хвилин FPV долетить до місця за 1 / 2,5 / 5 км (швидкість саме цієї цілі) — для руху значка й «до вас ~N хв».
// Вмикається лише якщо на найновіших перельотах точніша за теперішній розрахунок (FPV 50–60 км/год); для шахедів не краща — їх не чіпає.
// Самонавчання: після 300 нових перельотів (перевірка раз на 6 год) кандидат і чинна версія вгадують ті самі нові перельоти;
// кандидат замінює чинну, лише якщо не гірший.
const TM = require('./time');
const TFILE = path.join(DIR, 'time-model.json'), T_NEW_MIN = 300, T_MAX = 20000;
let tModel = null, tBusy = false, TLEG = {}, tDirty = false, TSEED = [], THIST = [];
const timeOn = () => process.env.TIME_NET !== 'off' && SETS.time;
try { const sf = path.join(__dirname, 'time-seed.json.gz'); if (fs.existsSync(sf)) { TSEED = JSON.parse(zlib.gunzipSync(fs.readFileSync(sf)).toString('utf8')).rows.map(TM.unpackLeg); log('час: з історії каналу', TSEED.length, 'перельотів'); } } catch (e) { log('час: історія', e.message); }
function timeCollect() { let n = 0;
  for (const e of Object.values(EVLOG)) { if (e.type !== 'fpv' || e.adm) continue; for (const r of TM.legsOf(e)) { const k = TM.legKey(r); if (!TLEG[k]) { TLEG[k] = TM.packLeg(r); n++; } } }
  const ks = Object.keys(TLEG); if (ks.length > T_MAX) ks.sort((a, b) => TLEG[a][0] - TLEG[b][0]).slice(0, ks.length - T_MAX).forEach(k => delete TLEG[k]);
  if (n) tDirty = true; return n; }
const timeRows = () => { const seen = new Set(TSEED.map(TM.legKey)), live = Object.values(TLEG).map(TM.unpackLeg).filter(r => !seen.has(TM.legKey(r))); return TSEED.concat(live).sort((a, b) => a.t - b.t); };
async function timeTrain(force) {
  if (tBusy || !timeOn()) return;
  const rows = timeRows(), fresh = tModel && tModel.lastT ? rows.filter(r => r.t > tModel.lastT).length : rows.length;
  if (tModel && tModel.lastT && fresh < (force ? 50 : T_NEW_MIN)) return;
  tBusy = true;
  try {
    let ok = true, cand = null, old = null;
    if (tModel && tModel.lastT) {   // кандидат вчиться на тому, що бачила чинна, вгадує нові перельоти разом з нею
      const i0 = rows.findIndex(r => r.t > tModel.lastT);
      cand = await TM.trainTimeAsync(rows, { fold: [i0, rows.length], noFinal: true, max: 1e9 });
      old = TM.evalTime(tModel, rows.slice(i0));
      ok = cand.better && cand.stat.ev.mae <= old.mae + 0.05;
    }
    const m = ok ? await TM.trainTimeAsync(rows) : null;
    THIST.unshift({ at: Date.now(), n: rows.length, fresh, ok: !!ok, ev: (cand || m).stat.ev, old, better: (cand || m).better }); THIST = THIST.slice(0, 20);
    if (ok && m) { m.at = Date.now(); tModel = m; writeCache(TFILE, { model: TM.serializeTime(m), hist: THIST }); }
    log('час: ' + (ok ? 'нова версія' : 'нова версія гірша — лишається попередня') + ' · ' + JSON.stringify({ n: rows.length, fresh, ev: (cand || m).stat.ev, old }));
  } catch (e) { log('час: навчання', e.message); } finally { tBusy = false; }
}
// хвилини до відстані d (км) за прогнозом цілі: лінійно між 1 / 2,5 / 5 км; q — «рання» оцінка (насправді не раніше ~у 70%)
function tvEta(tv, d, early) { const y = early ? tv.q : tv.m, x = tv.d; if (d <= x[0]) return y[0] * d / x[0];
  for (let i = 1; i < x.length; i++) if (d <= x[i]) return y[i - 1] + (y[i] - y[i - 1]) * (d - x[i - 1]) / (x[i] - x[i - 1]);
  const n = x.length - 1; return y[n] + (y[n] - y[n - 1]) / (x[n] - x[n - 1]) * (d - x[n]); }
CACHE_GET[TFILE] = () => ({ model: TM.serializeTime(tModel), hist: THIST, legs: TLEG });
CACHE_MERGE[TFILE] = o => { if (o && o.model && !tModel) tModel = TM.deserializeTime(o.model); if (o && o.hist && !THIST.length) THIST = o.hist; if (o && o.legs) for (const [k, v] of Object.entries(o.legs)) if (!TLEG[k]) TLEG[k] = v; };
(async () => { const o = await readCache(TFILE, 120000); CACHE_MERGE[TFILE](o); setTimeout(() => { try { timeCollect(); } catch { } timeTrain(); }, 60000); })().catch(e => log('час: кеш', e.message));
setInterval(() => { try { timeCollect(); } catch (e) { log('час: перельоти', e.message); } }, 60000);
setInterval(() => { timeTrain(); if (tDirty) { tDirty = false; writeCache(TFILE, { model: TM.serializeTime(tModel), hist: THIST, legs: TLEG }); } }, 6 * 3600e3);
const tCache = new Map();
const timeFor = e => { if (!timeOn() || !tModel) return null; const last = e.pts[e.pts.length - 1], sig = e.pts.length + '|' + last.t + '|' + last.lat + '|' + (tModel.at || 0), c = tCache.get(e.id);
  if (c && c.sig === sig) return c.v; let v = null; try { v = TM.timeOf(tModel, e); } catch { } if (tCache.size > 500) tCache.clear(); tCache.set(e.id, { sig, v }); return v; };
// ---------- Транзит за межі району: значок летить до межі великого міста й там зникає ----------
// Межі — спрощені лінії міських громад з OpenStreetMap (far-cities.json: © учасники OpenStreetMap, ODbL 1.0), до ~0,4 км точності.
// Міста — ті, що канали називають у транзиті найчастіше: Запоріжжя, Кривий Ріг, Дніпро. Іншого міста чи двозначної назви
// (наприклад, «Херсонщина») не вгадуємо: напрямок лишається текстом, як і раніше.
const FAR = (() => { try { const o = JSON.parse(fs.readFileSync(path.join(__dirname, 'far-cities.json'), 'utf8')).cities; for (const c of Object.values(o)) c.re = new RegExp(c.re, 'i'); return o; } catch (e) { log('міста для транзиту:', e.message); return {}; } })();
// Транзит в область без міста («в напрямку Херсонщини»): значок летить від останньої точки в бік найближчої точки межі цієї області
// і зникає на межі нашого району або області — без вигаданої точки прильоту. Межі областей — з шару офіційних тривог (public/alarm-geo.json).
const FARO = (() => { const out = {}; try {
  const t = JSON.parse(fs.readFileSync(path.join(__dirname, 'public', 'alarm-geo.json'), 'utf8')), top = id => { let k = String(id), n = 0; while (t.p[k] && t.p[k] !== '9999' && n++ < 6) k = t.p[k]; return k; };
  const arcs = t.arcs.map(a => { let x = 0, y = 0; const o = []; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push({ lon: x * t.s[0] + t.t[0], lat: y * t.s[1] + t.t[1] }); } return o; });
  const OBL = { '23': { name: 'Херсонщину', re: /херсонщин|херсонськ\S* област/i }, '17': { name: 'Миколаївщину', re: /миколаївщин|миколаївськ\S* област/i },
    '15': { name: 'Кіровоградщину', re: /кіровоградщин|кропивниччин|кіровоградськ\S* област/i }, '12': { name: 'Запорізьку область', re: /запорізьк\S* област|запоріжжя област/i } };
  for (const [id, o] of Object.entries(OBL)) out[id] = { ...o, pts: [] };
  const seen = new Set(); for (const id in t.g) { const ob = top(id); if (!out[ob]) continue; for (const pl of t.g[id]) for (const ring of pl) for (const i of ring) { const k = (i < 0 ? ~i : i) + '|' + ob; if (seen.has(k)) continue; seen.add(k); const a = arcs[i < 0 ? ~i : i]; for (let j = 0; j < a.length; j += 2) out[ob].pts.push(a[j]); } }
  for (const k of Object.keys(out)) if (!out[k].pts.length) delete out[k];
} catch (e) { log('області для транзиту:', e.message); } return out; })();
const farObl = txt => { const t = String(txt || ''); for (const [k, o] of Object.entries(FARO)) if (o.re.test(t)) return k; return null; };
// куди летіти: найближча точка межі області; кінець — там або на межі району (прямокутник карти), що ближче
function oblEdge(a, o) { let best = null, bd = Infinity; for (const q of o.pts) { const d = km(a, q); if (d < bd) { bd = d; best = q; } } if (!best) return null;
  return clipBox(a, best); }
// Херсонщина (27.12, власник): «до межі найближчої в бік неокупованої території Херсонської області долітає і зникає, тільки не в бік Дніпропетровщини».
// Неокупована частина — громади області, чия середина поза окупованою територією з налаштувань (front.occ). Ціль поза нею — летить до найближчої
// її точки; ціль уже в ній (Осокорівка, Нововоронцовська громада) — далі вглиб неї, до межі нашого району. Кінець ніколи не в Дніпропетровській області,
// якщо ціль не звідти: найближча межа області з Осокорівки лежить саме там, і значок летів назад (26.12).
let KHU = null;
function kherU() { if (KHU !== null) return KHU; KHU = false; try {
  const occ = loc.front && Array.isArray(loc.front.occ) && loc.front.occ.length > 3 ? loc.front.occ : null; if (!occ) return KHU;
  const t = JSON.parse(fs.readFileSync(path.join(__dirname, 'public', 'alarm-geo.json'), 'utf8')), top = id => { let k = String(id), n = 0; while (t.p[k] && t.p[k] !== '9999' && n++ < 6) k = t.p[k]; return k; };
  const arcs = t.arcs.map(a => { let x = 0, y = 0; const o = []; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([y * t.s[1] + t.t[1], x * t.s[0] + t.t[0]]); } return o; });
  const ring = r => { let o = []; for (const i of r) { let a = arcs[i < 0 ? ~i : i]; if (i < 0) a = a.slice().reverse(); o = o.concat(o.length ? a.slice(1) : a); } return o; };
  const parents = new Set(Object.values(t.p)), leaves = top0 => Object.keys(t.g).filter(id => top(id) === top0 && !parents.has(id)), rings = id => t.g[id].flatMap(pl => pl.map(ring));
  const U = [], all = []; for (const id of leaves('23')) { const rs = rings(id), r0 = rs[0]; all.push(...rs); if (!r0 || !r0.length) continue;
    const c = { lat: r0.reduce((s, q) => s + q[0], 0) / r0.length, lon: r0.reduce((s, q) => s + q[1], 0) / r0.length }; if (!pip(c, [occ])) U.push(...rs); }
  if (!U.length) return KHU;
  const home = { lat: 47.567, lon: 34.396 }, dnTop = [...new Set(Object.keys(t.g).map(top))].find(k => k !== '23' && leaves(k).some(id => pip(home, rings(id))));
  const dn = dnTop ? leaves(dnTop).flatMap(rings) : [];
  const pts = U.flat().map(q => ({ lat: q[0], lon: q[1] })), c = { lat: pts.reduce((s, q) => s + q.lat, 0) / pts.length, lon: pts.reduce((s, q) => s + q.lon, 0) / pts.length };
  KHU = { U, all, dn, pts, c };
} catch (e) { log('неокупована Херсонщина:', e.message); KHU = false; } return KHU; }
function kherEdge(a) { const k = kherU(); if (!k) return null;
  const fromDn = k.dn.length && pip(a, k.dn), deep = () => clipBox(a, k.c);
  if (pip(a, k.U)) return deep();   // уже в неокупованій частині — далі вглиб, до межі району
  let best = null, bd = Infinity; for (const q of k.pts) { const d = km(a, q); if (d < bd) { bd = d; best = q; } } if (!best) return deep();
  const e = clipBox(a, best); return !fromDn && k.dn.length && pip(e, k.dn) ? deep() : e; }
// від a в бік best; кінець — там або на межі нашого району (прямокутник карти), що ближче
function clipBox(a, best) {
  const B = { S: S - 0.09, N: N + 0.09, W: W - 0.13, E: E + 0.13 }; let tt = 1; const dy = best.lat - a.lat, dx = best.lon - a.lon;
  for (const [v, d0, lo, hi] of [[B.S, dy, 'lat'], [B.N, dy, 'lat'], [B.W, dx, 'lon'], [B.E, dx, 'lon']]) { if (!d0) continue; const u = (v - a[lo]) / d0; if (u > 0.02 && u < tt) tt = u; }
  return { lat: a.lat + dy * tt, lon: a.lon + dx * tt }; }
const farCity = txt => { const t = String(txt || '').trim(); for (const [k, c] of Object.entries(FAR)) if (c.re.test(t)) return k; return null; };
// місто названо саме як ціль («м. Кривий Ріг»), а не всередині іншої назви («траса на Запоріжжя»)
const farHead = txt => { const t = String(txt || '').trim().replace(/^(?:м\.?\s+|м\.|міст[оа]\s+)/i, ''), k = farCity(t); return !!k && FAR[k].re.exec(t).index === 0; };
// перший перетин відрізка a→b з межею міста (найближчий до a); null — якщо a вже в межах міста
function edgeOf(a, c) {
  let best = null, bt = 2;
  const ax = a.lon, ay = a.lat, bx = c.lon, by = c.lat;
  for (let i = 1; i < c.poly.length; i++) {
    const [y1, x1] = c.poly[i - 1], [y2, x2] = c.poly[i], d = (bx - ax) * (y2 - y1) - (by - ay) * (x2 - x1); if (Math.abs(d) < 1e-12) continue;
    const t = ((x1 - ax) * (y2 - y1) - (y1 - ay) * (x2 - x1)) / d, u = ((x1 - ax) * (by - ay) - (y1 - ay) * (bx - ax)) / d;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && t < bt) { bt = t; best = { lat: ay + (by - ay) * t, lon: ax + (bx - ax) * t }; }
  }
  return best;
}
const VTRANS = { 0: 165, 1: 55, 2: 80 };   // км/год, коли швидкість типу ще не навчена
// Курс транзиту: від останньої точки з каналу до межі міста зі звичайною для типу швидкістю. null — якщо після транзиту
// канал уже назвав нове місце (воно сильніше), або значок мав би вже долетіти.
function transitCourse(e, now = Date.now()) {
  const tw = e.toward, last = e.pts && e.pts[e.pts.length - 1]; if (!tw || !tw.transit || !last || !((tw.far && FAR[tw.far]) || (tw.obl && FARO[tw.obl]))) return null;
  if (tw.t && last.t > tw.t + 60000) return null;
  const c = tw.far && FAR[tw.far] ? FAR[tw.far] : FARO[tw.obl], edge = tw.far && FAR[tw.far] ? edgeOf(last, c) : (tw.obl === '23' && kherEdge(last)) || oblEdge(last, c); if (!edge || km(last, edge) < 0.5) return null;
  // шахед не швидше 180 км/год, як і на сторінці після останньої точки (середня швидкість «між дописами» завищена: 244)
  const g = CRS.GROUP(e.type), d = km(last, edge), v = Math.min((cModel && cModel.v && cModel.v[g]) || VTRANS[g], g === 0 ? 180 : Infinity), t0 = Math.max(tw.t || last.t, last.t), arrive = t0 + d / v * 3600e3;
  // після відбою — лише до прильоту на межу; поки загроза активна — до її звичайного кінця (на межі значок уже схований)
  const until = e.status === 'ended' ? arrive + 60000 : Math.max(arrive + 60000, e.exp || 0);
  if (now > until) return null;
  return { src: 'transit', transit: true, toward: c.name, path: [[+last.lat.toFixed(5), +last.lon.toFixed(5)], [+edge.lat.toFixed(5), +edge.lon.toFixed(5)]], conf: null, brg: Math.round(CRS.brg(last, edge)), v, at: t0, until, km: +d.toFixed(1) };
}
// «На Дніпропетровщину» пишуть про ціль, що летить із Херсонщини сюди, до нас: на межі області вона не зникає, як у транзиті, а летить далі в її бік.
// Для цілі, яка вже в області, ці слова нічого не кажуть
let DNP = null;
function homeWay(tw, last) {
  if (!tw || tw.lat != null || !/дніпропетровщин/i.test(tw.label || '')) return tw;
  if (!DNP) { DNP = { pts: [], R: [] }; try { const t = JSON.parse(fs.readFileSync(path.join(__dirname, 'public', 'alarm-geo.json'), 'utf8')), top = id => { let k = String(id), n = 0; while (t.p[k] && t.p[k] !== '9999' && n++ < 6) k = t.p[k]; return k; }, par = new Set(Object.values(t.p));
    const arcs = t.arcs.map(a => { let x = 0, y = 0; const o = []; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([y * t.s[1] + t.t[1], x * t.s[0] + t.t[0]]); } return o; });
    for (const id in t.g) if (top(id) === '9' && !par.has(id)) for (const pl of t.g[id]) { const R = pl.map(r => r.reduce((o, i) => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; return o.concat(o.length ? a.slice(1) : a); }, [])); DNP.R.push(R); for (const q of R[0]) DNP.pts.push({ lat: q[0], lon: q[1] }); } } catch (x) { log('межа області:', x.message); } }
  if (!DNP.pts.length || DNP.R.some(r => pip(last, r))) return tw; let b = null, d = Infinity; for (const q of DNP.pts) { const x = km(last, q); if (x < d) { d = x; b = q; } }
  return { ...tw, ...CRS.dest(last, CRS.brg(last, b), 10) };
}
function courseFor(e) {
  const mine = e.adm && !e.admL;   // ціль виправив чи додав власник: курс рахуємо, але в перевірку точності й навчання вона не йде
  if (!mine) try { courseCheck(e); } catch { }   // спершу — чи справдився попередній прогноз (і для транзиту, і для давно мовчазної цілі)
  { const tc = transitCourse(e); if (tc) return tc; }   // транзит за межі району — не прогноз мережі й не йде в журнал прогнозів
  const last = e.pts[e.pts.length - 1]; if (!last || Date.now() - last.t > 30 * 60000) return null;
  const sig = e.type + '|' + e.pts.length + '|' + last.t + '|' + last.lat + '|' + last.lon + '|' + cVer + '|' + cRecVer + '|' + (e.toward ? e.toward.label + e.toward.t : '') + (e.adm ? '|' + PR.n : '') + (SETS.course ? '' : '|off'), c = cCache.get(e.id);
  if (c && c.sig === sig) return c.v;
  const own = new Set(e.pts.map(p => +p.lat.toFixed(5) + '|' + +p.lon.toFixed(5) + '|' + p.t));
  let v = null; if (SETS.course) try { v = CRS.courseOf(cModel, e.type, e.pts, { recent: cRecent, ev: own }); } catch (x) { log('курс', x.message); }
  // назва найімовірнішого місця для підпису «Орієнтовно · далі: …» — так, як її пише таблиця (мережа знає лише нормалізовану)
  if (v && v.toPl && v.path) { const end = v.path[v.path.length - 1], nx = v.next && v.next[0], at = nx ? { lat: nx.lat, lon: nx.lon } : { lat: end[0], lon: end[1] };
    let best = null, bd = 0.25; for (const r of MIS.list || []) { const d = km(at, r); if (d < bd) { bd = d; best = r; } } v = { ...v, toPl: best ? best.label : null }; }
  const vm = v;   // прогноз самої мережі — лише він іде в журнал перевірки «наживо»
  // канал сам написав напрямок («курсом на …», «в бік …») після останньої точки — це сильніше за будь-який прогноз
  const tw = homeWay(e.toward, last);
  // транзит до міста чи села в районі (є координати) — теж курс туди
  if (tw && tw.lat != null && (!tw.transit || !tw.far) && (!tw.t || tw.t >= last.t - 60000)) { const d = km(last, tw), g = CRS.GROUP(e.type), lim = g === 0 ? 10 : g === 1 ? 2.5 : 4;
    if (d >= 0.3) { const pt = d <= lim ? { lat: tw.lat, lon: tw.lon } : CRS.dest(last, CRS.brg(last, tw), lim);
      v = { src: 'toward', path: [[+last.lat.toFixed(5), +last.lon.toFixed(5)], [+pt.lat.toFixed(5), +pt.lon.toFixed(5)]], conf: null, brg: Math.round(CRS.brg(last, tw)), toward: tw.label, next: v && v.next, at: last.t, ...(v && v.v ? { v: v.v } : {}) }; } }
  if (!mine) try { courseLog(e, vm && (vm.src === 'nn' || vm.src === 'place' || vm.src === 'wave') ? vm : null); } catch { }
  if (cCache.size > 500) cCache.clear(); cCache.set(e.id, { sig, v }); return v;
}
// Перельоти з історії (course-seed.json.gz) уже лежать поруч із сервером, тож у кеш ідуть лише новіші. Раніше щоразу надсилались усі — майже 2 МБ.
const CKEYS = new Set();   // ключі перельотів з історії
const courseDump = () => { const s = {}; for (const [k, v] of Object.entries(CSMP)) if (!CKEYS.has(k)) s[k] = v; return { v: 1, sv: CSEED.sv, s, bad: CBAD, log: CLOG, pend: [...CPEND.values()] }; };
const courseSave = () => { cDirty = false; return writeCache(CFILE, courseDump()); };
CACHE_GET[CFILE] = courseDump;
const courseLoad = o => { if (!o) return 0; if (o.bad) Object.assign(CBAD, o.bad); if (Array.isArray(o.log) && !CLOG.length) CLOG = o.log;
  // очікувані прогнози переживають перезапуск (раніше сервер, що перезапускався з кожним оновленням, стирав їх, і перевірка «наживо» майже не працювала)
  if (Array.isArray(o.pend)) for (const x of o.pend) if (x && x.id && !CPEND.has(x.id) && Date.now() - (x.at || 0) < 3600e3) CPEND.set(x.id, x);
  // стара хибна точка «траса на Дніпро» (у Марганці; з 22.12 — траса Р73): перельоти через неї з кешу не вчать
  if (o.s) for (const [k, v] of Object.entries(o.s)) if (v && [...(v.h || []), v.y].some(p => p && Math.abs(p[0] - 47.6388) < 0.002 && Math.abs(p[1] - 34.6213) < 0.002)) { delete o.s[k]; delete CSMP[k]; }
  if (o.s && (o.sv || '') !== CSEED.sv) for (const [k, v] of Object.entries(o.s)) if (!v || v.t < CSEED.to) delete o.s[k];   // кеш за попередньою історією: за цей час є перерахована
  return o.s ? courseAdd(o.s) : 0; };
CACHE_MERGE[CFILE] = o => { if (courseLoad(o)) courseTrain(); };
// перельоти з історії каналу з січня 2026 (tools/tg-history.js → tools/replay-history.js → tools/make-seed.js), щоб мережа знала маршрути з першого запуску
try { const sf = path.join(DIR, 'course-seed.json.gz'); if (fs.existsSync(sf)) { const o = JSON.parse(zlib.gunzipSync(fs.readFileSync(sf)).toString('utf8')); CSEED = { sv: o.sv || '', to: o.to || 0 }; const n = courseAdd(o.s); for (const k of Object.keys(o.s)) CKEYS.add(k); cDirty = false; log('курс: з історії каналу', n, 'перельотів'); } } catch (e) { log('курс: історія', e.message); }
(async () => { const o = await readCache(CFILE, 120000); courseLoad(o); setTimeout(() => { try { courseCollect(); } catch { } courseTrain(); }, 20000); })().catch(e => log('курс: кеш', e.message));
setInterval(() => { try { courseCollect(); } catch (e) { log('курс: приклади', e.message); } }, 60000);
setInterval(() => { if (cDirty) courseSave(); }, 3 * 3600e3);   // раз на 3 год (і при зупинці): після збою нові перельоти за 72 год сервер сам збирає з журналу цілей
setInterval(() => courseTrain(), 3600e3);   // перевірка щогодини; вчиться лише після 200 нових перельотів
const courseStat = () => { const m = cModel, st = m && m.stat;
  if (!st) return 'ще не навчалась · ' + Object.keys(CSMP).length + ' перельотів';
  const NM = ['шахеди', 'FPV', 'інші БпЛА'], f = e => e && e.n ? e.err + '°' : '—';
  // на тих самих перельотах: мережа проти «далі тим самим курсом» (nnK/kin) і мережа проти лічильника (nnT/trans); звичайні — без «від ЛБЗ навпроти X → X»
  const src = st.evGS ? st.evGS.map(G => G && G[0]) : st.evG || [];
  const g = src.map((e, k) => e && e.nn && e.nn.n ? NM[k] + ' — ' + (m.trustG && m.trustG[k] ? 'працює' : 'не показується') + ' (звичайні перельоти, ' + e.nn.n + '): мережа ' + f(e.nnK) + ' проти «далі тим самим курсом» ' + f(e.kin) + ', мережа ' + f(e.nnT) + ' проти лічильника ' + f(e.trans) : '').filter(Boolean);
  return st.n + ' перельотів' + (g.length ? ' · похибка напрямку на найновіших перельотах: ' + g.join('; ') : '') + (st.why ? ' · ' + st.why : ''); };

// ---------- Адмін-панель нейромережі (/nejronka) ----------
// Перегляд відкритий (як /debug): що мережа вивчила, точність, версії, живі прогнози. Змінювати (вилучити переліт з навчання,
// перенавчити) можна лише з ключем ADMIN_KEY, який задається в Render → Environment. Без ключа — лише перегляд.
const adminOK = k => { const a = String(process.env.ADMIN_KEY || ''); if (a.length < 8 || typeof k !== 'string') return false;
  const x = Buffer.from(k), y = Buffer.from(a); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const CTN = { drone: 'Шахед', fpv: 'FPV' };
function courseLive(days = 7) {   // точність наживо: прогнози, для яких канал уже назвав наступне місце
  const lim = Date.now() - days * 864e5, out = {};
  for (const x of CLOG) { if (x.t < lim || x.err == null || !x.src) continue;   // записи до 22.12 (без джерела) — за старими правилами, туди потрапляв і напрямок від каналу
    const k = x.ty + '|' + (x.easy ? 'легкі' : x.approx ? 'орієнтовно' : x.conf != null ? 'з відсотком' : 'звичайні');
    const o = out[k] || (out[k] = { n: 0, hit: 0, place: 0, err: 0, bad: 0 });
    o.n++; o.err += x.err; if (x.hit) o.hit++; if (x.place) o.place++; if (CBAD[x.key]) o.bad++; }
  for (const o of Object.values(out)) { o.err = Math.round(o.err / o.n); o.hit = Math.round(o.hit / o.n * 100); o.place = Math.round(o.place / o.n * 100); }
  return out;
}
function courseAsk(ty, q) {   // «звідки — куди»: що мережа очікує від названого місця
  const m = cModel; if (!m || !m.X || !m.R) return { err: 'мережа ще не навчена' };
  const g = CRS.GROUP(ty), nq = CRS.normLabel(q); if (!nq) return { err: 'введіть назву місця' };
  const cands = (m.X.Pl[g] || []).filter(x => x.lb.includes(nq)).sort((a, b) => b.n - a.n || a.lb.length - b.lb.length);
  const from = cands[0]; if (!from) return { err: 'мережа ще не бачила «' + q + '» для цього типу' };
  const top = CRS.placesOf({ ...m, trustP: null }, ty, [{ lat: from.lat, lon: from.lon, t: Date.now(), label: from.lb, acc: 'точка' }], { recent: cRecent }) || [];
  const r = m.net ? CRS.predictOne(m, ty, [{ lat: from.lat, lon: from.lon, t: Date.now() }], from.lb) : null;
  const tr = m.X.T1[g + '|' + from.lb] || {}, tot = Object.values(tr).reduce((a, v) => a + v.n, 0);
  return { from: from.lb, seen: from.n, brg: r ? Math.round(r.brg) : (top[0] ? Math.round(CRS.brg(from, top[0])) : 0), conf: top[0] ? Math.round(top[0].p * 100) : r ? Math.round(r.conf * 100) : 0, top: top.map((x, i) => ({ lb: x.lb, p: Math.round((i ? x.raw : x.p) * 100), km: +x.d.toFixed(1) })),
    counter: Object.entries(tr).sort((a, b) => b[1].n - a[1].n).slice(0, 5).map(([lb, v]) => ({ lb, n: v.n, p: Math.round(v.n / tot * 100) })) };
}
async function handleNejronka(req, res, u, adm = false) {   // adm — відкрито з адмін-панелі, вхід уже перевірено
  const send = (h, c = 200) => { res.writeHead(c, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); res.end(h); };
  if (req.method === 'POST') {
    const b = await readBody(req);
    if (!adm && !adminOK(b.key)) return send(nejPage(u, process.env.ADMIN_KEY ? '❌ Невірний ключ.' : '❌ Ключ адміна не задано: додайте ADMIN_KEY (щонайменше 8 символів) у Render → Environment.'), 403);
    let msg = '';
    if (b.act === 'bad' && b.k) { const k = String(b.k); CBAD[k] = { at: Date.now(), s: CSMP[k] || null, note: String(b.note || '').slice(0, 200) }; delete CSMP[k]; courseSave(); msg = '✅ Переліт вилучено з навчання. Мережа врахує це під час наступного навчання (після 200 нових перельотів або кнопкою «Перенавчити»).'; }
    else if (b.act === 'unbad' && b.k && CBAD[b.k]) { const x = CBAD[b.k]; delete CBAD[b.k]; if (x.s) CSMP[b.k] = x.s; courseSave(); msg = '✅ Переліт повернуто в навчання.'; }
    else if (b.act === 'retrain') { courseTrain(true); msg = '✅ Перенавчання запущено (якщо з часу чинної версії прибуло щонайменше 50 нових перельотів) — оновіть сторінку за кілька хвилин.'; }
    return send(nejPage(u, msg, adm));
  }
  send(nejPage(u, '', adm));
}
function nejPage(u, msg, adm) {
  const m = cModel, st = m && m.stat, live = courseLive(), ty = u.searchParams.get('ty') === 'drone' ? 'drone' : 'fpv', q = u.searchParams.get('q') || '';
  const hm2 = t => new Date(t).toLocaleString('uk-UA', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const pct = x => x == null ? '—' : x + '%', deg = x => x == null ? '—' : x + '°';
  const NM = ['Шахеди', 'FPV', 'Інші БпЛА'];
  const sgLo = sg => sg.lo != null ? sg.lo : Math.round(CRS.wilsonLow(Math.round(sg.hit * sg.n / 100), sg.n) * 100);   // нижня межа 95% (Вілсон): відсоток на карті лише від 80
  const cmp = (a, b) => a && a.n ? `${deg(a.err)} / ${pct(a.hit)} проти ${deg(b.err)} / ${pct(b.hit)} <small class="mu">(${a.n})</small>` : '—';
  const evRows = (st && (st.evGS || []).length ? st.evGS : []).flatMap((G, g) => (G || []).map((e, k) => { if (!e || !e.nn || !e.nn.n) return '';
    const sg = st.shownG && st.shownG[g] && st.shownG[g].byStratum ? st.shownG[g].byStratum[k] : null;
    return `<tr><td>${NM[g]}</td><td>${k ? 'легкі («від ЛБЗ навпроти X → X»)' : '<b>звичайні</b>'}</td><td>${e.nn.n}</td><td>${deg(e.nn.err)} / ${pct(e.nn.hit)}</td><td>${cmp(e.nnK, e.kin)}</td><td>${cmp(e.nnT, e.trans)}</td><td>${sg && sg.of ? (m.trustG && m.trustG[g] ? `${sg.n} з ${sg.of}, справдилось ${pct(sg.hit)}${sg.n ? `, нижня межа ${pct(sgLo(sg))} — ${sgLo(sg) >= 80 ? 'на карті з відсотком' : '<b>на карті «Орієнтовно»</b>'}` : ''}; решта «Орієнтовно» ${pct(sg.approxHit)}` : '<span class="mu">лише «Орієнтовно»</span>') : '—'}</td></tr>`; })).join('');
  const liveRows = Object.entries(live).map(([k, o]) => `<tr><td>${CTN[k.split('|')[0]] || k.split('|')[0]} · ${esc(k.split('|')[1] || '')}</td><td>${o.n}</td><td>${deg(o.err)}</td><td>${pct(o.hit)}</td><td>${pct(o.place)}</td><td>${o.bad}</td></tr>`).join('') || '<tr><td colspan="6" class="mu">ще немає перевірених прогнозів</td></tr>';
  const histRows = CHIST.map(h => `<tr><td>${hm2(h.at)}</td><td>${h.n}${h.fresh != null ? ' <small class="mu">(нових ' + h.fresh + ')</small>' : ''}</td><td>${h.ok ? '<b class="ok">прийнято</b>' : '<span class="bad">відхилено</span>'}</td><td>${deg(h.hard ? h.hard.err : h.err)}</td><td>${deg(h.oldHard ? h.oldHard.err : h.oldErr)}</td><td class="mu">${esc(h.why || '')}</td></tr>`).join('') || '<tr><td colspan="6" class="mu">ще не навчалась</td></tr>';
  const form = (act, k, label, cls = '') => `<form method="post" class="inl"><input type="hidden" name="act" value="${act}"><input type="hidden" name="k" value="${esc(k)}"><input type="hidden" name="key" class="kf"><button class="${cls}">${label}</button></form>`;
  const logRows = CLOG.slice(0, 80).map(x => `<tr class="${x.hit ? '' : 'miss'}"><td>${hm2(x.t)}</td><td>${CTN[x.ty] || x.ty}</td><td>${esc(x.label)}</td><td>${dirName(x.brg)} · ${!x.src ? (x.conf == null ? 'за каналом' : Math.round(x.conf * 100) + '%') + ' <small class="mu">(запис до 22.12, старі правила)</small>' : x.approx ? 'Орієнтовно' + (x.src === 'wave' ? ' (хвиля)' : '') : x.src === 'place' ? 'до місця · ' + Math.round(x.conf * 100) + '%' : Math.round(x.conf * 100) + '%'}<br><small class="mu">${(x.top || []).map(t => esc(t.lb) + ' ' + t.p + '%').join(' · ')}</small></td><td>${esc(x.next || '')}</td><td>${deg(x.err)} ${x.hit ? '✓' : '✗'}${x.place ? ' · місце ✓' : ''}</td><td>${CBAD[x.key] ? '<span class="bad">вилучено</span> ' + form('unbad', x.key, 'Повернути') : form('bad', x.key, 'Хибний переліт', 'warn')}</td></tr>`).join('') || '<tr><td colspan="7" class="mu">ще немає — прогнози з’являться, коли канали писатимуть про шахеди й FPV</td></tr>';
  const badRows = Object.entries(CBAD).slice(-50).reverse().map(([k, x]) => `<tr><td>${hm2(x.at)}</td><td>${esc(k.replace(/\|\d+/g, ''))}</td><td>${form('unbad', k, 'Повернути')}</td></tr>`).join('');
  let ask = ''; if (q) { const a = courseAsk(ty, q);
    ask = a.err ? `<p class="bad">${esc(a.err)}</p>` : `<p>Від <b>${esc(a.from)}</b> (мережа бачила ${a.seen} перельотів сюди) ${CTN[ty]} найімовірніше летить на <b>${dirName(a.brg)}</b>, впевненість ${a.conf}%.</p>
      <table><tr><th>Мережа: наступне місце</th><th>%</th><th>км</th></tr>${a.top.map(x => `<tr><td>${esc(x.lb)}</td><td>${x.p}%</td><td>${x.km}</td></tr>`).join('')}</table>
      <table><tr><th>Лічильник: куди летіли звідси</th><th>разів</th><th>%</th></tr>${a.counter.map(x => `<tr><td>${esc(x.lb)}</td><td>${x.n}</td><td>${x.p}%</td></tr>`).join('') || '<tr><td colspan="3" class="mu">звідси ще нічого не рахували</td></tr>'}</table>`; }
  return `<!doctype html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Нейромережа курсу</title>
<style>body{font:14px/1.45 system-ui,sans-serif;background:#0b0e15;color:#e8ebf2;margin:0;padding:14px;max-width:1100px}h1{font-size:20px}h2{font-size:16px;margin-top:22px}table{border-collapse:collapse;width:100%;margin:6px 0}td,th{border-bottom:1px solid #222838;padding:5px 6px;text-align:left;vertical-align:top}th{color:#9aa3b8;font-weight:600}.ok{color:#3ddc84}.bad{color:#ff6b7d}.mu{color:#8891a5}.miss td{background:rgba(255,80,100,.05)}.inl{display:inline}button,input,select{font:inherit;border-radius:8px;border:1px solid #2c3346;background:#161b27;color:#fff;padding:5px 9px}button.warn{border-color:#a3424f}.card{background:#121725;border:1px solid #222838;border-radius:12px;padding:10px 12px;margin:8px 0}.wrap{overflow-x:auto}</style></head><body>
<h1>Нейромережа попереднього курсу</h1>${msg ? `<div class="card">${msg}</div>` : ''}
${adm ? '<div class="card"><a href="../' + u.pathname.split('/')[1] + '" style="color:#9db2ff">← До адмін-панелі</a> · дії нижче працюють без ключа</div>' : `<div class="card">Ключ адміна (для дій): <input type="password" id="key" autocomplete="off" placeholder="ADMIN_KEY"> ${process.env.ADMIN_KEY ? '' : '<span class="bad">ключ ще не задано в Render → Environment (ADMIN_KEY) — зараз лише перегляд</span>'}</div>`}
<h2>Стан</h2><div class="card">${m ? `Версія від ${hm2(m.at || (st && st.at) || Date.now())} · навчальних перельотів ${st ? st.n : 0} · зараз у пам’яті ${Object.keys(CSMP).length}, вилучено ${Object.keys(CBAD).length}${st && st.why ? '<br><span class="mu">' + esc(st.why) + '</span>' : ''}${st && st.shown ? `<br>На найновіших перельотах курс показано в ${st.shown.n} з ${st.shown.of} випадків, обіцяно ${pct(st.shown.promised)}, справдилось ${pct(st.shown.hit)}` : ''}` : 'ще не навчалась · перельотів ' + Object.keys(CSMP).length} ${form('retrain', '', 'Перенавчити зараз')}</div>
<h2>Перевірка на найновіших перельотах (мережа їх не бачила)</h2><p class="mu">Похибка напрямку / частка влучань (±34°). Місце: чи справжнє наступне місце перше / серед трьох найімовірніших.</p>
<p class="mu">Порівняння — на тих самих перельотах: «мережа проти …» рахується лише там, де є з чим порівняти. «Легкі» — точку старту над водою карта підписує «навпроти X» лише тоді, коли канал уже назвав X, тож на живій карті такого прогнозу не буває і перевірити його наживо не можна; чесна цифра — «звичайні». Підпис «Попередній курс · N%» — лише там, де навіть нижня межа точності на найновіших перельотах (95% довірчий інтервал Вілсона) не нижча 80%: так 48 з 60 (80%) відсотка ще не дають.</p>${(() => { const r = CRS.pctRule(m); if (!r) return ''; const one = (g, k) => r.move[g][k] == null ? null : `${NM[g]} ${k ? 'легкі' : 'звичайні'}: межа ${r.move[g][k]}% — ${r.toPlace[g][k] ? 'летить до місця' : 'не летить до місця'}`; const L = [0, 1].flatMap(g => [0, 1].map(k => one(g, k))).filter(Boolean); return L.length ? `<p class="mu">Рух значка прямо до наступного місця — за тим самим правилом (нижня межа від 80%). ${L.join('; ')}.</p>` : ''; })()}
<div class="wrap"><table><tr><th>Тип</th><th>Перельоти</th><th>Скільки</th><th>Мережа (усі)</th><th>Мережа проти «далі тим самим курсом»</th><th>Мережа проти лічильника</th><th>Показано з відсотком</th></tr>${evRows || '<tr><td colspan="7" class="mu">ще немає</td></tr>'}</table></div>
<h2>Мережа часу (FPV): коли долетить</h2><div class="card">${(() => { const t = tModel, e = t && t.stat && t.stat.ev; if (!timeOn()) return 'вимкнена (TIME_NET=off)';
  if (!e) return 'ще не навчалась' + (TSEED.length ? ' · з історії каналу ' + TSEED.length + ' перельотів' : '');
  return `Найновіші ${e.n} перельотів FPV, яких мережа не бачила: помиляється в середньому на <b>${e.mae} хв</b> (у межах ±1 хв — ${e.w1}%), теперішній розрахунок (50–60 км/год) — на ${e.maeNow} хв (${e.w1Now}%).
  «До вас ~N хв» бере ранню оцінку: насправді не раніше у ${e.early}% (у теперішнього — ${e.earlyNow}%), і не пізніше, ніж теперішній розрахунок. ${t.better ? '<b class="ok">Увімкнена</b>' : '<span class="mu">Не довела, що краща, — карта рахує як раніше</span>'} · версія від ${hm2(t.at || Date.now())}${THIST[0] ? ' · остання спроба: ' + (THIST[0].ok ? 'прийнято' : 'відхилено') : ''}`; })()}</div>
<h2>Наживо за 7 днів</h2><table><tr><th>Тип</th><th>Перевірено прогнозів</th><th>Похибка</th><th>Напрямок вгадано</th><th>Місце серед 3</th><th>Позначено хибних</th></tr>${liveRows}</table>
<h2>Запитати мережу: куди летять звідси</h2><form method="get"><select name="ty"><option value="fpv"${ty === 'fpv' ? ' selected' : ''}>FPV</option><option value="drone"${ty === 'drone' ? ' selected' : ''}>Шахед</option></select> <input name="q" value="${esc(q)}" placeholder="наприклад, Іллінка"> <button>Запитати</button></form>${ask}
<h2>Останні прогнози</h2><p class="mu">«Хибний переліт» — канал або розпізнавання помилились (переліт не таким був). Такий переліт вилучається з навчання.</p>
<div class="wrap"><table><tr><th>Коли</th><th>Тип</th><th>Звідки</th><th>Прогноз мережі</th><th>Насправді далі</th><th>Похибка</th><th></th></tr>${logRows}</table></div>
<h2>Версії мережі (самонавчання)</h2><p class="mu">Нова версія вчиться після 200 нових перельотів (перевірка щогодини). Кандидат і чинна версія вгадують ті самі нові перельоти, яких жодна не бачила; кандидат замінює чинну, лише якщо на звичайних перельотах не гірший.</p><table><tr><th>Коли</th><th>Перельотів</th><th>Рішення</th><th>Похибка нової (звичайні)</th><th>Похибка чинної (звичайні)</th><th>Примітка</th></tr>${histRows}</table>
${badRows ? `<h2>Вилучені з навчання</h2><table>${badRows}</table>` : ''}
<script>const K=document.getElementById('key');K.value=sessionStorage.getItem('nk')||'';const f=()=>{sessionStorage.setItem('nk',K.value);document.querySelectorAll('.kf').forEach(i=>i.value=K.value)};K.addEventListener('input',f);f();</script>
</body></html>`;
}
const DIRN = ['північ', 'північний схід', 'схід', 'південний схід', 'південь', 'південний захід', 'захід', 'північний захід'], dirName = b => DIRN[Math.round(((b % 360) + 360) % 360 / 45) % 8];

// ===================== Допоміжні мережі (nets/) =====================
// Помилки, хвилі, ризик, читання дописів, тиша. Лише додають підказки (e.sus, e.hint, /api/merezhi): точок, курсу, руху, статусів,
// тривог і сповіщень не змінюють. Вимикачі — nets/vymykachi.json. Будь-яка помилка тут карту не зупиняє.
const NETF = path.join(DIR, 'merezhi.json');
let NETS = null; try { NETS = require('./nets')({ hroms: () => HROMS, log }); } catch (e) { log('допоміжні мережі:', e.message); }
const NDAY = /^[^\p{L}\p{N}]*(\d{1,2})[:.](\d{2})(?!\d)\s*[-–—:]?\s*(.*)$/u;
const lineTime = (p, l) => { const m = l.match(NDAY); return m && +m[1] < 24 && +m[2] < 60 ? { t: itemTime(p.t, +m[1], +m[2]), txt: m[3].trim() } : null; };
const UNR = new WeakMap();   // невідомі рядки допису — рахуємо раз
// Невідомі рядки цілі — щоб карта сказала про них, а не мовчала. Сюди ж — місце, яке карта знає, але не показала: туди від попереднього
// місця не долетіти (часто це інше село з такою ж назвою, «с. Вільне», 23.12). Раніше про такі рядки карта мовчала.
const dbgLabel = x => x.slice(2).replace(/\s*\([^()]*(\([^()]*\))?[^()]*\)\s*$/, '');
function netsUnres(e) {
  let best = null; for (const l of e.links || [e.link]) { const p = posts.get(String(l || '').replace('https://t.me/', '')); if (!p || p.tracks.length > 1) continue;
    let u = UNR.get(p); if (!u) { const off = new Set(p.dbg.filter(([, x]) => /^(прибрано|сумнівно):/.test(x)).map(([r]) => r));
      UNR.set(p, u = p.dbg.slice().reverse().map(([r, x]) => /^НЕ ЗНАЙДЕНО|^поза районом/.test(x) ? lineTime(p, r) : /^→ /.test(x) && off.has(dbgLabel(x)) ? { ...lineTime(p, r), far: dbgLabel(x) } : null).filter(x => x && x.t > 0 && x.txt).sort((a, b) => a.t - b.t)); }
    const v = u.some(x => x.far) ? u.filter(x => !x.far || !(e.pts || []).concat(e.doubt || []).some(q => q.label === x.far)) : u;
    if (v.length && (!best || v[v.length - 1].t > best[best.length - 1].t)) best = v; }
  return best; }
function netsCollect() { if (!NETS) return; const times = []; for (const p of posts.values()) if (p.tracks.length) for (const l of p.text.split('\n')) { const x = lineTime(p, l); if (x && x.t > 0) times.push(x.t); }
  NETS.collect(threatChains().list.filter(c => c.pt).map(c => ({ type: c.type, t0: c.t0, lat: c.pt[2], lon: c.pt[3] })), times); }
CACHE_GET[NETF] = () => NETS && NETS.dump(); CACHE_MERGE[NETF] = o => { if (NETS) NETS.restore(o); };
(async () => { const o = await readCache(NETF, 120000); if (NETS) NETS.restore(o); })().catch(e => log('допоміжні мережі: кеш', e.message));
setInterval(() => { try { netsCollect(); } catch (e) { log('допоміжні мережі: журнал', e.message); } }, 60000);
setInterval(() => { if (NETS && NETS.dirty) { NETS.dirty = false; writeCache(NETF, NETS.dump()); } }, 30 * 60000);

// ===================== Веб-сповіщення (Web Push, без сторонніх бібліотек) =====================
// Працює на айфоні, якщо карту додано на початковий екран (iOS 16.4+). Ключі VAPID створюються самі й зберігаються в Telegram.
const crypto = require('crypto');
var VAPID = null, SUBS = {}, SUBS_READY = false; const SUBUPD = {}; const SUBRATE = {};
let subT = 0; const subSave = () => { if (subT) return; subT = setTimeout(() => { subT = 0; writeCache(SFILE, SUBS); }, 20000); };
const VFILE = path.join(DIR, 'vapid.json'), SFILE = path.join(DIR, 'subs.json');
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
function vapidPub() { return Buffer.concat([Buffer.from([4]), unb64u(VAPID.jwk.x), unb64u(VAPID.jwk.y)]); }
async function initPush() {
  const newKey = () => { const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' }); VAPID = { jwk: privateKey.export({ format: 'jwk' }) }; writeCache(VFILE, VAPID); log('сповіщення: створено новий ключ'); };
  CACHE_GET[VFILE] = () => VAPID; CACHE_GET[SFILE] = () => SUBS;
  CACHE_MERGE[VFILE] = o => { if (o && o.jwk) VAPID = o; else if (!VAPID) newKey(); };
  const subClean = () => { const ok = s => { try { const u = new URL(s.sub.endpoint); return u.protocol === 'https:' && /(^|\.)(fcm\.googleapis\.com|android\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(u.hostname) && s.sub.keys && s.sub.keys.p256dh && s.sub.keys.auth; } catch { return false; } };
    for (const [k, v] of Object.entries(SUBS)) if (!v || !v.sub || !ok(v)) delete SUBS[k]; };   // збережені до перевірки «підписки» на чужі адреси — прибираємо
  CACHE_MERGE[SFILE] = o => { if (o) SUBS = { ...o, ...SUBS }; subClean(); };
  const v = await readCache(VFILE);
  if (v && v.jwk) VAPID = v;
  else if (v === null) newKey();   // undefined — Telegram ще не готовий: ключ підтягнеться пізніше, новий не створюємо
  const s = await readCache(SFILE); if (s) SUBS = { ...s, ...SUBS }; subClean(); SUBS_READY = true;
  log('сповіщення: підписок', Object.keys(SUBS).length);
}
setTimeout(() => initPush().catch(e => log('push', e.message)), 5000);
function vapidAuth(endpoint) {
  const aud = new URL(endpoint).origin, h = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const pl = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'mailto:zagrozy-map@users.noreply.github.com' }));
  const key = crypto.createPrivateKey({ key: VAPID.jwk, format: 'jwk' });
  const sig = crypto.sign('sha256', Buffer.from(h + '.' + pl), { key, dsaEncoding: 'ieee-p1363' });
  return 'vapid t=' + h + '.' + pl + '.' + b64u(sig) + ', k=' + b64u(vapidPub());
}
function encryptPush(sub, payload) {          // RFC 8291 (aes128gcm)
  const uaPub = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const ecdh = crypto.createECDH('prime256v1'); ecdh.generateKeys();
  const asPub = ecdh.getPublicKey(), shared = ecdh.computeSecret(uaPub);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, auth, Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub]), 32));
  const salt = crypto.randomBytes(16);
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ct = Buffer.concat([c.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const head = Buffer.alloc(21); salt.copy(head, 0); head.writeUInt32BE(4096, 16); head.writeUInt8(65, 20);
  return Buffer.concat([head, asPub, ct]);
}
const pushStat = { sent: 0, fail: 0, err: '' };
async function sendPush(id, msg, ttl = 600) {   // msg.quiet — не загроза (прохання оцінити карту, привітання): звичайна терміновість; ttl — скільки секунд служба чекає на вимкнений телефон
  const s = SUBS[id]; if (!s || !VAPID) return false;
  if (s.k && s.k !== b64u(vapidPub()).slice(0, 16)) { delete SUBS[id]; subSave(); return false; }   // зроблена на старий ключ — сповіщення не дійдуть, прибираємо
  try {
    const r = await fetch(s.sub.endpoint, { method: 'POST', body: encryptPush(s.sub, JSON.stringify(msg)), signal: AbortSignal.timeout(15000),
      headers: { 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(ttl), urgency: msg.quiet ? 'normal' : 'high', authorization: vapidAuth(s.sub.endpoint) } });
    if (r.status === 404 || r.status === 410) { delete SUBS[id]; subSave(); return false; }   // 403 не видаляємо: Apple/Windows так відповідають і на помилку підпису
    if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 80));
    s.ok = Date.now();   // доставлено — справжня підписка, не витісняти
    pushStat.sent++; return true;
  } catch (e) { pushStat.fail++; pushStat.err = e.message; log('push', e.message); return false; }
}
const pushed = new Map();   // що вже надсилали: id підписки|загроза|місце|рівень → час
const TN = { arty: 'Артобстріл', fpv: 'FPV', molniya: 'Молнія', lancet: 'Ланцет', drone: 'Шахед', orlan: 'Орлан', zala: 'ZALA', supercam: 'Supercam', mavic: 'Мавік/скиди', uav: 'БпЛА', recon: 'Розвідник', missile: 'Ракета', kab: 'КАБ', other: 'Загроза' };
const BOOT = Date.now(); let prWait = 0;
// Громада, де ціль зараз, — тим самим правилом, що й на сторінці (hromE), щоб сповіщення і карта казали одне й те саме
function hromOfEv(e) {
  const P = e.pts || []; let l = P[P.length - 1]; if (l && l.fin) l = P[P.length - 2]; if (!l) return null;
  const has = k => HROMS.find(h => h.lines && h.key === k), m = String(l.label || '').match(/^(?:від ЛБЗ|над водою) · (.+)$/);
  if (l.area && has(l.area)) return l.area;
  if (m) { if (/^Нікополь/.test(m[1]) && has('Нікопольська МТГ')) return 'Нікопольська МТГ'; if (has(m[1])) return m[1]; }
  const q = l.c || l, h = HROMS.find(x => x.lines && pip(q, x.lines)); return h ? h.key : null;
}
// Те саме для додатків: «» — місце відоме, та воно поза громадами карти; undefined — невідомо (місце не назване чи межі ще вантажаться)
const hromApp = e => e.nopos || !e.pts || !e.pts.length ? undefined : hromOfEv(e) || (HROMS.length && HROMS.every(h => h.lines) ? '' : undefined);
// Чи сповіщати про нову загрозу людину, яка вибрала громади. Сумніваємось — сповіщаємо: нічого не вибрано, ціль без місця
// або межі вибраної громади ще не завантажились. «Моїх місць» вибір не стосується.
function inHroms(e, list) {
  if (!list || !list.length || !e.pts || !e.pts.length) return true;
  const known = list.filter(k => HROMS.some(h => h.key === k)); if (!known.length) return true;
  const k = hromOfEv(e); return k ? known.includes(k) : known.some(x => !HROMS.find(h => h.key === x).lines);
}
const hromList = (b, old) => Array.isArray(b) ? [...new Set(b.map(x => String(x).slice(0, 60)))].slice(0, 30) : old || [];   // стара сторінка вибору не надсилає: лишаємо збережений
function pushCheck(evs) {
  if (!VAPID || !Object.keys(SUBS).length || CACHE_STATE[SFILE] === 'unknown' || CACHE_STATE[VFILE] === 'unknown') return;   // ключ/підписки ще вантажаться — не позначаємо загрози «сповіщеними»
  const now = Date.now();
  if (!SETS.push) return;   // сповіщення вимкнув власник
  if (PR && !PR.ready) { prWait = prWait || now; if (now - prWait < 45000) return; }   // правки ще читаються: не сповіщаємо про ціль, яку власник уже прибрав
  for (const [k, t] of pushed) if (now - t > 3 * 3600e3) pushed.delete(k);
  const once = (k, f) => { if (pushed.has(k)) return; pushed.set(k, now); f(); };
  // один ключ на загрозу (нитку каналу), а не на кожен новий допис: канал переписує оновлення — люди не отримують ту саму загрозу вдруге
  let th = null; try { th = threatChains(); } catch { }
  const keyOf = e => { const c = th && chainOfEv(th, e); return c && c.id ? 'th' + c.id + '#' + (String(e.id).split('#')[1] || '0') : (typeof canonOf === 'function' ? canonOf(e) : e.id); };
  const hr = +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(now);
  for (const [id, s] of Object.entries(SUBS)) {
    const pr = s.prefs || {}, q = pr.quiet;
    const quiet = q && q.on && (q.from > q.to ? (hr >= q.from || hr < q.to) : (hr >= q.from && hr < q.to));   // тихі години: тільки «дуже близько»
    for (const e of evs) {
      if (e.status === 'ended' || now - e.t > 10 * 60000 || e.t < BOOT - 3 * 60000 ||   // після перезапуску не повторюємо старе
         (pr.types && pr.types[e.type] === false)) continue;
      const ek = keyOf(e);
      const last = e.pts[e.pts.length - 1], tn = ((PRV.types || {})[e.type] || {}).n || TN[e.type] || 'Загроза', where = last ? String(last.label).split(' — ')[0] : (e.lines || []).join(', ') || 'місце не вказано';
      if (e.pot) { if (pr.all && !quiet && inHroms(e, pr.hrom)) once(id + '|' + ek + '|new', () => sendPush(id, { title: '⚠️ Потенційна загроза: ' + tn.toLowerCase().replace(/^каб.*/, 'КАБ'), body: (last ? where + ': ' : 'Попередження каналу: ') + 'обстрілу ще немає, але він може початися', tag: String(ek).slice(0, 60), url: '/?e=' + encodeURIComponent(e.k || e.id) })); continue; }
      if (pr.all && !quiet && inHroms(e, pr.hrom)) once(id + '|' + ek + '|new', () => sendPush(id, { title: '⚠️ ' + tn + (e.count > 1 ? ' ×' + e.count : ''), body: where, tag: String(ek).slice(0, 60), url: '/?e=' + encodeURIComponent(e.k || e.id) }));
      if (!last) continue;
      for (const pl of pr.places || []) {
        const d = km(last, pl), r = pl.r || 3;
        if (d <= r / 2) once(id + '|' + ek + '|' + pl.n + '|2', () => sendPush(id, { title: '🚨 ' + tn + ' дуже близько: ' + pl.n, body: where + ' · ' + d.toFixed(1).replace('.', ',') + ' км', tag: String(ek).slice(0, 60), url: '/?e=' + encodeURIComponent(e.k || e.id), urgent: true }));
        else if (d <= r && !quiet) once(id + '|' + ek + '|' + pl.n + '|1', () => sendPush(id, { title: '⚠️ ' + tn + ' поруч: ' + pl.n, body: where + ' · ' + d.toFixed(1).replace('.', ',') + ' км', tag: String(ek).slice(0, 60), url: '/?e=' + encodeURIComponent(e.k || e.id) }));
        else if (pr.pred && !quiet) {
          const p = predictS(e); if (!p) continue;
          const dp = km(p.last, pl);
          if (letytDo(e, p, pl, dp))
            once(id + '|' + ek + '|' + pl.n + '|p', () => sendPush(id, { title: '🧭 ' + tn + (e.type === 'fpv' ? ' може летіти в бік: ' : ' рухається в бік: ') + pl.n, body: 'Ймовірно ~' + Math.max(1, Math.round(e.tv ? Math.min(dp / p.v * 60, tvEta(e.tv, dp, true)) : dp / p.v * 60)) + ' хв · зараз ' + where, tag: String(ek).slice(0, 60), url: '/?e=' + encodeURIComponent(e.k || e.id) }));
        }
      }
    }
  }
}
const qOf = q => q && q.on ? { on: true, from: Math.min(23, Math.max(0, q.from | 0)), to: Math.min(23, Math.max(0, q.to | 0)) } : null;
async function handlePush(req, res, p) {
  const out = o => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  try {
    if (p === '/api/push/key') return out({ key: VAPID ? b64u(vapidPub()) : null });
    if (p === '/api/push/check') { const b0 = JSON.parse(await readRaw(req, 2e4) || '{}'); const ep = b0.sub && b0.sub.endpoint; const id0 = ep ? crypto.createHash('sha1').update(ep).digest('hex').slice(0, 16) : ''; if (b0.vit === 'seen') VIT.seen(id0); return out({ known: !SUBS_READY || CACHE_STATE[SFILE] === 'unknown' ? null : !!SUBS[id0], ...(b0.vit ? { vit: VIT.got(id0) } : {}) }); }   // ще вантажаться — «невідомо», а не «застаріла»
    const b = JSON.parse(await readRaw(req, 1e5) || '{}');
    const id = b.sub && b.sub.endpoint ? crypto.createHash('sha1').update(b.sub.endpoint).digest('hex').slice(0, 16) : b.id;
    if (p === '/api/push/sub') {
      if (!b.sub || !b.sub.endpoint || !b.sub.keys) return out({ ok: false, err: 'немає підписки' });
      // лише справжні служби сповіщень (Google, Apple, Mozilla, Microsoft) і справжні ключі — чужі «підписки» не приймаємо
      let host = ''; try { const u = new URL(String(b.sub.endpoint)); host = u.protocol === 'https:' ? u.hostname : ''; } catch { }
      if (!/(^|\.)(fcm\.googleapis\.com|android\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/.test(host) || String(b.sub.endpoint).length > 800 ||
        !/^[A-Za-z0-9_-]{80,100}$/.test(String(b.sub.keys.p256dh || '')) || !/^[A-Za-z0-9_-]{16,32}$/.test(String(b.sub.keys.auth || ''))) return out({ ok: false, err: 'невірна підписка' });
      { const ip0 = ipOf(req), now0 = Date.now(); const u = (SUBUPD[ip0] || []).filter(t => now0 - t < 3600e3); if (u.length >= 300) return out({ ok: false, err: 'забагато змін — спробуйте пізніше' }); u.push(now0); SUBUPD[ip0] = u; if (Object.keys(SUBUPD).length > 20000) for (const k in SUBUPD) delete SUBUPD[k]; }
      if (!SUBS[id]) {   // ліміт на нові підписки; зміна місць, фільтрів, тихих годин — з окремим великим лімітом
        const ip = ipOf(req), now = Date.now(); SUBRATE[ip] = (SUBRATE[ip] || []).filter(t => now - t < 3600e3);
        if (SUBRATE[ip].length >= 60) return out({ ok: false, err: 'забагато нових підписок з цієї адреси — спробуйте пізніше' });
        SUBRATE[ip].push(now); if (Object.keys(SUBRATE).length > 20000) for (const k in SUBRATE) delete SUBRATE[k];
      }
      if (!SUBS[id] && Object.keys(SUBS).length >= 20000) { const last = v => Math.max(v.ok || 0, v.at0 || 0); const old = Object.entries(SUBS).sort((a, b) => last(a[1]) - last(b[1]))[0]; if (old && Date.now() - last(old[1]) > 14 * 864e5) delete SUBS[old[0]]; else return out({ ok: false, err: 'досягнуто ліміт підписок' }); }
      b.sub = { endpoint: String(b.sub.endpoint), keys: { p256dh: String(b.sub.keys.p256dh), auth: String(b.sub.keys.auth) } };
      if (b.prefs && b.prefs.types && typeof b.prefs.types === 'object') b.prefs.types = Object.fromEntries(Object.entries(b.prefs.types).slice(0, 20).map(([k, v]) => [String(k).slice(0, 20), !!v]));
      const places = (b.prefs && b.prefs.places || []).filter(x => x && isFinite(x.lat) && isFinite(x.lon)).slice(0, 10)
        .map(x => ({ n: String(x.n || 'Місце').slice(0, 40), lat: +x.lat, lon: +x.lon, r: Math.min(30, Math.max(0.5, +x.r || 3)) }));
      SUBS[id] = { k: VAPID ? b64u(vapidPub()).slice(0, 16) : '', at0: (SUBS[id] && SUBS[id].at0) || Date.now(), ok: SUBS[id] && SUBS[id].ok, sub: b.sub, prefs: { all: !!(b.prefs && b.prefs.all), pred: !!(b.prefs && b.prefs.pred), types: (b.prefs && b.prefs.types) || {}, places, hrom: hromList(b.prefs && b.prefs.hrom, SUBS[id] && SUBS[id].prefs && SUBS[id].prefs.hrom), quiet: qOf(b.prefs && b.prefs.quiet) }, at: Date.now() };
      subSave(); return out({ ok: true, id });
    }
    if (p === '/api/push/unsub') { if (SUBS[id]) { delete SUBS[id]; writeCache(SFILE, SUBS); } return out({ ok: true }); }
    if (p === '/api/push/test') { const ok = await sendPush(id, { title: '✅ Сповіщення працюють', body: 'Так виглядатиме попередження про загрозу.', tag: 'test', url: '/' }); return out({ ok, err: ok ? '' : pushStat.err || 'не вдалося' }); }
    out({ ok: false, err: '?' });
  } catch (e) { out({ ok: false, err: e.message }); }
}

// ---------- Прохання оцінити карту (prohannia.js; вмикається в prohannia.json) ----------
const AFILE = path.join(DIR, 'prohannia-stan.json');
const AIR_IDS = (() => { try { const p = require('./alarm-regions.json').p; return new Set(['9', '47', ...Object.keys(p).filter(k => p[k] === '47')]); } catch { return new Set(); } })();   // область, Нікопольський район і його громади
let ASK = { view: () => null, tick: async () => 0, stat: () => ({ on: false, sent: 0 }) };
const askConf = (() => { try { return require('./prohannia.json'); } catch { return {}; } })(), askMake = conf => { ASK = prohMake(conf, AFILE); };
function prohMake(conf, file) { const PROH = require('./prohannia'); return PROH.create({ conf, log, send: sendPush, subs: () => VAPID && SUBS_READY && CACHE_STATE[SFILE] !== 'unknown' ? SUBS : {},
  events: () => JSON.parse(evCache), healthy: () => evVer > 0 && health().ok, airAlert: () => PROH.airNow(ALM.view().list, AIR_IDS, Date.now()),
  hour: t => +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(t), load: () => readCache(file), save: o => writeCache(file, o) }); }
try { askMake(askConf); } catch (e) { log('прохання оцінити карту: не запустилось —', e.message); }   // решта карти працює й без нього
setInterval(() => ASK.tick().catch(e => log('прохання', e.message)), 60000);
// Привітання всім (public/vitannia.json): сповіщення підписаним і вікно на карті (public/vitannia.js); кому вже пішло, пам'ятаємо окремо від прохання
let VIT = { view: () => null, tick: async () => 0, stat: () => ({ on: false, sent: 0 }), got: () => null, seen() { } };
try { VIT = prohMake({ name: 'привітання', ...rd('public/vitannia.json') }, path.join(DIR, 'vitannia-stan.json')); } catch (e) { log('привітання: не запустилось —', e.message); }
const vitAt = t => new Date(t).toLocaleTimeString('uk-UA', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }), vitSay = s => (s.prev.length ? ' · попередні привітання: ' + s.prev.map(p => vitAt(Date.parse(p.at)) + ' — ' + p.ok + ' з ' + p.n).join(', ') : '') + (s.next.length ? ' · далі привітання о ' + s.next.map(vitAt).join(' і ') : '') + ' · привітання' + (s.at ? ' о ' + vitAt(s.at) : '');
const vitView = () => { const a = VIT.view(); return a && { id: a.id, until: a.until }; };   // самі слова сторінка бере з vitannia.json, коли відкриває вікно
setInterval(() => VIT.tick().catch(e => log('привітання', e.message)), 60000);

// ---------- Перемир'я: відлік і число порушень РФ (peremyrya.js; вмикається в peremyrya.json) ----------
// Рахує з журналу дописів (HIST), який переживає перезапуск. На цілі, тривоги й сповіщення не впливає.
const peremT0 = Date.now(), peremHist = () => CACHE_STATE[HFILE] === 'ok', peremGo = () => peremHist() || Date.now() - peremT0 > 3 * 60000;   // Telegram із журналом довго не відповідає — рахуємо, що бачимо, але з «≥»
let PEREM = null, peremSync = 0, peremArch = null, peremSaved = { n: -1, at: 0 };
const peremConf = (() => { try { return require('./peremyrya.json'); } catch { return {}; } })(), PMFILE = path.join(DIR, path.basename(String(peremConf.stan || 'peremyrya-stan.json')));   // у кожного перемир'я свій файл підсумку: різдвяний лишається, як був
// Допис, який канал прибрав ще до того, як увімкнули відлік, позначено в журналі як del: для лічильника це те саме, що gone
const peremGone = h => h.del && !h.gone ? { t: h.t, text: h.text, gone: h.del } : h;
const peremMake = conf => { const PM = require('./peremyrya'); PEREM = PM.create({ conf, rowTime: (hm, t) => itemTime(t, +hm.slice(0, 2), +hm.slice(3, 5)),
  fresh: () => peremSync > 0 && peremHist() && !health().bad.includes(PEREM.channel),   // канал уже прочитано після запуску. Не evVer: коли цілей немає, він лишається 0, і спокійна карта показувала б «≥ 0»
  posts: () => peremGo() && peremSync ? Object.entries(HIST).filter(([k]) => k.startsWith(PEREM.channel + '/') && !prNotViol(k)).map(([k, h]) => [+k.split('/')[1], peremGone(h)]) : null }); };
try { peremMake(peremConf); }   // поки журнал чи канал не прочитано — числа немає, а не «0»
catch (e) { log('перемир\'я: не запустилось —', e.message); }
// Які дописи каналу стоять, а які він уже видалив (оновлюючи ціль, канал видаляє попередній допис). ids — усі, що стоять між lo і hi
function peremSeen(ch, ids, lo, hi) {
  try { const now = Date.now(); if (!PEREM || ch !== PEREM.channel || !PEREM.live(now)) return;
    for (const [k, h] of Object.entries(HIST)) { if (!k.startsWith(ch + '/')) continue; const id = +k.split('/')[1]; if (!(id > lo && id < hi)) continue;
      if (ids.has(id)) { if (h.gone) { delete h.gone; hDirty = true; } } else if (!h.gone) { h.gone = now; hDirty = true; } }
    if (peremGo()) peremSync = now; } catch (e) { log('перемир\'я', e.message); }
}
(async () => { const o = await readCache(PMFILE, 120000); if (o && o.list) peremArch = o; })().catch(() => { });
setInterval(() => { try { const now = Date.now(); if (!PEREM || !PEREM.live(now)) return; const r = peremAdj(PEREM.full(now)); if (r.n == null || r.n === peremSaved.n || now - peremSaved.at < 30 * 60000) return;   // підсумок лишається й після того, як журнал дописів зітреться (72 год)
  peremSaved = { n: r.n, at: now }; peremArch = r; writeCache(PMFILE, r); } catch (e) { log('перемир\'я', e.message); } }, 5 * 60000);

// ---------- Теплова карта за будь-який період (teplo.js): бачить адмін, а людям — лише перемир'я і лише якщо він це ввімкнув ----------
const TPFILE = path.join(DIR, 'teplo-dali.json'); let TEPLO = null;
try { TEPLO = require('./teplo').create({ dir: DIR, log, save: o => writeCache(TPFILE, o), rowTime: (hm, t) => itemTime(t, +hm.slice(0, 2), +hm.slice(3, 5)),
  posts: () => peremHist() ? Object.entries(HIST).filter(([k]) => k.startsWith(peremConf.channel + '/')).map(([k, h]) => [+k.split('/')[1], peremGone(h)]) : null,
  off: () => PR ? Object.entries(PR.s.pmx).filter(([k]) => k.startsWith(peremConf.channel + '/')).map(([k, at]) => [+k.split('/')[1], at]) : [],
  truce: () => { const v = k => PRAPI && PRAPI.val(k); return { from: v('perem.from') || Date.parse(peremConf.from), to: v('perem.to') || Date.parse(peremConf.to), on: v('teplo.on') === true || v('teplo.vsim') === true, n: peremConf.nazva, bulo: peremConf.bulo }; } });
  CACHE_GET[TPFILE] = () => TEPLO.rec(); CACHE_MERGE[TPFILE] = o => TEPLO.load(o || {});
  readCache(TPFILE, 120000).then(o => { if (o !== undefined) TEPLO.load(o || {}); }).catch(e => log('теплова карта:', e.message));
  setInterval(() => { try { TEPLO.tick(); } catch (e) { log('теплова карта:', e.message); } }, 10 * 60000);
} catch (e) { log('теплова карта: не запустилась —', e.message); }

// ---------- Точки з відеоперехоплення («Штурман-відео» на твоєму сервері) ----------
// Програма надсилає сюди положення дрона, визначене по відео й ортофото. Ключ: Render → Environment → VIDEO_KEY.
const VKEY_VIDEO = process.env.VIDEO_KEY || '';
const VIDEO = new Map();      // проліт -> { stream, pts, last, ended }
const vidStat = { n: 0, last: 0, err: '' };
function nearName(p) {
  let b = null, d = 1e9;
  for (const q of [...GZ.points, ...GZ.towns, ...GZ.places.filter(x => x.r >= 3)]) { const x = km(p, q) - (q.kind === 'point' ? 0.3 : 0); if (x < d) { d = x; b = q; } }
  return b && d < 4 ? String(b.name).split(',')[0].split(' | ')[0] : null;
}
async function handleVideo(req, res) {
  const out = (o, c = 200) => { res.writeHead(c, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  try {
    const b = JSON.parse(await readRaw(req, 2e5));
    if (!VKEY_VIDEO || b.key !== VKEY_VIDEO) return out({ ok: false, err: 'невірний ключ (VIDEO_KEY)' }, 403);
    const f = b.fix || {}, id = String(f.session || f.stream || 'video').slice(0, 60);
    const v = VIDEO.get(id) || { stream: String(f.stream || 'відео').slice(0, 40), pts: [], last: 0, ended: false };
    if (f.retract) { VIDEO.delete(id); bump(); return out({ ok: true }); }   // проліт виявився нашим — прибрати з карти
    if (f.end) { v.ended = true; VIDEO.set(id, v); return out({ ok: true }); }
    if (!isFinite(f.lat) || !isFinite(f.lon) || !inRegion({ lat: +f.lat, lon: +f.lon })) return out({ ok: false, err: 'точка поза районом' });
    let tt = +f.t || Date.now(); if (tt < 1e11) tt *= 1000;   // якщо прийшли секунди — у мілісекунди
    const t = Math.min(Date.now(), tt), p = { lat: +(+f.lat).toFixed(6), lon: +(+f.lon).toFixed(6), t, alt: f.alt, hdg: f.hdg, conf: f.conf, unc: f.unc, speed: f.speed };
    const l = v.pts[v.pts.length - 1];
    if (l && t - l.t < 8000 && km(l, p) < 0.08) v.pts[v.pts.length - 1] = { ...p, t: l.t, t2: t };   // часті уточнення — оновлюємо останню точку
    else v.pts.push(p);
    if (v.pts.length > 400) v.pts.shift();
    v.last = t; v.ended = false; VIDEO.set(id, v);
    vidStat.n++; vidStat.last = Date.now();
    bump(); out({ ok: true });
  } catch (e) { vidStat.err = e.message; out({ ok: false, err: e.message }); }
}
function videoEvents() {
  const now = Date.now(), out = [];
  for (const [id, v] of VIDEO) {
    if (now - v.last > TTL) { VIDEO.delete(id); continue; }
    if (!v.pts.length) continue;
    const ended = v.ended || now - v.last > 90000;
    const pts = v.pts.map((p, i) => { const nm = nearName(p); return { lat: p.lat, lon: p.lon, t: p.t2 || p.t, acc: 'відео', unc: p.unc,
      label: 'Відео' + (nm ? ': біля ' + nm : '') + (p.alt ? ' · ' + p.alt + ' м' : '') }; });
    out.push({ id: 'video:' + id, type: 'fpv', status: ended ? 'ended' : 'active', count: 1, t: v.last, video: true, src: 'відео', link: '',
      srcs: ['відео: ' + v.stream], links: [''], pts, header: 'Відеоперехоплення' });
  }
  return out;
}

// ---------- HTTP ----------
// Одна загроза з кількох каналів → один маркер (той самий тип, ±6 хв, спільне місце в межах 1,5 км)
// Одна загроза з кількох каналів (або кілька дописів одного каналу про той самий дрон) → один маркер.
// Однакова, якщо: сумісний тип (невизначений БпЛА зливається з конкретним), різниця в часі до 6 хв,
// і хоч одне спільне місце (та сама назва або ближче 1,5 км).
const GENERIC_T = new Set(['uav', 'other']);
const baseL = l => String(l).split(' — ')[0].replace(/ \(або .*$/, '').replace(/ \(громада\)$/, '');
const sameKind = (a, b) => a === b || GENERIC_T.has(a) || GENERIC_T.has(b);
const PEREV = (() => { try { return require('./perevirka'); } catch (e) { log('перевіряльник вимкнено:', e.message); return null; } })();
function channelThreads(now = Date.now()) { if (!PEREV) return null; try { const n = {}; for (const k of posts.keys()) { const c = k.split('/')[0]; n[c] = (n[c] || 0) + 1; } const m = CHANNELS[0]; return PEREV.threads([...posts.entries()], now, n[m] && n[m] * 2 >= Math.max(...Object.values(n)) ? m : null, HIST); } catch (e) { return null; } }
// Кожен допис каналу — окрема загроза (канали пишуть новий допис на кожен дрон, а оновлення — правками того ж допису).
// Дописи різних каналів зливаються, лише якщо це явно той самий дрон: сумісний тип, час перетинається (±6 хв),
// є спільне місце, і жодна з загроз не завершилась раніше, ніж почалась інша. Від кожного каналу — максимум один допис у загрозі.
const MAX_ACTIVE = { arty: 30, fpv: 20, mavic: 45, molniya: 40, lancet: 40, orlan: 60, zala: 60, supercam: 60, recon: 60, uav: 60, drone: 90, missile: 15, kab: 15, other: 30 }; // хв
const NTXT = new WeakMap();   // нормалізований текст допису — рахуємо раз, а не щосекунди
function eventsMerge(list = [...posts.values()], now = Date.now(), TH = channelThreads(now)) {
  const W6 = 6 * 60000;
  // цілі основного каналу: два дописи, що обидва стоять, — дві цілі; їх не зливаємо ніколи, хоч би як були схожі місця й час
  // Дзеркало інколи лишає допис, який основний канал уже прибрав. Чий він, видно з журналу дописів: сам на карті він не «безпритульний» і до чужої
  // цілі з того самого місця не пристає (29.12: старий допис про FPV №43 пристав до №47)
  const CH = TH && chainsNow(), ofC = new Map(), chRoot = c => { let r = ofC.get(c); if (r === undefined) { r = c.id; for (const x of c.posts) { const q = TH.of.get(x); if (q) r = q; } ofC.set(c, r); } return r; };
  const thr = id => { if (!TH) return undefined; const x = String(id).split('#')[0], r = TH.of.get(x); if (r) return r; const c = CH && CH.postMap.get(x); return c ? chRoot(c) : undefined; };
  const ev0 = list.flatMap(p => { let nt = NTXT.get(p); if (nt === undefined) NTXT.set(p, nt = norm(p.text || '')); return p.tracks.map(tr => (tr._txt = nt, tr._seen = p.seen || 0, tr)); }).filter(tr => now - tr.t < TTL);
  // пам'ять на один виклик: ті самі підписи й хвилини перераховуються тисячі разів при порівнянні дописів
  const mem = f => { const c = new Map(); return x => { let v = c.get(x); if (v === undefined) { v = f(x); c.set(x, v); } return v; }; };
  const hmK = mem(t => new Date(t).toLocaleTimeString('uk-UA', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }));
  const BL = mem(baseL), nHM = mem(t => norm(hmK(t))), nBL = mem(l => norm(BL(l)));
  // Канал часто пише ту саму загрозу новим дописом, повторюючи старі рядки («21:39 Покровська СТГ» → потім «21:47 Мар'янське, 21:39 Покровська СТГ»).
  // Старий допис, усі точки якого є в новішому дописі того ж каналу (те саме місце й та сама хвилина), — уже не окрема загроза.
  // Лише та сама хвилина (±2 хв): канал оновлює ціль новим дописом, повторюючи старі рядки з тим самим часом, і старий видаляє.
  // Новий допис з тим самим місцем, але пізнішим часом і без старих рядків (23.12: «🔺 15:25 Марганецька МТГ», потім «🔺 15:30 Марганецька МТГ»,
  // обидва стоять) — це друга FPV, а не оновлення першої. Раніше їх зливало в одну ціль, і друга губилась.
  const pid = mem(tr => +String(tr.id).split('#')[0].split('/')[1] || 0);
  const covered = (a, b) => a.pts.length && a.pts.every(p => (['громада', 'місто', 'водосховище'].includes(p.acc) && b._txt.includes(nHM(p.t)) && b._txt.includes(nBL(p.label))) || b.pts.some(q => (BL(q.label) === BL(p.label) || km(p, q) < 0.3) && Math.abs(q.t - p.t) < 120000));
  // «родовід»: оновлений допис каналу заміняє попередній — запам'ятовуємо, що це та сама ціль (інакше в журналі й підсумку одна ціль рахувалась десятки разів)
  const UF = new Map(), fnd = x => { while (UF.has(x) && UF.get(x) !== x) x = UF.get(x); return x; }, uni = (a, b) => { const ra = fnd(a), rb = fnd(b); if (ra !== rb) UF.set(ra, rb); };
  // Але ціль, яка вже завершилась («впав», «знешкоджено», «сигнал зник») до початку новішого допису, — це інша ціль, а не повтор:
  // канал пише кожну FPV окремим дописом, і наступна часто летить тими самими місцями (на історії 2026 таких склеювань — тисячі).
  const endedBefore = (a, b) => a.status === 'ended' && b.pts.length && a.t < b.pts[0].t - 60000;
  // Оновлюючи ціль, канал видаляє старий допис (сервер бачить це за кілька секунд). Якщо ж старий допис стоїть і через півтори хвилини
  // після появи нового — канал залишив обидва, тобто це дві FPV (23.12: дві FPV з Марганецької МТГ о 15:25 і 15:30; 20–23.12 — ще 16 пар
  // з однаковим стартом, що закінчились по-різному). Зайва ціль на хвилину краща за загублену.
  const GRACE = 90000, fresh = (...xs) => now - Math.max(...xs.map(x => x._seen || 0)) < GRACE;
  // Забутий допис основного каналу (nytky.js, left) — та сама нитка, тож його не показуємо, хоч він і стоїть далі
  const ev = ev0.filter(a => { if (a.nopos) return true; const b = ev0.find(b => b.src === a.src && b !== a && !b.nopos && pid(b) > pid(a) && sameKind(a.type, b.type) && !endedBefore(a, b) && (thr(a.id) && thr(b.id) ? thr(a.id) === thr(b.id) && (fresh(a, b) || a.src === TH.main && subOf(a.id) === subOf(b.id)) : fresh(a, b) && covered(a, b))); if (b) { uni(a.id, b.id); return false; } return true; });
  const byRoot = new Map(); for (const t of ev0) { const r = fnd(t.id); if (!byRoot.has(r)) byRoot.set(r, []); byRoot.get(r).push(t.id); }
  const lineage = ids => [...new Set(ids.flatMap(x => byRoot.get(fnd(x)) || [x]))];
  const first = x => x.pts.length ? x.pts[0].t : x.t;
  const out = [];
  const fits = (o, e) => sameKind(o.type, e.type) && !o.srcs.includes(e.src) &&
    first(e) <= o.t + W6 && first(o) <= e.t + W6 &&
    !(o.status === 'ended' && o.t < first(e) - 30000) && !(e.status === 'ended' && e.t < first(o) - 30000);   // завершилась у попередню хвилину чи раніше — це інша FPV (час у каналах — до хвилини)
  // Одна нитка каналу — одна ціль, хоч би як розійшлись дописи дзеркал: «20:04 Марганецька МТГ» лишився в huevuy_mn, коли основний канал повів ту саму FPV
  // далі, на Стрюківку й Виводове. Спільного місця в них уже не було, і карта показувала дві (29.12, №149 і копія без номера).
  // Але коли канал тримає два дописи, це дві цілі (28.12, 12:21: другу FPV дзеркала повели на 11 хв раніше за основний канал): другий допис того ж каналу
  // приєднуємо, лише якщо основний канал уже писав про свою ціль саме цими словами й пішов далі, тобто дзеркало просто не прибрало старе
  // Спершу цілі, які веде основний канал, потім дописи без його нитки: інакше FPV, про яку пишуть лише дзеркала, забирала до себе його допис
  const twin = e => !!CH && CH.twin.has(postOf(e.id)), rank = e => TH && e.src === TH.main ? 0 : twin(e) ? 1 : 2, from = new Map(), t0 = new Map();
  for (const e of ev) if (!e.nopos) { const r = thr(e.id); if (r) t0.set(r, Math.min(t0.get(r) ?? Infinity, first(e))); }
  for (const e of ev) if (!e.nopos) { const r = thr(e.id); from.set(e, [r ? t0.get(r) : first(e), r || '', r ? rank(e) : 0, first(e), r ? 0 : 1]); }
  const order = (a, b) => { const x = from.get(a), y = from.get(b); return x[4] - y[4] || x[0] - y[0] || (x[1] && x[1] === y[1] ? x[2] - y[2] || x[3] - y[3] : 0); };
  const sameThr = (o, e, te) => !!te && o._thr === te && sameKind(o.type, e.type) && subOf(o.id) === subOf(e.id) &&
    (!o.srcs.includes(e.src) || twin(e) && !(o._own || []).includes(e.src + '|' + e._txt));
  const zak = ZKM ? ev.filter(e => e.src === ZSRC && e.type === 'drone' && !e.nopos && e.pts.length) : [];   // шахеди із закритого чату — після каналів: один це шахед чи інший, вирішує zakryti.js
  for (const e of ev.filter(e => !e.nopos && !zak.includes(e)).sort(order)) {
    const lastE = e.pts[e.pts.length - 1];
    const vagueP = p => ['місто', 'громада', 'водосховище'].includes(p.acc);
    // повтор того самого дописом того ж каналу: усі конкретні точки збігаються з уже відомими (або лише та сама громада над водою)
    const dupOf = o => sameKind(o.type, e.type) && o.srcs.includes(e.src) && first(e) <= o.t + W6 && first(o) <= e.t + W6 && fresh(o, e) && (() => {
      const real = e.pts.filter(p => !vagueP(p));
      if (real.length < 2) return false;   // лише громада / одна точка — це може бути інша FPV
      // дубль — лише ті самі назви в ту саму хвилину (±2 хв); дві різні FPV поруч, але в інший час, лишаються окремими
      const same = (p, q) => BL(p.label) === BL(q.label) && Math.abs(p.t - q.t) < 120000;
      if (o.status === 'ended' && o.t < first(e) - 30000) return false;   // та ціль уже завершилась — це наступна FPV
      // ціль лише з громадою («🔺 16:09 Марганецька МТГ») не поглинає наступний допис: порожній список точок «збігався» з будь-яким (20.12, 23.12)
      const oReal = o.pts.filter(q => !vagueP(q));
      return real.every(p => o.pts.some(q => same(p, q))) || (oReal.length >= 2 && oReal.every(q => e.pts.some(p => same(p, q))));
    })();
    const te = thr(e.id), other = o => te && o._thr && o._thr !== te;
    const cands = out.filter(o => !o.nopos && !other(o) && (sameThr(o, e, te) || (fits(o, e) || dupOf(o)) && o.pts.some(p => e.pts.some(q => BL(p.label) === BL(q.label) || km(p, q) < 1.5))));
    // дзеркальний допис іншого каналу (той самий старт у ту саму хвилину) — до своєї цілі, а не до сусідньої FPV з тих самих місць:
    // канали-дзеркала інколи лишають допис, який основний канал видалив, і тоді наступні дописи «з'їжджали» на ціль раніше (23.12, Покровська СТГ)
    const e0 = e.pts[0], twin = o => { const o0 = o.pts[0]; return o0 && BL(o0.label) === BL(e0.label) && Math.abs(o0.t - e0.t) < 120000; };
    const same = o => o._txts && o._txts.includes(e._txt);   // точна копія тексту — найпевніша ознака дзеркала
    const score = o => (te && o._thr === te ? -4000 : same(o) ? -2000 : twin(o) ? 0 : 1000) + km(o.pts[o.pts.length - 1], lastE) + Math.abs(o.t - e.t) / 60000;
    const m = cands.sort((a, b) => score(a) - score(b))[0];
    if (!m) { out.push({ ...e, srcs: [e.src], links: [e.link], mem: [e.id], _txts: [e._txt], _own: [e.src + '|' + e._txt], _thr: te }); continue; }
    m._thr = m._thr || te; m.mem.push(e.id); m._txts.push(e._txt); m._own.push(e.src + '|' + e._txt); m._seen = Math.max(m._seen || 0, e._seen || 0);
    if (!m.srcs.includes(e.src)) { m.srcs.push(e.src); m.links.push(e.link); }
    if (GENERIC_T.has(m.type) && !GENERIC_T.has(e.type)) m.type = e.type;          // конкретний тип важливіший
    m.count = Math.max(m.count, e.count);
    // новіший текст тієї самої цілі каналу з усіма відомими точками — беремо його маршрут цілком, а не добираємо по точці
    if (te && m._thr === te && e.t >= m.t && e.pts.length > m.pts.length && m.pts.every(p => e.pts.some(q => BL(p.label) === BL(q.label) && Math.abs(p.t - q.t) < 120000))) m.pts = e.pts.slice();
    const lastM = m.pts[m.pts.length - 1];
    const vague = p => ['місто', 'громада', 'водосховище'].includes(p.acc);
    const newer = e.pts.filter(p => p.t > lastM.t && km(p, lastM) > 0.2 && !(vague(p) && m.pts.some(q => km(q, p) < 10)));
    if (newer.length) {   // точки з іншого каналу додаємо, лише якщо дрон міг туди долетіти
      const ok = [], bad = [];
      for (const p of newer.sort((a, b) => a.t - b.t)) { const l = ok[ok.length - 1] || lastM; (tooFar(l, p, m.type) && !vague(l) ? bad : ok).push(p); }   // від приблизної точки (громада/над водою) швидкість не рахуємо
      if (ok.length) m.pts = m.pts.concat(ok);
      if (bad.length) m.doubt = (m.doubt || []).concat(bad);
    }
    {   // точки іншого каналу, старші за останню відому, яких немає в маршруті, — не губимо
      const known = p => m.pts.some(q => BL(q.label) === BL(p.label) || km(q, p) < 0.2) || newer.includes(p);
      const miss = e.pts.filter(p => !vague(p) && !known(p));
      for (const p of miss) {
        const l2 = m.pts[m.pts.length - 1];
        if (p === lastE && l2.t - p.t <= 120000 && (vague(l2) || !tooFar(l2, p, m.type))) m.pts = m.pts.concat([{ ...p, t: Math.max(p.t, l2.t) }]);   // час у каналах з точністю до хвилини — це поточна точка іншого каналу
        else m.doubt = (m.doubt || []).concat([p]);
      }
    }
    if (e.doubt) m.doubt = (m.doubt || []).concat(e.doubt);
    if (e.toward && (!m.toward || e.toward.t > m.toward.t)) m.toward = e.toward;
    if (e.t > m.t) { m.t = e.t; m.status = e.status; m.endK = e.endK; } else if (Math.abs(e.t - m.t) < 60000 && e.status === 'ended') { m.status = 'ended'; m.endK = m.endK || e.endK; }
  }
  for (const e of zak) if (!ZKM.join(out, e, km, sameKind)) out.push({ ...e, srcs: [e.src], links: [e.link], mem: [e.id] });
  for (const e of ev.filter(e => e.nopos)) {   // «без точки»: приєднується, лише якщо є рівно одна схожа загроза
    const te = thr(e.id), c0 = out.filter(o => sameThr(o, e, te)), zo = o => ZSRC && o.srcs.every(x => x === ZSRC), c = c0.length ? c0.slice(0, 1) : out.filter(o => !zo(o) && fits(o, e) && !(te && o._thr && o._thr !== te));   // друга ціль каналу з невідомим місцем не ховається в першій
    if (c.length === 1) { if (!c[0].srcs.includes(e.src)) { c[0].srcs.push(e.src); c[0].links.push(e.link); } if (c[0].pot && !e.pot) delete c[0].pot; continue; }
    out.push({ ...e, srcs: [e.src], links: [e.link] });
  }
  // після попередження канал написав про справжній обстріл — лишається обстріл
  for (let i = out.length - 1; i >= 0; i--) { const o = out[i]; if (o.pot && out.some(x => x !== o && !x.pot && x.type === o.type && x.t >= o.t - 60000 && (o.nopos || x.nopos || x.pts.some(p => o.pts.some(q => km(p, q) < 6))))) out.splice(i, 1); }
  for (const o of out) { delete o._txt; delete o._txts; delete o._own; delete o._seen; if (o._thr) { if (TH.live.has(o._thr)) o.led = TH.live.get(o._thr); delete o._thr; } }   // службові поля — не віддаємо в браузер
  // після склеювання каналів — та сама чистка маршруту, що й для одного допису
  for (const o of out) if (!o.nopos && o.pts.length) {
    let ps = o.pts.slice();
    while (ps.length > 1 && ps[0].acc === 'громада') ps.shift();
    ps = ps.filter((p, i, a) => i === 0 || i === a.length - 1 || !['місто', 'громада'].includes(p.acc) ||
      (p.acc === 'місто' && (!p.aim || km(a[i - 1], p) + km(p, a[i + 1]) <= km(a[i - 1], a[i + 1]) * 1.25 + 2)));   // місто-місце лишаємо завжди, місто-громаду (aim: «Нікополь») — лише коли воно на шляху
    ps = ps.filter((p, i, a) => i === 0 || p.label !== a[i - 1].label);
    if (ps.length > 1 && ps[0].acc === 'водосховище') {
      const fr = ps.find((p, i) => i > 0 && !['громада', 'місто', 'центр', 'водосховище'].includes(p.acc));
      if (fr && km(ps[0], fr) > 8) {
        const w = startPoint(o.type, fr);
        if (w && km(w, fr) <= (w.lbz ? 15 : 8)) { const lb = oppLabel(w); delete w.lbz; ps[0] = { ...ps[0], ...w, label: String(ps[0].label).split(' — ')[0] + lb + String(fr.label).split(',')[0] }; }
        else ps.shift();
      }
    }
    o.pts = ps.filter((p, i, a) => i === 0 || p.label !== a[i - 1].label || km(p, a[i - 1]) > 0.05);   // старт на ЛБЗ з двох каналів — одна точка
    if (o.mem) o.mem = lineage(o.mem);
    if (o.doubt) { const seen = new Set(); o.doubt = o.doubt.filter(d => { const k = d.label + '|' + d.lat.toFixed(4); if (seen.has(k)) return false; seen.add(k); return ps.some(p => km(p, d) < 8) && !ps.some(p => km(p, d) < 0.05); }); if (!o.doubt.length) delete o.doubt; }
  }
  return out;
}
// Склеювання дописів важке, а викликається щосекунди: якщо дописи не змінились (ті самі об'єкти) — беремо готовий результат.
// Час «застарівання» рахуємо щоразу заново, тому кеш нічого не затримує.
const POID = new WeakMap(); let poidN = 0, evMemo = { sig: '', out: [] };
function events() {
  const now = Date.now();
  let sig = String(Math.floor(now / 15000));
  for (const p of posts.values()) { let id = POID.get(p); if (!id) POID.set(p, id = ++poidN); sig += ',' + id; }
  if (sig !== evMemo.sig) evMemo = { sig, out: eventsMerge() };
  const out = evMemo.out.map(o => ({ ...o }));
  const maxA = o => (o.pot ? POT_MIN : MAX_ACTIVE[o.type] || 30) * 60000;
  for (const o of out) if (o.status !== 'ended' && now - Math.max(o.t, o.led || 0) > maxA(o)) { o.status = 'ended'; o.stale = true; }
  try { threadEnded(out, now); } catch (e) { }
  for (const o of out) { if (o.status !== 'ended') o.exp = Math.max(o.t, o.led || 0) + maxA(o);   delete o.led; } // коли зникне, якщо канал не напише нового — для картки цілі
  // «Впав в акваторії», а останнє назване місце — село чи район міста: ціль упала у воду навпроти нього, а не на будинки (більш як половина таких дописів)
  for (const o of out) if (o.status === 'ended' && o.endK === 'water' && !o.nopos && o.type !== 'arty' && o.pts.length) { const l = o.pts[o.pts.length - 1];
    if (l.acc !== 'водосховище') { const w = waterOpposite(l.aim || l); if (w && km(w, l) > 0.3 && km(w, l) < 25) o.endP = { lat: +w.lat.toFixed(5), lon: +w.lon.toFixed(5) }; } }
  return out.sort((a, b) => b.t - a.t);
}
// Миттєві оновлення: сторінки підписуються на потік (Server-Sent Events) і отримують дані одразу, як вони змінились.
let evCache = '[]', evVer = 0; const streams = new Set();
// Кожному — лише потрібне (potik.js): сторінці — зміни, застосунку — його поля, решті — повний список
const DLT = POT.create(), APPS = POT.app({ hrom: hromApp });
// Маршрут, що кидається туди-назад на десятки км (кілька шахедів в одному дописі або просто перелік сіл під загрозою),
// не можна малювати однією лінією — показуємо точки окремо, без лінії і без прогнозу.
function brg(a, b) { const R = Math.PI / 180, y = Math.sin((b.lon - a.lon) * R) * Math.cos(b.lat * R),
  x = Math.cos(a.lat * R) * Math.sin(b.lat * R) - Math.sin(a.lat * R) * Math.cos(b.lat * R) * Math.cos((b.lon - a.lon) * R); return (Math.atan2(y, x) / R + 360) % 360; }
// Коли рядок шахеда вперше з'явився в каналі: час найранішого допису з ним. Рядок має лише хвилину, а канал дописує місця по одному, новим дописом, тож
// справжній порядок двох місць однієї хвилини видно з того, у якому дописі кожне з'явилось
let rowsSeen = null, rowsSeenV = -1;
function rowSeen(p) {
  if (!p || !p.rk) return null;
  if (!rowsSeen || rowsSeenV !== hVer) { rowsSeen = new Map(); rowsSeenV = hVer;
    for (const h of Object.values(HIST)) { const r = rowsOf(h); if (r.type !== 'drone') continue; for (const q of r.core) { const l = rowsSeen.get(q); if (l) l.push(h.t); else rowsSeen.set(q, [h.t]); } } }
  let f = null; for (const t of rowsSeen.get(p.rk) || []) if (t > p.t - 3 * 60000 && t < p.t + 6 * 3600e3 && (f == null || t < f)) f = t;   // той самий рядок учора — не про нього
  return f;
}
// Канал часто пише кілька сіл з однаковим часом, і порядок рядків не збігається зі шляхом (№144, 22.12: Грушівка, Новосеменівка, Мар'янське
// о 23:49 — летів на захід). Такі точки впорядковуємо вздовж курсу: від попередньої точки до наступної після них, а якщо наступної немає —
// за напрямком двох попередніх. Інакше чіткий політ малювався зигзагом і ставав «переліком місць».
// Але так робимо лише з місцями, які з'явились одним дописом: коли дописи різні, порядок відомий, і переставляти його не можна. До 2.01 переставляли
// завжди, і значок стояв на старому місці: «16:25 Новокиївка, 16:25 Добра Надія, 16:25 Грушівка» ставали в порядку Грушівка, Добра Надія, Новокиївка (№115;
// за десять днів так було з 12 шахедами із 133). Місце з 🔺 — те, де ціль зараз, — завжди останнє
function orderSameMinute(pts, seen = rowSeen) {
  const out = pts.slice(), fine = q => q && !['громада', 'місто', 'водосховище'].includes(q.acc);
  for (let i = 0; i < out.length;) { let j = i + 1; while (j < out.length && Math.abs(out[j].t - out[i].t) < 30000) j++;
    if (j - i >= 2) { const F = []; for (let k = i; k < j; k++) { F[k] = seen(out[k]); if (F[k] != null) out[k] = { ...out[k], f: F[k] }; }
      for (let i0 = i; i0 < j;) { let j0 = i0 + 1; while (j0 < j && (F[j0] === F[i0] || F[j0] == null || F[i0] == null)) j0++;
        const top = F[i0] != null && F[i0] === F[j0 - 1] ? 1 : 0;   // верхній рядок того допису був теперішнім місцем, тож серед своїх він останній
        if (j0 - i0 - top >= 2) sortRun(out, i0, j0 - top, fine); i0 = j0; } }
    i = j; }
  return out;
}
// місця однієї хвилини з одного допису (out[i]…out[j-1]) — уздовж курсу
function sortRun(out, i, j, fine) {
  let a = null, b = null; for (let k = i - 1; k >= 0; k--) if (fine(out[k])) { a = out[k]; break; }
  for (let k = j; k < out.length; k++) if (fine(out[k])) { b = out[k]; break; }
  let h = null; if (a && b && km(a, b) > 1) h = brg(a, b); else if (a) { let a0 = null; for (let k = out.indexOf(a) - 1; k >= 0; k--) if (fine(out[k]) && km(out[k], a) > 1) { a0 = out[k]; break; } if (a0) h = brg(a0, a); }
  if (h == null) return; const R = Math.PI / 180, ux = Math.sin(h * R), uy = Math.cos(h * R), o = a || out[i], pr = q => (q.lon - o.lon) * Math.cos(o.lat * R) * ux + (q.lat - o.lat) * uy;
  const at = []; for (let k = i; k < j; k++) if (out[k].acc !== 'місто' && !(out[k].cur && k === out.length - 1)) at.push(k);   // місто лишається на своєму рядку каналу (2.01, №87)
  const run = at.map(k => out[k]).sort((p, q) => pr(p) - pr(q)); at.forEach((k, n) => { out[k] = run[n].f ? { ...run[n], f: 0 } : run[n]; });   // ці переставлено здогадом: f лишається лише там, де порядок відомий
}
// Шахед, у якого «розвороти» є лише через кілька сіл з однаковим часом: якщо кожну таку групу взяти як одну зону, маршрут іде без
// розворотів, жодне село не повторюється і між зонами не швидше ~450 км/год (час у дописах — до хвилини) — це політ, а не перелік.
// На шахедах за 30 днів (21.11–21.12) так лишаються маршрутом 5 із 46 «переліків»; справжні переліки з петлями й стрибками — ні.
function routeByMinute(pts) {
  while (pts.length > 2 && pts[0].acc === 'місто') pts = pts.slice(1);   // місто на початку («23:41 Марганець») — грубе місце: за швидкістю від нього про маршрут не судимо
  const fine = q => !['громада', 'місто', 'водосховище'].includes(q.acc), f = pts.filter(fine).map(q => norm(q.label));
  if (new Set(f).size < f.length) return false;
  const z = []; for (let i = 0; i < pts.length;) { let j = i + 1; while (j < pts.length && Math.abs(pts[j].t - pts[i].t) < 30000) j++;
    const r0 = pts.slice(i, j), r = r0.filter(fine).length ? r0.filter(fine) : r0; z.push({ lat: r.reduce((s, q) => s + q.lat, 0) / r.length, lon: r.reduce((s, q) => s + q.lon, 0) / r.length, t: pts[i].t, acc: r[0].acc }); i = j; }
  if (z.length < 2 || z.length === pts.length || zigzag(z) > 0) return false;
  for (let i = 1; i < z.length; i++) { const d = km(z[i - 1], z[i]); if (d > 2 && d / ((z[i].t - z[i - 1].t) / 3600e3 + 0.5 / 60) > 450) return false; }
  return true;
}
// Шахед часто кружляє: повертається над ті самі села, розвертається, іде назад. Канал веде його однією ниткою, і в кожного місця свій час, тож це
// справжній політ, хай і з петлями. 30.12 обидва шахеди вечора (№172 і №174) через розвороти стали «переліком місць»: на карті лишились самі точки, без
// лінії, курсу й попередження «до вас»; так само ще чотири за три доби. Переліком лишається те, де порядок місць невідомий (розворот усередині однієї
// хвилини) або де таких шматків, які не пролетіти, кілька: кожен четвертий відрізок швидше за 900 км/год навіть із запасом на хвилинну точність
function loops(pts) {
  const p = pts.filter(q => !['громада', 'місто', 'водосховище'].includes(q.acc)); let min = 1, bad = 0, legs = 0, pb = null, pi = 0;
  for (let i = 1; i < pts.length; i++) { if (Math.abs(pts[i].t - pts[i - 1].t) >= 30000) min++; }
  if (min < 3) return false;
  for (let i = 1; i < p.length; i++) { const d = km(p[i - 1], p[i]); if (d < 4) continue; legs++;
    if (d / ((Math.max(0, p[i].t - p[i - 1].t) + 60000) / 3600e3) > 900) bad++;
    const b = brg(p[i - 1], p[i]), kn = p[i].f && p[i - 1].f && p[pi].f;   // порядок місць відомий із дописів (orderSameMinute) — це справжній розворот
    if (pb != null && Math.abs(((b - pb + 540) % 360) - 180) > 130 && Math.abs(p[i].t - p[pi].t) < 30000 && !kn) return false; pb = b; pi = i - 1; }
  return bad < 2 || bad * 4 < legs;
}
// чи це перелік місць, а не маршрут: тоді на карті лише точки, без лінії й курсу
function isList(e) {
  const p = e.pts || []; if (p.length < 3) return false; const z = zigzag(p);
  if (!(z >= 2 || z >= 1 && (e.count > 1 || ['drone', 'missile', 'kab'].includes(e.type)))) return false;
  return !(e.type === 'drone' && (routeByMinute(p) || !(e.count > 1) && loops(p)));
}
function zigzag(pts) {
  const p = pts.filter(x => !['громада', 'водосховище', 'місто'].includes(x.acc));
  let rev = 0, prev = null;
  for (let i = 1; i < p.length; i++) {
    const d = km(p[i - 1], p[i]); if (d < 4) continue;
    const b = brg(p[i - 1], p[i]);
    if (prev != null) { const df = Math.abs(((b - prev + 540) % 360) - 180); if (df > 130) rev++; }   // df: 0 — летить прямо, 180 — назад. Розворот — понад 130°
    prev = b;
  }
  return rev;
}
// Повільний клієнт (телефон у кишені з поганим зв'язком) не читає потік — не накопичуємо для нього дані в пам'яті без кінця
const sseWrite = (res, chunk) => { try { if (res.writableLength > 3e5) { streams.delete(res); res.destroy(); return; } res.write(chunk); } catch { streams.delete(res); } };
// Нововоронцовка й Осокорівка (власник карти, 30.12): «не треба, щоб сильно далеко дрон розлітався по вгадуванню курсу», там він крутиться за
// 200–300 м від точки, «це чисто там». Тож для дронів, чиє останнє місце — у цих двох селах (до 3 км від центру), вгаданого курсу немає: сторінка
// водить значок колом біля точки. Напрямок, який назвав сам канал, лишається. Шахеди тут пролітають наскрізь, тож їх це не стосується
const KOLO_T = new Set(['fpv', 'mavic', 'molniya', 'uav']), KOLO_V = ['сел. Нововоронцовка', 'с. Осокорівка'], KOLO_KM = 3;
let koloM = { k: null, v: [] };
function koloOf(e) {
  if (!KOLO_T.has(e.type) || e.status === 'ended' || e.nopos || !e.pts || !e.pts.length) return false;
  if (koloM.k !== MIS.list) koloM = { k: MIS.list, v: (MIS.list || []).filter(r => KOLO_V.includes(r.short)) };
  const p = e.pts[e.pts.length - 1]; return koloM.v.some(r => km(r, p) <= KOLO_KM);
}
let refErrAt = 0;
function refreshEvents() {
  let evs;
  try { evs = events().concat(videoEvents()).sort((a, b) => b.t - a.t); }
  catch (e) { if (Date.now() - refErrAt > 60000) { refErrAt = Date.now(); log('ПОМИЛКА склеювання загроз', e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : String(e)); } return; }   // лишаємо останні відомі дані
  if (PR) try { evs = PR.apply(evs, Date.now(), TTL).sort((a, b) => b.t - a.t); for (const h of PR.hid) canonOf(h); if (PR.rivenCheck(evs)) prView(); } catch (e) { log('правки', e.message); }
  const mine = e => e.adm && !e.admL;   // маршрут від власника: не переставляємо, не вважаємо переліком місць і не вчимо на ньому мережі
  for (const e of evs) {
    if (e.doubt) { const seen = new Set(); e.doubt = e.doubt.filter(p => { const k = p.label + '|' + p.lat.toFixed(4) + '|' + p.lon.toFixed(4); return !seen.has(k) && seen.add(k); }); }
    if (e.type === 'arty') { e.scatter = true; continue; }
    if (mine(e)) continue;
    if (e.type === 'drone' && !e.video) e.pts = orderSameMinute(e.pts);   // кілька сіл в одну хвилину — у порядку польоту, а не як у дописі
    if (!e.video && isList(e)) e.scatter = true;
    if (e.pts && e.pts.some(p => p.rk || p.f)) e.pts = e.pts.map(({ rk, f, ...p }) => p);   // службове: на сторінку не йде
  }
  try { learnFrom(evs.filter(e => !mine(e))); } catch (e) { log('навчання', e.message); }
  for (const e of evs) if (e.status !== 'ended' && e.pts.length) { const nx = nextFrom(e.pts[e.pts.length - 1].nm); if (nx.length) e.next = nx; }
  for (const e of evs) if (koloOf(e)) { e.kolo = 1; delete e.next; } else if (e.kolo) delete e.kolo;
  for (const e of evs) if (e.kursA) { const c = kursA(e); if (c) e.course = c; }
    else if (e.status !== 'ended' && !e.scatter && !e.nopos && !e.video && (e.type === 'drone' || e.type === 'fpv') && e.pts.length) { const c0 = courseFor(e), c = c0 && e.kolo ? (c0.src === 'toward' || c0.src === 'transit' ? { ...c0, next: undefined } : null) : c0; if (c) e.course = c; const tv = e.type === 'fpv' ? timeFor(e) : null; if (tv) e.tv = tv; }
    else if (e.scatter && e.type !== 'arty' && e.status !== 'ended' && !e.nopos && !e.video && e.pts.length) { const c = transitCourse(e); if (c) e.course = c; }   // перелік місць, але канал сам назвав, куди летить
    else if (e.status === 'ended' && e.type !== 'arty' && !e.nopos && e.pts.length) { if (!mine(e)) try { courseCheck(e); } catch { } const c = transitCourse(e); if (c) e.course = { ...c, ended: true }; }   // відбій чи «вилетів за межі району» прийшов раніше, ніж дрон долетів би до міста: значок долітає напівпрозорим, але це вже не загроза   // попередній курс від нейромережі
  const memOf = new Map(evs.map(e => [e, e.mem]));   // які дописи в якій цілі — для перевіряльника (numberEvents це прибирає)
  try { numberEvents(evs); } catch (e) { log('нумерація', e.message); }
  try { pushCheck(PR ? evs.filter(PR.mayPush) : evs); } catch (e) { log('push', e.message); }
  if (NETS) try { NETS.annotate(evs, netsUnres); } catch (e) { log('допоміжні мережі', e.message); }   // лише підказки, після всього іншого
  for (const e of evs) if (e.adm) { if (mine(e)) { delete e.sus; delete e.hint; } else LITE.add(e); delete e.kursA; delete e.numA; delete e.admL; }
  const pub = evs.map(endPub), s = JSON.stringify(pub);   // pub — для людей; перевіряльник звіряє справжнє
  try { kontrol(evs, memOf, s !== evCache); } catch (e) { log('перевіряльник', e.message); }
  if (s === evCache) return;
  evCache = s; evVer++;
  const dj = DLT.set(pub, s), d = `event: d\nid: ${DLT.ver}\ndata: ${dj}\n\n`, a = APPS.set(evs), am = a && `event: events\ndata: ${a}\n\n`; let f = '';
  for (const res of streams) if (res.zD) sseWrite(res, d); else if (res.zApp) { if (am) sseWrite(res, am); } else sseWrite(res, f || (f = `event: events\ndata: ${s}\n\n`));
}
// ---------- Перевіряльник: готову карту звіряє з сирим текстом каналу. Нічого не малює й не ховає, лише записує розбіжності (/debug, /api/perevirka) ----------
let KON = null, konJ = null, konAt = 0, konMs = 0;
function kontrol(evs, memOf, changed, now = Date.now()) {
  if (!PEREV || KON === false || now - konAt < (changed ? 1000 : 5000)) return; konAt = now;
  if (!KON) { let html = ''; try { html = fs.readFileSync(path.join(DIR, 'public/index.html'), 'utf8'); } catch { } KON = PEREV.create({ html, alias: { ...(loc.aliases || {}), ...(USER.aliases || {}) }, log }); konJ = PEREV.journal(); }
  const t0 = process.hrtime.bigint(), near = [...posts.entries()].filter(([, p]) => now - p.t < 3 * 3600e3).map(([key, p]) => ({ key, ch: p.ch, id: +key.split('/')[1] || 0, t: p.t, seen: p.seen || p.t, text: p.text, dbg: p.dbg }));
  const th = threatChains(), names = new Set(); for (const c of th.list) if (now - c.t1 < 3 * 3600e3) for (const x of c.lines) { const n = x.replace(/^\d{1,2}:\d\d\s*/, ''); if (isThPlace(n)) names.add(n); }   // що потрапляє в «Найчастіше згадувані місця»
  const fresh = konJ.note(prKon(KON.check({ now, evs: evs.map(e => ({ ...e, mem: memOf.get(e) })), posts: near, rowTime: (hm, t) => itemTime(t, +hm.slice(0, 2), +hm.slice(3, 5)), main: th.prim || undefined, names, areas: Object.fromEntries(HROMS.filter(h => h.lines).map(h => [h.key, h.lines])),
    pending: (p, x) => (p.dbg || []).some(d => d[0].includes(x) && /^шукаю/.test(d[1])) }), evs), now);   // назву ще шукають у базі
  konTell(fresh, now);
  konMs = Number(process.hrtime.bigint() - t0) / 1e6;
}
// Повідомити власника в його «Збережені» (лише йому, лише якщо в perevirka.json telegram: true): один вид помилки — не частіше разу на годину, до 8 на добу
let KON_TG = (() => { try { return require('./perevirka.json').telegram === true; } catch { return false; } })(), konSent = [], konT0 = Date.now();   // перші 3 хв після запуску мовчимо: база місць і дописи ще завантажуються
function konTell(list, now, on = KON_TG) {
  if (!on || now - konT0 < 180000) return; while (konSent.length && now - konSent[0].t > 24 * 3600e3) konSent.shift();
  for (const x of list) { if (x.sev < 2 || konSent.length >= 8 || konSent.some(s => s.code === x.code && now - s.t < 3600e3)) continue; konSent.push({ code: x.code, t: now });
    FEED.queue.push({ msg: `#перевірка_карти · ${PEREV.TITLE[x.code] || x.code}${x.num ? ' · №' + x.num : ''}\n${new Date(x.t0).toLocaleString('uk-UA', { timeZone: TZ })}\n\n${x.why}\n${String(x.id || '').includes('/') && !String(x.id).startsWith(ZCH + '/') ? 'Допис: t.me/' + String(x.id).split('#')[0] : ''}`.trim() }); feedDirty = true; }
}
const konState = () => konJ ? { ...konJ.state(), ms: +konMs.toFixed(1) } : { off: true };
function konHtml() {
  const s = konState(); if (s.off) return '<p>Перевіряльник: ще не запускався</p>'; const T = PEREV.TITLE, hm = t => new Date(t).toLocaleTimeString('uk-UA', { timeZone: TZ, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const row = x => `<div class="l"><span>${hm(x.t0)} · ${esc(T[x.code] || x.code)}${x.num ? ' · №' + x.num : ''}</span><span>${esc(x.why)} · тривало ${Math.round((x.t1 - x.t0) / 1000)} с</span></div>`;
  return `<div class="p" id="perevirka"><b>Перевіряльник</b>: карта ${s.now.length ? '<span class="bad">розходиться з каналом: ' + s.now.length + '</span>' : '<span style="color:#3ddc84">збігається з каналом</span>'} · перевірок ${s.runs}, остання о ${hm(s.last)} (${s.ms} мс)${s.log.length ? '<br>Від запуску: ' + Object.entries(s.n).map(([k, v]) => esc(T[k] || k) + ' ' + v).join(', ') + s.log.slice(0, 25).map(row).join('') : '<br>Від запуску помилок не знайдено.'}</div>`;
}
bump = refreshEvents;
setInterval(refreshEvents, 1000);
// «Я тут»: сторінка чекає ping до 50 с, служба застосунку — будь-який рядок до 75 с (їй вистачає порожнього коментаря раз на 40 с)
let pingN = 0; setInterval(() => { pingN++; for (const res of streams) if (!res.zApp) sseWrite(res, 'event: ping\ndata: 1\n\n'); else if (pingN % 2) sseWrite(res, ':\n\n'); }, 20000);
// Скільки людей зараз дивиться карту. Сторінка кожні 15 с питає /api/status і називає випадковий номер свого браузера (?v=), але лише поки карта на екрані:
// дві вкладки одного браузера мають один номер — це одна людина; закрита чи згорнута сторінка перестає називатись і за 45 с зникає з лічби.
// Потоки (streams) для цього не годяться: їх тримають і фонова служба застосунку, і забуті вкладки. Номери ніде не зберігаються.
const ONL = new Map(), ONL_MS = 45000, ONL_WARM = 20000; let onl0 = 0;
function onlineSeen(q, ip, ua, now = Date.now()) {
  if (q.has('h')) return;   // карта згорнута або це разовий запит з налаштувань
  let k = q.get('v');
  if (k == null) { if (!/^Mozilla/.test(ua) || /bot/i.test(ua)) return; k = 'old:' + ip + '|' + ua; }   // сторінка, відкрита ще до появи номерів: приблизно, за адресою й типом телефона
  else if (!/^[a-f0-9]{16}$/.test(k)) return;
  const o = ONL.get(k); if (o) { o.t = now; return; }
  if (ONL.size >= 5000) return;
  let n = 0; for (const x of ONL.values()) if (x.ip === ip && ++n >= 200) return;   // вигаданими номерами з однієї адреси лічильник не накрутити; межа та сама, що й для потоків
  if (!onl0) onl0 = now;
  ONL.set(k, { t: now, ip });
}
// null — сервер щойно запустився, і ще не всі відкриті сторінки встигли озватись: краще нічого, ніж «1 онлайн»
function onlineN(now = Date.now()) {
  for (const [k, x] of ONL) if (now - x.t > ONL_MS) ONL.delete(k);
  return onl0 && now - onl0 >= ONL_WARM ? ONL.size : null;
}
// ---------- Числа лише для адміна: застосунки на зв'язку і найбільше за день та за весь час ----------
// Файл onlain.js. Копія максимумів — у «Збережених» Telegram, як і решта кешів, тож перезапуск їх не стирає.
let ONA = null; try { ONA = require('./onlain'); } catch (e) { log('числа для адміна:', e.message); }
const RKFILE = path.join(DIR, 'onlain-rekordy.json'); let REK = ONA && ONA.empty(), rekDirty = false;
// Фонова служба застосунку називає себе «ZagrozyApp/1 Android»; сторінка карти в застосунку — звичайним браузером, тож двічі телефон не рахуємо
const isApp = req => /^ZagrozyApp\//.test(String(req.headers['user-agent'] || ''));
const admNow = now => { let apps = 0; for (const r of streams) if (r.zApp) apps++; return { online: onlineN(now), apps, conns: streams.size }; };
function rekTick(now = Date.now()) { if (ONA && ONA.add(REK, isoDay(now), now, admNow(now))) rekDirty = true; }
// доки не прочитали збережене (стан кешу невідомий), нічого не записуємо: інакше малі числа після перезапуску затерли б справжній максимум
const rekSave = () => { if (!ONA || !rekDirty || !CACHE_STATE[RKFILE]) return null; rekDirty = false; return writeCache(RKFILE, REK); };
if (ONA) {
  CACHE_GET[RKFILE] = () => REK; CACHE_MERGE[RKFILE] = o => { REK = ONA.merge(o, REK); rekDirty = true; };
  readCache(RKFILE, 120000).then(o => { if (o) CACHE_MERGE[RKFILE](o); }).catch(e => log('максимуми: кеш', e.message));
  setInterval(() => { try { rekTick(); } catch (e) { log('максимуми', e.message); } }, 5000);
  setInterval(rekSave, 60000);
}
// Адмін-панель за таємним посиланням (adminka.js): карта та сама, а поверх неї ці числа. Посилання сервер придумує сам і надсилає
// власнику в «Збережені» Telegram; логін і пароль власник придумує при першому вході. Ніде в коді, журналі чи на відкритих сторінках посилання немає.
const AMFILE = path.join(DIR, 'adminka.json');
const admClock = o => t => new Date(t).toLocaleString('uk-UA', { timeZone: TZ, ...o });
let ADMIN = null; try { ADMIN = !ONA ? null : require('./adminka')({ dir: DIR, log, base: () => process.env.RENDER_EXTERNAL_URL || 'https://zagrozy-map.onrender.com',
  teplo: () => TEPLO, save: o => writeCache(AMFILE, o), send: async t => { if (!apiOK()) throw new Error('Telegram не готовий'); await TG.client.sendMessage('me', { message: t, parseMode: false, linkPreview: false }); },
  when: t => admClock({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })(t),
  numbers: () => { const now = Date.now(); rekTick(now); return ONA.cards({ r: REK, cur: admNow(now), day: isoDay(now), clock: admClock({ hour: '2-digit', minute: '2-digit' }), date: admClock({ day: '2-digit', month: '2-digit' }) }); } }); } catch (e) { log('адмін-панель:', e.message); }
// «Файлу немає» перевіряємо ще тричі: нове посилання стерло б логін і пароль, тож помилитися тут не можна
async function admLoad(o, n = 0) {
  if (o === undefined) return; if (o) return ADMIN.load(o); if (!TG.session || !TG.lib) return ADMIN.off();
  if (n >= 3) return ADMIN.load(null);
  setTimeout(async () => { let x = null, k = n + 1; try { x = await cacheGet(AMFILE); } catch { k = n; } admLoad(x, k).catch(e => log('адмін-панель:', e.message)); }, 20000);
}
if (ADMIN) { CACHE_GET[AMFILE] = () => ADMIN.record(); CACHE_MERGE[AMFILE] = o => { admLoad(o).catch(e => log('адмін-панель:', e.message)); };
  readCache(AMFILE, 120000).then(o => admLoad(o)).catch(e => log('адмін-панель:', e.message)); }
// ===================== Правки власника (адмін-панель) =====================
// pravky.js — що змінено, журнал і «Скасувати»; pravky-api.js — дії панелі; тут — як ці зміни лягають на живу карту. Файли карти не змінюються:
// правка лежить поверх них, тож «Скинути» повертає все як було. Збереження — файл і копія у «Збережених» Telegram, як у решти кешів.
const PRFILE = path.join(DIR, 'pravky.json'), LITE = new WeakSet();   // LITE — змінено лише примітку, кількість чи номер: перевіряльник таку ціль звіряє як завжди
const LOC0 = JSON.parse(JSON.stringify(loc)), prNoTG = () => !TG.session || !TG.lib;
let PRAPI = null, prNeed = false, prDirty = false, prBusy = false, prT = 0, prAt = 0, prErr = '', prNone = false, prLast = null, prAskSig = '', prPerSig = '';
const mapTitle = () => PRV.title || loc.title || 'FPV-радар';
const chainOf = post => { try { const c = threatChains().postMap.get(post); return c && c.posts.includes(post) ? c.posts : null; } catch { return null; } };
const prNotViol = k => !!PR && (!!PR.s.pmx[k] || PR.hiddenPost(k) || Object.keys(PR.s.pmx).length > 0 && (chainOf(k) || []).some(q => PR.s.pmx[q]));   // власник сказав, що це не порушення
const peremAdj = r => { const a = PRAPI ? PRAPI.val('perem.adj') : 0; return r && r.n != null && a ? { ...r, n: Math.max(0, r.n + a) } : r; };
// курс, який намалював власник: значок летить саме ним
function kursA(e) { const k = e.kursA, last = e.pts[e.pts.length - 1]; if (!last || k.none || !Array.isArray(k.path)) return null; const rest = k.path.filter((q, i) => i || km(last, { lat: q[0], lon: q[1] }) > 0.05); if (!rest.length) return null;
  return { src: 'admin', path: [[+last.lat.toFixed(5), +last.lon.toFixed(5)], ...rest], conf: null, brg: Math.round(CRS.brg(last, { lat: rest[0][0], lon: rest[0][1] })), ...(k.to ? { toward: k.to } : {}), at: last.t }; }
// Перевіряльник звіряє карту з каналом, а власник має право з каналом не погодитись: про виправлене мовчимо, крім того, що значок стоїть чи летить надто швидко
function prKon(list, evs) { if (!PR) return list; const by = new Map(evs.map(e => [e.id, e])), ownName = n => { const a = MIS.find(n, '', null); return !!a && a.some(x => x.r.own); };
  return list.filter(x => { if (['stoit', 'shvydko', 'chas'].includes(x.code)) return true; const e = by.get(x.id); if (e && e.adm && !LITE.has(e)) return false;
    return ![x.post, ...(x.posts || [])].filter(Boolean).some(q => PR.hiddenPost(q) || !!(PR.ofPost(q) || {}).pts) && !(x.name && (PR.offLine(x.name) || ownName(x.name))); }); }
// перечитати дописи, текст яких для карти змінився (або всі: all — змінились місця)
function prReparse(all) {
  const old = Date.now() - 72 * 3600e3;
  for (const [post, q] of [...posts]) { const raw = q.orig ?? q.text; if (all) q.dirty = true; else if (PR.postText(post, raw, q.t) === q.text) continue; const [ch, id] = post.split('/'); q.dirty = true; ingest(ch, id, q.t, raw, q.via); }
  for (const [post, h] of Object.entries(HIST)) { if (posts.has(post) || h.t < old) continue; const raw = h.orig ?? h.text, text = PR.postText(post, raw, h.t); if (text === h.text) continue; const gone = h.gone;
    histNote(post, { t: h.t, text, ...(text !== raw ? { orig: raw } : {}), ...(text ? parsePost(post, h.t, text) : { tracks: [], dbg: [] }) }); if (gone) HIST[post].gone = gone; if (h.del) HIST[post].del = h.del; }
  thMemo.k = '';
}
function prLoc() {   // ключі local.json, лінія фронту й водосховище: спершу як у файлі, поверх — правки
  for (const k of new Set([...Object.keys(LOC0), ...Object.keys(loc), ...Object.keys(PR.s.loc)])) { const v = Object.hasOwn(PR.s.loc, k) ? PR.s.loc[k] : LOC0[k]; if (v === undefined) delete loc[k]; else loc[k] = JSON.parse(JSON.stringify(v)); }
  const F = PR.s.front; if (loc.front && Array.isArray(loc.front.lines) && Object.keys(F).length) { const lines = [], ids = []; let occ = F.occ && F.occ.pts || loc.front.occ;   // край заливки власник теж може вести сам
    loc.front.lines.forEach((l, i) => { const e = F['l' + i]; if (e && e.del) return; if (e) { lines.push(e.pts); if (occ) occ = PRM.occMove(occ, l, e.pts); } else lines.push(l); ids.push('l' + i); });
    for (const [k, e] of Object.entries(F)) if (k[0] === 'a' && e.pts) { lines.push(e.pts); ids.push(k); }
    Object.assign(loc.front, { lines, ids, ...(occ ? { occ } : {}), ...(typeof F.date === 'string' ? { date: F.date } : {}) }); }
  AMB.clear(); for (const x of loc.ambiguous || []) AMB.add(norm(x));
  if (Array.isArray(loc.reservoir) && loc.reservoir.length > 1) RIVER = [loc.reservoir.map(q => [+q[0], +q[1]])]; RIGHT = rightBank(); FRONT_SEGS = frontSegs();
}
function prSet() {
  const v = PRAPI.val, want = v('channels'); TTL = v('ttl') * 60000; POLL = v('poll') * 1000; cfg.defaultType = v('defType'); Object.assign(SETS, { course: v('course'), time: v('time'), push: v('push') }); KON_TG = v('konTg');
  for (const k of Object.keys(PRDEF.maxA)) MAX_ACTIVE[k] = v('a.' + k); for (const k of Object.keys(PRDEF.vmax)) if (PRM.TYPES[k]) VMAX[k] = v('v.' + k);
  if (NETS) for (const k of ['pomylky', 'khvyli', 'chytannia', 'tysha', 'ryzyk']) { const x = v('n.' + k); NETS.on[k] = x === 'merezha' ? true : x === 'ni' ? false : x; }
  const at = (PR.s.set['ask.at'] || {}).v, ask = { ...askConf, on: v('ask.on'), title: v('ask.title'), body: v('ask.body'), hours: v('ask.hours'), push: v('ask.push'), tryvoha: v('ask.tryvoha'), ...(at ? { id: 'adm-' + at, from: new Date(at).toISOString(), again: undefined } : {}) };
  const a1 = JSON.stringify(ask); if (a1 !== prAskSig) { if (prAskSig || Object.keys(PR.s.set).some(k => k.startsWith('ask.'))) try { askMake(ask); } catch (e) { log('прохання', e.message); } prAskSig = a1; }
  const per = { ...peremConf, on: v('perem.on'), from: new Date(v('perem.from')).toISOString(), to: new Date(v('perem.to')).toISOString(), pislia: v('perem.pislia') }, p1 = JSON.stringify(per);
  if (p1 !== prPerSig) { if (prPerSig || Object.keys(PR.s.set).some(k => k.startsWith('perem.'))) try { peremMake(per); peremArch = null; peremSaved = { n: -1, at: 0 }; } catch (e) { log('перемир\'я', e.message); } prPerSig = p1; }
  for (const ch of CHANNELS.slice()) if (!want.includes(ch)) { CHANNELS.splice(CHANNELS.indexOf(ch), 1); for (const k of [...posts.keys()]) if (k.startsWith(ch + '/')) posts.delete(k); delete chStat[ch]; for (const [i, c] of Object.entries(TG.byId || {})) if (c === ch) delete TG.byId[i]; delete TG.ents[ch]; }
  for (const ch of want) if (!CHANNELS.includes(ch)) { CHANNELS.push(ch); if (!POLLING[ch]) pollLoop(ch); prJoin(ch); }
}
async function prJoin(ch) {   // новий канал — і через Telegram, щоб дописи приходили одразу
  if (!TG.ok || !TG.client) return; try { const e = await withTO(TG.client.getEntity(ch), 30000, 'канал ' + ch); if (!CHANNELS.includes(ch)) return; TG.ents[ch] = e; if (TG.byId) TG.byId[String(e.id)] = ch; if (TG.bad) delete TG.bad[ch];
    if (e.left !== false) await TG.client.invoke(new TG.lib.Api.channels.JoinChannel({ channel: e })); } catch (e) { (TG.bad = TG.bad || {})[ch] = e.message; log('Telegram API: канал', ch, '—', e.message); }
}
// ver '' — власник нічого не міняв, сторінці нічого перечитувати
function prView() { const v = PR.view(); if (v.ver === PRV0) v.ver = ''; if (v.ver === PRV.ver) return; PRV = v; const m = `event: pravky\ndata: ${JSON.stringify(v)}\n\n`; for (const r of streams) if (!r.zApp) sseWrite(r, m); }
const prPage = d => !PRV.ver ? d : Buffer.from(String(d).replace('<!--pravky-->', () => `<script>window.__PR=${JSON.stringify(PRV).replace(/</g, '\\u003c')}</script>`));
const misMake = () => { try { MIS = require('./mistsia').create(fs.readFileSync(path.join(__dirname, 'mistsia.csv'), 'utf8'), norm, PR.s.mis); CRS.setPlaces(MIS.course()); } catch (e) { log('місця каналу:', e.message); } };
function prApply(secs, first) {
  const on = (...k) => k.some(x => secs.includes(x) && (!first || Object.keys(PR.s[x]).length));
  const L = on('loc', 'front'); if (L) prLoc(); if (on('loc')) KON = null; if (on('mis')) misMake();
  if (on('bereh') || first) { const b = PR.s.bereh.l; BEREH = b && Array.isArray(b.pts) && b.pts.length > 1 ? b.pts : null; }
  if (on('mis', 'loc', 'usr')) compile(lastG || {}); if (on('mis', 'loc', 'usr', 'off', 'front', 'bereh')) prReparse(true); else if (on('ryadky', 'skip', 'ignore')) prReparse(); if (on('pmx', 'cili', 'skip')) thMemo.k = '';
  if (ZAKR && on('zakr', 'mis')) ZAKR.changed();   // нові підписи до наліпок чи місця в таблиці
  if (on('ukr')) try { ukrMake(PR.s.ukr); } catch (e) { log('укриття громади:', e.message); }
  if (on('set')) prSet(); if (on('ui', 'obj', 'front', 'ukr', 'mis', 'loc')) prView(); if (!first || on('cili', 'own', 'mis', 'loc', 'usr', 'off', 'front', 'bereh', 'ryadky', 'skip', 'ignore', 'set', 'ui')) bump();
}
// Збереження: за півтори секунди після зміни; не вийшло — кожні 20 с, доки не вийде. Панель показує, чи вже збережено
const prSoon = (ms = 1500) => { prDirty = true; clearTimeout(prT); prT = setTimeout(prGo, ms); };
async function prGo() {
  prT = 0; if (prBusy || !prDirty || !PR.ready) return; prBusy = true; prDirty = false; const n = PR.n;
  try {
    if (prNoTG()) writeAtomic(PRFILE, JSON.stringify(PR.record()));
    else {
      if (prNone) { const x = await cacheGet(PRFILE); prNone = false; if (x) { PR.load(x); log('правки: знайдено збережене раніше'); } }   // «файлу немає» перевіряємо ще раз, перш ніж записати новий поверх
      if (!await writeCache(PRFILE, PR.record())) throw new Error('Telegram зараз не відповідає');
    }
    prAt = Date.now(); prErr = ''; if (PR.n === n && !prDirty) prNeed = false;
  } catch (e) { prDirty = true; prErr = e.message; log('правки: ще не збережено —', e.message); }
  finally { prBusy = false; if (prDirty && !prT) prT = setTimeout(prGo, prErr ? 20000 : 1500); }
}
const prFlush = () => PR && PR.ready && (prDirty || prBusy) ? writeCache(PRFILE, PR.record()) : null;
// Для панелі: лінія, чернетка (де дрони зупиняються без неї — щоб було що посунути) і куди прилетять FPV для кожної громади
function berehInfo() {
  // куди прилетить: читаємо справжній рядок каналу з назвою громади, тож відповідь та сама, що й на карті
  const t = Date.now(), hh = new Date(t).toLocaleTimeString('uk-UA', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }), seen = new Set(), list = [];
  for (const n of ['Нікополь', ...Object.keys(MIS.regions()), ...HROMS.map(h => h.key)]) { if (seen.has(norm(n)) || /район/i.test(n)) continue; seen.add(norm(n)); let p = null; try { const x = parsePost('proba/0', t, '🔴 Загроза FPV\n🔺 ' + hh + ' ' + n).tracks[0]; p = x && x.pts[0]; } catch { }
    const lab = p && String(p.label).replace(/ — (від ЛБЗ|над водосховищем).*$/, '').replace(/ \(громада\)$/, ''); if (!p || seen.has('=' + lab)) continue; seen.add('=' + lab); const z = p.shore; list.push(z ? { n: lab, lat: z.lat, lon: z.lon, near: z.near, bl: !!z.bl } : { n: lab }); }
  chanCtx.delete('proba'); for (const [k, e] of Object.entries(QLOG)) if (e.posts.includes('proba/0')) { e.posts = e.posts.filter(q => q !== 'proba/0'); if (!e.posts.length) delete QLOG[k]; }
  list.sort((a, b) => (a.lon || 99) - (b.lon || 99));
  return { pts: BEREH || [], def: vodaLine(), list };
}
// Вода біля нашого берега: лінія за 1 км від прибережних місць таблиці в бік середини водосховища. Чернетка для панелі й точка, куди карта ставить «впав в акваторії»
let vodaM = { k: null, v: [] };
function vodaLine() {
  const k = MIS.list, k2 = loc.reservoir; if (vodaM.k === k && vodaM.k2 === k2) return vodaM.v; const def = [];
  const ln = (Array.isArray(loc.reservoir) ? loc.reservoir : []).map(q => ({ lat: +q[0], lon: +q[1] })), L = MIS.list.filter(r => !RIGHT || pip(r, [RIGHT])), v = [];
  for (let i = 1; i < ln.length; i++) { const a = ln[i - 1], b = ln[i], k = Math.max(1, Math.round(km(a, b) / 3)); for (let j = i === 1 ? 0 : 1; j <= k; j++) v.push({ lat: a.lat + (b.lat - a.lat) * j / k, lon: a.lon + (b.lon - a.lon) * j / k }); }
  for (const q of v) { let r = null, d = 12; for (const x of L) { const y = km(q, x); if (y < d) { d = y; r = x; } } if (!r || d < 1.2) continue; const f = 1 / d, p = { lat: +(r.lat + (q.lat - r.lat) * f).toFixed(5), lon: +(r.lon + (q.lon - r.lon) * f).toFixed(5) }, e = def[def.length - 1]; if (!e || km(e, p) > 1.5) def.push(p); }
  vodaM = { k, k2, v: def.map(q => [q.lat, q.lon]) }; return vodaM.v;
}
const PRM = (() => { try { return require('./pravky'); } catch (e) { log('правки:', e.message); return null; } })();
const PRDEF = { channels: CHANNELS.slice(), defType: cfg.defaultType || 'other', poll: POLL / 1000, ttl: TTL / 60000, maxA: { ...MAX_ACTIVE }, vmax: { ...VMAX }, konTg: KON_TG, ask: askConf, askText: (() => { try { return require('./prohannia').TEXT; } catch { return { title: '', body: '' }; } })(), perem: peremConf };
if (PRM) try {
  PR = PRM.create({ now: () => Date.now(), norm, km, maxActive: t => MAX_ACTIVE[t] || 30, chain: chainOf, extra: () => { const h = k => { const v = PR ? JSON.stringify(PR.s[k]) : '{}'; return v === '{}' ? '' : crypto.createHash('sha1').update(v).digest('hex').slice(0, 8); }; return { vf: h('front'), vu: h('ukr'), vm: h('mis') + h('loc'), ...(PR && (PR.s.set['teplo.vsim'] || {}).v === true ? { tp: (PR.s.set['teplo.at'] || {}).v || 1 } : {}) }; }, changed: (s, first) => prApply(s, first), save: () => { prNeed = true; prSoon(); }, saveLater: () => { if (!prT) prSoon(60000); } }); PRV = PR.view(); PRV0 = PRV.ver; PRV.ver = '';
  const text = f => fs.readFileSync(path.join(__dirname, f), 'utf8'); let misB = null, ukrB = null;
  PRAPI = require('./pravky-api')({ PR, zakr: () => ZAKR, now: () => Date.now(), norm, km, log, posts, loc, LOC0, def: PRDEF, nets: NETS && { ...NETS.on }, HIST: () => HIST, EVLOG: () => EVLOG, SUBS: () => SUBS, USER: () => USER, QLOG: () => QLOG, GZ: () => GZ, MIS: () => MIS, UKRT: () => UKRT,
    misBase: () => misB || (misB = require('./mistsia').create(text('mistsia.csv'), norm).list), ukrBase: () => ukrB || (ukrB = require('./ukryttia').read(text('ukryttia.csv')).list), resolved: userResolved, townAt, bereh: berehInfo, sha: x => crypto.createHash('sha1').update(x).digest('hex'),
    nearName: q => { const n = q && isFinite(q.lat) && isFinite(q.lon) ? nearName({ lat: +q.lat, lon: +q.lon }) : null; return n ? 'біля: ' + n : 'місце на карті'; }, hm: t => new Date(t).toLocaleTimeString('uk-UA', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }),
    preview: tx => { const t0 = Date.now(); try { return parsePost('proba/0', t0, tx); } finally { chanCtx.delete('proba'); for (const [k, e] of Object.entries(QLOG)) if (e.posts.includes('proba/0')) { e.posts = e.posts.filter(q => q !== 'proba/0'); if (!e.posts.length) delete QLOG[k]; } } },
    tryLoc: (k, v) => { const was = loc[k]; loc[k] = JSON.parse(JSON.stringify(v)); try { compile(lastG || {}); } catch (e) { loc[k] = was; if (was === undefined) delete loc[k]; compile(lastG || {}); throw PRM.err('Карта не змогла прочитати такий словник: ' + String(e.message).slice(0, 120)); } },
    saved: () => ({ ok: !prNeed, at: prAt, err: prNeed ? prErr : '', disk: prNoTG() }), chans: () => CHANNELS.map(c => ({ ch: c, ...(chStat[c] || {}), api: apiOKch(c) })), pushStat: () => ({ ...pushStat }), sendPush, last: x => x === undefined ? prLast : (prLast = x),
    inQuiet: s => { const q = (s.prefs || {}).quiet, hr = +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(Date.now()); return !!(q && q.on && (q.from > q.to ? hr >= q.from || hr < q.to : hr >= q.from && hr < q.to)); },
    active: () => JSON.parse(evCache).filter(e => e.status !== 'ended').map(e => e.id), title0: loc.title || 'FPV-радар', center0: () => ({ lat: DEF.lat, lon: DEF.lon, zoom: loc.zoom || 12 }), pid0: (() => { try { return (text('public/index.html').match(/PID_URL='([^']+)'/) || [])[1] || ''; } catch { return ''; } })(),
    rzEnd: (() => { try { return Date.parse((text('public/index.html').match(/20\d\d-\d\d-\d\dT\d\d:\d\d\+0\d:00/) || [])[0]) || 0; } catch { return 0; } })(),
    perem: () => { if (!PEREM) return { off: true, list: [] }; const r = peremAdj(PEREM.full()); return { ...r, list: (r.list || []).map(x => ({ ...x, id: PEREM.channel + '/' + x.id })) }; }, permOff: () => Object.keys(PR.s.pmx).map(k => ({ id: k, n: HIST[k] ? String(HIST[k].orig ?? HIST[k].text).split('\n').slice(0, 2).join(' · ') : k })) });
  CACHE_GET[PRFILE] = () => PR.record(); CACHE_MERGE[PRFILE] = o => PR.load(o);
  readCache(PRFILE, 120000).then(o => { if (o === undefined) return; prNone = o === null && !prNoTG(); PR.load(o); log('правки власника:', o ? PR.n : 'немає'); }).catch(e => log('правки:', e.message));
  setInterval(() => { try { if (PR.ready) prView(); } catch (e) { log('правки', e.message); } }, 5000); setInterval(() => { try { PR.tidy(); } catch { } }, 3600e3);
} catch (e) { log('правки:', e.message); PR = PRAPI = null; }
// Закритий чат: підрахунки (лише назви й числа) — окремим кешем, вибір чату й підписи до наліпок — у правках власника
const ZFILE = path.join(DIR, 'zakryti.json'); let zDirty = false;
if (ZKM && PR) try {
  ZAKR = ZKM.create({ pokaz: true, seal: (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'pechatka.json'), 'utf8')); } catch { return null; } })(), canPut: () => PR.ready, now: () => Date.now(), tg: () => TG, cfg: () => PR.s.zakr, put: (L, what) => PR.commit(L.map(([k, v]) => ['zakr', k, v]), what), rows: () => MIS.list || [], norm, makeRe, typeOf, countOf, km, log,
    hm: t => new Date(t).toLocaleTimeString('uk-UA', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }), save: () => { zDirty = true; },
    emit: ({ set, del }) => { let c = false; for (const id of del) if (posts.delete(ZCH + '/' + id)) c = true; for (const [id, t, text] of set) if (ingest(ZCH, id, t, text, 'api')) c = true; if (c) bump(); },
    send: async t => { if (!apiOK()) throw new Error('Telegram не готовий'); await TG.client.sendMessage('me', { message: t, parseMode: false, linkPreview: false }); } });
  CACHE_GET[ZFILE] = () => ZAKR.record(); CACHE_MERGE[ZFILE] = o => ZAKR.load(o || null); readCache(ZFILE, 120000).then(o => ZAKR.load(o)).catch(e => log('закритий чат:', e.message));
  setInterval(() => { if (zDirty) { zDirty = false; writeCache(ZFILE, ZAKR.record()); } }, 10 * 60000);
} catch (e) { log('закритий чат:', e.message); ZAKR = null; }
if (ADMIN && PRAPI) ADMIN.actions({ act: PRAPI.act, nejronka: (req, res) => handleNejronka(req, res, new URL(req.url, 'http://x'), true) });
function health() {
  const now = Date.now();
  const bad = CHANNELS.filter(c => apiOKch(c) ? false : (!chStat[c] || !chStat[c].ok || now - chStat[c].at > 90000));   // канал без API читається лише через сайт — і сайт теж має бути живим
  return { ok: CHANNELS.length > 0 && bad.length === 0, bad };
}
// Безкоштовний Render засинає без відвідувачів; сервер сам «відвідує» себе кожні 10 хв (вимкнути: "keepAlive": false).
if (process.env.RENDER_EXTERNAL_URL && cfg.keepAlive !== false)
  setInterval(() => fetch(process.env.RENDER_EXTERNAL_URL + '/healthz').catch(() => { }), 10 * 60000);
// ---------- Офіційні тривоги України (окремий шар, alarms.js) ----------
let ALM; try { ALM = require('./alarms').create({ env: process.env, regions: require('./alarm-regions.json'), fetch: (...a) => fetch(...a), log, ua: UA }); ALM.start(); }
catch (e) { log('офіційні тривоги: шар не запустився —', e.message); ALM = { ok: () => false, stat: () => 'шар не запустився', view: () => ({ ver: 0, age: null, last: null, why: 'err', src: '', paint: [], list: [], unk: [] }) }; }   // решта карти працює й без нього
let UKRT; const ukrMake = ed => { UKRT = require('./ukryttia').create({ file: path.join(DIR, 'ukryttia.csv'), log, ed }); };
try { ukrMake(); }
catch (e) { log('укриття громади: список не завантажився —', e.message); UKRT = { err: 'список не завантажився', bad: [], list: [], stat: () => 'список не завантажився', view: () => ({ ver: '', src: [], list: [] }) }; }
// MANIFEST залежить від назви карти, яку власник може змінити
const TILES = loc.tiles || { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '© OpenStreetMap', dark: true };
const MANIFEST = () => JSON.stringify({ name: mapTitle() + ' · карта загроз', short_name: PRV.title || loc.title || 'Загрози', start_url: '/', display: 'standalone',
  background_color: '#07080c', theme_color: '#07080c', lang: 'uk', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] });
const SW = `const C='shell-v4',KEEP=['/','/manifest.webmanifest','/icon-192.png','/icon-512.png','/apple-touch-icon.png'];
self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch{d={title:'Загроза',body:e.data&&e.data.text()}}
e.waitUntil(self.registration.showNotification(d.title||'Загроза',{body:d.body||'',...(d.tag?{tag:d.tag,renotify:!d.quiet}:{}),...(d.quiet?{silent:true}:{}),requireInteraction:!!d.urgent,icon:'/icon-192.png',badge:'/icon-192.png',data:{url:d.url||'/'}}).then(()=>d.quiet?0:self.registration.getNotifications().then(l=>l.forEach(n=>{if(/^prohannia/.test(n.tag))n.close()})).catch(()=>{})))});
self.addEventListener('notificationclick',e=>{e.notification.close();const u=(e.notification.data&&e.notification.data.url)||'/';
e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if('focus' in c){c.postMessage({open:u});return c.focus()}}return clients.openWindow(u)}))});
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(['/'])))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin!==location.origin||u.pathname.startsWith('/api/'))return;
if(!KEEP.includes(u.pathname)||e.request.method!=='GET')return;
const key=u.pathname;
e.respondWith(new Promise(res=>{let done=false;const give=r=>{if(!done&&r){done=true;res(r)}};
const fromCache=()=>caches.match(key,{ignoreSearch:true});
const t=setTimeout(()=>fromCache().then(give),4000);
fetch(e.request).then(r=>{clearTimeout(t);if(r.ok){const c=r.clone();e.waitUntil(caches.open(C).then(x=>x.put(key,c)))}give(r)}).catch(()=>{clearTimeout(t);fromCache().then(c=>{if(c)give(c);else if(!done){done=true;res(new Response('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><body style="background:#0b0f17;color:#e8ecf3;font:18px system-ui;padding:24px"><h2>Немає зв’язку</h2><p>Карта ще не збережена на цьому пристрої. Під час тривоги — в укриття.</p><p><a href="tel:112" style="color:#7fd1ff">112</a></p><button onclick="location.reload()">Спробувати ще раз</button>',{status:503,headers:{'content-type':'text/html; charset=utf-8'}}))}})})}))});`;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function debugPage() {
  const list = [...posts.entries()].sort((a, b) => b[1].t - a[1].t).slice(0, 40);
  const st = Object.entries(chStat).map(([c, s]) => `<p><b>@${esc(c)}</b>: ${s.ok ? 'OK, повідомлень: ' + s.posts : 'ПОМИЛКА: ' + esc(s.err)} · ${new Date(s.at).toLocaleTimeString('uk-UA', { timeZone: TZ })}</p>`).join('');
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Що розпізнано</title>
<style>body{font:14px system-ui;background:#0e0e14;color:#ececf4;margin:0;padding:12px}.p{background:#1a1a24;border-radius:10px;padding:10px;margin:10px 0}
.l{display:flex;gap:8px;padding:3px 0;border-bottom:1px solid #26263a}.l span:first-child{flex:1;white-space:pre-wrap}.l span:last-child{flex:1;color:#9ad}
.bad{color:#ff6b81!important}a{color:#9ad}</style><h3>Що розпізнано</h3>
<p>Версія сервера: <b>${VERSION}</b> · Telegram API: ${apiOK() ? '<b style="color:#3ddc84">підключено</b>' : '<span class="bad">не працює</span> — ' + esc(TG.err || 'запуск…') + ' (<a href="login">вхід</a>)'} · зараз ${new Date().toLocaleTimeString('uk-UA', { timeZone: TZ })}</p>
<p>Журнал дописів: <a href="api/history?h=2">за 2 год</a> · <a href="api/history?h=24">за добу</a> · <a href="api/history?h=72">за 3 доби</a> (${Object.keys(HIST).length} дописів)</p>
<p>База OSM: ${gzInfo.places} н.п., ${gzInfo.streets} вулиць, ${gzInfo.pois} об'єктів${gzInfo.err ? ' · помилка: ' + esc(gzInfo.err) : ''}</p>
<p>Межі громад: ${gzInfo.hroms || 0} з ${HROMS.length}${gzInfo.bndErr ? ' · помилка: ' + esc(gzInfo.bndErr) : ''} · Лінія водосховища: ${esc(gzInfo.river || 'немає')}</p>
<p>Додаткові бази: GeoNames ${xInfo.geonames ? xInfo.geonames.places + ' н.п., ' + xInfo.geonames.pois + " об'єктів" : '—'}${xInfo.err.geonames ? ' <span class="bad">(' + esc(xInfo.err.geonames) + ')</span>' : ''} · Wikidata ${xInfo.wikidata ? xInfo.wikidata.places + ' н.п., ' + xInfo.wikidata.pois + " об'єктів" : '—'}${xInfo.err.wikidata ? ' <span class="bad">(' + esc(xInfo.err.wikidata) + ')</span>' : ''}</p>
<p>Навчання: ${Object.keys(LEARN.names).length} підтверджених назв · ${Object.values(LEARN.trans).reduce((a, t) => a + Object.keys(t).length, 0)} переходів · ${Object.keys(LEARN.auto || {}).length} автоточок</p>
<p>Нейромережа курсу: ${esc(courseStat())}</p>
${konHtml()}
<p>Сповіщення: ${Object.keys(SUBS).length} підписок, надіслано ${pushStat.sent}${pushStat.err ? ' · <span class="bad">' + esc(pushStat.err) + '</span>' : ''}</p>
<p>Карта Visicom: ${!VKEY ? 'ключ не додано (VISICOM_KEY)' : vtStat.ok === false ? '<span class="bad">ключ не має доступу до «Visicom Tiles» (' + esc(vtStat.err) + ')</span>' : vtStat.n ? 'працює, тайлів ' + vtStat.n : 'ще не завантажувалась'}${vtStat.err && vtStat.ok !== false ? ' · ' + esc(vtStat.err) : ''}</p>
<p>Офіційні тривоги: ${ALM.ok() ? esc(ALM.stat()) : '<span class="bad">' + esc(ALM.stat()) + '</span>'}</p>
<p>Місця каналу (mistsia.csv): ${MIS.list.length}${MIS.bad.length || !MIS.list.length ? ' <span class="bad">не прочитано рядків: ' + MIS.bad.length + ' ' + esc(MIS.bad.slice(0, 20).map(b => b.row + ' ' + b.a + ' — ' + b.why).join('; ')) + '</span>' : ''}</p>
<p>Укриття громади (ukryttia.csv): ${UKRT.err || UKRT.bad.length ? '<span class="bad">' + esc(UKRT.stat()) + '</span>' : esc(UKRT.stat())}</p>
<p>Відеоперехоплення: ${VKEY_VIDEO ? 'ключ є' : 'ключ VIDEO_KEY не додано'} · отримано точок ${vidStat.n}${vidStat.last ? ', остання о ' + new Date(vidStat.last).toLocaleTimeString('uk-UA', { timeZone: TZ }) : ''}${vidStat.err ? ' · <span class="bad">' + esc(vidStat.err) + '</span>' : ''}</p>
<p>Пошук назв: ${VKEY ? 'Visicom — сьогодні запитів ' + vStat.n + ', знайдено всього ' + vStat.ok + (vStat.err ? ' · <span class="bad">помилка: ' + esc(vStat.err) + '</span>' : '') : 'Nominatim (ключ Visicom не додано)'}</p>${gzInfo.streets < 100 || !gzInfo.hroms ? '<p class="bad">База OSM неповна — <a href="osm">завантажити через телефон</a></p>' : ''}${CHANNELS.length ? st : '<p class="bad">У channels.json не вказано канал.</p>'}
<p>Відгуки бета-тесту: отримано ${FEED.n}${FEED.queue.length ? ', <span class="bad">ще не доставлено в Telegram: ' + FEED.queue.length + '</span>' : ''} (приходять у «Збережені» з позначкою #відгук_карта) · прохання оцінити карту: ${ASK.stat().on ? 'увімкнено, сповіщень надіслано ' + ASK.stat().sent + (ASK.stat().wait ? ' (чекають: ціль поруч ' + ASK.stat().wait.near + ', тихі години ' + ASK.stat().wait.quiet + ', підписались пізніше ' + ASK.stat().wait.later + ')' : '') : 'вимкнено'}${VIT.stat().live ? vitSay(VIT.stat()) + ': надіслано ' + VIT.stat().sent + ', служби сповіщень прийняли ' + VIT.stat().ok + (VIT.stat().wait ? ' (чекають: ціль поруч ' + VIT.stat().wait.near + ', тихі години ' + VIT.stat().wait.quiet + ', підписались пізніше ' + VIT.stat().wait.later + ')' : '') : ''}</p>
<p><a href="points">📋 Невідомі місця → Excel → мої координати</a> · <a href="api/unresolved">список (JSON)</a></p>
${list.map(([k, p]) => `<div class="p"><a${p.ch === ZCH ? '' : ` href="https://t.me/${esc(k)}"`} target="_blank">${p.ch === ZCH ? ZSRC : esc(k)} · ${new Date(p.t).toLocaleString('uk-UA', { timeZone: TZ })}</a> <small style="color:#8e8fa3">· правок побачено: ${p.edits || 0}, остання зміна о ${new Date(p.changed || p.t).toLocaleTimeString('uk-UA', { timeZone: TZ })}</small>
${p.dbg.map(([a, b]) => `<div class="l"><span>${esc(a)}</span><span class="${/НЕ ЗНАЙДЕНО/.test(b) ? 'bad' : ''}">${esc(b)}</span></div>`).join('')}</div>`).join('') || '<p>Поки що немає повідомлень.</p>'}`;
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.webp': 'image/webp' };
const PUB = path.join(DIR, 'public');
const ONE = POT.shared();   // готові відповіді, спільні для всіх відвідувачів
// Файли сторінки — у пам'яті: не читаємо з диска й не стискаємо наново для кожного. Чи файл не змінився, дивимось раз на 5 с
const PFILES = new Map();
function pageFile(f, cb) {
  const x = PFILES.get(f), t = Date.now(); if (x && t >= x.at && t - x.at < 5000) return cb(null, x);
  fs.stat(f, (e, s) => {
    if (e || !s.isFile()) { PFILES.delete(f); return cb(e || new Error('не файл')); }
    const y = PFILES.get(f); if (y && y.m === s.mtimeMs && y.d.length === s.size) { y.at = t; return cb(null, y); }
    fs.readFile(f, (e2, d) => { if (e2) return cb(e2); const z = { at: t, m: s.mtimeMs, d }; PFILES.set(f, z); cb(null, z); });
  });
}
const HANDLE = (req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  const json = o => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
  const JH = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, big = o => POT.send(req, res, JSON.stringify(o), JH);   // великі відповіді — стиснені
  const ref = o => POT.send(req, res, JSON.stringify(o), { ...JH, 'cache-control': 'no-cache' }, { keep: true });   // довідкові: браузер питає «чи змінилось» і не качає вдруге
  // те саме, але одне готове на всіх, хто питає водночас (potik.js, shared); правка власника (PR.n) видна одразу
  const own = PR ? PR.n : 0, one = (key, ver, ms, make, head = JH, opt) => POT.send(req, res, ONE(key, ver + '|' + own, ms, make), head, opt);
  const refOne = (key, ver, ms, make) => one(key, ver, ms, () => JSON.stringify(make()), { ...JH, 'cache-control': 'no-cache' }, { keep: true });
  if (p === '/api/events') {
    if (u.searchParams.get('d') !== '1') return one('events', evVer, 1000, () => evCache);
    const v = u.searchParams.get('v'); if (DLT.fresh(v)) { res.writeHead(204, { 'cache-control': 'no-store' }); return res.end(); } return POT.send(req, res, DLT.since(v), JH);
  }
  if (p === '/api/stream') {
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    res.zApp = isApp(req); res.zD = !res.zApp && u.searchParams.get('d') === '1';
    if (res.zD) res.write(`retry: 3000\nevent: d\nid: ${DLT.ver}\ndata: ${DLT.since(req.headers['last-event-id'] || u.searchParams.get('v'))}\n\n`);   // що пропустила, поки не було зв'язку
    else res.write(`retry: 3000\nevent: events\ndata: ${res.zApp ? APPS.all() : evCache}\n\n`);
    streams.add(res); if (PRV.ver && !res.zApp) res.write(`event: pravky\ndata: ${JSON.stringify(PRV)}\n\n`);
    req.on('close', () => streams.delete(res)); return;
  }
  if (ADMIN && ADMIN.match(p)) { ADMIN.serve(req, res, p, { ip: ipOf(req), readBody, readRaw }).catch(e => { log('адмін-панель:', e.message); try { if (!res.headersSent) res.writeHead(500); res.end(); } catch { } }); return; }
  if (p === '/teplo') {   // теплова карта перемир'я для людей; доки власник не ввімкнув, такої сторінки немає
    const d = TEPLO && ADMIN && TEPLO.open(); if (!d) { res.writeHead(404); return res.end('not found'); }
    return POT.send(req, res, TEPLO.page(d, ADMIN.SRI.maplibre), { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': ADMIN.MAP_CSP.replace("frame-ancestors 'none'", "frame-ancestors 'self'"), 'x-robots-tag': 'noindex' });
  }
  if (p === '/manifest.webmanifest') { res.writeHead(200, { 'content-type': 'application/manifest+json' }); return res.end(MANIFEST()); }
  if (p === '/sw.js') return POT.send(req, res, SW, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' }, { keep: true });
  { const ic = p.slice(1); if (typeof ICONS !== 'undefined' && ICONS[ic]) { res.writeHead(200, { 'content-type': ic.endsWith('.svg') ? 'image/svg+xml' : 'image/png', 'cache-control': 'public, max-age=604800' }); return res.end(Buffer.from(ICONS[ic], 'base64')); } }
  if (p === '/api/alarm') { const a = ALM.view(u.searchParams.get('v')); return a.same ? big(a) : one('alarm', a.ver + '|' + a.why, 1000, () => JSON.stringify(a)); }
  if (p === '/api/ukryttia') { const a = UKRT.view(u.searchParams.get('v')); return a.same ? big(a) : one('ukryttia', a.ver, 60000, () => JSON.stringify(a)); }
  if (p === '/api/river') return refOne('river', '', 10000, () => RIVER);
  if (p === '/api/front') return refOne('front', '', 10000, () => loc.front && Array.isArray(loc.front.lines) ? { date: loc.front.date || '', lines: loc.front.lines, occ: loc.front.occ || null, voda: vodaLine() } : { lines: [] });
  if (p === '/api/pravky') return json(PRV);   // написи, вигляд, оголошення й позначки власника (без секретів: те саме бачить кожна карта)
  if (p === '/api/areas') return refOne('areas', '', 5000, () => HROMS.filter(h => h.lines).map(h => ({ key: h.key, label: h.label, lines: h.lines, centre: h.centre ? [h.centre.lat, h.centre.lon] : null })));
  if (p === '/api/hromadas') return refOne('hromadas', '', 10000, () => HROMS.map(h => ({ name: h.label, centre: h.centre ? h.centre.name : null, boundary: !!h.lines,
    settlements: GZ.places.filter(q => q.hrom === h.key && q.r >= 2).map(q => q.name) })));
  if (p === '/api/places') return refOne('places', '', 10000, () => {   // для прогнозу руху на телефоні: населені пункти й відомі точки (компактно)
    const seen = new Set(), out = [];
    for (const q of [...GZ.points, ...GZ.towns, ...GZ.places.filter(q => q.r >= 3)]) {
      const nm = String(q.name || '').split(',')[0].trim(); if (!nm || q.lat == null) continue;
      const k = norm(nm) + Math.round(q.lat * 50) + ',' + Math.round(q.lon * 50); if (seen.has(k)) continue; seen.add(k);
      out.push([nm, +q.lat.toFixed(5), +q.lon.toFixed(5), q.kind === 'point' ? 1 : q.r || 3]);
    }
    return out;
  });
  if (p === '/api/replay') {   // події за останні h годин (до 72) — для таймлайну, теплової карти, коридорів і підсумку
    const h = Math.max(1, Math.min(72, +(u.searchParams.get('h')) || 24));
    return one('replay' + h, evVer, 5000, () => { const lim = Date.now() - h * 3600e3;
    const L = Object.values(EVLOG).length || logReady() ? Object.values(EVLOG) : JSON.parse(evCache).filter(e => !e.video && !e.nopos && e.pts && e.pts.length);   // перші секунди після запуску журнал іще вантажиться: показуємо хоч те, що на карті
    return JSON.stringify(L.filter(e => e.t >= lim && !(PR && PR.hiddenRec(e))).sort((a, b) => a.t - b.t).map(endPub)); });
  }
  if (p === '/api/threats') {   // справжні загрози (нитки каналу) за h годин — для підсумку
    const h = Math.max(1, Math.min(72, +(u.searchParams.get('h')) || 24));
    return one('threats' + h, evVer + '|' + hVer, 5000, () => { const lim = Date.now() - h * 3600e3, th = threatChains();
    const own = Object.values(EVLOG).filter(e => e.t >= lim && /^admin\//.test(e.id) && !(PR && PR.hiddenRec(e))).map(e => ({ type: e.type, t0: e.t0, t1: e.t, num: e.num ?? null, end: e.status === 'ended', lat: e.pts[e.pts.length - 1].lat, lon: e.pts[e.pts.length - 1].lon, places: e.pts.map(q => q.label).slice(0, 30) }));   // додані власником
    const ty = c => { const q = PR && c.posts.map(PR.ofPost).find(Boolean); return q && q.type || c.type; };
    return JSON.stringify({ src: th.prim || '', list: own.concat(th.list.filter(c => c.t1 >= lim && !(PR && c.posts.some(PR.hiddenPost)))).map(c => c.places ? c : ({ type: ty(c), t0: c.t0, t1: c.t1, num: c.num, end: c.end, lat: c.pt ? c.pt[2] : null, lon: c.pt ? c.pt[3] : null,
      places: [...c.lines].map(x => x.replace(/^\d{1,2}:\d\d\s*/, '').replace(/^(с|сел|смт|м)\.\s*/, '')).filter(isThPlace).slice(0, 30) })) }); });
  }
  if (p === '/api/days') {   // календар активності: до 60 днів
    const d = Math.max(1, Math.min(60, +(u.searchParams.get('d')) || 35));
    return ref(Object.keys(DAYSTAT).sort().slice(-d).map(k => ({ day: k, n: DAYSTAT[k].n, ty: DAYSTAT[k].ty, h: DAYSTAT[k].h })));
  }
  if (p === '/api/config') return ref({ center: PRV.center ? [PRV.center.lat, PRV.center.lon] : [DEF.lat, DEF.lon], zoom: PRV.center ? PRV.center.zoom : loc.zoom || 12, title: mapTitle(), channels: CHANNELS, tiles: TILES, visicom: !!VKEY && vtStat.ok !== false });
  // Тайли Visicom через наш сервер — ключ не потрапляє в браузер. Кеш у пам'яті + браузер кешує на тиждень.
  const vt = p.match(/^\/vt\/(\d{1,2})\/(\d+)\/(\d+)\.png$/);
  if (vt) {
    if (!VKEY) { res.writeHead(404); return res.end(); }
    const [, z, x, y] = vt, k = z + '/' + x + '/' + y, hit = VTC.get(k);
    // чужі сайти не можуть «позичати» наш ліміт Visicom: лише запити з нашої сторінки і лише тайли нашого району
    const ref = String(req.headers.referer || req.headers.origin || ''); let rh = ''; try { rh = ref ? new URL(ref).host : ''; } catch { }
    const tx = (lon, zz) => Math.floor((lon + 180) / 360 * 2 ** zz), ty = (lat, zz) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** zz); };
    const zz = +z, inReg = zz <= 7 || (+x >= tx(W - 0.6, zz) - 1 && +x <= tx(E + 0.6, zz) + 1 && +y >= ty(N + 0.4, zz) - 1 && +y <= ty(S - 0.4, zz) + 1);
    if ((rh && rh !== req.headers.host) || !inReg || zz > 19) { res.writeHead(403); return res.end(); }
    const appUA = /MapLibre|okhttp|ZagrozyApp/i.test(String(req.headers['user-agent'] || ''));   // рідна карта додатка Android не шле Referer
    if (!rh && !hit && !appUA) { res.writeHead(403); return res.end(); }   // запит без сторінки (curl тощо) — лише з кешу, нових тайлів не тягнемо
    const send = b => { res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'public, max-age=604800' }); res.end(b); };
    if (hit) { VTC.delete(k); VTC.set(k, hit); return send(hit); }
    { const d = new Date().toISOString().slice(0, 10); if (vtStat.day !== d) { vtStat.day = d; vtStat.today = 0; }
      const ip = ipOf(req); if (vtStat.ipDay !== d || !vtStat.ip) { vtStat.ipDay = d; vtStat.ip = new Map(); } const m = vtStat.ip; const n = (m.get(ip) || 0) + 1; m.set(ip, n); if (m.size > 50000) m.clear();
      if (n > 1500 || ++vtStat.today > 30000) { res.writeHead(503); return res.end(); } }   // денні межі нових тайлів: на адресу й загалом — щоб один не вичерпав ключ для всіх
    fetch('https://tms' + (1 + (+x + +y) % 3) + '.visicom.ua/2.0.0/planet3/base/' + k + '.png?key=' + encodeURIComponent(VKEY), { headers: { 'user-agent': UA, referer: 'https://' + (req.headers.host || 'localhost') + '/' }, signal: AbortSignal.timeout(15000) })
      .then(async r => { if (!r.ok) { vtStat.err = 'HTTP ' + r.status; if (r.status === 401 || r.status === 403) vtStat.ok = false; res.writeHead(r.status === 404 ? 404 : 502); return res.end(); }
        const b = Buffer.from(await r.arrayBuffer()); vtStat.ok = true; vtStat.n++; VTC.set(k, b); if (VTC.size > 1500) VTC.delete(VTC.keys().next().value); send(b); })
      .catch(e => { vtStat.err = e.message; res.writeHead(502); res.end(); });
    return;
  }
  if (p === '/api/status') {
    onlineSeen(u.searchParams, ipOf(req), String(req.headers['user-agent'] || '').slice(0, 300));
    const stOf = online => ({ version: PAGE_VERSION, channels: CHANNELS, health: health(), online, ask: ASK.view(), vit: vitView(), peremyrya: peremAdj(PEREM ? PEREM.view() : null), pravky: PRV.ver }), onl = PRV.online ? onlineN() : null;
    if (!u.searchParams.has('k')) return big({ ...stOf(onl), server: VERSION, api: { ok: apiOK(), err: TG.err }, now: Date.now(), dod: ZAKR ? ZAKR.mini() : null, chStat, gz: gzInfo, geoQueue: gq.size });
    // відкрита сторінка питає раз на 15 с: e — відбиток того, що вона вже має; нічого нового — порожня відповідь
    const x = ONE('status', onl + '|' + PRV.ver + '|' + own, 1000, () => JSON.stringify(stOf(onl))), e = x.e || (x.e = crypto.createHash('sha1').update(x.body).digest('base64url').slice(0, 10));
    if (u.searchParams.get('e') === e) { res.writeHead(204, { 'cache-control': 'no-store' }); return res.end(); }
    return POT.send(req, res, x.body.slice(0, -1) + ',"now":' + Date.now() + ',"e":"' + e + '"}', JH);
  }
  if (p === '/api/unresolved') {
    const c = {}; for (const x of posts.values()) for (const n of x.unres) c[n] = (c[n] || 0) + 1;
    return json(Object.entries(c).sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })));
  }
  if (p === '/login') { handleLogin(req, res); return; }
  if (p === '/osm') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(importPage()); }
  if (p === '/api/osm-upload') { handleUpload(req, res); return; }
  if (p === '/api/ext/video') { handleVideo(req, res); return; }
  if (p === '/api/ext/unknown' || p === '/api/ext/points') {   // для помічника «Штурмана»: невідомі місця і додавання точок
    (async () => {
      const out = (o, c = 200) => { res.writeHead(c, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
      try {
        const b = req.method === 'POST' ? JSON.parse(await readRaw(req, 2e5) || '{}') : { key: req.headers['x-key'] || u.searchParams.get('key') };   // ключ краще в заголовку x-key — адреса потрапляє в журнали
        if (!VKEY_VIDEO || b.key !== VKEY_VIDEO) return out({ ok: false, err: 'невірний ключ (VIDEO_KEY)' }, 403);
        if (p === '/api/ext/unknown') return out({ ok: true, items: Object.values(QLOG).filter(e => !userResolved(e) && Date.now() - e.last < 30 * 864e5)
          .sort((a, c) => c.posts.length - a.posts.length).slice(0, 80)
          .map(e => ({ name: e.name, status: e.status, place: e.place || e.town || '', hromada: e.hromada || '', near: e.between || '', ll: e.ll || null, count: e.posts.length, guess: e.guess || '' })) });
        let n = 0;
        for (const x of (b.points || []).slice(0, 50)) {
          const ll = [+x.lat, +x.lon]; if (!x.name || !inRegion({ lat: ll[0], lon: ll[1] })) continue;
          const tw = townAt(ll) || '', main = mainName(String(x.name).slice(0, 60));
          USER.points[tw ? main + ' | ' + tw : main] = [+ll[0].toFixed(6), +ll[1].toFixed(6)]; n++;
        }
        if (n) { writeCache(UFILE, USER); for (const k of Object.keys(QLOG)) if (userResolved(QLOG[k])) delete QLOG[k]; compile(lastG || {}); for (const q of posts.values()) q.dirty = true; }
        out({ ok: true, added: n });
      } catch (e) { out({ ok: false, err: e.message }); }
    })();
    return;
  }
  if (p.startsWith('/api/push/')) { handlePush(req, res, p); return; }
  if (p === '/api/feedback') { handleFeedback(req, res); return; }
  if (p === '/points') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(pointsPage()); }
  if (p === '/api/points-upload') { handlePointsUpload(req, res); return; }
  if (p === '/api/history') {   // журнал дописів: ?h=2 — за останні 2 години (до 72)
    const h = Math.min(72, Math.max(1, +(u.searchParams.get('h') || 24))), lim = Date.now() - h * 3600e3;
    return big(Object.entries(HIST).filter(([, v]) => v.t >= lim).sort((a, b) => b[1].t - a[1].t).map(([k, v]) => ({ post: k, time: new Date(v.t).toLocaleString('uk-UA', { timeZone: TZ }), ...v })));
  }
  if (p === '/found.xlsx') { const b = buildFoundXlsx(); res.writeHead(200, { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': "attachment; filename*=UTF-8''" + encodeURIComponent('Знайдене автоматично ' + new Date().toISOString().slice(0, 10) + '.xlsx'), 'cache-control': 'no-store' }); return res.end(b); }
  if (p === '/unknown.xlsx') { const b = buildXlsx(); res.writeHead(200, { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'content-disposition': "attachment; filename*=UTF-8''" + encodeURIComponent('Невідомі місця ' + new Date().toISOString().slice(0, 10) + '.xlsx'), 'cache-control': 'no-store' }); return res.end(b); }
  if (p === '/nejronka') { handleNejronka(req, res, u); return; }
  if (p === '/api/nejronka') return big({ stat: cModel && cModel.stat, trustG: cModel && cModel.trustG, lo: CRS.pctRule(cModel), live: courseLive(), hist: CHIST, log: CLOG.slice(0, 100), n: Object.keys(CSMP).length, bad: Object.keys(CBAD).length });
  if (p === '/api/perevirka') return json(konState());
  if (p === '/api/peremyrya') { const r = PEREM ? peremAdj(PEREM.full()) : { off: true }; return json(peremPub(r.off && peremArch ? { ...peremArch, off: true, arkhiv: true } : r)); }
  if (p === '/api/merezhi') return ref(NETS ? { ...NETS.state(), on: NETS.on, ...(u.searchParams.has('stat') ? { stats: NETS.stats() } : {}) } : { off: true });
  if (p === '/merezhi') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(NETS ? require('./nets/storinka')(NETS.stats()) : 'вимкнено'); }
  if (p === '/debug') return POT.send(req, res, debugPage(), { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  if (p === '/healthz') { res.writeHead(200); return res.end('ok'); }
  if (p === '/old') {   // попередня карта на Leaflet — запасна, на час переходу
    let html = typeof OLD_HTML !== 'undefined' ? OLD_HTML : null; if (!html) try { html = fs.readFileSync(path.join(DIR, 'public', 'old.html'), 'utf8'); } catch { html = 'немає public/old.html'; }
    return POT.send(req, res, html, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }, { keep: true });
  }
  if (p === '/gl') {   // тестова карта на MapLibre GL (як у ЗСУ HUB): /gl
    let html = typeof GL_HTML !== 'undefined' ? GL_HTML : null; if (!html) try { html = fs.readFileSync(path.join(DIR, 'public', 'gl.html'), 'utf8'); } catch { html = 'немає public/gl.html'; }
    return POT.send(req, res, html, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }, { keep: true });
  }
  let dp; try { dp = decodeURIComponent(p); } catch { res.writeHead(404); return res.end('not found'); }   // зіпсоване кодування адреси — 404, а не помилка в журналі
  const f = path.join(PUB, p === '/' ? 'index.html' : path.normalize(dp));
  if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  if (/\.(png|webp)$/.test(f)) return fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end('not found'); }
    // іконки телефон кешує на тиждень; плитки рельєфу для 3D мають версію в адресі, тож він качає кожну раз
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': /\.webp$/.test(f) ? 'public, max-age=31536000, immutable' : 'public, max-age=604800' }); res.end(d);
  });
  pageFile(f, (e, x) => {
    if (e) { res.writeHead(404); return res.end('not found'); }
    const img = /\.svg$/.test(f) || path.basename(f) === 'alarm-geo.json';   // іконки й межі для шару тривог (в адресі меж — їхня версія) телефон кешує на тиждень; сторінку — завжди свіжу
    const h = { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': img ? 'public, max-age=604800' : 'no-cache' }, page = f === path.join(PUB, 'index.html');
    POT.send(req, res, ONE('f:' + f, x.m + '|' + x.d.length + (page ? '|' + PRV.ver : ''), 3600e3, () => page ? prPage(x.d) : x.d), h, { keep: true });   // стиснене; телефон, який уже має цей файл, дістає «не змінилось» замість самого файла
  });
};
// ---------- Захист ----------
// Заголовки безпеки для всіх відповідей; обмеження частоти запитів до API з однієї адреси; ліміт потоків «наживо».
const SEC_HDR = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY',
  'permissions-policy': 'geolocation=(self), camera=(), microphone=(), payment=(), usb=(), interest-cohort=()', 'cross-origin-opener-policy': 'same-origin',
  'strict-transport-security': 'max-age=31536000', 'content-security-policy': "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" };
const RATE = new Map(), STRM = new Map(); let STRM_ALL = 0;
// Адреса відвідувача: Render стоїть за Cloudflare, який сам ставить cf-connecting-ip; перший елемент X-Forwarded-For підробляє будь-хто,
// тож беремо останній (його дописав проксі Render), а не перший
const ipOf = req => String(req.headers['cf-connecting-ip'] || req.headers['true-client-ip'] || String(req.headers['x-forwarded-for'] || '').split(',').map(x => x.trim()).filter(Boolean).pop() || req.socket.remoteAddress || '').trim().slice(0, 64);
setInterval(() => { const now = Date.now(); for (const [k, r] of RATE) if (now - r.t > 120000) RATE.delete(k); }, 120000);
function guard(req, res) {
  if (/^\/api\//.test(req.url || '')) res.setHeader('x-content-type-options', 'nosniff'); else for (const k in SEC_HDR) res.setHeader(k, SEC_HDR[k]);   // решта — про сторінки, а не про дані; для запитів раз на 15 с це була половина відповіді
  if ((req.url || '').length > 4096) { res.writeHead(414); res.end(); return false; }
  if (!['GET', 'HEAD', 'POST', 'OPTIONS'].includes(req.method)) { res.writeHead(405, { allow: 'GET, HEAD, POST' }); res.end(); return false; }
  const p = String(req.url || '').split('?')[0], ip = ipOf(req), now = Date.now();
  if (p.startsWith('/api/') && p !== '/api/stream') {
    let r = RATE.get(ip); if (!r || now - r.t > 60000) { r = { n: 0, t: now }; RATE.set(ip, r); }
    if (++r.n > 2000) {   // мобільні оператори ставлять сотні людей за одну адресу — ліміт лише від явного флуду
    res.writeHead(429, { 'retry-after': '30', 'content-type': 'text/plain; charset=utf-8' }); res.end('Забагато запитів — спробуйте за хвилину'); return false; }
  }
  if (p === '/api/stream') {
    const n = STRM.get(ip) || 0;
    if (n >= 200 || STRM_ALL >= 1500) { res.writeHead(429, { 'retry-after': '20' }); res.end(); return false; }   // за однією адресою оператора бувають сотні людей; 1500 × 300 КБ — у межах пам'яті Render
    STRM.set(ip, n + 1); STRM_ALL++;
    req.on('close', () => { const m = (STRM.get(ip) || 1) - 1; if (m > 0) STRM.set(ip, m); else STRM.delete(ip); STRM_ALL = Math.max(0, STRM_ALL - 1); });
  }
  return true;
}
const SRV = http.createServer((req, res) => {
  try { if (!guard(req, res)) return; HANDLE(req, res); }
  catch (e) { log('HTTP', String(req.url).replace(/[\w-]{24,}/g, '…').slice(0, 80), e.message); try { if (!res.headersSent) res.writeHead(500); res.end(); } catch { } }
}).on('error', e => { log('ПОМИЛКА сервера:', e.message, '— зупиняюсь'); process.exit(1); });
const listen = () => { startAt = Date.now(); SRV.listen(process.env.PORT || 3000, () => log('карта: http://localhost:' + (process.env.PORT || 3000))); tgSoon(); };
// остання лінія захисту: помилка в таймері чи обіцянці пишеться в журнал, а карта працює далі
let flushing = false;
process.on('SIGTERM', async () => {   // Render зупиняє/присипляє сервіс — спершу зберегти все знайдене й вивчене
  if (flushing) return; flushing = true; log('зупинка: зберігаю кеші');
  TG.gen = -1;   // зупинити цикл звірки
  setTimeout(() => process.exit(0), 11000);   // що б не сталося — звільнити сесію вчасно
  try { await Promise.race([Promise.allSettled([geoSave(), qSave(), writeCache(LFILE, LEARN), histSave(), rSave(), writeCache(SFILE, SUBS), writeCache(FFILE, FEED), rekSave(), prFlush(), ...(zDirty ? [writeCache(ZFILE, ZAKR.record())] : []),
    // курс (нові перельоти, журнал і очікувані прогнози), мережа часу й допоміжні мережі — раніше перезапуск губив до 10 хв (час — до 6 год)
    ...(cDirty ? [writeCache(CFILE, CACHE_GET[CFILE]())] : []), ...(tDirty ? [writeCache(TFILE, CACHE_GET[TFILE]())] : []), ...(NETS && NETS.dirty ? [writeCache(NETF, NETS.dump())] : [])]), new Promise(r => setTimeout(r, 8000))]); } catch { }   // не більше 8 с — новий процес стартує Telegram через 20 с
  try { if (TG.client) await Promise.race([TG.client.disconnect(), new Promise(r => setTimeout(r, 2000))]); } catch { }
  process.exit(0);
});
process.on('uncaughtException', e => log('ПОМИЛКА', e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : String(e)));
process.on('unhandledRejection', e => log('ПОМИЛКА (async)', e && e.message ? e.message : String(e)));

compile({});
if (process.env.RENDER && process.env.RENDER_EXTERNAL_URL) handover(process.env.RENDER_EXTERNAL_URL).finally(listen); else listen();   // доки не слухаємо порт, людям відповідає попередній сервер
setTimeout(() => loadExtra(false).catch(e => log('дод. бази', e.message)), 3000);   // паралельно з OSM
loadGazetteer(false).catch(e => log(e.message)).then(() => { if (!HROMS.length || HROMS.some(h => !h.centre)) buildHroms(); }).then(() => loadBoundaries(false)).catch(e => log(e.message)).then(() => loadRiver(false)).catch(e => log(e.message));
if (!CHANNELS.length) log('УВАГА: у channels.json не вказано ім\'я каналу');
CHANNELS.forEach((ch, i) => setTimeout(() => pollLoop(ch), 1500 + i * Math.round(POLL / Math.max(1, CHANNELS.length))));
