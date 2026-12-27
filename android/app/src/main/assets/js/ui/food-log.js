// Logging food: choose a meal, find a food, set the portion.
const FoodLog=(()=>{
  const state=()=>Session.state,date=()=>Router.view.date;
  let target={meal:0,index:-1},many=false,section='';

  function mealForNow(meals){
    const hour=new Date().getHours(),name=hour<4?'العشاء':hour<12?'الفطار':hour<18?'الغداء':'العشاء';
    const i=meals.findIndex(m=>m.name===name);return i<0?0:i;
  }
  /** Foods used most in the last 30 days, favouring the same meal. */
  function usual(mealName){
    const score=new Map(),since=Dates.shift(date(),-30);
    for(const [k,d] of Object.entries(state().days))if(k>=since&&k<=date())
      for(const m of d.meals)for(const i of m.items)score.set(i.id,(score.get(i.id)||0)+(m.name===mealName?3:1));
    return [...score].sort((a,b)=>b[1]-a[1]).map(([id])=>state().foods.find(f=>f.id===id)).filter(Boolean).slice(0,8);
  }
  function previousMeal(name){
    for(const k of Object.keys(state().days).filter(k=>k<date()).sort().reverse()){
      const m=state().days[k].meals.find(m=>m.name===name&&m.items.length);if(m)return m;
    }
    return null;
  }
  const star=f=>html`<button type="button" class="round quiet star ${f.favourite?'on':''}" aria-label="المفضلة" aria-pressed="${!!f.favourite}" ${Actions.tap('toggleFavourite',f.id)}>${f.favourite?'★':'☆'}</button>`;
  const row=f=>{const picked=many&&Basket.has(f.id);return html`<button type="button" class="plain item ${picked?'picked':''}" ${new Markup(many?'aria-pressed="'+picked+'"':'')} ${Actions.tap('pickFood',f.id)}>${many?html`<span class="tick">${picked?icon('check'):''}</span>`:''}
    <span class="grow"><b>${f.favourite?'★ ':''}${f.name}</b><small>${Numbers.quantity(f.p)} جم بروتين</small></span><small>${Numbers.whole(f.cal)} / 100 جم</small></button>`};
  const byName=(a,b)=>!!b.favourite-!!a.favourite||a.name.localeCompare(b.name,'ar');
  /** Sections offered while adding: the user's own shortcuts first, then the library's. */
  function sections(){
    const foods=state().foods,own=[['favourites','★ المفضلة',foods.filter(f=>f.favourite)],['kept','وجباتي',state().savedMeals]].filter(([,,list])=>list.length);
    return [...own,...state().categories.map(c=>[c.id,c.name,foods.filter(f=>f.category===c.id).sort(byName)]),[Migrations.uncategorized,'بدون قسم',foods.filter(f=>f.category===Migrations.uncategorized)]].filter(([,,list])=>list.length);
  }
  function results(query){
    if(query.trim()){
      const found=FoodLibrary.search(state().foods,query);
      return found.length?found.slice(0,40).map(row):html`${Ui.empty('لا يوجد صنف بهذا الاسم.')}${Ui.button('+ أضف «'+query.trim()+'» وسجّله',Actions.tap('addMissingFood',query.trim()),'soft wide')}`;
    }
    const all=sections(),open=all.find(([id])=>id===section);
    if(open)return html`<div class="between sectionTitle"><h3>${open[1]}</h3>${Ui.button('كل الأقسام',Actions.tap('pickSection',''),'quiet small')}</div>${section==='kept'?Basket.keptRows():open[2].map(row)}`;
    const list=usual(mealName()),shown=list.length?list:['e0','f12','f13','e24','f8','f15','f23','f27'].map(id=>state().foods.find(f=>f.id===id)).filter(Boolean);
    return html`<h3>${list.length?'المعتاد':'اختيارات شائعة'}</h3>${shown.slice(0,6).map(row)}<h3>الأقسام</h3><div class="tiles pick">${all.map(([id,name,items])=>html`<button type="button" class="soft" ${Actions.tap('pickSection',id)}><b>${name}</b><small>${items.length}</small></button>`)}</div>`;
  }
  const basketBar=()=>many&&Basket.count()?html`<button type="button" class="wide between" ${Actions.tap('openBasket')}><span>راجع الوجبة · ${Basket.count()} ${Basket.count()>2&&Basket.count()<11?'أصناف':'صنف'}</span><b>${Numbers.whole(Basket.totals().calories)} سعرة</b></button>`:'';
  function refresh(){document.querySelector('#results').innerHTML=render(results(document.querySelector('.search').value));document.querySelector('#basketBar').innerHTML=render(basketBar())}
  const meals=()=>Session.state.days[date()]?.meals.length?Session.state.days[date()].meals:Migrations.blankDay().meals;
  const mealName=()=>meals()[target.meal]?.name||'';
  function open(meal,index=-1){
    const list=meals();target={meal:meal??mealForNow(list),index};section='';if(index>=0)many=false;
    const last=index<0&&!list[target.meal]?.items.length&&previousMeal(mealName());
    Overlay.sheet(index<0?'إضافة أكل':'تغيير الصنف',html`<div class="chips" role="group" aria-label="الوجبة">${list.map((m,i)=>html`<button type="button" class="${i===target.meal?'active':''}" ${Actions.tap('pickMeal',i)}>${m.name}</button>`)}</div>
      ${index<0?html`<div class="segmented" role="group" aria-label="طريقة الإضافة">${[[false,'صنف واحد'],[true,'أكثر من صنف']].map(([v,label])=>html`<button type="button" class="${v===many?'active':''}" ${Actions.tap('pickMode',v)}>${label}</button>`)}</div>`:''}
      ${last&&!many?html`<button type="button" class="soft wide repeat" ${Actions.tap('repeatMeal')}><b>تكرار آخر ${mealName()}</b><small class="clip">${last.items.map(i=>i.snapshot?.name).join('، ')}</small></button>`:''}
      <input class="search" type="text" aria-label="بحث عن أكل" placeholder="ابحث عن أكل…" autocomplete="off" ${Actions.input('searchFood')}><div id="results">${results('')}</div><div id="basketBar">${basketBar()}</div>`);
  }
  /** Straight to choosing several foods, for a meal given by name. */
  function openMany(name){many=true;const i=name?meals().findIndex(m=>m.name===name):-1;open(i<0?undefined:i)}
  /** One tap opens a food's portion, or adds it to the meal being put together. */
  function pick(id){
    if(!many){portion(id);return}
    const food=state().foods.find(f=>f.id===id);if(!food)return;
    Basket.toggle(food);refresh();
  }
  function stored(){return target.index>=0?Session.state.days[date()]?.meals[target.meal]?.items[target.index]:null}
  function portion(id){
    const food=state().foods.find(f=>f.id===id),old=stored(),same=old?.id===id;if(!food)return;
    const units=Portions.unitsFor(food),unit=units.find(u=>u.id===(same?old.portion?.unit||'grams':food.lastUnit))||units[0];
    const quantity=same?Number((old.g/unit.grams).toFixed(2)):Portions.startQuantity(unit);
    const source=Catalogue.provenance(food);
    Overlay.sheet(food.name,html`<form id="portion" ${Actions.submit('saveFood',id)} ${Actions.input('previewPortion',id)}>
      <div class="chips" role="radiogroup" aria-label="طريقة القياس">${units.map(u=>html`<label class="chip"><input type="radio" name="unit" value="${u.id}" ${new Markup(u===unit?'checked':'')} ${Actions.change('changeUnit',id)}><span>${u.label}</span></label>`)}</div>
      <div class="stepper">${Ui.iconButton('plus','زيادة',Actions.tap('stepPortion',id,1),'soft')}${Fields.number('quantity','الكمية',quantity,{min:0.01,max:5000,step:'any',required:true})}
        <button type="button" class="round soft" aria-label="نقصان" ${Actions.tap('stepPortion',id,-1)}>−</button></div>
      <div class="preview" id="preview" role="status"></div><div class="between"><small class="source ${source.level}">${source.label}</small>${star(food)}</div>
      ${old?html`<button name="again" value="">حفظ التعديل</button>${Ui.button('تغيير الصنف',Actions.tap('swapFood'),'quiet wide')}`:
        html`<button name="again" value="">إضافة</button><button name="again" value="1" class="soft">إضافة وصنف آخر</button>`}</form>`);
    preview(id);
  }
  function reading(food){
    const form=document.querySelector('#portion'),unit=Portions.unitsFor(food).find(u=>u.id===form.elements.unit.value);
    return {form,unit,grams:Portions.weigh(unit,Numbers.parse(form.elements.quantity.value))};
  }
  function preview(id){
    const food=state().foods.find(f=>f.id===id),{grams}=reading(food),old=stored();
    const replaced=old?Impact.total([{food:old.snapshot,grams:Numbers.parse(old.g)}]):undefined;
    document.querySelector('#preview').innerHTML=render(html`<b>${Numbers.whole(grams*food.cal/100)} سعرة</b> · ${Numbers.decimal(grams*food.p/100)} جم بروتين · ${Numbers.quantity(grams)} جم${ImpactView.strip(Impact.of(state(),date(),Impact.total([{food,grams}]),replaced))}`);
  }
  const editable=d=>{if(!d.meals.length)d.meals=Migrations.blankDay().meals;return d.meals};
  function save(id,data,form,submitter){
    const food=state().foods.find(f=>f.id===id),{unit,grams}=reading(food),old=stored(),{meal,index}=target,again=submitter?.value==='1';
    if(!(grams>=1&&grams<=5000)){Overlay.notice('الكمية يجب أن تكون بين 1 و5000 جم');return}
    const item=Portions.item(food,unit,Numbers.parse(data.quantity),date(),old);
    food.lastUnit=unit.id;
    const ok=Changes.day(date(),d=>{const items=editable(d)[meal].items;if(index>=0)items[index]=item;else items.push(item)},'تم تسجيل '+food.name,{close:!again});
    if(ok&&again)open(meal);
  }
  function confirmDelete(title,name){Overlay.confirm('تأكيد الحذف',title,'حذف',Actions.tap(name))}
  const mealForm=(title,name,action,...args)=>Overlay.sheet(title,html`<form ${Actions.submit(action,...args)}>${Fields.text('name','اسم الوجبة',name,40)}<button>حفظ</button></form>`);
  Actions.register({
    addFood(meal){many=false;open(typeof meal==='number'?meal:undefined)},addMany:()=>openMany(),pickMeal:i=>open(i,target.index),pickMode(v){many=v;open(target.meal)},pickSection(id){section=id;refresh();document.querySelector('#sheet').scrollTop=0},
    logFood(id){many=false;target={meal:mealForNow(meals()),index:-1};portion(id)},
    toggleFavourite(id,el){const f=state().foods.find(f=>f.id===id);if(f.favourite)delete f.favourite;else f.favourite=true;Overlay.notice(Session.commit().ok?f.favourite?'أضيف إلى المفضلة':'أزيل من المفضلة':'تعذر الحفظ');el.outerHTML=render(star(f))},swapFood:()=>open(target.meal,target.index),
    searchFood:()=>refresh(),
    pickFood:pick,previewPortion:id=>preview(id),saveFood:save,
    changeUnit(id){const {form,unit}=reading(state().foods.find(f=>f.id===id));form.elements.quantity.value=Portions.startQuantity(unit);preview(id)},
    stepPortion(id,direction){const {form,unit}=reading(state().foods.find(f=>f.id===id)),input=form.elements.quantity;
      input.value=Math.max(unit.step,Math.round((Numbers.parse(input.value)+direction*unit.step)*100)/100);preview(id)},
    editItem(j,x){target={meal:j,index:x};const item=Session.state.days[date()].meals[j].items[x];
      if(state().foods.some(f=>f.id===item.id))portion(item.id);
      else Overlay.sheet(item.snapshot.name,html`<form ${Actions.submit('saveGrams',j,x)}>${Fields.number('g','الكمية بالجرام',item.g,{min:1,max:5000,step:'any',required:true})}<button>حفظ التعديل</button></form>`)},
    saveGrams:(j,x,data)=>Changes.day(date(),d=>{const i=d.meals[j].items[x];i.g=Numbers.parse(data.g);delete i.portion},'تم تحديث الكمية'),
    removeItem:(j,x)=>Changes.day(date(),d=>{d.meals[j].items.splice(x,1)},'تم الحذف'),
    repeatMeal(){const name=mealName(),source=previousMeal(name),{meal}=target;if(!source)return;
      Changes.day(date(),d=>{editable(d)[meal].items=source.items.map(i=>({...structuredClone(i),at:Portions.stamp(date())}))},'تم تكرار '+name)},
    newMeal:()=>mealForm('وجبة جديدة','','saveMeal',-1),renameMeal:j=>mealForm('اسم الوجبة',Session.state.days[date()].meals[j].name,'saveMeal',j),
    saveMeal:(j,data)=>Changes.day(date(),d=>{if(j<0)editable(d).push({name:data.name.trim(),items:[]});else d.meals[j].name=data.name.trim()},'تم الحفظ'),
    deleteMeal(j){Router.leave();Changes.day(date(),d=>{d.meals.splice(j,1)},'تم حذف الوجبة')},
    clearFood:()=>confirmDelete('حذف كل أكل هذا اليوم؟ يمكنك التراجع مباشرة بعدها.','clearFoodNow'),
    clearFoodNow:()=>Changes.day(date(),d=>{for(const m of d.meals)m.items=[]},'تم حذف الأكل')
  });
  return {open,openMany,mealName,editable,star,choosingMany:()=>many};
})();
