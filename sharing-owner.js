// The owner RPC uses the authenticated Supabase client; no admin credential.
export function sharingOwner({getClient,getSession,ready,canPublish,getRevision,getBinders,openAccount}){
 const $=id=>document.getElementById(id),dialog=$('shareDialog');
 let status=null,busy=false,epoch=0,owner=null;
 const tokenURL=(kind,token)=>`${location.origin}/compartilhar#${kind}=${token}`;
 const same=(id,e)=>id===getSession()?.user?.id&&e===epoch&&dialog.open;
 const say=t=>{$('shareMessage').textContent=t;};
 const current=()=>status?.shares?.find(x=>x.binderId===$('shareBinder').value);
 function render(){
  const s=current(),enabled=!!status?.enabled;
  $('shareAvailability').textContent=enabled?'Compartilhamento disponível.':'Compartilhamento desativado pelo administrador.';
  $('shareProfileName').disabled=busy||!enabled;$('shareProfileOn').disabled=busy||!enabled;
  $('shareProfileOff').disabled=busy||!status?.profile;
  $('shareProfileLink').hidden=!enabled||!status?.profile;
  $('shareProfileURL').value=enabled&&status?.profile?tokenURL('p',status.profile.token):'';
  $('shareVisibility').disabled=busy||!enabled;$('sharePrices').disabled=busy||!enabled||$('shareVisibility').value==='private';
  $('sharePublish').disabled=busy||!status||(!enabled&&$('shareVisibility').value!=='private');
  $('shareRevoke').disabled=busy||!s;$('shareRotate').disabled=busy||!enabled||!s;
  $('shareBinderLink').hidden=!enabled||!s;$('shareBinderURL').value=enabled&&s?tokenURL('f',s.token):'';
  $('shareBinder').disabled=busy;
 }
 function populate(){const s=current();$('shareVisibility').value=s?.visibility||'private';$('sharePrices').checked=!!s?.showPrices;render();}
 async function run(action,extra={}){
  if(busy||!ready()||!dialog.open)return;
  const id=getSession()?.user?.id,e=epoch;if(!id)return;
  if(['publish','rotate'].includes(action)&&!canPublish()){say('Aguarde a sincronização completa e tente novamente.');return;}
  busy=true;render();say('Consultando…');
  try{const {data,error}=await getClient().rpc('cardfolio_sharing_owner_v10',{p_action:action,...extra});if(error||!data||!Array.isArray(data.shares))throw Error();if(!same(id,e))return;
   status=data;$('shareProfileName').value=status.profile?.name||'';populate();say(action==='status'?'':action==='revoke'||action==='profile_off'?'Acesso revogado. Cópias já feitas não podem ser apagadas.':'Alteração salva.');
  }catch{if(same(id,e))say('Não foi possível concluir. Confira a conexão, a sincronização e a disponibilidade. Feche e reabra para atualizar.');}
  finally{if(same(id,e)){busy=false;render();}}
 }
 function open(preferred){if(!ready()){openAccount();return;}if(dialog.open)return;epoch++;owner=getSession()?.user?.id;status=null;busy=false;const bs=getBinders();$('shareBinder').replaceChildren(...bs.map(b=>{const o=document.createElement('option');o.value=b.id;o.textContent=b.name;return o;}));if(bs.some(b=>b.id===preferred))$('shareBinder').value=preferred;$('shareProfileName').value='';populate();dialog.showModal();void run('status');}
 $('shareButton').addEventListener('click',()=>open(window.cardfolio?.binder?.()?.id));
 $('shareProfileButton').addEventListener('click',()=>open(window.cardfolio?.binder?.()?.id));
 $('shareClose').onclick=()=>{if(!busy)dialog.close();};
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 dialog.addEventListener('close',()=>{epoch++;owner=null;status=null;busy=false;$('shareBinderURL').value='';$('shareProfileURL').value='';$('shareProfileName').value='';$('shareBinder').replaceChildren();say('');});
 $('shareBinder').onchange=populate;$('shareVisibility').onchange=render;
 $('shareProfileOn').onclick=()=>{const name=$('shareProfileName').value.trim();if(!name){say('Informe um nome público.');return;}if(confirm('Publicar este nome no seu perfil público? Qualquer pessoa com o link poderá vê-lo.'))void run('profile_on',{p_name:name});};
 $('shareProfileOff').onclick=()=>{if(confirm('Desativar o perfil público e revogar todos os fichários listados nele? Links não listados continuarão ativos.'))void run('profile_off');};
 $('sharePublish').onclick=()=>{const visibility=$('shareVisibility').value,p_binder=$('shareBinder').value;if(!p_binder)return;if(visibility==='private'){if(confirm('Revogar o acesso a este fichário?'))void run('revoke',{p_binder});return;}if(visibility==='public'&&!status?.profile){say('Ative o perfil público primeiro.');return;}if(!confirm('Compartilhar a versão salva deste fichário, inclusive futuras alterações? Qualquer pessoa com o link poderá visualizar. Imagens privadas e custos não serão publicados.'))return;void run('publish',{p_binder,p_visibility:visibility,p_prices:$('sharePrices').checked,p_revision:getRevision()});};
 $('shareRevoke').onclick=()=>{if(confirm('Revogar este link?'))void run('revoke',{p_binder:$('shareBinder').value});};
 $('shareRotate').onclick=()=>{if(confirm('Criar outro link e invalidar o anterior?'))void run('rotate',{p_binder:$('shareBinder').value,p_revision:getRevision()});};
 for(const [id,field] of [['shareCopyProfile','shareProfileURL'],['shareCopyBinder','shareBinderURL']])$(id).onclick=async()=>{const value=$(field).value;if(!value)return;try{await navigator.clipboard.writeText(value);say('Link copiado.');}catch{$(field).focus();$(field).select();say('Copie o link selecionado.');}};
 return {export:async()=>{if(!ready())throw Error();const id=getSession()?.user?.id;const {data,error}=await getClient().rpc('cardfolio_sharing_owner_v10',{p_action:'export'});if(error||!data||id!==getSession()?.user?.id)throw Error();return data;},reset:()=>{if(dialog.open&&owner!==getSession()?.user?.id)dialog.close();}};
}
