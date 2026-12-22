// Public diagnostic: no user data, no privileged credentials.
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store');
  if(req.method !== 'GET') return res.status(405).end();
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  let url;
  try { url = new URL(process.env.SUPABASE_URL); } catch { return res.status(503).json({status:'not_configured'}); }
  if(url.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) || url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key||'')) return res.status(503).json({status:'not_configured'});
  try {
    const r = await fetch(new URL('/auth/v1/settings',url),{headers:{apikey:key},signal:AbortSignal.timeout(6000),redirect:'error'});
    if(!r.ok) return res.status(502).json({status:'unavailable'});
    return res.status(200).json({status:'connected',scope:'auth_endpoint_only'});
  } catch { return res.status(502).json({status:'unavailable'}); }
};
