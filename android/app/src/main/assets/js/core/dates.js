// Calendar days are local 'YYYY-MM-DD' keys, which sort chronologically as text.
const Dates=(()=>{
  const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const at=k=>new Date(k+'T12:00:00');
  const today=()=>key(new Date());
  const shift=(k,days)=>{const d=at(k);d.setDate(d.getDate()+days);return key(d)};
  const valid=k=>/^\d{4}-\d{2}-\d{2}$/.test(k)&&!isNaN(at(k))&&key(at(k))===k;
  /** Every day from..to, both included. */
  function range(from,to){const out=[];for(let k=from;k<=to;k=shift(k,1))out.push(k);return out}
  const between=(from,to)=>Math.round((at(to)-at(from))/864e5);
  const weekStart=k=>shift(k,-((at(k).getDay()+1)%7)); // Saturday
  const monthStart=k=>k.slice(0,7)+'-01';
  function monthEnd(k){const d=at(monthStart(k));d.setMonth(d.getMonth()+1);d.setDate(0);return key(d)}
  const format=(k,options)=>at(k).toLocaleDateString('ar-EG-u-nu-latn',options);
  function label(k,now=today()){
    if(k===now)return 'اليوم';
    if(k===shift(now,-1))return 'أمس';
    return format(k,{weekday:'long',day:'numeric',month:'long'});
  }
  return {key,at,today,shift,valid,range,between,weekStart,monthStart,monthEnd,format,label};
})();
