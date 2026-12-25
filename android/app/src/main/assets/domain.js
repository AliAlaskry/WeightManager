// Pure calculation and migration layer for WeightManager V2.
const mealTypes = Object.freeze(['الفطار','الغداء','العشاء','سناك']);
function migrate(old) {
  const s=structuredClone(old);
  s.version=2;
  s.settings={...s.settings, rate: s.settings.rate??0.3, goalMode:s.settings.goalMode??'both', sex:s.settings.sex??null, activity:s.settings.activity??1.2};
  const foods=new Map(s.foods.map(f=>[f.id,f]));
  for(const d of Object.values(s.days)) for(const m of d.meals) for(const i of m.items){
    const f=foods.get(i.id);
    if(!i.snapshot && f) i.snapshot={name:f.name,cal:f.cal,p:f.p};
  }
  return s;
}
function totals(day) {
  let calories=0,protein=0,unknown=0;
  for(const m of day?.meals??[]) for(const i of m.items){
    if(!i.snapshot){unknown++;continue;}
    calories+=i.g*i.snapshot.cal/100;
    protein+=i.g*i.snapshot.p/100;
  }
  return {calories,protein,unknown,minutes:(day?.activities??[]).reduce((n,a)=>n+Number(a.minutes||0),0)};
}
function plan({weight,height,age,sex,activity=1.2,rate=0.3,target}) {
  if(![weight,height,age,activity,rate].every(Number.isFinite)||weight<=0||height<=0||age<18||!['male','female'].includes(sex)||rate<=0||rate>Math.min(0.75,weight*0.01)) return null;
  const bmr=10*weight+6.25*height-5*age+(sex==='male'?5:-161);
  const tdee=bmr*activity;
  const floor=sex==='male'?1500:1200;
  const maintenance=target!=null&&weight<=target;
  const calories=Math.round(Math.max(floor,tdee-(maintenance?0:rate*7700/7))/10)*10;
  return {bmr,tdee,calories,protein:Math.round(1.3*Math.min(weight,25*(height/100)**2)),estimatedRate:Math.max(0,(tdee-calories)*7/7700),maintenance};
}
function weightTrend(days) {
  const readings=Object.entries(days).filter(([,d])=>Number(d.weight)>0).sort(([a],[b])=>a.localeCompare(b));
  return readings.map(([date,d],i)=>{const cutoff=new Date(date+'T00:00:00Z');cutoff.setUTCDate(cutoff.getUTCDate()-6);const window=readings.slice(0,i+1).filter(([k])=>k>=cutoff.toISOString().slice(0,10));return {date,weight:Number(d.weight),average:window.reduce((n,[,x])=>n+Number(x.weight),0)/window.length};});
}
function walk(minutes,weight,pace='normal'){
  const met={slow:2.8,normal:3.5,fast:4.3}[pace]??3.5;
  return Math.max(0,minutes)*Math.max(0,weight)*(met-1)*3.5/200;
}

window.WM={migrate,totals,plan,weightTrend,walk};