// Household portions are estimates in edible grams. Each food can override them.
const gramUnit={id:'grams',label:'جرام',grams:1,step:10};
// Explicit food IDs avoid matching words such as "أبيض" to "بيض" or
// "بالزيت" to oil. Unspecified portions use grams. All household weights
// are estimates of edible food, excluding shells, pits and bones.
const portionProfiles=new Map();
function assignPortions(ids,units){for(const id of ids.split(' '))portionProfiles.set(id,units)}
const spoonCooked=[['spoon','ملعقة كبيرة مستوية',15],['cup','كوب',160]];
const spoonBeans=[['spoon','ملعقة كبيرة مستوية',15],['cup','كوب',180]];
const spoonVeg=[['spoon','ملعقة كبيرة مستوية',15]];
const liquid=[['cup','كوب',240],['half','نصف كوب',120],['ml','ملليلتر',1,10]];
const oil=[['tsp','ملعقة صغيرة مستوية',4.5],['tbsp','ملعقة كبيرة مستوية',13.5]];
const syrup=[['tsp','ملعقة صغيرة مستوية',7],['tbsp','ملعقة كبيرة مستوية',21]];
function breadUnits(weight){return [['loaf','رغيف',weight],['half','نصف رغيف',weight/2],['quarter','ربع رغيف',weight/4]]}
function kernelUnits(label,weight){return [['piece',label,weight,1]]}
assignPortions('f0 e0',breadUnits(80));
assignPortions('e1',breadUnits(50));
assignPortions('e2',[['slice','شريحة توست',25]]);
// Wholemeal bread, dry flakes and dry starches vary substantially in size.
assignPortions('f1 f8 f9 e5 e7',spoonCooked);
assignPortions('f12 e15 e16 e17 e18',spoonBeans);
assignPortions('f5 f23 e38 e39 e40 e41 e42 e43 e46 e51 e52 e53 e54 e55 e56 e57',spoonVeg);
assignPortions('f13 e19',kernelUnits('بيضة دون القشر',50));
assignPortions('e14',kernelUnits('قطعة طعمية',30));
assignPortions('f24 e26',[['cup','كوب زبادي',240],['half','نصف كوب',120]]);
assignPortions('f25 e25',[['cup','كوب',247],['half','نصف كوب',123.5],['ml','ملليلتر',1.03,10]]);
assignPortions('e90 e91 e92',liquid.map(([id,label,g,step])=>[id,label,id==='ml'?1:g,step]));
assignPortions('f33 e67',syrup);
assignPortions('f34',oil);
assignPortions('e71',[['tsp','ملعقة صغيرة مستوية',4],['tbsp','ملعقة كبيرة مستوية',12]]);
assignPortions('e68',[['tsp','ملعقة صغيرة مستوية',5],['tbsp','ملعقة كبيرة مستوية',15]]);
assignPortions('e70 e73 e74',[['tsp','ملعقة صغيرة مستوية',5],['tbsp','ملعقة كبيرة مستوية',15]]);
assignPortions('e72',[['tsp','ملعقة صغيرة مستوية',5],['tbsp','ملعقة كبيرة مستوية',14]]);
assignPortions('f31',[['piece','حبة سوداني مقشرة',1,1],['spoon','ملعقة كبيرة مستوية',9,1]]);
assignPortions('f26',kernelUnits('حبة تفاح دون القلب',150));
assignPortions('f27',kernelUnits('موزة دون القشر',118));
assignPortions('f28',kernelUnits('برتقالة دون القشر',130));
assignPortions('f32',kernelUnits('تمرة دون النواة',8));
assignPortions('e58',kernelUnits('يوسفي دون القشر',80));
assignPortions('e59',kernelUnits('جوافة متوسطة',100));
assignPortions('e60',kernelUnits('حبة فراولة',12));
assignPortions('e61',kernelUnits('حبة عنب',5));
assignPortions('e62',kernelUnits('مانجو دون القشر والنواة',200));
assignPortions('e64',kernelUnits('كمثرى متوسطة',160));
assignPortions('e65',kernelUnits('بلحة دون النواة',15));
assignPortions('e66',kernelUnits('تينة متوسطة',50));
// Popcorn is measured loosely in a cup, never as a 40 g kernel.
assignPortions('f30',[['cup','كوب فشار دون زيت',8,0.5]]);
function defaultUnits(f){
  if(originalNutrition.get(f.id)?.name!==f.name)return [];
  return (portionProfiles.get(f.id)||[]).map(([id,label,grams,step])=>({id,label,grams,step:step||0.5}));
}
function unitsFor(f){
  const units=Array.isArray(f.units)&&f.units.length?f.units:defaultUnits(f);
  return [...units.filter(u=>u.id!=='grams'&&n(u.grams)>0),gramUnit];
}
function unitAmount(f,unitId,quantity){
  const unit=unitsFor(f).find(u=>u.id===unitId);
  return unit?Number(quantity)*unit.grams:NaN;
}
function quantityText(value){return n(value).toLocaleString('en-US',{maximumFractionDigits:2})}
function portionSheet(i,old){
  const f=state.foods[i],units=unitsFor(f);
  const same=old&&old.id===f.id;
  const unitId=same?(units.find(u=>u.id===old.portion?.unit)?.id||'grams'):
    (units.find(u=>u.id===f.lastUnit)?.id||units[0].id);
  const unit=units.find(u=>u.id===unitId);
  const quantity=same?Number((n(old.g)/unit.grams).toFixed(4)):(unitId==='grams'?(f.portion||100):unitId==='ml'?100:1);
  sheet(f.name,'<p class="muted">'+esc(nutritionBasis(f))+' · أوزان الحبات والملاعق تقريبية.</p><form id="portionForm" data-food-index="'+i+'" onsubmit="commitFood(event,'+i+')" oninput="previewPortion()">'+
    select('unit','طريقة القياس',units.map(u=>[u.id,u.label+' · '+quantityText(u.grams)+' جم تقريباً']),unitId).replace('<select ','<select onchange="changePortionUnit()" ')+
    field('quantity','الكمية',quantity,'number','required min="0.01" max="5000" step="any"')+
    '<div class="actions">'+btn('−','adjustPortion(-1)','quiet')+btn('+','adjustPortion(1)','quiet')+'</div>'+
    '<div class="portionPreview" id="portionPreview" role="status"></div>'+
    '<div class="actions">'+btn('تخصيص الوحدات','editUnits('+i+',true)','quiet')+
    (same?btn('تغيير الصنف','openPicker('+meal+','+editIndex+')','quiet'):'')+'</div>'+
    '<button>'+(old?'تحديث الطعام':'إضافة للوجبة')+'</button></form>');
  previewPortion();
}
function changePortionUnit(){
  const form=document.querySelector('#portionForm');if(!form)return;
  form.elements.quantity.value=['grams','ml'].includes(form.elements.unit.value)?'100':'1';previewPortion();
}
function adjustPortion(direction){
  const form=document.querySelector('#portionForm');if(!form)return;
  const input=form.elements.quantity,id=form.elements.unit.value,f=state.foods[Number(form.dataset.foodIndex)];
  const step=id==='grams'?10:unitsFor(f).find(u=>u.id===id)?.step||0.5;
  input.value=String(Math.max(step,Math.round((n(input.value)+direction*step)*100)/100));previewPortion();
}
function previewPortion(){
  const form=document.querySelector('#portionForm'),out=document.querySelector('#portionPreview');if(!form||!out)return;
  const f=state.foods[Number(form.dataset.foodIndex)],g=unitAmount(f,form.elements.unit.value,n(form.elements.quantity.value));
  out.textContent=g>=1&&g<=5000?'≈ '+quantityText(g)+' جم · '+fmt(g*n(f.cal)/100)+' سعرة · '+quantityText(g*n(f.p)/100)+' جم بروتين':
    'اختر كمية تعادل 1 إلى 5000 جم.';
}
let returnToPortion=false;
function editUnits(i,fromPicker=false){
  const f=state.foods[i];if(!f)return;
  returnToPortion=fromPicker;
  sheet('وحدات '+f.name,'<p class="muted">عدّل وزن الوحدة بالجرام حسب حجمها عندك. الأوزان الحالية تقديرية.</p>'+
    '<form id="unitsForm" onsubmit="saveUnits(event,'+i+')" oninput="syncUnitFractions(event)"><div id="unitRows">'+
    unitsFor(f).filter(u=>u.id!=='grams').map((u,j)=>unitRow(u,j)).join('')+'</div>'+
    '<div class="actions">'+btn('+ وحدة مخصصة','addUnitRow()')+btn('استعادة الافتراضي','resetUnits('+i+')','quiet')+'</div>'+
    '<button>حفظ الوحدات</button></form>');
}
function unitRow(u,j){
  return '<div class="unitRow" data-index="'+j+'" data-id="'+esc(u.id)+'">'+
    field('unitName'+j,'اسم الوحدة',u.label,'text','required maxlength="40"')+
    field('unitGrams'+j,'وزن الوحدة بالجرام',u.grams,'number','required min="1" max="5000" step="any"')+
    btn('إزالة','removeUnitRow(this)','quiet')+'</div>';
}
let nextUnitRow=0;
function addUnitRow(){
  const rows=document.querySelector('#unitRows');if(!rows)return;
  const existing=[...rows.querySelectorAll('[data-index]')].map(el=>Number(el.dataset.index));
  nextUnitRow=Math.max(nextUnitRow,...existing,0)+1;
  rows.insertAdjacentHTML('beforeend',unitRow({id:uniqueId(),label:'',grams:''},nextUnitRow));
}
function removeUnitRow(button){button.closest('.unitRow')?.remove()}
function syncUnitFractions(event){
  const row=event.target.closest('.unitRow');
  if(!row||!event.target.name.startsWith('unitGrams'))return;
  const base=row.dataset.id;
  if(!['loaf','piece','cup'].includes(base))return;
  const value=Number(event.target.value);if(!Number.isFinite(value)||value<=0)return;
  for(const other of document.querySelectorAll('#unitRows .unitRow')){
    const fraction=other.dataset.id==='half'?0.5:other.dataset.id==='quarter'?0.25:0;
    if(fraction)other.querySelector('[data-number]').value=String(Math.round(value*fraction*100)/100);
  }
}
function saveUnits(e,i){
  e.preventDefault();const f=state.foods[i],data=new FormData(e.target),rows=[...e.target.querySelectorAll('.unitRow')];
  const units=rows.map(row=>({id:row.dataset.id,label:String(data.get('unitName'+row.dataset.index)||'').trim(),
    grams:Number(data.get('unitGrams'+row.dataset.index)),step:unitsFor(f).find(u=>u.id===row.dataset.id)?.step||0.5}));
  if(!units.length||units.some(u=>!u.label||!Number.isFinite(u.grams)||u.grams<1||u.grams>5000)||
    new Set(units.map(u=>u.label)).size!==units.length){notice('أضف وحدة واحدة على الأقل بأسماء وأوزان صحيحة');return}
  f.units=units;delete f.lastUnit;if(save()){finishUnits(i);notice('تم حفظ وحدات الصنف')}
}
function finishUnits(i){
  const resume=returnToPortion;returnToPortion=false;render();if(resume)pickFood(i);
}
function resetUnits(i){
  if(!confirm('استعادة الوحدات التقديرية لهذا الصنف؟'))return;
  delete state.foods[i].units;delete state.foods[i].lastUnit;
  if(save()){render();editUnits(i,returnToPortion)}
}
