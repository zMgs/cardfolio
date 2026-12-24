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
const form=document.getElementById('betaFeedback');
if(form){
 const status=document.getElementById('betaFeedbackStatus');
 const submit=document.getElementById('betaSend');
 submit.disabled=!ready;
 form.addEventListener('submit',event=>{
  event.preventDefault();if(!ready)return;
  const kind=form.elements.kind.value;
  const body=form.elements.message.value.trim();
  if(!['Problema','Sugestão','Privacidade','Outro'].includes(kind)||body.length<10||body.length>1500){status.textContent='Escreva uma mensagem de 10 a 1.500 caracteres.';return;}
  const subject='Cardfólio beta — '+kind;
  const draft='Versão: V10.2.0\nCategoria: '+kind+'\n\n'+body;
  status.textContent='O rascunho será aberto no seu aplicativo de e-mail. Revise e envie manualmente; o Cardfólio não enviou a mensagem.';
  location.href='mailto:'+encodeURIComponent(email).replace(/%40/g,'@')+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(draft);
 });
}
