// Pure questions about the user's food list: finding a food, and whether its numbers can be true.
const FoodLibrary=(()=>{
  /** Letters typed in different ways should find the same food. */
  const simplify=text=>Numbers.latin(text).toLowerCase().replace(/[\u064B-\u0652]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/\s+/g,' ').trim();
  /** Foods holding every typed word. Favourites first, then names that start with the first word. */
  function search(foods,query){
    const words=simplify(query).split(' ').filter(Boolean);
    const rank=f=>(f.favourite?2:0)+(simplify(f.name).startsWith(words[0]||'')?1:0);
    return foods.filter(f=>{const name=simplify(f.name);return words.every(w=>name.includes(w))}).sort((a,b)=>rank(b)-rank(a));
  }
  const named=(foods,name)=>{const wanted=simplify(name);return foods.find(f=>simplify(f.name)===wanted)};
  /** Energy cannot exceed fat's 9 kcal/g, nor be below what the protein alone provides. */
  const plausible=(cal,p)=>cal>=0&&p>=0&&p<=100&&cal<=900&&cal>=p*4*0.9&&(cal===0||cal<=p*4+(100-p)*9);
  return {simplify,search,named,plausible};
})();
