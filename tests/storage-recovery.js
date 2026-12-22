const assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{
 const load=n=>import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(path.join(__dirname,'..',n))).toString('base64'));
 const {imageStorage}=await load('image-storage.js'),{cloudLibrary}=await load('cloud.js');
 const owner='11111111-1111-4111-8111-111111111111', art='data:image/jpeg;base64,'+Buffer.from([255,216,7,255,217]).toString('base64');
 const objects=new Map();let row=null, outage=false,uploads=0;
 const clone=x=>JSON.parse(JSON.stringify(x));
 const client={rpc:async()=>({data:[]}),storage:{from(){return {async upload(p,b){if(outage)return {error:Error('offline')};uploads++;objects.set(p,b);return {data:{path:p}}},async download(p){return !outage&&objects.has(p)?{data:objects.get(p)}:{error:Error('missing')}}}}},from(){let write=null;let rev;const q={select(){return q},eq(k,v){if(k==='revision')rev=v;return q},update(p){write=p.library;return q},async maybeSingle(){if(!write)return {data:clone(row)};if(rev!==row.revision)return {data:null};row={library:clone(write),revision:row.revision+1};return {data:clone(row)}}};return q;}};
 const lib={version:1,activeBinderId:'b',binders:[{id:'b',slots:[{id:'c',name:'Carta',condition:'NM',imageLarge:art,imageSmall:art,originalArt:{small:art,large:art}}]}]};
 const desktop=imageStorage(client,owner,()=>{},true);const encoded=await desktop.encode(lib);row={library:encoded.library,revision:1};const ref=encoded.library.binders[0].slots[0].imageLarge;
 objects.delete(ref.slice(12));
 // A missing object is reuploaded even if its bytes were cached on this device.
 const repaired=await desktop.encode(lib);assert.equal(repaired.stats.failed,0);assert(objects.has(ref.slice(12)));assert.equal(uploads,2);
 objects.delete(ref.slice(12));let view,status;
 const mobileCodec=imageStorage(client,owner,()=>{},true);
 const ui={clean:clone,replace:x=>view=clone(x),status:t=>status=t,canReplace:()=>true};
 const cloud=cloudLibrary(client,ui,{getItem:()=>null,setItem(){},removeItem(){}},null,mobileCodec);
 await cloud.start(owner);assert.equal(view.binders[0].slots[0].name,'Carta');assert.equal(view.binders[0].slots[0].originalArt.large,ref);assert(mobileCodec.hasUnavailable());
 view.binders[0].slots[0].condition='SP';cloud.change(clone(view));assert(await cloud.flush());assert.equal(row.library.binders[0].slots[0].imageLarge,ref);assert.equal(row.library.binders[0].slots[0].condition,'SP');
 // Same revision rehydrates when the missing file returns; never lose original art.
 await desktop.encode(lib);assert(await cloud.sync());assert.equal(view.binders[0].slots[0].imageLarge,art);assert.equal(view.binders[0].slots[0].originalArt.large,art);assert(!mobileCodec.hasUnavailable());
 // Storage outage does not prevent metadata writes when bytes are locally available.
 outage=true;view.binders[0].slots[0].condition='HP';cloud.change(clone(view));assert(await cloud.flush());assert.equal(row.library.binders[0].slots[0].imageLarge,art);assert.equal(row.library.binders[0].slots[0].condition,'HP');assert.match(status,/salva/);
 const other=imageStorage(client,'22222222-2222-4222-8222-222222222222',()=>{},true);await assert.rejects(other.decode(encoded.library),/outra conta/);
 console.log('OK: cached file deletion repair, missing-image login, reference preservation, metadata save, same-revision recovery, inline fallback, foreign reference rejection');
})().catch(e=>{console.error(e);process.exitCode=1});
