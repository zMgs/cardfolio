const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.join(__dirname,'..'), child=process.argv[2]||path.join(root,'..','Cardfolio_MYP_Widget_V1');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const source=app.slice(app.indexOf('const MYP_WIDGET_ORIGIN ='), app.indexOf('\n}',app.indexOf('function mypWidget(c)'))+2);
const PARENT='https://cardfolio-vercel.vercel.app', WIDGET='https://cardfolio-myp-widget.vercel.app';
function main(origin,id){const host={children:[],replaceChildren(...nodes){this.children=nodes}}, document={createElement(tag){return {tag,style:{},setAttribute(k,v){this[k]=v}}}};const ctx={URL,location:{origin},document,$:()=>host};vm.runInNewContext(source+`\nmypWidget({myp:{id:${JSON.stringify(id)}}});`,ctx);return host;}
let h=main(PARENT,65127);assert.equal(h.children[0].src,WIDGET+'/?id=65127');assert.equal(h.children[0].sandbox,'allow-scripts allow-same-origin');assert.equal(h.children[0].referrerPolicy,'no-referrer');assert.equal(main(WIDGET,65127).children.length,0);assert.equal(main(PARENT,'123').children.length,0);assert.equal(main(PARENT,-1).children.length,0);
const config=r=>JSON.parse(fs.readFileSync(path.join(r,'vercel.json'),'utf8')).headers[0].headers;
const policy=r=>config(r).find(h=>h.key==='Content-Security-Policy').value;
assert(policy(root).includes('frame-src '+WIDGET));assert(policy(root).includes("frame-ancestors 'self'"));assert(!policy(root).includes('https://mypcards.com'));assert(policy(child).includes('frame-ancestors '+PARENT));assert(!config(child).some(h=>h.key==='X-Frame-Options'));
const code=fs.readFileSync(path.join(child,'widget.js'),'utf8');
function run(search){const host={childNodes:[],setAttribute(k,v){this[k]=v}},status={},scripts=[];class Observer{observe(){}disconnect(){}};vm.runInNewContext(code,{document:{getElementById:id=>id==='widget'?host:status,createElement:()=>({}),body:{appendChild:s=>scripts.push(s)}},location:{search},URLSearchParams,MutationObserver:Observer,setTimeout:()=>1,clearTimeout:()=>{}});return {host,status,scripts};}
let valid=run('?id=65127');assert.equal(valid.host['data-myp-carta'],'65127');assert.equal(valid.scripts[0].src,'https://mypcards.com/js/embed.js');assert.equal(run('?id=bad').scripts.length,0);assert.equal(run('?id=9007199254740992').scripts.length,0);assert.equal(run('?id=0').scripts.length,0);valid.scripts[0].onerror();assert.match(valid.status.textContent,/indisponível/);
assert(!fs.readFileSync(path.join(root,'myp-widget.js'),'utf8').includes('embed.js'));
console.log('OK: exact external origin, same-origin rejection, only public ID, sandbox restrictions, CSP, official embed, invalid ID rejection and error fallback (mock/static).');
