// The basket: foods chosen for one meal, what they do to the day, and the ways to use them.
// Eaten foods go to the log. A plan waits until it is marked as eaten. A saved meal is kept for any other day.
const Basket=(()=>{
  const state=()=>Session.state,date=()=>Router.view.date,w=Numbers.whole,$=s=>document.querySelector(s);
  let lines=[],planId=null,meal='',opened=false;

  const gramsOf=l=>Portions.weigh(l.unit,l.quantity),parts=()=>lines.map(l=>({food:l.food,grams:gramsOf(l)}));
  const has=id=>lines.some(l=>l.food.id===id);
  function clear(){lines=[];planId=null;opened=false}
  /** Another tap on the same food adds one more portion. */
  function add(food){
    const own=lines.find(l=>l.food.id===food.id);
    if(own){own.quantity=Math.round((own.quantity+Portions.startQuantity(own.unit))*100)/100;return}
    const units=Portions.unitsFor(food),unit=units.find(u=>u.id===food.lastUnit)||units[0];
    lines.unshift({food,unit,quantity:Portions.startQuantity(unit)});
  }
  /** Stored items become lines again. A food deleted since then keeps the values it was stored with. */
  function load(items){
    for(const i of items){
      const food=state().foods.find(f=>f.id===i.id)||{id:i.id,...i.snapshot},units=Portions.unitsFor(food),unit=i.portion&&units.find(u=>u.id===i.portion.unit)||units.at(-1);
      if(!has(food.id))lines.push({food,unit,quantity:Number((i.g/unit.grams).toFixed(2))});
    }
  }
  const items=()=>lines.map(l=>Portions.item(l.food,l.unit,l.quantity,date()));

  const lineText=l=>w(gramsOf(l)*l.food.cal/100)+' سعرة · '+Numbers.decimal(gramsOf(l)*l.food.p/100)+' بروتين';
  function effect(){
    const list=parts(),impact=Impact.of(state(),date(),Impact.total(list));
    if(!opened)return html`<div class="impact line ${impact.level}"><b>${ImpactView.headline(impact)}</b></div>`;
    const idea=['slower','gain'].includes(impact.level)?Impact.lighter(list,impact.over,state().foods):null;
    return html`${ImpactView.strip(impact)}${idea?html`<div class="tip between"><span class="grow">${idea.kind==='swap'?lines[idea.index].food.name+' ← '+idea.food.name:'نصف كمية '+lines[idea.index].food.name} يوفر ${w(idea.saves)} سعرة</span>${Ui.button('طبّق',Actions.tap('applyLighter'),'small')}</div>`:''}`;
  }
  const totalText=()=>{const t=Impact.total(parts());return w(t.calories)+' سعرة · '+w(t.protein)+' جم بروتين'};
  const line=(l,i)=>html`<div class="basketLine"><div class="between"><b class="clip">${l.food.name}</b><small data-line="${i}">${lineText(l)}</small></div>
    <div class="controls">${Fields.select('u'+i,'',Portions.unitsFor(l.food).map(u=>[u.id,u.label]),l.unit.id,Actions.change('basketUnit',i))}${Ui.iconButton('plus','زيادة '+l.food.name,Actions.tap('basketStep',i,1),'soft')}${Fields.number('q'+i,'',l.quantity,{min:0.01,max:5000,step:'any',required:true})}
    <button type="button" class="round soft" aria-label="نقصان ${l.food.name}" ${Actions.tap('basketStep',i,-1)}>−</button>${Ui.remove('إزالة '+l.food.name,Actions.tap('basketRemove',i))}</div></div>`;
  function view(){
    if(!lines.length)return html`<p class="empty">السلة فارغة. اضغط على أي صنف ليدخلها.</p>`;
    const today=date()===Dates.today();
    return html`<form id="basket" ${Actions.submit('logBasket')} ${Actions.input('basketAmount')}><button type="button" class="plain wide between cartHead" aria-expanded="${opened}" ${Actions.tap('toggleBasket')}>
        <span><b>السلة · ${lines.length}</b><small data-total>${totalText()}</small></span><span class="more">${opened?'رجوع للأصناف':'التفاصيل'}</span></button>
      <div class="cartBody"><div class="cartScroll"><div class="cartLines">${lines.map(line)}</div><div id="basketEffect" role="status">${effect()}</div></div>
      <div class="row even">${html`<button>${today?'أكلتها':'سجّلها'}</button>`}${today?Ui.button('خطة لبعدين',Actions.tap('planBasket'),'soft'):''}</div>
      ${opened?html`<div class="row even">${Ui.button('احفظها في وجباتي',Actions.tap('keepBasket'),'quiet')}${Ui.button('تفريغ السلة',Actions.tap('clearBasket'),'quiet')}</div>`:''}</div></form>`;
  }
  function draw(){
    const cart=$('#cart');if(!cart)return;
    cart.innerHTML=render(view());cart.parentElement.classList.toggle('opened',opened);AddPage.mark();
    cart.querySelectorAll('input').forEach((el,i)=>el.setAttribute('aria-label','كمية '+lines[i].food.name));
    cart.querySelectorAll('select').forEach((el,i)=>el.setAttribute('aria-label','وحدة '+lines[i].food.name));
  }
  /** Figures follow typing without redrawing the field being typed in. */
  function amount(input){
    if(!/^q\d+$/.test(input.name))return;
    const i=Number(input.name.slice(1)),l=lines[i];l.quantity=Numbers.parse(input.value);
    $('[data-line="'+i+'"]').textContent=lineText(l);$('[data-total]').textContent=totalText();$('#basketEffect').innerHTML=render(effect());
  }
  function step(i,direction){
    const input=$('[name=q'+i+']'),{unit}=lines[i];
    input.value=Math.max(unit.step,Math.round((Numbers.parse(input.value)+direction*unit.step)*100)/100);amount(input);
  }
  /** Every line must weigh something sensible before the meal is used for anything. */
  function ready(){
    if(!Fields.check($('#basket')))return false;
    const bad=lines.find(l=>!(gramsOf(l)>=1&&gramsOf(l)<=5000));if(bad)Overlay.notice('راجع كمية '+bad.food.name);return !bad;
  }
  function leave(){clear();if(!Router.quick)Router.leave()}

  const mealOf=(d,name)=>{const meals=FoodLog.editable(d);let own=meals.find(m=>m.name===name);if(!own){own={name,items:[]};meals.push(own)}return own};
  function record(k,name,list,plan,message){
    let removed=null;
    return Changes.day(k,d=>{
      mealOf(d,name).items.push(...list);
      if(plan){removed=state().mealPlans.find(p=>p.id===plan);state().mealPlans=state().mealPlans.filter(p=>p.id!==plan)}
    },message,{onUndo:()=>{if(removed)state().mealPlans.push(removed)}});
  }
  function log(){
    if(!ready())return;
    for(const l of lines){const f=state().foods.find(f=>f.id===l.food.id);if(f)f.lastUnit=l.unit.id}
    if(record(date(),meal,items(),planId,'تم تسجيل '+meal))leave();
  }
  function plan(){
    if(!ready())return;
    const entry={id:planId||Portions.newId(),date:Dates.today(),meal,items:items()};
    if(Changes.document(s=>{const i=s.mealPlans.findIndex(p=>p.id===entry.id);if(i>=0)s.mealPlans[i]=entry;else s.mealPlans.push(entry)},'حُفظت الخطة. لن تُحسب حتى تضغط «أكلتها»')){leave();if(Router.quick)Quick.done('حُفظت الخطة')}
  }
  let keeping=[];
  function nameSheet(list,name){keeping=list;Overlay.sheet('احفظها في وجباتي',html`<form ${Actions.submit('saveKept')}>${Fields.text('name','اسم الوجبة',name,40)}<small>مثال: فطاري المعتاد. تجدها بعد ذلك في قسم «وجباتي» وقت الإضافة.</small><button>حفظ</button></form>`)}
  function saveKept(data){
    const name=data.name.trim(),wanted=FoodLibrary.simplify(name);
    if(state().savedMeals.some(m=>FoodLibrary.simplify(m.name)===wanted)){Overlay.notice('يوجد وجبة بنفس الاسم');return}
    Changes.document(s=>{s.savedMeals.push({id:Portions.newId(),name,items:structuredClone(keeping)})},'أضيفت «'+name+'» إلى وجباتي');
  }
  const totalsOf=list=>Journal.mealTotals({items:list}),names=list=>list.map(i=>i.snapshot.name).join('، ');
  const keptRows=()=>state().savedMeals.map(m=>{const t=totalsOf(m.items);return html`<div class="item"><button type="button" class="plain grow" ${Actions.tap('useKept',m.id)}><b>${m.name}</b><small class="clip">${w(t.calories)} سعرة · ${w(t.protein)} جم بروتين · ${names(m.items)}</small></button>${Ui.remove('حذف '+m.name,Actions.tap('deleteKept',m.id))}</div>`});
  /** Plans waiting to be eaten. One left from an earlier day asks what became of it. */
  function plans(){
    const today=Dates.today();
    return state().mealPlans.map(p=>{
      const t=totalsOf(p.items),late=p.date<today,when=late?Dates.label(p.date):'';
      return html`<section class="card plan"><div class="between"><button type="button" class="plain grow" ${Actions.tap('openPlan',p.id)}><b>خطة ${p.meal}${late?' · '+when:''}</b><small class="clip">${names(p.items)}</small>
        <small>${w(t.calories)} سعرة · ${late?'أكلتها ذلك اليوم؟':ImpactView.headline(Impact.of(state(),today,t))}</small></button>${Ui.remove('حذف الخطة',Actions.tap('deletePlan',p.id))}</div>
        <div class="row">${Ui.button(late?'نعم، أكلتها':'أكلتها',Actions.tap('eatPlan',p.id),'small')}${late?Ui.button('انقلها لليوم',Actions.tap('movePlan',p.id),'small soft'):''}${Ui.button('احفظها في وجباتي',Actions.tap('keepPlan',p.id),'small quiet')}</div></section>`});
  }
  const find=(list,id)=>state()[list].find(x=>x.id===id);
  /** Remove from a list of the document, with a way back. */
  function drop(list,id,message){const before=state()[list];Changes.document(s=>{s[list]=s[list].filter(x=>x.id!==id)},message,{undo:s=>{s[list]=before}})}
  Actions.register({basketAmount:amount,basketStep:step,logBasket:log,planBasket:plan,saveKept,
    toggleBasket(){opened=!opened;draw()},basketRemove(i){lines.splice(i,1);if(!lines.length)clear();draw()},clearBasket(){clear();draw()},
    basketUnit(i,select){const l=lines[i];l.unit=Portions.unitsFor(l.food).find(u=>u.id===select.value);l.quantity=Portions.startQuantity(l.unit);draw()},
    applyLighter(){const list=parts(),{over}=Impact.of(state(),date(),Impact.total(list)),idea=Impact.lighter(list,over,state().foods);if(!idea)return;
      const l=lines[idea.index];if(idea.kind==='half')l.quantity=Math.round(l.quantity*50)/100;
      else{const grams=gramsOf(l),units=Portions.unitsFor(idea.food),unit=units.find(u=>u.id===l.unit.id&&u.grams===l.unit.grams)||units.at(-1);lines[idea.index]={food:idea.food,unit,quantity:Math.round(grams/unit.grams*100)/100}}draw()},
    keepBasket(){if(ready())nameSheet(items(),'')},keepMeal(j){const m=state().days[date()].meals[j];nameSheet(m.items,m.name)},keepPlan(id){const p=find('mealPlans',id);nameSheet(p.items,p.meal)},
    useKept(id){load(find('savedMeals',id).items);draw()},deleteKept:id=>drop('savedMeals',id,'حُذفت من وجباتي، وسجلك كما هو'),
    eatPlan(id){const p=find('mealPlans',id),k=p.date<Dates.today()?p.date:Dates.today();record(k,p.meal,p.items.map(i=>({...structuredClone(i),at:Portions.stamp(k)})),id,'بالهنا. تم تسجيل '+p.meal+(k===Dates.today()?'':' في '+Dates.label(k)))},
    openPlan(id){const p=find('mealPlans',id);clear();planId=id;load(p.items);AddPage.open(p.meal)},
    movePlan:id=>Changes.document(s=>{s.mealPlans.find(p=>p.id===id).date=Dates.today()},'انتقلت الخطة لليوم'),
    deletePlan:id=>drop('mealPlans',id,'أُلغيت الخطة')});
  return {add,has,load,draw,view,keptRows,plans,quantity:id=>lines.find(l=>l.food.id===id)?.quantity||0,isEmpty:()=>!lines.length,isOpened:()=>opened,get meal(){return meal},set meal(name){meal=name}};
})();
