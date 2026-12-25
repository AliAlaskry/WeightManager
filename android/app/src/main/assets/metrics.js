// Calculation layer. Inputs are plain values; rendering and persistence live elsewhere.
const speeds={slow:3,normal:4.5,fast:5.5};
const paceOptions=[['slow','هادئ · 3 كم/س'],['normal','متوسط · 4.5 كم/س'],['fast','سريع · 5.5 كم/س']];
function movementValues(amount,mode,pace,weight,type='walk'){
  const speed=speeds[pace]||4.5,minutes=mode==='distance'?amount/speed*60:amount;
  const distance=mode==='distance'?amount:minutes*speed/60;
  const mets={resistance:3.5,home:3,cycle:4};
  const burn=type==='walk'?WM.walk(minutes,weight,pace):Math.max(0,minutes)*weight*((mets[type]||3)-1)*3.5/200;
  return {minutes,distance:type==='walk'?distance:0,burn};
}
function activityValues(a,fallbackWeight){
  const weight=n(a.weight)||n(fallbackWeight);
  if(a.type==='walk'||a.mode)return movementValues(n(a.amount),a.mode,a.pace,weight,a.type);
  return {minutes:n(a.minutes),distance:0,burn:Math.max(0,(types[a.type]||3)-1)*3.5*weight/200*n(a.minutes)};
}
function activityLabel(type){return ({walk:'مشي',resistance:'مقاومة',home:'حركة منزلية',cycle:'دراجة'})[type]||type}
function computeEnergy(intake,moves,planValues){
  const exercise=moves.reduce((s,x)=>s+x.burn,0),minutes=moves.reduce((s,x)=>s+x.minutes,0),km=moves.reduce((s,x)=>s+x.distance,0);
  const base=planValues.bmr*1.2,expenditure=base+exercise,adjusted=planValues.calories+exercise;
  return {...intake,exercise,minutes,km,base,expenditure,target:planValues.calories,adjusted,
    remaining:adjusted-intake.calories,balance:intake.calories-expenditure,proteinTarget:planValues.protein};
}
function dailyNumbers(d){return computeEnergy(total(d),d.activities.map(a=>activityValues(a,latest())),plan())}
function eventsFor(d){
  const events=[];
  for(const m of d.meals)for(const i of m.items){const f=i.snapshot||food(i.id);
    if(f)events.push({at:i.at||'',label:m.name+' · '+f.name,kind:'food',cal:n(i.g)*n(f.cal)/100})}
  for(const a of d.activities)events.push({at:a.at||'',label:activityLabel(a.type),kind:'move',cal:activityValues(a,latest()).burn});
  return events.sort((a,b)=>a.at.localeCompare(b.at));
}
