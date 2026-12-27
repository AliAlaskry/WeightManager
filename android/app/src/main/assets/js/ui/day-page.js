// The daily page: summary, food, movement and health, one section per screen.
const DayPage=(()=>{
  const state=()=>Session.state,emptyDay=Migrations.blankDay();
  const dayOf=k=>state().days[k]||emptyDay;

  function dateRow(k){
    const today=Dates.today(),level=Journal.travelLevel(state(),k);
    return html`<div class="dateRow">${Ui.iconButton('back','اليوم السابق',Actions.tap('turnDay',-1),'quiet')}
      <label class="date"><b>${level==null?'':'✈️ '}${Dates.label(k)}</b><input type="date" aria-label="اختر يوماً" max="${today}" value="${k}" ${Actions.change('setDate',k)}></label>
      <button type="button" class="round quiet" aria-label="اليوم التالي" ${new Markup(k>=today?'disabled':'')} ${Actions.tap('turnDay',1)}>${icon('forward')}</button></div>`;
  }
  function ring(e){
    const over=e.remaining<0,share=Numbers.clamp(e.eaten/e.target,0,1),length=2*Math.PI*52;
    return html`<div class="ring ${over?'over':''}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/>
      <circle class="value" cx="60" cy="60" r="52" stroke-dasharray="${(share*length).toFixed(1)} ${length.toFixed(1)}"/></svg>
      <div><b>${Numbers.whole(Math.abs(e.remaining))}</b><small>${over?'فوق هدفك':'متبقٍ لك'}</small></div></div>`;
  }
  function travel(k){
    const level=Journal.travelLevel(state(),k);
    return level==null?'':html`<div class="segmented" role="group" aria-label="حركتك في السفر">${Journal.travelLevels.map((l,i)=>
      html`<button type="button" class="${i===level?'active':''}" ${Actions.tap('setTravel',i)}>${['جالس','مشي خفيف','مشي كثير'][i]}</button>`)}</div>`;
  }
  function summary(k){
    const e=Journal.energy(state(),k),today=k===Dates.today(),step=today?Coach.next(state(),k,Session.streak):null;
    const recovery=today?RecoveryView.card():'',next=step?.over&&recovery?null:step;
    return html`<section class="card energy"><div class="energyTop">${ring(e)}<div class="facts">
        <p><small>أكلت</small><b>${Numbers.whole(e.eaten)}</b></p><p><small>هدفك اليوم</small><b>${Numbers.whole(e.target)}</b></p>
        <p><small>حرق الحركة</small><b>${Numbers.whole(e.exercise)}</b></p></div></div>
        ${ProteinView.bar(e,k)}
        ${travel(k)}${today?SavingsView.todayLine():''}${Ui.button('تفاصيل الحساب',Actions.tap('energyDetails',k),'quiet small')}</section>
      ${recovery}${next?html`<section class="card coach"><div class="grow"><b>${next.title}</b><small>${next.text}</small></div>${Ui.button(next.action,Actions.tap('route',next.route),'small')}</section>`:''}
      ${goals(k,today)}`;
  }
  function goals(k,today){
    const rows=GoalView.list('daily',k);
    return rows.length||today?html`<section class="card goals">${rows}${today?GoalView.addButton('daily','quiet small'):''}</section>`:'';
  }
  function energyDetails(k){
    const e=Journal.energy(state(),k),line=(label,value,strong)=>html`<p class="between ${strong?'strong':''}"><span>${label}</span><b dir="ltr">${value}</b></p>`;
    const events=Journal.timeline(state(),k),w=Numbers.whole;
    Overlay.sheet('كيف حسبنا يومك',html`<h3>المتبقي لك</h3>${line('هدف الأكل ليوم شغل عادي',w(e.baseTarget))}${line('+ حرق الحركة',w(e.exercise))}
      ${line('− ما أكلته',w(e.eaten))}${line(e.remaining<0?'= فوق الهدف':'= متبقٍ لك',w(Math.abs(e.remaining)),true)}
      <h3>أثر اليوم على الوزن</h3>${line('حرق الجسم والشغل',w(e.base))}${line('+ حرق الحركة',w(e.exercise))}${line('− ما أكلته',w(e.eaten))}
      ${line(e.net<=0?'= وفّرت':'= زيادة',w(Math.abs(e.net)),true)}${line('على الميزان',SavingsView.effect(-e.net/Body.kcalPerKg))}
      ${e.travel?html`<small>حرق الحركة يشمل تقدير السفر ${w(e.travel)}، والمشي المسجل لا يُحسب فوقه.</small>`:''}
      <small>الحرق تقدير لنهاية اليوم. هدف الأكل أقل من الحرق ليتحقق النزول الذي اخترته.</small>
      <h3>ترتيب التسجيل</h3>${events.length?events.map(v=>html`<div class="item"><small>${v.at?v.at.slice(11,16):'—'}</small><span class="grow">${v.label}</span><b dir="ltr">${v.kind==='food'?'+':'−'}${w(v.cal)}</b></div>`):Ui.empty('لا يوجد تسجيل بعد.')}`);
  }
  function food(k){
    const day=dayOf(k),total=Journal.eaten(day),any=day.meals.some(m=>m.items.length);
    return html`<div class="between titleRow"><h1>الوجبات</h1><div class="row"><span class="totals"><b>${Numbers.whole(total.calories)} سعرة</b><small>${Numbers.whole(total.protein)} جم بروتين</small></span>
        ${Ui.menu([['إضافة وجبة','newMeal'],any&&['حذف كل الأكل','clearFood',[],true]],'إجراءات الوجبات')}</div></div>
      ${day.meals.map((m,j)=>{
        const t=Journal.mealTotals(m);
        return html`<section class="card meal"><button type="button" class="plain grow" ${m.items.length?Actions.tap('open','meal:'+j):Actions.tap('addFood',j)}>
          <span class="between"><b>${m.name}</b>${m.items.length?html`<span><small class="inline">${Numbers.whole(t.protein)} جم بروتين ·</small> <b>${Numbers.whole(t.calories)}</b></span>`:''}</span>
          <small class="clip">${m.items.length?m.items.map(i=>i.snapshot?.name).join('، '):'لم تسجل بعد'}</small></button>
          ${Ui.iconButton('plus','إضافة إلى '+m.name,Actions.tap('addFood',j),'soft')}</section>`})}
      ${k===Dates.today()?Basket.plans():''}`;
  }
  function meal(k,j){
    const m=dayOf(k).meals[j];if(!m)return food(k);
    const t=Journal.mealTotals(m),scope='meal:'+k+':'+j;
    const body=i=>html`<span class="grow"><b>${i.snapshot?.name}</b><small>${i.portion?Numbers.quantity(i.portion.quantity)+' '+i.portion.label+' · ':''}${Numbers.quantity(i.g)} جم · ${Numbers.decimal(i.g*i.snapshot.p/100)} جم بروتين</small></span><b>${Numbers.whole(i.g*i.snapshot.cal/100)}</b>`;
    return html`${backTitle(m.name,Ui.menu([m.items.length&&['احفظها في وجباتي','keepMeal',[j]],m.items.length>1&&['تحديد أكثر من صنف','select',[scope]],['تغيير الاسم','renameMeal',[j]],['حذف الوجبة','deleteMeal',[j],true]]))}
      <p class="muted">${Numbers.whole(t.calories)} سعرة · ${Numbers.whole(t.protein)} جم بروتين</p>
      <section class="card list">${m.items.length?m.items.map((i,x)=>Selection.on(scope)?Selection.row(scope,x,body(i)):html`<div class="item"><button type="button" class="plain grow row nowrap" ${Actions.tap('editItem',j,x)}>${body(i)}</button>${Ui.remove('حذف '+i.snapshot?.name,Actions.tap('removeItem',j,x))}</div>`):Ui.empty('لا يوجد أكل في هذه الوجبة.')}</section>
      ${Selection.on(scope)?Selection.bar(scope,m.items.map((_,x)=>x),Actions.tap('removeSelected',j)):Ui.button('+ إضافة أكل',Actions.tap('addFood',j),'wide')}`;
  }
  const backTitle=(title,extra='')=>html`<div class="between titleRow"><div class="row">${Ui.iconButton('back','رجوع',Actions.tap('back'),'quiet')}<h1>${title}</h1></div>${extra}</div>`;
  function move(k){
    const day=dayOf(k),e=Journal.energy(state(),k),weight=Journal.weightAt(state(),k);
    return html`<div class="between titleRow"><h1>الحركة</h1>${day.activities.length>1?Ui.button('حذف الكل',Actions.tap('clearMoves'),'small quiet'):''}</div>
      <section class="card"><div class="stats three">${Ui.stat('دقيقة',Numbers.whole(e.minutes))}${Ui.stat('كم',Numbers.decimal(e.distance))}${Ui.stat('سعرة حرق',Numbers.whole(e.exercise))}</div>
        <h3>مشيت كم دقيقة؟</h3><div class="quickRow">${[5,10,15,30].map(m=>html`<button type="button" class="soft" ${Actions.tap('quickWalk',m)}><b>${m}</b>
          <small dir="ltr">−${Numbers.whole(Movement.measure({type:'walk',pace:'normal',amount:m},weight).burn)}</small></button>`)}</div>
        ${Ui.button('مسافة أو نشاط آخر',Actions.tap('openMove'),'quiet wide')}</section>
      <section class="card list">${day.activities.length?day.activities.map((a,i)=>{const v=Movement.measure(a,weight);return html`<div class="item"><button type="button" class="plain grow" ${Actions.tap('openMove',i)}>
        <b>${Movement.label(a.type)}</b><small>${Numbers.whole(v.minutes)} دقيقة${v.distance?' · '+Numbers.decimal(v.distance)+' كم':''}</small></button><b>${Numbers.whole(v.burn)}</b>
        ${Ui.remove('حذف '+Movement.label(a.type),Actions.tap('removeMove',i))}</div>`}):Ui.empty('لم تسجل حركة في هذا اليوم.')}</section>`;
  }
  function health(k){
    const day=dayOf(k),goal=Goals.isActive(state(),'water',k)?Goals.waterLitres:0,water=Numbers.parse(day.water),sleep=Numbers.parse(day.sleep);
    return html`<h1>الصحة</h1><section class="card"><div class="between"><b class="row">${icon('water')} الماء</b><button type="button" class="plain" ${Actions.tap('openWater')}><b>${Numbers.quantity(water)}</b>${goal?' من '+goal:''} لتر</button></div>
        ${goal?Ui.bar(water/goal,'blue'):''}<div class="row end"><button type="button" class="soft small" ${new Markup(water?'':'disabled')} ${Actions.tap('addWater',-0.25)}>− كوب</button>${Ui.button('+ كوب',Actions.tap('addWater',0.25),'small')}</div></section>
      <section class="card"><div class="between"><b class="row">${icon('sleep')} النوم</b><b>${sleep?Numbers.quantity(sleep)+(sleep>=3&&sleep<=10?' ساعات':' ساعة'):'—'}</b></div>
        <div class="quickRow">${[6,7,8,9].map(h=>html`<button type="button" class="${sleep===h?'':'soft'}" ${Actions.tap('setSleep',h)}>${h}</button>`)}<button type="button" class="soft" ${Actions.tap('openSleep')}>…</button></div></section>
      ${measure(k,'weight','الوزن','وزن','كجم','weight')}${measure(k,'waist','الخصر','الخصر','سم','health')}`;
  }
  /** The last value for information, and a button to record a new one: recording is a daily act, not a correction. */
  function measure(k,field,label,noun,unit,name){
    const now=Numbers.parse(dayOf(k)[field]),last=Journal.readings(state(),field).filter(r=>r.date<=k).at(-1);
    const value=now||last?.weight||Numbers.parse(state().settings[field]),ago=last?Dates.between(last.date,k):0;
    const when=now?'مسجل '+Dates.label(k):last?'آخر مرة '+(ago===1?'قبل يوم':'قبل '+StreakView.daysOf(ago)):value?'قيمة البداية':'لم تسجله بعد';
    const day=k===Dates.today()?'اليوم':'هذا اليوم';
    return html`<section class="card measure">${icon(name)}<div class="grow"><b>${label}${value?html` · ${Numbers.decimal(value)} ${unit}`:''}</b><small>${when}</small></div>
      ${Ui.button(now?'تعديل':'سجّل '+noun+' '+day,Actions.tap('openMeasure',field),'small '+(now?'soft':''))}</section>`;
  }
  const views={summary,food,move,health};
  function page(view){
    const k=view.date;
    return html`${dateRow(k)}${view.detail?.startsWith('meal:')?meal(k,Number(view.detail.slice(5))):views[view.section](k)}`;
  }
  function turn(step){
    const next=Dates.shift(Router.view.date,step);
    if(next>Dates.today())return false;
    Swipe.turn(document.querySelector('#view'),step,()=>{if(Router.view.detail)Router.leave();Router.setDate(next)});return true;
  }
  Router.register('day',{live:view=>view.section==='summary'&&view.date===Dates.today(),sections:[['summary','الملخص','summary'],['food','الأكل','food'],['move','الحركة','move'],['health','الصحة','health']],render:page,swipe:turn});
  Actions.register({turnDay:turn,energyDetails,
    setTravel:level=>Changes.day(Router.view.date,d=>{d.travel=level},'تم تحديث حركة السفر')});
  return {backTitle};
})();
