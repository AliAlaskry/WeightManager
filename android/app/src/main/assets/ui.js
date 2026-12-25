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
function save(){if(!Native.write(JSON.stringify(state)))alert('تعذر الحفظ المحلي. صدّر نسخة احتياطية.')}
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
function todayPage(){
  const d=day(),t=total(d),p=plan(),s=state.settings;
  if(!p)return go('settings');
  const readings=WM.weightTrend(state.days),last=readings.at(-1);
  const streak=getStreak(),points=Object.values(state.days).filter(used).length*10;
  app.innerHTML='<div class="hero"><small>رفيق الوزن • يومك</small><h1>رحلة هادئة كل يوم</h1><span class="badge">المستوى '+(1+Math.floor(points/100))+' · '+points+' نقطة</span><p>استمرارية التسجيل '+streak+' يوم</p><progress max="100" value="'+points%100+'"></progress></div>'+
  '<div class="card"><h2>تاريخ السجل</h2><input type="date" value="'+selected+'" onchange="selected=this.value||today();render()"></div>'+
  '<div class="card"><h2>ملخص التغذية</h2><div class="grid">'+tile('السعرات المسجلة',rnd(t.calories))+tile('التقدير اليومي',p.calories)+tile('البروتين (جم)',rnd(t.protein)+' / '+p.protein)+tile('الحركة (دقيقة)',t.minutes)+'</div><progress max="'+p.calories+'" value="'+t.calories+'"></progress><small>التقديرات مرنة وتعتمد على كمية الطعام وطريقة تحضيره.</small></div>'+
  '<div class="card"><h2>توصية اليوم</h2><p>اختر وجبات البيت المعتادة، وأضف حركة قصيرة عندما يناسبك يومك. لا يلزم تعويض الطعام بالتمرين.</p><small>معدل النزول المتوقع تقريباً '+p.estimatedRate.toFixed(2)+' كجم أسبوعياً. راقب الطاقة والجوع واتجاه الوزن.</small></div>'+
  '<div class="card"><h2>الوجبات</h2>'+d.meals.map((m,j)=>'<div class="line"><h3>'+esc(m.name)+'</h3>'+m.items.map((i,k)=>'<div class="row"><span>'+esc((i.snapshot||food(i.id))?.name||'صنف غير معروف')+' · '+n(i.g)+' جم</span>'+btn('حذف','removeItem('+j+','+k+')','danger')+'</div>').join('')+btn('+ طعام','openPicker('+j+')','secondary')+'</div>').join('')+'</div>'+
  '<div class="card"><h2>الحركة والقياسات</h2><form onsubmit="saveDay(event)"><div class="grid">'+
  field('weight','الوزن (كجم)',d.weight,'number','min="30" max="350" step="0.1"')+
  field('waist','الخصر (سم)',d.waist,'number','min="30" max="250" step="0.1"')+
  field('water','الماء (لتر)',d.water,'number','min="0" max="15" step="0.1"')+
  field('sleep','النوم (ساعة)',d.sleep,'number','min="0" max="24" step="0.5"')+
  '</div><p class="muted">الوزن وحده يكفي. باقي القياسات اختيارية.</p><button type="button" onclick="saveWeight(this.form)">حفظ الوزن فقط</button> <button>حفظ القياسات</button></form><hr><form onsubmit="addActivity(event)">'+select('type','النشاط',Object.keys(types).map(x=>[x,x]),'مشي متوسط')+field('minutes','الدقائق المنفذة',10,'number','required min="1" max="600"')+'<button>تسجيل النشاط</button></form>'+d.activities.map((a,i)=>'<div class="row line"><span>'+esc(a.type)+' · '+n(a.minutes)+' دقيقة</span>'+btn('حذف','removeActivity('+i+')','danger')+'</div>').join('')+'</div>';
}
function used(d){return n(d.weight)>0||d.meals.some(m=>m.items.length)||d.activities.length>0}
function getStreak(){let k=new Date(),count=0;if(!state.days[dateKey(k)]||!used(state.days[dateKey(k)]))k.setDate(k.getDate()-1);while(state.days[dateKey(k)]&&used(state.days[dateKey(k)])){count++;k.setDate(k.getDate()-1)}return count}
function saveDay(e){e.preventDefault();Object.assign(day(),Object.fromEntries(new FormData(e.target)));save();render()}
function addActivity(e){e.preventDefault();let f=Object.fromEntries(new FormData(e.target));day().activities.push({type:f.type,minutes:n(f.minutes)});save();render()}
function removeActivity(i){if(confirm('حذف النشاط؟')){day().activities.splice(i,1);save();render()}}
function removeItem(j,k){if(confirm('حذف الطعام؟')){day().meals[j].items.splice(k,1);save();render()}}
function openPicker(j){meal=j;go('picker')}
function pickerPage(){app.innerHTML='<div class="card"><h2>اختيار الطعام</h2><input placeholder="ابحث عن صنف" oninput="filterFood(this.value)"><div id="results"></div></div>';filterFood('')}
function filterFood(q){document.querySelector('#results').innerHTML=state.foods.map((f,i)=>[f,i]).filter(([f])=>f.name.includes(q.trim())).map(([f,i])=>'<div class="row line"><span>'+esc(f.name)+'<small> · '+rnd(f.cal)+' سعرة / 100 جم</small></span>'+btn('اختيار','pickFood('+i+')','secondary')+'</div>').join('')}
function pickFood(i){let f=state.foods[i];app.innerHTML='<form class="card" onsubmit="commitFood(event,'+i+')"><h2>'+esc(f.name)+'</h2>'+field('g','الكمية بالجرام',f.portion||100,'number','required min="1" max="5000"')+'<button>إضافة للوجبة</button></form>'}
function commitFood(e,i){e.preventDefault();let f=state.foods[i];day().meals[meal].items.push({id:f.id,g:n(new FormData(e.target).get('g')),snapshot:{name:f.name,cal:f.cal,p:f.p}});save();go('today')}
function foodPage(){app.innerHTML='<div class="card"><h2>مكتبة الأطعمة</h2><p>القيم التقريبية لكل 100 جم. تختلف الأطباق حسب الوصفة.</p><input placeholder="بحث" oninput="filterFood(this.value)"><div id="results"></div></div><form class="card" onsubmit="newFood(event)"><h2>صنف شخصي</h2>'+field('name','الاسم','','text','required maxlength="80"')+field('cal','السعرات لكل 100 جم','','number','required min="0" max="900"')+field('p','البروتين لكل 100 جم','','number','min="0" max="100" step="0.1"')+'<button>حفظ الصنف</button></form>';filterFood('');document.querySelectorAll('#results button').forEach(b=>b.remove())}
function newFood(e){e.preventDefault();let f=Object.fromEntries(new FormData(e.target));state.foods.push({id:'u'+Date.now(),name:f.name,cal:n(f.cal),p:n(f.p)});save();render()}
function progressPage(){
  let r=WM.weightTrend(state.days),p=plan(),s=state.settings;
  let vals=r.map(x=>x.average),lo=Math.min(...vals)-1,hi=Math.max(...vals)+1;
  let points=r.map((x,i)=>[15+i*290/Math.max(1,r.length-1),135-(x.average-lo)/(hi-lo)*115]);
  let chart=r.length?'<svg viewBox="0 0 320 155" role="img" aria-label="اتجاه الوزن"><polyline fill="none" stroke="#27865b" stroke-width="3" points="'+points.map(x=>x.join(',')).join(' ')+'"/>'+points.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="#27865b"/>').join('')+'</svg>':'<p>سجّل أول قياس للبدء.</p>';
  app.innerHTML='<div class="hero"><h1>رحلتك</h1><p>تابع الاتجاه على مدى الأيام.</p></div><div class="card"><h2>متوسط الوزن المتحرك</h2>'+chart+'<small>متوسط القراءات خلال آخر 7 أيام لكل تاريخ.</small></div>'+
  '<div class="card"><h2>مؤشرات تقديرية</h2><div class="grid">'+tile('BMI',(n(latest())/(n(s.height)/100)**2).toFixed(1))+tile('BMR',rnd(p.bmr))+tile('TDEE',rnd(p.tdee))+tile('الهدف',s.target?s.target+' كجم':'معدل النزول')+'</div></div>'+
  '<div class="card"><h2>سجل القياسات</h2>'+r.slice().reverse().map(x=>'<div class="line">'+esc(x.date)+' · '+x.weight+' كجم · متوسط '+x.average.toFixed(1)+'</div>').join('')+'</div>';
}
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
render();
function notice(message) {
  const el=document.createElement('p');
  el.className='badge';el.setAttribute('role','status');el.textContent=message;
  app.prepend(el);
  setTimeout(()=>el.remove(),4000);
}
function openWeight() {
  if (!ready()) { go('settings');return; }
  selected=today();go('today');
  const input=app.querySelector('input[name="weight"]');
  if(input){input.scrollIntoView({block:'center'});input.focus();}
}
function saveWeight(form) {
  const input=form.elements.namedItem('weight');
  if(!input.value || !input.reportValidity()){input.focus();return;}
  day().weight=input.value;save();render();notice('تم حفظ الوزن');
}
function saveDay(e) {
  e.preventDefault();
  const values=Object.fromEntries(new FormData(e.target));
  if(!Object.values(values).some(v=>v!=='')){notice('أدخل قياساً واحداً على الأقل');return;}
  Object.assign(day(),values);save();render();notice('تم حفظ القياسات');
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
  app.innerHTML='<form class="card" onsubmit="commitEditFood(event,'+i+')"><h2>تعديل الصنف</h2>'+field('name','الاسم',f.name,'text','required maxlength="80"')+field('cal','السعرات لكل 100 جم',f.cal,'number','required min="0" max="900" step="any"')+field('p','البروتين لكل 100 جم',f.p,'number','required min="0" max="100" step="any"')+'<p class="muted">التعديل يطبق على التسجيلات الجديدة.</p><button>حفظ التعديل</button> '+btn('إلغاء',"go('food')",'secondary')+'</form>';
}
function commitEditFood(e,i) {
  e.preventDefault();const v=Object.fromEntries(new FormData(e.target));
  Object.assign(state.foods[i],{name:v.name.trim(),cal:n(v.cal),p:n(v.p)});
  save();go('food');notice('تم تعديل الصنف');
}
function progressPage() {
  const r=WM.weightTrend(state.days),p=plan(),s=state.settings;
  const last=r.at(-1), first=r[0], w=n(latest()), bmi=w/(n(s.height)/100)**2;
  const vals=r.map(x=>x.average),lo=Math.min(...vals)-1,hi=Math.max(...vals)+1;
  const pts=r.map((x,i)=>[15+i*290/Math.max(1,r.length-1),135-(x.average-lo)/(hi-lo)*115]);
  const chart=r.length?'<svg viewBox="0 0 320 155" role="img" aria-label="اتجاه الوزن"><polyline fill="none" stroke="#27865b" stroke-width="3" points="'+pts.map(x=>x.join(',')).join(' ')+'"/>'+pts.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3" fill="#27865b"/>').join('')+'</svg>':'<p>سجّل وزنك لتظهر قراءاتك هنا.</p>';
  app.innerHTML='<div class="hero"><h1>رحلتي</h1><p>هنا تشوف تغير وزنك بمرور الوقت.</p></div><div class="card"><h2>الوزن الحالي</h2><div class="grid">'+tile('آخر وزن',w+' كجم')+tile('الهدف',s.target?s.target+' كجم':'معدل أسبوعي')+'</div><button onclick="openWeight()">تسجيل الوزن</button></div>'+
  '<div class="card"><h2>اتجاه الوزن</h2>'+chart+'<p class="muted">الخط يوضح متوسط قراءات آخر 7 أيام المتاحة. تغير الوزن اليومي طبيعي.</p>'+ (last&&first?'<p>التغير بين أول وآخر متوسط · '+(last.average-first.average).toFixed(1)+' كجم</p>':'')+'</div>'+
  '<div class="card"><h2>شرح المؤشرات</h2><p><b>مؤشر كتلة الجسم</b> · '+bmi.toFixed(1)+' — نسبة تقديرية بين الوزن والطول.</p><p><b>حرق الراحة</b> · '+rnd(p.bmr)+' سعرة يومياً — تقدير الطاقة التي يحتاجها الجسم في الراحة.</p><p><b>الاحتياج اليومي</b> · '+rnd(p.tdee)+' سعرة — تقدير الطاقة مع نشاطك المعتاد.</p><p class="muted">هذه تقديرات للمساعدة في التخطيط.</p></div>'+
  '<div class="card"><h2>القراءات السابقة</h2>'+r.slice().reverse().map(x=>'<div class="line">'+esc(x.date)+' · '+x.weight+' كجم</div>').join('')+'</div>';
}
