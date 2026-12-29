// Додається до сторінки карти лише в програмі для Windows: повідомляє програмі «Мої місця», «Тихі години» й вибрані громади
// і в розділі «Сповіщення» веде до налаштувань програми (вебсповіщень у цьому вікні немає, їх надсилає сама програма).
(() => {
  if (window !== window.top || location.origin !== '%ORIGIN%') return;
  const post = m => { try { chrome.webview.postMessage(m); } catch { } };
  window.ZagrozyApp = { windows: 1, hrom: 1, settings() { post('settings'); } };
  try { localStorage.setItem('tm_pcHide', 'true'); } catch { }   // картка «Увімкнути сповіщення» — про браузер
  const get = (k, d) => { try { const v = localStorage.getItem('tm_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
  let was = '';
  const sync = () => {
    const m = JSON.stringify({ places: JSON.stringify(get('places', []) || []), quiet: get('quietOn', false) === true, qf: +get('qFrom', 23), qt: +get('qTo', 7), hroms: typeof window.APPhrom === 'function' ? APPhrom() : null });   // null — стара сторінка: вибір лишається, який був
    if (m !== was) { was = m; post(m); }
  };
  addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style'); s.textContent = '*{scrollbar-width:thin;scrollbar-color:#4a5263 transparent}'; document.head.appendChild(s);   // темні смуги прокрутки
    sync(); setInterval(sync, 1500);
    if (typeof window.pushUI === 'function') window.pushUI = async () => {
      const q = s => document.querySelector(s), st = q('#pushSt'), on = q('#pushOn'), te = q('#pushTest');
      if (!st || !on) return;
      const g = st.closest('.grp'), h = g && g.previousElementSibling;
      if (h && h.classList.contains('sec')) h.textContent = 'Сповіщення';
      st.className = 'pst ok';
      st.textContent = 'Сповіщення надсилає сама програма, навіть коли її вікно закрите. Радіус місць — вище, решта — у налаштуваннях програми.';
      on.style.display = ''; on.textContent = '⚙ Налаштування програми'; on.onclick = () => ZagrozyApp.settings();
      if (te) te.style.display = 'none';
      if (g) for (const k of ['pushAll', 'pushPred']) { const b = g.querySelector('[data-k="' + k + '"]'), r = b && b.closest('.row'); if (r) r.style.display = 'none'; }
    };
    if (typeof window.pushCard === 'function') window.pushCard = async () => { const c = document.querySelector('#pushCard'); if (c) c.innerHTML = ''; };
  });
})();
