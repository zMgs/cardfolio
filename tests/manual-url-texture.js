const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const relay=require('../api/card-image');
const url='https://repositorio.sbrauble.com/arquivos/in/pokemon_bkp/cd/733/698e09fa03c1f-3n26j-ti9u4-1042aaeb8bf2a24b91068afb6e9668be.jpg';
const brook='https://repositorio.sbrauble.com/arquivos/in/onepiece/51/67ddeb4b91f83-lx2me-0g9tf-b02a35c05e26b000cad17f1fefe66201.jpg';
const budgetURL='https://example.supabase.co/rest/v1/rpc/cardfolio_catalog_reserve_v10';
const bytes=Buffer.from([255,216,255,217]);
function response(){return {code:200,headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},end(v){this.body=v;return this},json(v){this.body=v;return this},send(v){this.body=v;return this}};}
async function request(u){const r=response();await relay({method:'GET',query:{url:u}},r);return r;}
(async()=>{
 Object.assign(process.env,{SUPABASE_URL:'https://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test',CARDFOLIO_CATALOG_BUDGET_TOKEN:'cfb_'+'a'.repeat(64)});
 let budget=0,upstream=0,allow=true,mode='image',expected=url;
 global.fetch=async(u,opts)=>{
  assert.equal(opts.redirect,'error');
  if(String(u)===budgetURL){budget++;assert.equal(JSON.parse(opts.body).p_kind,'image');return {ok:true,json:async()=>allow};}
  upstream++;assert.equal(String(u),expected);assert.equal(opts.headers,undefined);
  if(mode==='redirect')throw Error('redirect blocked');
  const type=mode==='html'?'text/html':'image/jpeg';
  let done=false;return {ok:true,headers:new Headers({'content-type':type}),body:{getReader(){return {async read(){if(done)return {done:true};done=true;return {done:false,value:mode==='large'?new Uint8Array(5*1024*1024+1):bytes};},async cancel(){}};}}};
 };
 const r=await request(url);assert.equal(r.code,200);assert.deepEqual(r.body,bytes);assert.equal(r.headers['Content-Type'],'image/jpeg');assert.equal(r.headers['X-Content-Type-Options'],'nosniff');assert.equal(budget,1);assert.equal(upstream,1);
 for(const bad of [url.replace('https:','http:'),url.replace('repositorio.sbrauble.com','repositorio.sbrauble.com.evil.test'),url.replace('repositorio.sbrauble.com','user@repositorio.sbrauble.com'),url.replace('repositorio.sbrauble.com','repositorio.sbrauble.com:444'),url.replace('/733/','/../'),url.replace('/pokemon_bkp/','/other/'),url.replace('.jpg','.svg'),url+'?url=https://evil.test',url+'#fragment','https://repositorio.sbrauble.com/admin.jpg','https://127.0.0.1/x.jpg',url.replace('698e09','%36%39%38e09')]){assert.equal((await request(bad)).code,400,bad);}
 for(const bad of [brook.replace('/onepiece/','/onepiece_backup/'),brook.replace('/51/','/../51/'),brook.replace('/51/','/51/extra/'),brook.replace('.jpg','.svg'),brook+'?token=private',brook+'#private',brook.replace('repositorio.sbrauble.com','repositorio.sbrauble.com:443')])assert.equal((await request(bad)).code,400,bad);
 assert.equal(budget,1);assert.equal(upstream,1);
 allow=false;assert.equal((await request(url)).code,429);assert.equal(upstream,1);allow=true;
 for(const [m,code] of [['redirect',502],['html',502],['large',413]]){mode=m;assert.equal((await request(url)).code,code);}
 mode='image';
 // Exercise the actual renderer's loader, with a simulated CORS rejection on the direct request.
 const source=fs.readFileSync(require('node:path').join(__dirname,'../binder3d.js'),'utf8');
 const loader=fs.readFileSync(require('node:path').join(__dirname,'../art-recovery.js'),'utf8')+'\n'+source.slice(source.indexOf('const imageCache='),source.indexOf('function cover('));
 const attempts=[];
 class FakeImage{set src(v){attempts.push(v);assert.equal(this.crossOrigin,'anonymous');queueMicrotask(async()=>{if(v===expected){this.onerror(Error('CORS'));return;}try{const target=new URL(v,'https://cardfolio-vercel.vercel.app');const result=await request(target.searchParams.get('url'));if(result.code===200)this.onload();else this.onerror(Error('relay'));}catch(e){this.onerror(e);}});}}
 const context={Image:FakeImage,location:{protocol:'https:'}};vm.createContext(context);vm.runInContext(loader+'\nthis.cardArt=cardArt;',context);
 const card={imageLarge:url,imageSmall:url};assert(await context.cardArt(card) instanceof FakeImage);assert.deepEqual(attempts,[url,'/api/card-image?url='+encodeURIComponent(url)]);
 assert(await context.cardArt(card) instanceof FakeImage);assert.deepEqual(attempts,[url,"/api/card-image?url="+encodeURIComponent(url)]);
 expected=brook;attempts.length=0;const brookCard={imageLarge:brook,imageSmall:brook};assert(await context.cardArt(brookCard) instanceof FakeImage);assert.deepEqual(attempts,[brook,'/api/card-image?url='+encodeURIComponent(brook)]);
 assert(await context.cardArt(brookCard) instanceof FakeImage);assert.deepEqual(attempts,[brook,'/api/card-image?url='+encodeURIComponent(brook)]);
 // Exact English Grotle art fallback, coalesced calls, no card mutation.
 const original='https://img.mypcards.com/img/2/2098/pokemon_tef_164_162/pokemon_tef_164_162_en.jpg',alt='https://assets.tcgdex.net/en/sv/sv05/164/high.webp';
 const calls=[];let altAvailable=true;
 class CorsImage{set src(v){calls.push(v);assert.equal(this.crossOrigin,'anonymous');queueMicrotask(()=>{if(v==='/api/card-image?url='+encodeURIComponent(alt)&&altAvailable)this.onload();else this.onerror(Error('unavailable'));});}}
 const ctx={Image:CorsImage,location:{protocol:'https:'}};vm.createContext(ctx);vm.runInContext(loader+'\nthis.cardArt=cardArt;',ctx);
 const grotle={imageLarge:original,imageSmall:original};const before=JSON.stringify(grotle);altAvailable=false;await assert.rejects(ctx.cardArt(grotle));assert.deepEqual(calls,[original,alt,'/api/card-image?url='+encodeURIComponent(alt),'/api/card-image?url='+encodeURIComponent(original)]);
 calls.length=0;altAvailable=true;const pair=await Promise.all([ctx.cardArt(grotle),ctx.cardArt(grotle)]);assert.equal(pair[0],pair[1]);assert.deepEqual(calls,[original,alt,'/api/card-image?url='+encodeURIComponent(alt)]);await ctx.cardArt(grotle);assert.equal(calls.length,3);assert.equal(JSON.stringify(grotle),before);
 console.log('PASS: restricted SBrauble image route, budget, redirects, content type, size, real cardArt loader fallback and caching (mock).');
})().catch(e=>{console.error(e);process.exitCode=1;});
