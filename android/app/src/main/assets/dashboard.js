// Daily records keep one value per measurement and date. Food snapshots preserve history.
let editIndex=-1, editActivity=-1, editingMeal=-1;
const fmt=v=>Math.round(n(v)).toLocaleString('ar-EG');
const decimal=v=>n(v).toFixed(1);
const stamp=()=>selected+'T'+new Date().toTimeString().slice(0,8)+'.'+String(Date.now()%1000).padStart(3,'0');
const paceOptions=[['slow','هادئ · 3 كم/س'],['normal','متوسط · 4.5 كم/س'],['fast','سريع · 5.5 كم/س']];
const speeds={slow:3,normal:4.5,fast:5.5};
function movementValues(amount,mode,pace,weight,type='walk') {
  const speed=speeds[pace]||4.5;
  const minutes=mode==='distance'?amount/speed*60:amount;
  const distance=mode==='distance'?amount:minutes*speed/60;
  const mets={resistance:3.5,home:3,cycle:4};
  const burn=type==='walk'?WM.walk(minutes,weight,pace):Math.max(0,minutes)*weight*((mets[type]||3)-1)*3.5/200;
  return {minutes,distance:type==='walk'?distance:0,burn};
}
function activityValues(a) {
  if(a.type==='walk'||a.mode) return movementValues(n(a.amount),a.mode,a.pace,n(a.weight)||n(latest()),a.type);
  const met=types[a.type]||3;
  return {minutes:n(a.minutes),distance:0,burn:Math.max(0,met-1)*3.5*n(a.weight||latest())/200*n(a.minutes)};
}
function dailyNumbers(d) {
  const t=total(d), moves=d.activities.map(activityValues);
  const exercise=moves.reduce((s,x)=>s+x.burn,0), minutes=moves.reduce((s,x)=>s+x.minutes,0), km=moves.reduce((s,x)=>s+x.distance,0);
  const p=plan(), base=p.bmr*1.2, expenditure=base+exercise;
  return {...t,exercise,minutes,km,base,expenditure,target:p.calories,remaining:p.calories-t.calories,balance:t.calories-expenditure,proteinTarget:p.protein};
}
function eventsFor(d) {
  const events=[];
  for(const m of d.meals)for(const i of m.items){
    const f=i.snapshot||food(i.id);if(f)events.push({at:i.at||'',label:m.name+' · '+f.name,kind:'أكل',cal:n(i.g)*n(f.cal)/100,exercise:0});
  }
  for(const a of d.activities)events.push({at:a.at||'',label:activityLabel(a.type),kind:'حركة',cal:0,exercise:activityValues(a).burn});
  return events.sort((a,b)=>(a.at||'').localeCompare(b.at||''));
}
function activityLabel(type) {return ({walk:'مشي',resistance:'مقاومة',home:'حركة منزلية',cycle:'دراجة'})[type]||type}
function timeLabel(at){return at?at.slice(11,16):'وقت غير مسجل'}
function signed(v){return (v>0?'+':'')+fmt(v)}
function todayPage() {
  const d=day(), t=dailyNumbers(d), events=eventsFor(d);
  const scale=Math.max(1,t.target,t.calories,t.expenditure);
  const usedWidth=Math.min(100,t.calories/scale*100), targetPos=Math.min(99,t.target/scale*100);
  let foodSum=0, burnSum=0;
  const timeline=events.map(e=>{foodSum+=e.cal;burnSum+=e.exercise;return '<div class="line"><b>'+esc(e.kind)+' · '+esc(e.label)+'</b><small> · '+timeLabel(e.at)+'</small><div>'+ (e.cal?'مأكول '+fmt(e.cal):'حرق نشاط '+fmt(e.exercise))+' سعرة</div><small>حتى هنا · أكل '+fmt(foodSum)+'، نشاط '+fmt(burnSum)+'</small></div>'}).join('');
  app.innerHTML='<div class="hero"><small>رفيق الوزن</small><h1>يومي</h1><p>ملخص واضح لتسجيلاتك</p></div>'+
  '<div class="card" id="summarySection"><label>تاريخ السجل<input type="date" value="'+esc(selected)+'" onchange="selected=this.value||today();editActivity=-1;render()"></label>'+
  '<h2>ملخص الطاقة</h2><div class="energybar" role="img" aria-label="المأكول والحرق مقارنة بهدف الطعام"><i style="width:'+usedWidth+'%"></i><em style="right:'+targetPos+'%"></em><b style="width:'+Math.min(100,t.expenditure/scale*100)+'%"></b></div><small>أخضر · المأكول | أزرق · الحرق المتوقع | خط · هدف الأكل</small>'+
  '<div class="grid">'+tile('أكلت',fmt(t.calories))+tile('هدف الأكل',fmt(t.target))+tile(t.remaining>=0?'متبقي من الهدف':'فوق هدف الأكل',fmt(Math.abs(t.remaining)))+tile('حرق الحركة المسجلة',fmt(t.exercise))+'</div>'+
  '<p class="line"><b>الحرق اليومي المتوقع · '+fmt(t.expenditure)+' سعرة</b><br><small>احتياج الراحة والحياة اليومية '+fmt(t.base)+' + حركة مسجلة '+fmt(t.exercise)+'</small></p>'+
  '<p><b>'+(t.balance<0?'عجز متوقع':t.balance>0?'فائض متوقع':'توازن متوقع')+' · '+fmt(Math.abs(t.balance))+' سعرة</b><br><small>صافي الأكل ناقص الحرق المتوقع = '+signed(t.balance)+'. التقدير لنهاية اليوم.</small></p>'+
  '<details><summary>تفاصيل الأحداث بالترتيب</summary><p class="muted">كل طعام وحركة بوقت تسجيله. السجلات القديمة قد لا تحتوي وقتاً.</p>'+(timeline||'<p>لا توجد أحداث بعد.</p>')+'</details></div>'+
  '<div class="card grid">'+tile('البروتين (جم)',fmt(t.protein)+' / '+fmt(t.proteinTarget))+tile('الحركة',decimal(t.minutes)+' د · '+decimal(t.km)+' كم')+'</div>'+
  '<div class="card" id="foodSection"><h2>الطعام</h2>'+d.meals.map((m,j)=>'<div class="line"><div class="row"><h3>'+esc(m.name)+'</h3>'+btn('تعديل الوجبة','renameMeal('+j+')','secondary')+btn('حذف الوجبة','deleteMeal('+j+')','danger')+'</div>'+
    (editingMeal===j?'<form onsubmit="saveMealName(event,'+j+')">'+field('name','اسم الوجبة',m.name,'text','required maxlength="40"')+'<button>تحديث الاسم</button></form>':'')+
    m.items.map((i,k)=>'<div class="row item"><span>'+esc((i.snapshot||food(i.id))?.name||'صنف')+' · '+n(i.g)+' جم</span>'+btn('تعديل','editItem('+j+','+k+')','secondary')+btn('حذف','removeItem('+j+','+k+')','danger')+'</div>').join('')+
    btn('+ طعام','openPicker('+j+')','secondary')+'</div>').join('')+
  '<form onsubmit="addMeal(event)">'+field('name','وجبة إضافية','','text','required maxlength="40"')+'<button>إضافة وجبة</button></form></div>'+
  '<div class="card" id="movementSection"><h2>الحركة</h2>'+movementForm()+
  d.activities.map((a,i)=>{const v=activityValues(a);return '<div class="row line"><span>'+esc(activityLabel(a.type))+' · '+decimal(v.minutes)+' د'+(v.distance?' · '+decimal(v.distance)+' كم':'')+' · '+fmt(v.burn)+' سعرة</span>'+btn('تعديل','editMove('+i+')','secondary')+btn('حذف','removeActivity('+i+')','danger')+'</div>'}).join('')+'</div>'+
  '<div class="card" id="waterSection"><h2>الماء</h2>'+dailyFieldForm('water','لتر',d.water,0,15,'0.01')+btn('+ كوب 250 مل','addWater()','secondary')+'</div>'+
  '<div class="card" id="sleepSection"><h2>النوم</h2>'+dailyFieldForm('sleep','ساعات',d.sleep,0,24,'0.1')+'</div>'+
  '<div class="card" id="measureSection"><h2>القياسات</h2><p class="muted">كل خانة لها قيمة واحدة في اليوم. الخانات الفارغة تحتفظ بآخر قيمة مسجلة.</p>'+
  '<form onsubmit="updateMeasures(event)">'+measureField('weight','الوزن (كجم)',30,350)+measureField('waist','الخصر (سم)',30,250)+'<button>حفظ وتحديث القياسات</button></form></div>'+
  '<div class="card">'+btn('إضافة Widget للشاشة الرئيسية','pinWidget()','secondary')+'</div>';
  updateWalkPreview();
}
function measureField(key,label,min,max) {
  const d=day(), current=d[key]??'';
  const last=Object.entries(state.days).filter(([k,v])=>k<selected&&n(v[key])>0).sort(([a],[b])=>b.localeCompare(a))[0];
  const prior=last?.[1]?.[key]??(key==='weight'?state.settings.weight:state.settings.waist);
  return field(key,label,current,'number','min="'+min+'" max="'+max+'" step="0.1" placeholder="'+esc(prior||'')+'"')+
    (current?'':'<small>'+(prior?'آخر قيمة '+esc(prior)+(last?' · '+esc(last[0]):' · الإعداد الأولي'):'لا توجد قيمة سابقة')+'</small>');
}
function updateMeasures(e) {
  e.preventDefault();const v=Object.fromEntries(new FormData(e.target));let changed=false;
  for(const k of ['weight','waist'])if(v[k]!==''&&v[k]!=null){day()[k]=n(v[k]);changed=true}
  if(!changed){notice('اكتب قياساً واحداً على الأقل');return}
  if(save()){render();notice('تم حفظ وتحديث القياسات المكتوبة')}
}
function dailyFieldForm(key,unit,value,min,max,step) {
  return '<form onsubmit="updateDaily(event,\''+key+'\')">'+field(key,unit,value,'number','required min="'+min+'" max="'+max+'" step="'+step+'"')+'<button>تحديث</button></form>';
}
function updateDaily(e,key){e.preventDefault();day()[key]=n(new FormData(e.target).get(key));if(save()){render();notice('تم التحديث')}}
function addWater(){day().water=Math.round((n(day().water)+0.25)*100)/100;if(day().water>15){day().water-=0.25;return notice('راجع كمية الماء')};if(save()){render();notice('تم تسجيل كوب الماء')}}
function openPicker(j,k=-1){meal=j;editIndex=k;go('picker')}
function editItem(j,k) {
  const item=day().meals[j].items[k],f=item.snapshot||food(item.id);
  app.innerHTML='<form class="card" onsubmit="updateItemGrams(event,'+j+','+k+')"><h2>'+esc(f?.name||'الطعام')+'</h2>'+
    field('g','الكمية بالجرام',item.g,'number','required min="1" max="5000" step="any"')+'<button>تحديث الكمية</button> '+
    btn('تغيير الصنف','openPicker('+j+','+k+')','secondary')+' '+btn('رجوع',"go('today')",'secondary')+'</form>';
}
function updateItemGrams(e,j,k) {
  e.preventDefault();day().meals[j].items[k].g=n(new FormData(e.target).get('g'));
  if(save()){go('today');notice('تم تحديث الكمية')}
}
function renameMeal(j){editingMeal=editingMeal===j?-1:j;render()}
function saveMealName(e,j){e.preventDefault();const name=new FormData(e.target).get('name').trim();if(name){day().meals[j].name=name;editingMeal=-1;if(save())render()}}
function recordFood(f,g) {
  const items=day().meals[meal].items, old=editIndex>=0?items[editIndex]:null;
  const item={id:f.id,g,at:old?.at||stamp(),snapshot:{name:f.name,cal:f.cal,p:f.p}};
  if(old)items[editIndex]=item;else items.push(item);
  editIndex=-1;if(save()){go('today');notice('تم تحديث الطعام')}
}
function removeItem(j,k){if(confirm('حذف تسجيل الطعام؟')){day().meals[j].items.splice(k,1);if(save())render()}}
function deleteMeal(j){if(confirm('حذف الوجبة وكل أصنافها؟')){day().meals.splice(j,1);if(save())render()}}
function addMeal(e){e.preventDefault();const name=new FormData(e.target).get('name').trim();if(name){day().meals.push({name,items:[]});if(save())render()}}
function movementForm() {
  const a=editActivity>=0?day().activities[editActivity]:null;
  return '<form id="moveForm" oninput="updateWalkPreview()" onchange="updateWalkPreview()" onsubmit="saveMove(event)">'+
    select('type','نوع الحركة',[['walk','مشي'],['resistance','مقاومة'],['home','تمارين منزلية'],['cycle','دراجة']],a?.type||'walk')+
    '<div id="modeField">'+select('mode','طريقة تسجيل المشي',[['time','بالدقائق'],['distance','بالكيلومترات']],a?.mode||'time')+'</div>'+
    field('amount','الكمية',a?.amount??a?.minutes??10,'number','required min="0.1" max="600" step="0.1"')+
    '<div id="paceField">'+select('pace','سرعة المشي التقريبية',paceOptions,a?.pace||'normal')+'</div>'+
    '<p id="movePreview" class="badge" role="status"></p><button>'+(a?'تحديث الحركة':'تسجيل الحركة')+'</button>'+
    (a?' '+btn('إلغاء التعديل','cancelMove()','secondary'):'')+'</form>';
}
function updateWalkPreview() {
  const f=document.querySelector('#moveForm');if(!f)return;
  const e=f.elements,type=e.type.value,walk=type==='walk';
  document.querySelector('#modeField').hidden=!walk;document.querySelector('#paceField').hidden=!walk;
  const mode=walk?e.mode.value:'time',v=movementValues(n(e.amount.value),mode,e.pace.value,n(latest()),type);
  document.querySelector('#movePreview').textContent='تقدير قبل التسجيل · '+decimal(v.minutes)+' دقيقة'+(walk?' · '+decimal(v.distance)+' كم':'')+' · '+fmt(v.burn)+' سعرة';
}
function saveMove(e) {
  e.preventDefault();const f=Object.fromEntries(new FormData(e.target));
  const old=editActivity>=0?day().activities[editActivity]:null;
  const a={type:f.type,mode:f.type==='walk'?f.mode:'time',amount:n(f.amount),pace:f.pace,weight:n(latest()),at:old?.at||stamp()};
  const v=activityValues(a);a.minutes=v.minutes;a.distance=v.distance;
  if(old)day().activities[editActivity]=a;else day().activities.push(a);
  editActivity=-1;if(save()){render();notice('تم تسجيل الحركة · حرق تقديري '+fmt(v.burn)+' سعرة')}
}
function editMove(i){editActivity=i;render();document.querySelector('#moveForm').scrollIntoView({block:'center'})}
function cancelMove(){editActivity=-1;render()}
function removeActivity(i){if(confirm('حذف الحركة؟')){day().activities.splice(i,1);editActivity=-1;if(save())render()}}
function pinWidget(){if(!Native.pinWidget())notice('لإضافة الودجت اضغط مطولاً على الشاشة الرئيسية ثم اختر الودجت')}
function openFromWidget(action) {
  if(!ready()){go('settings');return}
  selected=today();editActivity=-1;go('today');
  if(action==='summary'){document.querySelector('#summarySection details').open=true;document.querySelector('#summarySection').scrollIntoView();return}
  if(action==='weight'){const el=document.querySelector('#measureSection input[name="weight"]');el.scrollIntoView({block:'center'});el.focus();return}
  if(action==='food'){
    if(!day().meals.length)day().meals.push({name:'وجبة',items:[]});
    openPicker(0);return;
  }
  if(action==='move'){document.querySelector('#movementSection').scrollIntoView();return}
  if(action==='water'){document.querySelector('#waterSection').scrollIntoView();return}
  if(action==='sleep'){document.querySelector('#sleepSection').scrollIntoView();return}
  if(action==='measures'){document.querySelector('#measureSection').scrollIntoView();return}
}
function openWeight(){openFromWidget('weight')}
function deleteFood(i) {
  const f=state.foods[i];if(!confirm('حذف '+f.name+' من المكتبة؟ ستبقى الوجبات السابقة.'))return;
  for(const d of Object.values(state.days))for(const m of d.meals)for(const item of m.items)
    if(item.id===f.id&&!item.snapshot)item.snapshot={name:f.name,cal:f.cal,p:f.p};
  state.foods.splice(i,1);if(save()){go('food');notice('تم حذف الصنف')}
}
function progressPage() {
  const r=WM.weightTrend(state.days),p=plan(),w=n(latest()),s=state.settings;
  const vals=r.map(x=>x.average),lo=Math.min(...vals)-1,hi=Math.max(...vals)+1;
  const pts=r.map((x,i)=>[15+i*290/Math.max(1,r.length-1),135-(x.average-lo)/(hi-lo)*115]);
  const chart=r.length?'<svg viewBox="0 0 320 155" role="img" aria-label="اتجاه الوزن"><polyline fill="none" stroke="#27865b" stroke-width="3" points="'+pts.map(x=>x.join(',')).join(' ')+'"/>'+pts.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="#27865b"/>').join('')+'</svg>':'<p>سجّل وزنك لتظهر القراءات.</p>';
  app.innerHTML='<div class="hero"><h1>رحلتي</h1><p>تابع تغير وزنك بمرور الوقت.</p></div>'+
  '<div class="card"><h2>الوزن الحالي</h2><div class="grid">'+tile('آخر وزن',w+' كجم')+tile('الهدف',s.target?s.target+' كجم':'معدل أسبوعي')+'</div>'+btn('تسجيل الوزن',"openFromWidget('weight')")+'</div>'+
  '<div class="card"><h2>اتجاه الوزن</h2>'+chart+'<p class="muted">الخط يمثل متوسط القراءات المتاحة خلال آخر 7 أيام. تغير الوزن اليومي طبيعي.</p></div>'+
  '<div class="card"><h2>شرح المؤشرات</h2><p><b>مؤشر كتلة الجسم</b> · '+(w/(n(s.height)/100)**2).toFixed(1)+' — نسبة تقديرية بين الوزن والطول.</p><p><b>حرق الراحة</b> · '+fmt(p.bmr)+' سعرة يومياً — تقدير طاقة الجسم في الراحة.</p><p><b>الاحتياج المعتاد</b> · '+fmt(p.tdee)+' سعرة — تقدير الطاقة مع نشاطك المعتاد.</p></div>'+
  '<div class="card"><h2>القراءات السابقة</h2>'+r.slice().reverse().map(x=>'<div class="line">'+esc(x.date)+' · '+x.weight+' كجم</div>').join('')+'</div>';
}
if(ready())save();
render();
