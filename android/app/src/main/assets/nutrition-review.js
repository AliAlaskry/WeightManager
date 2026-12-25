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
function ensureNutritionV1(s){
  if(s.nutritionSchema>=1)return;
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
// USDA SR Legacy records, matched to the stated preparation.
const additionalNutrition={
  f9:[158,5.8,169737,'مكرونة مطبوخة دون إضافات'],
  f10:[86,1.71,170440,'بطاطس مسلوقة دون القشر'],
  f11:[90,2.01,170134,'بطاطا مشوية، الجزء المأكول'],
  f12:[110,7.6,173753,'فول ناضج مسلوق دون زيت'],
  f18:[116,25.51,171986,'تونة خفيفة مصفاة بالماء'],
  f30:[387,12.94,167959,'فشار بالهواء دون زيت'],
  f31:[567,25.8,172430,'سوداني نيئ مقشر'],
  e15:[116,9.02,172421,'عدس مسلوق دون إضافات'],
  e16:[139,9.73,175203,'فاصوليا بيضاء مسلوقة دون إضافات'],
  e17:[116,7.73,173759,'لوبيا مسلوقة دون إضافات'],
  e18:[164,8.86,173757,'حمص مسلوق دون إضافات'],
  e36:[198,29.13,173708,'تونة خفيفة مصفاة بالزيت']
};
// Common commercial preparations. Actual package labels take precedence.
const refinedNutrition={
  f33:[304,0.3,169640,'عسل نحل'],
  e59:[68,2.55,173044,'جوافة شائعة نيئة'],
  e68:[595,17,170189,'طحينة سمسم محمص دون إضافات'],
  e72:[717,0.85,173410,'زبدة مملحة'],
  e73:[680,0.96,171009,'مايونيز عادي']
};
function ensureNutrition(s){
  ensureNutritionV1(s);
  if(s.nutritionSchema<2){
  for(const f of s.foods){
    const old=originalNutrition.get(f.id),previous=reviewedNutrition[f.id],r=additionalNutrition[f.id];
    if(!old||!r||f.name!==old.name)continue;
    const cal=previous?previous[0]:old.cal,p=previous?previous[1]:old.p;
    if(f.cal!==cal||f.p!==p)continue;
    for(const d of Object.values(s.days||{}))for(const m of d.meals||[])for(const i of m.items||[])
      if(i.id===f.id&&!i.snapshot)i.snapshot={name:f.name,cal:f.cal,p:f.p};
    f.cal=r[0];f.p=r[1];
  }
  s.nutritionSchema=2;
  }
  if(s.nutritionSchema>=3)return;
  for(const f of s.foods){
    const old=originalNutrition.get(f.id),previous=reviewedNutrition[f.id],r=refinedNutrition[f.id];
    if(!old||!previous||!r||f.name!==old.name||f.cal!==previous[0]||f.p!==previous[1])continue;
    for(const d of Object.values(s.days||{}))for(const m of d.meals||[])for(const i of m.items||[])
      if(i.id===f.id&&!i.snapshot)i.snapshot={name:f.name,cal:f.cal,p:f.p};
    f.cal=r[0];f.p=r[1];
  }
  s.nutritionSchema=3;
}
function nutritionBasis(f){
  const refined=refinedNutrition[f.id];
  if(refined&&originalNutrition.get(f.id)?.name===f.name&&f.cal===refined[0]&&f.p===refined[1])
    return 'USDA SR '+refined[2]+' · '+refined[3];
  const a=additionalNutrition[f.id],original=originalNutrition.get(f.id);
  if(a&&original&&f.name===original.name&&f.cal===a[0]&&f.p===a[1])
    return 'USDA SR '+a[2]+' · '+a[3];
  const r=reviewedNutrition[f.id],old=originalNutrition.get(f.id);
  return r&&old&&f.name===old.name&&f.cal===r[0]&&f.p===r[1]
    ?nutritionReferences[r[2]]+' · '+r[3]:nutritionReferences.estimate;
}
