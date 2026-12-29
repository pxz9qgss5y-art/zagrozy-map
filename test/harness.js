'use strict';
// Завантажує server.js у пісочницю без мережі, без таймерів і без HTTP-сервера,
// щоб тести могли викликати parsePost, norm, itemTime тощо напряму.
// server.js при цьому не змінюється.
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');

const EXPORTS = ['parsePost', 'norm', 'itemTime', 'countOf', 'clean', 'SKIP', 'SKIPSEC', 'END', 'VAGUE', 'VERSION', 'GZ', 'loc', 'endKindOf', 'learnFrom', 'learnMerge', 'CACHE_MERGE', 'LFILE', 'courseFor', 'CRS'];

// opts.Date — свій годинник (для прогону історії каналу «в минулому»); opts.exports — додаткові імена з server.js
function load(file = path.join(__dirname, '..', 'server.js'), opts = {}) {
  const src = fs.readFileSync(file, 'utf8');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'zagrozy-test-'));
  // сервер тепер читає налаштування й сторінку з файлів поруч — кладемо їх у тимчасову теку
  const root = path.dirname(file);
  for (const f of ['channels.json', 'local.json', 'far-cities.json', 'mistsia.csv', 'ukryttia.csv']) if (fs.existsSync(path.join(root, f))) fs.copyFileSync(path.join(root, f), path.join(tmp, f));
  if (fs.existsSync(path.join(root, 'public'))) fs.cpSync(path.join(root, 'public'), path.join(tmp, 'public'), { recursive: true });
  for (const [f, o] of Object.entries(opts.files || {})) fs.writeFileSync(path.join(tmp, f), JSON.stringify(o));   // збережене попереднім запуском
  const noop = () => ({ unref() { }, ref() { } });
  const fakeServer = { on() { return fakeServer; }, listen() { return fakeServer; }, close() { } };
  const realRequire = require;
  const sandboxRequire = name => {
    if (name === 'http' || name === 'https') return { createServer: () => fakeServer, request() { throw new Error('мережа вимкнена в тестах'); }, get() { throw new Error('мережа вимкнена в тестах'); } };
    if (name === 'telegram' || name.startsWith('telegram/')) throw new Error('telegram вимкнено в тестах');
    if (name.startsWith('./') || name.startsWith('../')) return realRequire(path.join(root, name));   // course.js тощо — поруч із server.js
    return realRequire(name);
  };
  const fakeProcess = { env: opts.env || {}, on() { }, once() { }, exit() { }, argv: ['node', 'server.js'], memoryUsage: process.memoryUsage, uptime: process.uptime, hrtime: process.hrtime, nextTick: process.nextTick, version: process.version, platform: process.platform };
  const ctx = {
    require: sandboxRequire, module: { exports: {} }, exports: {}, __dirname: tmp, __filename: path.join(tmp, 'server.js'),
    process: fakeProcess, console: { log() { }, error() { }, warn() { }, info() { } },
    setTimeout: noop, setInterval: noop, clearTimeout() { }, clearInterval() { }, setImmediate: noop, queueMicrotask() { },
    fetch: () => Promise.reject(new Error('мережа вимкнена в тестах')),
    AbortSignal, AbortController, URL, URLSearchParams, TextEncoder, TextDecoder, Buffer, Intl, Date: opts.Date || Date, Math, JSON,
    structuredClone, atob, btoa, crypto: globalThis.crypto,
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  const tail = '\n;globalThis.__T = {' + EXPORTS.concat(opts.exports || []).map(n => `${n}: typeof ${n} === 'undefined' ? undefined : ${n}`).join(', ') + ', get LEARN() { return LEARN; }, set LEARN(v) { LEARN = v; }, get EVLOG() { return EVLOG; }, set EVLOG(v) { EVLOG = v; }, get CSMP() { return CSMP; }, get cModel() { return cModel; }, set cModel(v) { cModel = v; cVer++; }, get tModel() { return tModel; }, set tModel(v) { tModel = v; }, get CPEND() { return CPEND; }, courseCollect, CBOX, courseStat };';
  vm.runInContext(src + tail, ctx, { filename: 'server.js' });
  return ctx.__T;
}
module.exports = { load };
