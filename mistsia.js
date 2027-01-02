'use strict';
// Місця каналу: таблиця mistsia.csv — назви, якими канал пише рядки («🔺 18:49 Острів»), і точка кожного місця (таблиця власника карти, 23.12).
// Рядок допису дорівнює короткій назві з таблиці буква в букву, тож шукаємо його цілком, до будь-якого іншого розпізнавання.
// Щоб додати чи пересунути місце, досить змінити рядок у таблиці (або: node tools/mistsia.js нова-таблиця.xlsx).
const { parseCsv } = require('./ukryttia');
const BOX = { s: 47.2, n: 48.1, w: 33.5, e: 35.5 };   // переплутані широта й довгота чи описка сюди не потраплять
const LAT = { a: 'а', e: 'е', o: 'о', c: 'с', p: 'р', x: 'х', y: 'у', i: 'і' };   // «Cонячний» з латинською C
const tidy = s => String(s ?? '').replace(/\s+/g, ' ').trim().replace(/[a-z](?=[а-яіїєґ])/gi, c => { const r = LAT[c.toLowerCase()]; return !r ? c : c === c.toLowerCase() ? r : r.toUpperCase(); });
const CITY = new Set(['Марганець', 'Покров', 'Червоногригорівка', 'Чортомлик', 'Томаківка', 'Нововоронцовка', 'Апостолове', 'Зеленодольськ', 'Степногірськ', 'Кушугум', 'Малокатеринівка']);   // «місто» на карті: назва загальна, сама точка — орієнтир
const DISTR = new Set(['Новопавлівка, Нікополь', 'Стара частина, Нікополь']);   // райони біля води: старт — навпроти них
const TOWNS = ['Марганець', 'Покров'];
// назва надто загальна («Центр міста» в дописі про Нікополь — не Покров): беремо, лише якщо допис називає саме цю громаду
const STRICT = new Set(['Центр міста']);
// громада з таблиці → громада карти (local.json, hromadas)
const HROM = { 'Нікополь': 'Нікопольська МТГ', 'Червоногр. СТГ': 'Червоногригорівська СТГ' };
// як карта підписувала це місце до таблиці: мережа курсу вчилась на цих назвах, тож вона й далі знає його під старою (course.js, setPlaces)
const OLD = {
  7: "городище, максимівка", 8: "максимівка", 37: "лапинка, нікополь", 47: "трубник-2, нікополь", 49: "влад, нікополь", 62: "княжа вулиця, нікополь",
  69: "нптз, нікополь", 76: "три накати, нікополь", 123: "313-й км", 129: "острів, мар'ївка", 207: "школа №18, лиса гора", 215: "стадіон ім. куценка, нікополь",
  221: "євро меблі, нікополь", 223: "дачі чайка, марганець", 224: "дачі гігант, марганець", 225: "дачі гірник, марганець", 226: "атб борисфен, марганець",
  234: "магазин лиман, нікополь", 236: "кладовище, лиса гора", 240: "ранчо біла підкова, нікополь", 242: "школа №16, лиса гора", 244: "стара гавань, нікополь",
  250: "сади «дніпро», лиса гора", 262: "прат механік, нікополь", 292: "проф ліцей, нікополь", 300: "школа №3, нікополь", 310: "школа №1, нікополь",
  312: "сок колос, нікополь", 324: "ресторан волна, нікополь", 342: "сади «хвиля», сулицьке", 344: "сш №23, сулицьке", 356: "школа №26, нікополь",
  368: "твц-2, приміське", 402: "покровський ліцей, покровське", 406: "8-ма споруда, покров", 414: "покровський кар'єр", 416: "перевізські хутори, гранітне",
  479: "нікопольський пологовий будинок, нікополь", 519: "с. біленьке, мар'ївка", 525: "сел. максимова, максимівка", 528: "довгалівка, лиса гора",
  533: "прохідна труба, нікополь", 576: "марганецька швейна фабрика, марганец", 592: "басанський кар'єр, марганець", 594: "грушівський кар'єр, марганець",
  629: "ревун, червоногригорівка", 647: "сади трубник-2, нікополь", 761: "тов «пмк-2», приміське", 769: "зош №12, марганец", 786: "фабрика стрічка, марганець",
  790: "київський проїзд, марганец", 849: "судоремонтна база, мусіївка",
};
const vill = s => /^(с|сел|смт)\. /.test(s);
// частина села за межами наших громад («Суміжні громади, …, сел. Нововоронцовка, Центр»). «Центр» чи «Вокзал» у звичайному каналі — це не там,
// тож за короткою назвою їх не шукаємо: такі місця знає лише джерело, яке пише саме про це село
const innerOf = p => p[0] === 'Суміжні громади' && p.length > 2 && p.slice(1, -1).reverse().find(vill) || '';
// ту саму частину села називають і російською: «Садибовка», «больница»
const ALSO = [[/івка$/i, 'овка'], [/^лікарня$/i, 'больница'], [/^посьолок$/i, 'посёлок'], [/^пташник$/i, 'птичник'], [/^задвір$/i, 'задвор'],
  [/^вишки$/i, 'вышки'], [/^колхозний двір$/i, 'колхозный двор'], [/^колхозний двір$/i, 'колгоспний двір'], [/^колхозний двір$/i, 'колгоспний двор'], [/^пікарня$/i, 'пекарня'], [/^будинок культури$/i, 'дом культуры'], [/^білі камні$/i, 'белые камни'], [/^білі камні$/i, 'білі камені'],
  [/^базарна площа$/i, 'базарная площадь'], [/^газосховище$/i, 'газохранилище'], [/^кільце$/i, 'кольцо'], [/^мостова$/i, 'мостовая'], [/^нова пошта$/i, 'новая почта'], [/^нове кладовище$/i, 'новое кладбище'], [/^підстанція$/i, 'подстанция'],
  [/^хлібзавод$/i, 'хлебзавод'], [/^щаслива$/i, 'счастливая'], [/^траса$/i, 'трасса'], [/^голлівуд$/i, 'голівуд'], [/^промислова$/i, 'промышленная'], [/^магазин літвінов$/i, 'літвінов'], [/^магазин літвінов$/i, 'литвинов'],
  [/^б\.\s*хмельницького$/i, 'хмельницького'], [/^к\.\s*чернишенко$/i, 'чернишенко'], [/^перше травня$/i, 'першого травня'], [/^перше травня$/i, '1 травня'], [/^перше травня$/i, '1 го травня'], [/^перше травня$/i, '1 мая'],
  [/^школа 2$/i, '2 школа'], [/^школа 2$/i, 'друга школа'], [/^школа 2$/i, '2 га школа'], [/^в бік мар'янське$/i, "в бік Мар'янського"], [/^в бік мар'янське$/i, "в сторону Мар'янського"], [/^в бік мар'янське$/i, "в напрямку Мар'янського"], [/^в бік мар'янське$/i, "напрямок Мар'янське"]];
// Назви-звичайні слова: відмінки — так, але не «в основному», «ідеально», «щасливо», «міська» (після norm вона пишеться так само, як «миска»).
// Дивимось на справжній текст допису, до norm
const WORD = { 'основа': /(?<!\p{L})основ(?:а|и|і|у|ою|ы|е|ой)(?!\p{L})/iu, 'миска': /(?<!\p{L})ми(?:ск(?:а|и|у|ою|е|ой)|сці)(?!\p{L})/iu, 'ідеал': /(?<!\p{L})[іи]деал(?:у|і|а|ом|е)?(?!\p{L})/iu,
  'щаслива': /(?<!\p{L})(?:щаслив(?:а|ої|ій|у|ою)|счастлив(?:ая|ой|ую))(?!\p{L})(?!\s+(?:дорог|ноч|ніч|подорож))/iu, 'гривня': /(?<!\d\s*)(?<!\p{L})гривн(?:я|і|ю|ею|е|ей)(?!\p{L})/iu, 'тапа': /(?<!\p{L})тап(?:а|и|і|у|ою|е|ой)(?!\p{L})/iu,
  'арка': /(?<!\p{L})ар(?:к(?:а|и|у|ою|е|ой)|ці)(?!\p{L})/iu, 'кільце': /(?<!\p{L})(?:кільц(?:е|я|і|ю|ем)|кольц(?:о|а|е|у|ом))(?!\p{L})/iu, 'школа': /(?<!\p{L})школ(?:а|и|і|у|ою|ы|е|ой)(?!\p{L})/iu, 'центр': /(?<!\p{L})центр(?:у|і|а|ом|е)?(?!\p{L})/iu };
const plainly = (s, text) => { const re = WORD[String(s).toLowerCase()]; return !re || re.test(text); };
const spell = s => [s, ...ALSO.filter(([re]) => re.test(s)).map(([re, b]) => s.replace(re, b))];
const bare = s => s.replace(/^(с|сел|смт)\. /, '').replace(/\s*\([^)]*\)/g, '').trim();
// підпис на карті: «Вищетарасівка», «ЦОФ, Марганець», «Насосна, Новопавлівка» (коли в місті дві однакові назви — з районом)
function labelOf(r) {
  const p = r.path, s = r.short.replace(/\s*\([^)]*\)/g, '');   // уточнення в дужках — лише в таблиці
  if (r.short === 'с. Грушівка (Іллінка)') return 'Іллінка';
  if (vill(s)) return bare(s);
  if (p.length === 1 || CITY.has(s) && p.length <= 3) return s;
  const own = innerOf(p) ? bare(innerOf(p)) : p[0] === 'Нікополь' ? 'Нікополь' : TOWNS.includes(p[1]) ? p[1] : p.length > 2 && vill(p[1]) ? bare(p[1]) : /^Марганецька/.test(p[0]) ? 'Марганець' : s === 'Панські кручі' ? 'Капулівка' : '';
  return own ? s + ', ' + own : s;
}
const FILE_ID = 910, FILE_AT = Date.UTC(2027, 0, 2, 15, 8);   // рядки 910 і далі — з файлу власника від 02.01.2027, 17:08
// ed — правки власника з адмін-панелі (pravky.js): { 'r<ID>': { del } або { s, t, lat, lon, l }, 'a…': додане місце }. Таблиця лишається як була, правка лягає поверх рядка
function read(text, ed = {}) {
  const [h, ...rows] = parseCsv(text), k = (h || []).map(x => tidy(x).toLowerCase()), at = n => k.indexOf(n);
  const I = { id: at('id'), t: at('title'), s: at('short title'), y: at('location type'), la: at('lat'), lo: at('lng') }, list = [], bad = [], regions = {};
  const own = v => ({ lat: +(+v.lat).toFixed(6), lon: +(+v.lon).toFixed(6), own: true, ...(v.l ? { lab: tidy(v.l) } : {}) });
  rows.forEach((x, i) => {
    const e = ed['r' + x[I.id]]; if (e && e.del) return;
    if (e) { const s = tidy(e.s) || tidy(x[I.s]), t = tidy(e.t) || tidy(x[I.t]), path = t.split(/, (?=\S)/), r = { id: +x[I.id] || 0, title: t, short: s, path, reg: path[0], hrom: HROM[path[0]] || path[0], ...own(e) }; const p0 = tidy(x[I.t]).split(/, (?=\S)/); r.was = labelOf({ short: tidy(x[I.s]), path: p0 }); return push(r); }
    const title = tidy(x[I.t]), short = tidy(x[I.s]), la = parseFloat(String(x[I.la]).replace(',', '.')), lo = parseFloat(String(x[I.lo]).replace(',', '.'));
    const no = why => bad.push({ row: i + 2, a: title || short, why });
    if (!title || !short) return no('немає назви'); if (!isFinite(la) || !isFinite(lo)) return no('немає точки');
    // точка громади з таблиці («Червоногр. СТГ») — куди ціль летить, поки канал називає лише громаду (не місце й не старт)
    if (tidy(x[I.y]) === 'region') { if (!/^Транзит/i.test(short) && la >= BOX.s && la <= BOX.n && lo >= BOX.w && lo <= BOX.e) { const q = { lat: +la.toFixed(6), lon: +lo.toFixed(6) }; regions[HROM[short] || short] = q; regions[short] = q; } return; }   // «Марганецька МТГ», «Нікополь», транзит — не місце, а громада чи напрямок: для них у карти свої правила (старт від ЛБЗ, курс до міста)
    if (la < BOX.s || la > BOX.n || lo < BOX.w || lo > BOX.e) return no('точка не в нашому районі');
    const path = title.split(/, (?=\S)/), r = { id: +x[I.id] || 0, title, short, path, reg: path[0], hrom: HROM[path[0]] || path[0], lat: +la.toFixed(6), lon: +lo.toFixed(6) };
    push(r);
  });
  for (const [k, v] of Object.entries(ed)) if (k[0] === 'a' && v && !v.del && !v.al) { const s = tidy(v.s), t = tidy(v.t) || s, path = t.split(/, (?=\S)/); push({ id: k, title: t, short: s, path, reg: path[0], hrom: HROM[path[0]] || path[0], ...own(v) }); }
  function push(r) {
    const short = r.short; r.label = r.lab || labelOf(r); r.vill = vill(short);
    r.acc = CITY.has(bare(short)) ? 'місто' : r.vill ? 'село' : DISTR.has(r.label) ? 'район' : /^траса /.test(short) ? 'траса' : 'точка';
    if (STRICT.has(short)) r.strict = true; if (innerOf(r.path)) r.inner = true;
    list.push(r);
  }
  // Частину села власник міг уже додати в панелі («Вишки, Нововоронцовка»), а 02.01.2027 надіслав файл із точками всіх. Одна назва — одне місце: діє те, що новіше
  const made = k => parseInt(String(k).slice(1, 9), 36) || 0, hid = new Set(), low = r => r.label.toLowerCase();
  const tab = new Map(list.filter(r => r.inner && typeof r.id === 'number' && !r.own).map(r => [low(r), r])), cut = new Set();
  for (const r of list) if (typeof r.id === 'string') { const t = tab.get(low(r)); if (!t) continue; if (made(r.id) < FILE_AT && t.id >= FILE_ID) { cut.add(r); hid.add(r.id); } else cut.add(t); }
  if (cut.size) { const L = list.filter(r => !cut.has(r)); list.length = 0; list.push(...L); }
  const by = new Map(); for (const r of list) { const a = by.get(r.label); if (a) a.push(r); else by.set(r.label, [r]); }
  for (const a of by.values()) if (a.length > 1 && !a[0].vill) for (const r of a) if (!r.lab) r.label = r.label.split(', ')[0] + ', ' + (r.path.length > 2 ? r.path[r.path.length - 2] : r.label.split(', ').pop());   // дві «Насосні» в Нікополі
  return { list, bad, regions, hid };
}
// norm — та сама нормалізація, що в розпізнаванні (server.js)
function create(text, norm, ed = {}) {
  const { list, bad, regions, hid } = read(text, ed), ix = new Map(), add = (k, r) => { if (!k) return; const a = ix.get(k); if (!a) ix.set(k, [r]); else if (!a.includes(r)) a.push(r); };
  for (const r of list) { r.name = r.label; r.nreg = norm(r.reg); r.key = norm(r.short); add(norm(r.title), r); if (r.inner) add(norm(r.label), r); else add(r.key, r); }
  const full = new Set(ix.keys());
  for (const r of list) {   // без уточнення в дужках: «Молодіжна (прив. сектор)» — «Молодіжна»; «с. Грушівка» без дужок розбирає parsePost (Іллінка чи Грушівка)
    const b = norm(r.short.replace(/\s*\([^)]*\)/g, '')); if (r.id !== 2 && !r.inner && !full.has(b)) add(b, r);
    if (r.label === 'Іллінка') add(norm('с. Іллінка'), r);
  }
  // «Читати цю назву як…»: інше написання місця, яке карта вже знає (або готова точка з підписом)
  for (const [k, v] of Object.entries(ed)) if (k[0] === 'a' && v && v.al && !v.del) { const r = list.find(x => x.label === v.l && Math.abs(x.lat - v.lat) < .002 && Math.abs(x.lon - v.lon) < .003); add(norm(v.s), r || { id: k, title: v.s, short: v.s, path: [v.s], reg: '', hrom: '', nreg: ' ', label: v.l, name: v.l, acc: v.acc || 'точка', lat: +v.lat, lon: +v.lon, own: true }); }
  // рядок допису → [місця з такою назвою]; допис про громаду, названу в ньому, — перший
  const find = (line, post, hroms) => {
    let a = ix.get(norm(line)); if (!a) return null; const t = ' ' + post + ' ';
    const own = r => t.includes(' ' + r.nreg + ' ') || !!(hroms && hroms.has(r.hrom));
    a = a.filter(r => !r.strict || own(r)); if (!a.length) return null;
    return a.map(r => ({ r, own: own(r) })).sort((x, y) => y.own - x.own);
  };
  const one = k => { const a = ix.get(k); return a && a.length === 1 ? a[0] : null; };   // назва (нормалізована), що є в таблиці рівно раз
  const labels = new Map(); { const n = new Map(); for (const r of list) n.set(r.label, (n.get(r.label) || 0) + 1); for (const r of list) if (n.get(r.label) === 1) labels.set(r.label, r); }
  // для мережі курсу: [підпис, колишній підпис, широта, довгота]; однойменні села не пересуваємо — за назвою їх не розрізнити
  const course = () => [...labels.values()].map(r => [r.label, OLD[r.id] || (r.was && r.was !== r.label ? r.was.toLowerCase() : null), r.lat, r.lon]);
  const reg = new Map(Object.entries(regions || {}).map(([k, v]) => [norm(k), v]));
  return { list, bad, hid, find, one, has: k => ix.has(k), labels, course, region: name => reg.get(norm(name)) || null, regions: () => regions || {},
    // місця цієї громади з таблиці (уся громада: «Марганецька МТГ», «Нікополь», «Червоногр. СТГ») — щоб знати, де її берег
    members: name => { const n = norm(name); return list.filter(r => norm(r.reg) === n || norm(r.hrom) === n); } };
}
module.exports = { create, read, spell, plainly };
