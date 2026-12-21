const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../binder3d.js'),'utf8');
const handlers={};let rotations=0,selected=0;
const c={canvas:{addEventListener:(n,f)=>handlers[n]=f,setPointerCapture(){},clientWidth:100},busy:false,gesture:null,rotX:0,rotY:0,fixedView:{matches:true},root:{rotation:{set(){rotations++}}},api:{binder:()=>({id:1,slots:[]}),hide(){},select(){selected++}},hit:()=>null,start:()=>false};
vm.createContext(c);vm.runInContext(code.slice(code.indexOf("canvas.addEventListener('pointerdown'"),code.indexOf("canvas.addEventListener('pointerup'")),c);
const e={button:0,pointerId:1,clientX:0,clientY:0,pointerType:'touch'};
handlers.pointerdown(e);handlers.pointermove({...e,clientX:40});assert.equal(c.gesture.mode,'ignore');assert.equal(rotations,0);c.gesture=null;c.fixedView.matches=false;handlers.pointerdown({...e,pointerType:'mouse'});handlers.pointermove({...e,pointerType:'mouse',clientX:40});assert.equal(rotations,1);c.gesture=null;c.hit=()=>({index:0,side:1});handlers.pointerdown(e);vm.runInContext('release({pointerId:1,type:"pointerup"})',c);assert.equal(selected,1);
assert.match(fs.readFileSync(path.join(__dirname,'../styles.css'),'utf8'),/touch-action:pan-y pinch-zoom/);console.log('OK: mobile fixed, desktop rotation, tap selection, native scroll CSS');
