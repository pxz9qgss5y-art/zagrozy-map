'use strict';
// Підказки допоміжних мереж (nets/) на карті. Окремий файл: сторінка карти працює так само, якщо його не завантажено або щось тут зламалось.
// Лише дописує підказки в картки, список і тонкий контур громад. Значки, рух, курс, тривоги, звук і сповіщення не чіпає.
(() => {
  const N = Object.assign({ pomylky: true, khvyli: true, ryzyk: true, chytannia: true, tysha: true }, ls.get('nets', {}));
  let S = null, at = 0, busy = false;
  const on = k => N[k] !== false && !(S && S.on && S.on[k] === false), safe = (f, d) => { try { return f(); } catch (e) { return d; } };
  const nm = k => String(k || '').replace(/ (МТГ|СТГ|ТГ)$/, ''), TN = { drone: 'шахед', fpv: 'FPV' };
  const of10 = p => { const n = Math.max(1, Math.min(9, Math.round(p / 10))); return n + ' з 10'; };
  const css = document.createElement('style');
  css.textContent = `.nbox{margin:2px 4px 10px;padding:10px 12px;border-radius:16px;background:rgba(255,176,32,.09);border:1px solid rgba(255,176,32,.28);font-size:13px;line-height:1.45}
.nbox p{margin:0 0 6px}.nbox p:last-child{margin:0}.nbox b{color:#ffc75c}.nbox small{display:block;color:var(--mu);font-size:11.5px;margin-top:6px}
.nsus{position:absolute;right:-3px;top:-3px;z-index:3;width:17px;height:17px;border-radius:50%;display:grid;place-items:center;font:900 11px/1 system-ui;font-style:normal;color:#1a1203;background:#ffc75c;box-shadow:0 0 0 2px rgba(8,10,16,.85)}
.nh{display:block;font-size:12px;color:#ffc75c;margin-top:2px;white-space:normal}`;
  document.head.appendChild(css);

  // ---------- тексти ----------
  const susOf = e => on('pomylky') && e && e.status !== 'ended' && e.sus ? e.sus : null;
  const hintOf = e => on('chytannia') && e && e.status !== 'ended' && e.hint ? e.hint : null;
  const hintTxt = h => h.far ? `Канал о ${hm(h.t)} пише «${esc(h.txt)}», але туди від попереднього місця так швидко не долетіти, тому значок лишається на попередньому.` : `Канал о ${hm(h.t)} пише «${esc(h.txt)}», карта цього місця не знає.` + (h.h ? ` Найімовірніше, це ${esc(nm(h.h))} громада (${h.p}%).` : '');
  const susTxt = s => 'Місце під сумнівом: карта могла переплутати назву.' + (s.km >= 3 && s.from ? ` Воно за ${s.km} км від попереднього («${esc(shortPl(s.from))}»).` : '');

  // ---------- картка цілі, список, значок ----------
  const icon0 = icon; icon = function (e, ...a) { const r = icon0(e, ...a); if (r && r.html && susOf(e)) r.html = r.html.replace('<span class="lift">', '<span class="lift"><i class="nsus" aria-label="місце під сумнівом">?</i>'); return r; };
  const card0 = card; card = function (e, ...a) { const h = card0(e, ...a); return safe(() => { const s = susOf(e), q = hintOf(e), t = s ? 'Місце під сумнівом' : q ? hintTxt(q) : ''; return t ? h.replace('<span class="cm">', '<span class="nh">' + t + '</span><span class="cm">') : h; }, h); };
  const quick0 = quickCard; quickCard = function (id, upd) { quick0(id, upd); safe(() => { const e = data.find(x => x.id === id), s = susOf(e), q = hintOf(e), el = document.querySelector('#qc .qa'); if (!el || !(s || q)) return; el.insertAdjacentHTML('beforebegin', `<div class="qr"><span class="nh">${s ? susTxt(s) : ''}${s && q ? '<br>' : ''}${q ? hintTxt(q) : ''}</span></div>`); }); };
  const det0 = openDetail; openDetail = function (id, ref) { det0(id, ref); safe(() => { const e = data.find(x => x.id === id), s = susOf(e), q = hintOf(e), el = document.querySelector('#det .facts'); if (!el || !(s || q)) return;
    el.insertAdjacentHTML('afterend', `<div class="nbox">${s ? `<p><b>${susTxt(s)}</b></p><p>Сама загроза справжня, сумнівне лише місце на карті. Орієнтуйтесь на текст каналу нижче. Такі позначки справджувались у ${s.p}% випадків.</p>` : ''}${q ? `<p>${hintTxt(q)}</p>` : ''}<small>Підказка карти, не факт</small></div>`); }); };

  // ---------- блок над списком ----------
  const mine = () => { const r = [me, ...(P.places || [])].filter(Boolean).map(p => hromOf(p)).filter(Boolean); return new Set(r); };
  function block() {
    if (!S || REPLAY) return ''; const my = mine(), pick = a => { const x = my.size ? a.filter(w => my.has(w.h)) : a; return x; }, out = [];
    if (on('tysha') && S.quiet) out.push(`<p><b>Канали мовчать незвично довго</b>, з ${hm(S.quiet.since)}. Це не означає, що загроз немає.</p>`);
    const w = on('khvyli') ? pick(S.wave || []) : [];
    for (const x of w.slice(0, 3)) out.push(`<p><b>${esc(nm(x.h))}: можуть летіти ще.</b> У ${of10(x.p)} таких випадків новий ${TN[x.g]} з’являвся протягом 30 хв.</p>`);
    const r = on('ryzyk') ? pick(S.risk || []).filter(x => !w.some(y => y.h === x.h)) : [];
    if (r.length) out.push(`<p><b>Вища ймовірність, ніж зазвичай:</b> ${r.slice(0, 5).map(x => `${esc(nm(x.h))} (${x.p}% за годину, зазвичай о цій порі ${x.u}%)`).join(', ')}.</p>`);
    return out.length ? `<div class="nbox">${out.join('')}<small>Підказка за минулими польотами. Якщо її немає, це не означає, що безпечно.</small></div>` : '';
  }
  const set0 = setList; setList = function (list, h) { return set0(list, P.tab === 'now' ? safe(block, '') + h : h); };
  // зелене «Тихо вже …» не показуємо, коли мережі кажуть, що можуть летіти ще або що тиша незвична
  const quiet0 = quietText; quietText = function () { return safe(() => S && ((on('tysha') && S.quiet) || (on('khvyli') && (S.wave || []).length)), false) ? '' : quiet0(); };
  const lvl0 = drawLevel; drawLevel = function () { lvl0(); safe(() => { if (REPLAY || !S || $('#lvlT').textContent !== 'СПОКІЙНО') return; const my = mine(), w = on('khvyli') ? (S.wave || []).filter(x => !my.size || my.has(x.h)) : [];
    if (on('tysha') && S.quiet) $('#lvlD').textContent = 'Канали мовчать незвично довго, це не означає, що загроз немає'; else if (w.length) $('#lvlD').textContent = 'Зараз цілей немає, але можуть летіти ще: ' + w.slice(0, 2).map(x => nm(x.h)).join(', '); }); };

  // ---------- контур громад, де ймовірність вища, ніж зазвичай ----------
  const riskL = L.layerGroup().addTo(map); let rSig = '';
  const hot0 = drawHot; drawHot = function () { const hot = hot0(); safe(() => { const r = REPLAY || !S || !on('ryzyk') ? [] : (S.risk || []).filter(x => !hot.has(x.h) && AREAS[x.h]), sig = r.map(x => x.h).join('|') + '|' + Object.keys(AREAS).length; if (sig === rSig) return; rSig = sig;
    riskL.clearLayers(); for (const x of r) AREAS[x.h].forEach(ln => L.polyline(ln, { color: '#ffb020', weight: 2, opacity: .55, dashArray: '2 7', interactive: false }).addTo(riskL)); }); return hot; };

  // ---------- вимикачі (вкладка «Шари») ----------
  const SW = [['pomylky', 'Місце під сумнівом', 'позначка «?», коли карта могла переплутати місце'], ['khvyli', 'Чи можуть летіти ще', 'після появи цілі у вашій громаді'], ['ryzyk', 'Вища ймовірність, ніж зазвичай', 'громади на найближчу годину, жовтий пунктир'], ['chytannia', 'Невідомі місця', 'у якій громаді місце, якого карта не знає'], ['tysha', 'Незвична тиша', 'коли канали мовчать довше, ніж буває']];
  const lay0 = drawLayers; drawLayers = function () { lay0(); safe(() => { const list = SW.filter(([k]) => !(S && S.on && S.on[k] === false)); if (!list.length) return;
    const box = document.createElement('div'); box.innerHTML = `<div class="sec">Підказки карти</div><div class="grp">${list.map(([k, a, b]) => `<div class="row"><span>${a}<br><small>${b}</small></span><button class="sw${N[k] !== false ? ' on' : ''}" data-n="${k}" aria-label="${a}"></button></div>`).join('')}</div>`;
    const el = $('#lay'), before = [...el.querySelectorAll('.sec')].find(x => /^Вид карти/.test(x.textContent)); el.insertBefore(box, before || null);
    box.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const k = b.dataset.n; N[k] = N[k] === false; ls.set('nets', N); b.classList.toggle('on', N[k]); drawAll(true); }); }); };

  // ---------- дані ----------
  async function load(force) { if (busy || document.hidden || (!force && Date.now() - at < 55000)) return; busy = true; try { const r = await fetch('api/merezhi', { signal: TO(10000) }); if (r.ok) { const j = await r.json(); at = Date.now(); if (!j.off) { S = j; drawAll(); } } } catch (e) { if (Date.now() - at > 5 * 60000) S = null; } finally { busy = false; } }   // застарілих підказок не показуємо
  load(true); setInterval(load, 20000); document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
  window.__nets = { get S() { return S; }, set S(v) { S = v; }, N, block };
})();
