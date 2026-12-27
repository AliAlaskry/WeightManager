// Logged food: correcting an item, its replacement, and the meals of a day. New food is added on the add page.
const FoodLog=(()=>{
  const state=()=>Session.state,date=()=>Router.view.date;
  let target=null;

  const star=f=>html`<button type="button" class="round quiet star ${f.favourite?'on':''}" aria-label="المفضلة" aria-pressed="${!!f.favourite}" ${Actions.tap('toggleFavourite',f.id)}>${f.favourite?'★':'☆'}</button>`;
  const editable=d=>{if(!d.meals.length)d.meals=Migrations.blankDay().meals;return d.meals};
  const stored=()=>state().days[date()].meals[target.meal].items[target.index];
  /** Correct an item, or put another food in its place. */
  function edit(j,x,food){
    target={meal:j,index:x};const old=stored();food=food||state().foods.find(f=>f.id===old.id);
    if(!food){Overlay.sheet(old.snapshot.name,html`<form ${Actions.submit('saveGrams',j,x)}>${Fields.number('g','الكمية بالجرام',old.g,{min:1,max:5000,step:'any',required:true})}<button>حفظ التعديل</button></form>`);return}
    const id=food.id,same=old.id===id,units=Portions.unitsFor(food),unit=units.find(u=>u.id===(same?old.portion?.unit||'grams':food.lastUnit))||units[0];
    const quantity=same?Number((old.g/unit.grams).toFixed(2)):Portions.startQuantity(unit),source=Catalogue.provenance(food);
    Overlay.sheet(food.name,html`<form id="portion" ${Actions.submit('saveFood',id)} ${Actions.input('previewPortion',id)}>
      <div class="chips" role="radiogroup" aria-label="طريقة القياس">${units.map(u=>html`<label class="chip"><input type="radio" name="unit" value="${u.id}" ${new Markup(u===unit?'checked':'')} ${Actions.change('changeUnit',id)}><span>${u.label}</span></label>`)}</div>
      <div class="stepper">${Ui.iconButton('plus','زيادة',Actions.tap('stepPortion',id,1),'soft')}${Fields.number('quantity','الكمية',quantity,{min:0.01,max:5000,step:'any',required:true})}
        <button type="button" class="round soft" aria-label="نقصان" ${Actions.tap('stepPortion',id,-1)}>−</button></div>
      <div class="preview" id="preview" role="status"></div><div class="between"><small class="source ${source.level}">${source.label}</small>${star(food)}</div>
      <button>حفظ التعديل</button>${Ui.button('تغيير الصنف',Actions.tap('swapFood',j,x),'quiet wide')}</form>`);
    preview(id);
  }
  function reading(food){
    const form=document.querySelector('#portion'),unit=Portions.unitsFor(food).find(u=>u.id===form.elements.unit.value);
    return {form,unit,grams:Portions.weigh(unit,Numbers.parse(form.elements.quantity.value))};
  }
  function preview(id){
    const food=state().foods.find(f=>f.id===id),{grams}=reading(food),old=stored(),replaced=Impact.total([{food:old.snapshot,grams:Numbers.parse(old.g)}]);
    document.querySelector('#preview').innerHTML=render(html`<b>${Numbers.whole(grams*food.cal/100)} سعرة</b> · ${Numbers.decimal(grams*food.p/100)} جم بروتين · ${Numbers.quantity(grams)} جم${ImpactView.strip(Impact.of(state(),date(),Impact.total([{food,grams}]),replaced))}`);
  }
  function save(id,data){
    const food=state().foods.find(f=>f.id===id),{unit,grams}=reading(food),{meal,index}=target;
    if(!(grams>=1&&grams<=5000)){Overlay.notice('الكمية يجب أن تكون بين 1 و5000 جم');return}
    const item=Portions.item(food,unit,Numbers.parse(data.quantity),date(),stored());food.lastUnit=unit.id;
    Changes.day(date(),d=>{d.meals[meal].items[index]=item},'تم تعديل '+food.name);
  }
  const selected=j=>Selection.ids('meal:'+date()+':'+j).map(Number);
  function removeSelected(j){
    const gone=new Set(selected(j)),count=gone.size;Selection.cancel();
    Changes.day(date(),d=>{d.meals[j].items=d.meals[j].items.filter((_,x)=>!gone.has(x))},'تم حذف '+(count===1?'صنف واحد':count+' أصناف'));
  }
  function confirmDelete(title,name){Overlay.confirm('تأكيد الحذف',title,'حذف',Actions.tap(name))}
  const mealForm=(title,name,action,...args)=>Overlay.sheet(title,html`<form ${Actions.submit(action,...args)}>${Fields.text('name','اسم الوجبة',name,40)}<button>حفظ</button></form>`);
  Actions.register({editItem:(j,x)=>edit(j,x),swapFood:(j,x)=>AddPage.replace(j,x),previewPortion:id=>preview(id),saveFood:save,removeSelected,
    toggleFavourite(id,el){const f=state().foods.find(f=>f.id===id);if(f.favourite)delete f.favourite;else f.favourite=true;Overlay.notice(Session.commit().ok?f.favourite?'أضيف إلى المفضلة':'أزيل من المفضلة':'تعذر الحفظ');el.outerHTML=render(star(f))},
    changeUnit(id){const {form,unit}=reading(state().foods.find(f=>f.id===id));form.elements.quantity.value=Portions.startQuantity(unit);preview(id)},
    stepPortion(id,direction){const {form,unit}=reading(state().foods.find(f=>f.id===id)),input=form.elements.quantity;
      input.value=Math.max(unit.step,Math.round((Numbers.parse(input.value)+direction*unit.step)*100)/100);preview(id)},
    saveGrams:(j,x,data)=>Changes.day(date(),d=>{const i=d.meals[j].items[x];i.g=Numbers.parse(data.g);delete i.portion},'تم تحديث الكمية'),
    removeItem:(j,x)=>Changes.day(date(),d=>{d.meals[j].items.splice(x,1)},'تم الحذف'),
    newMeal:()=>mealForm('وجبة جديدة','','saveMeal',-1),renameMeal:j=>mealForm('اسم الوجبة',Session.state.days[date()].meals[j].name,'saveMeal',j),
    saveMeal:(j,data)=>Changes.day(date(),d=>{if(j<0)editable(d).push({name:data.name.trim(),items:[]});else d.meals[j].name=data.name.trim()},'تم الحفظ'),
    deleteMeal(j){Router.leave();Changes.day(date(),d=>{d.meals.splice(j,1)},'تم حذف الوجبة')},
    clearFood:()=>confirmDelete('حذف كل أكل هذا اليوم؟ يمكنك التراجع مباشرة بعدها.','clearFoodNow'),
    clearFoodNow:()=>Changes.day(date(),d=>{for(const m of d.meals)m.items=[]},'تم حذف الأكل')
  });
  return {edit,editable,star};
})();
