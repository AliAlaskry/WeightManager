// Food library: sections, search, editing, and dishes calculated from weighed ingredients.
const LibraryPage=(()=>{
  const state=()=>Session.state,none=Migrations.uncategorized,find=id=>state().foods.find(f=>f.id===id);
  const sections=()=>[...state().categories,{id:none,name:'بدون قسم'}];
  const badge={reference:'مرجع',calculated:'محسوب',estimate:'تقديري',custom:'قيمك'};
  const newId=()=>'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  let recipe=[];

  function row(f){
    const source=Catalogue.provenance(f);
    return html`<div class="item"><button type="button" class="plain grow" ${Actions.tap('foodInfo',f.id)}><b>${f.name}</b><small>${Numbers.whole(f.cal)} سعرة · ${Numbers.quantity(f.p)} جم بروتين</small></button>
      <span class="badge ${source.level}">${badge[source.level]}</span>${Ui.menu([['تعديل','editFood',[f.id]],['الوحدات','editUnits',[f.id]],['حذف','deleteFood',[f.id],true]])}</div>`;
  }
  const byName=(a,b)=>a.name.localeCompare(b.name,'ar');
  function tiles(){
    const count=id=>state().foods.filter(f=>f.category===id).length;
    return html`<div class="tiles sections">${sections().filter(c=>c.id!==none||count(none)).map(c=>html`<button type="button" class="card tile" ${Actions.tap('open','category:'+c.id)}><b>${c.name}</b><small>${count(c.id)} صنف</small></button>`)}</div>`;
  }
  function results(query){
    if(!query.trim())return tiles();
    const found=FoodLog.search(query);return html`<section class="card list">${found.length?found.slice(0,60).map(row):Ui.empty('لا توجد نتائج.')}</section>`;
  }
  function page(view){
    if(view.detail?.startsWith('category:')){
      const id=view.detail.slice(9),c=sections().find(c=>c.id===id);
      if(c)return html`${DayPage.backTitle(c.name,id===none?'':Ui.menu([['تغيير الاسم','editCategory',[id]],['حذف القسم','deleteCategory',[id],true]]))}
        <p class="muted">القيم لكل 100 جم من الجزء المأكول.</p><section class="card list">${state().foods.filter(f=>f.category===id).sort(byName).map(row)}</section>${Ui.button('+ صنف في هذا القسم',Actions.tap('editFood','',id),'wide')}`;
    }
    return html`<div class="between titleRow"><h1>الأطعمة</h1>${Ui.menu([['صنف جديد','editFood',['']],['وصفة من مكونات','newRecipe'],['قسم جديد','editCategory',['']]],'إضافة')}</div>
      <input class="search" type="text" aria-label="بحث في الأطعمة" placeholder="ابحث في ${state().foods.length} صنف…" autocomplete="off" ${Actions.input('searchLibrary')}><div id="library">${tiles()}</div>`;
  }
  function info(id){
    const f=find(id),source=Catalogue.provenance(f);
    Overlay.sheet(f.name,html`<div class="stats">${Ui.stat('سعرة / 100 جم',Numbers.whole(f.cal))}${Ui.stat('بروتين / 100 جم',Numbers.quantity(f.p)+' جم')}</div>
      <p><span class="badge ${source.level}">${badge[source.level]}</span> ${source.label}</p><h3>الوحدات التقريبية</h3>
      ${Portions.unitsFor(f).slice(0,-1).map(u=>html`<p class="between"><span>${u.label} · ${Numbers.quantity(u.grams)} جم</span><b>${Numbers.whole(u.grams*f.cal/100)} سعرة</b></p>`)}
      <div class="row">${Ui.button('تعديل القيم',Actions.tap('editFood',id),'soft')}${Ui.button('الوحدات',Actions.tap('editUnits',id),'soft')}</div>`);
  }
  /** With thenLog the new food continues straight to its portion, for a food found missing while logging. */
  function edit(id,category,name='',thenLog=false){
    const f=find(id)||{name,cal:'',p:'',category:category||none};
    Overlay.sheet(id?'تعديل الصنف':'صنف جديد',html`<form ${Actions.submit('saveFoodEntry',id||'',thenLog)}>${Fields.text('name','الاسم',f.name,80)}<div class="grid">
      ${Fields.number('cal','السعرات / 100 جم',f.cal,{min:0,max:900,step:'any',required:true})}${Fields.number('p','البروتين / 100 جم',f.p,{min:0,max:100,step:'any',required:true})}</div>
      ${Fields.select('category','القسم',sections().map(c=>[c.id,c.name]),f.category)}<p class="muted">خذ القيم من ملصق العبوة إن وُجد. الوجبات المسجلة سابقاً لا تتغير.</p><button>${thenLog?'حفظ وتحديد الكمية':'حفظ الصنف'}</button></form>`);
  }
  /** Energy cannot exceed fat's 9 kcal/g, nor be below what the protein alone provides. */
  const plausible=(cal,p)=>cal>=p*4*0.9&&(cal===0||cal<=p*4+(100-p)*9);
  function saveEntry(id,thenLog,data){
    const value={name:data.name.trim(),cal:Numbers.parse(data.cal),p:Numbers.parse(data.p),category:data.category};
    if(!plausible(value.cal,value.p)){Overlay.notice('راجع القيم: السعرات لا تتناسب مع البروتين');return}
    if(state().foods.some(f=>f.id!==id&&FoodLog.simplify(f.name)===FoodLog.simplify(value.name))){Overlay.notice('يوجد صنف بنفس الاسم');return}
    const added=newId();
    const ok=Changes.document(s=>{const f=find(id);
      if(f){if(f.cal!==value.cal||f.p!==value.p)delete f.recipe;Object.assign(f,value)}else s.foods.push({id:added,...value})},'تم حفظ الصنف');
    if(ok&&thenLog)Actions.run('pickFood',[added]);
  }
  function recipeSheet(query=''){
    const cooked=recipe.reduce((s,r)=>s+r.grams,0);
    Overlay.sheet('وصفة من مكونات',html`<p class="muted">زِن المكونات، ثم زِن الأكل بعد الطبخ. هذه أدق طريقة لأكل البيت.</p>
      ${recipe.map((r,i)=>html`<div class="item"><span class="grow">${r.food.name}</span><b>${Numbers.quantity(r.grams)} جم</b><button type="button" class="round quiet" aria-label="إزالة" ${Actions.tap('removeIngredient',i)}>×</button></div>`)}
      <form class="ingredient" ${Actions.submit('addIngredient')}><label>المكون<input name="food" list="ingredients" data-required="1" type="text" value="${query}" autocomplete="off"><small class="fieldError"></small></label>
        <datalist id="ingredients">${state().foods.map(f=>html`<option value="${f.name}"></option>`)}</datalist>${Fields.number('grams','جرام','',{min:1,max:10000,step:'any',required:true})}<button class="soft">+ مكون</button></form>
      ${recipe.length?html`<form ${Actions.submit('saveRecipe')} ${Actions.input('previewRecipe')}>${Fields.text('name','اسم الأكلة','',80)}${Fields.number('makes','الوزن النهائي بعد الطبخ (جم)',cooked,{min:1,max:50000,step:'any',required:true})}
        <p class="preview" id="recipePreview" role="status"></p><button>حفظ الوصفة</button></form>`:''}`);
    if(recipe.length)previewRecipe();
  }
  const recipeValues=makes=>Catalogue.fromRecipe(recipe,makes);
  function previewRecipe(){
    const makes=Numbers.parse(document.querySelector('[name=makes]').value);if(!makes)return;
    const v=recipeValues(makes);document.querySelector('#recipePreview').textContent=Numbers.whole(v.cal)+' سعرة · '+Numbers.quantity(v.p)+' جم بروتين لكل 100 جم';
  }
  Router.register('foods',{render:page});
  Actions.register({foodInfo:info,editFood:(id,category)=>edit(id,category),addMissingFood:name=>edit('',none,name,true),saveFoodEntry:saveEntry,previewRecipe,
    searchLibrary:input=>{document.querySelector('#library').innerHTML=render(results(input.value))},
    deleteFood:id=>Overlay.confirm('حذف الصنف','حذف '+find(id).name+' من المكتبة؟ وجباتك السابقة تبقى كما هي.','حذف',Actions.tap('deleteFoodNow',id)),
    deleteFoodNow:id=>Changes.document(s=>{s.foods=s.foods.filter(f=>f.id!==id)},'تم حذف الصنف'),
    editCategory(id){const c=state().categories.find(c=>c.id===id);Overlay.sheet(c?'اسم القسم':'قسم جديد',html`<form ${Actions.submit('saveCategory',id)}>${Fields.text('name','الاسم',c?.name||'',50)}<button>حفظ</button></form>`)},
    saveCategory(id,data){const name=data.name.trim();if(sections().some(c=>c.id!==id&&c.name===name)){Overlay.notice('الاسم مستخدم بالفعل');return}
      Changes.document(s=>{const c=s.categories.find(c=>c.id===id);if(c)c.name=name;else s.categories.push({id:newId(),name})},'تم حفظ القسم')},
    deleteCategory:id=>Overlay.confirm('حذف القسم','أصنافه ستنتقل إلى «بدون قسم».','حذف القسم',Actions.tap('deleteCategoryNow',id)),
    deleteCategoryNow(id){Router.leave();Changes.document(s=>{for(const f of s.foods)if(f.category===id)f.category=none;s.categories=s.categories.filter(c=>c.id!==id)},'تم حذف القسم')},
    newRecipe(){recipe=[];recipeSheet()},removeIngredient(i){recipe.splice(i,1);recipeSheet()},
    addIngredient(data){const wanted=FoodLog.simplify(data.food),food=state().foods.find(f=>FoodLog.simplify(f.name)===wanted);
      if(!food){Overlay.notice('اختر مكوناً من القائمة');return}recipe.push({food:{id:food.id,name:food.name,cal:food.cal,p:food.p},grams:Numbers.parse(data.grams)});recipeSheet()},
    saveRecipe(data){const makes=Numbers.parse(data.makes),name=data.name.trim(),v=recipeValues(makes);
      if(v.cal>900){Overlay.notice('راجع الوزن النهائي');return}
      if(state().foods.some(f=>FoodLog.simplify(f.name)===FoodLog.simplify(name))){Overlay.notice('يوجد صنف بنفس الاسم');return}
      const category=state().categories.some(c=>c.id==='mixed')?'mixed':none,parts=recipe.map(r=>[r.food.name,r.grams]);
      Changes.document(s=>{s.foods.push({id:newId(),name,...v,category,recipe:{parts,makes}})},'تم حفظ '+name)}});
  return {plausible};
})();
