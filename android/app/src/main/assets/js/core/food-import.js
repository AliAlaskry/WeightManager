// Reads many foods at once from pasted text or JSON. Nothing is saved here: every row says what would happen to it.
//   Text, one food per line:  name, kcal, protein[, section][, unit=grams ...][, لكل=grams]
//   JSON: [{"name","cal","p","category","units":{"قطعة":120},"per":100}], or {"foods":[...]}
const FoodImport=(()=>{
  const maxRows=500,perWords=['لكل','per'];
  const aliases={name:['name','الاسم','اسم','الصنف'],cal:['cal','kcal','calories','سعرات','السعرات'],p:['p','protein','بروتين','البروتين'],
    category:['category','section','القسم','قسم'],units:['units','الوحدات','وحدات'],per:['per','لكل']};
  const pick=(row,key)=>{const found=aliases[key].find(a=>row[a]!=null);return found?row[found]:undefined};
  const number=v=>{const text=Numbers.latin(v).replace(/٫/g,'.').replace(/\s*(جم|جرام|جرامات|سعرة|سعره|kcal|gm?)\.?$/i,'').trim();return /^\d+(\.\d+)?$/.test(text)?Number(text):NaN};
  const round=(v,digits)=>Math.round(v*10**digits)/10**digits;

  function fromLine(line){
    const cells=line.split(/[،,;؛|\t]/).map(c=>c.trim()).filter(Boolean),row={name:cells.shift()||'',units:[]},numbers=[],words=[];
    for(const cell of cells){
      const pair=cell.match(/^(.+?)\s*[=:]\s*(.+)$/);
      if(pair&&perWords.includes(pair[1].toLowerCase()))row.per=pair[2];
      else if(pair)row.units.push([pair[1],pair[2]]);
      else if(!isNaN(number(cell)))numbers.push(cell);
      else words.push(cell);
    }
    [row.cal,row.p]=numbers;row.category=words[0];
    // More text or numbers than the format has usually means a comma inside a name or a number.
    if(numbers.length>2||words.length>1)row.problem='خانات زيادة. اكتب الكسر بنقطة مثل 4.5';
    return row;
  }
  function fromRecord(x){
    if(!x||typeof x!=='object'||Array.isArray(x))return {name:'',units:[],problem:'ليس صنفاً'};
    const units=pick(x,'units');
    return {name:String(pick(x,'name')??''),cal:pick(x,'cal'),p:pick(x,'p'),category:pick(x,'category'),per:pick(x,'per'),
      units:Array.isArray(units)?units.map(u=>Array.isArray(u)?u:[u?.label??u?.name,u?.grams]):units&&typeof units==='object'?Object.entries(units):[]};
  }
  function records(text){
    const clean=text.replace(/^\s*```\w*\s*$/gm,'').trim();
    if(!/^[[{]/.test(clean))return clean.split(/\r?\n/).filter(l=>l.trim()&&!l.trim().startsWith('#')).map(fromLine);
    const data=JSON.parse(clean),list=Array.isArray(data)?data:data.foods||data['الأصناف']||[data];
    if(!Array.isArray(list))throw Error('list');
    return list.map(fromRecord);
  }
  /** Units of a food with new ones added. The same label takes the new weight. */
  function mergeUnits(food,added){
    const units=(food.units?.length?food.units:Catalogue.defaultUnits(food)).map(u=>({...u}));
    for(const u of added){const own=units.find(o=>FoodLibrary.simplify(o.label)===FoodLibrary.simplify(u.label));if(own)own.grams=u.grams;else units.push({...u,id:'i'+(units.length+1)+Math.round(u.grams)})}
    return units;
  }
  function check(row,state,seen,library){
    const name=row.name.replace(/\s+/g,' ').trim().slice(0,80),per=row.per==null?100:number(row.per),result={name,status:'error'};
    const fail=error=>({...result,error});
    if(!name||!isNaN(number(name)))return fail('الاسم ناقص');
    if(row.problem)return fail(row.problem);
    // A food that exists may be given only what changes; the rest stays as it is.
    const key=FoodLibrary.simplify(name),existing=library.get(key),given=v=>v!=null&&v!=='';
    if(existing&&![row.cal,row.p,row.category].some(given)&&!row.units.length)return fail('موجود بالفعل. اكتب القيمة الجديدة بعد الاسم');
    const keep=(v,old,digits)=>existing&&!given(v)?old:round(number(v)*100/per,digits),cal=keep(row.cal,existing?.cal,1),p=keep(row.p,existing?.p,2);
    if(isNaN(cal)||isNaN(p))return fail(isNaN(cal)?'السعرات ناقصة أو ليست رقماً':'البروتين ناقص أو ليس رقماً');
    if(!(per>0&&per<=5000))return fail('الوزن بعد «لكل» غير صحيح');
    const value={cal,p};
    if((given(row.cal)||given(row.p))&&!FoodLibrary.plausible(cal,p))return fail('السعرات لا تتناسب مع البروتين');
    const units=[];
    for(const [label,weight] of row.units){
      const text=String(label??'').trim().slice(0,40),grams=number(weight);
      if(!text||!(grams>=1&&grams<=5000))return fail('وزن الوحدة «'+(text||'؟')+'» غير صحيح');
      if(units.some(u=>u.label===text))return fail('الوحدة «'+text+'» مكررة');
      units.push({id:'i'+(units.length+1),label:text,grams,step:0.5});
    }
    if(seen.has(key))return fail('الاسم مكرر في القائمة');
    seen.add(key);
    let category;
    if(row.category){
      const wanted=FoodLibrary.simplify(row.category);category=state.categories.find(c=>c.id===row.category||FoodLibrary.simplify(c.name)===wanted)?.id;
      if(!category)return fail('لا يوجد قسم باسم «'+row.category+'»');
    }
    const before=existing&&{cal:existing.cal,p:existing.p};
    const changed=!existing||before.cal!==value.cal||before.p!==value.p||units.some(u=>!mergeUnits(existing,[]).some(o=>FoodLibrary.simplify(o.label)===FoodLibrary.simplify(u.label)&&o.grams===u.grams))||category&&category!==existing.category;
    return {name:existing?.name||name,...value,category,units,id:existing?.id,before,status:existing?changed?'update':'same':'new'};
  }
  /** Rows in the order they were written: status is new, update, same or error. */
  function parse(text,state){
    let list;try{list=records(text)}catch{return {problem:'صيغة JSON غير سليمة',rows:[]}}
    if(!list.length)return {problem:'اكتب صنفاً واحداً على الأقل',rows:[]};
    if(list.length>maxRows)return {problem:'الحد الأقصى '+maxRows+' صنف في المرة',rows:[]};
    const seen=new Set(),library=new Map(state.foods.map(f=>[FoodLibrary.simplify(f.name),f]));
    return {problem:'',rows:list.map((row,i)=>({line:i+1,...check(row,state,seen,library)}))};
  }
  /** Writes accepted rows into the library. A changed food keeps its id, so its history stays linked. */
  function apply(state,rows,fallbackCategory,newId){
    for(const row of rows){
      if(row.status==='new')state.foods.push({id:newId(),name:row.name,cal:row.cal,p:row.p,category:row.category||fallbackCategory,...(row.units.length?{units:row.units}:{})});
      if(row.status!=='update')continue;
      const food=state.foods.find(f=>f.id===row.id);
      if(food.cal!==row.cal||food.p!==row.p)delete food.recipe;
      Object.assign(food,{cal:row.cal,p:row.p});if(row.category)food.category=row.category;
      if(row.units.length)food.units=mergeUnits(food,row.units)
    }
  }
  return {parse,apply,mergeUnits};
})();
