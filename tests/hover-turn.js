const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync(require('node:path').join(__dirname,'../binder3d.js'),'utf8');
let callback, turns=[], spread=0;const g={last:{clientX:95,clientY:50}};
const rect=(left,right)=>({getBoundingClientRect:()=>({left,right,top:40,bottom:60})});
const c={prev:rect(0,10),next:rect(90,100),gesture:g,busy:false,valid:d=>spread+d>=0&&spread+d<3,setTimeout:(fn,ms)=>{assert.equal(ms,650);callback=fn;return 1},clearTimeout:()=>{callback=null},removeMarker:()=>{},marker:null,sourceMarker:null,turn:d=>{turns.push(d);spread+=d},g};
vm.createContext(c);vm.runInContext(code.slice(code.indexOf('function arrowAt'),code.indexOf('function dragVisual')),c);
const hover=()=>vm.runInContext('hoverTurn(g,g.last)',c);hover();let fire=()=>{const fn=callback;callback=null;fn();};fire();hover();fire();hover();assert.equal(callback,null);assert.deepEqual(turns,[1,1]);g.last={clientX:5,clientY:50};hover();fire();assert.deepEqual(turns,[1,1,-1]);hover();g.last={clientX:50,clientY:50};hover();assert.equal(callback,null);console.log('OK: avanço repetido, retorno e cancelamento do temporizador.');
