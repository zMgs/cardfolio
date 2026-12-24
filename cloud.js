// Account library: optimistic revision checks, serialized writes, no guest writes.
export function cloudLibrary(client, ui, storage=sessionStorage, merge=null, codec=null, commit=null, isCurrent=()=>true){
  let base=null;
  let owner=null, revision=null, pending=null, running=null, blocked=false, ready=false, reading=null, generation=0;
  const key=()=>`cardfolio-pending-v9:${owner}`;
  const table=()=>client.from('cardfolio_libraries');
  const status=t=>ui.status(t);
  const decode=async library=>ui.clean(codec?await codec.decode(library):library);
  function remember(){try{storage.setItem(key(),JSON.stringify({revision,library:pending,base}));}catch{status('Alterações não salvas; exporte um backup.');}}
  function clear(){try{storage.removeItem(key());}catch{}}
  async function start(id){
    owner=id;ready=false;blocked=false;pending=null;
    const {data,error}=await table().select('library,revision').eq('user_id',id).maybeSingle();
    if(error)throw error;
    if(!isCurrent())throw Error('Conta alterada');
    revision=data?.revision??null;
    let library=data?await decode(data.library):null; base=library;
    if(!isCurrent())throw Error('Conta alterada');
    let draft;try{draft=JSON.parse(storage.getItem(key())||'null');}catch{}
    if(draft?.library){
      if(draft.revision===revision && ui.confirm('Há alterações não enviadas desta conta. Recuperar agora?')){library=ui.clean(draft.library);pending=library;}
      else if(ui.confirm('Exportar alterações pendentes desta conta antes de continuar?')){ui.download(draft.library);clear();}
      else throw Error('Alterações pendentes preservadas.');
    }
    if(!library){library=ui.confirm('Copiar a coleção local de visitante para esta nova conta? Ela permanecerá no navegador. Cancelar inicia um fichário vazio.')?ui.guest():ui.empty();pending=library;}
    if(!isCurrent())throw Error('Conta alterada');ui.replace(library);ready=true;
    if(pending){remember();await flush();}else {status('Coleção salva na nuvem');ui.saved?.();}
  }
  function change(library){if(!ready||!isCurrent())return false;generation++;pending=library;remember();status('Alterações pendentes');void flush();return true;}
  async function flush(){
    if(running)return running;
    if(!ready||blocked||!isCurrent())return false;
    if(!pending)return true;
    running=(async()=>{
      let attempts=0;
      while(pending){
        const snapshot=pending;pending=null;status('Salvando na nuvem…');
        try{
          if(!isCurrent())throw Error('Conta alterada');
          const encoded=codec?await codec.encode(snapshot):{library:snapshot};
          if(!isCurrent())throw Error('Conta alterada');
          const direct=library=>{
            if(!isCurrent())throw Error('Conta alterada');
            const query=revision===null?table().insert({user_id:owner,library}):table().update({library}).eq('user_id',owner).eq('revision',revision);
            return query.select('revision').maybeSingle();
          };
          const {data,error,inline}=commit?await commit(revision,encoded.library,snapshot,direct):await direct(encoded.library);
          if(!isCurrent())throw Error('Conta alterada');
          if(error||!data){
            if(error?.code==='CF001'&&codec&&attempts++<3){pending=pending||snapshot;remember();continue;}
            if((!data&&!error||error?.code==='23505')&&merge&&base&&attempts++<3&&ui.canReplace?.()!==false){
              const latest=await table().select('library,revision').eq('user_id',owner).maybeSingle();
              if(latest.error||!latest.data)throw latest.error||Error('Coleção indisponível');
              if(!isCurrent()||ui.canReplace?.()===false)throw Error("Edição em andamento ou conta alterada");
              const remote=await decode(latest.data.library);
              if(!isCurrent()||ui.canReplace?.()===false)throw Error("Edição em andamento ou conta alterada");
              const result=merge(base,pending||snapshot,remote);
              if(result.library&&latest.data.revision!==revision){
                base=remote;revision=latest.data.revision;pending=ui.clean(result.library);remember();ui.replace(pending);continue;
              }
            }
            if(!data&&!error||error?.code==='23505')blocked=!(merge&&base&&ui.canReplace?.()===false);throw error||Error('Conflito de revisão');
          }
          revision=data.revision;base=snapshot;if(pending)remember();else clear();ui.imagesSaved?.(inline?{total:encoded.stats?.total||0,done:0,failed:encoded.stats?.total||0,inline:true}:encoded.stats);
        }catch(e){console.warn("Cardfolio: falha de salvamento",e?.code||e?.name||"unknown");pending=pending||snapshot;remember();status(blocked?'Conflito: alterações preservadas. Exporte um backup antes de recarregar.':'Falha ao salvar. Tente novamente ou exporte um backup.');return false;}
      }
      status('Coleção salva na nuvem');ui.saved?.();return true;
    })();
    try{return await running;}finally{running=null;ui.idle?.();}
  }
  async function sync(){
    if(!ready||!isCurrent())return false;
    if(blocked)return false;
    if(pending||running)return flush();
    if(reading)return reading;
    const before=generation, rev=revision, id=owner;
    reading=(async()=>{try{
      const {data,error}=await table().select('library,revision').eq('user_id',id).maybeSingle();
      if(error||!data)throw error||Error('Coleção indisponível');
      if(!isCurrent()||owner!==id||generation!==before||pending||running||revision!==rev)return false;
      if(data.revision!==rev||codec?.hasUnavailable?.()){
        if(ui.canReplace&&!ui.canReplace()){status('Atualização remota disponível. Feche a edição para sincronizar.');return false;}
        const library=await decode(data.library);
        if(!isCurrent()||owner!==id||generation!==before||pending||running||revision!==rev||ui.canReplace?.()===false)return false;
        if(JSON.stringify(library)!==JSON.stringify(base))ui.replace(library);base=library;revision=data.revision;
      }
      status('Coleção salva na nuvem');ui.saved?.();return true;
    }catch{if(generation===before&&!pending&&!running)status('Falha ao sincronizar. Coleção atual preservada.');return false;}})();
    try{return await reading;}finally{reading=null;ui.idle?.();}
  }
  async function migrate(){
    if(!codec||!ready||blocked||pending||running||ui.canReplace?.()===false)return false;
    if(!await sync()||pending||running||ui.canReplace?.()===false)return false;
    change(base);return flush();
  }
  return {start,change,flush,sync,migrate,retry:()=>{blocked=false;return flush();},dirty:()=>!!pending||!!running,revision:()=>revision,cleanupReady:(expected)=>isCurrent()&&ready&&!blocked&&!pending&&!running&&!reading&&revision!==null&&(expected==null||revision===expected)};
}
