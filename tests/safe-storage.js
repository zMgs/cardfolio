const assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{
 const load=n=>import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(path.join(__dirname,'..',n))).toString('base64'));
 const {safeStorage}=await load('safe-storage.js'),{cloudLibrary}=await load('cloud.js');
 const A='11111111-1111-4111-8111-111111111111', B='22222222-2222-4222-8222-222222222222';
 const p=(n,k='cards',u=A)=>`${u}/${k}/${String(n).repeat(64)}.jpg`;
 const shared=p(1),original=p(2),cover=p(3,'covers'),unused=p(4),recent=p(5),foreign=p(6,'cards',B);
 const ref=p=>'cf-image:v1:'+p,clone=x=>JSON.parse(JSON.stringify(x));
 const objects=new Map([[shared,100],[original,100],[cover,100],[unused,100],[recent,100],[foreign,100]]),retired=new Set();
 let row={revision:1,library:{version:1,binders:[{id:'b',coverImage:ref(cover),slots:[{id:'a',imageLarge:ref(shared),originalArt:{large:ref(original)}},{id:'b',imageLarge:ref(shared)}]}]}};
 const used=p=>JSON.stringify(row.library).includes(ref(p));
 let failCommit=false,failPreview=false,failRemove=false,badPaths=false,canProceed=true,removeCalls=0,revisionCalls=0;
 const snapshot=()=>{const all=[...objects.keys()].filter(p=>p.startsWith(A+'/')),orphans=all.filter(p=>!used(p)),eligible=orphans.filter(p=>p!==recent);return {revision:row.revision,files:all.length,bytes:all.length*100,cardsBytes:all.filter(p=>used(p)&&p.includes('/cards/')).length*100,coversBytes:all.filter(p=>used(p)&&p.includes('/covers/')).length*100,unusedFiles:orphans.length,unusedBytes:orphans.length*100,eligibleFiles:eligible.length,paths:eligible.slice(0,25)}};
 const write=(r,library)=>{if(r!==row.revision)return {data:null,error:null};row={revision:r+1,library:clone(library)};return {data:{revision:row.revision},error:null};};
 const client={async rpc(name,args){
   if(name==='cardfolio_safe_storage_preview')return failPreview?{error:Error('offline')}:{data:badPaths?{...snapshot(),paths:[foreign]}:snapshot()};
   if(name==='cardfolio_safe_storage_retire'){if(args.p_revision!==row.revision)return {error:Error('stale revision')};const paths=args.p_paths.filter(p=>objects.has(p)&&p.startsWith(A+'/')&&!used(p)&&p!==recent);for(const p of paths)retired.add(p);return {data:paths};}
   assert.equal(name,'cardfolio_secure_commit');assert.equal(args.p_owner,A);revisionCalls++;if(failCommit)return {error:Error('unavailable')};
   if(!args.p_inline&&[...retired].some(p=>JSON.stringify(args.p_library).includes(ref(p))))return {data:{needs_inline:true}};
   return write(args.p_revision,args.p_library);
 },storage:{from(){return {async remove(paths){removeCalls++;if(failRemove)return {error:Error('network')};const removed=[];for(const p of paths)if(retired.has(p)&&!used(p)&&objects.has(p)){objects.delete(p);removed.push({name:p});}return {data:removed};}}}},from(){let library,rev;const q={select(){return q},eq(k,v){if(k==='revision')rev=v;return q},update(p){library=p.library;return q},async maybeSingle(){return library?write(rev,library):{data:clone(row)}}};return q;}};
 const manager=safeStorage(client,A);
 let plan=await manager.preview();assert.deepEqual(plan.paths,[unused]);assert.equal(plan.unusedFiles,2);assert.equal(plan.files,5);assert.equal(removeCalls,0);
 let result=await manager.clean(plan);assert.equal(result.removed,1);assert.equal(result.failed,false);assert(!objects.has(unused));assert(objects.has(shared)&&objects.has(original)&&objects.has(cover)&&objects.has(foreign)&&objects.has(recent));
 // Delete only one of two cards: shared image protected; original is now unused.
 row.library.binders[0].slots[0]=null;row.revision++;plan=await manager.preview();assert.deepEqual(plan.paths,[original]);
 // A changed revision must invalidate the confirmation.
 row.revision++;await assert.rejects(manager.clean(plan),/coleção mudou/);assert(objects.has(original));
 plan=await manager.preview();canProceed=false;await assert.rejects(manager.clean(plan,()=>canProceed));assert(objects.has(original));
 canProceed=true;let checks=0;await assert.rejects(manager.clean(plan,()=>++checks===1),/interrompida/);assert(objects.has(original));
 // A failed physical delete leaves a retired name and does not alter collection revision.
 failRemove=true;const before=row.revision;result=await manager.clean(plan);assert(result.failed);assert(objects.has(original));assert.equal(row.revision,before);failRemove=false;
 // Publication racing a retirement falls back to the original portable JPEG instead of blocking.
 const art='data:image/jpeg;base64,/9gH/9k=';
 const next=clone(row.library);next.binders[0].slots[1].imageLarge=art;
 const encoded=clone(next);encoded.binders[0].slots[1].imageLarge=ref(original);
 const commit=await manager.commit(row.revision,encoded,next,()=>{throw Error('unexpected fallback')});assert(commit.inline);assert.equal(row.library.binders[0].slots[1].imageLarge,art);assert.equal(revisionCalls,2);
 // RPC unavailable: normal revision-checked write with original data, no Storage cleanup call.
 failCommit=true;const directResult=await manager.commit(row.revision,encoded,next,x=>Promise.resolve(write(row.revision,x)));assert(directResult.inline);assert.equal(row.library.binders[0].slots[1].imageLarge,art);failCommit=false;
 // Actual cloudLibrary integration, including failed preview and metadata save.
 const codec={async decode(x){return clone(x)},async encode(x){return {library:clone(x),stats:{total:1,done:1,failed:0}}}};
 let current,status;const cloud=cloudLibrary(client,{clean:clone,replace:x=>current=clone(x),status:t=>status=t,canReplace:()=>true},{getItem:()=>null,setItem(){},removeItem(){}},null,codec,manager.commit);
 await cloud.start(A);failPreview=true;await assert.rejects(manager.preview());current.binders[0].slots[1].condition='SP';cloud.change(clone(current));assert(await cloud.flush());assert.equal(row.library.binders[0].slots[1].condition,'SP');assert.match(status,/salva/);assert(!cloud.dirty());failPreview=false;
 badPaths=true;await assert.rejects(manager.preview());badPaths=false;
 // SQL is checked structurally here; these are not real PostgreSQL or Storage RLS tests.
 const sql=fs.readFileSync(path.join(__dirname,'../supabase/004_safe_storage_lifecycle.sql'),'utf8');assert(!/create trigger/i.test(sql));assert(!/delete\s+from\s+storage\.objects/i.test(sql.replace(/^--.*$/gm,'')));assert.match(sql,/for update nowait/);assert.match(sql,/cardfolio_safe_delete_allowed/);assert.match(sql,/revoke execute on function public.cardfolio_storage_scan/);
 console.log('OK: manual preview, shared/original/cover protection, recent files, stale confirmation, cancellation, deletion failure, retired-path inline fallback, normal save fallback, cloud integration, cross-account rejection (mock)');
})().catch(e=>{console.error(e);process.exitCode=1});
