// Values per 100 g edible portion. Reference matches describe the reference food,
// not a laboratory analysis of the user's particular food.
const nutritionReferences={
  nni:'جدول المعهد القومي للتغذية المصري 2006',
  usda:'USDA SR Legacy',
  estimate:'تقدير قابل للتعديل'
};
const reviewedNutrition={
  e0:[254,8.8,'nni','عيش بلدي'],
  e14:[355,10.9,'nni','طعمية'],
  f8:[130,2.69,'usda','أرز أبيض مطبوخ دون إضافات'],
  f13:[155,12.58,'usda','بيض مسلوق دون القشر'],
  f15:[165,31.02,'usda','صدر دجاج مشوي دون جلد أو زيت'],
  e27:[151,28.98,'usda','صدر دجاج مسلوق دون جلد أو زيت'],
  e33:[128,26.15,'usda','بلطي مطهي بحرارة جافة دون زيت'],
  e51:[16,0.7,'nni','خيار نيئ'],
  e52:[20,1.1,'nni','طماطم نيئة'],
  e53:[36,1.2,'nni','جزر نيئ'],
  e54:[16,1.1,'nni','خس نيئ'],
  e55:[32,2.5,'nni','جرجير نيئ'],
  e56:[24,1.3,'nni','فلفل نيئ'],
  e57:[27,1.3,'nni','كرنب نيئ'],
  f26:[57,0.4,'nni','تفاح نيئ'],
  f27:[95,1.3,'nni','موز نيئ دون القشر'],
  f28:[56,1.1,'nni','برتقال دون القشر'],
  e59:[62,0.8,'nni','جوافة نيئة؛ تختلف قيم الأصناف'],
  e60:[34,0.8,'nni','فراولة نيئة'],
  e61:[77,0.6,'nni','عنب نيئ'],
  e62:[68,0.8,'nni','مانجو دون القشر والنواة'],
  e63:[26,0.4,'nni','بطيخ دون القشر'],
  e64:[58,0.3,'nni','كمثرى نيئة'],
  e66:[72,1.3,'nni','تين طازج'],
  e67:[280,0,'nni','عسل أسود'],
  e68:[660,20,'nni','طحينة سمسم صافية دون ماء'],
  e69:[520,11.2,'nni','حلاوة طحينية'],
  e70:[283,0.7,'nni','مربى عامة'],
  e71:[398,0,'nni','سكر أبيض'],
  e72:[742,0.7,'nni','زبدة وفق المرجع المصري'],
  e73:[722,1.3,'nni','مايونيز كامل الدسم'],
  f33:[329,0.3,'nni','عسل نحل'],
  e90:[42,0,'nni','مشروب غازي محلى']
};
// Keep the original bundled values available for a one-time, conservative migration.
const originalNutrition=new Map([...base,...extra].map(f=>[f.id,{...f}]));
function ensureNutrition(s){
  if(s.nutritionSchema===1)return;
  for(const f of s.foods){
    const old=originalNutrition.get(f.id),r=reviewedNutrition[f.id];
    if(!old||!r||f.name!==old.name||f.cal!==old.cal||f.p!==old.p)continue;
    // Freeze any legacy meal without a snapshot before changing its library value.
    for(const d of Object.values(s.days||{}))for(const m of d.meals||[])for(const i of m.items||[])
      if(i.id===f.id&&!i.snapshot)i.snapshot={name:f.name,cal:f.cal,p:f.p};
    f.cal=r[0];f.p=r[1];
  }
  s.nutritionSchema=1;
}
function nutritionBasis(f){
  const r=reviewedNutrition[f.id],old=originalNutrition.get(f.id);
  return r&&old&&f.name===old.name&&f.cal===r[0]&&f.p===r[1]
    ?nutritionReferences[r[2]]+' · '+r[3]:nutritionReferences.estimate;
}
