const {permit}=require('../server/catalog-budget');
function riotArt(v){try{const u=new URL(v);if(u.protocol!=='https:'||u.hostname!=='cmsassets.rgpub.io'||u.username||u.password||u.port||u.hash||!/^\/sanity\/images\/dsfx7636\/game_data_live\/[a-f0-9]{40}-[0-9]+x[0-9]+\.(?:png|jpg|webp)$/.test(u.pathname))return '';u.search='';return u.href;}catch{return '';}}
const games=new Set(['flesh-and-blood','star-wars-unlimited','riftbound','gundam','union-arena','final-fantasy-tcg','cardfight-vanguard','dragon-ball-super-masters','dragon-ball-super-fusion-world']);
module.exports=async(req,res)=>{
 if(req.method!=='GET')return res.status(405).end();
 const {game,q}=req.query;
 if(!games.has(game)||typeof q!=='string'||q.trim().length<3||q.length>100)return res.status(400).json({error:'Consulta inválida.'});
 if(game==='riftbound'){
  if(!await permit('catalog',res))return;
  try{
   const r=await fetch('https://api.riftcodex.com/cards/name?'+new URLSearchParams({fuzzy:q.trim(),size:'100'}),{redirect:'error',signal:AbortSignal.timeout(8000),headers:{Accept:'application/json'}});
   if(!r.ok)return res.status(r.status===429?429:502).json({error:'Catálogo Riftcodex indisponível.'});
   const body=await r.json();if(!Array.isArray(body.items))throw Error('Riftcodex format');
   const data=body.items.filter(c=>typeof c.name==='string'&&typeof c.riftbound_id==='string').map(c=>{const art=riotArt(c.media?.image_url);return {name:c.name,setName:c.set?.label,setCode:c.set?.set_id,collectorNumber:c.riftbound_id,rarity:c.classification?.rarity,imageSmall:art,imageLarge:art,language:'Inglês'};});
   res.setHeader('Cache-Control','public, s-maxage=3600, stale-while-revalidate=86400');return res.json({data,source:'Riftcodex'});
  }catch{return res.status(502).json({error:'Catálogo Riftcodex indisponível.'});}
 }
 if(!process.env.APITCG_API_KEY)return res.status(503).json({error:'Catálogo novo ainda não configurado. Use o cadastro manual.'});
 if(!await permit('catalog',res))return;
 const params=new URLSearchParams({tcg:game,type:'card',name:q.trim(),limit:'100'});
 try{const r=await fetch('https://api.apitcg.com/api/products?'+params,{headers:{'x-api-key':process.env.APITCG_API_KEY},redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)return res.status(r.status===429?429:502).json({error:r.status===429?'Limite do catálogo atingido. Tente mais tarde.':'Catálogo externo indisponível.'});
 const body=await r.json();if(!Array.isArray(body.data))throw Error();
 const data=body.data.map(c=>({name:c.name,setName:c.set?.name,setCode:c.set?.code,collectorNumber:c.code||c.cardNumber,rarity:c.attributes?.Rarity||c.attributes?.rarity,imageSmall:c.images?.[0]?.small,imageLarge:c.images?.[0]?.large||c.images?.[0]?.medium||c.images?.[0]?.small,language:'Não informado'}));
 res.setHeader('Cache-Control','public, s-maxage=3600, stale-while-revalidate=86400');return res.json({data});
 }catch{return res.status(502).json({error:'Catálogo externo indisponível.'});}
};
