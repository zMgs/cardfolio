import {cloudLibrary} from './cloud.js?v=9.0.5.3';
import {mergeLibrary} from './smart-merge.js?v=9.0.5.3';
import {imageStorage} from './image-storage.js?v=9.0.5.3';
import {safeStorage} from './safe-storage.js?v=9.0.5.3';
const $=id=>document.getElementById(id);
const dialog=$('accountDialog'), form=$('accountForm');
const fields=form.elements;
let channel, cloud, imageCodec, storageManager, storagePlan=null, storageBusy=false, initialized=false, identity=null;
let client, session=null, mode='login', busy=false, recovery=false;
const redirect=location.origin+'/';
const message=t=>{$('accountMessage').textContent=t;};
function render(next=mode){
  mode=next;
  const signed=!!session&&!recovery, reset=mode==='reset', register=mode==='register', change=mode==='change';
  $('accountTitle').textContent=signed?'Minha conta':change?'Nova senha':reset?'Recuperar senha':register?'Criar conta':'Entrar';
  $('accountButton').textContent=session?'Minha conta ✓':'Minha conta';
  $('accountNotice').textContent=(signed?`Conectado como ${session.user.email||'usuário'}. `:'')+(signed?'Sua coleção pertence a esta conta.':'O modo visitante mantém uma coleção local independente.');
  $('accountTabs').hidden=signed||change;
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
  $('accountLogout').hidden=!session;
  $('accountLogout').disabled=busy;
  $('accountGuest').textContent=signed||change?'Fechar':'Continuar sem conta';
}
function switchMode(next){if(busy||recovery)return;form.reset();message('');render(next);}
function open(){if(!dialog.open)dialog.showModal();render();if(storageManager)void refreshStorage();}
$('accountButton').onclick=open;
const storageText=t=>{$('storageMessage').textContent=t;};
const storageSize=n=>n>=1048576?(n/1048576).toLocaleString('pt-BR',{maximumFractionDigits:2})+' MiB':n>=1024?(n/1024).toLocaleString('pt-BR',{maximumFractionDigits:1})+' KiB':n+' B';
const canClean=()=>!!cloud&&!!session&&session.user.id===identity&&!cloud.dirty()&&!imageCodec?.hasUnavailable()&&navigator.onLine&&dialog.open;
function storageControls(){ $('storageRefresh').disabled=storageBusy; $('storageClean').disabled=storageBusy||!storagePlan?.paths.length||!canClean(); }
function storageRender(plan){storagePlan=plan;$('storageBytes').textContent=storageSize(plan.bytes);$('storageFiles').textContent=plan.files;$('storageCards').textContent=storageSize(plan.cardsBytes);$('storageCovers').textContent=storageSize(plan.coversBytes);$('storageUnused').textContent=`${plan.unusedFiles} · ${storageSize(plan.unusedBytes)}`;$('storageEligible').textContent=plan.eligibleFiles;}
async function refreshStorage(){if(!storageManager||storageBusy)return;storageBusy=true;storagePlan=null;storageControls();storageText('Consultando armazenamento…');try{const plan=await storageManager.preview();storageRender(plan);storageText(!canClean()?'Limpeza indisponível: conclua a sincronização e recupere imagens indisponíveis antes de limpar.':plan.unusedFiles>plan.eligibleFiles?'Arquivos recentes aguardam 10 minutos.':'Verificação concluída.');}catch{storageText('Não foi possível verificar o armazenamento. Sua coleção continua independente.');}finally{storageBusy=false;storageControls();}}
$('storageRefresh').onclick=()=>void refreshStorage();
$('storageClean').onclick=async()=>{
 if(!storageManager||storageBusy||!storagePlan?.paths.length||!canClean()){storageText('Atualize a verificação e conclua os salvamentos antes de limpar.');return;}
 const plan=storagePlan;
 if(!window.confirm(`Excluir definitivamente até ${plan.paths.length} arquivos sem uso? Exporte um backup portátil antes e feche as abas em versões antigas. Imagens em uso serão preservadas.`))return;
 storageBusy=true;storagePlan=null;storageControls();storageText('Verificando referências e limpando…');
 try{const r=await storageManager.clean(plan,canClean);if(r.after)storageRender(r.after);storageText(r.failed?`Limpeza parcial ou não confirmada (${r.removed}/${r.requested}). Atualize para conferir. Sua coleção não foi alterada.`:`${r.removed} arquivo(s) removido(s). Sua coleção não foi alterada.`);}catch(e){storageText(e.message||'Limpeza não concluída. Sua coleção foi preservada.');}finally{storageBusy=false;storageControls();}
};
$('accountClose').onclick=$('accountGuest').onclick=()=>dialog.close();
$('accountLogin').onclick=()=>switchMode('login');$('accountRegister').onclick=()=>switchMode('register');$('accountReset').onclick=()=>switchMode('reset');
dialog.addEventListener('close',()=>{fields.password.value='';fields.confirm.value='';});
async function run(action){if(busy||!client)return;busy=true;render();try{await action();}catch{message('Não foi possível concluir. Confira os dados, a conexão e tente novamente.');}finally{busy=false;fields.password.value='';fields.confirm.value='';render();}}
form.addEventListener('submit',e=>{e.preventDefault();run(async()=>{
  const email=fields.email.value.trim(),password=fields.password.value;
  if((mode==='register'||mode==='change')&&(password.length<8||password!==fields.confirm.value)){message('Use pelo menos 8 caracteres e confirme a mesma senha.');return;}
  if(mode==='register'){
    const name=fields.name.value.trim();if(!name){message('Informe seu nome.');return;}
    const {data,error}=await client.auth.signUp({email,password,options:{data:{name},emailRedirectTo:redirect}});if(error)throw error;
    message(data.session?'Conta criada.':'Confira seu e-mail para confirmar o cadastro.');
  }else if(mode==='reset'){
    const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:redirect});if(error)throw error;message('Se o endereço estiver cadastrado, confira seu e-mail.');
  }else if(mode==='change'){
    if(!recovery||!session)throw Error();const {error}=await client.auth.updateUser({password});if(error)throw error;recovery=false;mode='login';message('Senha atualizada.');if(session?.user?.id!==identity)location.reload();
  }else{
    const {error}=await client.auth.signInWithPassword({email,password});if(error)throw error;message('Login realizado.');
  }
});});
$('accountLogout').onclick=()=>run(async()=>{if(storageBusy){message('Conclua a operação de armazenamento antes de sair.');return;}if(cloud?.dirty()&&!await cloud.flush()){message('Salvamento pendente. Exporte um backup e tente novamente antes de sair.');return;}const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;session=null;recovery=false;mode='login';form.reset();location.reload();});
render();message('Conectando ao serviço de contas…');
try{
  const response=await fetch('/api/auth-config',{cache:'no-store'});if(!response.ok)throw Error();
  const config=await response.json();if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url)||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.key))throw Error();
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
  client=createClient(config.url,config.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit',storageKey:'cardfolio-auth-v9'}});
  const gate=$('cloudGate');
  const unlock=()=>{document.body.classList.remove('cloud-loading');gate.hidden=true;};
  const fail=()=>{gate.firstChild.textContent='Não foi possível carregar sua coleção com segurança. ';$('cloudReload').hidden=false;};
  $('cloudReload').onclick=()=>location.reload();
  const showStatus=t=>{ $('cloudStatus').textContent=t; $('accountMessage').textContent=t; $('cloudRetry').hidden=!/Falha|Conflito|pendentes/.test(t); $('cloudBar').dataset.state=/Falha|Conflito|pendentes|Sem internet/.test(t)?'warning':/Salvando/.test(t)?'busy':/salva/.test(t)?'saved':'local'; storageControls(); };
  const pointers=new Set();
  window.addEventListener("pointerdown",e=>pointers.add(e.pointerId),true);
  for(const event of ["pointerup","pointercancel","lostpointercapture"])window.addEventListener(event,e=>pointers.delete(e.pointerId),true);
  window.addEventListener("blur",()=>pointers.clear());
  const sync=()=>{if(cloud&&navigator.onLine&&!document.hidden)return cloud.sync();};
  $('cloudRetry').onclick=()=>run(async()=>{await cloud?.retry();await sync();});
  $('cloudSync').onclick=()=>void sync();
  $('cloudImagesMigrate').onclick=async()=>{
    if(!cloud||!navigator.onLine||cloud.dirty()||document.querySelector('dialog[open]')){$('cloudImagesStatus').textContent='Feche os formulários e conclua os salvamentos antes de migrar.';return;}
    if(!window.confirm('Migrar imagens incorporadas para o Storage privado? Exporte um backup e feche as abas antigas do Cardfolio antes de continuar.'))return;
    $('cloudImagesMigrate').disabled=true;
    try{if(!await cloud.migrate())$('cloudImagesStatus').textContent='Migração não concluída. Verifique a sincronização e tente novamente.';}catch{$('cloudImagesStatus').textContent='Migração não concluída. Imagens locais preservadas.';}finally{$('cloudImagesMigrate').disabled=false;}
  };
  window.addEventListener('online',()=>void sync());
  window.addEventListener('offline',()=>{if(cloud)showStatus('Sem internet · '+(cloud.dirty()?'Alterações pendentes':'Coleção atual preservada'));});
  window.addEventListener('focus',()=>void sync());
  document.addEventListener('visibilitychange',()=>void sync());
  setInterval(()=>void sync(),15000);
  document.addEventListener('close',()=>void sync(),true);
  window.addEventListener('beforeunload',e=>{if(cloud?.dirty()){e.preventDefault();e.returnValue='';}});
  client.auth.onAuthStateChange((event,current)=>{
    const id=current?.user?.id||null;
    if(initialized&&id!==identity&&event!=='PASSWORD_RECOVERY'){if(channel)void client.removeChannel(channel);document.body.classList.add('cloud-loading');gate.hidden=false;location.reload();return;}
    session=current;
    if(event==='PASSWORD_RECOVERY'){recovery=true;mode='change';open();message('Escolha uma nova senha.');}
    if(!initialized){initialized=true;identity=id;setTimeout(async()=>{
      try{
        if(id){const bridge=window.cardfolioCloud;
          storageManager=safeStorage(client,id);const images=imageCodec=imageStorage(client,id,({phase,total,done,failed,unavailable})=>{if(phase==='read'){$('cloudImageWarning').hidden=!unavailable;$('cloudImageWarning').textContent=unavailable?`${unavailable} referência(s) de imagem indisponíveis. Cartas preservadas. Sincronize novamente ou restaure a imagem de um backup.`:'';}else $('cloudImagesStatus').textContent=`Verificando imagens: ${done+failed}/${total} referências`;},true);
          cloud=cloudLibrary(client,{...bridge,replace:l=>bridge.replace(l,x=>cloud.change(x)),confirm:t=>window.confirm(t),status:showStatus,imagesSaved:stats=>{if(stats)$('cloudImagesStatus').textContent=stats.inline?'Salvamento protegido: imagens locais mantidas no JSON.':stats.failed?`${stats.failed} referência(s) continuam no JSON; tente migrar novamente.`:stats.total?`${stats.done} referência(s) de imagem verificadas no Storage.`:'Nenhuma imagem incorporada nesta coleção.';},canReplace:()=>!document.querySelector('dialog[open]:not(#detailsDialog)')&&!pointers.size&&bridge.canReplace(),saved:()=>{$('cloudTime').textContent='Verificado '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',second:'2-digit'});}},sessionStorage,mergeLibrary,images,storageManager.commit);await cloud.start(id);$('cloudSync').hidden=false;$('cloudImagesMigrate').hidden=false;$('cloudImagesStatus').hidden=false;$('storagePanel').hidden=false;
          try{channel=client.channel('cardfolio-library-'+id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'cardfolio_libraries',filter:'user_id=eq.'+id},()=>{if(identity===id)void sync();}).subscribe(status=>{if(status==='SUBSCRIBED'&&identity===id)void sync();});}catch{ /* periodic fallback remains active */ }}
        else $('cloudStatus').textContent='Coleção local · visitante';
        unlock();
      }catch(e){console.warn("Cardfolio: falha de leitura",e?.code||e?.name||"unknown");fail();}
    },0);}
    render();
  });
  render();if(!recovery)message('');
}catch{message('Serviço de contas indisponível.');if(!localStorage.getItem('cardfolio-auth-v9')){document.body.classList.remove('cloud-loading');$('cloudGate').hidden=true;}else{$('cloudGate').firstChild.textContent='Não foi possível verificar sua conta. ';$('cloudReload').hidden=false;$('cloudReload').onclick=()=>location.reload();}}
