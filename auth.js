import {sharingOwner} from './sharing-owner.js?v=10.3.7.3';
import {accountData} from './account-data.js?v=10.0.0';
import {accountCenter} from './account-center.js?v=10.1.1';
import {googleAvailable,googleAuthorization,googleReturnFailed,googleOriginAllowed} from './google-auth.js?v=10.2.6';
import {cloudLibrary} from './cloud.js?v=10.0.0';
import {mergeLibrary} from './smart-merge.js?v=9.0.9';
import {imageStorage} from './image-storage.js?v=9.0.6';
import {safeStorage} from './safe-storage.js?v=9.0.6';
import {automaticStorageCycle,remainingEligibility} from './automatic-storage.js?v=9.0.6';
const $=id=>document.getElementById(id);
const dialog=$('accountDialog'), form=$('accountForm');
const fields=form.elements;
const pointers=new Set();
let storagePlanAt=0, autoEnabled=false, leaving=false;
let channel, cloud, imageCodec, storageManager, storagePlan=null, storageBusy=false, initialized=false, identity=null;
let client, session=null, mode='login', busy=false, recovery=false, authOrigin='', googleLeaving=false;
const googleMarker='cardfolio-google-oauth-v9';
let googleStarted=false;try{googleStarted=sessionStorage.getItem(googleMarker)==='1';sessionStorage.removeItem(googleMarker);}catch{}
const googleFailed=googleReturnFailed(location,googleStarted);
if(googleFailed){const u=new URL(location.href);for(const k of ['error','error_code','error_description'])u.searchParams.delete(k);const h=new URLSearchParams(u.hash.slice(1));for(const k of ['error','error_code','error_description'])h.delete(k);u.hash=h.toString();history.replaceState(history.state,'',u.pathname+u.search+u.hash);}
const redirect=location.origin+'/';
let accountReady=false, deletionFrozen=false, deletionHardLock=false;
const cannotCloseAccount=()=>deletionHardLock||data.working();
const center=accountCenter({getSession:()=>session,getClient:()=>client,isReady:()=>accountReady&&!!session&&!recovery&&session.user.id===identity,isBusy:()=>busy||deletionHardLock,isReadOnly:()=>deletionFrozen,canNavigate:()=>!data.working()&&!deletionHardLock,redirect,dialog,summary:()=>window.cardfolioCloud?.summary?.()});
const sharing=sharingOwner({getClient:()=>client,getSession:()=>session,ready:()=>accountReady&&!!session&&!recovery&&session.user.id===identity,canPublish:()=>accountReady&&!deletionFrozen&&!busy&&!storageBusy&&!!cloud?.cleanupReady(),getRevision:()=>cloud?.revision(),getBinders:()=>window.cardfolioCloud?.snapshot()?.binders||[],openAccount:()=>open()});
const data=accountData({getSession:()=>session,getClient:()=>client,ready:()=>accountReady&&!!session&&!recovery&&session.user.id===identity,isBusy:()=>busy,canBegin:()=>accountReady&&!!cloud&&!cloud.dirty()&&!storageBusy&&!busy&&!deletionFrozen&&navigator.onLine,freeze:(locked,state)=>{deletionFrozen=locked;deletionHardLock=locked&&state!=='waiting';document.querySelector('.app-shell').inert=deletionHardLock;window.cardfolioCloud?.setReadOnly?.(locked);document.body.classList.toggle('deletion-readonly',locked);if(deletionHardLock&&!dialog.open)dialog.showModal();center.render();storageControls();},onDeleted:id=>{if(identity!==id)return;accountReady=false;deletionFrozen=true;try{sessionStorage.removeItem('cardfolio-pending-v9:'+id);localStorage.removeItem('cardfolio-auto-storage-v9:'+id);localStorage.removeItem('cardfolio-auth-v9');}catch{}session=null;location.replace(location.origin+'/');},snapshot:()=>window.cardfolioCloud?.snapshot?.(),pending:()=>!!cloud?.dirty(),sharingExport:()=>sharing.export(),dialog});
const message=t=>{$('accountMessage').textContent=t;};
function render(next=mode){
  mode=next;
  const signed=!!session&&!recovery, reset=mode==='reset', register=mode==='register', change=mode==='change';
  $('accountTitle').textContent=signed?'Minha conta':change?'Nova senha':reset?'Recuperar senha':register?'Criar conta':'Entrar';
  $('accountButton').setAttribute('aria-label','Minha conta');
  $('accountNotice').textContent=(signed?`Conectado como ${session.user.email||'usuário'}. `:'')+(signed?'Sua coleção pertence a esta conta.':'O modo visitante mantém uma coleção local independente.');
  $('accountTabs').hidden=signed||change;
  $('betaInviteNotice').hidden=signed||change||reset;
  $('accountLogin').setAttribute('aria-pressed',String(mode==='login'));
  $('accountRegister').setAttribute('aria-pressed',String(register));
  form.hidden=signed;
  for(const [name,row,show] of [['name','accountNameRow',register],['email','accountEmailRow',!change],['password','accountPasswordRow',!reset],['confirm','accountConfirmRow',register||change]]){
    $(row).hidden=!show;fields[name].disabled=!show;fields[name].required=show;
  }
  fields.password.autocomplete=register||change?'new-password':'current-password';
  fields.password.minLength=register||change?8:0;
  $('accountSubmit').textContent=change?'Salvar nova senha':reset?'Enviar link':register?'Criar conta':'Entrar';
  $('accountSubmit').disabled=!client||busy;
  $('accountReset').hidden=signed||change||reset;
  $('accountGoogleArea').hidden=signed||change||reset||!googleOriginAllowed(location.origin);
  $('accountGoogle').disabled=!googleAvailable({origin:location.origin,session,recovery,mode,busy,client});
  $('accountLogout').hidden=!session;
  $('accountLogout').disabled=busy;
  $('accountGuest').textContent=signed||change?'Fechar':'Continuar sem conta';
  center.render();data.render();
}
function switchMode(next){if(busy||recovery)return;form.reset();message('');render(next);}
function open(){if(!dialog.open)dialog.showModal();render();if(storageManager)void refreshStorage();if(accountReady&&session&&!recovery){void center.refresh();void data.refresh();}}
$('accountButton').onclick=open;
$('deletionReview').onclick=()=>{open();$('accountDataSection').open=true;$('accountDataSection').scrollIntoView({block:'nearest'});};
const storageText=t=>{$('storageMessage').textContent=t;};
const storageSize=n=>n>=1048576?(n/1048576).toLocaleString('pt-BR',{maximumFractionDigits:2})+' MiB':n>=1024?(n/1024).toLocaleString('pt-BR',{maximumFractionDigits:1})+' KiB':n+' B';
// Cleanup is independent from save/sync. A stale or busy local revision cannot authorize it.
const eligibleSession=()=>!!cloud&&!!session&&session.user.id===identity&&!busy&&!deletionFrozen&&!data.working()&&!recovery&&!leaving&&navigator.onLine&&!document.hidden;
const safeState=revision=>eligibleSession()&&cloud.cleanupReady(revision)&&!imageCodec?.hasUnavailable()&&!pointers.size&&!document.querySelector('dialog[open]:not(#accountDialog)');
const canClean=revision=>safeState(revision)&&dialog.open;
const autoAllowed=revision=>safeState(revision);
const autoKey=()=>`cardfolio-auto-storage-v9:${identity}`;
const autoText=t=>{$('storageAutoMessage').textContent=t;};
const autoIntro='Ativa neste dispositivo. Verificação a cada 60 segundos, com o site visível, online e sem pendências.';
function readAuto(){try{autoEnabled=localStorage.getItem(autoKey())==='1';}catch{autoEnabled=false;}$('storageAuto').checked=autoEnabled;autoText(autoEnabled?autoIntro:'Desativada. Ative somente após exportar um backup e atualizar todos os dispositivos.');}
function setAuto(value){autoEnabled=value;$('storageAuto').checked=value;try{localStorage.setItem(autoKey(),value?'1':'0');}catch{/* preference for this session only */}}
function countdown(){if(!dialog.open)return;const left=remainingEligibility(storagePlan,storagePlanAt);$('storageCountdown').textContent=left===null?(storagePlan&&storagePlan.unusedFiles>storagePlan.eligibleFiles?'Atualize para conferir':'—'):left===0?'Aguardando nova verificação':`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;}
function storageControls(){ $('storageRefresh').disabled=storageBusy||deletionFrozen;$('storageAuto').disabled=deletionFrozen; $('storageClean').disabled=storageBusy||!storagePlan?.paths.length||!canClean(storagePlan.revision); }
function storageRender(plan){storagePlan=plan;storagePlanAt=Date.now();$('storageBytes').textContent=storageSize(plan.bytes);$('storageFiles').textContent=plan.files;$('storageCards').textContent=storageSize(plan.cardsBytes);$('storageCovers').textContent=storageSize(plan.coversBytes);$('storageUnused').textContent=`${plan.unusedFiles} · ${storageSize(plan.unusedBytes)}`;$('storageEligible').textContent=plan.eligibleFiles;$('storageWaiting').textContent=Math.max(0,plan.unusedFiles-plan.eligibleFiles);countdown();}
async function refreshStorage(){if(!storageManager||storageBusy||!eligibleSession())return;storageBusy=true;storagePlan=null;storageControls();storageText('Consultando armazenamento…');try{const plan=await storageManager.preview();if(!eligibleSession())return;storageRender(plan);storageText(!canClean(plan.revision)?'Limpeza indisponível: conclua a sincronização e recupere imagens indisponíveis antes de limpar.':plan.unusedFiles>plan.eligibleFiles?'Arquivos recentes aguardam 10 minutos.':'Verificação concluída.');}catch{storageText('Não foi possível verificar o armazenamento. Sua coleção continua independente.');}finally{storageBusy=false;storageControls();}}
async function automaticTick(){
 // Coordinate visible tabs of the same browser when Web Locks is available.
 if(!storageManager||storageBusy||!eligibleSession())return;
 if(autoEnabled&&navigator.locks?.request){try{await navigator.locks.request(autoKey(),{ifAvailable:true},lock=>lock?automaticTickUnlocked():undefined);}catch{/* retry next interval; do not bypass the lock */}return;}
 return automaticTickUnlocked();
}
async function automaticTickUnlocked(){
 if(!storageManager||storageBusy||!eligibleSession())return;
 if(!autoEnabled){if(dialog.open)await refreshStorage();return;}
 if(!autoAllowed()){autoText('Automática em espera: conclua a sincronização ou feche a edição.');return;}
 storageBusy=true;storageControls();
 const manager=storageManager, account=identity;
 const enabled=()=>autoEnabled&&identity===account&&storageManager===manager;
 try{
  const result=await automaticStorageCycle({manager,enabled,allowed:autoAllowed,render:storageRender});
  if(!enabled())return;
  if(result.state==='cleaned')autoText(`Limpeza automática: ${result.removed} arquivo(s) removido(s).`);
  else if(result.state==='unconfirmed'){setAuto(false);storagePlan=null;autoText('Limpeza não confirmada. Automática pausada por segurança; atualize e confira antes de reativar.');}
  else if(result.state==='idle')autoText('Verificação automática concluída. Nenhum arquivo elegível.');
  else if(result.state==='preview-failed')autoText('Verificação indisponível. Nova tentativa no próximo ciclo; coleção preservada.');
  else autoText('Automática em espera: a coleção mudou ou uma operação está em andamento.');
 }catch{if(enabled())autoText('Verificação interrompida. Sua coleção continua independente.');}
 finally{storageBusy=false;storageControls();}
}
window.addEventListener('storage',e=>{if(identity&&e.key===autoKey()){autoEnabled=e.newValue==='1';$('storageAuto').checked=autoEnabled;autoText(autoEnabled?autoIntro:'Desativada neste navegador.');}});
$('storageAuto').onchange=()=>{
 if(deletionFrozen){$('storageAuto').checked=autoEnabled;return;}
 if(!storageManager||!identity){$('storageAuto').checked=false;return;}
 const enable=$('storageAuto').checked;
 if(enable&&!window.confirm('Ativar exclusão automática definitiva de imagens sem referências, neste dispositivo? Exporte um backup portátil e feche ou atualize todas as abas antigas antes. Imagens recentes aguardam 10 minutos.')){$('storageAuto').checked=autoEnabled;return;}
 setAuto(enable);autoText(enable?autoIntro:'Desativada. Uma exclusão já enviada ao Storage pode terminar.');
};
$('storageRefresh').onclick=()=>void refreshStorage();
$('storageClean').onclick=async()=>{
 if(!storageManager||storageBusy||!storagePlan?.paths.length||!canClean(storagePlan.revision)){storageText('Atualize a verificação e conclua os salvamentos antes de limpar.');return;}
 const plan=storagePlan;
 if(!window.confirm(`Excluir definitivamente até ${plan.paths.length} arquivos sem uso? Exporte um backup portátil antes e feche as abas em versões antigas. Imagens em uso serão preservadas.`))return;
 storageBusy=true;storagePlan=null;storageControls();storageText('Verificando referências e limpando…');
 try{const r=await storageManager.clean(plan,()=>canClean(plan.revision));if(r.after&&eligibleSession())storageRender(r.after);storageText(r.failed?`Limpeza parcial ou não confirmada (${r.removed}/${r.requested}). Atualize para conferir. Sua coleção não foi alterada.`:`${r.removed} arquivo(s) removido(s). Sua coleção não foi alterada.`);}catch(e){storageText(e.message||'Limpeza não concluída. Sua coleção foi preservada.');}finally{storageBusy=false;storageControls();}
};
$('accountClose').onclick=$('accountGuest').onclick=()=>{if(!cannotCloseAccount())dialog.close();};
dialog.addEventListener('cancel',e=>{if(cannotCloseAccount())e.preventDefault();});
dialog.addEventListener('click',e=>{if(e.target===dialog&&cannotCloseAccount()){e.preventDefault();e.stopImmediatePropagation();}},true);
dialog.addEventListener('close',()=>{if(deletionHardLock&&session&&!dialog.open)dialog.showModal();});
$('accountLogin').onclick=()=>switchMode('login');$('accountRegister').onclick=()=>switchMode('register');$('accountReset').onclick=()=>switchMode('reset');
dialog.addEventListener('close',()=>{fields.password.value='';fields.confirm.value='';});
async function run(action){if(busy||!client)return;busy=true;render();try{await action();}catch{message('Não foi possível concluir. Confira os dados, a conexão e tente novamente.');}finally{busy=false;fields.password.value='';fields.confirm.value='';render();}}
$('accountGoogle').onclick=async()=>{
  if(!googleAvailable({origin:location.origin,session,recovery,mode,busy,client}))return;
  busy=true;render();message('Redirecionando para o Google…');
  try{
    const target=await googleAuthorization(client,authOrigin,location.origin);
    if(session||recovery)throw Error('Identity changed');
    try{sessionStorage.setItem(googleMarker,'1');}catch{}
    googleLeaving=true;location.assign(target);
  }catch{googleLeaving=false;try{sessionStorage.removeItem(googleMarker);}catch{}message('Não foi possível iniciar o login com Google. Tente novamente ou entre com e-mail e senha.');}
  finally{if(!googleLeaving){busy=false;render();}}
};
window.addEventListener('pageshow',e=>{if(e.persisted&&googleLeaving){googleLeaving=false;busy=false;try{sessionStorage.removeItem(googleMarker);}catch{}render();message('Login com Google não concluído. Você pode tentar novamente.');}});
form.addEventListener('submit',e=>{e.preventDefault();run(async()=>{
  const email=fields.email.value.trim(),password=fields.password.value;
  if((mode==='register'||mode==='change')&&(password.length<8||password!==fields.confirm.value)){message('Use pelo menos 8 caracteres e confirme a mesma senha.');return;}
  if(mode==='register'){
    const name=fields.name.value.trim();if(!name){message('Informe seu nome.');return;}
    const {data,error}=await client.auth.signUp({email,password,options:{data:{name},emailRedirectTo:redirect}});if(error){if(String(error.message||'').includes('Cardfolio beta: cadastro somente por convite.')){message('Cadastro disponível apenas para convidados. Confira o endereço autorizado.');return;}throw error;}
    message(data.session?'Conta criada.':'Confira seu e-mail para confirmar o cadastro.');
  }else if(mode==='reset'){
    const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:redirect});if(error)throw error;message('Se o endereço estiver cadastrado, confira seu e-mail.');
  }else if(mode==='change'){
    if(!recovery||!session)throw Error();const {error}=await client.auth.updateUser({password});if(error)throw error;recovery=false;mode='login';message('Senha atualizada.');if(session?.user?.id!==identity)location.reload();
  }else{
    const {error}=await client.auth.signInWithPassword({email,password});if(error)throw error;message('Login realizado.');
  }
});});
$('accountLogout').onclick=()=>run(async()=>{if(data.working()||deletionHardLock)return;if(storageBusy){message('Conclua a operação de armazenamento antes de sair.');return;}if(cloud?.dirty()&&!await cloud.flush()){message('Salvamento pendente. Exporte um backup e tente novamente antes de sair.');return;}const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;session=null;recovery=false;mode='login';form.reset();location.reload();});
render();message('Conectando ao serviço de contas…');
try{
  const response=await fetch('/api/auth-config',{cache:'no-store'});if(!response.ok)throw Error();
  const config=await response.json();if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.key))throw Error();
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.50.0/+esm');
  authOrigin=config.url;
  client=createClient(config.url,config.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit',storageKey:'cardfolio-auth-v9'}});
  const gate=$('cloudGate');
  const unlock=()=>{document.body.classList.remove('cloud-loading');gate.hidden=true;};
  const fail=()=>{gate.firstChild.textContent='Não foi possível carregar sua coleção com segurança. ';$('cloudReload').hidden=false;};
  $('cloudReload').onclick=()=>location.reload();
  const showStatus=t=>{ $('cloudStatus').textContent=t; $('accountMessage').textContent=t; $('cloudRetry').hidden=!/Falha|Conflito|pendentes/.test(t); $('cloudBar').dataset.state=/Falha|Conflito|pendentes|Sem internet/.test(t)?'warning':/Salvando/.test(t)?'busy':/salva/.test(t)?'saved':'local'; storageControls(); };
  window.addEventListener("pointerdown",e=>pointers.add(e.pointerId),true);
  for(const event of ["pointerup","pointercancel","lostpointercapture"])window.addEventListener(event,e=>pointers.delete(e.pointerId),true);
  window.addEventListener("blur",()=>pointers.clear());
  const sync=()=>{if(cloud&&session?.user?.id===identity&&!deletionFrozen&&!recovery&&navigator.onLine&&!document.hidden)return cloud.sync();};
  $('cloudRetry').onclick=()=>run(async()=>{if(deletionFrozen)return;await cloud?.retry();await sync();});
  $('cloudSync').onclick=()=>void sync();
  $('cloudImagesMigrate').onclick=async()=>{
    if(deletionFrozen||!cloud||!navigator.onLine||cloud.dirty()||document.querySelector('dialog[open]')){$('cloudImagesStatus').textContent='Feche os formulários e conclua os salvamentos antes de migrar.';return;}
    if(!window.confirm('Migrar imagens incorporadas para o Storage privado? Exporte um backup e feche as abas antigas do Cardfolio antes de continuar.'))return;
    $('cloudImagesMigrate').disabled=true;
    try{if(!await cloud.migrate())$('cloudImagesStatus').textContent='Migração não concluída. Verifique a sincronização e tente novamente.';}catch{$('cloudImagesStatus').textContent='Migração não concluída. Imagens locais preservadas.';}finally{$('cloudImagesMigrate').disabled=false;}
  };
  window.addEventListener('online',()=>void sync());
  window.addEventListener('offline',()=>{if(autoEnabled)autoText('Automática em espera: sem internet.');if(cloud)showStatus('Sem internet · '+(cloud.dirty()?'Alterações pendentes':'Coleção atual preservada'));});
  window.addEventListener('focus',()=>{void sync();if(accountReady&&session&&!recovery&&!dialog.open)void data.refresh();});
  document.addEventListener('visibilitychange',()=>void sync());
  setInterval(()=>void sync(),15000);
  // Offset maintenance from periodic sync, so it does not compete for the same client.
  setTimeout(()=>{void automaticTick();setInterval(()=>void automaticTick(),60000);},7500);
  setInterval(countdown,1000);
  window.addEventListener('pagehide',()=>{leaving=true;});
  window.addEventListener('pageshow',()=>{leaving=false;});
  document.addEventListener('close',()=>void sync(),true);
  window.addEventListener('beforeunload',e=>{if(cloud?.dirty()){e.preventDefault();e.returnValue='';}});
  client.auth.onAuthStateChange((event,current)=>{
    const id=current?.user?.id||null;
    if(initialized&&id!==identity){session=current;accountReady=false;sharing.reset();center.render();autoEnabled=false;if(event==='PASSWORD_RECOVERY'&&id){try{sessionStorage.setItem('cardfolio-recovery-v9',id);}catch{}}if(channel)void client.removeChannel(channel);document.body.classList.add('cloud-loading');gate.hidden=false;location.reload();return;}
    session=current;
    let resumeRecovery=false;try{resumeRecovery=!!id&&sessionStorage.getItem('cardfolio-recovery-v9')===id;sessionStorage.removeItem('cardfolio-recovery-v9');}catch{}
    if(event==='PASSWORD_RECOVERY'||resumeRecovery){recovery=true;mode='change';open();message('Escolha uma nova senha.');}
    if(!initialized){initialized=true;identity=id;setTimeout(async()=>{
      try{
        if(id){const bridge=window.cardfolioCloud;
          storageManager=safeStorage(client,id);const images=imageCodec=imageStorage(client,id,({phase,total,done,failed,unavailable})=>{if(phase==='read'){$('cloudImageWarning').hidden=!unavailable;$('cloudImageWarning').textContent=unavailable?`${unavailable} referência(s) de imagem indisponíveis. Cartas preservadas. Sincronize novamente ou restaure a imagem de um backup.`:'';}else $('cloudImagesStatus').textContent=`Verificando imagens: ${done+failed}/${total} referências`;},true);
          cloud=cloudLibrary(client,{...bridge,replace:l=>{if(session?.user?.id===id)bridge.replace(l,x=>session?.user?.id===id&&!deletionFrozen&&!recovery&&cloud.change(x));},confirm:t=>window.confirm(t),status:showStatus,idle:storageControls,imagesSaved:stats=>{if(stats)$('cloudImagesStatus').textContent=stats.inline?'Salvamento protegido: imagens locais mantidas no JSON.':stats.failed?`${stats.failed} referência(s) continuam no JSON; tente migrar novamente.`:stats.total?`${stats.done} referência(s) de imagem verificadas no Storage.`:'Nenhuma imagem incorporada nesta coleção.';},canReplace:()=>!document.querySelector('dialog[open]:not(#detailsDialog)')&&!pointers.size&&bridge.canReplace(),saved:()=>{setTimeout(()=>void sharing.refreshCovers(),0);$('cloudTime').textContent='Verificado '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});}},sessionStorage,mergeLibrary,images,storageManager.commit,()=>session?.user?.id===id);await cloud.start(id);$('cloudSync').hidden=false;$('cloudImagesMigrate').hidden=false;$('cloudImagesStatus').hidden=false;$('storagePanel').hidden=false;readAuto();accountReady=true;setTimeout(()=>void sharing.refreshCovers(),0);center.render();if(!recovery){await data.refresh();void center.refresh();}
          try{channel=client.channel('cardfolio-library-'+id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'cardfolio_libraries',filter:'user_id=eq.'+id},()=>{if(identity===id)void sync();}).subscribe(status=>{if(status==='SUBSCRIBED'&&identity===id)void sync();});}catch{ /* periodic fallback remains active */ }}
        else $('cloudStatus').textContent='Coleção local · visitante';
        unlock();
        if(!id&&googleFailed&&!recovery){open();message('Login com Google não concluído. Para criar uma conta, use o e-mail autorizado no beta. Se já tem conta, tente novamente ou entre com e-mail e senha.');}
      }catch(e){console.warn("Cardfolio: falha de leitura",e?.code||e?.name||"unknown");fail();}
    },0);}
    render();
  });
  render();if(!recovery)message('');
}catch{message('Serviço de contas indisponível.');if(!localStorage.getItem('cardfolio-auth-v9')){document.body.classList.remove('cloud-loading');$('cloudGate').hidden=true;}else{$('cloudGate').firstChild.textContent='Não foi possível verificar sua conta. ';$('cloudReload').hidden=false;$('cloudReload').onclick=()=>location.reload();}}
