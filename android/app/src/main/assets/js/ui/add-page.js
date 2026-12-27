// Adding food works like a shop: foods on the shelf above, the basket below. Also used to pick a replacement for a logged item.
const AddPage=(()=>{
  const state=()=>Session.state,date=()=>Router.view.date,$=s=>document.querySelector(s);
  let section='',query='',replacing=null;

  const meals=()=>state().days[date()]?.meals.length?state().days[date()].meals:Migrations.blankDay().meals;
  function mealForNow(){
    const hour=new Date().getHours();return hour<4?'العشاء':hour<12?'الفطار':hour<18?'الغداء':'العشاء';
  }
  /** Foods used most in the last 30 days, favouring the same meal. */
  function usual(name){
    const score=new Map(),since=Dates.shift(date(),-30);
    for(const [k,d] of Object.entries(state().days))if(k>=since&&k<=date())
      for(const m of d.meals)for(const i of m.items)score.set(i.id,(score.get(i.id)||0)+(m.name===name?3:1));
    return [...score].sort((a,b)=>b[1]-a[1]).map(([id])=>state().foods.find(f=>f.id===id)).filter(Boolean).slice(0,6);
  }
  function previousMeal(name){
    for(const k of Object.keys(state().days).filter(k=>k<date()).sort().reverse()){
      const m=state().days[k].meals.find(m=>m.name===name&&m.items.length);if(m)return m;
    }
    return null;
  }
  const row=f=>html`<button type="button" class="plain item" data-food="${f.id}" ${Actions.tap('pickFood',f.id)}>
    <span class="grow"><b>${f.favourite?'★ ':''}${f.name}</b><small>${Numbers.quantity(f.p)} جم بروتين · ${Numbers.whole(f.cal)} سعرة / 100 جم</small></span><span class="put">${icon('plus')}</span></button>`;
  const byName=(a,b)=>!!b.favourite-!!a.favourite||a.name.localeCompare(b.name,'ar');
  /** Sections offered while adding: the user's own shortcuts first, then the library's. */
  function sections(){
    const foods=state().foods,own=[['favourites','★ المفضلة',foods.filter(f=>f.favourite)],['kept','وجباتي',replacing?[]:state().savedMeals]].filter(([,,list])=>list.length);
    return [...own,...state().categories.map(c=>[c.id,c.name,foods.filter(f=>f.category===c.id).sort(byName)]),[Migrations.uncategorized,'بدون قسم',foods.filter(f=>f.category===Migrations.uncategorized)]].filter(([,,list])=>list.length);
  }
  function results(){
    const text=query.trim();
    if(text){
      const found=FoodLibrary.search(state().foods,text);
      return found.length?found.slice(0,40).map(row):html`${Ui.empty('لا يوجد صنف بهذا الاسم.')}${Ui.button('+ أضف «'+text+'» للمكتبة',Actions.tap('addMissingFood',text),'soft wide')}`;
    }
    const all=sections(),open=all.find(([id])=>id===section);
    if(open)return html`<div class="between sectionTitle"><h3>${open[1]}</h3>${Ui.button('كل الأقسام',Actions.tap('pickSection',''),'quiet small')}</div>${section==='kept'?Basket.keptRows():open[2].map(row)}`;
    const list=usual(Basket.meal),shown=list.length?list:['e0','f12','f13','e24','f8','f15'].map(id=>state().foods.find(f=>f.id===id)).filter(Boolean);
    const last=!replacing&&!meals().find(m=>m.name===Basket.meal)?.items.length&&previousMeal(Basket.meal);
    return html`${last?html`<button type="button" class="soft wide repeat" ${Actions.tap('repeatMeal')}><b>تكرار آخر ${Basket.meal}</b><small class="clip">${last.items.map(i=>i.snapshot?.name).join('، ')}</small></button>`:''}
      <h3>${list.length?'المعتاد':'اختيارات شائعة'}</h3>${shown.map(row)}<h3>الأقسام</h3><div class="tiles pick">${all.map(([id,name,items])=>html`<button type="button" class="soft" ${Actions.tap('pickSection',id)}><b>${name}</b><small>${items.length}</small></button>`)}</div>`;
  }
  /** Shows on the shelf what is already in the basket. */
  function mark(){
    for(const el of document.querySelectorAll('#shelf [data-food]')){
      const inside=!replacing&&Basket.has(el.dataset.food);el.classList.toggle('picked',inside);el.querySelector('.put').innerHTML=render(icon(inside?'check':'plus'));
    }
  }
  function refresh(top=false){$('#shelf').innerHTML=render(results());if(top)$('#shelf').scrollTop=0;mark()}
  function page(){
    const list=meals().map(m=>m.name),names=list.includes(Basket.meal)?list:[...list,Basket.meal];
    // The basket marks the shelf once both are on the page.
    setTimeout(()=>{if($('#cart')&&!replacing)Basket.draw()},0);
    return html`<div class="shop noSwipe ${Basket.isOpened()&&!replacing?'opened':''}">${DayPage.backTitle(replacing?'تغيير الصنف':'إضافة أكل'+(date()===Dates.today()?'':' · '+Dates.label(date())))}
      ${replacing?'':html`<div class="chips" role="group" aria-label="الوجبة">${names.map(name=>html`<button type="button" class="${name===Basket.meal?'active':''}" ${Actions.tap('pickMeal',name)}>${name}</button>`)}</div>`}
      <input class="search" type="text" aria-label="بحث عن أكل" placeholder="ابحث في ${state().foods.length} صنف…" autocomplete="off" value="${query}" ${Actions.input('searchFood')}>
      <div id="shelf">${results()}</div>${replacing?'':html`<section id="cart" aria-label="السلة">${Basket.view()}</section>`}</div>`;
  }
  function show(){section='';query='';if(Router.view.page==='add')Router.draw();else Router.visit('add','')}
  /** name: a meal of the day; without it, the one that fits the hour. */
  function open(name){
    replacing=null;const list=meals().map(m=>m.name),now=mealForNow();
    Basket.meal=name||(Basket.isEmpty()||!Basket.meal?list.includes(now)?now:list[0]:Basket.meal);show();
  }
  function replace(j,x){replacing={meal:j,index:x};show()}
  function pick(id){
    const food=state().foods.find(f=>f.id===id);if(!food)return;
    if(replacing){const target=replacing;Router.leave();FoodLog.edit(target.meal,target.index,food);return}
    Basket.add(food);if($('#cart'))Basket.draw();
  }
  Router.register('add',{render:page,focused:true});
  Actions.register({addFood:j=>open(typeof j==='number'?meals()[j]?.name:undefined),pickMeal(name){Basket.meal=name;Router.draw()},pickSection(id){section=id;refresh(true)},
    searchFood(input){query=input.value;refresh(true)},pickFood:pick,logFood(id){open();pick(id)},repeatMeal(){Basket.load(previousMeal(Basket.meal).items);Basket.draw()}});
  return {open,replace,mark};
})();
