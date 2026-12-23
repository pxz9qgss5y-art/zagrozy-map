'use strict';
// Оновити ukryttia.csv із новішої карти Google My Maps «Мапа захисних споруд».
//   node tools/ukryttia.js карта.kml сторінка.html [--bez список.csv] [--dzherelo "Nikopol.City, жовтень 2023"]
// карта.kml       — https://www.google.com/maps/d/kml?forcekml=1&mid=<номер карти>
// сторінка.html   — https://www.google.com/maps/d/viewer?mid=<номер карти>: лише в ній є точки, які Google поставив за адресою
// Рядки ukryttia.csv з іншим джерелом (додані вручну чи з іншого файла) лишаються; якщо в них та сама назва й адреса — вони головніші.
// Точки з tools/ukryttia-vidkladeni.csv не показуємо: Google поставив їх не туди. Щойно на карті з'явиться інша точка — вона піде в таблицю.
const fs = require('fs'), path = require('path'), U = require('../ukryttia');
const { low, tidy } = U, ROOT = path.join(__dirname, '..');
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const dec = s => String(s ?? '').replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1').replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m);
const tag = (s, t) => { const m = s.match(new RegExp('<' + t + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + t + '>')); return m ? dec(m[1]) : null; };
const km = (a, b) => Math.hypot((b.lo - a.lo) * 111.2 * Math.cos(a.la * Math.PI / 180), (b.la - a.la) * 111.2);

function readKml(x) {
  return [...x.matchAll(/<Folder>([\s\S]*?)<\/Folder>/g)].map(f => ({ name: tidy(tag(f[1], 'name')), items: [...f[1].matchAll(/<Placemark>([\s\S]*?)<\/Placemark>/g)].map(p => { const s = p[1];
    const d = Object.fromEntries([...s.matchAll(/<Data name="([^"]*)">\s*<value>([\s\S]*?)<\/value>/g)].map(m => [tidy(dec(m[1])), tidy(dec(m[2]))]).filter(m => m[1]));
    const pt = /<Point>/.test(s) ? (tag(s, 'coordinates') || '').trim().split(',').map(Number) : null;
    return { name: tag(s.replace(/<ExtendedData>[\s\S]*?<\/ExtendedData>/, ''), 'name') || '', addr: tag(s, 'address'), pt: pt && pt.length > 1 ? { la: pt[1], lo: pt[0] } : null, shape: /<(Polygon|LineString)>/.test(s), d }; }) }));
}
// сторінка карти: той самий перелік у тому самому порядку, але вже з точками, поставленими за адресою
function readPage(h) {
  const m = h.match(/_pageData\s*=\s*"((?:[^"\\]|\\.)*)"/); if (!m) throw new Error('у сторінці карти немає даних (_pageData)');
  const j = JSON.parse(JSON.parse('"' + m[1].replace(/\\'/g, "'").replace(/\\x([0-9a-f]{2})/gi, '\\u00$1') + '"'))[1];
  return j[6].map(l => l[12][0][13][0].map(f => ({ name: String(((f[5] && f[5][0]) || [])[1]?.[0] ?? ''), pt: f[1] ? { la: f[1][0][0][0], lo: f[1][0][0][1] } : null })));
}
const same = (a, b) => tidy(a).replace(/\.0$/, '') === tidy(b).replace(/\.0$/, '');
function join(kml, page) {
  if (kml.length !== page.length) throw new Error('шарів у файлі ' + kml.length + ', а на сторінці ' + page.length);
  return kml.map((f, i) => { const R = f.items.filter(x => x.addr || x.pt || x.shape), P = page[i];
    if (R.length !== P.length) throw new Error(`«${f.name}»: у файлі ${R.length} записів з адресою чи точкою, на сторінці ${P.length}`);
    return { name: f.name, items: f.items, rows: R.map((r, k) => { if (!same(r.name, P[k].name)) throw new Error(`«${f.name}», запис ${k + 1}: «${r.name}» ≠ «${P[k].name}» — файл і сторінка різного часу?`);
      return { ...r, man: !!r.pt, pt: r.pt || P[k].pt }; }).filter(r => !r.shape) }; });
}
const get = (d, re) => { for (const k in d) if (re.test(k)) return d[k]; return ''; };
const CITY = /^м\.? ?нікополь$/i;
const LEGAL = [[/^(Публічне|Приватне)? ?акціонерне товариство/i, m => /^публ/i.test(m) ? 'ПАТ' : /^прив/i.test(m) ? 'ПрАТ' : 'АТ'], [/^Товариство з об[ме]+женою відповідальністю/i, 'ТОВ'], [/^Комунальне підприємство/i, 'КП'], [/^Комунальн(ий|е) (заклад|установа)/i, 'КЗ'], [/^Відокремлений структурний підрозділ/i, 'ВСП']];
const quotes = s => { let o = 0; s = s.replace(/([а-яіїєґ])"(?=[а-яіїєґ])/g, "$1'"); return s.replace(/"/g, (m, i) => { const open = !o || i === 0 || /[\s(«]/.test(s[i - 1]); o += open ? 1 : -1; return open ? '«' : '»'; }) + '»'.repeat(Math.max(0, o)); };
function nameOf(s) { s = tidy(s).replace(/\s*\(\d{5,8}\)|\s*\b\d{8}\b/g, '').replace(/\(\s*\)/g, ''); for (const [re, to] of LEGAL) s = s.replace(re, to);
  s = quotes(s).replace(/^багатоповерх\. будинок/i, 'Багатоповерховий будинок').replace(/»(?=[А-ЯІЇЄҐа-яіїєґ])/g, '» ').replace(/([^\s(«])«/g, '$1 «').replace(/\*/g, "'").replace(/\s+([,»)])/g, '$1').replace(/([«(])\s+/g, '$1').replace(/»+$/, m => m.length > (s.match(/«/g) || []).length ? '»' : m).replace(/(\S)[ ,]+(управління освіти виконавчого комітету|відділу освіти|виконавчого комітету) .*$/i, '$1').replace(/[,\s]+$/, '');
  if ((s.match(/»/g) || []).length > (s.match(/«/g) || []).length) s = s.replace(/»(?=[^»]*$)/, '');
  if (!s.includes('(')) s = s.replace(/\)$/, ''); s += '»'.repeat(Math.max(0, (s.match(/«/g) || []).length - (s.match(/»/g) || []).length)); return s ? s[0].toUpperCase() + s.slice(1) : s; }
function addrOf(s) { return tidy(s).replace(/([а-яіїєґ])"(?=[а-яіїєґ])/g, "$1'").replace(/"([^"]*)"/g, '«$1»').replace(/^\d{5},?\s*/, '').replace(/^м\.?\s*Нікополь,?\s*(?=\S)/, 'м. Нікополь, ').replace(/Електометалургів|Електрометаллугів/g, 'Електрометалургів').replace(/Шевченко/g, 'Шевченка')
  .replace(/\s*,\s*/g, ', ').replace(/(вул|пр|пров|бул)\s*\.\s*/g, '$1. ').replace(/(^|\s)м\.\s*/g, '$1м. ').replace(/(^|\s)с\.\s*/g, '$1с. ').replace(/,\s*l(\d)/g, (m, n) => ', 1' + n).replace(/([а-яіїєґ])\)(?=,)/gi, (m, a, i, t) => t.slice(0, i).includes('(') ? m : a).replace(/[,\s]+$/, ''); }
// у частини записів місто не вказане: беремо те, у межах якого стоїть точка
const TOWNS = [["с. Кам'янське", 47.605, 47.64, 34.405, 34.45], ['м. Покров', 47.6, 47.71, 33.99, 34.21], ['м. Нікополь', 47.54, 47.605, 34.28, 34.435]];
const withCity = (a, p) => { if (/(^|[\s,])(м|с|смт|сел)\.\s|район/i.test(a) || !p) return a; const t = TOWNS.find(t => p.la > t[1] && p.la < t[2] && p.lo > t[3] && p.lo < t[4]); return t ? (a ? t[0] + ', ' + a : t[0]) : a; };
const FIRM = /(товариств|^(ПАТ|ПрАТ|АТ|ТОВ)\b|завод|комбінат)/i;
const FREE = 'Не використовується';

// записи карти → укриття. У «Найпростіших» частина укриттів займає два рядки: назва з «м. Нікополь», під нею вулиця і будинок
function shelters(layers) {
  const out = [], lost = [];
  for (const L of layers) { const kind = /протирад/i.test(L.name) ? 'протирадіаційне' : /^сховищ/i.test(L.name) ? 'сховище' : 'найпростіше';
    const R = L.rows;
    for (let i = 0; i < R.length; i++) { const x = R[i];
      if (kind !== 'найпростіше') { const d = x.d, use = get(d, /^ВИКОРИСТАННЯ/i), nm = nameOf(get(d, /^НАЗВА ПІДПРИЄМСТВА/i));
        const note = [FIRM.test(nm) ? 'на території підприємства' : '', use && use !== FREE ? (/^складськ/i.test(use) ? 'використовується як склад' : 'зараз тут: ' + use[0].toLowerCase() + use.slice(1).replace('проведення ', '').replace('и(п', 'и (п')) : ''].filter(Boolean).join('; ');
        out.push({ kind, name: nm, addr: withCity(addrOf(get(d, /^АДРЕСА РОЗТАШУВАННЯ/i)), x.pt), pt: x.pt, man: x.man, state: get(d, /^СТАН/i), cap: get(d, /^МІСТКІСТЬ/i), note }); continue; }
      const A = /^(Місцезнаходження \(|Адреса)/, B = /^Розташування/; let a = get(x.d, A), y = null;
      if (CITY.test(a) && R[i + 1] && !CITY.test(get(R[i + 1].d, A))) { y = R[++i]; a = get(y.d, A); }
      const txt = [get(x.d, B), y && get(y.d, B)].filter(Boolean).join(' '), cap = (txt.match(/(\d+) ?ос/) || [])[1] || '';
      const nm = [x.name, y && y.name].filter(Boolean).map(tidy).filter(s => !/^Точка \d+$/.test(s)).join(', ').replace(/, \(/g, ' (');
      const note = tidy([x.name, y && y.name].join(' ').match(/вхід[^,)]*/)?.[0] || txt.match(/вхід[^,)]*/)?.[0] || '');
      out.push({ kind, name: nameOf(nm), addr: withCity(addrOf(a), (y || x).pt), street: !!a, pt: (y || x).pt, man: (y || x).man, state: '', cap, note: note && !nm.includes(note) ? note : '' }); }
    for (const x of L.items) if (!x.addr && !x.pt && !x.shape) lost.push({ kind, name: tidy(x.name), addr: '', why: 'на карті немає ні адреси, ні точки' }); }
  return { out, lost };
}
// що лишаємо поза картою: наперед перевірені хибні точки і ті, де різні адреси злиплись в одну (Google не знайшов будинок і поставив точку «десь у місті»)
function sort(list, held) {
  const at = new Map(), key = p => p.la.toFixed(5) + ',' + p.lo.toFixed(5), ok = [], off = [];
  for (const s of list) if (s.pt && !s.man) { const k = key(s.pt); if (!at.has(k)) at.set(k, new Set()); at.get(k).add(low(s.addr).replace(/[^а-яіїєґ0-9]/g, '').replace(/^мнікополь/, '')); }
  for (const s of list) { const h = s.pt && held.find(h => low(h['адреса']) === low(s.addr) && km(s.pt, { la: +h['широта'], lo: +h['довгота'] }) < .02);
    const why = !s.pt ? 'на карті немає точки' : !s.name && s.street === false ? 'на карті немає ні назви, ні адреси' : h ? h['причина'] : !s.man && at.get(key(s.pt)).size > 2 ? 'Google не знайшов будинок і поставив точку в центрі міста' : '';
    (why ? off : ok).push(why ? { ...s, why } : s); }
  return { ok, off };
}
function build({ kml, page, old = '', held = '', src = 'Nikopol.City' }) {
  const { out, lost } = shelters(join(readKml(kml), readPage(page))), { ok, off } = sort(out, held ? U.table(held) : []);
  const row = s => [s.kind, s.name, s.addr, +s.pt.la.toFixed(6), +s.pt.lo.toFixed(6), s.state ? s.state.toLowerCase() : 'невідомо', s.cap ? Math.round(parseFloat(s.cap)) || '' : '', s.note, s.man ? 'на карті' : 'за адресою', src];
  const was = old ? U.table(old) : [], base = src.split(',')[0], own = was.filter(r => (r['джерело'] || '').split(',')[0] !== base), id = (n, a) => low(n) + '|' + low(a), mine = new Set(own.map(r => id(r['назва'], r['адреса'])));
  const rows = [...ok.filter(s => !mine.has(id(s.name, s.addr))).map(row), ...own.map(r => U.HEAD.map(h => r[h] || ''))];
  const fresh = ok.filter(s => !s.man && !was.some(r => low(r['адреса']) === low(s.addr) && km(s.pt, { la: +r['широта'], lo: +r['довгота'] }) < .02));
  return { csv: U.toCsv([U.HEAD, ...rows]), n: rows.length, all: out.length, off, lost, fresh, own: own.length };
}
module.exports = { build, readKml, readPage, join, shelters, nameOf, addrOf };
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1]; };
  const bez = opt('--bez'), src = opt('--dzherelo') || 'Nikopol.City, жовтень 2023', f = path.join(ROOT, 'ukryttia.csv'), h = path.join(__dirname, 'ukryttia-vidkladeni.csv'), rd = p => fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  if (a.length !== 2) { console.error('node tools/ukryttia.js карта.kml сторінка.html [--bez список.csv] [--dzherelo "Назва, місяць рік"]'); process.exit(1); }
  const r = build({ kml: fs.readFileSync(a[0], 'utf8'), page: fs.readFileSync(a[1], 'utf8'), old: rd(f), held: rd(h), src });
  const chk = U.read(r.csv); fs.writeFileSync(f, r.csv);
  if (bez) fs.writeFileSync(bez, '\ufeff' + U.toCsv([['вид', 'назва', 'адреса', 'стан', 'чому немає на карті', 'широта (впишіть)', 'довгота (впишіть)'], ...r.off.slice().sort((a, b) => a.addr.localeCompare(b.addr, 'uk', { numeric: true })).map(s => [s.kind, s.name, s.addr, s.state || '', s.why, '', ''])]));
  console.log(`Укриттів у джерелі: ${r.all}, у таблиці: ${r.n} (з них додано вручну ${r.own}), без надійної точки: ${r.off.length}, порожніх рядків: ${r.lost.length}`);
  if (chk.bad.length) console.log('Не пройшли перевірку:', chk.bad);
  if (r.fresh.length) console.log('Нові точки, поставлені за адресою, — звірте їх перед оновленням карти:\n' + r.fresh.map(s => `  ${s.addr} → ${s.pt.la}, ${s.pt.lo}`).join('\n'));
}
