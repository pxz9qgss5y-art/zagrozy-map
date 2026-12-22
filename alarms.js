'use strict';
// Офіційні тривоги України — окремий шар карти. Джерело обирає змінна середовища: ALERTS_IN_UA_TOKEN — alerts.in.ua,
// UKRAINEALARM_KEY — «Повітряна тривога» (ukrainealarm.com); якщо задано обидві, працює перша.
// Ключ живе лише тут, на сервері; відвідувачі отримують готову відповідь із пам'яті — джерело бачить один сервер, а не всіх людей.
// Головне правило: немає свіжих даних — кажемо «немає даних», а не «тривоги немає».
const KEEP = 15 * 60000;      // стільки показуємо останні відомі тривоги, коли джерело замовкло; далі — лише «немає даних»
const FRESH = 3 * 60000;
const GROUND = { ARTILLERY: 1, URBAN_FIGHTS: 2, CHEMICAL: 4, NUCLEAR: 8 }, OTHER = 16;   // усе невідоме — «інша загроза», а не тиша
const ALIAS = { 29: '9999' };   // Крим: в alerts.in.ua це 29, у «Повітряній тривозі» 9999; решта номерів у них однакові

const ts = s => { const t = Date.parse(String(s || '')); return t > 0 ? t : null; };
// out: номер території → { air: 0|1|2 (жовтий|червоний), g: біти інших загроз, al: [{ k, lv, s — від коли, w — чому }], name }
function add(out, id, k, lv, s, w, name) {
  id = ALIAS[id] || id;
  let o = out.get(id); if (!o) out.set(id, o = { air: 0, g: 0, al: [], name: '' });
  if (name) o.name = name;
  const x = o.al.find(y => y.k === k);
  if (!x) o.al.push({ k, lv, s, w }); else { if (lv > x.lv) { x.lv = lv; x.w = w; } if (s && (!x.s || s < x.s)) x.s = s; }
  if (k === 'AIR') o.air = Math.max(o.air, lv); else o.g |= GROUND[k] || OTHER;
}

// ---------- «Повітряна тривога» ----------
function parseUA(raw) {
  if (!Array.isArray(raw)) throw new Error('незрозуміла відповідь джерела');
  const out = new Map();
  for (const r of raw) for (const a of (r && r.activeAlerts) || []) {
    const k = String(a.type || 'UNKNOWN').toUpperCase(); if (k === 'INFO') continue;   // повідомлення, а не тривога
    // у громади джерело перелічує й тривогу її району — вона належить району, тож беремо номер із самої тривоги
    const id = String(a.regionId || r.regionId || ''), own = String(r.regionId) === id;
    if (!id || (own && /тест/i.test(r.regionName || ''))) continue;
    const lvs = a.activeAlertLevels || [], red = lvs.filter(l => String(l.alertLevel).toLowerCase() !== 'yellow');
    const from = lvs.map(l => ts(l.createdAt)).filter(Boolean);
    add(out, id, k, red.length || !lvs.length ? 2 : 1,   // рівень не вказано або незнайомий — вважаємо вищим
      from.length ? Math.min(...from) : ts(a.lastUpdate), String((red[0] || lvs[0] || {}).reason || '').replace(/\s*\([^)]*рівень\)/i, '').trim(), own ? r.regionName : '');
  }
  return out;
}

// ---------- alerts.in.ua ----------
const AK = { air_raid: 'AIR', artillery_shelling: 'ARTILLERY', urban_fights: 'URBAN_FIGHTS', chemical: 'CHEMICAL', nuclear: 'NUCLEAR' };
// роботу ППО (air_defense) карта свідомо не показує
const THREAT = { drones: 'дрони', ballistic_missiles: 'балістика', cruise_missiles: 'крилаті ракети', unspecified_missiles: 'ракети', guided_aerial_bombs: 'керовані авіабомби', tactic_aircraft_activity: 'тактична авіація', strategic_aircraft_activity: 'стратегічна авіація', mig31k_departure: 'зліт МіГ-31К' };
function parseAIU(raw, now = Date.now()) {
  const l = raw && raw.alerts; if (!Array.isArray(l)) throw new Error('незрозуміла відповідь джерела');
  const out = new Map();
  for (const a of l) {
    if (!a || (a.finished_at && ts(a.finished_at) <= now)) continue;
    let id = String(a.location_uid || ''); if (!id) continue;
    // місто всередині громади має номер 5000 + номер громади (5351 — м. Нікополь, 351 — громада); окремих меж міста немає, фарбуємо громаду
    let name = a.location_title || ''; if (a.location_type === 'city' && +id > 5000) { id = String(+id - 5000); name = ''; }
    const k = AK[a.alert_type] || 'UNKNOWN', w = k === 'AIR' ? [...new Set((a.threats || []).filter(t => t && !t.finished_at).map(t => THREAT[t.threat_type]).filter(Boolean))].join(', ') : '';
    add(out, id, k, String(a.alert_level).toLowerCase() === 'yellow' ? 1 : 2, ts(a.started_at), w, name);
  }
  return out;
}

// every — як часто питаємо. alerts.in.ua дозволяє 8–10 запитів на хвилину з однієї адреси, ми обіцяли не частіше ніж раз на 30 с;
// «Повітряна тривога» на частіші запити, ніж раз на хвилину, відповідає 429
const SOURCES = {
  aiu: { name: 'alerts.in.ua', env: 'ALERTS_IN_UA_TOKEN', url: 'https://api.alerts.in.ua/v1/alerts/active.json', every: 30000, auth: k => 'Bearer ' + k, parse: parseAIU },
  ua: { name: 'ukrainealarm.com', env: 'UKRAINEALARM_KEY', url: 'https://api.ukrainealarm.com/api/v3/alerts', every: 60000, auth: k => k, parse: parseUA },
};

// Тривоги → що зафарбувати: [номер, рівень повітряної, біти інших]. Області, району, громади — кожне місце фарбується один раз:
// якщо в районі з жовтим рівнем є громада з червоним, район ділиться на громади, і кольори не накладаються.
function paint(al, R) {
  const kids = R.kids, busy = new Set(), out = [], done = new Set();
  for (const id of al.keys()) for (let p = R.p[id]; p; p = R.p[p]) busy.add(p);   // десь усередині є своя тривога
  const go = (id, air, g) => {
    const o = al.get(id); if (o) { done.add(id); air = Math.max(air, o.air); g |= o.g; }
    const ch = kids[id], split = ch && (!R.has.has(id) || (busy.has(id) && differs(id, air, g)));
    if (split) { for (const c of ch) go(c, air, g); return; }
    if ((air || g) && R.has.has(id)) out.push([id, air, g]);
    if (ch) markDone(id);
  };
  const differs = (id, air, g) => (kids[id] || []).some(c => { const o = al.get(c); return (o && (o.air > air || (o.g | g) !== g)) || (busy.has(c) && differs(c, air, g)); });
  const markDone = id => { for (const c of kids[id] || []) { if (al.has(c)) done.add(c); markDone(c); } };
  for (const id of R.roots) go(id, 0, 0);
  return { list: out, unk: [...al.keys()].filter(id => !done.has(id)) };
}

// regions — alarm-regions.json: n — назви, p — що в чому лежить, has — для чого є межі
function regionsOf(j) {
  const kids = {}, all = new Set([...Object.keys(j.n), ...j.has]);
  for (const c in j.p) (kids[j.p[c]] = kids[j.p[c]] || []).push(c);
  return { n: j.n, p: j.p, kids, has: new Set(j.has), geo: j.geo, roots: [...all].filter(id => !j.p[id]) };
}

function create({ env = {}, regions, fetch: f, now = Date.now, log = () => { }, ua = 'zagrozy-map' }) {
  const SRC = SOURCES[Object.keys(SOURCES).find(k => String(env[SOURCES[k].env] || '').trim())] || null, key = SRC ? String(env[SRC.env]).trim() : '';
  const EVERY = SRC ? SRC.every : 60000;
  const R = regionsOf(regions), S = { at: 0, ver: now(),   // номер відповіді починається з часу запуску: після перезапуску сервера він не збіжиться зі старим
    lm: '', why: key ? 'wait' : 'nokey', err: '', sig: '', paint: [], list: [], unk: [] };
  // один запит до джерела; повертає, через скільки мс питати знову
  async function tick() {
    if (!key) return EVERY;
    let wait = EVERY, why = 'err', err = '';
    try {
      const r = await f(SRC.url, { headers: { authorization: SRC.auth(key), accept: 'application/json', 'user-agent': ua, ...(S.lm ? { 'if-modified-since': S.lm } : {}) }, redirect: 'error', signal: AbortSignal.timeout(20000) });
      if (r.status === 304 && S.at) {   // джерело відповіло: з минулого разу нічого не змінилось — дані свіжі
        if (S.err) log('офіційні тривоги: джерело знову відповідає');
        Object.assign(S, { at: now(), why: '', err: '' }); return wait;
      }
      if (r.status === 429) { wait = Math.min(600, Math.max(60, +r.headers.get('retry-after') || 60)) * 1000; why = 'limit'; throw new Error('забагато запитів (429)'); }
      if (r.status === 401 || r.status === 403) { wait = 5 * 60000; why = r.status === 401 ? 'badkey' : 'denied'; throw new Error((r.status === 401 ? 'ключ не прийнято (' : 'доступ закрито (') + r.status + ')'); }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const al = SRC.parse(await r.json(), now());
      // у списку завжди є території з багаторічною тривогою; порожній список — це збій, а не спокій по всій країні
      if (!al.size) throw new Error('порожній список тривог');
      const pt = paint(al, R), nameOf = id => R.n[id] || (al.get(id) || {}).name || 'територія ' + id;
      const up = id => { while (R.p[id]) id = R.p[id]; return id; };
      const list = [...al].map(([id, o]) => { const top = up(id); return { id, n: nameOf(id), o: top === id ? '' : nameOf(top), al: o.al }; }).sort((a, b) => (a.o || a.n).localeCompare(b.o || b.n, 'uk') || a.n.localeCompare(b.n, 'uk'));
      const unk = pt.unk.map(nameOf), sig = JSON.stringify([pt.list, list, unk]);
      if (sig !== S.sig) S.ver++;
      if (S.err) log('офіційні тривоги: джерело знову відповідає');
      if (unk.length && String(unk) !== String(S.unk)) log('офіційні тривоги: немає меж для', unk.join(', '));
      Object.assign(S, { at: now(), lm: r.headers.get('last-modified') || '', why: '', err: '', sig, paint: pt.list, list, unk });
      return wait;
    } catch (e) { err = e && e.name === 'TimeoutError' ? 'не відповідає' : String((e && e.message) || e).slice(0, 120); }
    if (err.includes(key)) err = 'помилка запиту';   // ключ не має потрапити ні в журнал, ні на сторінку
    if (err !== S.err) log('офіційні тривоги:', err);
    S.err = err; S.why = why;
    return wait;
  }
  // відповідь сторінці. age — скільки мс тому джерело востаннє відповіло (null — свіжих даних немає). v — що сторінка вже має
  function view(v) {
    const age = S.at ? Math.max(0, now() - S.at) : null, dead = age == null || age > KEEP;
    const o = { ver: S.ver, age: dead ? null : age, last: S.at || null, why: S.why, geo: R.geo, src: SRC ? SRC.name : '' };
    if (dead) return { ...o, paint: [], list: [], unk: [] };
    return String(v) === String(S.ver) ? { ...o, same: 1 } : { ...o, paint: S.paint, list: S.list, unk: S.unk };
  }
  let tm = null;
  function start(delay = 3000) { if (!key || tm) return; const loop = async () => { const w = await tick(); tm = setTimeout(loop, w); }; tm = setTimeout(loop, delay); }
  const stat = () => !key ? 'ключ не додано (' + Object.values(SOURCES).map(x => x.env).join(' або ') + ')' : SRC.name + ' · ' + (!S.at ? (S.err ? 'немає даних — ' + S.err : 'перший запит…') : 'оновлено ' + Math.round((now() - S.at) / 1000) + ' с тому, територій із тривогою: ' + S.list.length + (S.err ? ' · зараз: ' + S.err : '') + (S.unk.length ? ' · без меж: ' + S.unk.join(', ') : ''));
  return { tick, view, start, stat, ok: () => !!key && S.at > 0 && now() - S.at <= FRESH };
}
module.exports = { create, parseUA, parseAIU, paint, regionsOf };
