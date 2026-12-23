const fs=require('fs');const vm=require('vm');const assert=require('assert');const path=require('path');
let store={},elements={};
class ClassList { add(){} remove(){} toggle(){} contains(){return false;} }
class MockElement {
  constructor(id=''){this.id=id;this.innerHTML='';this.textContent='';this.value='';this.style={setProperty(){}};this.classList=new ClassList();this.listeners={};this.dataset={};this.children=[];this.open=false;this.files=[];this.elements={namedItem:()=>({value:'',checked:false})};this.offsetWidth=100;}
  addEventListener(k,fn){this.listeners[k]=fn;} removeEventListener(k){} setAttribute(){} appendChild(c){this.children.push(c);} remove(){} reset(){} click(){} showModal(){this.open=true;} close(){this.open=false;} focus(){} querySelectorAll(){return [];} getAttribute(){return null;}
}
const document={getElementById(id){return elements[id]??(elements[id]=new MockElement(id));},querySelectorAll(){return []},createElement(tag){return new MockElement(tag)},addEventListener(){},body:new MockElement('body')};
const context={document,window:{addEventListener(){},matchMedia:()=>({matches:false})},localStorage:{getItem(k){return store[k]||null;},setItem(k,v){store[k]=v;}},performance:require("perf_hooks").performance,requestAnimationFrame:fn=>setTimeout(()=>fn(require("perf_hooks").performance.now()),16),console,Intl,Date,Math,Number,String,Array,Object,JSON,RegExp,URL,Blob:class{},setTimeout,clearTimeout,crypto:require('crypto').webcrypto};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8'),context);
assert.equal(vm.runInContext('state.binders.length',context),2);
assert.equal(vm.runInContext('countCards(activeBinder())',context),11);
assert.equal(vm.runInContext('activeBinder().slots.length',context),36);
assert.equal(elements.metricCards.innerHTML.includes('11'),true);
vm.runInContext("chooseBinder('binder-main')",context);
assert.equal(elements.activeBinderName.textContent,'Minha coleção');
vm.runInContext("addCard(cleanCard({id:'test',name:'Carta Teste',game:'Pokémon',priceUsd:'12.50',imageLarge:'https://example.com/a.png'}))",context);
assert.equal(vm.runInContext('countCards(activeBinder())',context),1);
assert.equal(vm.runInContext('state.binders.find(b=>b.id===\"binder-main\").slots[0].priceUsd',context),12.5);
vm.runInContext('fx=5;render()',context);assert.equal(elements.metricValue.textContent.includes('62,50'),true);
vm.runInContext("addCard(cleanCard({id:'second',name:'Segunda carta'}))",context);
const run=code=>vm.runInContext(code,context);
assert.equal(run('window.cardfolio.move(0,1)'),true);
assert.equal(run('activeBinder().slots[0].name'),'Segunda carta');
assert.equal(run('activeBinder().slots[1].name'),'Carta Teste');
assert.equal(run('window.cardfolio.move(1,2)'),true);
assert.equal(run('activeBinder().slots[1]'),null);
assert.equal(run('activeBinder().slots[2].name'),'Carta Teste');
assert.equal(run('window.cardfolio.move(2,2)'),false);
assert.equal(run('window.cardfolio.move(2,999)'),false);
assert.equal(run('countCards(activeBinder())'),2);
assert.equal(run('JSON.parse(localStorage.getItem(STORAGE_KEY)).binders.find(b=>b.id===state.activeBinderId).slots[2].name'),'Carta Teste');
assert.equal(run(`(()=>{const c=cleanCard({name:'Proxy',imageLarge:'https://example.com/original.png'});applyCardArt(c,'data:image/jpeg;base64,AAAA');const restored=cleanCard(JSON.parse(JSON.stringify(c)));if(restored.imageLarge!=='data:image/jpeg;base64,AAAA')return false;applyCardArt(restored,'',true);return restored.imageLarge==='https://example.com/original.png';})()`),true);
assert.equal(run(`safeUrl('data:image/svg+xml;base64,AAAA')`),'');
console.log('OK: troca ocupada, movimento vazio, cancelamento, contagem e persistência.');
assert.equal(run(`collectionStats([activeBinder()]).cards`),2);
assert.equal(run(`collectionStats([activeBinder()]).known`),1);
assert.equal(run(`collectionStats([activeBinder()]).total`),62.5);
assert.equal(run(`collectionFind('carta teste',state.binders).length`),1);
assert.equal(run(`collectionOrder(activeBinder().slots,'name',false)[0].name`),'Carta Teste');
assert.equal(run(`collectionOrder(activeBinder().slots,'price',true)[1].name`),'Segunda carta');
context.window.confirm=()=>true;
run(`$('collectionSortKey').value='name';collectionPlan()`);
assert.equal(run(`collectionApply()`),true);
assert.equal(run(`activeBinder().slots[0].name`),'Carta Teste');
assert.equal(run(`collectionRestore()`),true);
assert.equal(run(`activeBinder().slots[2].name`),'Carta Teste');
assert.equal(run(`collectionStats([{slots:[{name:'Zero',priceBrl:0,game:'X'},{name:'Unknown',game:'X'}]}]).known`),1);
run(`$('collectionQuery').value='Carta Teste';collectionRender()`);
assert.equal(run(`collectionJump(0)`),true);
console.log('OK: estatísticas, busca, ordenação, aplicação e desfazer.');
assert.equal(run(`cleanCard({name:'A',acquisitionBrl:0}).acquisitionBrl`),0);
assert.equal(run(`cleanCard({name:'A',acquisitionBrl:''}).acquisitionBrl`),null);
assert.equal(run(`acquisitionStats([{name:'A',acquisitionBrl:10,priceBrl:5},{name:'B',priceBrl:100}]).delta`),-5);
assert.equal(run(`duplicateCounts([{slots:[{name:'A',game:'X',setName:'Y',collectorNumber:'1'},{name:'A',game:'X',setName:'Y',collectorNumber:'1'}]}]).values().next().value`),2);
assert.equal(run(`filterCollection([{c:{game:'X',priceBrl:0}},{c:{game:'X'}}],{min:0},new Map()).length`),1);
assert.equal(run(`csvCell('=1+1')`),`"'=1+1"`);
assert.equal(run(`collectionCSV([{b:{name:'B'},i:0,c:{name:'A',priceBrl:5,acquisitionBrl:10}}]).includes('-5,00')`),true);
console.log('OK: aquisição, duplicatas, filtros e CSV.');
vm.runInContext('addPages()',context);
assert.equal(vm.runInContext('activeBinder().slots.length',context),54);
vm.runInContext('turn(1)',context);
setTimeout(()=>{
  assert.equal(vm.runInContext('spreadIndex',context),1);
  console.log('OK: inicialização, troca de fichário, cadastro, preço, novas páginas, animação.');
  console.log('Cor capturada:',vm.runInContext('activeBinder().color',context));
  process.exit(0);
},910);

assert.equal(run(`(()=>{const c=cleanCard({name:"Llanowar Elves",demo:true,priceBrl:15,acquisitionBrl:10});return !c.demo&&acquisitionStats([c]).delta===5&&acquisitionPanel(c).includes("5,00");})()`),true);
assert.equal(run(`cleanCard({name:"Exemplo",demo:true}).demo`),true);
assert.equal(run(`cleanCard({name:"Exemplo",demo:true,acquisitionBrl:0}).demo`),false);
const unresolved='cf-image:v1:11111111-1111-4111-8111-111111111111/cards/'+'a'.repeat(64)+'.jpg';
assert.equal(run(`cleanCard({name:'Teste',imageLarge:${JSON.stringify(unresolved)},originalArt:{large:${JSON.stringify(unresolved)}}}).imageLarge`),unresolved);
assert.equal(run(`cleanCard({name:'Teste',originalArt:{large:${JSON.stringify(unresolved)}}}).originalArt.large`),unresolved);
assert.equal(run(`safeUrl(${JSON.stringify(unresolved)})`),'');
console.log('OK: referências privadas indisponíveis preservadas, nunca utilizadas como URL pública.');
