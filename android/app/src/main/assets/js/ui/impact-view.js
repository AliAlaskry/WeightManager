// The effect of eating something on the day's figures, shown before it is logged.
const ImpactView=(()=>{
  const state=()=>Session.state,w=Numbers.whole;
  const headline=i=>({inside:'✓ داخل هدفك، ويتبقى لك '+w(i.remaining)+' سعرة',near:'فوق هدفك بـ '+w(i.over)+' سعرة فقط، واليوم ما زال محسوباً داخل الهدف',
    slower:'ستتجاوز هدفك بـ '+w(i.over)+' سعرة. ما زلت تنزل، لكن أبطأ',gain:'ستتجاوز هدفك بـ '+w(i.over)+' سعرة، منها '+w(i.surplus)+' فوق حرقك تزيد وزنك'})[i.level];
  const change=(before,after)=>html`${w(before)} ← ${w(after)}`;
  /** A minus sign is easily misread in Arabic text, so what is over is said in a word. */
  const left=v=>v<0?'فوق '+w(-v):w(v);
  function strip(i){
    return html`<div class="impact ${i.level}"><b>${headline(i)}</b><div class="stats three">${Ui.stat('المتبقي',html`${left(i.remainingBefore)} ← ${left(i.remaining)}`)}
      ${Ui.stat('بروتين من '+w(i.proteinTarget),change(i.proteinBefore,i.protein))}${Ui.stat('لو وقفت بعدها',SavingsView.effect(-i.netKg))}</div>
      ${i.monthlyKg==null?'':html`<small>لو كل يوم مثل هذا: ${SavingsView.effect(-i.monthlyKg)} في الشهر</small>`}</div>`;
  }

  /** "What if I pass my target?" for any amount, without choosing food. */
  function answer(over){
    const k=Dates.today(),e=Journal.energy(state(),k),i=Impact.of(state(),k,{calories:e.target+over-e.eaten,protein:0});
    return html`<b>${i.level==='gain'?'زيادة فعلية في الوزن':i.level==='slower'?'ما زلت تنزل، لكن أبطأ':'ما زلت داخل هدفك'}</b><div class="stats three">${Ui.stat('يوم واحد',SavingsView.effect(-i.netKg))}
      ${Ui.stat('كل يوم لأسبوع',SavingsView.effect(-i.netKg*7))}${Ui.stat('كل يوم لشهر',SavingsView.effect(-i.netKg*30))}</div>
      <small>حرقك اليوم ${w(e.burn)} وهدفك ${w(e.target)}. أول ${w(Math.max(0,e.burn-e.target))} سعرة فوق الهدف تبطئ النزول، وما بعدها يزيد الوزن.</small>`;
  }
  function whatIf(over=300){
    Overlay.sheet('لو تجاوزت هدفي؟',html`<div class="quickRow">${[100,300,500,1000].map(v=>html`<button type="button" class="soft" ${Actions.tap('whatIf',v)}>+${w(v)}</button>`)}</div>
      <form ${Actions.submit('closeSheet')} ${Actions.input('previewWhatIf')}>${Fields.number('over','سعرات فوق الهدف',over,{min:0,max:5000,step:'any',required:true})}</form><div class="preview" id="whatIf" role="status">${answer(over)}</div>`);
  }
  Actions.register({whatIf:v=>whatIf(typeof v==='number'?v:300),previewWhatIf:input=>{document.querySelector('#whatIf').innerHTML=render(answer(Numbers.clamp(Numbers.parse(input.value),0,5000)))}});
  return {strip,headline};
})();
