// Read-only access to the bundled food data: values, provenance and default portions.
const Catalogue=(()=>{
  const rows=new Map([...foodRows,...extraFoodRows,...dishRows].map(([id,name,cal,p,category,source,note,units])=>
    [id,{id,name,cal,p,category,source,note,units}]));
  const round=(value,digits)=>Math.round(value*10**digits)/10**digits;

  /** Per-100 g values of a dish from weighed ingredients and its final cooked weight. */
  function fromRecipe(parts,makes){
    const sum=key=>parts.reduce((total,part)=>total+part.grams*part.food[key]/100,0);
    return {cal:round(sum('cal')/makes*100,0),p:round(sum('p')/makes*100,1)};
  }
  function values(id,seen=[]){
    const row=rows.get(id);
    if(!row)throw Error('Unknown food '+id);
    if(!row.source.of)return {cal:row.cal,p:row.p};
    if(seen.includes(id))throw Error('Circular recipe '+id);
    return fromRecipe(row.source.of.map(([part,grams])=>({grams,food:values(part,[...seen,id])})),row.source.makes);
  }
  const foods=()=>[...rows.values()].map(({id,name,category})=>({id,name,category,...values(id)}));
  /** The bundled row when the user's food still carries its bundled name and values. */
  function unchanged(food){
    const row=rows.get(food.id);
    if(!row||row.name!==food.name)return null;
    const v=values(row.id);
    return v.cal===food.cal&&v.p===food.p?row:null;
  }
  /** Where a food's numbers come from: level is reference, calculated, estimate or custom. */
  function provenance(food){
    if(food.recipe)return {level:'calculated',label:'محسوب من مكوناتك'};
    const row=unchanged(food);
    if(!row)return {level:'custom',label:'قيم أدخلتها بنفسك'};
    const {source,note}=row;
    if(source.of)return {level:'calculated',label:'محسوب من المكونات: '+
      source.of.map(([id,grams])=>rows.get(id).name+' '+grams+' جم').join('، ')};
    if(source==='est'||source.est)return {level:'estimate',label:source.est||'تقدير قابل للتعديل'};
    if(source.ref)return {level:'reference',label:source.ref+' · '+note};
    return {level:'reference',label:(source==='nni'?'جدول المعهد القومي للتغذية المصري':
      'USDA SR Legacy'+(typeof source==='number'?' '+source:''))+' · '+note};
  }
  /** Ingredients of a bundled dish in grams, and its cooked weight. Null for foods with plain values. */
  function ingredients(food){
    const row=unchanged(food);
    return row?.source.of?{parts:row.source.of.map(([id,grams])=>[rows.get(id).name,grams]),makes:row.source.makes}:null;
  }
  function defaultUnits(food){
    const row=rows.get(food.id);
    if(!row||row.name!==food.name||!row.units)return [];
    return portionSets[row.units].map(([id,label,grams,step=0.5])=>({id,label,grams,step}));
  }
  return {categories:foodCategories,foods,fromRecipe,provenance,ingredients,defaultUnits,additions:{5:extraFoodRows.map(([id])=>id),6:dishRows.map(([id])=>id)},has:id=>rows.has(id)};
})();
