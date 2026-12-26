// Extra burn of movement above resting, from MET values.
const Movement=(()=>{
  const paces={slow:{label:'هادئ',speed:3,met:2.8},normal:{label:'متوسط',speed:4.5,met:3.5},fast:{label:'سريع',speed:5.5,met:4.3}};
  const types={walk:{label:'مشي'},home:{label:'تمارين منزلية',met:3},resistance:{label:'مقاومة',met:3.5},cycle:{label:'دراجة',met:4}};
  // Activity names stored by the original PWA.
  const legacyMets={'مشي خفيف':2.8,'مشي متوسط':3.5,'مشي سريع':4.3,'تمارين مقاومة':3.5,'دراجة خفيفة':4,
    'تمارين منزلية خفيفة':3,'نشاط آخر خفيف':2.5,'نشاط آخر متوسط':4};
  const burn=(minutes,weight,met)=>Math.max(0,minutes)*Math.max(0,weight)*(met-1)*3.5/200;

  /** Minutes, kilometres and extra kcal of one entry. */
  function measure(entry,weight){
    const kg=Numbers.parse(entry.weight)||weight;
    if(entry.type==='walk'){
      const pace=paces[entry.pace]||paces.normal,amount=Numbers.parse(entry.amount??entry.minutes);
      const minutes=entry.mode==='distance'?amount/pace.speed*60:amount;
      return {minutes,distance:minutes*pace.speed/60,burn:burn(minutes,kg,pace.met)};
    }
    const minutes=Numbers.parse(entry.amount??entry.minutes);
    return {minutes,distance:0,burn:burn(minutes,kg,types[entry.type]?.met||legacyMets[entry.type]||3)};
  }
  const isWalk=entry=>entry.type==='walk'||String(entry.type).startsWith('مشي');
  const label=type=>types[type]?.label||type;
  return {paces,types,measure,isWalk,label};
})();
