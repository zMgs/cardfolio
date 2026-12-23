/* Keep the page in place for every native dialog, including stacked dialogs.
 * Fixed body also covers mobile browsers where overflow:hidden alone is insufficient.
 * Native dialog scrolling, focus, cancel and backdrop dismissal remain intact. */
(()=>{
 const root=document.documentElement, body=document.body;
 let previous=null;
 function sync(){
  const open=!!document.querySelector('dialog[open]');
  if(open&&!previous){
   previous={x:window.scrollX,y:window.scrollY};
   body.style.setProperty('--modal-scroll-top',`${-previous.y}px`);
   body.style.setProperty('--modal-scroll-left',`${-previous.x}px`);
   root.classList.add('modal-scroll-locked');
  }else if(!open&&previous){
   const {x,y}=previous;previous=null;
   root.classList.remove('modal-scroll-locked');
   body.style.removeProperty('--modal-scroll-top');body.style.removeProperty('--modal-scroll-left');
   window.scrollTo({left:x,top:y,behavior:'instant'});
  }
 }
 const observer=new MutationObserver(sync);
 observer.observe(body,{subtree:true,attributes:true,attributeFilter:['open'],childList:true});
 sync();
})();
