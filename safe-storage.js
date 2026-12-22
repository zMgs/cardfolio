// V9.0.5.4. Manual and opt-in automatic GC, separate from collection saves.
// Save publication serializes with retirement; fallback keeps hydrated image bytes inline.
export function safeStorage(client,owner){
 const valid=p=>typeof p==='string'&&p.startsWith(owner+'/')&&/^[0-9a-f-]+\/(cards|covers)\/[a-f0-9]{64}(-[1-9][0-9]*)?\.jpg$/.test(p);
 const isRevision=v=>Number.isSafeInteger(v)&&v>0;
 let running=false;
 // A stalled metadata RPC must not hold the collection save path indefinitely.
 async function bounded(work,ms=5000){let timer;try{return await Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Tempo de resposta excedido.')),ms);})]);}finally{clearTimeout(timer);}}
 async function preview(){
  const {data,error}=await bounded(()=>client.rpc('cardfolio_safe_storage_preview'));
  if(error||!data||!isRevision(data.revision)||!Array.isArray(data.paths)||data.paths.length>25||data.paths.some(p=>!valid(p))||new Set(data.paths).size!==data.paths.length||!['files','bytes','cardsBytes','coversBytes','unusedFiles','unusedBytes','eligibleFiles'].every(k=>Number.isFinite(data[k])&&data[k]>=0))throw Error('Verificação de armazenamento indisponível.');
  if(data.nextEligibleInSeconds!=null&&(!Number.isFinite(data.nextEligibleInSeconds)||data.nextEligibleInSeconds<0||data.nextEligibleInSeconds>600))throw Error('Tempo de elegibilidade inválido.');
  return data;
 }
 async function clean(plan,canClean=()=>true){
  if(running)throw Error('Limpeza em andamento.');
  if(!canClean()||!plan||!isRevision(plan.revision)||!Array.isArray(plan.paths)||plan.paths.length>25||plan.paths.some(p=>!valid(p))||new Set(plan.paths).size!==plan.paths.length)throw Error('Atualize a verificação antes de limpar.');
  if(!plan.paths.length)return {requested:0,removed:0,failed:false,after:await preview()};
  running=true;
  try{
   const {data,error}=await bounded(()=>client.rpc('cardfolio_safe_storage_retire',{p_revision:plan.revision,p_paths:plan.paths}));
   if(error||!Array.isArray(data)||data.some(p=>!valid(p)||!plan.paths.includes(p))||new Set(data).size!==data.length)throw Error('A coleção mudou ou a autorização falhou. Atualize e tente novamente.');
   if(!canClean())throw Error('Limpeza interrompida. Nenhum pedido de exclusão enviado.');
   let removed=0,failed=false;
   if(data.length){try{const response=await bounded(()=>client.storage.from('cardfolio-images').remove(data),15000);if(response.error)failed=true;else if(Array.isArray(response.data))removed=response.data.filter(o=>data.includes(o?.name)).length;else failed=true;}catch{failed=true;}}
   let after=null;try{after=await preview();}catch{failed=true;}
   return {requested:data.length,removed,failed:failed||removed!==data.length,after};
  }finally{running=false;}
 }
 // Never gate collection saves on a Storage scan. On an unavailable RPC, the caller can
 // use the original hydrated snapshot with the same optimistic revision check as V9.0.5.2.
 async function commit(revision,encoded,original,direct){
  async function rpc(library,inline){
   return bounded(()=>client.rpc('cardfolio_secure_commit',{p_owner:owner,p_revision:revision,p_library:library,p_inline:inline}));
  }
  try{
   const first=await rpc(encoded,false);
   if(first.error?.code==='42501')return {data:null,error:first.error};
   if(!first.error&&first.data===null)return {data:null,error:null};
   if(!first.error&&isRevision(first.data?.revision))return {data:first.data,error:null};
   if(!first.error&&first.data?.needs_inline===true){
    const second=await rpc(original,true);
    if(second.error?.code==='42501')return {data:null,error:second.error};
    if(!second.error&&(second.data===null||isRevision(second.data?.revision)))return {data:second.data,error:null,inline:true};
   }
  }catch{/* preserve old save mechanism below */}
  // On lost response, CAS prevents a second successful write with the old revision.
  const fallback=await direct(original);
  return {...fallback,inline:true};
 }
 return {preview,clean,commit};
}
