// Destructive actions are scoped to the selected day and can be undone immediately.
let bulkUndo=null;
function requestBulk(kind,index=-1){
  const d=state.days[selected];if(!d)return;
  const labels={meals:'كل الوجبات وأصنافها',snacks:'كل وجبات السناك وأصنافها',
    items:'كل أصناف '+(d.meals[index]?.name||'الوجبة'),moves:'كل الحركات'};
  if(!labels[kind])return;
  sheet('تأكيد الحذف','<p>سيتم حذف '+esc(labels[kind])+' من يوم '+esc(selected)+' فقط.</p><div class="actions">'+
    btn('إلغاء','closeSheet()')+btn('تأكيد الحذف',"applyBulk('"+kind+"',"+index+")",'dangerButton')+'</div>');
}
function applyBulk(kind,index=-1){
  const d=state.days[selected];if(!d)return;
  const before=JSON.stringify(d);
  if(kind==='meals')d.meals=[];
  else if(kind==='snacks')d.meals=d.meals.filter(m=>!(/سناك|وجبة خفيفة/.test(m.name)));
  else if(kind==='items'&&d.meals[index])d.meals[index].items=[];
  else if(kind==='moves')d.activities=[];
  else return;
  const after=JSON.stringify(d);if(before===after){closeSheet();notice('لا توجد سجلات للحذف');return}
  bulkUndo={date:selected,before,after};
  if(save()){expanded.clear();render();showBulkUndo()}
}
function showBulkUndo(){
  document.querySelector('.undoBar')?.remove();
  const bar=document.createElement('div');bar.className='undoBar';bar.setAttribute('role','status');
  bar.innerHTML='<span>تم الحذف</span>'+btn('تراجع','undoBulk()','quiet');
  document.body.append(bar);setTimeout(()=>bar.remove(),8000);
}
function undoBulk(){
  if(!bulkUndo)return;const {date,before,after}=bulkUndo;
  if(JSON.stringify(state.days[date])!==after){notice('تغير سجل اليوم، تعذر التراجع');return}
  state.days[date]=JSON.parse(before);bulkUndo=null;
  document.querySelector('.undoBar')?.remove();if(save()){render();notice('تم استرجاع السجلات')}
}
