// Writes android/FOOD_AUDIT.md from the app's own food library: node tools/food-audit-report.cjs
const fs=require('node:fs'),path=require('node:path'),{boot}=require('../android/tests/harness.cjs');
const foods=boot().json('Catalogue.foods().map(f=>({...f,source:Catalogue.provenance(f),units:Catalogue.defaultUnits(f),section:foodCategories.find(c=>c[0]===f.category)[1]}))');
const count=level=>foods.filter(f=>f.source.level===level).length;
const lines=['# مراجعة مكتبة الطعام','','القيم لكل 100 جم من الجزء المأكول. مطابقة المرجع لا تعني تطابق وصفة البيت أو المنتج التجاري معه.','',
  '- عدد الأصناف '+foods.length,'- مطابقة لمرجع '+count('reference'),'- محسوبة من مكونات موزونة '+count('calculated'),'- تقديرية '+count('estimate')];
for(const section of new Set(foods.map(f=>f.section)))lines.push('','## '+section,'','| الصنف | kcal | بروتين | المصدر | الوحدات بالجرام |','|---|---:|---:|---|---|',
  ...foods.filter(f=>f.section===section).map(f=>`| ${f.name} | ${f.cal} | ${f.p} | ${f.source.label} | ${f.units.map(u=>u.label+' '+u.grams).join('، ')||'جرام فقط'} |`));
fs.writeFileSync(path.join(__dirname,'../android/FOOD_AUDIT.md'),lines.join('\n')+'\n','utf8');
console.log(foods.length+' foods: '+count('reference')+' reference, '+count('calculated')+' calculated, '+count('estimate')+' estimates');
