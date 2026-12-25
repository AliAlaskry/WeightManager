const app=document.querySelector('#app'),nav=document.querySelector('#nav');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=v=>Number(v)||0, rnd=Math.round;
const dateKey=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>dateKey(new Date());
const fresh=()=>({version:2,settings:{},foods:[...base,...extra],days:{}});
let state;try{state=JSON.parse(Native.read())||fresh()}catch(e){state=fresh()}
let page='today', selected=today(), meal=0, query='';
const blank=()=>({meals:mealTypes.map(name=>({name,items:[]})),activities:[],weight:'',waist:'',water:'',sleep:''});
const day=()=>state.days[selected]??(state.days[selected]=blank());
const ready=()=>!!WM.plan(state.settings);
function save(){
  const p=plan();if(p){state.widgetGoal=p.calories;const d=state.days[today()];
    const t=d?dailyNumbers(d):null;
    state.widgetSummary={date:today(),goal:p.calories,proteinGoal:p.protein,cal:t?.calories||0,
      protein:t?.protein||0,minutes:t?.minutes||0,km:t?.km||0,water:n(d?.water),sleep:n(d?.sleep),
      exercise:t?.exercise||0,balance:t?.balance??-p.bmr*1.2};
  }
  const ok=Native.write(JSON.stringify(state));if(!ok)alert('تعذر الحفظ المحلي. صدّر نسخة احتياطية.');return ok
}
function food(id){return state.foods.find(f=>f.id===id)}
function total(d){let calories=0,protein=0;for(const m of d.meals)for(const i of m.items){let f=i.snapshot||food(i.id);if(f){calories+=n(i.g)*n(f.cal)/100;protein+=n(i.g)*n(f.p)/100}}return {calories,protein,minutes:d.activities.reduce((a,b)=>a+n(b.minutes),0)}}
function latest(){return Object.entries(state.days).filter(([,d])=>n(d.weight)>0).sort(([a],[b])=>b.localeCompare(a))[0]?.[1].weight||state.settings.weight}
function plan(){return WM.plan({...state.settings,weight:n(latest())})}
const field=(name,label,value='',type='number',attrs='')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+attrs+'></label>';
const select=(name,label,opts,value)=>'<label>'+label+'<select name="'+name+'">'+opts.map(([k,v])=>'<option value="'+esc(k)+'" '+(String(value)===String(k)?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
const btn=(label,action,cls='')=>'<button type="button" class="'+cls+'" onclick="'+action+'">'+label+'</button>';
const tile=(label,val)=>'<div class="tile">'+label+'<b>'+esc(val)+'</b></div>';
function go(p){page=p;query='';render();window.scrollTo(0,0)}
function goBack(){if(['picker','settings','food','progress'].includes(page)){go('today');return true}return false}
function render(){
  if(!ready()&&page!=='settings')page='setup';
  nav.hidden=page==='setup';nav.style.display=page==='setup'?'none':'flex';
  nav.innerHTML=[['today','اليوم'],['progress','رحلتي'],['food','الأطعمة'],['settings','الإعدادات']].map(([p,l])=>btn(l,"go('"+p+"')",page===p?'active':'')).join('');
  if(page==='setup'||page==='settings')return settingsPage();
  if(page==='today')return todayPage();
  if(page==='picker')return pickerPage();
  if(page==='progress')return progressPage();
  if(page==='food')return foodPage();
}
function settingsPage(){
  let s=state.settings;
  app.innerHTML='<div class="hero"><small>رفيق الوزن</small><h1>'+(ready()?'إعداداتك':'لنبدأ رحلتك')+'</h1><p>خطوة قصيرة لبناء توصيات تناسب يومك.</p></div>'+
  '<form class="card" onsubmit="submitSettings(event)"><h2>المعلومات الشخصية</h2><div class="grid">'+
  field('age','العمر',s.age||24,'number','required min="18" max="100"')+
  select('sex','الجنس لأغراض التقدير',[['','اختر'],['male','ذكر'],['female','أنثى']],s.sex)+
  field('height','الطول (سم)',s.height||174,'number','required min="100" max="230"')+
  field('weight','الوزن الابتدائي (كجم)',s.weight,'number','required min="30" max="350" step="0.1"')+
  select('work','طبيعة العمل',[['desk','مكتبي'],['mixed','مختلط'],['active','بدني']],s.work||'desk')+
  select('activity','النشاط المعتاد',[['1.2','قليل'],['1.375','خفيف'],['1.55','متوسط'],['1.725','مرتفع']],s.activity||1.2)+
  '</div><h2>هدف الوزن</h2><div class="grid">'+
  field('target','الوزن المستهدف (اختياري)',s.target,'number','min="30" max="350" step="0.1"')+
  field('rate','النزول أسبوعياً (كجم، اختياري)',s.rate||0.3,'number','min="0.1" max="0.75" step="0.05"')+
  field('waist','محيط الخصر الأولي (اختياري)',s.waist,'number','min="30" max="250" step="0.1"')+
  '</div><p class="muted">نقترح نزولاً تدريجياً بمعدل 0.3 كجم أسبوعياً. يمكنك تعديل الهدف لاحقاً.</p><button>حفظ ومتابعة</button></form>'+
  (ready()?'<div class="card"><h2>البيانات المحلية</h2><div class="row">'+btn('تصدير JSON','Native.exportJson(JSON.stringify(state))')+btn('استيراد JSON','Native.importJson()','secondary')+'</div><small>الاستيراد يستبدل البيانات بعد التأكيد.</small></div>':'<div class="card">'+btn('استيراد نسخة سابقة','Native.importJson()','secondary')+'</div>');
}
function submitSettings(e){
  e.preventDefault();let f=Object.fromEntries(new FormData(e.target));
  for(const k of ['age','height','weight','activity','rate','target','waist'])f[k]=f[k]===''?null:Number(f[k]);
  if(!f.sex)return alert('اختر الجنس لإكمال التقدير');
  f.rate=f.rate||0.3;
  if(!WM.plan(f))return alert('راجع البيانات ومعدل النزول');
  state.settings={...state.settings,...f};save();go('today');
}
function pickerPage(){app.innerHTML='<div class="card"><h2>اختيار الطعام</h2><input placeholder="ابحث عن صنف" oninput="filterFood(this.value)"><div id="results"></div></div>';filterFood('')}
function filterFood(q){document.querySelector('#results').innerHTML=state.foods.map((f,i)=>[f,i]).filter(([f])=>f.name.includes(q.trim())).map(([f,i])=>'<div class="row line"><span>'+esc(f.name)+'<small> · '+rnd(f.cal)+' سعرة / 100 جم</small></span>'+btn('اختيار','pickFood('+i+')','secondary')+'</div>').join('')}
function pickFood(i){let f=state.foods[i],old=editIndex>=0?day().meals[meal].items[editIndex]:null;app.innerHTML='<form class="card" onsubmit="commitFood(event,'+i+')"><h2>'+esc(f.name)+'</h2>'+field('g','الكمية بالجرام',old?.g||f.portion||100,'number','required min="1" max="5000"')+'<button>'+(old?'تحديث الطعام':'إضافة للوجبة')+'</button></form>'}
function commitFood(e,i){e.preventDefault();let f=state.foods[i];recordFood(f,n(new FormData(e.target).get('g')))}
function newFood(e){e.preventDefault();let f=Object.fromEntries(new FormData(e.target));state.foods.push({id:'u'+Date.now(),name:f.name,cal:n(f.cal),p:n(f.p)});save();render()}
function receiveBackup(raw){
  try{
    let x=JSON.parse(raw);
    if(!x.settings||!Array.isArray(x.foods)||!x.days||typeof x.days!=='object'||!x.foods.every(f=>typeof f.id==='string'&&typeof f.name==='string'&&Number.isFinite(f.cal)&&Number.isFinite(f.p))||!Object.values(x.days).every(d=>Array.isArray(d.meals)&&d.meals.every(m=>Array.isArray(m.items))&&Array.isArray(d.activities)))throw Error();
    x=WM.migrate(x);
    if(!confirm('استبدال البيانات الحالية بالنسخة المستوردة؟'))return;
    if(!x.settings.weight)x.settings.weight=x.settings.start;
    state=x;save();go(ready()?'today':'settings');
  }catch(e){alert('ملف النسخة غير صالح')}
}
function notice(message) {
  const el=document.createElement('p');
  el.className='badge';el.setAttribute('role','status');el.textContent=message;
  app.prepend(el);
  setTimeout(()=>el.remove(),4000);
}
function foodPage() {
  app.innerHTML='<div class="card"><h2>مكتبة الأطعمة</h2><p>القيم لكل 100 جم. يمكنك تعديل أي صنف.</p><input placeholder="بحث" oninput="filterEditFood(this.value)"><div id="editResults"></div></div><form class="card" onsubmit="newFood(event)"><h2>إضافة صنف</h2>'+field('name','الاسم','','text','required maxlength="80"')+field('cal','السعرات','','number','required min="0" max="900" step="any"')+field('p','البروتين','','number','min="0" max="100" step="any"')+'<button>حفظ الصنف</button></form>';
  filterEditFood('');
}
function filterEditFood(q) {
  document.querySelector('#editResults').innerHTML=state.foods.map((f,i)=>[f,i]).filter(([f])=>f.name.includes(q.trim())).map(([f,i])=>'<div class="row line"><span>'+esc(f.name)+' · '+rnd(f.cal)+' سعرة</span>'+btn('تعديل','editFoodPage('+i+')','secondary')+'</div>').join('');
}
function editFoodPage(i) {
  const f=state.foods[i];
  app.innerHTML='<form class="card" onsubmit="commitEditFood(event,'+i+')"><h2>تعديل الصنف</h2>'+field('name','الاسم',f.name,'text','required maxlength="80"')+field('cal','السعرات لكل 100 جم',f.cal,'number','required min="0" max="900" step="any"')+field('p','البروتين لكل 100 جم',f.p,'number','required min="0" max="100" step="any"')+'<p class="muted">التعديل يطبق على التسجيلات الجديدة.</p><button>حفظ التعديل</button> '+btn('حذف الصنف','deleteFood('+i+')','danger')+' '+btn('إلغاء',"go('food')",'secondary')+'</form>';
}
function commitEditFood(e,i) {
  e.preventDefault();const v=Object.fromEntries(new FormData(e.target));
  Object.assign(state.foods[i],{name:v.name.trim(),cal:n(v.cal),p:n(v.p)});
  save();go('food');notice('تم تعديل الصنف');
}
