const assert=require('node:assert/strict');
const handler=require('../api/cloud-status');
(async()=>{
 const call=async(method='GET')=>{const res={setHeader(){},status(n){this.code=n;return this;},json(v){this.body=v;return this;},end(){return this;}};await handler({method},res);return res;};
 delete process.env.SUPABASE_URL; delete process.env.SUPABASE_PUBLISHABLE_KEY;
 assert.equal((await call()).code,503); assert.equal((await call('POST')).code,405);
 process.env.SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_test';
 global.fetch=async(url,opts)=>{assert.equal(url.href,'https://example.supabase.co/auth/v1/settings');assert.equal(opts.headers.apikey,'sb_publishable_test');return {ok:true};};
 assert.deepEqual((await call()).body,{status:'connected',scope:'auth_endpoint_only'});
 global.fetch=async()=>({ok:false});assert.equal((await call()).code,502);
 global.fetch=async()=>{throw Error('network');};assert.equal((await call()).code,502);
 process.env.SUPABASE_PUBLISHABLE_KEY='sb_secret_test';assert.equal((await call()).code,503);
 console.log('OK: cloud diagnostic (mocked network).');
})().catch(e=>{console.error(e);process.exitCode=1;});
