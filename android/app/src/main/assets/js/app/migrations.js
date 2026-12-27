// Turns any earlier document into the current shape without touching what the user recorded.
const Migrations=(()=>{
  const current=6,uncategorized='uncategorized';
  const previousCategoryNames={grains:'خبز وحبوب',protein:'لحوم وبيض وأسماك',vegetables:'خضروات',dairy:'ألبان',
    sweets:'حلويات وتسالي',fats:'دهون وإضافات',mixed:'أطباق منزلية'};
  const list=(owner,key)=>{if(!Array.isArray(owner[key]))owner[key]=[];return owner[key]};

  const blankDay=()=>({meals:['الفطار','الغداء','العشاء','سناك'].map(name=>({name,items:[]})),activities:[],weight:'',waist:'',water:'',sleep:''});
  function fresh(){
    return {version:2,schema:current,settings:{},foods:Catalogue.foods(),days:{},categories:Catalogue.categories.map(([id,name])=>({id,name})),
      challengeClaims:[],goals:Goals.started(Goals.defaults,Dates.today()),streakPauses:[],travelPeriods:[],goalsSince:Dates.today(),...planning()};
  }
  /** Meals prepared ahead, and the day from which going over a target is followed up. */
  const planning=()=>({mealPlans:[],savedMeals:[],recovery:{since:Dates.today()}});
  /** Structure check for stored and imported documents. */
  function acceptable(x){
    const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v),records=v=>Array.isArray(v)&&v.every(record);
    return record(x)&&record(x.settings)&&records(x.foods)&&record(x.days)&&(!(x.schema>=3)||records(x.categories))&&(!(x.schema>=4)||records(x.goals)&&x.goals.every(g=>Dates.valid(g.start)&&(!g.quit||Dates.valid(g.quit))))&&
      (!(x.schema>=5)||['mealPlans','savedMeals'].every(key=>records(x[key])&&x[key].every(m=>records(m.items)))&&record(x.recovery))&&
      x.foods.every(f=>typeof f.id==='string'&&typeof f.name==='string'&&Number.isFinite(f.cal)&&Number.isFinite(f.p))&&
      Object.values(x.days).every(d=>record(d)&&records(d.meals)&&d.meals.every(m=>records(m.items))&&records(d.activities));
  }
  function normalizeSettings(s){
    if(!s.weight&&s.start)s.weight=s.start;
    for(const key of ['age','weight','height','target','rate','waist'])
      if(s[key]!=null&&s[key]!=='')s[key]=Numbers.parse(s[key]);
    s.rate=s.rate||0.3;s.sex=s.sex||null;
  }
  /** Give every logged item its own nutrition values before the library changes. */
  function freezeItems(state){
    const foods=new Map(state.foods.map(f=>[f.id,f]));
    for(const d of Object.values(state.days))for(const m of d.meals)for(const i of m.items){
      const f=foods.get(i.id);
      if(!i.snapshot)i.snapshot=f?{name:f.name,cal:f.cal,p:f.p}:{name:'صنف محذوف',cal:0,p:0};
    }
  }
  const isAddition=id=>Object.values(Catalogue.additions).some(ids=>ids.includes(id));
  /** Bundled foods of one version. A food the user already has under the same name keeps the user's values. */
  function addFoods(state,added){
    const bundled=new Map(Catalogue.foods().map(f=>[f.id,f])),ids=new Set(state.foods.map(f=>f.id));
    const present=new Set(state.categories.map(c=>c.id)),names=new Set(state.foods.map(f=>FoodLibrary.simplify(f.name)));
    for(const id of added){
      const f=bundled.get(id);
      if(!ids.has(id)&&!names.has(FoodLibrary.simplify(f.name)))state.foods.push({...f,category:present.has(f.category)?f.category:uncategorized});
    }
  }
  function upgradeLibrary(state){
    const legacy=new Map(legacyFoods.map(([id,name,category,values])=>[id,{name,category,values}]));
    const bundled=new Map(Catalogue.foods().map(f=>[f.id,f])),hadCategories=Array.isArray(state.categories);
    if(!hadCategories)state.categories=[];
    const present=new Set(state.categories.map(c=>c.id));
    for(const [id,name] of Catalogue.categories){
      const own=state.categories.find(c=>c.id===id);
      // A bundled section the user deleted stays deleted; only sections new to this version are added.
      if(own){if(own.name===previousCategoryNames[id])own.name=name}
      else if(!hadCategories||['bread','nuts','sandwiches','market','quick'].includes(id)){state.categories.push({id,name});present.add(id)}
    }
    const order=Catalogue.categories.map(([id])=>id),rank=c=>order.includes(c.id)?order.indexOf(c.id):order.length;
    state.categories.sort((a,b)=>rank(a)-rank(b));
    for(const f of state.foods){
      const old=legacy.get(f.id),now=bundled.get(f.id);
      if(old&&now){
        if(!f.category||f.category===old.category)f.category=now.category;
        if(f.name===old.name&&old.values.some(([cal,p])=>cal===f.cal&&p===f.p))Object.assign(f,{name:now.name,cal:now.cal,p:now.p});
      }
      if(!present.has(f.category))f.category=uncategorized;
    }
    const ids=new Set(state.foods.map(f=>f.id));
    for(const f of bundled.values())
      if(!legacy.has(f.id)&&!ids.has(f.id)&&!isAddition(f.id))state.foods.push({...f,category:present.has(f.category)?f.category:uncategorized});
  }
  /** Credits stored on days by the first points version. */
  function convertHabitChecks(state){
    if(state.challengeSchema===1)return;
    for(const [date,d] of Object.entries(state.days))for(const [id,c] of Object.entries(d.habitChecks||{})){
      const xp=Numbers.clamp(Numbers.parse(c?.xp),0,100);
      if(xp)state.challengeClaims.push({id,date,period:'d:'+date,xp});
    }
    state.challengeSchema=1;
  }
  /** Best results under the 2.10 rules, kept as a floor so no record ever shrinks. */
  function legacyRecord(state){
    const credits=k=>state.challengeClaims.filter(c=>c.date===k).reduce((s,c)=>s+Numbers.parse(c.xp),0);
    const achieved=Object.keys(state.days).filter(k=>state.days[k].energyClose&&Streak.assess(state,k).within&&!Journal.sick(state,k)).sort();
    let run=null,previous='',lastRest='',best={count:0,xp:0};
    for(const k of achieved){
      const gap=previous?Dates.range(Dates.shift(previous,1),Dates.shift(k,-1)).filter(d=>!Journal.sick(state,d)):[];
      const rest=gap.length===1&&(!lastRest||gap[0]>=Dates.shift(lastRest,7));
      if(!run||gap.length&&!rest)run={count:0,xp:0};
      else if(rest){run.xp+=credits(gap[0]);lastRest=gap[0]}
      run.count++;run.xp+=40+credits(k);previous=k;
      best={count:Math.max(best.count,run.count),xp:Math.max(best.xp,run.xp)};
    }
    return {count:Math.max(best.count,Numbers.parse(state.widgetSummary?.best)),xp:best.xp,
      totalXp:achieved.length*40+state.challengeClaims.reduce((s,c)=>s+Numbers.parse(c.xp),0)};
  }
  function freezePlans(state){
    for(const [k,d] of Object.entries(state.days)){
      const plan=Dates.valid(k)&&!d.plan&&Journal.computePlan(state,k);
      if(plan)d.plan=d.energyClose?.baseTarget?{...plan,calories:d.energyClose.baseTarget}:plan;
    }
  }
  /** Goals chosen before 2.11, limited to three a day as that version did. */
  function selectGoals(state){
    const known=new Set(Goals.catalogue.map(g=>g.id)),chosen=(state.selectedChallenges||[]).filter(id=>known.has(id));
    const daily=Goals.catalogue.filter(g=>g.period==='daily').map(g=>g.id);
    const mine=chosen.filter(id=>daily.includes(id)),preferred=Goals.defaults.filter(id=>daily.includes(id)&&!mine.includes(id));
    state.selectedChallenges=[...[...mine,...preferred].slice(0,3),...Goals.defaults.filter(id=>!daily.includes(id))];
  }
  /** 2.10 and earlier. */
  function toSchema3(state){
    normalizeSettings(state.settings);freezeItems(state);upgradeLibrary(state);convertHabitChecks(state);
    freezePlans(state);state.legacyRecord=legacyRecord(state);selectGoals(state);
    state.goalsSince=Dates.today();state.version=2;
  }
  /** 2.11: a plain selection becomes goals with a start, and the water target becomes one fixed figure. */
  function toSchema4(state){
    state.goals=Goals.started(state.selectedChallenges,state.goalsSince||Dates.today());
    // Points earned with a personal target below the fixed one are the user's to keep.
    if(state.settings.waterGoal&&Numbers.parse(state.settings.waterGoal)<Goals.waterLitres)
      for(const c of state.challengeClaims)if(c.id==='water')delete c.auto;
    delete state.selectedChallenges;delete state.settings.waterGoal;delete state.savingsFrom;
  }
  /** 2.12: more bundled foods, meal plans and saved meals. */
  function toSchema5(state){
    if(!state.categories.some(c=>c.id==='market')){
      const [id,name]=Catalogue.categories.find(([id])=>id==='market'),after=state.categories.findIndex(c=>c.id==='sandwiches');
      state.categories.splice(after<0?state.categories.length:after+1,0,{id,name});
    }
    const peas=Catalogue.foods().find(f=>f.id==='e42');
    for(const f of state.foods)if(f.id==='e42'&&f.name==='بسلة بالجزر'&&f.cal===peas.cal&&f.p===peas.p)f.name=peas.name;
    addFoods(state,Catalogue.additions[5]);
    Object.assign(state,{...planning(),...state});
  }
  function upgrade(input){
    const state=structuredClone(input),from=state.schema||0;
    for(const key of ['challengeClaims','streakPauses','travelPeriods'])list(state,key);
    if(from<4)list(state,'selectedChallenges');
    if(from<3)toSchema3(state);
    if(from<4)toSchema4(state);
    if(from<5)toSchema5(state);
    // 2.13: a second set of bundled foods, and plans know their day.
    if(from<6){addFoods(state,Catalogue.additions[6]);for(const p of state.mealPlans)p.date=p.date||Dates.today()}
    state.schema=Math.max(from,current);
    return state;
  }
  return {uncategorized,blankDay,fresh,acceptable,upgrade,needed:state=>!(state.schema>=current)};
})();
