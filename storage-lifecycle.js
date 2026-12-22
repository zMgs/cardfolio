// Server authorizes retirement before Storage API deletion; no client-side guesswork.
export function storageLifecycle(client,owner){
 const valid=p=>typeof p==='string'&&p.startsWith(owner+'/')&&/^[0-9a-f-]+\/(cards|covers)\/[a-f0-9]{64}(-[1-9][0-9]*)?\.jpg$/.test(p);
 let running=null;
 async function scan(clean=false,immediate=false){
  const {data,error}=await client.rpc('cardfolio_storage_scan',{p_clean:clean,p_immediate:immediate});
  if(error||!data||!Array.isArray(data.paths)||data.paths.some(p=>!valid(p)))throw Error('Verificação de armazenamento indisponível');
  return data;
 }
 async function work(clean,immediate){
  const before=await scan(clean,immediate);let failed=false;
  if(clean&&before.paths.length){
   try{const {error}=await client.storage.from('cardfolio-images').remove(before.paths);if(error)failed=true;}catch{failed=true;}
   const after=await scan(false,false);
   return {...after,requested:before.paths.length,freedBytes:Math.max(0,before.bytes-after.bytes),failed:failed||after.retiredFiles>0};
  }
  return {...before,requested:0,freedBytes:0,failed};
 }
 async function refresh(clean=false,immediate=false){if(running)return running;running=work(clean,immediate);try{return await running;}finally{running=null;}}
 return {refresh};
}
