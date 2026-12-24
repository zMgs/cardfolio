import {betaConfig} from './beta-config.js?v=10.2.0';
const name=typeof betaConfig.controllerName==='string'?betaConfig.controllerName.trim():'';
const email=typeof betaConfig.contactEmail==='string'?betaConfig.contactEmail.trim():'';
const validEmail=/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email) && email.length<=254;
const ready=betaConfig.reviewed===true&&name.length>0&&validEmail;
for(const el of document.querySelectorAll('[data-beta-controller]'))el.textContent=name||'Responsável ainda não informado';
for(const el of document.querySelectorAll('[data-beta-draft]'))el.hidden=ready;
for(const el of document.querySelectorAll('[data-beta-contact]')){
 if(ready){el.textContent=email;el.href='mailto:'+encodeURIComponent(email).replace(/%40/g,'@');el.removeAttribute('aria-disabled');}
 else {el.textContent='Canal de atendimento ainda não configurado';el.removeAttribute('href');el.setAttribute('aria-disabled','true');}
}
// Form is loaded only after an explicit click, not during legal-page visits.
export function safeFeedbackForm(value){
 if(typeof value!=='string'||value.length>300)return '';
 try{const u=new URL(value);if(u.origin!=='https://docs.google.com'||u.username||u.password||!/^\/forms\/d\/e\/[A-Za-z0-9_-]{10,180}\/viewform$/.test(u.pathname))return '';return u.origin+u.pathname;}catch{return '';}
}
const panel=document.getElementById('betaFeedback');
if(panel){
 const status=document.getElementById('betaFeedbackStatus'),load=document.getElementById('betaSend'),frame=document.getElementById('betaFormFrame'),link=document.getElementById('betaFormLink');
 load.disabled=true;
 import('./feedback-config.js?v=10.2.2').then(({feedbackFormURL})=>{
  const url=safeFeedbackForm(feedbackFormURL);if(!ready||!url)return;
  const compact=window.matchMedia('(max-width: 767px), (pointer: coarse)');
  const privacy='O formulário é operado pelo Google. Não inclua senhas, tokens ou dados privados.';
  link.href=url;link.hidden=false;
  function updateMode(){
   if(compact.matches){
    load.hidden=true;frame.hidden=true;frame.removeAttribute('src');
    link.classList.add('beta-form-primary');link.textContent='Preencher formulário de feedback';
    status.textContent='No celular, o formulário abre diretamente no navegador para evitar bloqueios de conteúdo. Volte ao Cardfólio após enviar. '+privacy;
   }else{
    load.hidden=!frame.hidden;load.disabled=false;
    link.classList.remove('beta-form-primary');link.textContent='Abrir diretamente no Google Forms';
    status.textContent=privacy+' Se o formulário incorporado não carregar, use o link direto abaixo.';
   }
  }
  load.onclick=()=>{if(compact.matches)return;frame.src=url+'?embedded=true';frame.hidden=false;load.hidden=true;};
  updateMode();compact.addEventListener('change',updateMode);
 }).catch(()=>{});
}
