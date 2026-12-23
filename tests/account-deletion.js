const assert=require('node:assert/strict');const fs=require('node:fs');const handler=require('../api/account-deletion');
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',token='a'.repeat(35),proofToken='b'.repeat(35),secret='sb_secret_test',pub='sb_publishable_test',origin='https://cardfolio-vercel.vercel.app';
Object.assign(process.env,{SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:pub,SUPABASE_ACCOUNT_ADMIN_KEY:secret,CARDFOLIO_ACCOUNT_DELETION:'enabled',CARDFOLIO_DELETION_TEST_USER:owner});
const user={id:owner,email:'a@example.test',email_confirmed_at:'now'};
let state='none',paths=[],calls=[],failRemove=false,wrongProof=false,wrongPaths=false,failAdmin=false,gateState=null,central=true,failCentral=false,pauseOnFiles=false;
const response=(v,status=200)=>new Response(status===204?null:JSON.stringify(v),{status,headers:{'Content-Type':'application/json'}});
global.fetch=async(url,o)=>{assert.equal(o.redirect,'error');assert.equal(new URL(url).origin,'https://example.supabase.co');const p=new URL(url).pathname,b=o.body?JSON.parse(o.body):null;calls.push(p);
 if(p==='/auth/v1/user'){assert.equal(o.headers.apikey,pub);assert.equal(o.headers.Authorization,'Bearer '+token);return response(user);}
 if(p==='/auth/v1/otp'){assert.equal(o.headers.apikey,pub);assert.deepEqual(b,{email:user.email,create_user:false});return response({});}
 if(p==='/auth/v1/verify'){assert.equal(o.headers.apikey,pub);assert.equal(b.email,user.email);if(b.token!=='123456')return response({},403);return response({user:{id:wrongProof?other:owner},access_token:proofToken});}
 if(p==='/auth/v1/logout'){assert.equal(o.headers.Authorization,'Bearer '+proofToken);assert.equal(new URL(url).searchParams.get('scope'),'local');return response(null,204);}
 assert.equal(o.headers.apikey,secret);assert(!o.headers.Authorization);
 if(p.endsWith('/cardfolio_deletion_step_v85')){if(failCentral)return response({},503);const answer=v=>response({...v,deletion_enabled:central});if(!central&&['send','attempt','begin','claim'].includes(b.p_action))return answer({state:'blocked'});assert.equal(b.p_owner,user.id);switch(b.p_action){case 'send':return answer({state:gateState||'send_allowed'});case 'attempt':return answer({state:gateState||'attempt_allowed'});case 'begin':state='waiting';break;case 'cancel':if(state==='waiting')state='none';break;case 'claim':if(state==='none')return answer({state});if(state==='waiting')return answer({state,ready_at:'2027-01-01'});state='deleting';return answer({state:'claimed'});case 'release':assert(b.p_lease);break;}return answer({state});}
 if(p.endsWith('/cardfolio_deletion_files_v85')){if(!central||pauseOnFiles)return response({},403);assert.equal(b.p_owner,owner);assert(b.p_lease);return response(wrongPaths?[other+'/cards/a.jpg']:paths.slice(0,50));}
 if(p==='/storage/v1/object/cardfolio-images'){assert.equal(o.method,'DELETE');assert(b.prefixes.every(x=>x.startsWith(owner+'/')));if(failRemove)return response({},500);paths=paths.filter(x=>!b.prefixes.includes(x));return response([]);}
 if(p==='/auth/v1/admin/users/'+owner){assert.equal(o.method,'DELETE');assert.equal(paths.length,0);assert.equal(b.should_soft_delete,false);if(failAdmin)return response({},500);return response({});}
 throw Error('unexpected '+p);
};
const invoke=async(body,headers={origin,authorization:'Bearer '+token},method='POST')=>{let r={setHeader(k,v){assert.equal(k,'Cache-Control');assert.equal(v,'no-store');},status(n){this.code=n;return this;},json(b){this.body=b;return this;}};await handler({body,headers,method},r);return r;};
(async()=>{
 assert.equal((await invoke({action:'finish',confirmation:'EXCLUIR',user_id:other})).code,400);assert.equal(calls.length,0);
 assert.equal((await invoke({action:'status'},{origin:'https://evil.test',authorization:'Bearer '+token})).code,403);assert.equal(calls.length,0);
 process.env.CARDFOLIO_ACCOUNT_DELETION='disabled';assert.equal((await invoke({action:'status'})).body.state,'disabled');assert.equal((await invoke({action:'finish',confirmation:'EXCLUIR'})).code,503);state='waiting';assert.equal((await invoke({action:'status'})).body.state,'waiting');assert.equal((await invoke({action:'cancel'})).body.state,'disabled');calls=[];process.env.CARDFOLIO_ACCOUNT_DELETION='enabled';
 assert.equal((await invoke({action:'status'},{origin})).code,401);assert.equal(calls.length,0);
 process.env.CARDFOLIO_DELETION_TEST_USER=other;assert.equal((await invoke({action:'status'})).body.state,'disabled');assert.equal((await invoke({action:'send'})).code,403);process.env.CARDFOLIO_DELETION_TEST_USER=owner;
 // Explicit global enable must never inherit a test owner or an invalid mode.
 process.env.CARDFOLIO_ACCOUNT_DELETION='all';assert.equal((await invoke({action:'status'})).body.state,'disabled');assert.equal((await invoke({action:'send'})).code,503);
 delete process.env.CARDFOLIO_DELETION_TEST_USER;assert.equal((await invoke({action:'status'})).body.state,'none');user.id=other;assert.equal((await invoke({action:'status'})).body.state,'none');user.id=owner;
 process.env.CARDFOLIO_ACCOUNT_DELETION='typo';assert.equal((await invoke({action:'send'})).code,503);
 process.env.CARDFOLIO_ACCOUNT_DELETION='test';assert.equal((await invoke({action:'send'})).code,503);process.env.CARDFOLIO_DELETION_TEST_USER=owner;
 // Central switch overrides both old local test settings and global settings, with no destructive calls.
 central=false;state='none';calls=[];assert.equal((await invoke({action:'status'})).body.state,'disabled');assert.equal((await invoke({action:'send'})).code,503);assert.equal((await invoke({action:'begin',code:'123456',confirmation:'EXCLUIR'})).code,503);assert.equal((await invoke({action:'finish',confirmation:'EXCLUIR'})).code,503);assert(!calls.some(x=>x==='/auth/v1/otp'||x==='/auth/v1/verify'||x.startsWith('/storage/')||x.startsWith('/auth/v1/admin/')));
 state='waiting';assert.deepEqual((await invoke({action:'status'})).body,{state:'waiting',deletion_enabled:false});assert.equal((await invoke({action:'cancel'})).body.state,'disabled');
 process.env.CARDFOLIO_ACCOUNT_DELETION='all';delete process.env.CARDFOLIO_DELETION_TEST_USER;assert.equal((await invoke({action:'send'})).code,503);process.env.CARDFOLIO_ACCOUNT_DELETION='test';process.env.CARDFOLIO_DELETION_TEST_USER=owner;
 central=true;failCentral=true;assert.equal((await invoke({action:'send'})).code,503);failCentral=false;
 state='deleting';paths=[owner+'/cards/paused.jpg'];pauseOnFiles=true;assert.equal((await invoke({action:'finish',confirmation:'EXCLUIR'})).code,503);assert.equal(paths.length,1);pauseOnFiles=false;state='none';paths=[];calls=[];
 gateState='rate_limited';let count=calls.filter(x=>x==='/auth/v1/otp').length;assert.equal((await invoke({action:'send'})).code,429);assert.equal(calls.filter(x=>x==='/auth/v1/otp').length,count);
 gateState='challenge_required';count=calls.filter(x=>x==='/auth/v1/verify').length;assert.equal((await invoke({action:'begin',code:'123456',confirmation:'EXCLUIR'})).code,403);assert.equal(calls.filter(x=>x==='/auth/v1/verify').length,count);gateState=null;
 user.identities=[{provider:'google'}]; // Google-only identity: mocked Auth, real provider still must be tested.
 assert.equal((await invoke({action:'send'})).body.state,'code_sent');assert.equal(state,'none');
 assert.equal((await invoke({action:'begin',code:'000000',confirmation:'EXCLUIR'})).code,403);assert.equal(state,'none');
 wrongProof=true;assert.equal((await invoke({action:'begin',code:'123456',confirmation:'EXCLUIR'})).code,403);assert.equal(state,'none');wrongProof=false;
 assert.equal((await invoke({action:'begin',code:'123456',confirmation:'EXCLUIR'})).body.state,'waiting');assert.equal((await invoke({action:'finish',confirmation:'EXCLUIR'})).body.state,'waiting');assert(!calls.includes('/storage/v1/object/cardfolio-images'));
 assert.equal((await invoke({action:'cancel'})).body.state,'none');assert.equal((await invoke({action:'finish',confirmation:'EXCLUIR'})).body.state,'none');
 state='deleting';paths=[owner+'/cards/x.jpg',owner+'/covers/y.jpg'];wrongPaths=true;assert.equal((await invoke({action:'finish',confirmation:'EXCLUIR'})).code,503);assert.equal(paths.length,2);assert(!calls.includes('/storage/v1/object/cardfolio-images'));wrongPaths=false;
 failRemove=true;assert.equal((await invoke({action:'finish',confirmation:'EXCLUIR'})).code,503);assert(!calls.includes('/auth/v1/admin/users/'+owner));assert.equal(paths.length,2);failRemove=false;
 paths=Array.from({length:51},(_,i)=>owner+'/cards/'+i+'.jpg');assert.equal((await invoke({action:'finish',confirmation:'EXCLUIR'})).body.state,'deleting');assert.equal(paths.length,1);assert(!calls.includes('/auth/v1/admin/users/'+owner));
 failAdmin=true;assert.equal((await invoke({action:'finish',confirmation:'EXCLUIR'})).code,503);assert.equal(paths.length,0);failAdmin=false;assert.equal((await invoke({action:'finish',confirmation:'EXCLUIR'})).body.state,'deleted');
 const {personalExport}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(require('node:path').join(__dirname,'../account-data.js'))).toString('base64'));
 const data=personalExport({...user,access_token:'secret_token',identities:[{provider:'google',identity_data:{secret:'hidden'}}]}, {display_name:'Teste',avatar_mode:'initials',avatar_data:null,hidden:'ignored'}, {version:1,binders:[{image:'cf-image:v1:unavailable'}]},true);assert(data.notes.unavailablePrivateImages&&data.notes.pendingLocalChanges);assert(!JSON.stringify(data).includes('secret_token'));assert(!JSON.stringify(data).includes('hidden'));assert.deepEqual(data.account.providers,['google']);
 const migration=fs.readFileSync(require('node:path').join(__dirname,'../supabase/017_deletion_final_release.sql'),'utf8');assert.match(migration,/interval '15 minutes'/);assert.match(migration,/interval '10 minutes'/);assert.match(migration,/c.attempts>=5/);assert.match(migration,/c.sends>=3/);assert.match(migration,/started_at IS NULL AND requested_at/);assert(!/delete\s+from\s+storage\.objects/i.test(migration));
 const sql=fs.readFileSync(require('node:path').join(__dirname,'../supabase/013_account_deletion.sql'),'utf8');assert(!/delete\s+from\s+storage\.objects/i.test(sql));assert.match(sql,/TO service_role/);assert.match(sql,/cardfolio_account_writable\(\)/);assert.match(sql,/ON DELETE CASCADE/);
 console.log('OK: deletion feature gate, origin, authorization, verified OTP, account binding, cancel, grace, batch, failure recovery, export sanitization (mock/static).');
})().catch(e=>{console.error(e);process.exitCode=1;});
