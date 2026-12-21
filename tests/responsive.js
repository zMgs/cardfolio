const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const js=fs.readFileSync(path.join(__dirname,'../binder3d.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'../styles.css'),'utf8');
const fit=vm.runInNewContext('('+js.match(/function fitFixedCamera\(w,h\)\{[^}]+\}/)[0]+')');
for(const w of [280,320,360,390,430,720,900]){const h=w/1.45,z=fit(w,h),t=Math.tan(34*Math.PI/360);assert.ok(2*(z-1)*t*w/h>=7);assert.ok(2*(z-1)*t>=4.6);}
assert.match(css,/#bookPerspective\{min-width:0;width:100%;max-width:100%/);assert.match(css,/\.webgl-active\{aspect-ratio:1\.45/);assert.match(css,/\.scene-arrow\{top:calc\(100% \+ 22px\)/);console.log('OK: camera fit and responsive CSS');
