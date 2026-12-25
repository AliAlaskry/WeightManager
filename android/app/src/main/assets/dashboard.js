const speeds={slow:3,normal:4.5,fast:5.5};
const paceOptions=[['slow','هادئ · 3 كم/س'],['normal','متوسط · 4.5 كم/س'],['fast','سريع · 5.5 كم/س']];
const expanded=new Set();
const stamp=()=>selected+'T'+new Date().toTimeString().slice(0,8)+'.'+String(Date.now()%1000).padStart(3,'0');
const signed=v=>(v>0?'+':'')+fmt(v);
function movementValues(amount,mode,pace,weight,type='walk'){
  const speed=speeds[pace]||4.5,minutes=mode==='distance'?amount/speed*60:amount;
  const distance=mode==='distance'?amount:minutes*speed/60;
  const mets={resistance:3.5,home:3,cycle:4};
  const burn=type==='walk'?WM.walk(minutes,weight,pace):Math.max(0,minutes)*weight*((mets[type]||3)-1)*3.5/200;
  return {minutes,distance:type==='walk'?distance:0,burn};
}
function activityValues(a){
  if(a.type==='walk'||a.mode)return movementValues(n(a.amount),a.mode,a.pace,n(a.weight)||n(latest()),a.type);
  return {minutes:n(a.minutes),distance:0,burn:Math.max(0,(types[a.type]||3)-1)*3.5*n(a.weight||latest())/200*n(a.minutes)};
}
function activityLabel(type){return ({walk:'مشي',resistance:'مقاومة',home:'حركة منزلية',cycle:'دراجة'})[type]||type}
function dailyNumbers(d){
  const t=total(d),moves=d.activities.map(activityValues);
  const exercise=moves.reduce((s,x)=>s+x.burn,0),minutes=moves.reduce((s,x)=>s+x.minutes,0),km=moves.reduce((s,x)=>s+x.distance,0);
  const p=plan(),base=p.bmr*1.2,expenditure=base+exercise,adjusted=p.calories+exercise;
  return {...t,exercise,minutes,km,base,expenditure,target:p.calories,adjusted,remaining:adjusted-t.calories,
    balance:t.calories-expenditure,proteinTarget:p.protein};
}
function eventsFor(d){
  const events=[];
  for(const m of d.meals)for(const i of m.items){const f=i.snapshot||food(i.id);
    if(f)events.push({at:i.at||'',label:m.name+' · '+f.name,kind:'food',cal:n(i.g)*n(f.cal)/100})}
  for(const a of d.activities)events.push({at:a.at||'',label:activityLabel(a.type),kind:'move',cal:activityValues(a).burn});
  return events.sort((a,b)=>a.at.localeCompare(b.at));
}
function disclosure(key,head,body,cls=''){
  return '<details class="'+cls+'" data-key="'+esc(key)+'" '+(expanded.has(key)?'open':'')+
    ' ontoggle="remember(this)"><summary>'+head+'</summary>'+body+'</details>';
}
function remember(el){if(el.open)expanded.add(el.dataset.key);else expanded.delete(el.dataset.key)}
function jump(id){document.getElementById(id)?.scrollIntoView({behavior:'smooth',block:'start'})}
function dateLabel(k){return new Date(k+'T12:00:00').toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'})}
function shiftDay(delta){const d=new Date(selected+'T12:00:00');d.setDate(d.getDate()+delta);selected=dateKey(d);editActivity=-1;expanded.clear();render()}
function energyCard(d,t){
  const scale=Math.max(1,t.adjusted,t.calories),pct=Math.min(100,t.calories/scale*100),goal=Math.min(100,t.adjusted/scale*100);
  const result=t.balance< -0.5?'عجز متوقع':t.balance>0.5?'فائض متوقع':'توازن تقريبي';
  const details='<div class="calc"><p>احتياج الحياة اليومية <b>'+fmt(t.base)+'</b></p><p>حرق النشاط الإضافي <b>'+fmt(t.exercise)+'</b></p>'+
    '<p>الحرق المتوقع لنهاية اليوم <b>'+fmt(t.expenditure)+'</b></p><p>المأكول <b>'+fmt(t.calories)+'</b></p>'+
    '<p>الصافي · الأكل − الحرق <b dir="ltr">'+signed(t.balance)+'</b></p>'+
    '<p>هدف الأكل الأساسي <b>'+fmt(t.target)+'</b></p><p>هدف الأكل بعد النشاط <b>'+fmt(t.adjusted)+'</b></p>'+
    '<small>الحرق تقدير تقريبي يشمل الحياة اليومية والحركة المسجلة مرة واحدة. هدف الأكل المعدل تقديري أيضاً.</small></div>';
  const events=eventsFor(d);
  const timeline=events.length?events.map(e=>'<div class="timelineRow '+e.kind+'"><span class="time">'+(e.at?esc(e.at.slice(11,16)):'بدون وقت')+
    '</span><div><b>'+esc(e.label)+'</b><small>'+(e.kind==='food'?'أكل · +':'نشاط · حرق تقديري ')+fmt(e.cal)+' سعرة</small></div></div>').join(''):'<p class="muted">لا توجد أحداث مسجلة.</p>';
  return '<section class="card energy" id="summarySection"><div class="sectionHead"><h2>طاقة اليوم</h2><span class="pill">'+result+'</span></div>'+
    '<div class="bigNumber">'+fmt(t.calories)+' <span>/ '+fmt(t.adjusted)+' سعرة</span></div><small>المأكول / هدف الأكل بعد النشاط</small>'+
    '<div class="bar" role="img" aria-label="تقدم المأكول نحو هدف الأكل المعدل"><i style="width:'+pct+'%"></i><em style="right:'+goal+'%"></em></div>'+
    '<div class="energyStats"><div><small>'+(t.remaining>=0?'متبقي من الهدف المعدل':'فوق الهدف المعدل')+'</small><b>'+fmt(Math.abs(t.remaining))+'</b></div>'+
    '<div><small>الحرق المتوقع</small><b>'+fmt(t.expenditure)+'</b></div><div><small>'+result+'</small><b>'+fmt(Math.abs(t.balance))+'</b></div></div>'+
    '<p class="muted">'+(t.remaining>=0?'ضمن هدف الخطة بعد النشاط تقديرياً.':'فوق هدف الخطة المعدل بـ '+fmt(-t.remaining)+' سعرة تقديرياً.')+
    ' '+(t.balance< -0.5?'أكلك المسجل أقل من حرق اليوم المتوقع.':t.balance>0.5?'أكلك المسجل أعلى من الحرق المتوقع.':'الأكل والحرق المتوقع متقاربان.')+
    ' التقدير لنهاية اليوم، وحرق النشاط تقريبي.</p>'+
    disclosure('energy','تفاصيل الحساب والأحداث',details+'<h3>تسلسل التسجيل</h3>'+timeline,'disclosure')+'</section>';
}
function mealCard(m,j){
  let c=0,p=0;for(const i of m.items){const f=i.snapshot||food(i.id);if(f){c+=n(i.g)*n(f.cal)/100;p+=n(i.g)*n(f.p)/100}}
  const head='<span><b>'+esc(m.name)+'</b><small>'+(m.items.length?fmt(c)+' سعرة · '+fmt(p)+' جم بروتين':'لم يسجل بعد')+'</small></span><span class="chev">⌄</span>';
  const items=m.items.map((i,k)=>{const f=i.snapshot||food(i.id);return '<div class="listRow"><div><b>'+esc(f?.name||'صنف')+
    '</b><small>'+esc(i.g)+' جم · '+fmt(n(i.g)*n(f?.cal)/100)+' سعرة</small></div>'+
    '<details class="menu"><summary aria-label="إجراءات الطعام">⋮</summary><div>'+btn('تعديل','editItem('+j+','+k+')')+
    btn('حذف','removeItem('+j+','+k+')','danger')+'</div></details></div>'}).join('');
  return disclosure('meal'+j,head,items+'<div class="actions">'+btn('+ إضافة طعام','openPicker('+j+')','primary')+
    '<details class="menu"><summary aria-label="إجراءات الوجبة">⋮</summary><div>'+btn('تعديل الاسم','renameMeal('+j+')')+
    btn('حذف الوجبة','deleteMeal('+j+')','danger')+'</div></details></div>','meal');
}
function todayPage(){
  const d=day(),t=dailyNumbers(d);
  app.innerHTML='<div class="pageTitle dateTitle"><div><small>يومي</small><h1>'+esc(dateLabel(selected))+'</h1></div>'+
    '<div class="dateControls">'+btn('‹','shiftDay(-1)','quiet')+'<input aria-label="تاريخ السجل" type="date" value="'+esc(selected)+
    '" onchange="selected=this.value||today();expanded.clear();render()">'+btn('›','shiftDay(1)','quiet')+'</div></div>'+
    '<div class="jumpNav" aria-label="أقسام اليوم">'+[['الملخص','summarySection'],['الطعام','foodSection'],['الحركة','movementSection'],['القياسات','measureSection']].map(([l,id])=>btn(l,"jump('"+id+"')",'chip')).join('')+'</div>'+
    energyCard(d,t)+
    '<div class="quickStats">'+tile('البروتين',fmt(t.protein)+' / '+fmt(t.proteinTarget)+' جم')+
    tile('الحركة',decimal(t.minutes)+' د · '+decimal(t.km)+' كم')+'</div>'+
    '<section class="card" id="foodSection"><div class="sectionHead"><h2>الوجبات</h2>'+btn('+ طعام','quickFood()','primary')+'</div>'+
    d.meals.map(mealCard).join('')+'<div class="actions">'+btn('+ وجبة','addMeal()')+'</div></section>'+
    '<section class="card" id="movementSection"><div class="sectionHead"><h2>الحركة</h2>'+btn('+ تسجيل حركة','openMove()','primary')+'</div>'+
    (d.activities.length?d.activities.map((a,i)=>{const v=activityValues(a);return disclosure('move'+i,
      '<span><b>'+esc(activityLabel(a.type))+'</b><small>'+decimal(v.minutes)+' دقيقة'+(v.distance?' · '+decimal(v.distance)+' كم':'')+
      ' · حرق تقديري '+fmt(v.burn)+'</small></span><span class="chev">⌄</span>',
      '<div class="actions">'+btn('تعديل','openMove('+i+')')+btn('حذف','removeActivity('+i+')','danger')+'</div>','meal')}).join(''):
      '<p class="muted">لم تسجل حركة بعد.</p>')+'</section>'+
    '<div class="quickStats" id="wellnessSection">'+wellnessTile('water','الماء',d.water,'لتر')+wellnessTile('sleep','النوم',d.sleep,'ساعة')+'</div>'+
    '<section class="card" id="measureSection"><div class="sectionHead"><h2>القياسات</h2>'+btn('تحديث','openMeasures()')+'</div>'+
    '<div class="quickStats">'+tile('الوزن',measurementText('weight','كجم'))+tile('الخصر',measurementText('waist','سم'))+'</div></section>';
}
function measurementText(k,unit){const last=Object.entries(state.days).filter(([d,v])=>d<=selected&&n(v[k])>0).sort(([a],[b])=>b.localeCompare(a))[0];
  const v=last?.[1]?.[k]??state.settings[k];return v?decimal(v)+' '+unit:'—'}
function wellnessTile(k,label,v,unit){return '<section class="tile"><small>'+label+'</small><b>'+((v!==''&&v!=null)?esc(v)+' '+unit:'—')+
  '</b><div class="actions">'+btn('تحديث',"openDaily('"+k+"')",'quiet')+(k==='water'?btn('+ كوب','addWater()','quiet'):'')+'</div></section>'}
function openDaily(k){const water=k==='water';sheet(water?'تحديث الماء':'تحديث النوم','<form onsubmit="updateDaily(event,\''+k+'\')">'+
  field(k,water?'إجمالي اليوم باللتر':'ساعات النوم',day()[k],'number','required min="0" max="'+(water?15:24)+'" step="0.01"')+
  '<button>حفظ وتحديث</button></form>')}
function updateDaily(e,k){e.preventDefault();day()[k]=n(new FormData(e.target).get(k));if(save()){render();notice('تم التحديث')}}
function addWater(){const d=day();if(n(d.water)+0.25>15){notice('راجع كمية الماء');return}
  d.water=Math.round((n(d.water)+0.25)*100)/100;if(save()){render();notice('تم تسجيل كوب الماء')}}
function openMeasures(focus){sheet('حفظ وتحديث القياسات','<p class="muted">الخانات الفارغة تحتفظ بآخر قيمة مسجلة.</p>'+
  '<form onsubmit="updateMeasures(event)">'+measureField('weight','الوزن (كجم)',30,350)+measureField('waist','الخصر (سم)',30,250)+
  '<button>حفظ وتحديث القياسات</button></form>');if(focus)document.querySelector('#sheet input[name="'+focus+'"]')?.focus()}
function measureField(k,label,min,max){const d=day(),last=Object.entries(state.days).filter(([date,v])=>date<selected&&n(v[k])>0).sort(([a],[b])=>b.localeCompare(a))[0];
  const prior=last?.[1]?.[k]??state.settings[k];
  return field(k,label,d[k]??'','number','min="'+min+'" max="'+max+'" step="0.1" placeholder="'+esc(prior||'')+'"')+
    (!d[k]&&prior?'<small>آخر قيمة '+esc(prior)+(last?' · '+esc(last[0]):' · الإعداد الأولي')+'</small>':'')}
function updateMeasures(e){e.preventDefault();const v=Object.fromEntries(new FormData(e.target));let changed=false;
  for(const k of ['weight','waist'])if(v[k]!==''&&v[k]!=null){day()[k]=n(v[k]);changed=true}
  if(!changed){notice('اكتب قياساً واحداً على الأقل');return}if(save()){render();notice('تم تحديث القياسات المكتوبة')}}
function quickFood(){if(!day().meals.length){addMeal();return}openPicker(0)}
function openPicker(j,k=-1){
  meal=j;editIndex=k;
  sheet(k>=0?'تغيير الصنف':'إضافة طعام',
    select('mealChoice','الوجبة',day().meals.map((m,i)=>[String(i),m.name]),String(j))+
    '<input aria-label="بحث الطعام" placeholder="ابحث عن صنف..." oninput="filterFood(this.value)"><div id="results" class="results"></div>');
  document.querySelector('#sheet select[name="mealChoice"]').onchange=e=>{meal=n(e.target.value);editIndex=-1};
  filterFood('');
}
function pickFood(i){
  const f=state.foods[i],old=editIndex>=0?day().meals[meal]?.items[editIndex]:null;
  sheet(f.name,'<form onsubmit="commitFood(event,'+i+')">'+field('g','الكمية بالجرام',old?.g||f.portion||100,'number','required min="1" max="5000" step="any"')+
    '<button>'+(old?'تحديث الطعام':'إضافة للوجبة')+'</button></form>');
}
function commitFood(e,i){
  e.preventDefault();const f=state.foods[i],items=day().meals[meal]?.items;if(!items)return;
  const old=editIndex>=0?items[editIndex]:null,item={id:f.id,g:n(new FormData(e.target).get('g')),at:old?.at||stamp(),
    snapshot:{name:f.name,cal:f.cal,p:f.p}};
  if(old)items[editIndex]=item;else items.push(item);editIndex=-1;
  if(save()){render();notice('تم تحديث الطعام')}
}
function editItem(j,k){
  const item=day().meals[j].items[k],f=item.snapshot||food(item.id);
  sheet(f?.name||'تعديل الطعام','<form onsubmit="updateItemGrams(event,'+j+','+k+')">'+
    field('g','الكمية بالجرام',item.g,'number','required min="1" max="5000" step="any"')+
    '<div class="actions"><button>تحديث الكمية</button>'+btn('تغيير الصنف','openPicker('+j+','+k+')')+'</div></form>');
}
function updateItemGrams(e,j,k){e.preventDefault();day().meals[j].items[k].g=n(new FormData(e.target).get('g'));
  if(save()){render();notice('تم تحديث الكمية')}}
function renameMeal(j){sheet('تعديل اسم الوجبة','<form onsubmit="saveMealName(event,'+j+')">'+
  field('name','الاسم',day().meals[j].name,'text','required maxlength="40"')+'<button>تحديث</button></form>')}
function saveMealName(e,j){e.preventDefault();const name=new FormData(e.target).get('name').trim();
  if(name){day().meals[j].name=name;if(save())render()}}
function addMeal(){sheet('إضافة وجبة','<form onsubmit="saveNewMeal(event)">'+field('name','اسم الوجبة','','text','required maxlength="40"')+
  '<button>إضافة وجبة</button></form>')}
function saveNewMeal(e){e.preventDefault();const name=new FormData(e.target).get('name').trim();
  if(name){day().meals.push({name,items:[]});if(save())render()}}
function removeItem(j,k){if(confirm('حذف تسجيل الطعام؟')){day().meals[j].items.splice(k,1);if(save())render()}}
function deleteMeal(j){if(confirm('حذف الوجبة وكل أصنافها؟')){day().meals.splice(j,1);expanded.clear();if(save())render()}}
function deleteFood(i){
  const f=state.foods[i];if(!confirm('حذف '+f.name+' من المكتبة؟ ستبقى الوجبات السابقة.'))return;
  for(const d of Object.values(state.days))for(const m of d.meals)for(const item of m.items)
    if(item.id===f.id&&!item.snapshot)item.snapshot={name:f.name,cal:f.cal,p:f.p};
  state.foods.splice(i,1);if(save()){render();notice('تم حذف الصنف')}
}
function openMove(i=-1){
  editActivity=i;const a=i>=0?day().activities[i]:null;
  sheet(a?'تعديل الحركة':'تسجيل حركة','<form id="moveForm" oninput="updateWalkPreview()" onchange="updateWalkPreview()" onsubmit="saveMove(event)">'+
    select('type','نوع الحركة',[['walk','مشي'],['resistance','مقاومة'],['home','تمارين منزلية'],['cycle','دراجة']],a?.type||'walk')+
    '<div id="modeField">'+select('mode','طريقة تسجيل المشي',[['time','الوقت'],['distance','المسافة']],a?.mode||'time')+'</div>'+
    field('amount','دقائق أو كيلومترات حسب الاختيار',a?.amount??a?.minutes??10,'number','required min="0.1" max="600" step="0.1"')+
    '<div id="paceField">'+select('pace','سرعة المشي التقريبية',paceOptions,a?.pace||'normal')+'</div>'+
    '<p class="preview" id="movePreview" role="status"></p><button>'+(a?'تحديث الحركة':'تسجيل الحركة')+'</button></form>');
  updateWalkPreview();
}
function updateWalkPreview(){
  const f=document.querySelector('#moveForm');if(!f)return;
  const e=f.elements,type=e.namedItem('type').value,walk=type==='walk';
  document.querySelector('#modeField').hidden=!walk;document.querySelector('#paceField').hidden=!walk;
  const mode=walk?e.namedItem('mode').value:'time',v=movementValues(n(e.namedItem('amount').value),mode,e.namedItem('pace').value,n(latest()),type);
  document.querySelector('#movePreview').textContent='تقدير · '+decimal(v.minutes)+' دقيقة'+(walk?' · '+decimal(v.distance)+' كم':'')+' · '+fmt(v.burn)+' سعرة';
}
function saveMove(e){
  e.preventDefault();const f=Object.fromEntries(new FormData(e.target)),old=editActivity>=0?day().activities[editActivity]:null;
  const a={type:f.type,mode:f.type==='walk'?f.mode:'time',amount:n(f.amount),pace:f.pace,weight:n(latest()),at:old?.at||stamp()};
  const v=activityValues(a);a.minutes=v.minutes;a.distance=v.distance;
  if(old)day().activities[editActivity]=a;else day().activities.push(a);editActivity=-1;
  if(save()){render();notice('تم تسجيل الحركة · حرق تقديري '+fmt(v.burn)+' سعرة')}
}
function removeActivity(i){if(confirm('حذف الحركة؟')){day().activities.splice(i,1);editActivity=-1;if(save())render()}}
function pinWidget(){if(!Native.pinWidget())notice('لإضافة الودجت اضغط مطولاً على الشاشة الرئيسية واختر الودجت')}
function openFromWidget(action){
  if(!ready()){go('settings');return}
  selected=today();expanded.clear();go('today');
  if(action==='summary'){expanded.add('energy');render();jump('summarySection')}
  if(action==='weight')openMeasures('weight');
  if(action==='measures')openMeasures();
  if(action==='food')quickFood();
  if(action==='move')openMove();
  if(action==='water')openDaily('water');
  if(action==='sleep')openDaily('sleep');
}
function weightChart(r,target){
  if(!r.length)return '<p class="muted">سجّل وزنًا لعرض الاتجاه.</p>';
  const all=r.flatMap(x=>[x.weight,x.average]),lo=Math.min(...all)-0.5,hi=Math.max(...all)+0.5;
  const y=v=>125-(v-lo)/(hi-lo)*105,x=i=>12+i*296/Math.max(1,r.length-1);
  const points=r.map((v,i)=>x(i)+','+y(v.average)).join(' ');
  const goal=target>=lo&&target<=hi?'<line x1="12" x2="308" y1="'+y(target)+'" y2="'+y(target)+'" stroke="#ba823b" stroke-dasharray="5 4"/>':'';
  return '<svg class="chart" viewBox="0 0 320 145" role="img" aria-label="الوزن الفعلي ومتوسط سبعة أيام">'+goal+
    r.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v.weight)+'" r="3" fill="#98aaa1"/>').join('')+
    '<polyline points="'+points+'" fill="none" stroke="#27865b" stroke-width="3" stroke-linejoin="round"/></svg>'+
    '<div class="chartDates"><small>'+esc(r[0].date)+'</small><small>'+esc(r.at(-1).date)+'</small></div>'+
    '<small>● قراءات الوزن · الخط الأخضر متوسط آخر 7 أيام'+(goal?' · الخط المتقطع الهدف':'')+'</small>';
}
function progressPage(){
  const r=WM.weightTrend(state.days),p=plan(),s=state.settings,w=n(latest()),start=n(s.weight),delta=w-start;
  const rows=r.slice().reverse().map(v=>'<div class="listRow"><b>'+esc(v.date)+'</b><span>'+decimal(v.weight)+' كجم</span></div>');
  app.innerHTML='<div class="pageTitle"><h1>رحلتي</h1></div><section class="card"><small>الوزن الحالي</small>'+
    '<div class="bigNumber">'+decimal(w)+' <span>كجم</span></div><div class="quickStats">'+tile('الهدف',s.target?decimal(s.target)+' كجم':'معدل أسبوعي')+
    tile('التغير من البداية',(delta>0?'+':'')+decimal(delta)+' كجم')+'</div>'+btn('تسجيل الوزن',"openFromWidget('weight')",'primary')+'</section>'+
    '<section class="card"><h2>اتجاه الوزن</h2>'+weightChart(r,n(s.target))+'</section>'+
    '<section class="card"><h2>القراءات السابقة</h2>'+(rows.length?rows.slice(0,5).join(''):'<p class="muted">لا توجد قراءات يومية بعد.</p>')+
    (rows.length>5?disclosure('history','عرض كل القراءات',rows.slice(5).join(''),'disclosure'):'')+'</section>'+
    '<section class="card">'+disclosure('metrics','تفاصيل الحساب','<div class="calc"><p>مؤشر كتلة الجسم <b>'+(w/(n(s.height)/100)**2).toFixed(1)+'</b></p>'+
    '<p>حرق الراحة <b>'+fmt(p.bmr)+'</b></p><p>الاحتياج المعتاد <b>'+fmt(p.tdee)+'</b></p><p>هدف الأكل <b>'+fmt(p.calories)+'</b></p>'+
    '<p>البروتين المقترح <b>'+fmt(p.protein)+' جم</b></p></div>','disclosure')+'</section>';
}
if(ready())save();
render();
