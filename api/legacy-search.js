const {permit}=require('../server/catalog-budget');
const imageUrl=v=>{if(typeof v!=='string')return '';try{const u=new URL(v);return u.protocol==='https:'?u.href:'';}catch{return '';}};
const digimonImages=c=>{const i=Array.isArray(c.images)?c.images[0]:c.images;const small=imageUrl(c.image_url)||imageUrl(c.image)||imageUrl(i?.small)||imageUrl(i?.medium)||imageUrl(i?.large);const large=imageUrl(i?.large)||imageUrl(i?.medium)||small;return {imageSmall:small,imageLarge:large};};
const normalizeDigimon=c=>{const number=String(c.id||c.cardnumber||c.card_number||c.code||c.cardNumber||'').trim().toUpperCase();const base=/^(?:BT|EX|ST|RB|LM|AD|P)[0-9]*-[0-9]{2,4}$/.test(number)?'https://world.digimoncard.com/images/cardlist/card/'+number+'.png':'';return {name:c.name,setName:Array.isArray(c.set_name)?c.set_name.join('; '):c.set_name||c.set?.name,collectorNumber:number,rarity:c.rarity||c.attributes?.Rarity,imageSmall:base,imageLarge:base,language:'Inglês'};};
const request=async(url,headers={})=>{const r=await fetch(url,{headers,redirect:'error',signal:AbortSignal.timeout(8000)});if(!r.ok)throw Object.assign(Error('HTTP '+r.status),{status:r.status});return r.json();};
module.exports=async(req,res)=>{
 if(req.method!=='GET')return res.status(405).end();
 const {game,q,lang=''}=req.query;
 if(!['yugioh','digimon'].includes(game)||typeof q!=='string'||q.trim().length<2||q.length>100)return res.status(400).json({error:'Consulta inválida.'});
 if(!await permit('legacy',res))return;
 try{
 let data=[];
 if(game==='yugioh'){
 const locales=['pt','fr','de','it','es'].includes(lang)?[lang]:lang==='en'?['en']:['pt','en'];
 let success=false;
 for(const locale of locales){try{const params=new URLSearchParams({fname:q.trim()});if(locale!=='en')params.set('language',locale);const body=await request('https://db.ygoprodeck.com/api/v7/cardinfo.php?'+params);success=true;for(const c of (body.data||[]).slice(0,12))for(const s of (c.card_sets?.length?c.card_sets:[{}]).slice(0,4))data.push({name:c.name,setName:s.set_name,collectorNumber:s.set_code,rarity:s.set_rarity,imageSmall:c.card_images?.[0]?.image_url_small,imageLarge:c.card_images?.[0]?.image_url,language:({pt:'Português',en:'Inglês',fr:'Francês',de:'Alemão',it:'Italiano',es:'Espanhol'})[locale]});}catch(e){if(e.status===400)success=true;}}
 if(!success)throw Error('Catálogo indisponível');
 }else{
 try{const body=await request('https://digimoncard.io/api-public/search?'+new URLSearchParams({n:q.trim(),series:'Digimon Card Game'}));if(!Array.isArray(body))throw Error();data=body.map(normalizeDigimon);}catch(e){if(!process.env.APITCG_API_KEY)throw e;const body=await request('https://api.apitcg.com/api/products?'+new URLSearchParams({tcg:'digimon',type:'card',name:q.trim(),limit:'100'}),{'x-api-key':process.env.APITCG_API_KEY});if(!Array.isArray(body.data))throw Error();data=body.data.map(c=>({name:c.name,setName:c.set?.name,collectorNumber:c.code||c.cardNumber,rarity:c.attributes?.Rarity,...digimonImages(c),language:'Não informado'}));}
 }
 return res.json({data:data.slice(0,48)});
 }catch{return res.status(502).json({error:'Fornecedor indisponível. Tente novamente mais tarde.'});}
};
