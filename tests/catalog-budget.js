const assert=require('node:assert/strict');
const {reserve}=require('../server/catalog-budget');
const routes=[['catalog','catalog-search',{game:'gundam',q:'test'}],['legacy','legacy-search',{game:'digimon',q:'test'}],['image','card-image',{url:'https://cards.scryfall.io/test.jpg'}],['myp','mypcards',{q:'test'}]];
const res=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(v){this.body=v;return this;},end(){return this;}});
(async()=>{
 process.env.SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_test';process.env.APITCG_API_KEY='test-only';delete process.env.CARDFOLIO_CATALOG_BUDGET_TOKEN;
 let calls=0;global.fetch=async()=>{calls++;throw Error('unexpected');};assert.equal(await reserve('catalog'),503);assert.equal(calls,0);
 process.env.CARDFOLIO_CATALOG_BUDGET_TOKEN='cfb_'+'a'.repeat(64);let expected;global.fetch=async(url,opts)=>{calls++;assert.equal(url,'https://example.supabase.co/rest/v1/rpc/cardfolio_catalog_reserve_v10');assert.equal(opts.redirect,'error');assert.equal(opts.headers.apikey,'sb_publishable_test');assert.equal(opts.headers.Authorization,undefined);assert.deepEqual(JSON.parse(opts.body),{p_kind:expected,p_token:process.env.CARDFOLIO_CATALOG_BUDGET_TOKEN});return {ok:true,json:async()=>false};};
 for(const [kind,file,query] of routes){expected=kind;const r=res();await require('../api/'+file)({method:'GET',query},r);assert.equal(r.code,429);assert.equal(r.headers['Retry-After'],'60');assert(!JSON.stringify(r.body).includes(process.env.CARDFOLIO_CATALOG_BUDGET_TOKEN));}assert.equal(calls,4);
 global.fetch=async()=>({ok:false,status:500});assert.equal(await reserve('catalog'),503);global.fetch=async()=>({ok:true,json:async()=>({unexpected:true})});assert.equal(await reserve('catalog'),503);global.fetch=async()=>{throw Error('offline')};assert.equal(await reserve('catalog'),503);global.fetch=async()=>({ok:true,json:async()=>true});assert.equal(await reserve('catalog'),200);
 console.log('OK: all four routes fail closed, shared budget, invalid configuration, no upstream on deny, no token in response');
})().catch(e=>{console.error(e);process.exitCode=1;});
