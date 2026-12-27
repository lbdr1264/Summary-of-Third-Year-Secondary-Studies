(function(){
const A=window.App,{box,el,get,put,all}=window.FX,L=A.LESSONS,DAY=864e5,today=()=>new Date().toLocaleDateString('en-CA');
const $=(o,s)=>o.querySelector(s),text=t=>String(t).replace(/\{\{err:([^}]+)\}\}/g,'$1').replace(/\{\{blank\}\}/g,'ــــــ').replace(/<[^>]*>/g,'');
const answer=q=>q.type==='mcq'?q.options[q.answer]:q.type==='tf'?(q.answer?'صح':'خطأ'):q.displayAnswer||q.modelAnswer;
const mix=a=>a.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
const pick=(sel)=>`<select class="text-input">${L.map(l=>`<option value="${l.id}"${l.id===sel?' selected':''}>${l.number}: ${l.title}</option>`).join('')}</select>`;
const btn=(t,f)=>{const b=el('button','btn btn-ghost');b.textContent=t;b.onclick=f;return b};
// مراجعة متكررة + تحدي اليوم
window.onAnswer=(id,st)=>{const r=get('fx-rev',{});if(st!=='correct')r[id]={n:0,due:Date.now()+DAY};
 else if(r[id]&&Date.now()>=r[id].due){const n=r[id].n+1;if(n>2)delete r[id];else r[id]={n,due:Date.now()+[1,3,7][n]*DAY}}put('fx-rev',r);
 const d=get('fx-day',{});if(d.date===today()&&!d.done&&d.left.includes(id)){d.left=d.left.filter(x=>x!==id);
  if(!d.left.length){d.done=true;d.streak=d.last===new Date(Date.now()-DAY).toLocaleDateString('en-CA')?(d.streak||0)+1:1;d.last=today()}put('fx-day',d)}};
const T={
'📅 خطة المذاكرة'(){const o=box('📅 خطة المذاكرة',`<p>تاريخ الامتحان:</p><input type="date" class="text-input" min="${today()}" value="${get('fx-exam','')}"><div></div>`),out=$(o,'.modal-body>div'),inp=$(o,'input');
 const draw=()=>{const days=Math.ceil((new Date(inp.value)-new Date(today()))/DAY);if(!(days>0))return out.textContent='اختار تاريخ بعد النهارده';put('fx-exam',inp.value);
  const plan=[];if(days>=L.length)L.forEach((l,i)=>plan.push([Math.floor(i*days/L.length),l.title]));else L.forEach((l,i)=>{const d=Math.floor(i*days/L.length);plan[d]?plan[d][1]+=' + '+l.title:plan[d]=[d,l.title]});
  out.innerHTML=`<p>فاضل ${days} يوم</p>`+plan.map(p=>`<p><b>${new Date(Date.now()+p[0]*DAY).toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'})}:</b> ${p[1]}</p>`).join('')};inp.onchange=draw;draw()},
'🔁 مراجعة اليوم'(){const r=get('fx-rev',{}),qs=all.filter(x=>r[x.q.id]?.due<=Date.now()).map(x=>x.q);if(qs.length)A.practice(qs,'المراجعة المتكررة');else box('🔁 المراجعة','<p>مفيش أسئلة مستحقة دلوقتي. السؤال الغلط بيرجعلك بعد يوم، وبعدين 3، وبعدين 7.</p>')},
'🃏 كروت'(){let cards=[],i=0,back=false;const o=box('🃏 كروت المراجعة',pick(1)+'<div class="fx-card" tabindex="0"></div>'),c=$(o,'.fx-card');
 const show=()=>c.textContent=back?answer(cards[i]):text(cards[i].prompt),load=()=>{cards=mix(L.find(l=>l.id===+$(o,'select').value).questions);i=0;back=false;show()};
 $(o,'select').onchange=load;c.onclick=()=>{back=!back;show()};c.onkeydown=e=>{if(e.key==='Enter')c.click()};$(o,'.modal-body').append(btn('التالي ⬅️',()=>{i=(i+1)%cards.length;back=false;show()}));load()},
'🌙 ليلة الامتحان'(){const o=box('🌙 أهم الأرقام والتواريخ',L.map(l=>`<h4>${l.title}</h4><ul>${l.summary.sections.flatMap(s=>s.points).filter(p=>/\d/.test(p)).map(p=>`<li>${p}</li>`).join('')}</ul>`).join(''));o.classList.add('fx-print');$(o,'.modal-body').prepend(btn('🖨️ طباعة',()=>print()))},
'🔥 تحدي اليوم'(){let d=get('fx-day',{});if(d.date!==today()){d={...d,date:today(),done:false,left:mix(all.filter(x=>x.q.type!=='essay')).slice(0,5).map(x=>x.q.id)};put('fx-day',d)}
 const fresh=d.last===today()||d.last===new Date(Date.now()-DAY).toLocaleDateString('en-CA');
 const o=box('🔥 تحدي اليوم',`<p>أيام متتالية: ${fresh?d.streak:0}</p><p>${d.done?'خلصت تحدي النهارده 👏':'فاضل '+d.left.length+' أسئلة'}</p>`);
 if(!d.done)$(o,'.modal-body').append(btn('ابدأ',()=>{o.remove();A.practice(all.filter(x=>d.left.includes(x.q.id)).map(x=>x.q),'تحدي اليوم')}))},
'👥 مسابقة الفصل'(){const qs=mix(all.filter(x=>x.q.type==='mcq'||x.q.type==='tf')).slice(0,20).map(x=>x.q),score=[0,0,0,0];let i=0;
 const o=box('👥 مسابقة الفصل','<div></div>'),d=$(o,'.modal-body>div');const draw=(show)=>{const q=qs[i];if(!q){d.innerHTML=score.map((s,n)=>`<h3>فريق ${n+1}: ${s}</h3>`).join('');return}
  d.innerHTML=`<p>سؤال ${i+1} من ${qs.length}</p><h3>${text(q.prompt)}</h3>${q.options?'<ol>'+q.options.map(x=>`<li>${x}</li>`).join('')+'</ol>':'<p>صح أم خطأ؟</p>'}${show?`<p><b>✅ ${answer(q)}</b></p><p>مين جاوب صح؟</p>`:''}`;
  if(!show)d.append(btn('اعرض الإجابة',()=>draw(true)));else{score.forEach((s,n)=>d.append(btn(`فريق ${n+1} (${s})`,()=>{score[n]++;i++;draw()})));d.append(btn('محدش',()=>{i++;draw()}))}};draw()},
'🔗 لعبة التوصيل'(){const sets=[['1856م','أول خط سكة حديد'],['1897م','اكتشاف الفوسفات'],['1956م','بدء استغلال حديد أسوان'],['1971م','السد العالي'],['1984م','اكتشاف جبس جمسة'],['أم بجمة','منجنيز'],['أبو طرطور','فوسفات'],['الضبعة','الطاقة النووية'],['البلاح','جبس'],['وادي العلاقي','التلك والذهب']];
 const o=box('🔗 وصّل',`<p>دوس على عنصر من كل عمود</p><div class="fx-match"><div></div><div></div></div><p class="m" aria-live="polite"></p>`),chosen=mix(sets).filter((p,i,a)=>a.findIndex(q=>q[1]===p[1])===i).slice(0,5),cols=o.querySelectorAll('.fx-match>div');let first,done=0;
 [0,1].forEach(c=>mix(chosen).forEach(p=>{const b=btn(p[c],()=>{if(c===0){first?.[0].classList.remove('on');first=[b,p];b.classList.add('on')}else if(first){if(first[1]===p){b.disabled=first[0].disabled=true;first[0].classList.remove('on');first=null;$(o,'.m').textContent=++done===5?'🎉 ممتاز!':'✅ صح'}else $(o,'.m').textContent='❌ حاول تاني'}});cols[c].append(b)}))},
'📈 رسوم بيانية'(){const C=[['إنتاج البترول حسب المنطقة %',[['خليج السويس',72.7],['سيناء',20.5],['الصحراء الغربية',3.8],['الصحراء الشرقية',3.5]]],['استهلاك المشتقات حسب القطاع %',[['الكهرباء',29.2],['الصناعة',20.9]]],['إنتاج البترول (مليون طن)',[['1952م',2.4],['1997/1998م',40]]],['إنتاج الغاز عام 1986م %',[['أبو ماضي',38.4],['أبو قير البحري',28.1]]]];
 box('📈 أرقام من الدروس',C.map(([t,d])=>{const m=t.includes('%')?100:Math.max(...d.map(x=>x[1]));return `<h4>${t}</h4>`+d.map(([n,v])=>`<div class="fx-row" title="${n}: ${v}"><span>${n}</span><progress max="${m}" value="${v}"></progress><b>${v}</b></div>`).join('')}).join(''))}};
T['🕰️ الخط الزمني']=()=>{const E=[[1856,'أول خط سكة حديد: القاهرة – الإسكندرية',9],[1858,'خط القاهرة – السويس',9],[1897,'اكتشاف الفوسفات في مصر',3],[1909,'بدء إنتاج الفوسفات من أم الحويطات',3],[1954,'البدء في مصنع الحديد والصلب بالتبين',2],[1956,'بدء استغلال حديد أسوان',2],[1967,'حقل غاز أبو ماضي',7],[1969,'حقل أبو قير البحري',7],[1971,'حقل أبو الغراديق، وإنشاء السد العالي',7],[1979,'التوقف المؤقت لإنتاج حديد أسوان',2],[1984,'اكتشاف جبس جمسة',4],[2015,'اتفاق محطة الضبعة النووية',8],[2017,'بدء تنفيذ محطة الضبعة',8],[2019,'اكتشافات حققت الاكتفاء الذاتي من البترول والغاز',7]];
 const o=box('🕰️ دوس على السنة','<div class="fx-line"></div>'),d=$(o,'.fx-line');
 E.forEach(([y,x,id])=>{const b=btn(y+'م',()=>{if(p.hidden){p.hidden=false}else p.hidden=true}),p=el('div');p.hidden=true;p.append(el('p','',x),btn('📖 ملخص الدرس',()=>{o.remove();A.summary(id)}));d.append(b,p)})};
T['📝 ورقة امتحان']=()=>{const o=box('📝 ورقة امتحان',pick(1).replace('>','><option value="0">كل الدروس</option>')+'<div class="fx-paper"></div>');o.classList.add('fx-print');const sel=$(o,'select'),d=$(o,'.fx-paper');
 const make=()=>{const pool=+sel.value?all.filter(x=>x.l.id===+sel.value):all;
  // [النوع، عنوان القسم، العدد، درجة السؤال] والمجموع 50
  const S=[['mcq','اختر الإجابة الصحيحة',10,2],['tf','ضع علامة (✓) أو (✗)',6,2],['correct','صوّب ما تحته خط',3,2],['fill','أكمل العبارات الآتية',3,2],['essay','السؤال المقالي',1,6]]
   .map(([k,name,n,m])=>({k,name,m,qs:mix(pool.filter(x=>x.q.type===k)).slice(0,n).map(x=>x.q)})).filter(s=>s.qs.length);
  const total=S.reduce((a,s)=>a+s.m*s.qs.length,0),ord=['الأول','الثاني','الثالث','الرابع','الخامس'],dots='<div class="dots"></div>';
  const prompt=q=>q.type==='correct'?q.prompt.replace(/\{\{err:([^}]+)\}\}/g,'<u>$1</u>'):text(q.prompt);
  const body=q=>q.type==='mcq'?`<div class="opts">${q.options.map((x,i)=>`<span>${'أبجد'[i]}) ${x}</span>`).join('')}</div>`:q.type==='tf'||q.type==='fill'?'':q.type==='correct'?'<p>الصواب: ........................................</p>':dots.repeat(6);
  const head=(s,i)=>`<h4><span>السؤال ${ord[i]}: ${s.name}</span><span>${s.m*s.qs.length} درجة</span></h4>`;
  d.innerHTML=`<header><h3>امتحان الدراسات الاجتماعية</h3><p>الصف الثالث الثانوي الفني</p><p>${sel.options[sel.selectedIndex].text}</p></header>
  <table><tr><td>الاسم:</td><td>الفصل:</td></tr><tr><td>التاريخ:</td><td>الدرجة: ........ / ${total}</td></tr></table>
  ${S.map((s,i)=>`<section>${head(s,i)}<ol>${s.qs.map(q=>`<li>${prompt(q)}${s.k==='tf'?' <b>(&emsp;&emsp;)</b>':''}${body(q)}</li>`).join('')}</ol></section>`).join('')}
  <p class="end">انتهت الأسئلة، مع التمنيات بالتوفيق</p>
  <div class="fx-key"><h3>نموذج الإجابة</h3>${S.map((s,i)=>`<section>${head(s,i)}<ol>${s.qs.map(q=>`<li>${q.type==='mcq'?'أبجد'[q.answer]+') ':''}${answer(q)}</li>`).join('')}</ol></section>`).join('')}</div>`};
 sel.value='0';sel.onchange=make;$(o,'.modal-body').prepend(btn('🔀 أسئلة تانية',make),btn('🖨️ طباعة / PDF',()=>print()));make()};

const wrap=el('div','fx-btns');Object.entries(T).forEach(([n,f])=>wrap.append(btn(n,f)));document.querySelector('.fx-bar').append(wrap);
})();
