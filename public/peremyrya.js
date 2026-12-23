'use strict';
// Перемир'я: рядок у панелі «Загрози» — скільки лишилось і скільки порушень РФ (рахує сервер, peremyrya.js; поле peremyrya у /api/status).
// Рядок стоїть у панелі під лічильником загроз, а не на карті: цілей, смуги «УВАГА» й самого лічильника не закриває.
// Кольору «спокійно» тут немає навмисно: перемир'я не означає, що безпечно. Без цього файлу карта працює так само.
(() => {
  const WARN = 'Небезпека лишається: не ігноруйте тривог', K = { fpv: ['FPV', 'FPV', 'FPV'], drone: ['шахед', 'шахеди', 'шахедів'], arty: ['артобстріл', 'артобстріли', 'артобстрілів'], missile: ['ракета', 'ракети', 'ракет'], kab: ['КАБ', 'КАБ', 'КАБ'], molniya: ['«Молнія»', '«Молнії»', '«Молній»'], lancet: ['«Ланцет»', '«Ланцети»', '«Ланцетів»'] };
  let S = null, st0 = null, skew = 0, got = 0, D = null, lastN = null;
  const css = document.createElement('style');
  css.textContent = `#trc{display:block;width:calc(100% - 24px);margin:0 12px 8px;padding:7px 12px 8px;border-radius:14px;background:rgba(255,255,255,.045);border:1px solid var(--line2);text-align:left;color:var(--tx);flex:none}
#trc[hidden]{display:none}
#trc .r{display:flex;align-items:baseline;justify-content:space-between;gap:10px;font-size:12.5px;line-height:1.35;color:#cfd3e6;white-space:nowrap}
#trc .r span{min-width:0;overflow:hidden;text-overflow:ellipsis}#trc .r span+span{flex:none}
#trc b{font-size:15.5px;font-weight:800;color:#fff}#trc b.hot{color:var(--hot)}
#trc small{display:block;margin-top:1px;font-size:11.5px;line-height:1.3;color:#ffc75c;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(max-width:359px){#trc .r{font-size:11px;gap:6px}#trc b{font-size:14px}#trc small{font-size:10.5px}}
body.replay #trc{display:none}
#trcB .tn{font-size:34px;font-weight:820;line-height:1.1;letter-spacing:-1px}#trcB .tn.hot{color:var(--hot)}#trcB p{margin:8px 0;line-height:1.45}#trcB .w{color:#ffc75c;font-weight:700}
#trcB li{display:flex;gap:10px;padding:7px 0;border-top:1px solid rgba(255,255,255,.08);font-size:13.5px}#trcB ul{list-style:none;padding:0;margin:8px 0}#trcB li i{font-style:normal;color:#9aa4b8;flex:none}#trcB li small{display:block;color:#9aa4b8}
#trcB .note{padding:6px 0 0}`;
  document.head.appendChild(css);
  const el = document.createElement('button'); el.id = 'trc'; el.type = 'button'; el.hidden = true;
  el.innerHTML = '<span class="r"><span><b class="num" id="trcT"></b> <span id="trcL"></span></span><span>порушень РФ: <b class="num" id="trcN"></b></span></span><small id="trcW"></small>';
  $('#askCard').before(el);
  const box = document.createElement('div'); box.className = 'mdl'; box.id = 'trcM'; box.innerHTML = '<div><button class="x" aria-label="Закрити">✕</button><div id="trcB"></div></div>';
  document.body.appendChild(box); const shut = () => box.classList.remove('show'); box.querySelector('.x').onclick = shut; box.onclick = e => { if (e.target === box) shut(); };

  const now = () => Date.now() + skew;
  const left = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), p = x => String(x).padStart(2, '0'); return p(Math.floor(s / 3600)) + ':' + p(Math.floor(s / 60) % 60) + ':' + p(s % 60); };
  const day = t => new Date(t).toLocaleString('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const old = () => !S.ok || Date.now() - got > 75000;   // канал не читається або немає зв'язку — число могло вирости
  const num = n => n == null ? '…' : (old() ? '≥ ' : '') + n;
  const set = (id, t) => { const x = $(id); if (x.textContent !== t) x.textContent = t; };
  function tick() {
    const s = window.__st;
    if (s && s !== st0) { st0 = s; got = Date.now(); if (isFinite(s.now)) skew = s.now - got; S = s.peremyrya || null; if (S && S.n != null) lastN = S.n; else if (S) S.n = lastN; }
    const t = now(), on = !!S && t >= S.from && t < S.until;
    if (el.hidden === on) el.hidden = !on;
    if (!on) { shut(); return; }
    if (document.hidden) return;
    const end = t >= S.to;
    set('#trcT', end ? '' : left(S.to - t)); set('#trcL', end ? 'Перемир’я закінчилось' : 'до кінця перемир’я');
    set('#trcN', num(S.n)); $('#trcN').classList.toggle('hot', S.n > 0); set('#trcW', WARN);
    const c = $('#trcC'); if (c && box.classList.contains('show')) set('#trcC', end ? 'закінчилось' : 'лишилось ' + left(S.to - t));
  }
  function draw() {
    const d = D || {}, by = Object.entries(d.by || {}).sort((a, b) => b[1] - a[1]), n = d.n != null ? d.n : S.n;
    const L = (d.list || []).slice().reverse();
    $('#trcB').innerHTML = `<h3>Перемир’я · <span class="num" id="trcC"></span></h3><p>${esc(day(S.from))} – ${esc(day(S.to))}</p><p class="w">⚠️ ${WARN}.</p>
<div class="sec">Порушень РФ на Нікопольщині</div><div class="tn num${n > 0 ? ' hot' : ''}">${esc(num(n))}</div>${by.length ? `<p>${by.map(([k, c]) => `${c} ${esc(plural(c, ...(K[k] || [k, k, k])))}`).join(' · ')}</p>` : ''}
${L.length ? `<ul>${L.slice(0, 60).map(v => `<li><i class="num">${hm(v.t)}</i><span>${esc((K[v.kind] || [v.kind])[0].replace(/^./, x => x.toUpperCase()))}${v.place ? ' · ' + esc(v.place) : ''}<small>${v.live ? 'загроза триває' : esc(v.end || 'завершено')}</small></span></li>`).join('')}</ul>${L.length > 60 ? `<p><small>і ще ${L.length - 60} раніше</small></p>` : ''}` : ''}
<div class="note">Як рахуємо: одна ціль РФ (FPV, шахед, ракета, КАБ) або один артобстріл, про які канал @${esc(d.channel || 'ShoKudaNik')} написав від початку перемир’я, — одне порушення. Не рахуємо цілей, що вилетіли раніше, розвідників${d.doubt ? ' (зараз таких ' + d.doubt + ')' : ''} і «потенційної загрози». Це лише Нікопольщина, і канал бачить не все, тож насправді порушень може бути більше.</div>`;
    tick();
  }
  el.onclick = async () => { if (!S) return; draw(); box.classList.add('show'); try { const r = await fetch('api/peremyrya', { cache: 'no-store' }); if (r.ok) { const d = await r.json(); if (!d.off) { D = d; if (S && box.classList.contains('show')) draw(); } } } catch { } };
  setInterval(() => { try { tick(); } catch { } }, 1000); tick();
})();
