// Shared server-side budget. Never expose the scoped token to the browser.
const kinds=new Set(['catalog','legacy','image','myp']);
async function reserve(kind){
 if(!kinds.has(kind))return 503;
 const {SUPABASE_URL:url,SUPABASE_PUBLISHABLE_KEY:key,CARDFOLIO_CATALOG_BUDGET_TOKEN:token}=process.env;
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url||'')||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key||'')||!/^cfb_[a-f0-9]{64}$/.test(token||''))return 503;
 try{
  const r=await fetch(url.replace(/\/$/,'')+'/rest/v1/rpc/cardfolio_catalog_reserve_v10',{method:'POST',redirect:'error',signal:AbortSignal.timeout(3500),headers:{apikey:key,'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify({p_kind:kind,p_token:token})});
  if(!r.ok)return 503;
  const result=await r.json();return result===true?200:result===false?429:503;
 }catch{return 503;}
}
async function permit(kind,res){
 const status=await reserve(kind);if(status===200)return true;
 res.setHeader?.('Cache-Control','no-store');if(status===429)res.setHeader?.('Retry-After','60');
 res.status(status).json({error:status===429?'Limite compartilhado do catálogo atingido. Tente mais tarde.':'Catálogo temporariamente indisponível. Use o cadastro manual.'});return false;
}
module.exports={reserve,permit};
