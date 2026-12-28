'use strict';
// 3D: рівний рельєф Нікопольщини, запасний рельєф, чіткий супутник, «комети» на своїх маршрутах. Код — справжній, з index.html і server.js.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm'), http = require('http'), { spawn } = require('child_process');
const root = path.join(__dirname, '..'), H = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8'), REL = path.join(root, 'public', 'relief');
const cut = (a, b) => { const i = H.indexOf(a), j = H.indexOf(b, i); assert.ok(i > 0 && j > i, a); return H.slice(i, j); };
const AWS = /^https:\/\/s3\.amazonaws\.com\/elevation-tiles-prod\/terrarium\/\d+\/\d+\/\d+\.png$/;

function page(o = {}) {
  const asked = [], calls = [], src = {}, on = {};
  const m = { transform: { elevation: 40 }, getPitch: () => 0, getTerrain: () => m.t || null, setTerrain: t => { m.t = t; calls.push(['terrain', t]); }, easeTo: x => calls.push(['ease', x]), getSource: k => src[k], addSource: (k, s) => { src[k] = s; }, on: (k, f) => { on[k] = f; }, queryTerrainElevation: p => (o.hole ? null : p[0] * 10 - 40) };
  const c = { console, Math, Promise, Number, Error, window: { __ml: m }, P: { d3: true, comets: true, eco: false, ...o.P }, devicePixelRatio: o.dpr, navigator: o.nav || {}, location: { origin: 'https://x' }, setTimeout: f => { f(); return 1; }, clearTimeout() { }, COMETS: [], rgb: x => x, T: { other: { c: '#fff' } }, km: () => 1, llp: x => x, splineLL: a => a, visible: () => [{ type: 'fpv', pts: [{ lat: 47.6, lon: 34.4 }, { lat: 47.7, lon: 34.5 }] }],
    maplibregl: { addProtocol: (k, f) => { c.proto = [k, f]; } }, fetch: async u => { asked.push(u); if (o.fail && o.fail.test(u)) { if (o.throws) throw new Error('мережа'); return { ok: false, status: 404 }; } return { ok: true, arrayBuffer: async () => u }; } };
  vm.createContext(c); vm.runInContext(cut('const ML_=', 'function baseBefore') + cut('const RLF=', "document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.maplibregl-ctrl-attrib-button')") + cut('function cometData(){', 'function cometTick') + ';globalThis.X={rlfUrl,rlfGet,set3d,landZ,satSize,cometData,RLF,RAS}', c);
  return { c, m, asked, calls, src, on, X: c.X, get: (z, x, y, ac = { signal: {} }) => c.proto[1]({ url: `rlf://${z}/${x}/${y}` }, ac) };
}
const at = (lon, lat, z) => [z, Math.floor((lon + 180) / 360 * 2 ** z), Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z)];

test('кожна адреса свого рельєфу має файл, і зайвих файлів немає', () => {
  const { X } = page(), want = new Set(); for (const z of [10, 11]) { const s = 2 ** (11 - z); for (let x = 1190 / s | 0; x < 1240 / s; x++) for (let y = 700 / s | 0; y < 735 / s; y++) { const u = X.rlfUrl(z, x, y); if (u) want.add(u.split('?')[0].replace('relief/', '')); } }
  const have = []; (function walk(d, p) { for (const f of fs.readdirSync(d)) fs.statSync(path.join(d, f)).isDirectory() ? walk(path.join(d, f), p + f + '/') : have.push(p + f); })(REL, '');
  assert.strictEqual(want.size, 120); assert.deepStrictEqual(have.sort(), [...want].sort());
  for (const f of have) { const b = fs.readFileSync(path.join(REL, f)); assert.ok(b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP' && b.toString('latin1', 12, 16) === 'VP8L', f + ' — без втрат'); assert.ok(b.length < 60e3, f); }
});
test('Нікополь, Марганець, Покров, Томаківка, Енергодар — на своєму рельєфі; Дніпро, Київ і дрібні масштаби — на запасному', async () => {
  for (const [lon, lat] of [[34.396, 47.567], [34.62, 47.64], [34.08, 47.66], [34.75, 47.81], [34.65, 47.5]]) for (const z of [10, 11]) { const p = page(); await p.get(...at(lon, lat, z)); assert.match(p.asked.join(), /^relief\/1[01]\/\d+\/\d+\.webp\?\d+$/); }
  for (const q of [at(35.04, 48.46, 11), at(30.52, 50.45, 10), at(34.396, 47.567, 9), at(34.396, 47.567, 5)]) { const p = page(); await p.get(...q); assert.strictEqual(p.asked.length, 1); assert.match(p.asked[0], AWS); }
});
test('своя плитка не відповіла — беремо запасну; карту прибрали — не питаємо вдруге', async () => {
  for (const throws of [false, true]) { const p = page({ fail: /^relief/, throws }), r = await p.get(...at(34.396, 47.567, 11)); assert.match(r.data, AWS); assert.strictEqual(p.asked.length, 2); }
  const p = page({ fail: /./ }); await assert.rejects(p.get(...at(34.396, 47.567, 11)), /404/);
  const a = page({ fail: /./, throws: true }); await assert.rejects(a.get(...at(34.396, 47.567, 11), { signal: { aborted: true } }), /мережа/); assert.strictEqual(a.asked.length, 1);
});
test('3D: висоти без перебільшення, як у сцені ArcGIS; вимкнули — карта знову пласка', () => {
  const p = page(); p.X.set3d(false); assert.deepStrictEqual(JSON.parse(JSON.stringify(p.m.t)), { source: 'demT', exaggeration: 1 }); assert.strictEqual(p.src.demT.tiles[0], 'rlf://{z}/{x}/{y}'); assert.strictEqual(p.src.demT.maxzoom, 11); assert.strictEqual(p.src.demT.encoding, 'terrarium');
  assert.match(p.src.demT.attribution, /Copernicus.*DLR.*Airbus.*ESA.*Terrain Tiles/); assert.strictEqual(p.calls.at(-1)[1].pitch, 50); p.c.P.d3 = false; p.X.set3d(false); assert.strictEqual(p.m.t, null); assert.strictEqual(p.calls.at(-1)[1].pitch, 0);
});
test('«комети» летять по землі: у 3D — на висоті рельєфу, на пласкій карті — на нулі', () => {
  const p = page(); assert.strictEqual(p.X.cometData()[0].path[0][2], 0, 'рельєфу ще немає'); p.X.set3d(false); const z = p.X.cometData()[0].path.map(q => Math.round(q[2])); assert.deepStrictEqual([...z], [344, 345]);
  p.c.P.d3 = false; assert.strictEqual(p.X.cometData()[0].path[0][2], 0); const h = page({ hole: true }); h.X.set3d(false); assert.ok(h.X.cometData()[0].path.every(q => Number.isFinite(q[2])), 'рельєф не дав висоти — не NaN');
});
test('супутник: плитка не грубіша за екран, і на пласкій карті, і в 3D; економний режим і слабкий зв’язок — як раніше', () => {
  for (const [o, n] of [[{ dpr: 3 }, 128], [{ dpr: 2 }, 128], [{ dpr: 1.5 }, 128], [{ dpr: 1 }, 181], [{ dpr: 1.25, P: { d3: false } }, 181], [{ dpr: 3, P: { d3: false } }, 128], [{ dpr: 3, P: { eco: true } }, 256], [{ dpr: 3, nav: { connection: { effectiveType: '3g' } } }, 256], [{ dpr: 3, nav: { connection: { saveData: true, effectiveType: '4g' } } }, 256], [{ dpr: 2, nav: { connection: { effectiveType: '4g' } } }, 128]]) assert.strictEqual(page(o).X.satSize(), n, JSON.stringify(o));
  const { RAS } = page().X; assert.match(RAS.sat.tiles[0], /World_Imagery\/MapServer\/tile\/\{z\}\/\{y\}\/\{x\}\?blankTile=false$/); assert.match(RAS.sat.a, /Powered by Esri.*Vantor.*Earthstar Geographics.*GIS User Community/);
});
test('деталізація знімка змінилась — перебираємо; та сама або інша підкладка — нічого не чіпаємо', () => {
  const p = page({ dpr: 3 }), log = []; p.c.setTiles = () => log.push('tiles'); p.m.removeLayer = k => log.push('-' + k); p.m.removeSource = k => { delete p.src[k]; };
  p.X.set3d(false); assert.deepStrictEqual(log, []); p.src['base-sat'] = { tileSize: 256 }; p.X.set3d(false); assert.deepStrictEqual(log, ['-base-sat', 'tiles']); p.src['base-sat'] = { tileSize: 128 }; p.X.set3d(false); assert.strictEqual(log.length, 2);
  p.c.P.d3 = false; p.X.set3d(false); assert.strictEqual(log.length, 2); p.c.P.eco = true; p.X.set3d(false); assert.strictEqual(log.length, 4);
});
test('застосунку Android джерело рельєфу не передаємо: рідна карта такої адреси не знає', () => assert.match(cut('function sendStyle(){', 'function icons(){'), /delete st\.sources\.demT/));
test('сервер віддає плитку рельєфу картинкою, яку телефон качає один раз', async t => {
  const port = 4600 + process.pid % 300, s = spawn(process.execPath, ['-e', "globalThis.fetch=async()=>{throw new Error('мережу вимкнено')};require('./server.js')"], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' }); t.after(() => s.kill('SIGKILL'));
  const get = u => new Promise((ok, no) => http.get({ port, path: u, headers: { 'accept-encoding': 'gzip, br' } }, r => { const b = []; r.on('data', d => b.push(d)); r.on('end', () => ok({ code: r.statusCode, h: r.headers, b: Buffer.concat(b) })); }).on('error', no));
  let r; for (let i = 0; i < 100 && !r; i++) try { r = await get('/relief/11/1219/715.webp?1'); } catch { await new Promise(q => setTimeout(q, 100)); }
  assert.strictEqual(r.code, 200); assert.strictEqual(r.h['content-type'], 'image/webp'); assert.match(r.h['cache-control'], /max-age=31536000, immutable/); assert.ok(!r.h['content-encoding']); assert.ok(r.b.equals(fs.readFileSync(path.join(REL, '11/1219/715.webp'))));
  assert.strictEqual((await get('/relief/11/1/1.webp')).code, 404); assert.match((await get('/')).h['cache-control'], /no-cache/);
});
