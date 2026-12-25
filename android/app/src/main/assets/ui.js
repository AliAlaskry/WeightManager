const app=document.querySelector('#app'),nav=document.querySelector('#nav');
const esc=v=>latinDigits(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=v=>Number(normalizeDigits(v))||0, rnd=Math.round;
const fmt=v=>rnd(n(v)).toLocaleString('en-US');
const decimal=v=>n(v).toFixed(1);
const dateKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>dateKey(new Date());
const fresh=()=>({version:2,settings:{},foods:[...base,...extra],days:{}});
let state;try{state=JSON.parse(Native.read())||fresh()}catch(e){state=fresh()}
let page='today',selected=today(),meal=0,editIndex=-1,editActivity=-1;
const blank=()=>({meals:mealTypes.map(name=>({name,items:[]})),activities:[],weight:'',waist:'',water:'',sleep:''});
const day=()=>state.days[selected]??(state.days[selected]=blank());
const ready=()=>!!WM.plan(state.settings);
function food(id){return state.foods.find(f=>f.id===id)}
function latest(){return Object.entries(state.days).filter(([,d])=>n(d.weight)>0).sort(([a],[b])=>b.localeCompare(a))[0]?.[1].weight||state.settings.weight}
function plan(){
  const settings={...state.settings,weight:n(latest())},usual=WM.plan(settings);
  if(!usual)return null;
  const baseline=WM.plan({...settings,activity:1.2});
  return {...usual,calories:baseline.calories,estimatedRate:baseline.estimatedRate};
}
function total(d){let calories=0,protein=0;for(const m of d.meals)for(const i of m.items){const f=i.snapshot||food(i.id);if(f){calories+=n(i.g)*n(f.cal)/100;protein+=n(i.g)*n(f.p)/100}}return {calories,protein}}
function save(){
  updateEngagement();
  const p=plan();if(p){const d=state.days[today()],t=d?dailyNumbers(d):null;state.widgetGoal=t?.adjusted??p.calories;
    const coach=coachFor(d),engagement=engagementStats(),challenges=dailyChallengeProgress();
    state.widgetSummary={date:today(),goal:state.widgetGoal,base:p.bmr*1.2,proteinGoal:p.protein,cal:t?.calories||0,protein:t?.protein||0,
      minutes:t?.minutes||0,km:t?.km||0,water:n(d?.water),sleep:n(d?.sleep),exercise:t?.exercise||0,balance:t?.balance??-p.bmr*1.2,
      coach:coach.action,route:coach.route,goalStatus:goalStatus(d),streak:engagement.streak,
      streakXp:engagement.streakXp,todayXp:engagement.todayXp,best:bestStreakStats().days,
      dailyDone:challenges.done,dailyTotal:challenges.total,paused:engagement.paused}}
  const ok=Native.write(JSON.stringify(state));if(!ok)notice('تعذر الحفظ المحلي. صدّر نسخة احتياطية.');return ok
}
const field=(name,label,value='',type='number',attrs='')=>'<label>'+label+'<input name="'+name+'" type="'+(type==='number'?'text':type)+'" '+
  (type==='number'?'data-number inputmode="decimal" dir="ltr" ':'')+'value="'+esc(type==='number'?normalizeDigits(value):value)+'" '+attrs+'>'+
  (type==='number'?'<small class="fieldError" aria-live="polite"></small>':'')+'</label>';
const select=(name,label,opts,value)=>'<label>'+label+'<select name="'+name+'">'+opts.map(([k,v])=>'<option value="'+esc(k)+'" '+(String(k)===String(value)?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
const btn=(label,action,cls='secondary')=>'<button type="button" class="'+cls+'" onclick="'+action+'">'+label+'</button>';
const tile=(label,val)=>'<div class="tile"><small>'+label+'</small><b>'+esc(val)+'</b></div>';
const icons={
  today:'M3 10 12 3 21 10 V21 H15 V14 H9 V21 H3Z',
  progress:'M3 20 H21 M5 16 10 11 14 14 20 5',
  food:'M5 3 V9 Q5 12 8 12 V21 M9 3 V9 M14 3 V21 M14 3 Q21 5 19 12 H14',
  settings:'M12 3 A9 9 0 1 0 12 21 A9 9 0 1 0 12 3 M12 8 A4 4 0 1 0 12 16 A4 4 0 1 0 12 8'
};
function icon(name){return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[name]+'"/></svg>'}
function go(p){closeSheet();page=p;render();window.scrollTo(0,0)}
function goBack(){const d=document.querySelector('#sheet');if(d?.open){closeSheet();return true}
  if(page!=='today'&&page!=='setup'){go('today');return true}return false}
function render(){
  closeSheet();if(!ready()&&page!=='settings')page='setup';
  const inbox=document.querySelector('#inboxButton');
  if(inbox){inbox.hidden=!ready();inbox.classList?.toggle('unread',state.inboxSeen!==today())}
  nav.style.display=page==='setup'?'none':'flex';
  nav.innerHTML=[['today','يومي'],['progress','رحلتي'],['food','الأطعمة'],['settings','الإعدادات']].map(([p,l])=>
    '<button type="button" '+(page===p?'aria-current="page"':'')+' class="'+(page===p?'active':'')+'" onclick="go(\''+p+'\')">'+icon(p)+'<span>'+l+'</span></button>').join('');
  if(page==='setup'||page==='settings')settingsPage();
  else if(page==='today')todayPage();
  else if(page==='progress')progressPage();
  else if(page==='food')foodPage();
}
function settingsPage(){
  const s=state.settings,setup=!ready();
  app.innerHTML='<div class="pageTitle"><small>رفيق الوزن</small><h1>'+(setup?'لنبدأ رحلتك':'الإعدادات')+'</h1></div>'+
  '<form class="card" onsubmit="submitSettings(event)"><h2>الملف الشخصي</h2><div class="grid">'+
  field('age','العمر',s.age||24,'number','required min="18" max="100"')+
  select('sex','الجنس لأغراض التقدير',[['','اختر'],['male','ذكر'],['female','أنثى']],s.sex)+
  field('height','الطول (سم)',s.height||174,'number','required min="100" max="230"')+
  field('weight','الوزن الابتدائي (كجم)',s.weight,'number','required min="30" max="350" step="0.1"')+
  select('work','طبيعة العمل',[['desk','مكتبي'],['mixed','مختلط'],['active','بدني']],s.work||'desk')+
  select('activity','النشاط المعتاد',[['1.2','قليل'],['1.375','خفيف'],['1.55','متوسط'],['1.725','مرتفع']],s.activity||1.2)+
  '</div><hr><h2>هدف الوزن</h2><div class="grid">'+
  field('target','الوزن المستهدف (اختياري)',s.target,'number','min="30" max="350" step="0.1"')+
  field('rate','النزول أسبوعياً (كجم)',s.rate||0.3,'number','min="0.1" max="0.75" step="0.05"')+
  field('waist','الخصر الأولي (اختياري)',s.waist,'number','min="30" max="250" step="0.1"')+
  '</div><p class="muted">هدف الطعام يبدأ من تقدير يوم قليل الحركة، وتضاف الحركة المسجلة مرة واحدة. النشاط المعتاد يظهر في تفاصيل الاحتياج برحلتك.</p><button>'+(setup?'بدء الرحلة':'حفظ التغييرات')+'</button></form>'+
  (setup?'<div class="card">'+btn('استيراد نسخة سابقة','Native.importJson()')+'</div>':
  '<div class="card"><h2>البيانات والتطبيق</h2><div class="actions">'+btn('تصدير JSON','Native.exportJson(JSON.stringify(state))')+
  btn('استيراد JSON','Native.importJson()')+btn('إضافة الودجت','pinWidget()')+'</div><small>الاستيراد يستبدل البيانات بعد التأكيد.</small></div>'+reminderCard());
}
function submitSettings(e){
  e.preventDefault();const f=Object.fromEntries(new FormData(e.target));
  for(const k of ['age','height','weight','activity','rate','target','waist'])f[k]=f[k]===''?null:Number(f[k]);
  if(!f.sex){notice('اختر الجنس لإكمال التقدير');return}
  f.rate=f.rate||0.3;if(!WM.plan(f)){notice('راجع البيانات ومعدل النزول');return}
  state.settings={...state.settings,...f};if(save()){go('today');notice('تم حفظ الإعدادات')}
}
function filterFood(q,library=false){
  const recent=document.querySelector('#recentFoods');if(!library&&recent)recent.hidden=!!q.trim();
  const el=document.querySelector(library?'#editResults':'#results');if(!el)return;
  if(library){el.innerHTML=libraryResults(q);syncLibraryControls();return}
  el.innerHTML=state.foods.map((f,i)=>[f,i]).filter(([f])=>f.name.includes(q.trim())).map(([f,i])=>
    '<div class="listRow"><div><b>'+esc(f.name)+'</b><small>'+fmt(f.cal)+' سعرة · '+esc(f.p)+' جم بروتين / 100 جم</small><small>'+esc(nutritionBasis(f))+'</small></div>'+
    (library?menuButton([['تعديل','editFoodPage',[i]],['حذف','deleteFood',[i],true]],'إجراءات الصنف'):
      btn('اختيار','pickFood('+i+')'))+'</div>').join('')||'<p class="muted">لا توجد نتائج.</p>';
}
function foodPage(){
  app.innerHTML='<div class="pageTitle"><h1>مكتبة الأطعمة</h1></div><div class="card"><p class="muted">القيم لكل 100 جم من الجزء المأكول. الوصفات والزيوت وأحجام الحصص قد تغيّر الحساب. راجع مرجع الصنف أو عدّل قيمه حسب ملصق العبوة.</p><input class="librarySearch" aria-label="بحث" placeholder="ابحث عن صنف..." oninput="filterFood(this.value,true)">'+
    '<div class="actions" id="libraryActions"></div><div id="editResults"></div></div>'+
    '<div class="floatingAction">'+btn('+ إضافة صنف','editFoodPage(-1)','primary')+btn('+ قسم','editCategory(-1)')+'</div>';
  filterFood('',true);
}
function editFoodPage(i){
  const f=state.foods[i]||{name:'',cal:'',p:''};
  sheet(i<0?'إضافة صنف':'تعديل الصنف','<form onsubmit="commitEditFood(event,'+i+')">'+
    field('name','الاسم',f.name,'text','required maxlength="80"')+field('cal','السعرات لكل 100 جم',f.cal,'number','required min="0" max="900" step="any"')+
    field('p','البروتين لكل 100 جم',f.p,'number','min="0" max="100" step="any"')+
    select('category','القسم',categoryOptions().map(c=>[c.id,c.name]),f.category||uncategorized)+
    '<p class="muted">تظل الوجبات السابقة محفوظة بقيمها وقت التسجيل.</p><button>حفظ الصنف</button></form>');
}
function commitEditFood(e,i){
  e.preventDefault();const v=Object.fromEntries(new FormData(e.target)),f={name:v.name.trim(),cal:n(v.cal),p:n(v.p),category:v.category||uncategorized};
  if(!f.name)return;if(i<0)state.foods.push({...f,id:uniqueId()});else Object.assign(state.foods[i],f);
  if(save()){render();notice('تم حفظ الصنف')}
}
function receiveBackup(raw){
  try{
    let x=JSON.parse(raw);
    if(!x.settings||!Array.isArray(x.foods)||!x.days||typeof x.days!=='object'||!x.foods.every(f=>typeof f.id==='string'&&typeof f.name==='string'&&Number.isFinite(f.cal)&&Number.isFinite(f.p))||!Object.values(x.days).every(d=>Array.isArray(d.meals)&&d.meals.every(m=>Array.isArray(m.items))&&Array.isArray(d.activities)))throw Error();
  x=WM.migrate(x);if(!confirm('استبدال البيانات الحالية بالنسخة المستوردة؟'))return;
    if(!x.settings.weight)x.settings.weight=x.settings.start;
    state=x;ensureNutrition(state);ensureCategories();ensureHabitGoals();ensureStreakPolicy();ensureEngagement();if(save())go(ready()?'today':'settings');
  }catch(e){notice('ملف النسخة غير صالح')}
}
