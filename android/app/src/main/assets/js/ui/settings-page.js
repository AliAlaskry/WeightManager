// Settings: a short list, each entry on its own screen. Also first-run setup and data recovery.
const SettingsPage=(()=>{
  const state=()=>Session.state,open=list=>list.find(p=>!p.end);
  const entries=[['profile','بياناتي وهدفي','العمر والطول والوزن المستهدف'],['modes','وضع المرض والسفر','إيقاف الستريك أو حساب حركة السفر'],
    ['reminder','التذكير اليومي','اختياري'],['widget','الودجت','سجّل من الشاشة الرئيسية'],['data','بياناتي ونسخي','نسخ احتياطي وإعادة حساب']];

  function currentWeight(){
    const today=Numbers.parse(state().days[Dates.today()]?.weight);
    return html`<section class="card"><div class="between"><div><small>وزنك الآن</small><b class="big">${Numbers.decimal(Journal.weightAt(state(),Dates.today()))} كجم</b></div>${Ui.button(today?'تعديل وزن اليوم':'سجّل وزن اليوم',Actions.tap('route','weight'),'small '+(today?'soft':''))}</div></section>`;
  }
  function profileForm(setup){
    const s=state().settings;
    return html`${setup?'':currentWeight()}<form class="card" ${Actions.submit('saveProfile')}><div class="grid">${Fields.number('age','العمر',s.age,{min:18,max:100,required:true})}
      ${Fields.select('sex','الجنس',[['','اختر'],['male','ذكر'],['female','أنثى']],s.sex)}${Fields.number('height','الطول (سم)',s.height,{min:100,max:230,step:0.5,required:true})}
      ${setup?Fields.number('weight','وزنك الآن (كجم)',s.weight,{min:30,max:350,step:0.1,required:true}):''}${Fields.number('target','الوزن المستهدف',s.target,{min:30,max:350,step:0.1,placeholder:'اختياري'})}
      ${Fields.number('rate','النزول أسبوعياً (كجم)',s.rate||0.3,{min:0.1,max:0.75,step:0.05,required:true})}</div>
      <button>${setup?'ابدأ رحلتك':'حفظ'}</button></form>`;
  }
  function saveProfile(data){
    if(!data.sex){Overlay.notice('اختر الجنس لإكمال التقدير');return}
    const next={};for(const key of ['age','height','weight','target','rate'])if(key in data)next[key]=data[key]===''?null:Numbers.parse(data[key]);
    const first=!Session.configured(),fastest=Body.maxRate(next.weight||Journal.weightAt(state(),Dates.today()));
    if(next.rate>fastest){Overlay.notice('أقصى معدل آمن لوزنك '+fastest.toFixed(2)+' كجم');return}
    next.sex=data.sex;
    if(!first&&next.rate!==state().settings.rate){askRateStart(next);return}
    if(!Changes.document(s=>Object.assign(s.settings,next),first?'أهلاً بك! سجّل أول وجبة':'تم الحفظ'))return;
    if(first)Router.go('day');else Router.leave();
  }
  let profile=null;
  const firstDay=()=>Object.keys(state().days).filter(k=>Dates.valid(k)&&Journal.loggedMeals(state().days[k])).sort()[0]||Dates.today();
  /** A new loss rate changes the target of every day it covers, so the user says where it starts. */
  function askRateStart(next){
    profile=next;const today=Dates.today(),reading=Journal.readings(state()).at(-1)?.date,choices=[[today,'اليوم'],[Dates.weekStart(today),'أول هذا الأسبوع'],[reading,'آخر وزن'],[firstDay(),'أول يوم سجلته']];
    Overlay.sheet('المعدل الجديد يُحسب من أي يوم؟',html`<form ${Actions.submit('saveRate')} ${Actions.input('previewRate')}><div class="chips">${choices.filter(([k],i)=>k&&choices.findIndex(c=>c[0]===k)===i).map(([k,label])=>Ui.button(label,Actions.tap('rateStart',k),''))}</div>
      <label>اليوم<input type="date" name="from" value="${today}" min="${firstDay()}" max="${today}" required></label><p class="preview" id="ratePreview" role="status"></p><button>حفظ</button></form>`);
    previewRate();
  }
  function previewRate(){
    const from=document.querySelector('[name=from]').value,today=Dates.today(),plan=Body.withRate(Journal.planFor(state(),today),profile.rate,{...state().settings,...profile}),days=from<today?Object.keys(state().days).filter(k=>k>=from&&k<today&&Journal.loggedMeals(state().days[k])).length:0;
    document.querySelector('#ratePreview').textContent='هدف الأكل يصبح حوالي '+Numbers.whole(plan.calories)+' سعرة. '+(days?StreakView.days(days)+' سابقة ستُقيّم بالمعدل الجديد، وقد تتغير نقاطها وسلسلتها. نحفظ نسخة قبل التغيير.':'الأيام السابقة تبقى كما هي.');
  }
  function saveRate(data){
    const from=data.from,previous={...state().settings},{rate,...others}=profile;
    if(!Dates.valid(from)||from>Dates.today()){Overlay.notice('اختر يوماً من الأيام السابقة أو اليوم');return}
    Session.reloadIfChanged();Object.assign(state().settings,others);
    if(!Session.applyRate(rate,from)){state().settings=previous;Overlay.notice('تعذر الحفظ، ولم يتغير شيء');return}
    Changes.forgetUndo();Overlay.close();Router.leave();Overlay.notice('المعدل الجديد يُحسب من '+Dates.label(from));
  }
  function modes(){
    const sick=open(state().streakPauses),trip=open(state().travelPeriods);
    return html`<section class="card"><h3>🤒 وضع المرض</h3><p class="muted">يوقف الستريك والأهداف والتذكير حتى تتحسن. سلسلتك ودروعك محفوظة.</p>
        ${sick?html`<p>مفعّل منذ ${Dates.format(sick.start,{day:'numeric',month:'long'})}</p>`:''}${Ui.button(sick?'إنهاء وضع المرض':'تفعيل',Actions.tap('toggleSick'),sick?'':'soft')}</section>
      <section class="card"><h3>✈️ وضع السفر</h3><p class="muted">الستريك والأهداف تعمل عادي، ويُضاف الحرق الزائد عن يوم شغلك.</p>
        ${Journal.travelLevels.map((l,i)=>{const bmr=Journal.planFor(state(),Dates.today()).bmr;return html`<button type="button" class="${trip?.level===i?'':'soft'} wide between" ${Actions.tap('setTrip',i)}><span>${l.label}</span><b dir="ltr">+${Numbers.whole(Math.round(bmr*l.share/10)*10)}</b></button>`})}
        ${trip?Ui.button('إنهاء السفر',Actions.tap('endTrip'),'quiet wide'):html`<small>اختر مستوى اليوم لتفعيله، ويمكنك تغييره كل يوم.</small>`}</section>`;
  }
  /** A mode is set in one press, so its screen closes with it. */
  const changeMode=(edit,message)=>{if(Changes.document(edit,message))Router.leave()};
  function closePeriod(list){const p=open(list),today=Dates.today();if(!p)return;if(p.start>=today)list.splice(list.indexOf(p),1);else p.end=today}
  function reminder(){
    const r=Device.reminder(),time=String(r.hour).padStart(2,'0')+':'+String(r.minute).padStart(2,'0');
    return html`<form class="card" ${Actions.submit('saveReminder')}><label class="check"><input type="checkbox" name="enabled" ${new Markup(r.enabled?'checked':'')}><span>ذكّرني إذا لم أسجل يومي</span></label>
      <label>الوقت التقريبي<input type="time" name="time" value="${time}" required></label><p class="muted">Android قد يؤخره لتوفير البطارية.</p><button>حفظ</button></form>`;
  }
  const widget=()=>html`<section class="card"><p>كوب الماء والمشي يتسجلان بضغطة واحدة من الشاشة الرئيسية، والأكل والوزن في نافذة صغيرة. كبّر الودجت لترى تفاصيل أكثر.</p>${Ui.button('إضافة الودجت',Actions.tap('pinWidget'))}</section>`;
  const slotName={'before-update':'قبل التحديث','before-recalculation':'قبل إعادة الحساب','before-restore':'قبل الاستعادة'};
  function backups(){
    return Device.backups().map(b=>html`<div class="item"><span class="grow"><b>${slotName[b.slot]||'نسخة يومية'}</b><small>${new Date(b.at).toLocaleString('ar-EG-u-nu-latn',{day:'numeric',month:'long',hour:'numeric',minute:'2-digit'})}</small></span>${Ui.button('استعادة',Actions.tap('restore',b.slot),'soft small')}</div>`);
  }
  function data(){
    return html`<section class="card"><h3>نسخة احتياطية</h3><div class="row">${Ui.button('تصدير',Actions.tap('exportData'),'soft')}${Ui.button('استيراد',Actions.tap('importData'),'soft')}${Ui.button('النسخ المحلية',Actions.tap('open','backups'),'quiet')}</div></section>
      <section class="card"><h3>إعادة حساب كل شيء</h3><p class="muted">استخدمها فقط إذا شككت في رقم. تعيد حساب الستريك والدروع والنقاط والرصيد والتوفير من سجلك، ولا تغيّر ما أدخلته.</p>${Ui.button('راجع الفرق أولاً',Actions.tap('recalculate'),'soft')}</section>`;
  }
  let pending=null;
  function recalculate(){
    pending=Session.recalculation();
    const {before,after}=pending,rows=[['count','الستريك'],['best','أفضل سلسلة'],['shields','الدروع'],['balance','الرصيد'],['xp','نقاطك'],['saved','التوفير منذ آخر وزن']];
    const same=rows.every(([key])=>before[key]===after[key]);
    Overlay.sheet('نتيجة إعادة الحساب',html`${rows.map(([key,label])=>html`<p class="between ${before[key]!==after[key]?'strong':''}"><span>${label}</span><bdi dir="ltr">${Numbers.whole(before[key])}${before[key]!==after[key]?' → '+Numbers.whole(after[key]):' ✓'}</bdi></p>`)}
      <p class="muted">${same?'كل الأرقام سليمة، ولا يوجد ما يحتاج تغييراً.':'سنحفظ نسخة احتياطية قبل التطبيق، ويمكنك الرجوع إليها.'}</p>
      <div class="row end">${Ui.button(same?'تمام':'إلغاء',Actions.tap('closeSheet'),'soft')}${same?'':Ui.button('تطبيق',Actions.tap('applyRecalculation'))}</div>`);
  }
  function restore(slot){
    let doc=null;try{doc=JSON.parse(Device.readBackup(slot))}catch{}
    if(Session.status==='ready'&&slot!=='before-restore'&&!Device.keepBackup('before-restore')){Overlay.notice('تعذر حفظ نسخة قبل الاستعادة');return}
    const ok=doc&&Session.replace(doc);if(ok)Router.go(Session.configured()?'day':'settings');Overlay.notice(ok?'تمت الاستعادة':'تعذر استعادة هذه النسخة');
  }
  let imported=null;
  /** Called by Android with the content of the chosen file. */
  function receiveBackup(text){
    try{imported=JSON.parse(text)}catch{imported=null}
    if(!Migrations.acceptable(imported)){imported=null;Overlay.notice('ملف النسخة غير صالح');return}
    Overlay.confirm('استيراد نسخة','ستستبدل بياناتك الحالية بنسخة فيها '+Object.keys(imported.days).length+' يوماً.','استبدال',Actions.tap('applyImport'));
  }
  const details={profile:()=>profileForm(false),modes,reminder,widget,data,backups:()=>html`<section class="card list">${backups().length?backups():Ui.empty('لا توجد نسخ محلية بعد.')}</section>`};
  Router.register('settings',{render(view){
    const title=[...entries,['backups','النسخ المحلية']].find(([id])=>id===view.detail)?.[1];
    if(title)return html`${DayPage.backTitle(title)}${details[view.detail]()}`;
    return html`<h1 class="titleRow">الإعدادات</h1><section class="card list">${entries.map(([id,label,text])=>html`<button type="button" class="plain item" ${Actions.tap('open',id)}><span class="grow"><b>${label}</b><small>${text}</small></span>${icon('forward')}</button>`)}</section>`;
  }});
  Router.register('setup',{render:()=>html`<div class="welcome"><span>🔥</span><h1>أهلاً في رفيق الوزن</h1><p class="muted">بياناتك تبقى على جهازك فقط.</p></div>${profileForm(true)}${Ui.button('عندي نسخة سابقة',Actions.tap('importData'),'quiet wide')}`});
  Router.register('recovery',{render:()=>html`<div class="welcome"><h1>تعذرت قراءة بياناتك</h1><p>لم نغيّر أو نحذف أي شيء. اختر نسخة للرجوع إليها.</p></div>
    <section class="card list">${backups().length?backups():Ui.empty('لا توجد نسخ محلية.')}</section>${Ui.button('استيراد ملف نسخة',Actions.tap('importData'),'wide')}
    ${Session.problem?Ui.button('حفظ الملف الحالي كما هو',Actions.tap('exportProblem'),'quiet wide'):''}${Ui.button('إعادة المحاولة',Actions.tap('retryLoad'),'quiet wide')}`});
  Actions.register({saveProfile,saveRate,previewRate:()=>previewRate(),rateStart(k){document.querySelector('[name=from]').value=k;previewRate()},recalculate,restore,
    applyRecalculation(){const ok=pending?.apply();pending=null;Overlay.close();Router.draw();Overlay.notice(ok?'تمت إعادة الحساب':'تعذر الحفظ، ولم يتغير شيء')},
    toggleSick:()=>changeMode(s=>{if(open(s.streakPauses))closePeriod(s.streakPauses);else s.streakPauses.push({start:Dates.today(),end:null})},open(state().streakPauses)?'حمد الله على السلامة':'سلامتك، سلسلتك محفوظة'),
    setTrip:level=>changeMode(s=>{const today=Dates.today(),p=open(s.travelPeriods);
      if(p?.level!==level){closePeriod(s.travelPeriods);s.travelPeriods.push({start:today,end:null,level})}if(s.days[today])delete s.days[today].travel},'رحلة سعيدة ✈️'),
    endTrip:()=>changeMode(s=>{closePeriod(s.travelPeriods);if(s.days[Dates.today()])delete s.days[Dates.today()].travel},'حمد الله على السلامة'),
    saveReminder(data){const [h,m]=data.time.split(':').map(Number);Device.setReminder('enabled' in data,h,m)},
    pinWidget(){if(!Device.pinWidget())Overlay.notice('اضغط مطولاً على الشاشة الرئيسية واختر الودجت')},
    exportData:()=>Device.exportJson(JSON.stringify(state())),exportProblem:()=>Device.exportJson(Session.problem),importData:()=>Device.importJson(),
    applyImport(){if(Session.status==='ready')Device.keepBackup('before-restore');const ok=imported&&Session.replace(imported);imported=null;Overlay.close();
      if(ok)Router.go(Session.configured()?'day':'settings');Overlay.notice(ok?'تم الاستيراد':'تعذر الاستيراد')},
    retryLoad(){Session.load();Router.draw()}});
  return {receiveBackup};
})();
