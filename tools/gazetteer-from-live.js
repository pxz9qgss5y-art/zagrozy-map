'use strict';
// База місць для прогону історії (tools/replay-history.js), зібрана з живої карти, бо повної бази OSM тут немає:
//   /api/places (населені пункти й ваші точки) + місця, які карта вже розпізнала в дописах (/api/history?h=72).
// Запуск: node tools/gazetteer-from-live.js places.json history.json > gz.json
const fs = require('fs');
const [pf, hf] = process.argv.slice(2);
const out = { places: [], pois: [], streets: [] }, seen = new Set();
const add = (kind, name, lat, lon, r) => { const k = kind + '|' + name.toLowerCase() + '|' + lat.toFixed(3) + '|' + lon.toFixed(3); if (seen.has(k)) return; seen.add(k);
  if (kind === 'places') out.places.push({ name, n: [name], lat, lon, r }); else out[kind].push({ name, n: [name], lat, lon }); };
for (const [name, lat, lon, r] of JSON.parse(fs.readFileSync(pf, 'utf8'))) add(r >= 3 ? 'places' : 'pois', name, lat, lon, r);
if (hf) { const h = JSON.parse(fs.readFileSync(hf, 'utf8')), list = Array.isArray(h) ? h : Object.values(h);
  for (const p of list) for (const r of p.route || []) for (const [label, acc, lat, lon] of r.pts || []) {
    if (!label || ['водосховище', 'громада', 'місто', 'неточно', 'центр', 'село'].includes(acc) || / — /.test(label)) continue;
    const name = label.replace(/\s*\(.*?\)\s*/g, ' ').split(',')[0].trim(); if (name.length < 3) continue;
    add(acc === 'вулиця' ? 'streets' : 'pois', name, lat, lon); } }
process.stdout.write(JSON.stringify(out));
console.error('населених пунктів', out.places.length, '· об\'єктів', out.pois.length, '· вулиць', out.streets.length);
