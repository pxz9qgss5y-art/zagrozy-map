'use strict';
// Складає один файл worker.js, який вставляють у Cloudflare: node bot/cloudflare/build.js
const fs = require('fs'), path = require('path'), rd = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const make = () => '// Складено з bot/tgcloud/lib/bot.js командою node bot/cloudflare/build.js, руками не правити.\n' + rd('sdk.js') + '\n' + rd('../tgcloud/lib/bot.js').replace(/^import .* from 'sdk';\n/m, '').replace(/^export async function/gm, 'async function') + rd('entry.js');
if (require.main === module) fs.writeFileSync(path.join(__dirname, 'worker.js'), make()); module.exports = make;
