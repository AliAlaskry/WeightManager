// Categories belong to the library. Logged meals retain their own nutrition snapshots.
const defaultCategories=[
  ['grains','خبز وحبوب'],['protein','لحوم وبيض وأسماك'],['legumes','بقوليات'],
  ['vegetables','خضروات'],['fruit','فواكه'],['dairy','ألبان'],
  ['sweets','حلويات وتسالي'],['drinks','مشروبات'],['fats','دهون وإضافات'],['mixed','أطباق منزلية']
];
const uncategorized='uncategorized';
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
    if(!f.category)f.category=ids.has(inferCategory(f.name))?inferCategory(f.name):uncategorized;
    else if(!ids.has(f.category))f.category=uncategorized;
  }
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
    return '<section class="libraryGroup"><div class="sectionHead"><div><b>'+esc(c.name)+'</b><small>'+fmt(rows.length)+' صنف</small></div>'+controls+'</div>'+
      rows.map(([f,i])=>'<div class="listRow"><div><b>'+esc(f.name)+'</b><small>'+fmt(f.cal)+' سعرة · '+esc(f.p)+' جم بروتين / 100 جم</small></div>'+
      menuButton([['تعديل','editFoodPage',[i]],['حذف','deleteFood',[i],true]],'إجراءات الصنف')+'</div>').join('')+
      (!rows.length?'<small class="muted">لا توجد أصناف في هذا القسم.</small>':'')+'</section>';
  }).join('')||'<p class="muted">لا توجد نتائج.</p>';
}
