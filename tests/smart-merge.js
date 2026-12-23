const assert=require('assert/strict'),fs=require('fs'),path=require('path');
(async()=>{
 const load=async name=>import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(path.join(__dirname,'..',name))).toString('base64'));
 const {mergeLibrary}=await load('smart-merge.js');const {cloudLibrary}=await load('cloud.js');
 const base={version:1,activeBinderId:'b',binders:[{id:'b',name:'B',slots:[{id:'a',condition:'NM',price:1},null,null]}]};
 const clone=x=>JSON.parse(JSON.stringify(x));const l=clone(base),r=clone(base);l.binders[0].slots[0].condition='SP';r.binders[0].slots[1]=r.binders[0].slots[0];r.binders[0].slots[0]=null;
 const merged=mergeLibrary(base,l,r).library;assert.equal(merged.binders[0].slots[1].condition,'SP');assert.equal(merged.binders[0].slots[0],null);
 const same=clone(base);same.binders[0].slots[0].condition='HP';assert(mergeLibrary(base,l,same).conflicts.length);
 const del=clone(base);del.binders[0].slots[0]=null;assert(mergeLibrary(base,l,del).conflicts.length);
 const add1=clone(base),add2=clone(base);add1.binders[0].slots[1]={id:'x'};add2.binders[0].slots[1]={id:'y'};assert(mergeLibrary(base,add1,add2).conflicts.length);add2.binders[0].slots[2]=add2.binders[0].slots[1];add2.binders[0].slots[1]=null;assert(mergeLibrary(base,add1,add2).library);
 const v2=clone(base);v2.version=2;v2.binders[0].gridSize=1;const resize=clone(v2);resize.binders[0].gridSize=2;resize.binders[0].slots.push(null);const concurrent=clone(v2);concurrent.binders[0].slots[0].condition='HP';assert(mergeLibrary(v2,resize,concurrent).conflicts.length);const rename=clone(v2);rename.binders[0].name='Novo nome';const compatible=mergeLibrary(v2,resize,rename).library;assert.equal(compatible.version,2);assert.equal(compatible.binders[0].gridSize,2);assert.equal(compatible.binders[0].name,'Novo nome');
 let row={library:base,revision:1},current;const client={from(){let rev,payload;const q={select(){return q},eq(k,v){if(k==='revision')rev=v;return q},update(p){payload=p.library;return q},async maybeSingle(){if(!payload)return {data:row};if(rev!==row.revision)return {data:null};row={library:payload,revision:rev+1};return {data:row}}};return q;}};
 const store={getItem:()=>null,setItem(){},removeItem(){}};const ui={clean:clone,replace:x=>current=x,status(){},canReplace:()=>true};const cloud=cloudLibrary(client,ui,store,mergeLibrary);await cloud.start('a');row={library:r,revision:2};cloud.change(l);assert(await cloud.flush());assert.equal(row.library.binders[0].slots[1].condition,'SP');assert.equal(current.binders[0].slots[1].condition,'SP');assert.equal(row.revision,3);console.log('OK: edit + move, same field conflict, delete conflict, slot collision, independent additions, revision retry');
})().catch(e=>{console.error(e);process.exitCode=1});
