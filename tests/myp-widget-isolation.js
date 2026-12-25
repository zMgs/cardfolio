const {directive,sourcesForHostname}=require('./csp-test-utils');
const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..'), child=process.argv[2]||path.join(root,'..','Cardfolio_MYP_Widget_V1_1');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const source=app.slice(app.indexOf('const MYP_WIDGET_ORIGIN ='), app.indexOf('\n}',app.indexOf('function mypWidget(c)'))+2);
const PARENT='https://cardfoliotcg.vercel.app', LEGACY='https://cardfolio-vercel.vercel.app', WIDGET='https://cardfolio-myp-widget.vercel.app';
function main(origin,id){const host={children:[],replaceChildren(...nodes){this.children=nodes}}, document={createElement(tag){return {tag,tagName:tag.toUpperCase(),contentWindow:{},style:{},setAttribute(k,v){this[k]=v}}}};const listeners={};const ctx={URL,location:{origin},document,$:()=>host,window:{addEventListener:(type,fn)=>listeners[type]=fn}};Object.defineProperty(host,'firstElementChild',{get:()=>host.children[0]});host.message=event=>listeners.message(event);vm.runInNewContext(source+`\nmypWidget({myp:{id:${JSON.stringify(id)}}});`,ctx);return host;}
let h=main(PARENT,65127);assert.equal(h.children[0].src,WIDGET+'/?id=65127&v=1.2');assert.equal(h.children[0].sandbox,'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox');assert.equal(h.children[0].referrerPolicy,'no-referrer');assert.equal(main(LEGACY,65127).children[0].src,WIDGET+'/?id=65127&v=1.2');assert.equal(main(WIDGET,65127).children.length,0);assert.equal(main(PARENT,'123').children.length,0);assert.equal(main(PARENT,-1).children.length,0);
const frame=h.children[0],send=(origin,source,data)=>h.message({origin,source,data});
const msg=height=>({type:'cardfolio:myp-widget-height',height});
send(PARENT,frame.contentWindow,msg(130));assert.equal(frame.style.height,undefined);
send(WIDGET,{},msg(130));assert.equal(frame.style.height,undefined);
send(WIDGET,frame.contentWindow,{type:'navigate',height:130});assert.equal(frame.style.height,undefined);
for(const height of [0,-1,NaN,Infinity,2001,'130',12.5]){send(WIDGET,frame.contentWindow,msg(height));assert.equal(frame.style.height,undefined);}
send(WIDGET,frame.contentWindow,msg(132));assert.equal(frame.style.height,'132px');
send(WIDGET,frame.contentWindow,msg(1000));assert.equal(frame.style.height,'480px');
send(WIDGET,frame.contentWindow,msg(2));assert.equal(frame.style.height,'48px');
assert(!frame.sandbox.includes('allow-top-navigation'));
const config=r=>JSON.parse(fs.readFileSync(path.join(r,'vercel.json'),'utf8')).headers[0].headers;
const policy=r=>config(r).find(h=>h.key==='Content-Security-Policy').value;
assert.deepEqual(directive(policy(root),'frame-src'),[WIDGET,'https://docs.google.com']);assert.deepEqual(directive(policy(root),'frame-ancestors'),["'self'"]);assert.deepEqual(sourcesForHostname(policy(root),'mypcards.com'),[]);assert.deepEqual(sourcesForHostname(policy(root),'www.mypcards.com'),[]);assert.deepEqual(directive(policy(child),'frame-ancestors'),[PARENT,LEGACY]);assert(!config(child).some(h=>h.key==='X-Frame-Options'));
const code=fs.readFileSync(path.join(child,'widget.js'),'utf8');
function run(search){const host={childNodes:[],setAttribute(k,v){this[k]=v}},status={},scripts=[];class Observer{observe(){}disconnect(){}};const messages=[],parent={postMessage:(data,origin)=>messages.push({data,origin})},window={addEventListener(){}};vm.runInNewContext(code,{parent,window,ResizeObserver:Observer,document:{getElementById:id=>id==='widget'?host:status,createElement:()=>({}),body:{appendChild:s=>scripts.push(s),getBoundingClientRect:()=>({height:132.3})}},location:{search},URLSearchParams,MutationObserver:Observer,setTimeout:()=>1,clearTimeout:()=>{}});return {host,status,scripts,messages};}
let valid=run('?id=65127');assert.deepEqual(valid.messages.map(m=>m.origin),[PARENT,LEGACY]);assert.equal(valid.messages[0].data.height,133);assert.equal(valid.host['data-myp-carta'],'65127');assert.equal(valid.scripts[0].src,'https://mypcards.com/js/embed.js');assert.equal(run('?id=bad').scripts.length,0);assert.equal(run('?id=9007199254740992').scripts.length,0);assert.equal(run('?id=0').scripts.length,0);valid.scripts[0].onerror();assert.match(valid.status.textContent,/indisponível/);
assert(!fs.readFileSync(path.join(root,'myp-widget.js'),'utf8').includes('embed.js'));
console.log('OK: exact external origin, same-origin rejection, only public ID, sandbox restrictions, CSP, official embed, invalid ID rejection, bounded/source-checked sizing, popups and error fallback (mock/static).');
