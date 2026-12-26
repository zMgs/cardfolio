const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const handler=require('../api/mypcards');
const {image}=require('../server/myp-image');
for(const bad of ['https://img.mypcards.com/admin.jpg','https://img.mypcards.com/img/12/1774/a/b_pt.jpg','https://img.mypcards.com/img/12/1774/a/a_pt.jpg?token=x','https://img.mypcards.com.evil.test/img/12/1774/a/a_pt.jpg','https://img.mypcards.com/img/12/1774/a/a_pt.jpg\n'])assert.equal(image(bad),null);
const s=fs.readFileSync(require('path').join(__dirname,'../app.js'),'utf8');
const ctx={URL,cleanCard:x=>x,mypNumber:v=>v==null?null:Number(v)};vm.createContext(ctx);
vm.runInContext(s.slice(s.indexOf('function mypSupplementalArt('),s.indexOf('async function searchMypCatalog(')),ctx);
const rows=ctx.mypCatalogRows([{internal_code:10,card_code:'001',edition_code:'SET',name_en:'Brook',img_pt:'https://img.mypcards.com/img/12/1774/one_op01_op01_022/one_op01_op01_022_pt.jpg',prices:[{language:'English',printing:'Normal',min_price:'12.50'},{language:'English',printing:'Foil',min_price:'20.00'},{language:'English',printing:'Normal',min_price:'12.50'},{language:'English',printing:'Altered Art',min_price:'100'}]}],'onepiece','2026-12-26');
assert.equal(rows.length,2);assert.equal(rows[0].normalized.myp.min,12.5);assert.equal(rows[1].normalized.foil,true);assert.equal(rows[0].normalized.imageLarge,'https://img.mypcards.com/img/12/1774/one_op01_op01_022/one_op01_op01_022_pt.jpg');assert.equal(rows[0].normalized.imageSmall,rows[0].normalized.imageLarge);assert.equal(rows[0].image_uris.small,'https://img.mypcards.com/img/12/1774/one_op01_op01_022/one_op01_op01_022_pt.jpg');assert.equal(rows[0].imageFallback,true);
(async()=>{
 const pt='https://img.mypcards.com/img/2/232/pokemon_blw_115_114/pokemon_blw_115_114_pt.jpg',en=pt.replace('_pt.jpg','_en.jpg');
 const row=ctx.mypCatalogRows([{internal_code:11,card_code:'115/114',edition_code:'BLW',name_pt:'Pikachu',img_pt:pt,img_en:en,prices:[{language:'Portuguese',printing:'Normal',min_price:'680.00'}]}],'pokemon','2026-12-26')[0];
 assert.equal(row.normalized.imageLarge,pt);const tried=[];
 const actual=await ctx.resolveMypResultArt(row,async url=>{tried.push(url);return url===en;});
 assert.deepEqual(tried,[pt,en]);assert.equal(actual,en);
 ctx.setMypResultArt(row,actual);assert.equal(row.normalized.imageLarge,en);assert.equal(row.normalized.imageSmall,en);assert.equal(row.normalized.language,'Português');assert.equal(row.normalized.myp.min,680);assert.equal(row.imageFallback,true);
 assert.equal(await ctx.resolveMypResultArt(row,async()=>false),'');ctx.setMypResultArt(row,'');assert.equal(row.normalized.imageLarge,'');assert.equal(row.imageFallback,false);
 const promo={internal_code:139755,card_code:'pokemon_mcd21_025/25',edition_code:'MCD21 ',edition_en:"McDonald's Collection 2021",name_en:'Pikachu',prices:[{language:'Portuguese',printing:'Foil',min_price:'270.00'}]};
 const pr=ctx.mypCatalogRows([promo],'pokemon','2026-12-26')[0];
 assert.equal(pr.image_uris.small,'https://images.pokemontcg.io/mcd21/25_hires.png');assert.equal(pr.normalized.myp.min,270);assert.equal(pr.normalized.foil,true);assert.match(ctx.mypArtLabel(pr),/Pokémon TCG API/);
 assert.equal(ctx.mypSupplementalArt({...promo,card_code:'pokemon_mcd21_024/25'},'pokemon').length,0);
 assert.equal(ctx.mypSupplementalArt({...promo,name_en:'Raichu'},'pokemon').length,0);
 const alt={normalized:{game:'Pokémon',name:'Pikachu',setName:"McDonald's Collection 2021",collectorNumber:'25',imageLarge:'https://assets.tcgdex.net/en/mc/2021swsh/25/high.webp'}};
 assert.equal(ctx.mypSupplementalArt(promo,'pokemon',[alt]).length,3);
 assert.equal(ctx.mypSupplementalArt(promo,'pokemon',[{normalized:{...alt.normalized,collectorNumber:'24'}}]).length,2);
 const japanese=[{internal_code:474196,edition_code:'M-P',card_code:'pokemon_m-p_133/m-p',name_en:'Pikachu'},{internal_code:341743,edition_code:'SV-P',card_code:'pokemon_sv-p_291/sv-p',name_en:'Pikachu'},{internal_code:449428,edition_code:'SV-P',card_code:'pokemon_sv-p_120/sv-p',name_en:'Pikachu'},{internal_code:325629,edition_code:'S-P',card_code:'pokemon_s-p_272',name_en:'Pikachu'},{internal_code:325630,edition_code:'S-P',card_code:'pokemon_s-p_124',name_en:'Pikachu'},{internal_code:327145,edition_code:'BW3B',card_code:'pokemon_bw3b_023/052',name_en:'Pikachu'},{internal_code:328967,edition_code:'s8a',card_code:'pokemon_s8a_001/028',name_en:'Pikachu'}];
 for(const j of japanese){assert.match(ctx.mypSupplementalArt(j,'pokemon',[],'Japanese')[0],/^https:\/\/img\.cardcorpus\.com\/s1\/480\/[a-f0-9]{32}\.avif$/);assert.equal(ctx.mypSupplementalArt({...j,name_en:'Raichu'},'pokemon',[],'Japanese').length,0);assert.equal(ctx.mypSupplementalArt(j,'pokemon',[],'English').length,0);}
 const sets=[{id:'japanese/test',code:'S8a',language:'ja'}],cards=[{set:'japanese/test',language:'ja',englishName:'Pikachu',number:{printed:'001/028'},picture:{front:{image:'a'.repeat(32)}}}];
 assert.equal(ctx.corpusMatch(japanese[6],sets,cards),'a'.repeat(32));
 assert.equal(ctx.corpusMatch(japanese[6],sets,[{...cards[0],number:{printed:'001/029'}}]),'');
 assert.equal(ctx.corpusMatch(japanese[6],sets,[...cards,...cards]),'');
 for(const [game,values] of Object.entries(ctx.mypGames())){
  const product={edition_code:'ABC',edition_en:'Exact Set',card_code:'001/100',name_en:'Exact Card'};
  const source={normalized:{game:values[1],name:'Exact Card',setName:'Exact Set',collectorNumber:'1/100',imageLarge:'https://images.apitcg.com/card/abc.jpg'}};
  assert.equal(ctx.mypSupplementalArt(product,game,[source])[0],source.normalized.imageLarge,game);
  assert.equal(ctx.mypSupplementalArt(product,game,[{normalized:{...source.normalized,collectorNumber:'1/101'}}]).length,0,game);
  assert.equal(ctx.mypSupplementalArt(product,game,[{normalized:{...source.normalized,name:'Other Card'}}]).length,0,game);
  assert.match(ctx.mypSupplementalArt({...product,tcg_productId:12345},game)[0],/12345\.jpg$/,game);
 }
 assert.equal(image('https://img.mypcards.com/img/25/1774/card_001/card_001_en.jpg'),'https://img.mypcards.com/img/25/1774/card_001/card_001_en.jpg');
 assert.equal(image('https://img.mypcards.com/produtos/12345_pt.jpg'),'https://img.mypcards.com/produtos/12345_pt.jpg');
 assert.equal(image('https://img.mypcards.com/produtos/12345_pt.jpg?private=x'),null);
 console.log('OK: fallback por falha de imagem, idioma, preço, sete japoneses e correspondência multi-TCG preservados.');
 process.env.MYPCARDS_API_KEY='test-key';process.env.SUPABASE_URL='https://example.supabase.co';process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_test';process.env.CARDFOLIO_CATALOG_BUDGET_TOKEN='cfb_'+'a'.repeat(64);let calls=0;
global.fetch=async(url,opts)=>{if(url.includes('/rpc/'))return {ok:true,json:async()=>true};calls++;assert.match(url,/\/onepiece\/carta\/Brook$/);assert.equal(opts.headers['X-Api-Token'],'test-key');return {ok:true,headers:{get:()=> '60',has:()=>false},json:async()=>({cards:[{internal_code:10,img_pt:'https://img.mypcards.com/img/12/1774/one_op01_op01_022/one_op01_op01_022_pt.jpg',img_en:'https://evil.test/a.jpg'},{internal_code:11,img_en:'https://img.mypcards.com/img/1/2166/magic_dsc_094/magic_dsc_094_en-1771611492.jpg',img_pt:'https://img.mypcards.com.evil.test/produtos/11.jpg'},{internal_code:12,img_en:'https://img.mypcards.com/private/12.svg',img_pt:'https://img.mypcards.com/cards/12.jpg?token=x'}]})};};
const run=async query=>{const r={status(n){this.code=n;return this},json(v){this.body=v;return this},end(){return this}};await handler({method:'GET',query},r);return r;};
let r=await run({game:'onepiece',catalog:'1',q:'Brook'});assert.equal(r.code,200);assert.equal(r.body.cards[0].img_en,null);assert.match(r.body.cards[0].img_pt,/img.mypcards.com/);assert.equal(r.body.cards[1].img_en,'https://img.mypcards.com/img/1/2166/magic_dsc_094/magic_dsc_094_en-1771611492.jpg');assert.equal(r.body.cards[1].img_pt,null);assert.equal(r.body.cards[2].img_en,null);assert.equal(r.body.cards[2].img_pt,null);assert.equal(r.body.imageStatus.accepted,2);await run({game:'onepiece',catalog:'1',q:'Brook'});assert.equal(calls,1);r=await run({game:'evil',catalog:'1',q:'Brook'});assert.equal(r.code,400);assert.equal(calls,1);console.log('OK: catálogo, variantes, cache, token e restrição de imagens (simulado).');})().catch(e=>{console.error(e);process.exitCode=1});