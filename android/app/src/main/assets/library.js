// Categories belong to the library. Logged meals retain their own nutrition snapshots.
const defaultCategories=[
  ['grains','خبز وحبوب'],['protein','لحوم وبيض وأسماك'],['legumes','بقوليات'],
  ['vegetables','خضروات'],['fruit','فواكه'],['dairy','ألبان'],
  ['sweets','حلويات وتسالي'],['drinks','مشروبات'],['fats','دهون وإضافات'],['mixed','أطباق منزلية']
];
const uncategorized='uncategorized';
// Stable IDs from the bundled library. User-created foods and edited names keep their choices.
const builtinGroups={
  grains:['f0','f1','f2','f8','f9','f10','f11','f35','e0','e1','e2','e3','e4','e5','e7','e11','e12'],
  protein:['f3','f4','f13','f15','f16','f17','f18','e19','e20',...Array.from({length:11},(_,i)=>'e'+(i+27))],
  legumes:['f12','f20','f21',...Array.from({length:6},(_,i)=>'e'+(i+13))],
  vegetables:['f5','f22','f23',...Array.from({length:10},(_,i)=>'e'+(i+38)),...Array.from({length:7},(_,i)=>'e'+(i+51)),'e75'],
  fruit:['f26','f27','f28','f29','f32',...Array.from({length:9},(_,i)=>'e'+(i+58))],
  dairy:['f14','f24','f25','e6','e21','e22','e23','e24','e25','e26'],
  sweets:['f30','f31','e69','e76','e77','e78','e79','e80','e81','e82'],
  drinks:['e90','e91','e92','e93'],fats:['f33','f34','e67','e68','e70','e71','e72','e73','e74'],
  mixed:['f6','f7','f19','f36','e8','e9','e10','e48','e49','e50','e83','e84','e85','e86','e87','e88','e89']
};
const builtinCategory=new Map(Object.entries(builtinGroups).flatMap(([c,ids])=>ids.map(id=>[id,c])));
const builtinNames=new Map([...base,...extra].map(f=>[f.id,f.name]));
const libraryOpen=new Set();
function inferCategory(name){
  const rules=[
    ['mixed',/محشي|كشري|فتة|بشاميل|بيتزا|حواوشي|شاورما|ساندوتش|برجر/],
    ['dairy',/لبن|حليب|جبن|زبادي|قشطة/],['legumes',/فول|عدس|حمص|فاصوليا|لوبيا/],
    ['protein',/فراخ|دجاج|لحم|لحمة|كبدة|سمك|تونة|بيض|جمبري|كفتة|كباب/],
    ['grains',/عيش|خبز|أرز|رز|مكرونة|شوفان|برغل|بطاط|كسكس|بقسماط/],
    ['vegetables',/خيار|طماطم|خضار|ملوخية|كوسة|بامية|سبانخ|سلطة|جزر|باذنجان|بصل|خس/],
    ['fruit',/تفاح|موز|برتقال|عنب|مانجو|جوافة|بطيخ|تمر|فراولة|بلح/],
    ['drinks',/شاي|قهوة|عصير|مشروب|مياه|ماء|كولا/],
    ['sweets',/كيك|بسكويت|شوكولاتة|حلويات|حلوى|آيس كريم|ايس كريم|مكسرات|فشار|شيبسي|بسبوسة/],
    ['fats',/زيت|سمن|زبدة|طحينة|سكر|عسل|مايونيز/]
  ];
  return rules.find(([,re])=>re.test(name))?.[0]||'mixed';
}
function ensureCategories(){
  if(!Array.isArray(state.categories))state.categories=defaultCategories.map(([id,name])=>({id,name}));
  const ids=new Set(state.categories.map(c=>c.id));
  for(const f of state.foods){
    if(state.categorySchema!==2&&builtinNames.get(f.id)===f.name&&builtinCategory.has(f.id)&&
      (!f.category||f.category===inferCategory(f.name))){
      const c=builtinCategory.get(f.id);f.category=ids.has(c)?c:uncategorized;
    }
    if(!f.category)f.category=ids.has(inferCategory(f.name))?inferCategory(f.name):uncategorized;
    else if(f.category!==uncategorized&&!ids.has(f.category))f.category=uncategorized;
  }
  state.categorySchema=2;
}
function categoryOptions(){return [...state.categories,{id:uncategorized,name:'بدون قسم'}]}
function categoryName(id){return categoryOptions().find(c=>c.id===id)?.name||'بدون قسم'}
function uniqueId(){return 'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,8)}
function editCategory(i=-1){
  const c=state.categories[i];
  sheet(c?'تعديل القسم':'إضافة قسم','<form onsubmit="saveCategory(event,'+i+')">'+
    field('name','اسم القسم',c?.name||'','text','required maxlength="50"')+'<button>حفظ القسم</button></form>');
}
function saveCategory(e,i){
  e.preventDefault();const name=new FormData(e.target).get('name').trim();if(!name)return;
  if(categoryOptions().some((c,j)=>j!==i&&c.name===name)){notice('اسم القسم مستخدم بالفعل');return}
  if(i<0)state.categories.push({id:uniqueId(),name});else state.categories[i].name=name;
  if(save()){render();notice('تم حفظ القسم')}
}
function deleteCategory(i){
  const c=state.categories[i];if(!c||!confirm('حذف قسم '+c.name+'؟ ستنتقل أصنافه إلى بدون قسم.'))return;
  for(const f of state.foods)if(f.category===c.id)f.category=uncategorized;
  state.categories.splice(i,1);if(save()){render();notice('تم حذف القسم مع الاحتفاظ بالأصناف')}
}
function libraryResults(q){
  const term=q.trim().toLowerCase();
  return categoryOptions().map(c=>{
    const ci=state.categories.findIndex(x=>x.id===c.id);
    const rows=state.foods.map((f,i)=>[f,i]).filter(([f])=>f.category===c.id&&f.name.toLowerCase().includes(term));
    if(term&&!rows.length)return '';
    const controls=ci<0?'':menuButton([['تعديل القسم','editCategory',[ci]],['حذف القسم','deleteCategory',[ci],true]],'إجراءات القسم');
    return '<section class="libraryGroup"><details data-category="'+esc(c.id)+'" '+(term||libraryOpen.has(c.id)?'open':'')+
      ' ontoggle="rememberLibrary(this)"><summary><span class="foldIcon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 7h7l2 3h9v9H3z M3 7V5h7l2 2h9v3"/></svg></span>'+
      '<span class="foldLabel"><b>'+esc(c.name)+'</b><small>'+fmt(rows.length)+' صنف</small></span><span class="foldArrow" aria-hidden="true">⌄</span></summary>'+
      rows.map(([f,i])=>'<div class="listRow"><div><b>'+esc(f.name)+'</b><small>'+fmt(f.cal)+' سعرة · '+esc(f.p)+' جم بروتين / 100 جم</small><small>'+esc(nutritionBasis(f))+'</small></div>'+
      menuButton([['تعديل','editFoodPage',[i]],['وحدات القياس','editUnits',[i]],['حذف','deleteFood',[i],true]],'إجراءات الصنف')+'</div>').join('')+
      (!rows.length?'<small class="muted">لا توجد أصناف في هذا القسم.</small>':'')+'</details><div class="libraryControls">'+controls+'</div></section>';
  }).join('')||'<p class="muted">لا توجد نتائج.</p>';
}
function rememberLibrary(el){
  if(!el.isConnected||document.querySelector('.librarySearch')?.value)return;
  if(el.open)libraryOpen.add(el.dataset.category);else libraryOpen.delete(el.dataset.category);
  syncLibraryControls();
}
function syncLibraryControls(){
  const bar=document.querySelector('#libraryActions'),q=document.querySelector('.librarySearch');
  if(!bar||!q)return;
  const groups=[...(document.querySelectorAll?.('.libraryGroup details')||[])];
  bar.hidden=!!(q.value||'').trim()||!groups.length;
  if(bar.hidden)return;
  const open=groups.some(g=>!g.open);
  bar.innerHTML=btn(open?'فتح كل الأقسام':'طي كل الأقسام','toggleLibrary('+open+')','quiet');
}
function toggleLibrary(all){
  libraryOpen.clear();if(all)for(const c of categoryOptions())libraryOpen.add(c.id);
  const q=document.querySelector('.librarySearch');if(q){q.value='';filterFood('',true)}
}
