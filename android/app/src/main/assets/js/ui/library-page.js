// Food library: sections, search, editing, and dishes calculated from weighed ingredients.
(()=>{
  const state=()=>Session.state,none=Migrations.uncategorized,find=id=>state().foods.find(f=>f.id===id);
  const sections=()=>[...state().categories,{id:none,name:'بدون قسم'}];
  const badge={reference:'مرجع',calculated:'محسوب',estimate:'تقديري',custom:'قيمك'};
  const newId=Portions.newId;
  let recipe=[],query='';

  function row(f,scope){
    const source=Catalogue.provenance(f);
    if(Selection.on(scope))return Selection.row(scope,f.id,html`<span class="grow"><b>${f.name}</b><small>${Numbers.whole(f.cal)} سعرة · ${Numbers.quantity(f.p)} جم بروتين</small></span><span class="badge ${source.level}">${badge[source.level]}</span>`);
    return html`<div class="item"><button type="button" class="plain grow" ${Actions.tap('foodInfo',f.id)}><b>${f.name}</b><small>${Numbers.whole(f.cal)} سعرة · ${Numbers.quantity(f.p)} جم بروتين</small></button>
      <span class="badge ${source.level}">${badge[source.level]}</span>${Ui.menu([['تعديل','editFood',[f.id]],['الوحدات','editUnits',[f.id]],['حذف','deleteFood',[f.id],true]])}</div>`;
  }
  const byName=(a,b)=>a.name.localeCompare(b.name,'ar');
  function tiles(){
    const count=id=>state().foods.filter(f=>f.category===id).length;
    return html`<div class="tiles sections">${sections().filter(c=>c.id!==none||count(none)).map(c=>html`<button type="button" class="card tile" ${Actions.tap('open','category:'+c.id)}><b>${c.name}</b><small>${count(c.id)} صنف</small></button>`)}</div>`;
  }
  /** A list of foods where several can be marked and deleted together. */
  const list=(foods,scope)=>html`<section class="card list">${foods.map(f=>row(f,scope))}</section>${Selection.bar(scope,foods.map(f=>f.id),Actions.tap('deleteSelected',scope))}`;
  function results(){
    if(!query.trim())return tiles();
    const found=FoodLibrary.search(state().foods,query).slice(0,60);if(!found.length)return Ui.empty('لا توجد نتائج.');
    return html`${Selection.on('search')?'':Ui.button('تحديد أكثر من صنف',Actions.tap('select','search'),'quiet small')}${list(found,'search')}`;
  }
  function page(view){
    if(view.detail==='bulk')return BulkFoods.page();
    if(view.detail?.startsWith('category:')){
      const id=view.detail.slice(9),c=sections().find(c=>c.id===id);
      if(c)return html`${DayPage.backTitle(c.name,id===none?'':Ui.menu([['تحديد أكثر من صنف','select',['category:'+id]],['تغيير الاسم','editCategory',[id]],['حذف القسم','deleteCategory',[id],true]]))}
        <p class="muted">القيم لكل 100 جم من الجزء المأكول.</p>${list(state().foods.filter(f=>f.category===id).sort(byName),'category:'+id)}${Selection.on('category:'+id)?'':Ui.button('+ صنف في هذا القسم',Actions.tap('editFood','',id),'wide')}`;
    }
    if(!Selection.on('search'))query='';
    return html`<div class="between titleRow"><h1>الأطعمة</h1>${Ui.menu([['إضافة أو تحديث أصناف','open',['bulk']],['صنف من ملصق العبوة','editFood',['']],['وصفة من مكونات','newRecipe'],['قسم جديد','editCategory',['']]],'إضافة')}</div>
      <input class="search" type="text" aria-label="بحث في الأطعمة" placeholder="ابحث في ${state().foods.length} صنف…" autocomplete="off" value="${query}" ${Actions.input('searchLibrary')}><div id="library">${results()}</div>`;
  }
  function info(id){
    const f=find(id),source=Catalogue.provenance(f),recipe=f.recipe||Catalogue.ingredients(f);
    Overlay.sheet(f.name,html`<div class="stats">${Ui.stat('سعرة / 100 جم',Numbers.whole(f.cal))}${Ui.stat('بروتين / 100 جم',Numbers.quantity(f.p)+' جم')}</div>
      <p><span class="badge ${source.level}">${badge[source.level]}</span> ${recipe?'محسوب من مكونات موزونة':source.label}</p>
      ${recipe?html`<h3>المكونات، ووزنها بعد الطبخ ${Numbers.quantity(recipe.makes)} جم</h3><p>${recipe.parts.map(([name,grams])=>name+' '+Numbers.quantity(grams)+' جم').join('، ')}</p>`:''}<h3>الوحدات التقريبية</h3>
      ${Portions.unitsFor(f).slice(0,-1).map(u=>html`<p class="between"><span>${u.label} · ${Numbers.quantity(u.grams)} جم</span><b>${Numbers.whole(u.grams*f.cal/100)} سعرة · ${Numbers.decimal(u.grams*f.p/100)} جم بروتين</b></p>`)}
      <div class="row">${FoodLog.star(f)}${Ui.button('تعديل القيم',Actions.tap('editFood',id),'soft')}${Ui.button('الوحدات',Actions.tap('editUnits',id),'soft')}</div>`);
  }
  /** With thenLog the new food continues straight to its portion, for a food found missing while logging. */
  function edit(id,category,name='',thenLog=false){
    const f=find(id)||{name,cal:'',p:'',category:category||none};
    Overlay.sheet(id?'تعديل الصنف':'صنف جديد',html`<form ${Actions.submit('saveFoodEntry',id||'',thenLog)} ${Actions.input('matchFood',id||'',thenLog)}>${Fields.text('name','الاسم',f.name,80)}<p class="tip" id="match" role="status" hidden></p><div class="grid">
      ${Fields.number('cal','السعرات',f.cal,{min:0,max:5000,step:'any',required:true})}${Fields.number('p','البروتين (جم)',f.p,{min:0,max:1000,step:'any',required:true})}</div>
      ${Fields.number('per','هذه القيم لكل كم جرام؟',100,{min:1,max:5000,step:'any',required:true,hint:'اكتب وزن الحصة أو العبوة كما في الملصق، ونحن نحسب لكل 100 جم.'})}
      ${Fields.select('category','القسم',sections().map(c=>[c.id,c.name]),f.category)}<p class="muted">الوجبات المسجلة سابقاً لا تتغير.</p><button>${thenLog?'حفظ وإضافة للسلة':'حفظ الصنف'}</button></form>`);
  }
  /** While typing a new food: tells when the name is already in the library, because saving will then update it. */
  function matchFood(id,thenLog,input){
    if(id||input.name!=='name')return;
    const own=FoodLibrary.named(state().foods,input.value),el=document.querySelector('#match');el.hidden=!own;
    if(own)el.textContent='موجود بالفعل بقيمة '+Numbers.whole(own.cal)+' سعرة و'+Numbers.quantity(own.p)+' جم بروتين. الحفظ سيحدّثه.';
  }
  function saveEntry(id,thenLog,data){
    const per=Numbers.parse(data.per),scale=(v,digits)=>Number((Numbers.parse(v)*100/per).toFixed(digits));
    const value={name:data.name.trim(),cal:per===100?Numbers.parse(data.cal):scale(data.cal,1),p:per===100?Numbers.parse(data.p):scale(data.p,2),category:data.category};
    if(!FoodLibrary.plausible(value.cal,value.p)){Overlay.notice('راجع القيم: السعرات لا تتناسب مع البروتين');return}
    const same=FoodLibrary.named(state().foods.filter(f=>f.id!==id),value.name);
    if(id&&same){Overlay.notice('يوجد صنف آخر بنفس الاسم');return}
    if(same){value.name=same.name;if(value.category===none)value.category=same.category}
    const added=same?.id||newId(),serving=per===100?[]:[{id:'serving',label:'حصة',grams:per,step:0.5}];
    const ok=Changes.document(s=>{const f=find(id||same?.id);
      if(f){if(f.cal!==value.cal||f.p!==value.p)delete f.recipe;Object.assign(f,value);if(same&&serving.length)f.units=FoodImport.mergeUnits(f,serving)}else s.foods.push({id:added,...value,...(serving.length?{units:serving}:{})})},same?'تم تحديث '+value.name:'تم حفظ الصنف');
    if(ok&&thenLog)Actions.run('pickFood',[added]);
  }
  function removeFoods(ids,message){
    const gone=state().foods.filter(f=>ids.includes(f.id));
    Changes.document(s=>{s.foods=s.foods.filter(f=>!ids.includes(f.id))},message,{undo:s=>{s.foods.push(...gone)}});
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
    searchLibrary(input){Selection.cancel();query=input.value;document.querySelector('#library').innerHTML=render(results())},matchFood,
    deleteSelected(scope){const count=Selection.ids(scope).length;Overlay.confirm('حذف الأصناف','حذف '+(count===1?'صنف واحد':count+' أصناف')+' من المكتبة؟ وجباتك السابقة تبقى كما هي.','حذف',Actions.tap('deleteSelectedNow',scope))},
    deleteSelectedNow(scope){const gone=Selection.ids(scope);Selection.cancel();removeFoods(gone,'تم حذف '+(gone.length===1?'صنف واحد':gone.length+' أصناف'))},
    deleteFood:id=>Overlay.confirm('حذف الصنف','حذف '+find(id).name+' من المكتبة؟ وجباتك السابقة تبقى كما هي.','حذف',Actions.tap('deleteFoodNow',id)),
    deleteFoodNow:id=>removeFoods([id],'تم حذف الصنف'),
    editCategory(id){const c=state().categories.find(c=>c.id===id);Overlay.sheet(c?'اسم القسم':'قسم جديد',html`<form ${Actions.submit('saveCategory',id)}>${Fields.text('name','الاسم',c?.name||'',50)}<button>حفظ</button></form>`)},
    saveCategory(id,data){const name=data.name.trim();if(sections().some(c=>c.id!==id&&c.name===name)){Overlay.notice('الاسم مستخدم بالفعل');return}
      Changes.document(s=>{const c=s.categories.find(c=>c.id===id);if(c)c.name=name;else s.categories.push({id:newId(),name})},'تم حفظ القسم')},
    deleteCategory:id=>Overlay.confirm('حذف القسم','أصنافه ستنتقل إلى «بدون قسم».','حذف القسم',Actions.tap('deleteCategoryNow',id)),
    deleteCategoryNow(id){Router.leave();Changes.document(s=>{for(const f of s.foods)if(f.category===id)f.category=none;s.categories=s.categories.filter(c=>c.id!==id)},'تم حذف القسم')},
    newRecipe(){recipe=[];recipeSheet()},removeIngredient(i){recipe.splice(i,1);recipeSheet()},
    addIngredient(data){const wanted=FoodLibrary.simplify(data.food),food=state().foods.find(f=>FoodLibrary.simplify(f.name)===wanted);
      if(!food){Overlay.notice('اختر مكوناً من القائمة');return}recipe.push({food:{id:food.id,name:food.name,cal:food.cal,p:food.p},grams:Numbers.parse(data.grams)});recipeSheet()},
    saveRecipe(data){const makes=Numbers.parse(data.makes),name=data.name.trim(),v=recipeValues(makes);
      if(v.cal>900){Overlay.notice('راجع الوزن النهائي');return}
      if(state().foods.some(f=>FoodLibrary.simplify(f.name)===FoodLibrary.simplify(name))){Overlay.notice('يوجد صنف بنفس الاسم');return}
      const category=state().categories.some(c=>c.id==='mixed')?'mixed':none,parts=recipe.map(r=>[r.food.name,r.grams]);
      Changes.document(s=>{s.foods.push({id:newId(),name,...v,category,recipe:{parts,makes}})},'تم حفظ '+name)}});
})();
