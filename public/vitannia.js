'use strict';
// Привітання на карті (текст — vitannia.json): вікно з кнопкою збору. Дотик до сповіщення відкриває його одразу; хто сповіщення не отримав,
// бачить його раз сам — лише коли біля нього тихо й нічого іншого не відкрито. Небезпека закриває вікно, і воно повернеться, коли стане спокійно.
(function(){
 const NEAR=15,CALM=2*60000,T0=Date.now(),RE=/[?&]vitannia=/;
 let want=RE.test(location.search),asked=false,told=false,mine=null,ticks=0,busy=false,chk=0,txt=null;
 const box=()=>$('#help'),shown=()=>box().classList.contains('show')&&!!document.querySelector('#helpB .vitM');
 const cur=()=>{const a=window.__st&&window.__st.vit;return a&&Date.now()<a.until&&ls.get('vitDone','')!==a.id?a:null};
 const fresh=()=>Date.now()-stOk<45000&&dataFresh(),red=()=>$('#lvl').classList.contains('l3');
 const my=()=>P.places.concat(me?[{lat:me.lat,lon:me.lon}]:[]);
 // ціль поруч: активна або щойно завершена, у 15 км від людини чи її місць
 const near=()=>{const m=my(),now=Date.now();return m.length>0&&data.some(e=>{if(e.status==='ended'&&now-e.t>CALM)return false;const l=e.pts[e.pts.length-1];
  return !l||e.nopos||m.some(p=>km(l,p)<=Math.max(NEAR,2*(p.r||0)))})};
 // де людина, не знаємо — чекаємо 3 хв без нових точок у всьому районі
 const calm=()=>!red()&&!near()&&(my().length>0||!data.some(e=>e.status!=='ended'&&Date.now()-e.t<3*60000));
 const free=()=>!REPLAY&&!P.tv&&!PIN&&view==='list'&&!document.querySelector('.mdl.show,#fb.show')&&!/INPUT|TEXTAREA/.test((document.activeElement||{}).tagName||'');
 const post=(s,vit)=>fetch('api/push/check',{method:'POST',body:JSON.stringify({sub:s.toJSON(),vit}),signal:TO(8000)}).then(r=>r.json());
 function done(){if(!mine)return;const id=mine;mine=null;if(ls.get('vitDone','')===id)return;ls.set('vitDone',id);
  try{navigator.serviceWorker&&navigator.serviceWorker.ready.then(r=>r.getNotifications()).then(l=>l.forEach(n=>{if(n.tag==='prohannia-'+id)n.close()})).catch(()=>{})}catch{}
  curSub().then(s=>s&&post(s,'seen')).catch(()=>{})}   // прочитала тут — сповіщення вже не треба
 async function show(){if(busy)return false;busy=true;
  try{if(!txt){const r=await fetch('vitannia.json',{signal:TO(10000)});if(!r.ok)return false;txt=await r.json()}
   if(red()||near()||document.querySelector('.mdl.show'))return false;
   const pid=!document.body.classList.contains('pvNoPid'),ps=String(txt.body).split('\n\n');   // збір сховав власник — без прохання й кнопки
   $('#helpB').innerHTML=`<div class="vitM"><h3>${esc(txt.title)}</h3>${(pid?ps:ps.slice(0,1)).map(p=>`<p>${esc(p)}</p>`).join('')}<div class="vitF">${pid?`<button class="pidGo">${HEART}${esc(txt.btn)}</button>`:''}<button class="vitX">Закрити</button></div></div>`;
   const g=$('#helpB .pidGo');if(g)g.onclick=()=>{done();openPid()};$('#helpB .vitX').onclick=()=>{box().classList.remove('show');done()};
   box().classList.toggle('vitO',!!P.elder);box().classList.add('show');mine=String(txt.id);ticks=0;return true}
  catch{return false}finally{busy=false}}
 // небезпека важливіша: ховаємо, але прочитаним не вважаємо
 window.vitHide=()=>{if(shown()){mine=null;if(asked)want=told=true;box().classList.remove('show')}};
 // підписаним привітання приносить сповіщення; тут воно лише для тих, кому не дійшло
 async function auto(){const s=await curSub();if(!s)return true;try{return (await post(s,'got')).vit!==true&&Date.now()-T0>90000}catch{return false}}
 window.vitTick=async function(){
  if(document.hidden)return;
  if(shown()){if(red()||near())vitHide();else if(mine&&++ticks===10){const id=mine;done();mine=id}return}   // пів хвилини на екрані — прочитано
  if(mine){done();return}   // людина закрила вікно
  if(!fresh())return;
  if(want){if(red()||near()){if(!told){told=true;tip('Поруч загроза: привітання відкриється, коли стане спокійно')}return}
   if(await show()){want=false;asked=true;if(RE.test(location.search))try{history.replaceState(null,'',location.pathname)}catch{}}return}
  if(!cur()||Date.now()-T0<8000||!free()||!calm()||Date.now()-chk<30000||busy)return;
  chk=Date.now();if(await auto()&&cur()&&free()&&calm()&&await show())asked=false};
 navigator.serviceWorker&&navigator.serviceWorker.addEventListener('message',m=>{if(RE.test(m.data&&m.data.open||'')){want=true;told=false;vitTick()}});
 setInterval(()=>{vitTick().catch(()=>{})},3000);
})();
