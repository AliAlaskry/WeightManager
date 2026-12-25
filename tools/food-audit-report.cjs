// Generate a review sheet from bundled foods and their effective defaults.
const fs=require('node:fs'),vm=require('node:vm');
const root='android/app/src/main/assets/';
const context=vm.createContext({structuredClone,n:x=>Number(x)||0});
for(const file of ['foods.js','nutrition-review.js','library.js','portions.js'])
  vm.runInContext(fs.readFileSync(root+file,'utf8'),context,{filename:file});
const rows=vm.runInContext(`(()=>{
  const s={foods:structuredClone([...base,...extra]),days:{}};ensureNutrition(s);
  return s.foods.map(f=>({id:f.id,name:f.name,cal:f.cal,p:f.p,basis:nutritionBasis(f),
    units:defaultUnits(f).map(u=>({label:u.label,grams:u.grams}))}));
})()`,context);
const estimates=rows.filter(r=>r.basis==='تقدير قابل للتعديل').length;
const grams=rows.filter(r=>!r.units.length).length;
const lines=[
  '# مراجعة مكتبة الطعام',
  '',
  'تقرير القيم الافتراضية بعد الترحيل. الأرقام لكل 100 جم من الجزء المأكول.',
  'مطابقة المرجع لا تثبت تطابق وصفة المنزل أو المنتج التجاري مع المرجع.',
  '',
  '- عدد الأصناف '+rows.length,
  '- أصناف ذات قيم تقديرية دون مطابقة مرجعية محددة '+estimates,
  '- أصناف تستخدم الجرام فقط افتراضياً '+grams,
  '',
  '| المعرف | الصنف | kcal | بروتين | المرجع أو الحالة | الوحدات التقديرية بالجرام |',
  '|---|---|---:|---:|---|---|',
  ...rows.map(r=>'| '+r.id+' | '+r.name+' | '+r.cal+' | '+r.p+' | '+r.basis+' | '+
    (r.units.map(u=>u.label+' '+u.grams).join('، ')||'جرام فقط')+' |'),
  '',
  'الملاعق والأكواب والحبات تقديرات حجمية. يفضل وزن الحصة الفعلية أو استعمال ملصق المنتج.',
  'الوصفات المركبة تحتاج وزن المكونات والزيت والوزن النهائي المطبوخ للوصول إلى تقدير أدق.',
  'انظر NUTRITION_REVIEW.md للمراجع. معرفات USDA أرقام FDC لبيانات SR Legacy.'
];
fs.writeFileSync('android/FOOD_AUDIT.md',lines.join('\n')+'\n','utf8');
console.log(rows.length+' foods, '+estimates+' estimates, '+grams+' grams-only');
