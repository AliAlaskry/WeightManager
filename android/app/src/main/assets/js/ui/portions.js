// Household units of a food, and the sheet that customises them.
const Portions=(()=>{
  const grams={id:'grams',label:'جرام',grams:1,step:10};
  function unitsFor(food){
    const own=food.units?.length?food.units:Catalogue.defaultUnits(food);
    return [...own.filter(u=>u.id!=='grams'&&Numbers.parse(u.grams)>0).map(u=>({...u,step:u.step||0.5})),grams];
  }
  const startQuantity=unit=>['grams','ml'].includes(unit.id)?100:1;
  function stamp(k){const now=new Date();return k+'T'+now.toTimeString().slice(0,8)+'.'+String(now.getMilliseconds()).padStart(3,'0')}
  const weigh=(unit,quantity)=>Math.round(unit.grams*quantity*100)/100;
  /** A logged item: its weight, the unit it was measured with, and the nutrition values of that moment. */
  function item(food,unit,quantity,k,old=null){
    const entry={id:food.id,g:weigh(unit,quantity),at:old?.at||stamp(k),snapshot:old?.id===food.id?old.snapshot:{name:food.name,cal:food.cal,p:food.p}};
    if(unit.id!=='grams')entry.portion={unit:unit.id,label:unit.label,quantity};
    return entry;
  }
  const newId=()=>'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  const find=id=>Session.state.foods.find(f=>f.id===id);
  let rows=0;
  const row=u=>html`<div class="unitRow" data-id="${u.id}" data-step="${u.step||0.5}">${Fields.text('label'+(++rows),'الوحدة',u.label,40)}
    ${Fields.number('grams'+rows,'وزنها بالجرام',u.grams,{min:1,max:5000,step:'any',required:true})}<button type="button" class="round quiet" aria-label="إزالة" ${Actions.tap('removeUnit')}>×</button></div>`;
  function edit(id){
    const food=find(id);if(!food)return;
    Overlay.sheet('وحدات '+food.name,html`<p class="muted">الأوزان تقريبية. عدّلها حسب الحجم عندك.</p><form ${Actions.submit('saveUnits',id)}>
      <div id="units">${unitsFor(food).slice(0,-1).map(row)}</div><div class="row">${Ui.button('+ وحدة',Actions.tap('addUnit'),'soft small')}${Ui.button('الافتراضي',Actions.tap('resetUnits',id),'quiet small')}</div>
      <button>حفظ الوحدات</button></form>`);
  }
  Actions.register({editUnits:edit,removeUnit:el=>el.closest('.unitRow').remove(),
    addUnit:()=>document.querySelector('#units').insertAdjacentHTML('beforeend',render(row({id:'u'+Date.now().toString(36),label:'',grams:''}))),
    resetUnits:id=>Changes.document(()=>{const f=find(id);delete f.units;delete f.lastUnit},'رجعت الوحدات الافتراضية'),
    saveUnits(id,data,form){
      const units=[...form.querySelectorAll('.unitRow')].map(el=>{const [label,weight]=el.querySelectorAll('input');
        return {id:el.dataset.id,label:label.value.trim(),grams:Numbers.parse(weight.value),step:Number(el.dataset.step)}});
      if(new Set(units.map(u=>u.label)).size<units.length){Overlay.notice('لا تكرر اسم الوحدة');return}
      Changes.document(()=>{const f=find(id);if(units.length)f.units=units;else delete f.units;delete f.lastUnit},'تم حفظ الوحدات');
    }});
  return {unitsFor,startQuantity,stamp,weigh,item,newId};
})();
