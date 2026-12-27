/* Cardfolio V10.3.4: pure, bounded, public-art identity rules. No network or persistence. */
(()=>{
'use strict';
// Official printed set code, TCGdex id, printed denominator, highest numbered card.
// Only main-set numeric cards; no promos, alternate numbering or speculative aliases.
const sets=Object.freeze({svi:['sv01',198,258],pal:['sv02',193,279],obf:['sv03',197,230],par:['sv04',182,266],tef:['sv05',162,218],twm:['sv06',167,226],scr:['sv07',142,175],ssp:['sv08',191,252]});
const unique=a=>[...new Set(a.filter(Boolean))];
const clean=v=>typeof v==='string'&&v.length<=512&&!/[\s\\?#%]/.test(v)&&!v.includes('..')?v:'';
const standardMyp=/^https:\/\/img\.mypcards\.com\/img\/2\/[0-9]+\/(pokemon_([a-z0-9]+)_([0-9]{1,3})_([0-9]{1,3}))\/\1_en(?:-[0-9]{9,12})?\.(?:jpg|jpeg|png|webp)$/;
const dex=/^https:\/\/assets\.tcgdex\.net\/([a-z-]+\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+)\/(high|low)\.(webp|png|jpg)$/;
const corpus=/^https:\/\/img\.cardcorpus\.com\/s1\/(240|480|960)\/([a-f0-9]{32})\.avif$/;
function alternates(value){
 const v=clean(value);if(!v)return [];
 // Exact DSC 161 English printing, independently verified TCGplayer product 578961.
 if(v==='https://img.mypcards.com/img/1/2166/magic_dsc_0161/magic_dsc_0161_en.jpg')return ['https://tcgplayer-cdn.tcgplayer.com/product/578961_in_1000x1000.jpg','https://product-images.tcgplayer.com/fit-in/437x437/578961.jpg'];
 const m=standardMyp.exec(v);
 if(m){const set=sets[m[2]],n=Number(m[3]);if(set&&Number(m[4])===set[1]&&n>0&&n<=set[2])return ['https://assets.tcgdex.net/en/sv/'+set[0]+'/'+String(n).padStart(3,'0')+'/high.webp'];return [];}
 const d=dex.exec(v);
 if(d){const base='https://assets.tcgdex.net/'+d[1]+'/';return unique([base+d[2]+'.png',base+d[2]+'.webp',base+(d[2]==='high'?'low':'high')+'.webp']).filter(x=>x!==v);}
 const c=corpus.exec(v);
 if(c)return ['480','960','240'].filter(n=>n!==c[1]).map(n=>'https://img.cardcorpus.com/s1/'+n+'/'+c[2]+'.avif');
 const t=v.match(/^https:\/\/(?:product-images\.tcgplayer\.com\/fit-in\/437x437\/([1-9][0-9]{0,9})\.jpg|tcgplayer-cdn\.tcgplayer\.com\/product\/([1-9][0-9]{0,9})_in_1000x1000\.jpg)$/);
 if(t){const id=t[1]||t[2];return [t[1]?'https://tcgplayer-cdn.tcgplayer.com/product/'+id+'_in_1000x1000.jpg':'https://product-images.tcgplayer.com/fit-in/437x437/'+id+'.jpg'];}
 const size=v.match(/^https:\/\/tcgplayer-cdn\.tcgplayer\.com\/product\/([1-9][0-9]{0,9})_(200w|400w)\.jpg$/);
 if(size)return ['https://tcgplayer-cdn.tcgplayer.com/product/'+size[1]+'_in_1000x1000.jpg'];
 return [];
}
// Already verified CardCorpus identities; recover only ordinary, exact saved variants.
const jp=Object.freeze({
 474196:['m-p','pokemon_m-p_133/m-p','518632daf7bfefa7087e47cf4594aa00'],
 341743:['sv-p','pokemon_sv-p_291/sv-p','71af12283f3a38e892c70177cef947c7'],
 449428:['sv-p','pokemon_sv-p_120/sv-p','1c75cc1b3c2edbcba06c8186a26885d1'],
 325629:['s-p','pokemon_s-p_272','d2df2a0b879d3ba74c4996dcffd55de6'],
 325630:['s-p','pokemon_s-p_124','77d58a4c0bb249cfca47db322acdf028'],
 327145:['bw3b','pokemon_bw3b_023/052','d52c083ffe65a381e12d0631721c5f73'],
 328967:['s8a','pokemon_s8a_001/028','118b34f372f581e49cb71855d98a624b']});
function missing(card){
 if(!card||card.imageSmall||card.imageLarge||card.originalArt||card.game!=='Pokémon'||!/^Pikachu(?:\s*-\s*[0-9A-Za-z/-]+)?$/i.test(card.name||''))return [];
 const set=String(card.setCode||'').trim().toLowerCase(),num=String(card.collectorNumber||'').trim().toLowerCase(),id=Number(card.myp?.id),finish=card.myp?.printing;let hash='';
 if(card.language==='Japonês'&&['Normal','Foil'].includes(finish)){const seed=jp[id];if(seed&&seed[0]===set&&seed[1]===num)hash=seed[2];}
 if(card.language==='Chinês'&&id===321090&&set==='151c'&&num==='pokemon_151c_025/151')hash=({'Normal':'dc6b25b072c2ecba06f01a957c674d41','Pokeball Foil':'c6eda797302c75ca5cb62ec630bc53fe','Masterball Foil':'e8002caa78c31dbd078794567b584822'})[finish]||'';
 return hash?['https://img.cardcorpus.com/s1/480/'+hash+'.avif','https://img.cardcorpus.com/s1/960/'+hash+'.avif']:[];
}
// Only catalog URLs go to the same-origin relay; never private signed URLs or arbitrary hosts.
// The relay independently revalidates paths, type, size and the server budget.
const relayHosts=new Set(['tcgplayer-cdn.tcgplayer.com','product-images.tcgplayer.com','images.apitcg.com','optcgapi.com','www.optcgapi.com','assets.tcgdex.net','images.ygoprodeck.com','cards.scryfall.io','world.digimoncard.com','digimoncard.io','images.digimoncard.io','api.lorcana-api.com','lorcana-api.com','cdn.lorcana-api.com','en.onepiece-cardgame.com','www.onepiece-cardgame.com','onepiece-cardgame.com','images.pokemontcg.io','cmsassets.rgpub.io','img.cardcorpus.com','img.mypcards.com','repositorio.sbrauble.com','cdn.swu-db.com']);
function relayable(value){const v=clean(value),m=v.match(/^https:\/\/([a-z0-9.-]+)\/[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png|webp|gif|avif)$/i);return !!m&&relayHosts.has(m[1]);}
function productArt(card){const id=card?.myp?.tcgProductId;if(!Number.isSafeInteger(id)||id<=0||id>9999999999||card.language!=='Inglês'||card.originalArt||[card.imageSmall,card.imageLarge].some(v=>typeof v==='string'&&(/^(?:cf-image:|data:)/.test(v)||/\/storage\/v1\/object\/sign\//.test(v)))||/altered art|alternate art|oversize|jumbo|signature|staff|showcase|masterball|pokeball/i.test(card.myp?.printing||''))return [];return ['https://tcgplayer-cdn.tcgplayer.com/product/'+id+'_in_1000x1000.jpg','https://product-images.tcgplayer.com/fit-in/437x437/'+id+'.jpg'];}
// A known wrong language must not outrank a matching art URL. Unknown/custom sources stay intact.
function artLanguage(value){const v=clean(value);const d=dex.exec(v);if(d)return d[1].split('/')[0];if(/^https:\/\/img\.mypcards\.com\//.test(v)){const m=v.match(/_(en|pt|ja|jp|es|fr|de|it|ko|ru|zh|zhs|zht)(?:-[0-9]{9,12})?\.(?:jpg|jpeg|png|webp)$/);if(m)return m[1]==='jp'?'ja':m[1];}return '';}
function languageOrder(card,urls){const lang=langCodes[card?.language];if(!lang||card?.originalArt||urls.some(v=>typeof v==='string'&&(/^(?:cf-image:|data:)/.test(v)||/\/storage\/v1\/object\/sign\//.test(v))))return urls;const rank=v=>artLanguage(v)===lang?0:artLanguage(v)?2:1;return urls.slice().sort((a,b)=>rank(a)-rank(b));}
function orderedOriginals(card,small=false){return languageOrder(card,unique(small?[card?.imageSmall,card?.imageLarge]:[card?.imageLarge,card?.imageSmall]));}
function preferLocalized(card){const i=identity(card),urls=orderedOriginals(card);return !!i&&urls.length>0&&urls.every(v=>artLanguage(v)&&artLanguage(v)!==i.lang);}
function display(card,small=false){const first=orderedOriginals(card,small);return languageOrder(card,unique([...first,...first.flatMap(alternates),...missing(card),...productArt(card)]));}
// Dynamic exact identity resolution. Never send names, user IDs, signed URLs or custom images.
const langCodes={'Inglês':'en','Português':'pt','Japonês':'ja','Espanhol':'es','Francês':'fr','Alemão':'de','Italiano':'it','Coreano':'ko','Russo':'ru','Chinês simplificado':'zhs','Chinês tradicional':'zht'};
const games={'Magic: The Gathering':'magic','Pokémon':'pokemon','Star Wars: Unlimited':'star-wars-unlimited','Riftbound':'riftbound','One Piece':'onepiece','Disney Lorcana':'lorcana'};
function identity(card){
 if(!card||card.originalArt||[card.imageSmall,card.imageLarge,card.image].some(v=>typeof v==='string'&&(/^(?:cf-image:|data:)/.test(v)||/\/storage\/v1\/object\/sign\//.test(v))))return null;
 if(/altered art|alternate art|oversize|jumbo|signature|staff|showcase|masterball|pokeball/i.test(card.myp?.printing||''))return null;
 let game=games[card.game],set=String(card.setCode||'').toLowerCase(),num=String(card.collectorNumber||'').toLowerCase(),lang=langCodes[card.language],total='';
 // Canonical MYP URL must agree with the set and number; prefer the saved card language. Existing records may have no MYP ID in public views.
 const m=[card.imageLarge,card.imageSmall,card.image].map(v=>clean(v)).map(v=>v.match(/^https:\/\/img\.mypcards\.com\/img\/[0-9]+\/[0-9]+\/((magic|pokemon)_([a-z0-9]+)_([a-z0-9]+)(?:_([0-9]+))?)\/\1_(en|pt|ja|es|fr|de|it|ko|ru)(?:-[0-9]{9,12})?\.(?:jpg|jpeg|png|webp)$/)).find(Boolean);
 if(m){if(game&&game!==m[2]||set&&set!==m[3])return null;game=m[2];set=m[3];lang=lang||m[6];if(!num)num=m[4]+(m[5]?'/'+m[5]:'');}
 if(!card.myp&&!m&&!/^(magic|pokemon|swunlimited|riftbound|onepiece|one|lorcana)_/.test(num))return null;
 if(game==='onepiece')set=set.replace('-','');
 if(!game||!lang||!(game==='lorcana'?/^0?[1-9][0-9]?$/:/^[a-z0-9]{2,10}$/).test(set))return null;
 const prefix=(game==='star-wars-unlimited'?'swunlimited':game)+'_'+set+'_';
 if(num.startsWith(prefix))num=num.slice(prefix.length);
 if(game==='onepiece'){set=set.replace('-','');num=num.replace(/^one(?:piece)?_/,'').replace(new RegExp('^'+set+'_'),'').replace(/_/g,'-');if(!/^(?:op|st|eb|prb)[0-9]{2}-[0-9]{3}$/.test(num)||!num.startsWith(set+'-')||lang!=='en'||!/^normal$/i.test(card.myp?.printing||''))return null;return {game,set,num,lang,total:''};}
 if(game==='lorcana'){if(!/^0?[1-9][0-9]?$/.test(set)||lang!=='en'||!/^normal$/i.test(card.myp?.printing||''))return null;const v=num.match(/^([0-9]{1,4})$/);if(!v)return null;return {game,set,num:v[1],lang,total:''};}
 if(game==='riftbound'){const m=num.match(/^([a-z0-9]{2,8})-([0-9]{1,4}[a-z]?)[\/-]([0-9]{1,4})(?:-([a-z0-9]{1,12}))?$/);if(!m||m[1]!==set||lang!=='en')return null;return {game,set,num:m[2]+'-'+m[3]+(m[4]?'-'+m[4]:''),lang,total:''};}
 const n=num.match(/^([a-z0-9]{1,12})(?:\/([0-9]{1,4}))?$/);if(!n)return null;
 num=n[1];total=n[2]||'';
 if(m&&(num.replace(/^0+(?=\d)/,'')!==m[4].replace(/^0+(?=\d)/,'')||(total&&m[5]&&Number(total)!==Number(m[5]))))return null;
 if(game==='pokemon'&&!total)return null;
 return {game,set,num,lang,total};
}
const lookups=new Map();let running=0;const queue=[];
function pump(){while(running<2&&queue.length){running++;const task=queue.shift();task().finally(()=>{running--;pump();});}}
function lookup(i){
 if(!i||typeof fetch!=='function')return Promise.resolve([]);
 const key=JSON.stringify(i),now=Date.now(),hit=lookups.get(key);
 if(hit&&hit.until>now)return hit.promise;
 if(queue.length>=24)return Promise.resolve([]);
 const promise=new Promise(resolve=>{queue.push(async()=>{let images=[],ttl=30000;try{
  const r=await fetch('/api/card-image?'+new URLSearchParams({resolve:'1',...i}),{credentials:'same-origin',signal:AbortSignal.timeout(12000)});
  if(r.ok){const d=await r.json();images=Array.isArray(d.images)?unique(d.images.filter(relayable)).slice(0,5):[];ttl=images.length?86400000:300000;}
 }catch{}const entry=lookups.get(key);if(entry&&entry.promise===promise)entry.until=Date.now()+ttl;resolve(images);});});
 if(lookups.size>=256)lookups.delete(lookups.keys().next().value);lookups.set(key,{promise,until:now+60000});pump();return promise;
}
function recover(card){return lookup(identity(card));}
globalThis.CardfolioArt=Object.freeze({alternates,missing,productArt,relayable,display,identity,lookup,recover,artLanguage,orderedOriginals,preferLocalized});
})();
