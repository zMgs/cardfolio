// The owner RPC uses the authenticated Supabase client; no admin credential.
// Canvas creates a bounded derivative from the already hydrated owner-only cover. No Storage path is sent.
export async function createCoverPreview(value){
 if(typeof value!=='string'||value.length>500000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Capa indisponível');
 const image=new Image();image.src=value;await image.decode();
 if(!image.naturalWidth||!image.naturalHeight||image.naturalWidth*image.naturalHeight>40000000)throw Error('Capa inválida');
 const canvas=document.createElement('canvas');
 for(const max of [320,256,192,128]){
  const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const encoded=canvas.toDataURL('image/jpeg',.7).split(',')[1];if(encoded&&encoded.length<=32000&&encoded.startsWith('/9j/'))return encoded;
 }
 throw Error('Prévia muito grande');
}
export function sharingOwner({getClient,getSession,ready,canPublish,getRevision,getBinders,openAccount}){
 const $=id=>document.getElementById(id),dialog=$('shareDialog');
 let status=null,busy=false,epoch=0,owner=null,coverStatus=null,refreshBusy=false,lastRefresh=null,lastAttempt=0;
 const coverRpc=async(p_action,extra={})=>{const {data,error}=await getClient().rpc('cardfolio_cover_owner_v10',{p_action,...extra});if(error)throw error;if(!Array.isArray(data?.covers))throw Error('COVER_RESPONSE');return data;};
 const coverFor=()=>getBinders().find(b=>b.id===$('shareBinder').value)?.coverImage;
 const coverConsent=()=>coverStatus?.covers?.find(c=>c.binderId===$('shareBinder').value);
 const hasLocalCover=v=>typeof v==='string'&&v.startsWith('data:image/jpeg;base64,');
 // Invoked after a saved library revision (including remote updates). A stale revision or revoked consent is rejected by SQL.
 async function refreshCovers(){
  const id=getSession()?.user?.id,rev=getRevision(),key=id+':'+rev;
  if(!id||!ready()||!canPublish()||rev==null||refreshBusy||busy||key===lastRefresh||Date.now()-lastAttempt<5000)return;
  refreshBusy=true;lastAttempt=Date.now();let ok=true;
  const still=()=>id===getSession()?.user?.id&&ready()&&canPublish()&&getRevision()===rev;
  try{const cs=await coverRpc('status');if(!still()||!cs.enabled)return;
   for(const c of cs.covers.filter(c=>c.needsRefresh)){
    if(!still())return;const source=getBinders().find(b=>b.id===c.binderId)?.coverImage;if(!hasLocalCover(source)){ok=false;continue;}
    try{const preview=await createCoverPreview(source);if(!still())return;await coverRpc('refresh',{p_binder:c.binderId,p_revision:rev,p_preview:preview,p_consent:c.consent});}catch{ok=false;}
   }
   if(still()&&ok)lastRefresh=key;
  }catch{/* normal collection sync must not fail on preview publication */}finally{refreshBusy=false;}
 }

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
  const c=coverConsent(),hasCover=hasLocalCover(coverFor()),listed=s?.visibility==='public';
  $('shareCoverEnable').disabled=busy||!enabled||!coverStatus||!listed||!hasCover;
  $('shareCoverDisable').disabled=busy||!c;
  $('shareCoverEnable').textContent=c?'Atualizar prévia da capa':'Autorizar capa pública';
  $('shareCoverStatus').textContent=!coverStatus?'Controle de capa indisponível.':!listed?'Salve o fichário como público antes de autorizar a capa.':c?(c.hasPreview?'Capa autorizada · futuras alterações serão publicadas.':'Capa autorizada · aguardando imagem/sincronização.'):(hasCover?'Capa privada. Autorize se desejar mostrá-la na vitrine.':'Nenhuma capa personalizada disponível.');
 }
 function populate(){const s=current();$('shareVisibility').value=s?.visibility||'private';$('sharePrices').checked=!!s?.showPrices;render();}
 async function run(action,extra={}){
  if(busy||!ready()||!dialog.open)return;
  const id=getSession()?.user?.id,e=epoch;if(!id)return;
  if(['publish','rotate'].includes(action)&&!canPublish()){say('Aguarde a sincronização completa e tente novamente.');return;}
  busy=true;render();say('Consultando…');
  try{const {data,error}=await getClient().rpc('cardfolio_sharing_owner_v10',{p_action:action,...extra});if(error||!data||!Array.isArray(data.shares))throw Error();if(!same(id,e))return;
   status=data;try{const cs=await coverRpc('status');if(!same(id,e))return;coverStatus=cs;}catch{coverStatus=null;}if(!same(id,e))return;$('shareProfileName').value=status.profile?.name||'';populate();say(action==='status'?'':action==='revoke'||action==='profile_off'?'Acesso revogado. Cópias já feitas não podem ser apagadas.':'Alteração salva.');
  }catch{if(same(id,e))say('Não foi possível concluir. Confira a conexão, a sincronização e a disponibilidade. Feche e reabra para atualizar.');}
  finally{if(same(id,e)){busy=false;render();}}
 }
 function open(preferred){if(!ready()){openAccount();return;}if(dialog.open)return;epoch++;owner=getSession()?.user?.id;status=null;coverStatus=null;busy=false;const bs=getBinders();$('shareBinder').replaceChildren(...bs.map(b=>{const o=document.createElement('option');o.value=b.id;o.textContent=b.name;return o;}));if(bs.some(b=>b.id===preferred))$('shareBinder').value=preferred;$('shareProfileName').value='';populate();dialog.showModal();void run('status');}
 $('shareButton').addEventListener('click',()=>open(window.cardfolio?.binder?.()?.id));
 $('shareProfileButton').addEventListener('click',()=>open(window.cardfolio?.binder?.()?.id));
 $('shareClose').onclick=()=>{if(!busy)dialog.close();};
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 dialog.addEventListener('close',()=>{epoch++;owner=null;status=null;coverStatus=null;busy=false;$('shareBinderURL').value='';$('shareProfileURL').value='';$('shareProfileName').value='';$('shareBinder').replaceChildren();say('');});
 $('shareBinder').onchange=populate;$('shareVisibility').onchange=render;
 $('shareProfileOn').onclick=()=>{const name=$('shareProfileName').value.trim();if(!name){say('Informe um nome público.');return;}if(confirm('Publicar este nome no seu perfil público? Qualquer pessoa com o link poderá vê-lo.'))void run('profile_on',{p_name:name});};
 $('shareProfileOff').onclick=()=>{if(confirm('Desativar o perfil público e revogar todos os fichários listados nele? Links não listados continuarão ativos.'))void run('profile_off');};
 $('sharePublish').onclick=()=>{const visibility=$('shareVisibility').value,p_binder=$('shareBinder').value;if(!p_binder)return;if(visibility==='private'){if(confirm('Revogar o acesso a este fichário?'))void run('revoke',{p_binder});return;}if(visibility==='public'&&!status?.profile){say('Ative o perfil público primeiro.');return;}if(!confirm('Compartilhar a versão salva deste fichário, inclusive futuras alterações? Qualquer pessoa com o link poderá visualizar. Imagens privadas e custos não serão publicados. Você pode autorizar uma prévia da capa separadamente.'))return;void run('publish',{p_binder,p_visibility:visibility,p_prices:$('sharePrices').checked,p_revision:getRevision()});};
 $('shareRevoke').onclick=()=>{if(confirm('Revogar este link?'))void run('revoke',{p_binder:$('shareBinder').value});};
 $('shareRotate').onclick=()=>{if(confirm('Criar outro link e invalidar o anterior?'))void run('rotate',{p_binder:$('shareBinder').value,p_revision:getRevision()});};
 // The focus/visibility events and periodic polling can start a read while canvas is decoding.
 // Wait only for the same saved revision; never silently authorize a new image or retry a mutation.
 async function waitCoverReady(still){
  for(let i=0;i<25;i++){
   if(!still())throw Error('COVER_CHANGED');
   if(canPublish())return;
   await new Promise(resolve=>setTimeout(resolve,200));
  }
  if(!still())throw Error('COVER_CHANGED');
  if(!canPublish())throw Error('COVER_SYNC');
 }
 function coverError(error){
  const reason=String(error?.message||'');
  const messages={COVER_CHANGED:'A coleção mudou durante a autorização. Feche a janela, sincronize e confira a capa antes de autorizar novamente. [CAPA-REV]',COVER_SYNC:'A sincronização ainda está em andamento. Tente novamente após concluir. [CAPA-SYNC]',COVER_RESPONSE:'Resposta inesperada do serviço de capas. [CAPA-RESPOSTA]', 'Refresh saved binder first':'A revisão salva mudou. Feche a janela e sincronize antes de tentar novamente. [CAPA-REV]', 'Invalid cover preview':'O servidor não reconheceu a capa salva ou a miniatura JPEG. [CAPA-FORMATO]', 'Public binder required':'Salve o fichário como listado no perfil público. [CAPA-PUBLICO]', 'Sharing disabled':'Compartilhamento desativado pelo administrador. [CAPA-OFF]', 'Account read only':'A conta está em modo somente leitura. [CAPA-BLOQUEIO]', 'Verified account required':'Entre novamente com sua conta confirmada. [CAPA-CONTA]', 'Capa indisponível':'A imagem da capa não está disponível no navegador. [CAPA-LOCAL]', 'Capa inválida':'A imagem da capa é inválida. [CAPA-LOCAL]', 'Prévia muito grande':'A miniatura ultrapassou o limite. [CAPA-TAMANHO]'};
  if(Object.prototype.hasOwnProperty.call(messages,reason))return messages[reason];
  const code=String(error?.code||'');
  return 'Não foi possível alterar a capa pública. '+(/^[A-Z0-9]{5,10}$/.test(code)?'[CAPA-'+code+']':'[CAPA-IMAGEM/REDE]');
 }
 async function changeCover(action){
  if(busy||!ready()||!dialog.open)return;const id=getSession()?.user?.id,e=epoch,binder=$('shareBinder').value,rev=getRevision();
  if(!id||!binder)return;
  if(action==='enable'&&rev==null){say('Aguarde a sincronização completa e tente novamente. [CAPA-SYNC]');return;}
  if(!confirm(action==='enable'?'Autorizar a publicação de uma miniatura desta capa e das futuras capas deste fichário? Qualquer visitante do perfil poderá vê-la.':'Remover a prévia pública da capa e cancelar a autorização?'))return;
  busy=true;render();say('Consultando…');
  try{let extra={p_binder:binder};if(action==='enable'){const source=coverFor();const still=()=>same(id,e)&&ready()&&getRevision()===rev&&$('shareBinder').value===binder&&coverFor()===source;await waitCoverReady(still);const preview=await createCoverPreview(source);await waitCoverReady(still);extra={...extra,p_revision:rev,p_preview:preview};}
   const cs=await coverRpc(action,extra);if(!same(id,e))return;coverStatus=cs;lastRefresh=null;say(action==='enable'?'Prévia da capa publicada.':'Prévia revogada. Cópias já feitas não podem ser apagadas.');
  }catch(error){if(same(id,e))say(coverError(error));}
  finally{if(same(id,e)){busy=false;render();}}
 }
 $('shareCoverEnable').onclick=()=>void changeCover('enable');$('shareCoverDisable').onclick=()=>void changeCover('disable');
 for(const [id,field] of [['shareCopyProfile','shareProfileURL'],['shareCopyBinder','shareBinderURL']])$(id).onclick=async()=>{const value=$(field).value;if(!value)return;try{await navigator.clipboard.writeText(value);say('Link copiado.');}catch{$(field).focus();$(field).select();say('Copie o link selecionado.');}};
 return {refreshCovers,export:async()=>{if(!ready())throw Error();const id=getSession()?.user?.id;const {data,error}=await getClient().rpc('cardfolio_sharing_owner_v10',{p_action:'export'});if(error||!data||id!==getSession()?.user?.id)throw Error();return data;},reset:()=>{if(dialog.open&&owner!==getSession()?.user?.id)dialog.close();}};
}
