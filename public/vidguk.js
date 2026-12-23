'use strict';
// Прохання оцінити карту: картка над списком, а в згорнутої вкладки — тихе сповіщення (лише якщо людина вже дозволила сповіщення).
// Коли просити, вирішує сервер (поле ask у /api/status), а тут — чи тихо зараз біля цієї людини. Будь-яка близька загроза ховає картку.
(function(){
 const NEAR=15,CALM=2*60000,T0=Date.now();
 let want=/[?&]vidguk=/.test(location.search);
 const card=()=>$('#askCard'),fbOn=()=>$('#fb').classList.contains('show');
 // тихо: немає активних цілей і щойно завершених біля людини чи її місць; де вона — не знаємо, то в усьому районі
 function calm(){const now=Date.now(),my=P.places.concat(me?[{lat:me.lat,lon:me.lon}]:[]);
  return data.every(e=>{if(e.status==='ended'&&now-e.t>CALM)return true;const l=e.pts[e.pts.length-1];
   return !!l&&!e.nopos&&my.length>0&&my.every(p=>km(l,p)>Math.max(NEAR,2*(p.r||0)))})}
 const fresh=()=>Date.now()-stOk<45000&&dataFresh();   // немає зв'язку — не знаємо, чи тихо
 const free=()=>!REPLAY&&!P.tv&&!P.elder&&!fbOn()&&!PIN&&!document.querySelector('.mdl.show');
 const cur=()=>{const a=window.__st&&window.__st.ask;return a&&Date.now()<a.until&&ls.get('askDone','')!==a.id?a:null};
 const closeNote=()=>{try{navigator.serviceWorker&&navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(l=>l.forEach(n=>{if(/^prohannia/.test(n.tag))n.close()})).catch(()=>{})}catch{}};
 window.askHide=()=>{const c=card();if(c&&c.innerHTML)c.innerHTML=''};
 window.askDone=()=>{const a=window.__st&&window.__st.ask;if(a)ls.set('askDone',a.id);askHide();closeNote()};
 function show(a){const c=card();if(!c||c.innerHTML)return;
  c.innerHTML='<div class="pcard"><b>Як вам карта?</b>Оцініть анонімно, це займе хвилину.<div class="askb"><button class="pcOn">Оцінити</button><button class="askN">Не зараз</button></div></div>';
  c.querySelector('.pcOn').onclick=()=>openFb(true);c.querySelector('.askN').onclick=askDone}
 async function note(a){   // вкладка згорнута, але браузер її ще не приспав
  if(!('Notification' in window)||Notification.permission!=='granted'||ls.get('askNote','')===a.id)return;
  const h=new Date().getHours();if(h<10||h>=20||(P.quietOn&&(P.qFrom>P.qTo?h>=P.qFrom||h<P.qTo:h>=P.qFrom&&h<P.qTo)))return;
  if(a.push&&await curSub())return;   // цій людині сповіщення надішле сервер
  const r=await swReady();if(!calm()||!document.hidden||ls.get('askNote','')===a.id)return;ls.set('askNote',a.id);
  await r.showNotification(a.title,{body:a.body,tag:'prohannia-'+a.id,silent:true,icon:'/icon-192.png',badge:'/icon-192.png',data:{url:'/?vidguk=1'}})}
 window.askTick=function(){
  const a=cur();if((!a&&!want)||!fresh()||!calm())return askHide();
  if(document.hidden){if(a)note(a).catch(()=>{});return}
  if(!free())return;
  if(want){want=false;openFb(true);return}   // людина торкнулась сповіщення
  if(Date.now()-T0<20000||view!=='list')return;
  show(a)};
 navigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',m=>{if(/[?&]vidguk=/.test(m.data&&m.data.open||''))want=true});
 setInterval(()=>{try{askTick()}catch{}},3000);
})();
