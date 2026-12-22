const assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{
 const load=n=>import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(path.join(__dirname,'..',n))).toString('base64'));
 const {automaticStorageCycle,remainingEligibility}=await load('automatic-storage.js');
 const {cloudLibrary}=await load('cloud.js');
 const {safeStorage}=await load('safe-storage.js');
 const owner='11111111-1111-4111-8111-111111111111';
 const file=n=>`${owner}/cards/${String(n).repeat(64)}.jpg`;
 let on=false,online=true,editing=false,dirty=false,revision=3,failPreview=false,failRemove=false,changedDuringPreview=false,disabledDuringRetire=false;
 let previews=0,retires=0,removes=0,renders=0;
 const plan={revision:3,files:3,bytes:300,cardsBytes:100,coversBytes:0,unusedFiles:2,unusedBytes:200,eligibleFiles:1,nextEligibleInSeconds:120,paths:[file(1)]};
 const after={...plan,files:2,bytes:200,unusedFiles:1,unusedBytes:100,eligibleFiles:0,paths:[]};
 let current=plan;
 const client={async rpc(name,args){
   if(name==='cardfolio_safe_storage_preview'){previews++;if(failPreview)return {error:Error('offline')};if(changedDuringPreview)revision++;return {data:current};}
   assert.equal(name,'cardfolio_safe_storage_retire');retires++;assert.deepEqual(args.p_paths,[file(1)]);assert.equal(args.p_revision,3);if(disabledDuringRetire)on=false;return {data:args.p_paths};
 },storage:{from(){return {async remove(paths){removes++;if(failRemove)return {error:Error('network')};current=after;return {data:paths.map(name=>({name}))};}}}}};
 const manager=safeStorage(client,owner);
 const tick=()=>automaticStorageCycle({manager,enabled:()=>on,allowed:expected=>online&&!editing&&!dirty&&(expected==null||expected===revision),render:()=>renders++});
 assert.equal((await tick()).state,'paused');assert.equal(previews,0);
 on=true;online=false;assert.equal((await tick()).state,'paused');online=true;editing=true;assert.equal((await tick()).state,'paused');editing=false;dirty=true;assert.equal((await tick()).state,'paused');dirty=false;assert.equal(previews,0);
 failPreview=true;assert.equal((await tick()).state,'preview-failed');assert.equal(removes,0);failPreview=false;
 changedDuringPreview=true;assert.equal((await tick()).state,'paused');assert.equal(retires,0);changedDuringPreview=false;revision=3;
 disabledDuringRetire=true;assert.equal((await tick()).state,'interrupted');assert.equal(removes,0);disabledDuringRetire=false;on=true;
 failRemove=true;assert.equal((await tick()).state,'unconfirmed');assert.equal(removes,1);failRemove=false;
 const result=await tick();assert.equal(result.state,'cleaned');assert.equal(result.removed,1);assert.equal(removes,2);assert.equal((await tick()).state,'idle');assert.equal(removes,2);assert(renders>0);
 assert.equal(remainingEligibility(plan,1000,1000),120);assert.equal(remainingEligibility(plan,1000,61500),60);assert.equal(remainingEligibility(plan,1000,125000),0);assert.equal(remainingEligibility({...plan,nextEligibleInSeconds:null},0,0),null);
 // Real cloud coordinator: never authorize maintenance during a pending write/read or a conflict.
 let row={revision:1,library:{version:1,binders:[{id:'b',slots:[]}]}};let release,held=false;
 const db={from(){let payload;const q={select(){return q},eq(){return q},update(p){payload=p.library;return q},async maybeSingle(){if(held)await new Promise(r=>release=r);if(payload)row={revision:row.revision+1,library:payload};return {data:row};}};return q;}};
 const cloud=cloudLibrary(db,{clean:x=>x,replace(){},status(){},canReplace:()=>true},{getItem:()=>null,setItem(){},removeItem(){}});
 assert(!cloud.cleanupReady());await cloud.start(owner);assert(cloud.cleanupReady(1));assert(!cloud.cleanupReady(2));held=true;const sync=cloud.sync();assert(!cloud.cleanupReady());release();await sync;assert(cloud.cleanupReady(1));cloud.change({version:1,binders:[{id:'b',slots:[null]}]});assert(!cloud.cleanupReady());release();await cloud.flush();assert(cloud.cleanupReady(2));
 const sql=fs.readFileSync(path.join(__dirname,'../supabase/005_automatic_storage_preview.sql'),'utf8');assert.match(sql,/nextEligibleInSeconds/);assert(!/create\s+trigger|delete\s+from|update\s+public\./i.test(sql.replace(/^--.*$/gm,'')));assert.match(sql,/interval '10 minutes'/);
 const auth=fs.readFileSync(path.join(__dirname,'../auth.js'),'utf8');assert.match(auth,/setInterval\(\(\)=>void automaticTick\(\),60000\)/);assert.match(auth,/autoEnabled=localStorage\.getItem\(autoKey\(\)\)==='1'/);assert.match(auth,/setAuto\(false\)/);
 console.log('OK: opt-in, offline/edit/pending pause, stale revision, disable after authorization, independent failure, cleanup, countdown, cloud readiness (mock)');
})().catch(e=>{console.error(e);process.exitCode=1});
