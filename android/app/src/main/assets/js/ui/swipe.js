// Horizontal page turning. In an Arabic book the next page is on the left, so a drag to the right reveals it.
const Swipe=(()=>{
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Swap the content at once, then let the new page fall into place. step is +1 forward, -1 back. */
  function turn(element,step,change){
    change();
    if(reduced()||!element.animate)return;
    element.style.transformOrigin=step>0?'left center':'right center';
    element.animate([{transform:'perspective(1100px) rotateY('+-step*70+'deg)',opacity:0.2},{transform:'none',opacity:1}],{duration:240,easing:'ease-out'});
  }
  function listen(surface,element,onStep){
    let start=null;
    surface.addEventListener('touchstart',e=>{
      start=e.touches.length===1&&!e.target.closest('input,select,.noSwipe')?{x:e.touches[0].clientX,y:e.touches[0].clientY,locked:false}:null;
    },{passive:true});
    surface.addEventListener('touchmove',e=>{
      if(!start)return;
      const dx=e.touches[0].clientX-start.x,dy=e.touches[0].clientY-start.y;
      if(!start.locked){if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){start=null;return}if(Math.abs(dx)<12)return;start.locked=true}
      start.dx=dx;if(!reduced()){element.style.transformOrigin=dx>0?'right center':'left center';
        element.style.transform='perspective(1100px) rotateY('+Numbers.clamp(dx/9,-28,28)+'deg)'}
    },{passive:true});
    const end=()=>{
      const dx=start?.locked?start.dx:0;start=null;element.style.transform='';
      if(Math.abs(dx)>60)onStep(dx>0?1:-1);
    };
    surface.addEventListener('touchend',end);surface.addEventListener('touchcancel',()=>{start=null;element.style.transform=''});
  }
  return {turn,listen};
})();
