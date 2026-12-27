// Several foods handled together: seen as one meal first, then logged, kept as a plan, or saved for another day.
const Basket=(()=>{
  const state=()=>Session.state,date=()=>Router.view.date,w=Numbers.whole;
  let lines=[],planId=null,mealName='';

  const gramsOf=l=>Portions.weigh(l.unit,l.quantity),parts=()=>lines.map(l=>({food:l.food,grams:gramsOf(l)}));
  const has=id=>lines.some(l=>l.food.id===id),count=()=>lines.length,totals=()=>Impact.total(parts());
  function clear(){lines=[];planId=null}
  function newLine(food){
    const units=Portions.unitsFor(food),unit=units.find(u=>u.id===food.lastUnit)||units[0];return {food,unit,quantity:Portions.startQuantity(unit)};
  }
  function toggle(food){if(has(food.id))lines=lines.filter(l=>l.food.id!==food.id);else lines.push(newLine(food))}
  /** Stored items become lines again. A food deleted since then keeps the values it was stored with. */
  function load(items){
    return items.map(i=>{
      const food=state().foods.find(f=>f.id===i.id)||{id:i.id,...i.snapshot},units=Portions.unitsFor(food),unit=i.portion&&units.find(u=>u.id===i.portion.unit)||units.at(-1);
      return {food,unit,quantity:Number((i.g/unit.grams).toFixed(2))};
    });
  }
  const items=()=>lines.map(l=>Portions.item(l.food,l.unit,l.quantity,date()));

  const lineText=l=>w(gramsOf(l)*l.food.cal/100)+' سعرة · '+Numbers.decimal(gramsOf(l)*l.food.p/100)+' جم بروتين';
  function summary(){
    const list=parts(),impact=Impact.of(state(),date(),Impact.total(list)),idea=['slower','gain'].includes(impact.level)?Impact.lighter(list,impact.over,state().foods):null;
    return html`<p class="between strong"><span>الوجبة كلها</span><span>${w(impact.added.calories)} سعرة · ${w(impact.added.protein)} جم بروتين</span></p>${ImpactView.strip(impact)}
      ${idea?html`<div class="tip between"><span class="grow">${idea.kind==='swap'?lines[idea.index].food.name+' ← '+idea.food.name:'نصف كمية '+lines[idea.index].food.name} يوفر ${w(idea.saves)} سعرة</span>${Ui.button('طبّق',Actions.tap('applyLighter'),'small')}</div>`:''}`;
  }
  function sheet(name=mealName){
    mealName=name;
    if(!lines.length){FoodLog.openMany(name);return}
    Overlay.sheet('وجبة '+name,html`<form id="basket" ${Actions.submit('logBasket')} ${Actions.input('basketAmount')}><div id="basketSummary" role="status">${summary()}</div>
      ${lines.map((l,i)=>html`<div class="basketLine"><div class="between"><b class="grow clip">${l.food.name}</b><button type="button" class="round quiet" aria-label="إزالة ${l.food.name}" ${Actions.tap('basketRemove',i)}>×</button></div>
        <div class="row amount">${Ui.iconButton('plus','زيادة '+l.food.name,Actions.tap('basketStep',i,1),'soft')}${Fields.number('q'+i,'',l.quantity,{min:0.01,max:5000,step:'any',required:true})}<button type="button" class="round soft" aria-label="نقصان ${l.food.name}" ${Actions.tap('basketStep',i,-1)}>−</button>
        ${Fields.select('u'+i,'',Portions.unitsFor(l.food).map(u=>[u.id,u.label]),l.unit.id,Actions.change('basketUnit',i))}</div><small data-line="${i}">${lineText(l)}</small></div>`)}
      ${Ui.button('+ أصناف أخرى',Actions.tap('basketMore'),'quiet wide')}<button>سجّل الوجبة</button>
      <div class="row even">${Ui.button('احفظها كخطة',Actions.tap('planBasket'),'soft')}${Ui.button('أضفها إلى وجباتي',Actions.tap('keepBasket'),'soft')}</div>${Ui.button('تفريغ',Actions.tap('clearBasket'),'quiet wide')}</form>`);
    document.querySelectorAll('#basket input').forEach((el,i)=>el.setAttribute('aria-label','كمية '+lines[i].food.name));
    document.querySelectorAll('#basket select').forEach((el,i)=>el.setAttribute('aria-label','وحدة '+lines[i].food.name));
  }
  /** Figures follow typing without redrawing the field being typed in. */
  function amount(input){
    if(!/^q\d+$/.test(input.name))return;
    const i=Number(input.name.slice(1)),l=lines[i];l.quantity=Numbers.parse(input.value);
    document.querySelector('[data-line="'+i+'"]').textContent=lineText(l);document.querySelector('#basketSummary').innerHTML=render(summary());
  }
  function step(i,direction){
    const input=document.querySelector('[name=q'+i+']'),{unit}=lines[i];
    input.value=Math.max(unit.step,Math.round((Numbers.parse(input.value)+direction*unit.step)*100)/100);amount(input);
  }
  /** Every line must weigh something sensible before the meal is used for anything. */
  function ready(){
    if(!Fields.check(document.querySelector('#basket')))return false;
    const bad=lines.find(l=>!(gramsOf(l)>=1&&gramsOf(l)<=5000));if(bad)Overlay.notice('راجع كمية '+bad.food.name);return !bad;
  }
  const mealOf=(d,name)=>{const meals=FoodLog.editable(d);let meal=meals.find(m=>m.name===name);if(!meal){meal={name,items:[]};meals.push(meal)}return meal};
  function record(name,list,plan,message){
    let removed=null;
    return Changes.day(date(),d=>{
      mealOf(d,name).items.push(...list);
      if(plan){removed=state().mealPlans.find(p=>p.id===plan);state().mealPlans=state().mealPlans.filter(p=>p.id!==plan)}
    },message,{onUndo:()=>{if(removed)state().mealPlans.push(removed)}});
  }
  function log(){
    if(!ready())return;
    for(const l of lines)l.food.lastUnit=l.unit.id;
    if(record(mealName,items(),planId,'تم تسجيل '+mealName))clear();
  }
  function plan(){
    if(!ready())return;
    const entry={id:Portions.newId(),meal:mealName,items:items()},old=planId;
    if(Changes.document(s=>{const i=s.mealPlans.findIndex(p=>p.id===old);if(i>=0)s.mealPlans[i]={...entry,id:old};else s.mealPlans.push(entry)},'حُفظت الخطة. لن تُحسب حتى تضغط «أكلتها»'))clear();
  }
  let keeping=null;
  /** fromBasket: the basket opens again once the meal has its name. */
  function nameSheet(list,name,fromBasket){keeping={list,fromBasket};Overlay.sheet('أضفها إلى وجباتي',html`<form ${Actions.submit('saveKept')}>${Fields.text('name','اسم الوجبة',name,40)}<small>مثال: فطاري المعتاد</small><button>حفظ</button></form>`)}
  function saveKept(data){
    const name=data.name.trim(),wanted=FoodLibrary.simplify(name);
    if(state().savedMeals.some(m=>FoodLibrary.simplify(m.name)===wanted)){Overlay.notice('يوجد وجبة بنفس الاسم');return}
    const ok=Changes.document(s=>{s.savedMeals.push({id:Portions.newId(),name,items:structuredClone(keeping.list)})},'أضيفت «'+name+'» إلى وجباتي');
    if(ok&&keeping.fromBasket)sheet();
  }
  const fresh=list=>list.map(i=>({...structuredClone(i),at:Portions.stamp(date())})),caloriesOf=list=>Journal.mealTotals({items:list});
  const keptRows=()=>state().savedMeals.map(m=>{const t=caloriesOf(m.items);return html`<div class="item"><button type="button" class="plain grow" ${Actions.tap('openKept',m.id)}><b>${m.name}</b><small class="clip">${w(t.calories)} سعرة · ${w(t.protein)} جم بروتين · ${m.items.map(i=>i.snapshot.name).join('، ')}</small></button>
    ${Ui.button('سجّل',Actions.tap('logKept',m.id),'small')}${Ui.menu([['مراجعة قبل التسجيل','openKept',[m.id]],['حذف من وجباتي','deleteKept',[m.id],true]])}</div>`});
  /** Plans waiting to be eaten, with what each would do to today. */
  function plans(){
    return state().mealPlans.map(p=>{const t=caloriesOf(p.items);return html`<section class="card plan"><div class="between"><b>خطة ${p.meal}</b><b>${w(t.calories)} سعرة</b></div>
      <small class="clip">${p.items.map(i=>i.snapshot.name).join('، ')}</small><small>${ImpactView.headline(Impact.of(state(),Dates.today(),t))}</small>
      <div class="row">${Ui.button('أكلتها',Actions.tap('eatPlan',p.id),'small')}${Ui.button('راجع وعدّل',Actions.tap('openPlan',p.id),'small soft')}${Ui.button('إلغاء',Actions.tap('deletePlan',p.id),'small quiet')}</div></section>`});
  }
  const find=(list,id)=>state()[list].find(x=>x.id===id);
  Actions.register({basketAmount:amount,basketStep:step,logBasket:log,planBasket:plan,saveKept,openBasket:()=>sheet(FoodLog.mealName()),
    basketUnit(i,select){const l=lines[i];l.unit=Portions.unitsFor(l.food).find(u=>u.id===select.value);l.quantity=Portions.startQuantity(l.unit);sheet()},
    basketRemove(i){lines.splice(i,1);sheet()},basketMore:()=>FoodLog.openMany(mealName),clearBasket(){clear();Overlay.close()},
    applyLighter(){const list=parts(),{over}=Impact.of(state(),date(),Impact.total(list)),idea=Impact.lighter(list,over,state().foods);if(!idea)return;
      const l=lines[idea.index];if(idea.kind==='half')l.quantity=Math.round(l.quantity*50)/100;
      else{const grams=gramsOf(l),units=Portions.unitsFor(idea.food),unit=units.find(u=>u.id===l.unit.id&&u.grams===l.unit.grams)||units.at(-1);lines[idea.index]={food:idea.food,unit,quantity:Math.round(grams/unit.grams*100)/100}}sheet()},
    keepBasket(){if(ready())nameSheet(items(),'',true)},keepMeal:j=>{const m=state().days[date()].meals[j];nameSheet(m.items,m.name,false)},
    openKept(id){const m=find('savedMeals',id),name=FoodLog.mealName();if(!FoodLog.choosingMany())clear();lines.push(...load(m.items).filter(l=>!has(l.food.id)));sheet(name)},
    logKept(id){const m=find('savedMeals',id);record(FoodLog.mealName(),fresh(m.items),null,'تم تسجيل '+m.name)},
    deleteKept:id=>Changes.document(s=>{s.savedMeals=s.savedMeals.filter(m=>m.id!==id)},'حُذفت من وجباتي، وسجلك كما هو'),
    eatPlan(id){const p=find('mealPlans',id);record(p.meal,fresh(p.items),id,'بالهنا. تم تسجيل '+p.meal)},
    openPlan(id){const p=find('mealPlans',id);lines=load(p.items);planId=id;sheet(p.meal)},
    deletePlan:id=>Changes.document(s=>{s.mealPlans=s.mealPlans.filter(p=>p.id!==id)},'أُلغيت الخطة')});
  return {has,count,totals,toggle,keptRows,plans};
})();
