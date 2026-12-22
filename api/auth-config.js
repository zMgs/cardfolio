// Only public client configuration; never return service_role or secret keys.
module.exports = (req,res) => {
  res.setHeader('Cache-Control','no-store');
  if(req.method !== 'GET') return res.status(405).end();
  const key=process.env.SUPABASE_PUBLISHABLE_KEY;
  let url;
  try {url=new URL(process.env.SUPABASE_URL);} catch {return res.status(503).json({status:'not_configured'});}
  if(url.protocol!=='https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname) || url.username || url.password || url.port || url.pathname!=='/' || url.search || url.hash || !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key||'')) return res.status(503).json({status:'not_configured'});
  return res.status(200).json({url:url.origin,key});
};
