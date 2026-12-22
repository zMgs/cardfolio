const assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{
 const load=name=>import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(path.join(__dirname,'..',name))).toString('base64'));
 const {imageStorage,BUCKET}=await load('image-storage.js'),{cloudLibrary}=await load('cloud.js'),{mergeLibrary}=await load('smart-merge.js');
 const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222';
 // Synthetic JPEG byte fixtures (not rendering tests); the API mock verifies byte preservation.
 const art=n=>'data:image/jpeg;base64,'+Buffer.from([255,216,n,255,217]).toString('base64');
 const original=art(1),custom=art(2),cover=art(3),other=art(4);
 const clone=x=>JSON.parse(JSON.stringify(x));
 const lib={version:1,activeBinderId:'b',binders:[{id:'b',coverImage:cover,slots:[{id:'c',condition:'NM',imageSmall:custom,imageLarge:custom,imageBack:'https://example.com/back.jpg',originalArt:{small:original,large:original}},null]}]};
 const objects=new Map();let uploads=0,reads=0,failUpload=false,failDownload=false,corrupt=false;
 const rows=new Map();
 const clientFor=owner=>({storage:{from(name){assert.equal(name,BUCKET);return {async upload(key,blob,options){assert(key.startsWith(owner+'/'));assert.equal(options.upsert,false);assert.equal(options.contentType,'image/jpeg');uploads++;if(failUpload)return {error:Error('upload')};if(objects.has(key))return {error:Error('duplicate')};objects.set(key,blob);return {data:{path:key}};},async download(key){assert(key.startsWith(owner+'/'));reads++;if(failDownload||!objects.has(key))return {error:Error('download')};return {data:corrupt?new Blob([Buffer.from([255,216,9,255,217])]):objects.get(key)};}}}},from(){let op='select',id,rev,payload;const q={select(){return q},eq(k,v){if(k==='user_id')id=v;else rev=v;return q},insert(p){op='insert';id=p.user_id;payload=p.library;return q},update(p){op='update';payload=p.library;return q},async maybeSingle(){assert.equal(id,owner);const row=rows.get(id);if(op==='select')return {data:row};if(op==='insert'&&row)return {error:{code:'23505'}};if(op==='update'&&row.revision!==rev)return {data:null};const next={library:clone(payload),revision:(row?.revision||0)+1};rows.set(id,next);return {data:next};}};return q;}});
 const client=clientFor(A),codec=imageStorage(client,A);const encoded=await codec.encode(lib);
 assert.equal(encoded.stats.done,5);assert.equal(encoded.stats.failed,0);assert.equal(uploads,3);assert.equal(objects.size,3);assert.equal(encoded.library.binders[0].slots[0].imageSmall,encoded.library.binders[0].slots[0].imageLarge);assert(encoded.library.binders[0].coverImage.includes('/covers/'));assert.equal(encoded.library.binders[0].slots[0].imageBack,'https://example.com/back.jpg');assert(!JSON.stringify(encoded.library).includes('data:image/'));assert.deepEqual(await codec.decode(encoded.library),lib);assert.equal(uploads,3);
 const fresh=imageStorage(client,A);assert.deepEqual(await fresh.decode(encoded.library),lib);const savedReads=reads;assert.deepEqual(await fresh.decode(encoded.library),lib);assert.equal(reads,savedReads);await fresh.encode(lib);assert.equal(uploads,3);
 const duplicate=await imageStorage(client,A).encode(lib);assert.equal(duplicate.stats.failed,0);assert.deepEqual(duplicate.library,encoded.library);assert.equal(objects.size,3);
 const foreign=imageStorage(clientFor(B),B);const before=reads;await assert.rejects(foreign.decode(encoded.library),/outra conta/);assert.equal(reads,before);
 const changed=clone(lib);changed.binders[0].slots[0].imageSmall=changed.binders[0].slots[0].imageLarge=other;
 failUpload=true;const partial=await codec.encode(changed);assert.equal(partial.stats.failed,2);assert.equal(partial.library.binders[0].slots[0].imageLarge,other);assert.deepEqual(await codec.decode(partial.library),changed);failUpload=false;
 failDownload=true;await assert.rejects(imageStorage(client,A).decode(encoded.library),/indisponível/);failDownload=false;corrupt=true;await assert.rejects(imageStorage(client,A).decode(encoded.library),/corrompida/);corrupt=false;
 // Legacy migration, database revision merge, and portable UI/backup state.
 rows.set(A,{library:clone(lib),revision:1});let current,status,stats;const drafts=new Map(),store={getItem:k=>drafts.get(k),setItem:(k,v)=>drafts.set(k,v),removeItem:k=>drafts.delete(k)};
 const ui={clean:clone,replace:x=>current=clone(x),status:t=>status=t,imagesSaved:s=>stats=s,canReplace:()=>true};
 const a=cloudLibrary(client,ui,store,mergeLibrary,imageStorage(client,A));await a.start(A);assert.deepEqual(current,lib);assert.equal(rows.get(A).revision,1);assert(await a.migrate());assert.equal(rows.get(A).revision,2);assert(!JSON.stringify(rows.get(A).library).includes('data:image/'));assert.equal(stats.failed,0);assert.deepEqual(current,lib);
 let remoteUI;const b=cloudLibrary(client,{...ui,replace:x=>remoteUI=clone(x)},store,mergeLibrary,imageStorage(client,A));await b.start(A);assert.deepEqual(remoteUI,lib);
 const moved=clone(lib);moved.binders[0].slots.reverse();b.change(moved);assert(await b.flush());const edited=clone(lib);edited.binders[0].slots[0].condition='SP';a.change(edited);assert(await a.flush());assert.equal(current.binders[0].slots[1].condition,'SP');assert.equal(current.binders[0].slots[1].imageLarge,custom);assert.equal(rows.get(A).library.binders[0].slots[1].condition,'SP');assert(!JSON.stringify(current).includes('cf-image:'));assert(await b.sync());assert.deepEqual(remoteUI,current);
 // Failure to load a referenced image cannot replace an existing collection with empty art.
 const wire=clone(rows.get(A).library);wire.binders[0].coverImage=wire.binders[0].coverImage.replace(/([a-f0-9]{64})\.jpg$/,'0'.repeat(64)+'.jpg');rows.set(A,{library:wire,revision:rows.get(A).revision+1});const old=clone(current);assert.equal(await a.sync(),false);assert.deepEqual(current,old);assert.match(status,/Falha/);
 console.log('OK: private paths, immutable upload, deduplication, exact bytes, legacy migration, portable snapshots, foreign refs rejected, upload fallback, failed/corrupt download, CAS merge and sync');
})().catch(e=>{console.error(e);process.exitCode=1});
