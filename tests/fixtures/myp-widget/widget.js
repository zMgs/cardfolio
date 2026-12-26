// Isolated static origin. No account credentials or collection data are accepted.
(()=>{
 const host=document.getElementById('widget'),status=document.getElementById('status');
 // Measure our own rendered elements, not the cross-origin provider document.
 const parentOrigins=['https://cardfoliotcg.vercel.app','https://cardfolio-vercel.vercel.app'];
 const reportHeight=()=>{
   if(parent===window)return;
   const height=Math.max(1,Math.ceil(document.body.getBoundingClientRect().height));
   // Referrer is intentionally suppressed by the parent. Only exact permitted origins can receive the height.
   for(const origin of parentOrigins)parent.postMessage({type:'cardfolio:myp-widget-height',height:Math.min(2000,height)},origin);
 };
 const resize=new ResizeObserver(reportHeight);resize.observe(host);resize.observe(status);
 window.addEventListener('load',reportHeight);reportHeight();
 const raw=new URLSearchParams(location.search).get('id');const id=Number(raw);
 if(!/^\d+$/.test(raw||'')||!Number.isSafeInteger(id)||id<=0){status.textContent='Informe um ID válido do MYP Cards.';return;}
 host.setAttribute('data-myp-carta',String(id));host.setAttribute('data-myp-imagem','nao');host.setAttribute('data-myp-tema','escuro');
 const script=document.createElement('script');script.src='https://mypcards.com/js/embed.js';script.async=true;
 const unavailable=()=>{observer.disconnect();status.textContent='Cotação indisponível. Consulte a impressão pelo link do marketplace na ficha.';};
 const observer=new MutationObserver(()=>{if(host.childNodes.length){status.textContent='';clearTimeout(timer);observer.disconnect();}});
 const timer=setTimeout(unavailable,12000);
 observer.observe(host,{childList:true,subtree:true});script.onerror=()=>{clearTimeout(timer);unavailable();};document.body.appendChild(script);
})();
