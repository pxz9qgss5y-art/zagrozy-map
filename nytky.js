'use strict';
// Нитки каналу: який новий допис продовжує який старий. Основний канал веде кожну ціль одним дописом: оновлюючи, пише новий з усіма
// старими рядками, а попередній видаляє. Коли кілька FPV летять разом, їхні перші рядки однакові («23:12 Марганецька МТГ, 23:17 Іллінка»),
// тому «схожий рядок» — не доказ: 25.12 о 23:19 дві різні цілі мали один номер, і номер переходив з однієї на іншу.
// Правила: новий допис продовжує лише той, усі рядки якого він повторює (у довшому канал інколи виправляє один рядок); один старий допис
// продовжується один раз; допис, що й далі стоїть, — окрема ціль; з кількох однакових — той, який канал прибрав одразу після нового.
const MIN = 60000, STAND = 90000, LATE = 200000, GAP = 90 * MIN;
const mins = k => +k.slice(0, 2) * 60 + +k.slice(3, 5);
const within = (a, b) => { for (const x of a) if (!b.has(x)) return false; return true; };
function goesOn(a, b) {   // рядки «23:17 іллінка»: a ⊂ b, а в довшому — один виправлений рядок
  // найперший рядок (з чого ціль почалась) у короткому дописі має збігатись точно: «23:17 Іллінка, 23:11 Марганецька МТГ» і «23:17 Іллінка, 23:12 Марганецька МТГ» — дві FPV
  let miss = 0, i = 0; for (const x of a) { i++; if (b.has(x)) continue; if (a.size < 2 || ++miss > 1 || a.size === 2 && i === 2) return false;
    const n = x.slice(6), t = mins(x); let ok = false; for (const y of b) if (!a.has(y) && (y.slice(6) === n && Math.abs((mins(y) - t + 2160) % 1440 - 720) <= 2 || y.slice(0, 5) === x.slice(0, 5) && a.size > 2)) { ok = true; break; } if (!ok) return false; }
  return a.size > 0;
}
// Допис стоїть, але новіший повторив усі його рядки хвилина в хвилину, і рядків чимало — це забутий допис, а не друга ціль: двоє не пролітають ті самі
// три місця в ті самі хвилини (2.01, 16:25, №115: канал не прибрав допис із шести рядків, і один шахед став двома, №115 і №116; перший висів над Доброю
// Надією ще 24 хв). За десять днів із 948 таких дописів про шахедів і FPV стояв далі лише цей. FPV часто летять хвилею з однаковим початком, тож для них — п'ять рядків
const left = (a, b) => a.core.size >= (a.type === 'drone' ? 3 : 5) && within(a.core, b.core);
// L: [{ id, t, type, core:Set, n (скільки рядків із місцями: те саме місце в ту саму хвилину буває двічі), ended, del (коли помічено, що канал його прибрав), stands }] одного каналу → Map(id → id попереднього)
function link(L, now, opt = {}) {
  const S = L.slice().sort((a, b) => a.id - b.id), prev = new Map(), used = new Set();
  const pass = same => { for (let j = 0; j < S.length; j++) { const b = S[j]; if (!b.core.size || prev.has(b.id)) continue; let best = null, bs = null;
    for (let i = j - 1; i >= 0 && i >= j - 80; i--) { const a = S[i];
      if (used.has(a.id) || a.type !== b.type || !a.core.size || b.t - a.t > GAP || !goesOn(a.core, b.core)) continue;
      const grow = b.core.size > a.core.size || (b.n || 0) > (a.n || 0) || b.ended && !a.ended; if (grow === same) continue;
      if (a.ended && (a.core.size < 2 || !grow)) continue;   // завершена ціль: наступна FPV часто летить тими самими місцями
      let ev = 0; const d = opt.blind ? 0 : a.del || 0;
      if (d) { if (d - b.t > LATE) continue; ev = d >= b.t - 5000 ? 2 : b.t - d < MIN ? 1 : -1; }
      else if (!opt.blind && a.stands && now - Math.max(b.t, b.seen || 0) > STAND && !left(a, b)) continue;   // стоїть і далі — це інша ціль
      if (same && !(ev === 2 && d - b.t < STAND)) continue;
      const s = [within(a.core, b.core) ? 1 : 0, a.ended ? 0 : 1, ev, a.core.size, opt.newest ? a.id : -a.id]; let k = 0; if (best) while (k < s.length && s[k] === bs[k]) k++;
      if (!best || k < s.length && s[k] > bs[k]) { best = a; bs = s; } }
    if (best) { prev.set(b.id, best.id); used.add(best.id); } } };
  pass(false); pass(true);   // спершу — справжні продовження; той самий текст ще раз — це друга FPV з тих самих місць, хіба що перший допис прибрано одразу
  return prev;
}
module.exports = { link, goesOn };
