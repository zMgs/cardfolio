// Public catalog identity only. No account data, no MYP request, no arbitrary URLs.
const {reserve}=require('./catalog-budget');
const cache=new Map(),pending=new Map();
const languages=new Set(['en','pt','ja','es','fr','de','it','ko','ru','zhs','zht']);
const pk={blw:'bw1',epo:'bw2',nvi:'bw3',nxd:'bw4',dex:'bw5',drx:'bw6',bcr:'bw7',pls:'bw8',plf:'bw9',plb:'bw10',ltr:'bw11',flf:'xy2',ffi:'xy3',phf:'xy4',prc:'xy5',ros:'xy6',aor:'xy7',bkt:'xy8',bkp:'xy9',fco:'xy10',sts:'xy11',evo:'xy12',sum:'sm1',gri:'sm2',bus:'sm3',cin:'sm4',upr:'sm5',fli:'sm6',ces:'sm7',lot:'sm8',teu:'sm9',unb:'sm10',unm:'sm11',cec:'sm12',ssh:'swsh1',rcl:'swsh2',daa:'swsh3',viv:'swsh4',bst:'swsh5',cre:'swsh6',evs:'swsh7',fst:'swsh8',brs:'swsh9',asr:'swsh10',lor:'swsh11',sit:'swsh12',svi:'sv01',pal:'sv02',obf:'sv03',par:'sv04',tef:'sv05',twm:'sv06',scr:'sv07',ssp:'sv08',sv1:'sv01',sv2:'sv02',sv3:'sv03',sv4:'sv04',sv5:'sv05',sv6:'sv06',sv7:'sv07',sv8:'sv08'};
const number=v=>String(v??'').toLowerCase().replace(/^0+(?=\d)/,'');
function identity(q){
 const {game,set,num,lang,total=''}=q||{};
 if(!['magic','pokemon','star-wars-unlimited','riftbound','onepiece','lorcana'].includes(game)||typeof set!=='string'||!(game==='lorcana'?/^0?[1-9][0-9]?$/:/^[a-z0-9]{2,10}$/).test(set)||typeof num!=='string'||!(game==='riftbound'?/^[0-9]{1,4}[a-z]?-[0-9]{1,4}(?:-[a-z0-9]{1,12})?$/:game==='onepiece'?/^(?:op|st|eb|prb)[0-9]{2}-[0-9]{3}$/:/^[a-z0-9]{1,12}$/).test(num)||!languages.has(lang)||typeof total!=='string'||!(/^\d{0,4}$/).test(total))return null;
 if(game==='pokemon'&&(!(/^(?:sv0?[1-9]|sv[0-9]{2}|swsh[0-9]{1,2}|sm[0-9]{1,2}|xy[0-9]{1,2}|bw[0-9]{1,2}|dp[0-9]{1,2}|base[0-9]|[a-z]{3})$/).test(set)||!total||!['en','pt','ja','es','fr','de','it','ko','ru'].includes(lang)))return null;
 if(game==='riftbound'&&(lang!=='en'||total||!/^[a-z0-9]{2,8}$/.test(set)))return null;
 if(game==='onepiece'&&(lang!=='en'||total||!num.startsWith(set+'-')))return null;
 if(game==='lorcana'&&(lang!=='en'||total||!/^0?[1-9][0-9]?$/.test(set)||!/^\d{1,4}$/.test(num)))return null;
 if(game==='star-wars-unlimited'&&(lang!=='en'||!/^\d{1,4}$/.test(num)||!(/^[a-z]{3,8}$/).test(set)))return null;
 return {game,set,num,lang,total};
}
const distinct=a=>[...new Set(a.filter(Boolean))];
function scry(v){return typeof v==='string'&&/^https:\/\/cards\.scryfall\.io\/(?:small|normal|large|png)\/front\/[a-f0-9]\/[a-f0-9]\/[a-f0-9-]{36}\.(?:jpg|png)(?:\?\d{9,12})?$/.test(v)?v.split('?')[0]:'';}
function dex(v,lang,set,num){const m=typeof v==='string'&&v.match(/^https:\/\/assets\.tcgdex\.net\/([a-z-]+)\/[A-Za-z0-9_-]+\/([A-Za-z0-9_-]+)\/([A-Za-z0-9_-]+)$/);return m&&m[1]===lang&&m[2]===set&&number(m[3])===number(num)?v:'';}
function tcg(id){return Number.isSafeInteger(id)&&id>0&&id<=9999999999?['https://tcgplayer-cdn.tcgplayer.com/product/'+id+'_in_1000x1000.jpg','https://product-images.tcgplayer.com/fit-in/437x437/'+id+'.jpg']:[];}
async function request(url){const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(6500),headers:{Accept:'application/json','User-Agent':'CardfolioTCG/10.3.7 (https://cardfoliotcg.vercel.app)'}});if(r.status===404)return null;if(!r.ok)throw Object.assign(Error('Provider unavailable'),{status:r.status===429?429:502});return r.json();}
async function find(i){
 const {game,set,num,lang,total}=i;
 if(game==='magic'){
  const c=await request('https://api.scryfall.com/cards/'+set+'/'+number(num)+'/'+lang);
  if(!c||c.set!==set||number(c.collector_number)!==number(num)||c.lang!==lang )return [];
  const art=['placeholder','missing'].includes(c.image_status)?{}:c.image_uris||c.card_faces?.[0]?.image_uris||{};
  return distinct([scry(art.normal),scry(art.large),scry(art.png),...(lang==='en'?tcg(c.tcgplayer_id):[])]);
 }
 if(game==='pokemon'){
  const id=pk[set]||set;
  // Only mapped aliases or unambiguous TCGdex IDs; denominator checked against provider.
  if(!pk[set]&&!/^(?:sv\d{2}|swsh\d{1,2}|sm\d{1,2}|xy\d{1,2}|bw\d{1,2}|dp\d{1,2}|base\d)$/.test(id))return [];
  const local=id.startsWith('sv')?number(num).padStart(3,'0'):number(num);
  const c=await request('https://api.tcgdex.net/v2/'+lang+'/sets/'+id+'/'+local);
  if(!c||c.set?.id!==id||number(c.localId)!==number(num)||Number(c.set?.cardCount?.official)!==Number(total))return [];
  const base=dex(c.image,lang,id,num);return base?[base+'/high.webp',base+'/high.png',base+'/low.webp']:[];
 }
 if(game==='riftbound'){
  const key=set+'-'+num,c=await request('https://api.riftcodex.com/cards/riftbound/'+key);
  const rows=Array.isArray(c?.items)?c.items:Array.isArray(c?.data)?c.data:Array.isArray(c)?c:[c?.data||c];
  const matching=rows.filter(row=>row&&String(row.riftbound_id).toLowerCase().replace('/','-')===key&&String(row.set?.set_id).toLowerCase()===set);
  if(matching.length!==1)return [];
  const row=matching[0],v=row.media?.image_url;
  return distinct([typeof v==='string'&&/^https:\/\/cmsassets\.rgpub\.io\/sanity\/images\/dsfx7636\/game_data_live\/[a-f0-9]{40}-[0-9]+x[0-9]+\.(png|jpg|webp)$/.test(v)?v:'',...tcg(Number(row.tcgplayer_id))]);
 }
 if(game==='onepiece'){
  const code=num.toUpperCase(),kind=set.startsWith('st')?'decks':'sets';
  const c=await request('https://optcgapi.com/api/'+kind+'/card/'+code+'/');
  const rows=Array.isArray(c)?c:[c];
  // Base art only. Reprints, promos and parallel art can share card number.
  const matches=rows.filter(row=>row&&row.card_set_id===code&&row.card_image_id===code&&String(row.set_id||'').replace('-','').toLowerCase()===set);
  if(matches.length!==1)return [];
  const v=matches[0].card_image;
  return typeof v==='string'&&/^https:\/\/(?:optcgapi\.com|www\.optcgapi\.com|en\.onepiece-cardgame\.com|www\.onepiece-cardgame\.com)\/[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png|webp)$/.test(v)&&!v.includes('..')?[v]:[];
 }
 if(game==='lorcana'){
  const c=await request('https://api.lorcana-api.com/cards/fetch?'+new URLSearchParams({search:'set_num='+Number(set)+';card_num='+Number(num)}));
  const matches=(Array.isArray(c)?c:[]).filter(row=>Number(row.Set_Num)===Number(set)&&Number(row.Card_Num)===Number(num));
  if(matches.length!==1)return [];
  const v=matches[0].Image;
  return typeof v==='string'&&/^https:\/\/(?:api\.lorcana-api\.com|lorcana-api\.com|cdn\.lorcana-api\.com)\/[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png|webp)$/.test(v)&&!v.includes('..')?[v]:[];
 }
 const c=await request('https://api.swu-db.com/cards/'+set+'/'+number(num));
 const row=c?.data&&!Array.isArray(c.data)?c.data:c;
 if(!row||String(row.Set).toLowerCase()!==set||number(row.Number)!==number(num))return [];
 const m=typeof row.FrontArt==='string'&&row.FrontArt.match(/^https:\/\/cdn\.swu-db\.com\/images\/cards\/([A-Z0-9]{2,8})\/([A-Z0-9]{1,8})\.png$/);
 return m&&m[1].toLowerCase()===set&&number(m[2])===number(num)?[row.FrontArt]:[];
}
async function handler(req,res){
 const i=identity(req.query);if(!i)return res.status(400).json({error:'Identidade de arte inválida.'});
 const key=JSON.stringify(i),now=Date.now(),hit=cache.get(key);
 function send(data){res.setHeader('Cache-Control',data.length?'public, max-age=3600, s-maxage=86400':'public, max-age=120, s-maxage=300');return res.status(200).json({images:data});}
 if(hit&&hit.until>now)return send(hit.data);
 let job=pending.get(key);
 if(!job){
  if(pending.size>=3){res.setHeader('Retry-After','60');return res.status(429).json({error:'Recuperação ocupada.'});}
  job=(async()=>{const status=await reserve('catalog');if(status!==200)throw Object.assign(Error('Budget'),{status});const data=await find(i);if(cache.size>=512)cache.delete(cache.keys().next().value);cache.set(key,{data,until:Date.now()+(data.length?86400000:300000)});return data;})();
  pending.set(key,job);job.finally(()=>{if(pending.get(key)===job)pending.delete(key);}).catch(()=>{});
 }
 try{return send(await job);}catch(e){res.setHeader('Cache-Control','no-store');if(e.status===429)res.setHeader('Retry-After','60');return res.status([429,503].includes(e.status)?e.status:502).json({error:'Recuperação temporariamente indisponível.'});}
}
module.exports={identity,find,handler};
