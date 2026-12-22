const assert=require('assert');const fs=require('fs');
(async()=>{
const {cloudLibrary}=await import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(require('path').join(__dirname,'../cloud.js'))).toString('base64'));
const rows=new Map(), drafts=new Map();let current, status, conflict=false, fail=false;
const client={from(){let op='select',id,rev,payload;const q={select(){return q},eq(k,v){if(k==='user_id')id=v;else rev=v;return q},insert(p){op='insert';id=p.user_id;payload=p.library;return q},update(p){op='update';payload=p.library;return q},async maybeSingle(){if(fail)return {error:{code:'network'}};const row=rows.get(id);if(op==='select')return {data:row};if(op==='insert'&&row)return {error:{code:'23505'}};if(op==='update'&&(conflict||row.revision!==rev))return {data:null};const next={library:payload,revision:(row?.revision||0)+1};rows.set(id,next);return {data:next};}};return q;}};
const storage={getItem:k=>drafts.get(k),setItem:(k,v)=>drafts.set(k,v),removeItem:k=>drafts.delete(k)};
const guest={version:1,binders:[{name:'guest'}]},empty={version:1,binders:[{name:'empty'}]};let copy=true;
const ui={status:t=>status=t,clean:x=>x,replace:x=>current=x,guest:()=>guest,empty:()=>empty,confirm:()=>copy,download:()=>{}};
const a=cloudLibrary(client,ui,storage);await a.start('A');assert.equal(current,guest);assert.equal(rows.get('A').revision,1);copy=false;
const b=cloudLibrary(client,ui,storage);await b.start('B');assert.equal(current,empty);assert.equal(rows.get('A').library,guest);
a.change({version:1,binders:[{name:'A2'}]});assert(await a.flush());assert.equal(rows.get('A').revision,2);assert.equal(rows.get('B').library,empty);
const remote=cloudLibrary(client,ui,storage);await remote.start('A');remote.change({version:1,binders:[{name:'remote'}]});assert(await remote.flush());assert(await a.sync());assert.equal(current.binders[0].name,'remote');
fail=true;a.change({version:1,binders:[{name:'offline'}]});assert.equal(await a.flush(),false);fail=false;assert(await a.sync());assert.equal(rows.get('A').library.binders[0].name,'offline');
conflict=true;a.change(empty);assert.equal(await a.flush(),false);assert(a.dirty());assert(drafts.has('cardfolio-pending-v9:A'));assert.match(status,/Conflito/);assert.equal(rows.get('A').library.binders[0].name,'offline');
fail=true;const c=cloudLibrary(client,ui,storage);await assert.rejects(c.start('C'));assert(!c.change(empty));assert(!rows.has('C'));console.log('OK: migration, separate accounts, revision conflict, pending draft, failed read');
})().catch(e=>{console.error(e);process.exitCode=1});
