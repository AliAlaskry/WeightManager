// Logging movement, water, sleep and measurements.
const ActivityLog=(()=>{
  const state=()=>Session.state,date=()=>Router.view.date,day=()=>state().days[date()];
  const entry=data=>({type:data.type,mode:data.type==='walk'?data.mode:'time',amount:Numbers.parse(data.amount),pace:data.pace,weight:Journal.weightAt(state(),date())});
  function openMove(i=-1){
    const a=typeof i==='number'&&i>=0?day().activities[i]:null,types=Object.entries(Movement.types).map(([k,v])=>[k,v.label]);
    if(a&&!Movement.types[a.type])types.push([a.type,a.type]);
    Overlay.sheet(a?'تعديل الحركة':'تسجيل حركة',html`<form id="move" ${Actions.submit('saveMove',a?i:-1)} ${Actions.input('previewMove')}>
      ${Fields.select('type','النشاط',types,a?.type||'walk')}<div data-walk>${Fields.select('mode','سجّل بـ',[['time','الدقائق'],['distance','الكيلومترات']],a?.mode||'time')}
      ${Fields.select('pace','السرعة',Object.entries(Movement.paces).map(([k,v])=>[k,v.label+' · '+v.speed+' كم/س']),a?.pace||'normal')}</div>
      ${Fields.number('amount','الدقائق أو الكيلومترات',a?.amount??a?.minutes??10,{min:0.1,max:600,step:0.1,required:true})}
      <p class="preview" id="movePreview" role="status"></p><button>${a?'حفظ التعديل':'تسجيل'}</button></form>`);
    previewMove();
  }
  function previewMove(){
    const form=document.querySelector('#move'),data=Object.fromEntries(new FormData(form)),v=Movement.measure(entry(data),Journal.weightAt(state(),date()));
    form.querySelector('[data-walk]').hidden=data.type!=='walk';
    document.querySelector('#movePreview').textContent='حرق تقديري '+Numbers.whole(v.burn)+' سعرة · '+Numbers.whole(v.minutes)+' دقيقة'+(v.distance?' · '+Numbers.decimal(v.distance)+' كم':'');
  }
  function saveMove(i,data){
    const a={...entry(data),at:day()?.activities[i]?.at||Portions.stamp(date())},v=Movement.measure(a,a.weight);
    a.minutes=v.minutes;a.distance=v.distance;
    Changes.day(date(),d=>{if(i>=0)d.activities[i]=a;else d.activities.push(a)},'حركة رائعة · حرق '+Numbers.whole(v.burn)+' سعرة');
  }
  const measures={weight:{label:'الوزن (كجم)',title:'وزن اليوم',max:350},waist:{label:'الخصر (سم)',title:'مقاس الخصر',max:250}};
  function openMeasure(field){
    const m=measures[field],last=Journal.readings(state(),field).filter(r=>r.date<=date()).at(-1)?.weight||state().settings[field]||'';
    Overlay.sheet(m.title+(date()===Dates.today()?'':' · '+Dates.label(date())),html`<form ${Actions.submit('saveMeasure',field)}>${Fields.number('value',m.label,day()?.[field]||'',{min:30,max:m.max,step:0.1,required:true,placeholder:last,hint:last?'آخر قيمة '+last:''})}<button>حفظ</button></form>`);
    document.querySelector('#sheet input').focus();
  }
  function amountSheet(title,action,label,value,max){
    Overlay.sheet(title,html`<form ${Actions.submit(action)}>${Fields.number('value',label,value||'',{min:0,max,step:0.01,required:true})}<button>حفظ</button></form>`);
    document.querySelector('#sheet input').focus();
  }
  function weightMessage(value){
    const previous=Journal.readings(state()).filter(r=>r.date<date()).at(-1)?.weight;
    if(!previous)return 'تم تسجيل وزنك';
    const change=value-previous;
    return change<0?'أحسنت، '+Numbers.decimal(-change)+' كجم أقل من آخر مرة':'تم التسجيل. الميزان يتذبذب، والاتجاه هو الأهم';
  }
  function addWater(amount){
    const next=Math.round((Numbers.parse(day()?.water)+amount)*100)/100;
    if(next<0||next>15){Overlay.notice('راجع كمية الماء');return false}
    return Changes.day(date(),d=>{d.water=next},'الماء '+Numbers.quantity(next)+' لتر');
  }
  const walk=(minutes,pace='normal')=>saveMove(-1,{type:'walk',mode:'time',pace,amount:minutes});
  Actions.register({openMove,previewMove,saveMove,addWater,openMeasure,
    quickWalk:minutes=>walk(minutes),
    removeMove:i=>Changes.day(date(),d=>{d.activities.splice(i,1)},'تم حذف الحركة'),
    clearMoves:()=>Overlay.confirm('تأكيد الحذف','حذف كل حركة هذا اليوم؟ يمكنك التراجع مباشرة بعدها.','حذف',Actions.tap('clearMovesNow')),
    clearMovesNow:()=>Changes.day(date(),d=>{d.activities=[]},'تم حذف الحركة'),
    saveMeasure(field,data){const value=Numbers.parse(data.value),message=field==='weight'?weightMessage(value):'تم حفظ المقاس';
      Changes.day(date(),d=>{d[field]=value},message,{weightChanged:field==='weight'})},
    openWater:()=>amountSheet('الماء اليوم','saveWater','الإجمالي باللتر',day()?.water,15),saveWater:data=>Changes.day(date(),d=>{d.water=Numbers.parse(data.value)},'تم تحديث الماء'),
    openSleep:()=>amountSheet('النوم','saveSleep','ساعات النوم',day()?.sleep,24),saveSleep:data=>Changes.day(date(),d=>{d.sleep=Numbers.parse(data.value)},'تم تسجيل النوم'),
    setSleep:hours=>Changes.day(date(),d=>{d.sleep=hours},'تم تسجيل النوم')});
  return {openMove,openMeasure,addWater,walk};
})();
