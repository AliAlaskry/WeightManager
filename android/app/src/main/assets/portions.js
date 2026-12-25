// Household portions are estimates in edible grams. Each food can override them.
const gramUnit={id:'grams',label:'جرام',grams:1,step:10};
const portionTemplates={
  bread:[['loaf','رغيف متوسط',80],['half','نصف رغيف',40],['quarter','ربع رغيف',20],['small','رغيف صغير',60],['large','رغيف كبير',100]],
  toast:[['slice','شريحة',25]],
  cooked:[['spoon','ملعقة كبيرة',15],['cup','كوب',160],['plate','طبق',200]],
  beans:[['spoon','ملعقة كبيرة',18],['cup','كوب',180],['plate','طبق',220]],
  egg:[['piece','بيضة',50]],
  meat:[['piece','قطعة متوسطة',100],['small','قطعة صغيرة',60],['large','قطعة كبيرة',150]],
  veg:[['spoon','ملعقة كبيرة',15],['cup','كوب',150],['plate','طبق',200]],
  milk:[['cup','كوب',240],['half','نصف كوب',120],['ml','ملليلتر',1.03,10]],
  yogurt:[['cup','كوب',105]],
  cheese:[['piece','قطعة',30],['spoon','ملعقة كبيرة',15]],
  fruit:[['piece','حبة متوسطة',150],['half','نصف حبة',75],['small','حبة صغيرة',100],['large','حبة كبيرة',200]],
  oil:[['tsp','ملعقة صغيرة',4.5],['tbsp','ملعقة كبيرة',13.5]],
  sugar:[['tsp','ملعقة صغيرة',4],['tbsp','ملعقة كبيرة',12]],
  honey:[['tsp','ملعقة صغيرة',7],['tbsp','ملعقة كبيرة',21]],
  sweet:[['piece','قطعة',40],['spoon','ملعقة كبيرة',15]],
  mixed:[['spoon','ملعقة كبيرة',18],['plate','طبق',250]],
  drink:[['cup','كوب',240],['glass','كوب صغير',150],['ml','ملليلتر',1,10]]
};
function portionKind(f){
  const id=f.id,name=f.name;
  const cat=builtinCategory.get(id)||f.category||inferCategory(name);
  if(cat==='mixed')return 'mixed';
  if(/توست/.test(name))return 'toast';
  if(/عيش|خبز|رقاق/.test(name))return 'bread';
  if(/بيض|أومليت/.test(name))return 'egg';
  if(/سكر/.test(name))return 'sugar';
  if(/عسل/.test(name))return 'honey';
  if(/زيت|سمن|زبدة/.test(name)&&!/بدون زيت|بقليل من الزيت/.test(name))return 'oil';
  if(cat==='dairy')return /زبادي/.test(name)?'yogurt':/جبن/.test(name)?'cheese':'milk';
  if(cat==='protein')return 'meat';
  if(cat==='legumes')return 'beans';
  if(cat==='vegetables')return 'veg';
  if(cat==='fruit')return 'fruit';
  if(cat==='grains')return 'cooked';
  if(cat==='drinks')return 'drink';
  if(cat==='fats')return 'oil';
  if(cat==='sweets')return 'sweet';
  return 'mixed';
}
function defaultUnits(f){
  const specific={
    f26:150,f27:118,f28:130,f32:8,e58:80,e59:100,e60:12,e61:5,e62:200,e63:250,e64:160,e65:15,e66:50,
    e0:80,e1:50,e2:25,e3:25,f0:80,e14:30
  };
  let template=portionTemplates[portionKind(f)];
  if(f.id==='e14')template=[['piece','قطعة طعمية',30]];
  return template.map(([id,label,grams,step],i)=>{
    const base=specific[f.id];
    if(i===0&&specific[f.id])grams=specific[f.id];
    if(id==='half'&&specific[f.id])grams=specific[f.id]/2;
    if(id==='quarter'&&base)grams=base/4;
    if(id==='small'&&base)grams=base*0.75;
    if(id==='large'&&base)grams=base*1.25;
    return {id,label,grams,step:step||0.5};
  });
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
  sheet(f.name,'<form id="portionForm" data-food-index="'+i+'" onsubmit="commitFood(event,'+i+')" oninput="previewPortion()">'+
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
