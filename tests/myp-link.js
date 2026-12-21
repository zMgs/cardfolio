const assert=require('assert'),fs=require('fs'),vm=require('vm');
const s=fs.readFileSync(require('path').join(__dirname,'../app.js'),'utf8');
const ctx={URL};vm.createContext(ctx);for(const name of ['mypNumber','mypClean','mypId'])vm.runInContext(s.split('\n').find(l=>l.startsWith('function '+name+'(')),ctx);
for(const [input,expected] of [['303780',303780],['https://mypcards.com/magic/produto/65127/anel-solar',65127],['https://mypcards.com/magic/produto/65127?x=1',65127],['https://mypcards.com.evil.test/magic/produto/65127',null],['https://mypcards.com/pokemon/produto/65127',null],['0',null],['1e3',null],['http://mypcards.com/magic/produto/65127',null]])assert.strictEqual(ctx.mypId(input),expected);
console.log('OK: ID e URL oficial, rejeição de URLs inválidas.');
