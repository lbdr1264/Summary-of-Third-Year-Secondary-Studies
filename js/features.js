(function(){
const A=window.App,$=s=>document.querySelector(s),L=A.LESSONS;
const el=(t,c,h)=>{const e=document.createElement(t);e.className=c||'';e.innerHTML=h||'';return e};
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},put=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const norm=s=>String(s).replace(/[\u064B-\u0652]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي');
const all=L.flatMap(l=>l.questions.map(q=>({q,l})));
function box(title,html){const o=el('div','modal-overlay',`<div class="modal-dialog fx-dlg" role="dialog"><div class="modal-header"><h3>${title}</h3><button class="modal-close">✕</button></div><div class="modal-body">${html}</div></div>`);
 o.onclick=e=>{if(e.target===o||e.target.closest('.modal-close'))o.remove()};document.body.append(o);return o}
const bar=el('div','fx-bar',`<input id="fx-q" class="text-input" type="search" placeholder="🔍 ابحث، مثلًا: فوسفات"><div id="fx-res"></div>
<div class="fx-btns">${[['resume','▶️ كمّل من حيث وقفت'],['report','📊 مستواك فين؟'],['map','📍 لعبة الخريطة'],['cert','🎓 الشهادة'],['qr','📱 QR'],['big','🔎 كبّر الخط'],['small','🔍 صغّر الخط']].map(b=>`<button class="btn btn-ghost" data-fx="${b[0]}">${b[1]}</button>`).join('')}</div>`);
$('#view-home .hero-card').after(bar);
$('#fx-q').oninput=e=>{const t=norm(e.target.value.trim()),r=$('#fx-res');r.innerHTML='';if(t.length<2)return;
 const hits=[...L.filter(l=>norm(l.title+JSON.stringify(l.summary)).includes(t)).map(l=>['📖 ملخص: '+l.title,()=>A.summary(l.id)]),
 ...all.filter(x=>norm(x.q.prompt).includes(t)).slice(0,8).map(x=>['❓ '+x.q.prompt,()=>A.practice([x.q],'نتيجة البحث')])];
 if(!hits.length)r.textContent='مفيش نتايج، جرّب كلمة تانية';
 hits.forEach(([n,f])=>{const b=el('button','fx-hit');b.textContent=n.replace(/\{\{err:([^}]+)\}\}/g,'$1').replace(/\{\{blank\}\}/g,'ـــــــ').replace(/<[^>]*>/g,'');b.onclick=f;r.append(b)})};
const pct=qs=>Math.round(100*qs.filter(x=>A.state().solved[x.q.id]==='correct').length/(qs.length||1));
const row=(n,p)=>`<div class="fx-row"><span>${n}</span><progress max="100" value="${p}"></progress><b>${p}%</b></div>`;
const zoom=d=>{const z=Math.min(1.3,Math.max(.9,get('fx-zoom',1)+d));put('fx-zoom',z);document.body.style.zoom=z};zoom(0);
const places=[['الحديد','الواحات البحرية',28.35,28.9],['الحديد','أسوان',32.9,24.1],['الفوسفات','أبو طرطور',29.8,25.4],['الفوسفات','السباعية',32.7,25.2],['المنجنيز','أم بجمة',33.4,29],['الفحم','المغارة',33.4,30.7]];
const acts={
big:()=>zoom(.1),small:()=>zoom(-.1),
resume(){const s=get('fx-last');if(!s)return box('لسه ما بدأتش','<p>افتح أي درس، وبعدها هتقدر تكمّل من هنا.</p>');
 const qs=s.ids.map(id=>all.find(x=>x.q.id===id)?.q).filter(Boolean);A.practice(qs.slice(s.i),'كمّل مذاكرتك')},
report(){const types={mcq:'اختر',tf:'صح أم خطأ',correct:'صوّب',fill:'أكمل',essay:'مقالي'};
 const o=box('📊 نسبة الإجابات الصحيحة',L.map(l=>row(l.title,pct(all.filter(x=>x.l===l)))).join('')+'<hr>'+Object.entries(types).map(([k,n])=>row(n,pct(all.filter(x=>x.q.type===k)))).join('')+'<button class="btn btn-primary">🎯 ذاكر نقط ضعفي</button>');
 o.querySelector('.btn-primary').onclick=()=>{const s=A.state().solved;const rank=x=>s[x.q.id]==='wrong'?0:s[x.q.id]==='partial'?1:2;
  const qs=all.filter(x=>s[x.q.id]!=='correct').sort((a,b)=>rank(a)-rank(b)||pct(all.filter(y=>y.l===a.l))-pct(all.filter(y=>y.l===b.l))).slice(0,15).map(x=>x.q);o.remove();if(qs.length)A.practice(qs,'نقط ضعفك')}},
map(){let i=0,score=0,miss=false;const X=v=>(v-24.5)*30,Y=v=>(32-v)*33;
 const o=box('📍 دوس على المكان الصح',`<p id="fx-ask"></p><svg viewBox="0 0 370 340" class="fx-map" direction="ltr"><path d="M${[[25,31.6],[29,30.9],[30.5,31.5],[32.3,31.3],[34.2,31.3],[34.9,29.5],[34.3,27.8],[32.6,30],[33.9,27.2],[36.9,22],[25,22]].map(p=>X(p[0])+','+Y(p[1])).join('L')}Z"/>${places.map((p,n)=>`<circle data-n="${n}" cx="${X(p[2])}" cy="${Y(p[3])}" r="9" tabindex="0"/>`).join('')}</svg><p id="fx-msg" aria-live="polite">خريطة تقريبية للتدريب</p>`);
 const ask=()=>o.querySelector('#fx-ask').textContent=i<places.length?`فين ${places[i][0]} في ${places[i][1]}؟`:`خلصت! ${score} من ${places.length} من أول محاولة`;ask();
 const pick=e=>{const c=e.target.closest('circle');if(!c||i>=places.length)return;const ok=+c.dataset.n===i;
  o.querySelector('#fx-msg').textContent=ok?'✅ صح: '+places[i][1]:'❌ ده '+places[+c.dataset.n][1]+'، حاول تاني';
  if(ok){if(!miss)score++;c.classList.add('ok');i++;miss=false;ask()}else miss=true};
 const s=o.querySelector('svg');s.onclick=pick;s.onkeydown=e=>{if(e.key==='Enter')pick(e)}},
cert(){const n=L.filter(l=>(A.state().lessonBest[l.id]?.percent||0)>=70).length;
 if(n<L.length)return box('🎓 الشهادة',`<p>الشهادة بتتفتح لما تجيب 70% أو أكتر في كل درس.</p>${row('خلصت '+n+' من '+L.length,Math.round(100*n/L.length))}`);
 const o=box('🎓 شهادة إتقان','<div class="fx-cert"><h2>شهادة إتقان</h2><p>تُمنح للطالب</p><h1></h1><p>لإتقانه الدروس العشرة الأولى في الدراسات الاجتماعية</p><p></p></div><button class="btn btn-primary">🖨️ طباعة / حفظ PDF</button>');
 o.querySelector('h1').textContent=A.state().studentName;o.querySelector('.fx-cert p:last-child').textContent=new Date().toLocaleDateString('ar-EG');o.querySelector('.btn-primary').onclick=()=>print()},
qr(){const o=box('📱 افتح الموقع على موبايلك','<div id="fx-qr"></div><p></p>'),p=o.querySelector('p');
 if(!location.protocol.startsWith('http')||!window.QRCode)return p.textContent='الـ QR بيظهر بعد رفع الموقع على استضافة ومع وجود نت أول مرة.';
 new QRCode(o.querySelector('#fx-qr'),location.href.split('#')[0]);p.textContent=location.href}};
bar.onclick=e=>{const k=e.target.dataset.fx;if(k)acts[k]()};
const foot=$('#summary-modal .modal-footer'),b3=el('button','btn btn-ghost','🖨️ طباعة');
foot.prepend(b3);b3.onclick=()=>print();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
})();
