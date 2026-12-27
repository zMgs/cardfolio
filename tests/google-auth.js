const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
(async()=>{
 const {GOOGLE_ORIGIN,LEGACY_GOOGLE_ORIGIN,googleOriginAllowed,googleAvailable,googleAuthorization,googleReturnFailed}=await import('data:text/javascript;base64,'+Buffer.from(read('google-auth.js')).toString('base64'));
 const supabase='https://example.supabase.co',valid=supabase+'/auth/v1/authorize?provider=google';
 let calls=0,expectedOrigin=GOOGLE_ORIGIN;const client={auth:{signInWithOAuth:async args=>{calls++;assert.deepEqual(args,{provider:'google',options:{redirectTo:expectedOrigin+'/',skipBrowserRedirect:true,queryParams:{prompt:'select_account'}}});return {data:{url:valid}};}}};
 const opts={origin:GOOGLE_ORIGIN,session:null,recovery:false,mode:'login',busy:false,client};
 assert(googleAvailable(opts));assert(googleAvailable({...opts,mode:'register'}));
 for(const invalid of [{session:{}},{recovery:true},{mode:'reset'},{mode:'change'},{busy:true},{client:null},{origin:'https://preview.vercel.app'}])assert(!googleAvailable({...opts,...invalid}));
 assert.equal(await googleAuthorization(client,supabase,GOOGLE_ORIGIN),valid);
 assert(googleAvailable({...opts,origin:LEGACY_GOOGLE_ORIGIN}));expectedOrigin=LEGACY_GOOGLE_ORIGIN;assert.equal(await googleAuthorization(client,supabase,LEGACY_GOOGLE_ORIGIN),valid);
 for(const origin of ['https://evil.test',GOOGLE_ORIGIN+'.evil.test','http://cardfoliotcg.vercel.app',GOOGLE_ORIGIN+':444',GOOGLE_ORIGIN+'/']){assert(!googleOriginAllowed(origin));await assert.rejects(googleAuthorization(client,supabase,origin));}assert.equal(calls,2);
 for(const url of ['https://evil.test/auth/v1/authorize?provider=google',supabase+'/other?provider=google',supabase+'/auth/v1/authorize?provider=github','http://example.supabase.co/auth/v1/authorize?provider=google',undefined])await assert.rejects(googleAuthorization({auth:{signInWithOAuth:async()=>({data:{url}})}},supabase,GOOGLE_ORIGIN));
 await assert.rejects(googleAuthorization({auth:{signInWithOAuth:async()=>({error:new Error('disabled')})}},supabase,GOOGLE_ORIGIN));
 assert(googleReturnFailed({search:'?error=access_denied',hash:''},true));assert(googleReturnFailed({search:'',hash:'#error_code=access_denied'},true));assert(!googleReturnFailed({search:'?error=access_denied',hash:''},false));assert(!googleReturnFailed({search:'',hash:'#access_token=x'},true));
 const auth=read('auth.js');assert.match(auth,/signInWithPassword/);assert.match(auth,/resetPasswordForEmail/);assert.match(auth,/storageKey:'cardfolio-auth-v9'/);assert.match(auth,/cloud\.start\(id\)/);assert.match(auth,/session\?\.user\?\.id===id/);assert(!auth.includes('linkIdentity('));assert.match(read('index.html'),/id="accountGoogle"/);assert.match(read('index.html'),/auth\.js\?v=10\.3\.7\.3/);
 console.log('OK: Google OAuth request, production-only guard, same Supabase endpoint, cancellation detection, existing auth and UUID-based collection (mock/static).');
})().catch(e=>{console.error(e);process.exitCode=1;});
