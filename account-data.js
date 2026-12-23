// Separate personal export and explicit two-stage deletion. No admin key in the browser.
export function personalExport(user,profile,library,pending=false){
 if(!user?.id||!library||library.version!==1)throw Error('Dados indisponíveis');
 const json=JSON.stringify(library);
 return {format:'cardfolio-personal-data-v1',exportedAt:new Date().toISOString(),account:{id:user.id,email:user.email||null,createdAt:user.created_at||null,emailConfirmed:!!user.email_confirmed_at,providers:[...new Set((user.identities||[]).map(i=>i.provider).filter(x=>typeof x==='string'))]},profile:profile?{display_name:profile.display_name,avatar_mode:profile.avatar_mode,avatar_data:profile.avatar_data}:null,collection:library,notes:{pendingLocalChanges:!!pending,unavailablePrivateImages:json.includes('cf-image:v1:'),notAnImportableBackup:true}};
}
export function accountData({getSession,getClient,ready,canBegin,isBusy,freeze,onDeleted,snapshot,pending,dialog}){
 const $=id=>document.getElementById(id);let owner=null,state='unknown',working=false,codeSent=false,readyAt=0,epoch=0;
 const user=()=>ready()?getSession()?.user:null;
 const same=(id,e)=>user()?.id===id&&epoch===e;
 const say=t=>{$('dataMessage').textContent=t;};
 function render(){const u=user();if(owner!==u?.id){owner=u?.id||null;state='unknown';codeSent=false;working=false;readyAt=0;epoch++;$('deleteCode').value='';$('deleteConfirm').value='';$('deleteAck').checked=false;say('');}
  const locked=state==='waiting'||state==='deleting'||state==='busy';
  $('profilePersonalExport').disabled=!u||working||isBusy();$('deleteRefresh').disabled=!u||working;
  $('deleteNew').hidden=state!=='none';$('deletePending').hidden=!locked;
  $('deleteUnavailable').hidden=state!=='disabled'&&state!=='unknown';$('deleteUnavailable').textContent=state==='disabled'?'Exclusão ainda não habilitada pelo administrador.':'Consulte a disponibilidade antes de iniciar.';
  $('deleteSend').disabled=working||!canBegin()||!u?.email_confirmed_at;
  $('deleteCodeRow').hidden=!codeSent;$('deleteBegin').disabled=working||!codeSent||!canBegin()||!$('deleteAck').checked||$('deleteConfirm').value!=='EXCLUIR'||!/^\d{6,10}$/.test($('deleteCode').value);
  $('deleteCancel').hidden=state!=='waiting';$('deleteCancel').disabled=working;
  const seconds=Math.max(0,Math.ceil((readyAt-Date.now())/1000));$('deleteFinish').disabled=working||state==='busy'||(state==='waiting'&&seconds>0);
  const banner=$('deletionReviewBanner');if(banner){banner.hidden=state!=='waiting';$('deletionReviewText').textContent=seconds?`Exclusão solicitada · ${seconds}s de espera. Você pode consultar sua coleção.`:'Exclusão solicitada · Você pode confirmar ou cancelar. Nada será excluído automaticamente.';}
  $('deleteState').textContent=state==='waiting'?`Solicitação confirmada. ${seconds?`Aguarde ${seconds}s antes da exclusão.`:'Pronta para exclusão definitiva.'} Você pode fechar esta janela, consultar sua coleção e retornar para confirmar ou cancelar. As alterações permanecem bloqueadas. Nada será excluído automaticamente.`:state==='busy'?'Exclusão em andamento. Atualize o estado antes de tentar novamente.':'Exclusão iniciada; não pode ser cancelada. Se interrompida, retome a operação.';
 }
 async function api(action,extra={}){const s=getSession();if(!s?.access_token)throw Error('Sessão indisponível');const r=await fetch('/api/account-deletion',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(action==='finish'?65000:15000),headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.access_token},body:JSON.stringify({action,...extra})});const result=await r.json();if(!r.ok)throw Error(result.error==='code'?'Código inválido ou expirado.':r.status===429?'Limite de tentativas. Tente mais tarde.':result.error==='verified_email_required'?'E-mail confirmado necessário.':'Operação não confirmada. Atualize o estado antes de tentar novamente.');return result;}
 function apply(result){if(!['none','disabled','waiting','deleting','busy','code_sent','deleted'].includes(result.state))throw Error('Resposta inesperada');if(result.state==='code_sent'){codeSent=true;say('Confira seu e-mail e digite o código.');return;}if(result.state==='deleted'){onDeleted(owner);return;}
  state=result.state;readyAt=Date.parse(result.ready_at)||readyAt;const locked=['waiting','deleting','busy'].includes(state);if(locked){codeSent=false;$('deleteCode').value='';$('deleteConfirm').value='';$('deleteAck').checked=false;document.getElementById('accountDataSection').open=true;}freeze(locked,state);}
 async function run(action,extra={}){if(working||!user())return;const id=owner,e=epoch;working=true;render();say('Consultando serviço…');if(action==='finish'){state='busy';freeze(true,state);render();}try{const result=await api(action,extra);if(same(id,e)){say('');apply(result);}}catch(err){if(same(id,e)){say(err.message||'Operação não confirmada.');if(action==='finish'){try{const status=await api('status');if(same(id,e))apply(status);}catch{/* retain hard lock until status is verified */}}}}finally{if(same(id,e)){working=false;render();}}}
 $('deleteRefresh').onclick=()=>void run('status');$('deleteSend').onclick=()=>{if(canBegin())void run('send');};
 for(const id of ['deleteCode','deleteConfirm','deleteAck'])$(id).addEventListener('input',render);
 $('deleteBegin').onclick=()=>{if(!$('deleteBegin').disabled&&confirm('Confirmar solicitação? Sua conta ficará temporariamente somente para leitura.'))void run('begin',{code:$('deleteCode').value,confirmation:'EXCLUIR'});};
 $('deleteCancel').onclick=()=>{if(state==='waiting'&&confirm('Cancelar a solicitação antes de excluir arquivos?'))void run('cancel');};
 $('deleteFinish').onclick=()=>{if(!$('deleteFinish').disabled&&confirm('Excluir definitivamente sua conta e seus arquivos privados? Esta etapa não pode ser cancelada.'))void run('finish',{confirmation:'EXCLUIR'});};
 $('profilePersonalExport').onclick=async()=>{const u=user(),e=epoch;if(!u||working||isBusy())return;working=true;render();say('Preparando dados…');try{const {data,error}=await getClient().from('cardfolio_profiles').select('display_name,avatar_mode,avatar_data').eq('user_id',u.id).maybeSingle();if(error)throw error;if(!same(u.id,e))return;const result=personalExport(u,data,snapshot(),pending());if(!confirm('Este arquivo contém dados pessoais e sua coleção em texto legível. Guarde-o em local privado. Continuar?')){say('Exportação cancelada.');return;}const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='cardfolio-meus-dados-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);say(result.notes.unavailablePrivateImages?'Dados exportados; algumas imagens privadas estão indisponíveis.':'Dados exportados. Este arquivo não substitui o backup importável.');}catch{if(same(u.id,e))say('Não foi possível exportar os dados.');}finally{if(same(u.id,e)){working=false;render();}}};
 setInterval(()=>{if(user()&&(dialog.open||state==='waiting'))render();},1000);
 return {render,refresh:()=>{render();return run('status');},working:()=>working};
}
