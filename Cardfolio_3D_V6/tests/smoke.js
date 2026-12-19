const fs=require('fs');const vm=require('vm');const assert=require('assert');const path=require('path');
let store={},elements={};
class ClassList { add(){} remove(){} toggle(){} contains(){return false;} }
class MockElement {
  constructor(id=''){this.id=id;this.innerHTML='';this.textContent='';this.value='';this.style={setProperty(){}};this.classList=new ClassList();this.listeners={};this.dataset={};this.children=[];this.open=false;this.files=[];this.elements={namedItem:()=>({value:'',checked:false})};this.offsetWidth=100;}
  addEventListener(k,fn){this.listeners[k]=fn;} removeEventListener(k){} setAttribute(){} appendChild(c){this.children.push(c);} remove(){} reset(){} click(){} showModal(){this.open=true;} close(){this.open=false;} focus(){} querySelectorAll(){return [];} getAttribute(){return null;}
}
const document={getElementById(id){return elements[id]??(elements[id]=new MockElement(id));},querySelectorAll(){return []},createElement(tag){return new MockElement(tag)},addEventListener(){},body:new MockElement('body')};
const context={document,window:{matchMedia:()=>({matches:false})},localStorage:{getItem(k){return store[k]||null;},setItem(k,v){store[k]=v;}},performance:require("perf_hooks").performance,requestAnimationFrame:fn=>setTimeout(()=>fn(require("perf_hooks").performance.now()),16),console,Intl,Date,Math,Number,String,Array,Object,JSON,RegExp,URL,Blob:class{},setTimeout,clearTimeout,crypto:require('crypto').webcrypto};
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
vm.runInContext('addPages()',context);
assert.equal(vm.runInContext('activeBinder().slots.length',context),54);
vm.runInContext('turn(1)',context);
setTimeout(()=>{
  assert.equal(vm.runInContext('spreadIndex',context),1);
  console.log('OK: inicialização, troca de fichário, cadastro, preço, novas páginas, animação.');
  console.log('Cor capturada:',vm.runInContext('activeBinder().color',context));
  process.exit(0);
},910);
