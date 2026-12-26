// Preview-only client. The server-side membership check is the authorization boundary.
const STAGING='https://eseriesfgzxypchgxurr.supabase.co';
const $=id=>document.getElementById(id);
let client=null,epoch=0,working=false,current=null,authorizedUid=null;
function node(tag,value,cls){const e=document.createElement(tag);if(value!==undefined)e.textContent=String(value);if(cls)e.className=cls;return e;}
function deny(title,detail,login=false){epoch++;current=null;authorizedUid=null;$('console').hidden=true;for(const id of ['metrics','invites','budgets','storage','events','slot'])$(id).replaceChildren();$('email').value='';$('actionStatus').textContent='';$('gate').hidden=false;$('gateTitle').textContent=title;$('gateText').textContent=detail;$('loginLink').hidden=!login;}
const integer=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const fmt=n=>integer(n).toLocaleString('pt-BR');
function setStatus(s,error=false){$('actionStatus').textContent=s;$('actionStatus').classList.toggle('error',error);}
function row(a,b,button){const d=node('div',undefined,'row'),col=node('div');col.append(node('strong',a),node('div',b,'muted'));d.append(col);if(button)d.append(button);return d;}
function bar(parent,label,used,limit){const a=node('div',label+' · '+fmt(used)+' / '+fmt(limit));const track=node('div',undefined,'bar'),fill=node('div',undefined,'fill');fill.style.width=Math.min(100,100*integer(used)/Math.max(1,integer(limit)))+'%';track.append(fill);parent.append(a,track);}
function render(d){
 if(d?.environment!=='staging'||!Array.isArray(d.invites)||!Array.isArray(d.budget)||!Array.isArray(d.events)||!d.storage)throw Error('Invalid response');
 current=d;$('gate').hidden=true;$('console').hidden=false;$('asOf').textContent='Atualizado em '+new Date(d.asOf).toLocaleString('pt-BR');
 const metrics=$('metrics');metrics.replaceChildren();
 for(const [label,value] of [['Contas',fmt(d.accounts)],['Confirmadas',fmt(d.confirmedAccounts)],['Coleções',fmt(d.libraries)],['Vagas livres',fmt(d.free)+'/10']]){const box=node('div',undefined,'metric');box.append(node('span',label),node('strong',value));metrics.append(box);}
 const slots=$('slot'),prior=slots.value;slots.replaceChildren();
 const used=new Set(d.invites.map(i=>i.slot));for(let n=1;n<=10;n++)if(!used.has(n)){const o=node('option','Vaga '+n);o.value=String(n);slots.append(o);}
 if([...slots.options].some(o=>o.value===prior))slots.value=prior;
 $('add').disabled=working||slots.options.length===0;
 const list=$('invites');list.replaceChildren();
 if(!d.invites.length)list.append(node('p','Nenhum convite no Staging.'));
 for(const i of d.invites){const b=node('button',i.enabled?'Pausar':'Reativar','secondary');b.type='button';b.disabled=working;b.onclick=()=>{if(confirm((i.enabled?'Pausar':'Reativar')+' o convite da vaga '+i.slot+'? Isso não encerra sessões existentes.'))void run(i.enabled?'pause':'resume',i.slot,null);};list.append(row('Vaga '+i.slot+' · '+i.email,(i.enabled?'Autorizado':'Pausado')+' · '+(i.accountExists?'Conta criada':'Aguardando cadastro'),b));}
 $('budgets').replaceChildren();const names={catalog:'Catálogo',legacy:'Catálogo legado',image:'Imagens',myp:'MYP Cards'};for(const x of d.budget)bar($('budgets'),names[x.kind]||'Outro',x.used,x.limit);
 $('storage').replaceChildren();bar($('storage'),'Arquivos',d.storage.objects,d.storage.limit);$('storage').append(node('p',(integer(d.storage.bytes)/1048576).toFixed(2)+' MiB conhecidos · '+fmt(d.storage.unknownSizes)+' sem tamanho informado'));
 $('events').replaceChildren();const actions={invite:'Convite autorizado',pause:'Convite pausado',resume:'Convite reativado'};for(const x of d.events)$('events').append(row(actions[x.action]||'Alteração','Vaga '+x.slot+' · '+new Date(x.at).toLocaleString('pt-BR')));if(!d.events.length)$('events').append(node('p','Nenhuma alteração registrada.'));
}
async function run(action='overview',slot=null,email=null){
 if(working||!client)return;working=true;const token=++epoch;$('refresh').disabled=true;$('add').disabled=true;for(const b of $('invites').querySelectorAll('button'))b.disabled=true;
 try{const {data:{session},error:authError}=await client.auth.getSession();if(token!==epoch)return;if(authError||!session){deny('Sessão necessária','Entre no Cardfolio neste mesmo endereço de Staging.',true);return;}
 const uid=session.user?.id;if(!uid){deny('Sessão necessária','Entre novamente no Staging.',true);return;}if(authorizedUid&&authorizedUid!==uid){deny('Conta alterada','Reabra a central para verificar a nova conta.',true);return;}authorizedUid=uid;
 const {data,error}=await client.rpc('cardfolio_admin_console_v1',{p_action:action,p_slot:slot,p_email:email});if(token!==epoch)return;
 if(error){if(error.code==='42501'||error.code==='PGRST301'){deny('Acesso administrativo restrito','Esta conta não possui autorização administrativa ou a sessão expirou.');return;}throw Error('Request failed');}
 working=false;render(data);if(action!=='overview'){if(action==='invite')$('email').value='';setStatus('Alteração registrada no Staging.');}else setStatus('');
 }catch{if(token===epoch){if(!current)deny('Central indisponível','Não foi possível verificar o acesso. Reabra a página e tente novamente.',true);else deny('Central indisponível','Não foi possível confirmar os dados. Reabra a central para consultar o estado atual.',true);}}
 finally{working=false;$('refresh').disabled=false;if(current){$('add').disabled=$('slot').options.length===0;for(const b of $('invites').querySelectorAll('button'))b.disabled=false;}}
}
$('refresh').onclick=()=>void run();
$('inviteForm').onsubmit=e=>{e.preventDefault();if(!current)return;const slot=Number($('slot').value),email=$('email').value.trim().toLowerCase();if(!Number.isInteger(slot)||slot<1||slot>10||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setStatus('Informe vaga e e-mail válidos.',true);return;}if(confirm('Autorizar '+email+' na vaga '+slot+' do STAGING?'))void run('invite',slot,email);};
async function init(){try{const r=await fetch('/api/auth-config',{cache:'no-store'});if(!r.ok)throw Error();const config=await r.json();if(config.url!==STAGING||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.key||'')){deny('Central disponível apenas em Staging','O ambiente oficial permanece inalterado.');return;}
 const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.50.0/+esm');
 client=createClient(config.url,config.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'cardfolio-auth-v9'}});
 client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||!session||(authorizedUid&&session.user?.id!==authorizedUid))deny('Sessão necessária','Entre no Cardfolio neste mesmo endereço de Staging.',true);});
 await run();
 }catch{deny('Central indisponível','Não foi possível verificar o ambiente de homologação.',true);}}
window.addEventListener('pagehide',()=>deny('Sessão necessária','Reabra a página para validar o acesso.'));
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
void init();
