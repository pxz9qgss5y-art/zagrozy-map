'use strict';
// Підставний канал для перевірки програми: сервер карти читає дописи з файла SCN замість t.me, решта — справжня.
const fs = require('fs'), path = require('path'), ROOT = process.env.ROOT;
const html = ch => {
  let S = {}; try { S = JSON.parse(fs.readFileSync(process.env.SCN, 'utf8')); } catch { }
  return '<html>tgme_widget_message ' + (S[ch] || []).map(p => `<div data-post="${ch}/${p.id}"><time datetime="${new Date(p.t).toISOString()}"></time><div class="js-message_text" dir="auto">${p.text.replace(/\n/g, '<br/>')}</div></div>`).join('') + '</html>';
};
const f0 = globalThis.fetch;
globalThis.fetch = async (u, o) => {
  const m = String(u).match(/^https:\/\/t\.me\/s\/(\w+)/); if (m) return { ok: true, status: 200, text: async () => html(m[1]) };
  if (/^http:\/\/127/.test(String(u))) return f0(u, o); throw new Error('мережу вимкнено');
};
const P = require(path.join(ROOT, 'potik.js')); P.tme = async ch => html(ch);
