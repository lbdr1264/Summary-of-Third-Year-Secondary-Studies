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
const GAMES={
1:[['فحم المغارة',33.4,30.7],['منجنيز أم بجمة',33.4,29],['حديد الواحة البحرية',28.9,28.35],['حديد أسوان',32.9,24.1],['فوسفات سفاجا',33.9,26.7]],
2:[['حديد أسوان',32.9,24.1],['حديد الواحات البحرية',28.9,28.35],['حديد القصير',34.25,26.1],['مصنع الحديد والصلب بالتبين',31.3,29.8]],
3:[['فوسفات سفاجا',33.9,26.7],['فوسفات القصير',34.25,26.1],['فوسفات السباعية',32.7,25.2],['فوسفات أبو طرطور',29.8,25.4],['منجنيز أم بجمة',33.4,29]],
4:[['جبس رأس ملعب',33,29.2],['جباسات البلاح',32.3,30.75],['جبس الغربانيات والحمام',29.4,30.85],['اكتشاف جمسة',33.5,27.65],['نطرون وادي النطرون',30.2,30.4]],
5:[['السد العالي (طاقة مائية)',32.9,23.97],['قناطر إسنا (طاقة مائية)',32.55,25.3],['مجمع بنبان (طاقة شمسية)',32.75,24.55],['الزعفرانة (طاقة رياح)',32.65,29.1],['جبل الزيت (طاقة رياح)',33.5,27.85],['فحم المغارة',33.4,30.7]],
6:[['معمل تكرير الإسكندرية',29.9,31.15],['معمل تكرير مسطرد',31.3,30.15],['معمل تكرير طنطا',31,30.8],['معمل تكرير أسيوط',31.2,27.2],['معمل تكرير السويس',32.55,29.97],['حقل العلمين',28.9,30.8]],
7:[['حقل أبو ماضي',31.35,31.35],['حقل أبو قير البحري',30.1,31.5],['حقل أبو الغراديق',28.3,29.9],['حقل ظهر',31.3,31.95],['حقل أتول',32.3,31.85]],
8:[['محطة الضبعة النووية',28.45,31],['منخفض القطارة',27.5,29.5],['قناطر إسنا',32.55,25.3],['السد العالي',32.9,23.97]],
9:[['القاهرة (مركز السكك الحديدية)',31.24,30.05],['طنطا',31,30.8],['بورسعيد (مدخل قناة السويس)',32.3,31.26],['السويس (نهاية القناة)',32.55,29.97],['قنا',32.72,26.16]],
10:[['مطار القاهرة',31.4,30.1],['ميناء الإسكندرية',29.9,31.2],['مطار مرسى مطروح',27.2,31.35],['ميناء نويبع',34.66,29],['مطار العريش',33.8,31.1],['مطار الأقصر',32.7,25.7]]};
function game(id){let i=0,score=0,miss=false;const l=L.find(x=>x.id===id),places=GAMES[id],order=places.map((p,n)=>n).sort(()=>Math.random()-.5);
 const X=v=>(v-24.5)*30,Y=v=>(32-v)*33;
 document.querySelectorAll('.fx-game').forEach(o=>o.remove());
 const o=box('📍 دوس على المكان الصح',`<select class="text-input">${L.map(x=>`<option value="${x.id}"${x===l?' selected':''}>${x.number}: ${x.title}</option>`).join('')}</select><p class="fx-ask"></p><svg viewBox="0 -12 370 352" class="fx-map" direction="ltr"><path d="M${[[25,31.6],[29,30.9],[30.5,31.5],[32.3,31.3],[34.2,31.3],[34.9,29.5],[34.3,27.8],[32.6,30],[33.9,27.2],[36.9,22],[25,22]].map(p=>X(p[0])+','+Y(p[1])).join('L')}Z"/>${places.map((p,n)=>`<circle data-n="${n}" cx="${X(p[1])}" cy="${Y(p[2])}" r="7" tabindex="0"/>`).join('')}</svg><p class="fx-msg" aria-live="polite">خريطة تقريبية للتدريب</p>`);
 o.classList.add('fx-game');o.querySelector('select').onchange=e=>game(+e.target.value);
 const ask=()=>o.querySelector('.fx-ask').textContent=i<order.length?`فين ${places[order[i]][0]}؟`:`خلصت! ${score} من ${order.length} من أول محاولة`;ask();
 const pick=e=>{const c=e.target.closest('circle');if(!c||i>=order.length||c.classList.contains('ok'))return;const n=+c.dataset.n,ok=n===order[i];
  o.querySelector('.fx-msg').textContent=ok?'✅ صح: '+places[n][0]:'❌ ده '+places[n][0]+'، حاول تاني';
  if(ok){if(!miss)score++;c.classList.add('ok');i++;miss=false;ask()}else miss=true};
 const s=o.querySelector('svg');s.onclick=pick;s.onkeydown=e=>{if(e.key==='Enter')pick(e)}}
const current=()=>L.find(l=>l.title===$('#quiz-lesson-title').textContent)?.id;
const gb=el('button','btn btn-map','📍 لعبة الخريطة');$('#btn-open-summary').before(gb);gb.onclick=()=>game(current()||1);
window.FX={box,el,get,put,all,row};
const acts={
big:()=>zoom(.1),small:()=>zoom(-.1),
resume(){const s=get('fx-last');if(!s)return box('لسه ما بدأتش','<p>افتح أي درس، وبعدها هتقدر تكمّل من هنا.</p>');
 const qs=s.ids.map(id=>all.find(x=>x.q.id===id)?.q).filter(Boolean);A.practice(qs.slice(s.i),'كمّل مذاكرتك')},
report(){const types={mcq:'اختر',tf:'صح أم خطأ',correct:'صوّب',fill:'أكمل',essay:'مقالي'};
 const o=box('📊 نسبة الإجابات الصحيحة',L.map(l=>row(l.title,pct(all.filter(x=>x.l===l)))).join('')+'<hr>'+Object.entries(types).map(([k,n])=>row(n,pct(all.filter(x=>x.q.type===k)))).join('')+'<button class="btn btn-primary">🎯 ذاكر نقط ضعفي</button>');
 o.querySelector('.btn-primary').onclick=()=>{const s=A.state().solved;const rank=x=>s[x.q.id]==='wrong'?0:s[x.q.id]==='partial'?1:2;
  const qs=all.filter(x=>s[x.q.id]!=='correct').sort((a,b)=>rank(a)-rank(b)||pct(all.filter(y=>y.l===a.l))-pct(all.filter(y=>y.l===b.l))).slice(0,15).map(x=>x.q);o.remove();if(qs.length)A.practice(qs,'نقط ضعفك')}},
map(){game(1)},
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
