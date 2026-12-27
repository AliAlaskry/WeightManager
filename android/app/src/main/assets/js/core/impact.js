// What eating something would do to a day, before it is logged.
const Impact=(()=>{
  const total=items=>items.reduce((sum,i)=>({calories:sum.calories+i.grams*i.food.cal/100,protein:sum.protein+i.grams*i.food.p/100}),{calories:0,protein:0});
  /**
   * level: 'inside' the target, 'near' it (still counted as inside), 'slower' (above the target, below the burn) or 'gain'.
   * netKg is the end-of-day effect on weight if nothing else is eaten. monthlyKg repeats the day; null while little is logged.
   */
  function of(state,k,added,replaced={calories:0,protein:0}){
    const e=Journal.energy(state,k),before={eaten:e.eaten-replaced.calories,protein:e.protein-replaced.protein};
    const eaten=before.eaten+added.calories,over=eaten-e.target,surplus=eaten-e.burn;
    const level=surplus>0&&over>0?'gain':over<=0?'inside':eaten<=e.target*(1+Streak.rules.tolerance)?'near':'slower';
    return {level,over:Math.max(0,over),surplus:Math.max(0,surplus),added,
      remainingBefore:e.target-before.eaten,remaining:e.target-eaten,
      proteinBefore:before.protein,protein:before.protein+added.protein,proteinTarget:e.proteinTarget,
      netKg:surplus/Body.kcalPerKg,addedKg:added.calories/Body.kcalPerKg,
      monthlyKg:eaten>=e.baseTarget*Streak.rules.lowShare?surplus*30/Body.kcalPerKg:null};
  }
  /** Lighter versions of common foods, by bundled id. */
  const swaps={f35:'n5',e90:'n83',e25:'f25',e26:'f24',e13:'f12',e45:'e46',e29:'f15',e34:'e33',e36:'f18',n80:'e92',e73:'x225',x152:'f9',x233:'x232'};
  /**
   * One change that brings a list of {food, grams} back under the target: a lighter food or half the portion.
   * The smallest change that is enough wins, otherwise the one that saves most.
   */
  function lighter(items,over,foods){
    const options=[];
    items.forEach((item,index)=>{
      const calories=item.grams*item.food.cal/100;
      if(calories<60)return;
      const other=foods.find(f=>f.id===swaps[item.food.id]);
      if(other&&other.cal<item.food.cal)options.push({kind:'swap',index,food:other,saves:item.grams*(item.food.cal-other.cal)/100});
      // Halving a lean protein costs more fullness than it saves.
      if(item.food.p*4<item.food.cal*0.5)options.push({kind:'half',index,saves:calories/2});
    });
    const enough=options.filter(o=>o.saves>=over).sort((a,b)=>a.saves-b.saves),most=options.sort((a,b)=>b.saves-a.saves);
    return enough[0]||most[0]||null;
  }
  return {total,of,lighter};
})();
