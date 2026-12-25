// Server-only. No credentials, email codes or storage paths are logged or returned.
const {randomUUID}=require('node:crypto');
const ORIGIN='https://cardfoliotcg.vercel.app',LEGACY_ORIGIN='https://cardfolio-vercel.vercel.app';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const actions=new Set(['status','send','begin','cancel','finish']);
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 const out=(n,body)=>res.status(n).json(body);
 if(req.method!=='POST')return out(405,{error:'method'});
 if(req.headers?.origin!==ORIGIN&&req.headers?.origin!==LEGACY_ORIGIN)return out(403,{error:'origin'});
 let body=req.body;try{if(typeof body==='string')body=JSON.parse(body);}catch{return out(400,{error:'request'});}
 if(!body||!actions.has(body.action)||Object.keys(body).some(k=>!['action','code','confirmation'].includes(k)))return out(400,{error:'request'});
 const action=body.action, pub=process.env.SUPABASE_PUBLISHABLE_KEY, secret=process.env.SUPABASE_ACCOUNT_ADMIN_KEY;
 let url;try{url=new URL(process.env.SUPABASE_URL);}catch{return out(503,{error:'unavailable'});}
 if(url.protocol!=='https:'||!/^[-a-z0-9]+\.supabase\.co$/.test(url.hostname)||url.port||url.username||url.password||url.pathname!=='/'||url.search||url.hash||!/^sb_publishable_[\w-]+$/.test(pub||''))return out(503,{error:'unavailable'});
 const testOwner=process.env.CARDFOLIO_DELETION_TEST_USER||'';
 // Explicit global mode; a stale test UUID makes global activation fail closed.
 const mode=process.env.CARDFOLIO_ACCOUNT_DELETION;
 const restricted=['enabled','test'].includes(mode)&&UUID.test(testOwner);
 const globalMode=mode==='all'&&testOwner==='';
 const enabled=restricted||globalMode;
 if(!/^sb_secret_[\w-]+$/.test(secret||''))return action==='status'?out(200,{state:'disabled'}):out(503,{error:'disabled'});
 if(!enabled&&!['status','cancel'].includes(action))return out(503,{error:'disabled'});
 const token=req.headers?.authorization?.match(/^Bearer ([\w.-]{30,8192})$/)?.[1];if(!token)return out(401,{error:'session'});
 async function call(path,{method='GET',key=pub,bearer,data}={}){
  const r=await fetch(url.origin+path,{method,redirect:'error',signal:AbortSignal.timeout(7000),headers:{apikey:key,...(bearer?{Authorization:'Bearer '+bearer}:{}),...(data!==undefined?{'Content-Type':'application/json'}:{})},...(data!==undefined?{body:JSON.stringify(data)}:{})});
  if(!r.ok){const e=Error('upstream');e.status=r.status;throw e;}
  if(r.status===204)return null;const text=await r.text();return text?JSON.parse(text):null;
 }
 let user;try{user=await call('/auth/v1/user',{bearer:token});}catch{return out(401,{error:'session'});}
 if(!UUID.test(user?.id||'')||!user.email||!user.email_confirmed_at)return out(403,{error:'verified_email_required'});
 const owner=user.id, allowed=globalMode||(restricted&&owner.toLowerCase()===testOwner.toLowerCase());
 if(!allowed&&!['status','cancel'].includes(action))return out(403,{error:'disabled_for_account'});
 const rpc=(name,data)=>call('/rest/v1/rpc/'+name,{method:'POST',key:secret,data});
 const step=async(a,lease=null)=>{const result=await rpc('cardfolio_deletion_step_v85',{p_owner:owner,p_action:a,p_lease:lease});if(typeof result?.deletion_enabled!=='boolean')throw Error('central gate unavailable');return {...result,deletion_enabled:allowed&&result.deletion_enabled};};
 const files=lease=>rpc('cardfolio_deletion_files_v85',{p_owner:owner,p_lease:lease});
 let lease=null,deleted=false;
 try{
  if(action==='status'){const status=await step('status');return out(200,!status.deletion_enabled&&status.state==='none'?{state:'disabled',deletion_enabled:false}:status);}
  if(action==='send'){
   const state=await step('status');if(!state.deletion_enabled)return out(503,{error:'disabled'});if(state.state!=='none')return out(200,state);
   const gate=await step('send');if(!gate.deletion_enabled)return out(503,{error:'disabled'});if(gate.state==='rate_limited')return out(429,{error:'rate'});if(gate.state!=='send_allowed')return out(200,gate);
   await call('/auth/v1/otp',{method:'POST',data:{email:user.email,create_user:false}});return out(200,{state:'code_sent'});
  }
  if(action==='begin'){
   if(body.confirmation!=='EXCLUIR'||!/^\d{6,10}$/.test(body.code||''))return out(400,{error:'confirmation'});
   const gate=await step('attempt');if(!gate.deletion_enabled)return out(503,{error:'disabled'});if(gate.state==='rate_limited')return out(429,{error:'rate'});if(gate.state==='challenge_required')return out(403,{error:'challenge_required'});if(gate.state!=='attempt_allowed')return out(200,gate);
   let proof;try{proof=await call('/auth/v1/verify',{method:'POST',data:{email:user.email,token:body.code,type:'email'}});}catch(e){return out(e.status===429?429:403,{error:'code'});}
   if(proof?.user?.id!==owner||!proof.access_token)return out(403,{error:'identity'});
   // Revoke only the short-lived verification session, not the original browser session.
   try{await call('/auth/v1/logout?scope=local',{method:'POST',bearer:proof.access_token});}catch{return out(503,{error:'proof_session'});}
   const result=await step('begin');if(!result.deletion_enabled)return out(503,{error:'disabled'});if(result.state==='challenge_required')return out(403,{error:'challenge_required'});return out(200,result);
  }
  if(action==='cancel'){const status=await step('cancel');return out(200,!status.deletion_enabled&&status.state==='none'?{state:'disabled',deletion_enabled:false}:status);}
  if(body.confirmation!=='EXCLUIR')return out(400,{error:'confirmation'});
  const candidate=randomUUID(), claim=await step('claim',candidate);
  if(!claim.deletion_enabled)return out(503,{error:'disabled'});
  if(claim.state!=='claimed')return out(200,claim);
  lease=candidate;
  let paths=await files(lease);
  const valid=arr=>Array.isArray(arr)&&arr.length<=50&&arr.every(p=>typeof p==='string'&&p.startsWith(owner+'/')&&p.length>owner.length+1);
  if(!valid(paths))throw Error('invalid file list');
  if(paths.length){await call('/storage/v1/object/cardfolio-images',{method:'DELETE',key:secret,data:{prefixes:paths}});paths=await files(lease);if(!valid(paths))throw Error('invalid file list');}
  if(paths.length)return out(200,{state:'deleting'});
  // Auth delete cascades profile/library/GC/deletion queue. Never SQL-delete Storage metadata.
  await call('/auth/v1/admin/users/'+owner,{method:'DELETE',key:secret,data:{should_soft_delete:false}});deleted=true;
  return out(200,{state:'deleted'});
 }catch(e){return out(e.status===429?429:503,{error:'operation_not_confirmed'});}
 finally{if(lease&&!deleted){try{await step('release',lease);}catch{/* lease expires; retry later */}}}
};
