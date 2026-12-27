// Everything around choosing food: importing foods, effect before eating, protein, getting back to the target, plans and the loss rate.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {boot,journal}=require('./harness.cjs');
const today='2026-12-26',near=(value,expected,by=0.01)=>assert.ok(Math.abs(value-expected)<by,value+' ≉ '+expected);
const parse=(app,text)=>{app.run('var text='+JSON.stringify(text));return app.json('FoodImport.parse(text,Session.state)')};
const statuses=r=>r.rows.map(x=>x.status);

test('import: a full line gives name, values, section and units',()=>{
  const app=journal([1900]),{rows:[r],problem}=parse(app,'جلاش بالسبانخ، 240، 8.5، أكل مطبوخ، قطعة=١٢٠، صينية=900 جم');
  assert.equal(problem,'');assert.equal(r.status,'error','unknown section is told, not guessed');assert.match(r.error,/أكل مطبوخ/);
  const name=app.run("Session.state.categories.find(c=>c.id==='mixed').name"),row=parse(app,`جلاش بالسبانخ، 240 سعرة، 8.5 جم، ${name}، قطعة=١٢٠، صينية=900 جم`).rows[0];
  assert.deepEqual([row.status,row.name,row.cal,row.p,row.category],['new','جلاش بالسبانخ',240,8.5,'mixed']);assert.deepEqual(row.units.map(u=>[u.label,u.grams]),[['قطعة',120],['صينية',900]]);
});
test('import: every separator, blank lines, comments and code fences',()=>{
  const app=journal([1900]);for(const sep of ['،',',',';','؛','|','\t'])assert.deepEqual(statuses(parse(app,['صنف أ','100','5'].join(sep))),['new'],sep);
  assert.deepEqual(statuses(parse(app,'```\n# ملاحظة\nصنف أ، 100، 5\n\nصنف ب، 200، 10\n```')),['new','new']);
});
test('import: values of a serving become values per 100 g',()=>{
  const app=journal([1900]),r=parse(app,'بسكويت كذا، 142، 2، لكل=30').rows[0];assert.deepEqual([r.cal,r.p,r.status],[473.3,6.67,'new']);
  for(const bad of ['0','abc','9000'])assert.equal(parse(app,'صنف، 100، 2، لكل='+bad).rows[0].status,'error',bad);
});
test('import: wrong lines say why and never stop the others',()=>{
  const app=journal([1900]),r=parse(app,['سليم، 100، 5','بلا أرقام','ناقص، 100','مستحيل، 50، 40','فاصلة، 4,5، 100','سليم، 120، 5','وحدة، 100، 5، طبق=0','وحدتان، 100، 5، طبق=100، طبق=200','250، 11'].join('\n'));
  assert.deepEqual(statuses(r),['new',...Array(8).fill('error')]);for(const x of r.rows.slice(1))assert.ok(x.error.length>5,x.name);assert.deepEqual(r.rows.map(x=>x.line),[1,2,3,4,5,6,7,8,9]);
  assert.match(r.rows[5].error,/مكرر/);assert.match(parse(app,'').problem,/اكتب/);assert.match(parse(app,'[{').problem,/JSON/);assert.match(parse(app,Array.from({length:501},(_,i)=>'ص'+i+'، 100، 5').join('\n')).problem,/500/);
});
test('import: JSON in English or Arabic, as a list or an object',()=>{
  const app=journal([1900]),unit={'قطعة':50};
  for(const doc of [[{name:'س',cal:100,p:5,category:'mixed',units:unit}],{foods:[{name:'س',calories:'100',protein:'5',section:'mixed',units:[{label:'قطعة',grams:50}]}]},{'الأصناف':[{'الاسم':'س','السعرات':100,'البروتين':5,'القسم':'mixed','الوحدات':unit}]},{name:'س',kcal:50,protein:2.5,per:50,category:'mixed',units:[['قطعة',50]]}]){
    const r=parse(app,JSON.stringify(doc)).rows[0];assert.deepEqual([r.status,r.cal,r.p,r.category,r.units[0].grams],['new',100,5,'mixed',50],JSON.stringify(doc))}
  assert.deepEqual(statuses(parse(app,'[null,5,[],{"name":{}}]')),['error','error','error','error']);
});
test('import: saving adds new foods, updates by name, and leaves the log alone',()=>{
  const app=journal([1900]);app.run("Session.day(Dates.today()).meals[0].items=[{id:'e9',g:100,snapshot:{name:'كشري',cal:161,p:5}}];Session.commit()");
  const e9=app.json("Session.state.foods.find(f=>f.id==='e9')"),before=app.json('Session.state.days'),count=app.run('Session.state.foods.length');
  const r=parse(app,`${e9.name}، 170، 6\nصنف بلا قسم، 100، 5\nفول مدمس، ${app.run("Session.state.foods.find(f=>f.name==='فول مدمس')?.cal")??1}، ${app.run("Session.state.foods.find(f=>f.name==='فول مدمس')?.p")??1}`);
  assert.equal(r.rows[0].status,'update');assert.deepEqual(r.rows[0].before,{cal:e9.cal,p:e9.p});
  app.run("var n=0;FoodImport.apply(Session.state,FoodImport.parse(text,Session.state).rows,'sweets',()=>'new'+n++);Session.commit()");
  assert.equal(app.run("Session.state.foods.find(f=>f.id==='e9').cal"),170);assert.equal(app.run("Session.state.foods.find(f=>f.id==='new0').category"),'sweets');assert.ok(app.run('Session.state.foods.length')<=count+2);assert.deepEqual(app.json('Session.state.days').length,before.length);assert.deepEqual(app.json('Session.state.days')[today].meals,before[today].meals);
});
test('import: a known food takes only what is written and keeps the rest',()=>{
  const app=journal([1900]),apply=text=>{const r=parse(app,text).rows[0];app.run("FoodImport.apply(Session.state,FoodImport.parse(text,Session.state).rows,'sweets',()=>'n')");return [r.status,app.json("(f=>({...f,units:f.units&&f.units.map(u=>[u.label,u.grams])}))(Session.state.foods.find(f=>f.id==='e0'))")]};
  const start=app.json("Session.state.foods.find(f=>f.id==='e0')");let [status,f]=apply('عيش بلدى، 260');assert.deepEqual([status,f.cal,f.p,f.category],['update',260,start.p,start.category]);
  [status,f]=apply('عيش بلدي، رغيف=95، لقمة=15');assert.equal(status,'update');assert.deepEqual([f.cal,f.p],[260,start.p]);assert.deepEqual(f.units,[['رغيف',95],['نصف رغيف',45],['ربع رغيف',22.5],['لقمة',15]]);assert.equal(new Set(app.json("Session.state.foods.find(f=>f.id==='e0').units.map(u=>u.id)")).size,4);
  assert.equal(apply('عيش بلدي، رغيف=95')[0],'same');assert.equal(apply('عيش بلدي، 260')[0],'same');assert.equal(apply('عيش بلدي')[0],'error');assert.equal(app.run("Session.state.foods.filter(f=>FoodLibrary.simplify(f.name)==='عيش بلدي').length"),1,'never twice');
  assert.equal(parse(app,'صنف غير موجود، 100').rows[0].status,'error','a new food needs both values');
});

test('search: spelling variants, every word, favourites first',()=>{
  const app=journal([1900]),find=q=>app.json(`FoodLibrary.search(Session.state.foods,'${q}').map(f=>f.name)`);
  assert.ok(find('بسله باللحمه').includes('بسلة باللحمة'));assert.ok(find('جلاش').length>=3);assert.deepEqual(find('زززز'),[]);
  const last=find('عيش').at(-1);app.run(`Session.state.foods.find(f=>f.name==='${last}').favourite=true`);assert.equal(find('عيش')[0],last);
});
test('foods: the requested dishes and shop products are there, with ingredients for calculated ones',()=>{
  const app=boot(),names=new Set(app.json('Catalogue.foods().map(f=>f.name)'));
  for(const n of ['بسلة مطبوخة بالصلصة بدون جزر','بسلة بالجزر مطبوخة بالصلصة','بسلة باللحمة','جلاش باللحمة المفرومة','جلاش بالجبنة','تورلي بالخضار','قلقاس بالخضرة','ممبار محشي محمر','زبادي يوناني سادة','نودلز سريعة جافة','كورن فليكس سادة','لانشون سادة','بار بروتين'])assert.ok(names.has(n),n);
  const peas=app.json("Catalogue.ingredients(Catalogue.foods().find(f=>f.id==='x115'))");assert.ok(!peas.parts.some(([n])=>n.includes('جزر')));assert.equal(peas.makes,780);
  assert.ok(names.has('كيكة شوكولاتة سادة'));assert.ok(app.run('dishRows.length')>=200);assert.ok([...app.json('extraFoodRows'),...app.json('dishRows')].every(r=>r[5]&&(r[7]===null||app.run(`'${r[7]}' in portionSets`))));
});

const impact=(app,cal,p=0)=>app.json(`Impact.of(Session.state,Dates.today(),{calories:${cal},protein:${p}})`);
test('effect: inside, just over, slower loss, then gain',()=>{
  const app=journal([1000]),burn=app.run('Journal.energy(Session.state,Dates.today()).burn');near(burn,2427,1);
  const at=eaten=>impact(app,eaten-1000);
  assert.deepEqual([at(2100).level,at(2101).level,at(2205).level,at(2206).level,at(2420).level,at(2500).level],['inside','near','near','slower','slower','gain']);
  assert.equal(at(2300).over,200);assert.equal(at(2300).surplus,0);assert.ok(at(2300).netKg<0,'still losing');const gain=at(2727);near(gain.surplus,300,1);near(gain.netKg,0.039,0.001);near(gain.monthlyKg,1.17,0.02);
  assert.equal(at(1200).monthlyKg,null,'an unfinished day is not projected');assert.equal(at(1500).remainingBefore,1100);assert.equal(at(1500).remaining,600);
});
test('effect: editing a portion replaces the old one',()=>{
  const app=journal([1900]),i=app.json('Impact.of(Session.state,Dates.today(),{calories:500,protein:20},{calories:950,protein:30})');near(i.remaining,650,1);near(i.protein,50,.1);
});
test('lighter: the smallest change that is enough, never less lean protein',()=>{
  const app=boot(),run=(items,over)=>app.json(`(foods=>Impact.lighter(${JSON.stringify(items)}.map(([id,grams])=>({food:foods.find(f=>f.id===id),grams})),${over},foods))(Catalogue.foods())`);
  const fries=run([['f35',200],['f15',200]],100);assert.ok(['swap','half'].includes(fries.kind)&&fries.index===0&&fries.saves>=100);
  assert.equal(run([['f15',150]],100),null,'chicken breast stays');const best=run([['f35',100]],5000);assert.ok(best.saves>0,'most possible when nothing is enough');
  for(const [a,b] of Object.entries({f35:'n5',e90:'n83',e25:'f25',e26:'f24',e13:'f12',e45:'e46',e29:'f15',e34:'e33',e36:'f18',e73:'x225',x152:'f9'}))assert.ok(app.run(`(m=>m.get('${a}').cal>m.get('${b}').cal)(new Map(Catalogue.foods().map(f=>[f.id,f])))`),a+' → '+b);
});

test('protein: sources add up, are merged and sorted',()=>{
  const app=journal([null]);app.run("(d=>{d.meals[0].items=[{id:'a',g:100,snapshot:{name:'بيض',cal:150,p:12}},{id:'b',g:200,snapshot:{name:'فول',cal:110,p:8}}];d.meals[2].items=[{id:'a',g:50,snapshot:{name:'بيض',cal:150,p:12}}]})(Session.day(Dates.today()));Session.commit()");
  const s=app.json('Protein.sources(Session.state.days[Dates.today()])');assert.deepEqual(s.map(x=>[x.name,x.grams,x.protein]),[['بيض',150,18],['فول',200,16]]);near(s.reduce((t,x)=>t+x.share,0),1);assert.deepEqual(app.json('Protein.sources(undefined)'),[]);
});
test('protein: suggestions fit the calories left',()=>{
  const app=boot(),ideas=(missing,left)=>app.json(`Protein.suggestions(Catalogue.foods(),${missing},${left},f=>[...Catalogue.defaultUnits(f),{id:'grams',grams:1}])`);
  const list=ideas(40,300);assert.ok(list.length>1&&list.every(s=>s.calories<=300&&s.protein>=5));assert.deepEqual(ideas(3,500),[]);assert.deepEqual(ideas(40,10),[]);
});

/** A journal followed up from its first day. */
const followed=days=>{const app=journal(days);app.run("Session.state.recovery={since:'2026-01-01'};Session.commit()");return app},debt=app=>app.json('Recovery.evaluate(Session.state)');
test('recovery: opens beyond the tolerance and stays on later days until covered',()=>{
  assert.equal(debt(followed([2200])).left,0,'within 5%');assert.equal(debt(followed([2500])).left,400);
  assert.equal(debt(followed([2500,null,null,null])).left,400,'still there days later');
  const light=debt(followed([2500,1900,null]));assert.deepEqual([light.left,light.paid,light.total],[200,200,400]);
  const done=debt(followed([2500,1900,1900,null]));assert.deepEqual([done.left,done.cleared,done.paid],[0,true,400],'good news the next morning');assert.equal(debt(followed([2500,1900,1900,null,null])).cleared,false,'then gone');
});
test('recovery: movement pays the same day, today\'s food does not until the day ends',()=>{
  const app=followed([2500,1800]);assert.equal(debt(app).left,400,'the day is not over');
  app.run("Session.day(Dates.today()).activities.push({type:'walk',mode:'time',amount:30,pace:'normal',weight:105});Session.commit()");const burned=app.run('Journal.energy(Session.state,Dates.today()).exercise');near(debt(app).left,400-burned,1);
  app.now='2026-12-27T08:00:00';assert.equal(debt(app).left,0,'the finished light day covers the rest');
});
test('recovery: starving, unlogged and sick days are not repayment or debt',()=>{
  assert.equal(debt(followed([2500,900,null])).left,400,'too little pays nothing');
  const partial=followed([2500,1700,null]);partial.run("eat('2026-12-25',800,1);Session.commit('2026-12-25')");assert.equal(debt(partial).left,400,'one meal is no finished day');
  const sick=followed([1900,3000]);sick.run("Session.state.streakPauses.push({start:Dates.today(),end:null});Session.commit()");assert.equal(debt(sick).left,0);
  assert.equal(debt(followed([5000,5000,null])).left,1000,'capped');assert.equal(debt(journal([4000,null])).left,0,'days before the feature do not count');
});
test('recovery: ignoring closes what is open, a new excess opens again',()=>{
  const app=followed([2500,null]);app.run("Session.state.recovery.ignored={date:Dates.today(),calories:400}");assert.deepEqual([debt(app).left,debt(app).cleared],[0,false]);
  app.now='2026-12-27T20:00:00';app.run("eat(Dates.today(),2600);Session.commit()");const r=debt(app);assert.equal(r.left,500);assert.equal(r.opened,'2026-12-27');
});
test('recovery: solutions go from hardest to easiest, are enough, and stay above the safe floor',()=>{
  for(const [weight,sex] of [[105,'male'],[60,'female'],[45,'female'],[180,'male']])for(const left of [60,300,1000]){
    const app=followed([1900]);app.run(`Object.assign(Session.state.settings,{weight:${weight},sex:'${sex}',target:40});delete Session.state.days[Dates.today()].plan;Session.commit()`);
    const plan=app.json('Journal.planFor(Session.state,Dates.today())'),list=app.json(`Recovery.solutions(Session.state,${left})`),floor=sex==='male'?1500:1200;assert.ok(list.length>=2);assert.deepEqual(list.map(s=>s.id),['fast','steady','half','cut'].filter(id=>list.some(s=>s.id===id)));
    for(const s of list){
      const walked=s.minutes?app.run(`Movement.measure({type:'walk',mode:'time',pace:'${s.pace}',amount:${s.minutes*s.days}},${weight}).burn`):0;
      assert.ok(walked+(s.cut||0)*(s.cutDays||0)>=left-1,s.id+' covers');if(s.minutes)assert.ok(s.minutes<=75);if(s.cut)assert.ok(plan.calories-s.cut>=Math.max(floor,plan.calories*.8)-1,'safe '+s.cut)}
    assert.ok(app.run(`Recovery.delay(Session.state,${left})`)>=1)}
  assert.deepEqual(followed([1900]).json('Recovery.solutions(Session.state,0)'),[]);
});

test('rate: counts from the chosen day only, and burn of past days stays',()=>{
  const app=journal([1900,1900,1900,1900]),before=app.json('Session.state.days');assert.equal(app.run("Session.applyRate(0.6,'2026-12-25')"),true);const after=app.json('Session.state.days');
  for(const k of ['2026-12-23','2026-12-24'])assert.deepEqual(after[k].plan,before[k].plan);
  for(const k of ['2026-12-25',today]){assert.equal(after[k].plan.rate,.6);near(after[k].plan.calories,before[k].plan.calories-330,11);assert.equal(after[k].plan.bmr,before[k].plan.bmr);assert.equal(after[k].plan.weight,before[k].plan.weight);assert.deepEqual(after[k].meals,before[k].meals)}
  assert.ok(app.device.backups['before-recalculation']);const r=app.json('(({before,after})=>({before,after}))(Session.recalculation())');assert.deepEqual(r.after,r.before,'recalculation agrees');
});
test('rate: refused for the future, for no date, and without a safety copy',()=>{
  const app=journal([1900,1900]),before=app.device.stored;for(const bad of ['2026-12-27','x',''])assert.equal(app.run(`Session.applyRate(0.6,'${bad}')`),false,bad);
  app.device.fail=true;assert.equal(app.run("Session.applyRate(0.6,'2026-12-25')"),false);assert.equal(app.run('Session.state.settings.rate'),.3);assert.equal(app.device.stored,before);
  app.device.fail=false;assert.equal(app.run('Session.applyRate(0.4,Dates.today())'),true);assert.ok(!app.device.backups['before-recalculation'],'only past days need one');
});

test('update from 2.12.0: new foods arrive, nothing of the user changes',()=>{
  const text=fs.readFileSync(path.join(__dirname,'fixtures/state-2.12.0.json'),'utf8'),old=JSON.parse(text),app=boot({stored:text});assert.equal(app.run('Session.load()'),'ready');assert.equal(app.device.backups['before-update'],text);app.run('Session.commit()');
  const now=JSON.parse(app.device.stored),food=id=>now.foods.find(f=>f.id===id);assert.equal(now.schema,6);
  assert.deepEqual(now.foods.slice(0,old.foods.length).map(f=>f.id==='e42'?{...f,name:'بسلة بالجزر'}:f),old.foods);assert.equal(food('e0').cal,250,'edited value kept');assert.equal(food('e42').name,'بسلة بالجزر مطبوخة بالصلصة');
  assert.ok(!food('x126'),'the user already has this dish');assert.equal(food('mine1').cal,333);assert.ok(food('x115'));assert.equal(food('x232').category,'uncategorized','its section was deleted');assert.ok(now.categories.some(c=>c.id==='market')&&!now.categories.some(c=>c.id==='drinks'));
  for(const [k,d] of Object.entries(old.days)){assert.deepEqual(now.days[k].meals,d.meals);assert.deepEqual(now.days[k].plan,d.plan);assert.deepEqual(now.days[k].activities,d.activities)}
  assert.deepEqual(now.goals,old.goals);assert.deepEqual([now.mealPlans,now.savedMeals,now.recovery],[[],[],{since:today}]);assert.equal(debt(app).left,0,'old days open nothing');
  const again=boot({stored:app.device.stored});again.run('Session.load();Session.commit()');assert.equal(again.device.stored,app.device.stored,'second start changes nothing');
  assert.equal(app.run(`Session.replace({...Session.state,mealPlans:[{id:'a'}]})`),false,'damaged plan refused');
});
test('update from 2.13.0: the second set of foods arrives, plans get a day, everything else stays',()=>{
  const text=fs.readFileSync(path.join(__dirname,'fixtures/state-2.13.0.json'),'utf8'),old=JSON.parse(text),app=boot({stored:text});assert.equal(app.run('Session.load()'),'ready');app.run('Session.commit()');const now=JSON.parse(app.device.stored),food=id=>now.foods.find(f=>f.id===id);
  assert.equal(now.schema,6);assert.deepEqual(now.foods.slice(0,old.foods.length),old.foods);assert.ok(food('y4'));assert.ok(!food('y1'),'the user already has a chocolate cake');assert.ok(!food('x5'),'a deleted food stays deleted');assert.equal(food('x1').favourite,true);
  assert.deepEqual(now.mealPlans,old.mealPlans.map(p=>({...p,date:today})));assert.deepEqual([now.savedMeals,now.days,now.recovery,now.goals],[old.savedMeals,old.days,old.recovery,old.goals]);
  const again=boot({stored:app.device.stored});again.run('Session.load();Session.commit()');assert.equal(again.device.stored,app.device.stored,'second start changes nothing');
});
test('widget: the target of coming days does not carry today\'s movement',()=>{
  const app=journal([1900]);app.run("Session.day(Dates.today()).activities.push({type:'walk',mode:'time',amount:60,pace:'fast',weight:105});Session.commit()");
  const w=app.json('Session.state.widgetSummary');assert.ok(w.target>2300);assert.equal(w.forecast[0].target,w.target);for(const f of w.forecast.slice(1))assert.equal(f.target,2100);
});
