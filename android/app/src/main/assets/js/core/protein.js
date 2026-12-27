// Where a day's protein came from, and which foods could complete it.
const Protein=(()=>{
  const ideas=['f15','f18','e24','f13','x65','f12','e33','e15','x64','n12','x167','e27','f24','x76'];
  /** Foods of a day with the same food added up, richest in protein first. */
  function sources(day){
    const found=new Map();
    for(const meal of day?.meals||[])for(const i of meal.items){
      const grams=Numbers.parse(i.g),name=i.snapshot?.name||'صنف',row=found.get(name)||{name,grams:0,protein:0,calories:0};
      row.grams+=grams;row.protein+=grams*Numbers.parse(i.snapshot?.p)/100;row.calories+=grams*Numbers.parse(i.snapshot?.cal)/100;found.set(name,row);
    }
    const rows=[...found.values()].sort((a,b)=>b.protein-a.protein),total=rows.reduce((s,r)=>s+r.protein,0);
    return rows.map(r=>({...r,share:total?r.protein/total:0}));
  }
  /** Portions that help with the rest and fit in the calories left. unitsOf gives a food's household units. */
  function suggestions(foods,missing,caloriesLeft,unitsOf,count=4){
    if(missing<5)return [];
    return ideas.map(id=>foods.find(f=>f.id===id)).filter(Boolean).map(food=>{
      const unit=unitsOf(food)[0],grams=unit.id==='grams'?100:unit.grams;
      return {food,label:unit.id==='grams'?'100 جم':unit.label,grams,protein:grams*food.p/100,calories:grams*food.cal/100};
    }).filter(s=>s.protein>=5&&s.calories<=caloriesLeft).sort((a,b)=>Math.min(b.protein,missing)-Math.min(a.protein,missing)||a.calories-b.calories).slice(0,count);
  }
  return {sources,suggestions};
})();
