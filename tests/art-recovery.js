const assert=require('node:assert/strict');require('../art-recovery.js');const a=globalThis.CardfolioArt;
const myp=(set,n,total,lang='en')=>'https://img.mypcards.com/img/2/2098/pokemon_'+set+'_'+n+'_'+total+'/pokemon_'+set+'_'+n+'_'+total+'_'+lang+'.jpg';
for(const [set,n,total,expected] of [['svi','001',198,'sv01/001'],['pal','043',193,'sv02/043'],['obf','004',197,'sv03/004'],['par','218',182,'sv04/218'],['tef','164',162,'sv05/164'],['twm','149',167,'sv06/149'],['scr','001',142,'sv07/001'],['ssp','002',191,'sv08/002']])assert.deepEqual(a.alternates(myp(set,n,total)),['https://assets.tcgdex.net/en/sv/'+expected+'/high.webp']);
for(const v of [myp('tef','164',163),myp('tef','999',162),myp('tef','164',162,'pt'),myp('sv-p','164',162),myp('tef','164',162)+'?token=x',myp('tef','164',162).replace('img.mypcards.com','evil.test'),myp('tef','164',162).replace('pokemon_tef_164_162_en','other_en')])assert.deepEqual(a.alternates(v),[],v);
const art='https://assets.tcgdex.net/en/sv/sv05/164/high.webp';assert(a.alternates(art).includes(art.replace('.webp','.png')));assert(a.alternates(art).includes(art.replace('high','low')));
const hash='dc6b25b072c2ecba06f01a957c674d41';assert.deepEqual(a.alternates('https://img.cardcorpus.com/s1/480/'+hash+'.avif'),['https://img.cardcorpus.com/s1/960/'+hash+'.avif','https://img.cardcorpus.com/s1/240/'+hash+'.avif']);
assert.deepEqual(a.alternates('https://product-images.tcgplayer.com/fit-in/437x437/123.jpg'),['https://tcgplayer-cdn.tcgplayer.com/product/123_in_1000x1000.jpg']);
for(const v of ['https://project.supabase.co/storage/v1/object/sign/a.jpg?token=private','cf-image:v1:private','data:image/jpeg;base64,/9j/','https://evil.test/abc.jpg',art+'?token=x'])assert(!a.relayable(v),v);
assert(a.relayable(art));assert(a.relayable(myp('tef','164',162)));
const card={name:'Pikachu',game:'Pokémon',setCode:'151C',collectorNumber:'pokemon_151c_025/151',language:'Chinês',myp:{id:321090,printing:'Normal'}};
const before=JSON.stringify(card);assert.equal(a.display(card)[0],'https://img.cardcorpus.com/s1/480/'+hash+'.avif');assert.equal(JSON.stringify(card),before);for(const c of [{...card,language:'Japonês'},{...card,myp:{...card.myp,printing:'Promo'}},{...card,collectorNumber:'pokemon_151c_026/151'},{...card,originalArt:{small:'',large:''}}])assert.deepEqual(a.missing(c),[]);
assert.equal(a.display({...card,imageLarge:myp('tef','164',162)})[0],myp('tef','164',162));
console.log('PASS: exact-set candidates, same image variants, no private relay, strict identity and no collection mutation.');

const brash='https://img.mypcards.com/img/1/2166/magic_dsc_0161/magic_dsc_0161_en.jpg';assert.equal(a.alternates(brash)[0],'https://tcgplayer-cdn.tcgplayer.com/product/578961_in_1000x1000.jpg');assert.deepEqual(a.alternates(brash.replace('_en.jpg','_pt.jpg')),[]);assert.deepEqual(a.alternates(brash.replaceAll('0161','0162')),[]);

const monferno={name:'Monferno',game:'Pokémon',setCode:'STS',collectorNumber:'pokemon_sts_019/114',language:'Português',myp:{id:1,printing:'Normal'},imageSmall:myp('sts','019',114),imageLarge:myp('sts','019',114)};
const pt='https://assets.tcgdex.net/pt/xy/xy11/19/high.webp';
assert.equal(a.preferLocalized(monferno),true);
assert.deepEqual(a.identity(monferno),{game:'pokemon',set:'sts',num:'019',lang:'pt',total:'114'});
assert.equal(a.display({...monferno,imageSmall:pt})[0],pt);
assert.equal(a.orderedOriginals({...monferno,imageSmall:pt})[0],pt);
assert.equal(a.preferLocalized({...monferno,imageSmall:pt}),false);
assert.equal(a.preferLocalized({...monferno,originalArt:{small:'',large:''}}),false);
assert.equal(a.display({...monferno,imageSmall:pt,originalArt:{small:'',large:''}})[0],monferno.imageLarge);
console.log('PASS: Monferno prefers Portuguese; explicit custom art stays untouched.');
