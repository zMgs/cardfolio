import {profileView,profileStore,compressAvatar} from './account-profile.js?v=9.0.8';
export function accountCenter({getSession,getClient,isReady,isBusy,isReadOnly=()=>false,canNavigate=()=>true,redirect,dialog,summary}){
 const $=id=>document.getElementById(id);
 let row=null,owner=null,loaded=false,working=false,custom=null,epoch=0,securityBusy=false;
 const user=()=>isReady()?getSession()?.user:null;
 const current=id=>!!id&&user()?.id===id;
 const say=t=>{$('profileMessage').textContent=t;};
 const security=t=>{$('profileSecurityMessage').textContent=t;};
 function stats(){const s=summary();$('profileBinders').textContent=s?.binders??'—';$('profileCards').textContent=s?.cards??'—';$('profileCapacity').textContent=s?`${s.occupied}/${s.capacity}`:'—';}
 function header(v){const img=$("headerAvatar"),initials=$("headerInitials"),name=$("headerAccountName"),label=$("headerAccountLabel");if(!img||!initials||!name||!label)return;name.textContent=v?.name||"Minha conta";label.hidden=!v;initials.textContent=v?.initials||"?";if(v?.photo){if(img.getAttribute("src")!==v.photo){img.hidden=false;initials.hidden=true;img.src=v.photo;}}else{img.removeAttribute("src");img.hidden=true;initials.hidden=false;}img.onerror=()=>{img.hidden=true;initials.hidden=false;};}
 function render(){
  const u=user();$('accountCenter').hidden=!u;
  if(!u){header(null);if(owner){epoch++;owner=null;row=null;loaded=false;working=false;custom=null;securityBusy=false;$('profileAvatar').removeAttribute('src');$('profileAvatar').hidden=true;$('profileInitials').hidden=false;for(const id of ['profileNameInput','profileFile'])$(id).value='';say('');security('');}return;}
  if(owner!==u.id){epoch++;owner=u.id;row=null;loaded=false;working=false;custom=null;securityBusy=false;$('profileNameInput').value='';$('profileFile').value='';$('profileMode').value='initials';$('profileFileRow').hidden=true;say('');security('');}
  const v=profileView(u,row);header(v);$('profileName').textContent=v.name;$('profileEmail').textContent=v.email;$('profileVerified').textContent=v.verified?'E-mail confirmado':'E-mail não confirmado';$('profileInitials').textContent=v.initials;$('profileEmailMethod').textContent=v.emailLinked?'Vinculado':'Não vinculado';$('profileGoogleMethod').textContent=v.googleLinked?'Vinculado':'Não vinculado';
  const img=$('profileAvatar');if(v.photo){if(img.getAttribute('src')!==v.photo){img.hidden=false;$('profileInitials').hidden=true;img.src=v.photo;}}else{img.removeAttribute('src');img.hidden=true;$('profileInitials').hidden=false;}
  $('profileFields').disabled=!loaded||working||isBusy()||isReadOnly();$('profileRefresh').disabled=working||isBusy();$('profileReset').disabled=!v.verified||!v.emailLinked||securityBusy||isBusy()||isReadOnly();
  $('profileMode').querySelector('[value=google]').disabled=!v.google;photoControls();
  $('profilePhotoHint').textContent=v.google?'A foto do Google é opcional e carrega diretamente do Google.':'Foto Google indisponível nesta sessão. Você pode usar iniciais ou uma foto personalizada.';
  $('profileImport').disabled=isReadOnly();stats();
 }
 function photoControls(){const mode=$('profileMode').value;$('profileFileRow').hidden=mode!=='custom';$('profileRemove').hidden=mode==='initials';}
 function draft(){const v=profileView(user(),row);$('profileNameInput').value=v.name;$('profileMode').value=v.mode;custom=v.custom;$('profileFile').value='';photoControls();}
 async function refresh(){const u=user();if(!u||working||isBusy())return;render();const id=u.id,token=++epoch;working=true;loaded=false;render();say('Carregando perfil…');try{const result=await profileStore(getClient(),id,()=>current(id)).read();if(token!==epoch||!current(id))return;row=result;loaded=true;draft();say(result?'Perfil carregado.':'Personalize seu perfil quando quiser.');}catch{if(token===epoch&&current(id))say('Perfil indisponível. A coleção continua independente. Recarregue para tentar novamente.');}finally{if(token===epoch){working=false;render();}}}
 $('profileAvatar').onerror=()=>{$('profileAvatar').hidden=true;$('profileInitials').hidden=false;};
 $('profileRefresh').onclick=()=>void refresh();
 $('profileMode').onchange=photoControls;
 $('profileRemove').onclick=()=>{if(!loaded||working||isBusy()||isReadOnly()||!current(owner))return;custom=null;$('profileMode').value='initials';$('profileFile').value='';photoControls();say('Foto marcada para remoção. Clique em Salvar perfil para confirmar.');};
 $('profileFile').onchange=async()=>{const file=$('profileFile').files?.[0],id=owner,token=epoch;if(!file||!loaded||working||isReadOnly()||!current(id))return;working=true;render();say('Preparando foto…');try{const photo=await compressAvatar(file);if(token===epoch&&current(id)){custom=photo;say('Foto pronta. Clique em Salvar perfil para confirmar.');}}catch(e){if(token===epoch&&current(id))say(e.message||'Não foi possível preparar a foto.');}finally{if(token===epoch){working=false;$('profileFile').value='';render();}}};
 $('profileForm').onsubmit=async e=>{e.preventDefault();const id=owner,token=epoch;if(!loaded||working||isBusy()||isReadOnly()||!current(id))return;const name=$('profileNameInput').value,mode=$('profileMode').value;if(mode==='google'&&!profileView(user(),row).google){say('Foto do Google indisponível. Escolha outra opção.');return;}working=true;render();say('Salvando perfil…');try{const result=await profileStore(getClient(),id,()=>current(id)).save(name,mode,custom);if(token===epoch&&current(id)){row=result;draft();say('Perfil salvo.');}}catch{if(token===epoch&&current(id))say('Não foi possível salvar o perfil. Confira a foto, o nome e a conexão; tente novamente.');}finally{if(token===epoch){working=false;render();}}};
 $('profileReset').onclick=async()=>{const u=user(),id=u?.id,v=profileView(u,row);if(!u||!v.verified||!v.emailLinked||securityBusy||isBusy()||isReadOnly()||!window.confirm('Enviar um link para alterar a senha ao e-mail confirmado desta conta?'))return;securityBusy=true;render();security('Enviando link…');try{const {error}=await getClient().auth.resetPasswordForEmail(v.email,{redirectTo:redirect});if(error)throw error;if(current(id))security('Confira seu e-mail. Use o link para escolher a nova senha.');}catch{if(current(id))security('Não foi possível enviar agora. Confira a conexão e tente mais tarde.');}finally{if(current(id)){securityBusy=false;render();}}};
 for(const [id,target] of [['profileCollection','collectionButton'],['profileExport','exportButton'],['profileImport','importButton']])$(id).onclick=()=>{if(!user()||working||isBusy()||!canNavigate()||(id==='profileImport'&&isReadOnly()))return;dialog.close();$(target).click();};
 return {render,refresh};
}
