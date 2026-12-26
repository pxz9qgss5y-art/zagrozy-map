// Вигляд карти, який задав її власник в адмін-панелі: назва й кольори типів, написи, оголошення, рівень, свої позначки, оформлення.
// Дані приходять разом зі сторінкою (window.__PR), далі — наживо через потік. Поки власник нічого не міняв, цей файл нічого не робить.
(()=>{'use strict';
let V=window.__PR||null,ver=V?V.ver:'',busy=false;
const T0=Object.fromEntries(Object.entries(T).map(([k,t])=>[k,{n:t.n,c:t.c}])),lay=L.layerGroup().addTo(map),now=()=>Date.now(),q=s=>document.querySelector(s);
const st=document.createElement('style');st.textContent=`.pvb{position:fixed;left:12px;right:12px;z-index:999;margin:0 auto;max-width:480px;background:rgba(17,21,32,.96);color:#eef1f8;border:1px solid rgba(255,255,255,.16);border-left:4px solid #3d8bff;border-radius:16px;padding:12px 44px 12px 14px;font-size:14.5px;line-height:1.42;box-shadow:0 10px 30px rgba(0,0,0,.45);max-height:38vh;overflow:auto;-webkit-overflow-scrolling:touch}
.pvb.warn{border-left-color:#ff3d5a}.pvb b{display:block;font-size:15.5px;margin:0 0 3px}.pvb p{margin:0;white-space:pre-line;overflow-wrap:anywhere}.pvb .x{position:absolute;right:4px;top:4px;width:40px;height:40px;border:0;background:none;color:inherit;font-size:17px;cursor:pointer}.pvb .e{margin-top:10px;padding:9px 14px;border-radius:11px;border:1px solid #3a4560;background:#1e2740;color:inherit;font:600 14px inherit;cursor:pointer}
#pvO{top:calc(env(safe-area-inset-top) + 160px)}#pvI{top:calc(env(safe-area-inset-top) + 160px);z-index:1001}
.pvm{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;color:#fff;font:700 12px/1.2 -apple-system,system-ui,sans-serif;text-align:center}.pvm i{display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:rgba(12,15,24,.92);border:2.5px solid var(--c);font:14px/1 system-ui;font-style:normal}.pvm i.d{width:14px;height:14px;background:var(--c);border-color:#fff;border-width:2px}
.pvm span{max-width:150px;padding:2px 7px;border-radius:9px;background:rgba(12,15,24,.86);border:1px solid var(--c);overflow-wrap:anywhere}.pvm.t span{font-size:14px;background:none;border:0;color:var(--c);text-shadow:0 0 3px #000,0 0 3px #000,0 1px 4px #000}body.pvNoFb .fbOpen{display:none!important}
#tpF{position:fixed;inset:0;z-index:4900;background:#0b0f17;padding-bottom:env(safe-area-inset-bottom)}#tpF iframe{display:block;width:100%;height:100%;border:0}#tpF button{position:absolute;left:calc(env(safe-area-inset-left) + 12px);top:calc(env(safe-area-inset-top) + 10px);height:44px;padding:0 16px;border-radius:22px;border:1px solid rgba(255,255,255,.22);background:rgba(11,15,23,.86);color:#fff;font:600 15px -apple-system,system-ui,sans-serif;cursor:pointer}`;document.head.append(st);

// ---------- Написи ----------
const key=s=>s.replace(/\s+/g,' ').trim().replace(/\d+/g,'#'),orig=new Map();let tx=new Map(),mo=null;
function one(n){if(!n.nodeValue||!n.parentElement||/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentElement.tagName))return;const o=orig.get(n);if(o&&o.now===n.nodeValue)return;const to=tx.get(key(n.nodeValue));if(to===undefined)return;
 const d=n.nodeValue.match(/\d+/g)||[],was=n.nodeValue;let i=0;const out=was.match(/^\s*/)[0]+to.replace(/#/g,()=>d[i++]??'')+was.match(/\s*$/)[0];if(out===was)return;orig.set(n,{was,now:out});n.nodeValue=out}
function walk(r){if(r.nodeType===3)return one(r);if(r.nodeType!==1)return;const w=document.createTreeWalker(r,4);let n;while(n=w.nextNode())one(n)}
function texts(list){const m=new Map(Object.values(list||{}).map(x=>[x.from,x.to]));for(const[n,o]of orig)if(n.isConnected&&n.nodeValue===o.now&&m.get(key(o.was))!==tx.get(key(o.was)))n.nodeValue=o.was;orig.clear();tx=m;
 if(!tx.size){if(mo)mo.disconnect();mo=null;return}walk(document.body);
 if(!mo){mo=new MutationObserver(L=>{for(const m of L){if(m.type==='characterData')one(m.target);else m.addedNodes.forEach(walk)}if(orig.size>4000)for(const n of orig.keys())if(!n.isConnected)orig.delete(n)});mo.observe(document.body,{childList:true,subtree:true,characterData:true})}}

// ---------- Оголошення й картка позначки ----------
const box=(id,lv,h,shut)=>{let b=q('#'+id);if(!b){b=document.createElement('div');b.id=id;b.setAttribute('role','status');document.body.append(b)}b.className='pvb '+(lv||'');b.innerHTML=h+'<button class="x" aria-label="Закрити">✕</button>';b.querySelector('.x').onclick=()=>{b.remove();if(shut)shut()};return b};
let oId='';function ogol(o){if(!o||ls.get('ogolX','')===o.id){const b=q('#pvO');if(b)b.remove();oId='';return}if(oId===o.id&&q('#pvO'))return;oId=o.id;box('pvO',o.lv,(o.t?'<b>'+esc(o.t)+'</b>':'')+(o.d?'<p>'+esc(o.d)+'</p>':''),()=>ls.set('ogolX',o.id))}
function info(o){const b=box('pvI','',`<b>${esc(o.n||'Позначка')}</b>${o.d?'<p>'+esc(o.d)+'</p>':''}${o.till?'<p style="opacity:.65;margin-top:5px">до '+new Date(o.till).toLocaleString('uk-UA',{timeZone:TZ,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'</p>':''}${window.RED?'<button class="e">✎ Змінити</button>':''}`);b.style.borderLeftColor=o.c;const e=b.querySelector('.e');if(e)e.onclick=()=>{b.remove();RED.obj(o.id)}}

// ---------- Свої позначки ----------
const mid=o=>{if(o.k==='zone'){const n=o.pts.length;return[o.pts.reduce((a,p)=>a+p[0],0)/n,o.pts.reduce((a,p)=>a+p[1],0)/n]}return o.k==='line'?o.pts[o.pts.length>>1]:o.pts[0]};
let oSig='';function objs(list,force){const s=JSON.stringify(list||[]);if(s===oSig&&!force)return;oSig=s;lay.clearLayers();
 for(const o of list||[]){const dash=o.dash?'7 6':'',c=o.c;if(o.k==='line')L.polyline(o.pts,{color:c,weight:3.4,opacity:.95,dashArray:dash,interactive:false}).addTo(lay);
  else if(o.k==='zone')L.polygon(o.pts,{color:c,weight:2,opacity:.9,dashArray:dash,fillColor:c,fillOpacity:.17,interactive:false}).addTo(lay);
  else if(o.k==='circle')L.circle(o.pts[0],{radius:o.r*1000,color:c,weight:2,opacity:.9,dashArray:dash,fillColor:c,fillOpacity:.13,interactive:false}).addTo(lay);
  const ic=o.k==='point'?`<i class="${o.i?'':'d'}">${esc(o.i||'')}</i>`:o.k==='text'||o.n?'':'<i class="d"></i>';
  L.marker(mid(o),{zIndexOffset:300,icon:L.divIcon({className:'',iconSize:[0,0],html:`<div class="pvm ${o.k==='text'?'t':''}" style="--c:${c}">${ic}${o.n?'<span>'+esc(o.n)+'</span>':''}</div>`})}).on('click',()=>info(o)).addTo(lay)}}

// ---------- Рівень, заданий вручну ----------
// Поверх звичайного: те, що стосується саме цієї людини («загроза за 0,8 км від вас»), лишається її власним
const lvl=window.drawLevel;window.drawLevel=function(){lvl();try{teplo()}catch{}const r=V&&V.riven;if(!r||REPLAY||r.till&&now()>r.till)return;const el=q('#lvl');if(el.classList.contains('l3')&&r.lv<3)return;
 el.className='glass l'+r.lv;q('#lvlI').innerHTML=r.lv===1?I.shield:r.lv===2?I.warn:I.alarm;q('#lvlT').textContent=r.t;if(r.d)q('#lvlD').textContent=r.d};

function rizdvo(z){const h=document.documentElement,on=z?z.on&&(!z.till||now()<z.till):now()<Date.parse('2027-01-08T00:00:00+02:00'),l=q('link[href="rizdvo.css"]');if(on===h.classList.contains('rz')&&!!l===on)return;h.classList.toggle('rz',on);if(on&&!l){const n=document.createElement('link');n.rel='stylesheet';n.href='rizdvo.css';document.head.append(n)}else if(!on&&l)l.remove()}
function pid(p){document.body.classList.toggle('pvNoPid',!!p.off);window.PIDU=p.url||'';document.querySelectorAll('a.pidGo').forEach(a=>a.href=pidUrl())}
let tSig='{}';function types(o){const s=JSON.stringify(o||{});if(s===tSig)return;tSig=s;for(const k in T0)if(T[k])Object.assign(T[k],T0[k],o&&o[k]?{...(o[k].n?{n:o[k].n}:{}),...(o[k].c?{c:o[k].c}:{})}:{});try{chips();drawAll(true)}catch{}}
let ttl0=null;function title(t){if(cfg.title&&ttl0===null)ttl0=cfg.title;if(!t&&ttl0===null)return;const n=t||ttl0;if(cfg.title===n)return;cfg.title=n;q('#ttl').textContent=n;document.title=(/^🔇 /.test(document.title)?'🔇 ':'')+n+' — загрози'}

// ---------- Теплова карта замість меню: вмикає власник («Перемир'я»), лише поки в небі тихо ----------
// Сама карта далі працює під нею: перша ж загроза (хоч і прихована фільтром), втрата зв'язку чи рівень, заданий вручну, одразу її прибирають. Назад — за 5 хв тиші.
let loudAt=0;function teplo(){const v=V&&V.tp,f=q('#tpF'),r=V&&V.riven,loud=!dataFresh()||REPLAY||data.some(e=>e.status!=='ended')||r&&r.lv>1&&!(r.till&&now()>r.till);if(loud&&(lastOk||f))loudAt=now();
 const on=v&&!loud&&now()-loudAt>300000&&!window.RED&&ls.get('tpX',0)!==v;if(!on){if(f)f.remove();return}if(f)return;
 const d=document.createElement('div');d.id='tpF';d.innerHTML='<iframe src="teplo" title="Теплова карта перемир’я"></iframe><button>До карти загроз</button>';d.querySelector('button').onclick=()=>{ls.set('tpX',V.tp);d.remove()};document.body.append(d)}

let was=V?{}:{ver:''};function apply(v){const p=was;V=v;ver=v.ver;was=v;types(v.types);texts(v.tx);ogol(v.ogol);objs(v.obj);document.body.classList.toggle('pvNoFb',v.fb===false);pid(v.pid||{});rizdvo(v.rz);if(p.ver!==undefined){title(v.title);
  if((p.vf||'')!==(v.vf||''))fetch('api/front').then(r=>r.json()).then(f=>{FRONT=f&&f.lines&&f.lines.length?f:null;FRONTD=FRONT||FRONTD;drawFront()}).catch(()=>{});
  if((p.vu||'')!==(v.vu||'')&&(P.ukr||UKR))ukrLoad();if((p.vm||'')!==(v.vm||''))loadPlaces()}
 try{drawLevel()}catch{}dispatchEvent(new Event('pravky'))}
async function get(){if(busy)return;busy=true;try{const r=await fetch('api/pravky',{cache:'no-store',signal:TO(10000)});if(r.ok)apply(await r.json())}catch{}finally{busy=false}}
window.PVorig=n=>{const o=orig.get(n);return o&&o.now===n.nodeValue?o.was:null};window.PRon=v=>{if(v&&v.ver!==ver)apply(v)};window.PRver=x=>{if(x!==ver)get()};
if(V)apply(V);setInterval(()=>{try{teplo()}catch{}},1000);setInterval(()=>{if(!V)return;const t=now();if(V.ogol&&V.ogol.till&&t>V.ogol.till||V.riven&&V.riven.till&&t>V.riven.till||(V.obj||[]).some(o=>o.till&&t>o.till))get()},5000);
})();
