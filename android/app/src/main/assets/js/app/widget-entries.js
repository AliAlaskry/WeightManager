// One-tap entries made on the widget while the app was closed. Android keeps them until the document that includes them is saved.
const WidgetEntries=(()=>{
  const cup=0.25,maxWater=15,walkMinutes=10;
  const walk=weight=>({type:'walk',mode:'time',amount:walkMinutes,pace:'normal',weight});
  const kinds={
    water(day){day.water=Math.min(maxWater,Math.round((Numbers.parse(day.water)+cup)*100)/100)},
    walk(day,entry,weight){const a=walk(weight),{minutes,distance}=Movement.measure(a,weight);day.activities.push({...a,at:entry.at,minutes,distance})}
  };
  /** Add entries to their days. Returns the days touched. */
  function apply(state,entries,dayOf){
    const touched=new Set();
    for(const entry of entries)if(kinds[entry.kind]&&Dates.valid(entry.date)){
      kinds[entry.kind](dayOf(entry.date),entry,Journal.weightAt(state,entry.date));touched.add(entry.date);
    }
    return [...touched].sort();
  }
  /** Burn one more walk would add to a day, for the widget to show at once. */
  const walkGain=(state,k)=>{const weight=Journal.weightAt(state,k);return Math.max(0,Movement.measure(walk(weight),weight).burn-Journal.energy(state,k).travel)};
  return {apply,walkGain};
})();
